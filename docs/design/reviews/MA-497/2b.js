/* MA-497, option 2b, One living island: what both pages share. window.U is the page's own small parts (words, icons, the pop-up, the slider),
   window.W the island: one set of figures makes one set of folded faces; three.js draws them, and a painter of our own draws the very same faces
   on a flat canvas while it loads, for #flat and for a device without WebGL. */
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
/* ================= the island =================
   Units: x to the right, y up, z towards you. The ground of the whole island is AREA square units, whatever the household is worth, so
   a quarter's ground is exactly its part of the whole: a square of money (u across, v from far to near) is stirred by a flow that keeps
   every area, then folded into the coast strip by strip, which keeps it too. What is owed is stone on the same scale. */
(function () {
	'use strict';
	var W = (window.W = {}), A0 = 5.2, D0 = 3.25, N = 600, XS = [], CU = [], AREA = 0, i;
	function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); } function mix(a, b, t) { return a + (b - a) * t; }
	function half(x) { var t = Math.abs(x / A0); return t >= 1 ? 0 : D0 * Math.pow(1 - Math.pow(t, 2.7), 0.52); }
	function far(x) { return -half(x) * (1 + 0.075 * Math.sin(1.3 * x + 2.2) + 0.05 * Math.sin(3.1 * x + 0.4)); }
	function near(x) { return half(x) * (1 + 0.09 * Math.sin(1.5 * x + 0.6) + 0.045 * Math.sin(3.7 * x + 2)); }
	for (i = 0; i <= N; i++) { XS.push(-A0 + (2 * A0 * i) / N); if (i) AREA += (near(XS[i]) - far(XS[i]) + near(XS[i - 1]) - far(XS[i - 1])) * A0 / N; CU.push(AREA); }
	function X(u) { var g = clamp(u, 0, 1) * AREA, a = 0, b = N, m; while (b - a > 1) { m = (a + b) >> 1; if (CU[m] <= g) a = m; else b = m; } return XS[a] + (XS[b] - XS[a]) * (g - CU[a]) / (CU[b] - CU[a] || 1); }
	function psi(u, v) { var a = Math.sin(Math.PI * clamp(u, 0, 1)), b = Math.sin(Math.PI * clamp(v, 0, 1)); return 0.026 * a * a * b * b * (Math.cos(6.3 * u + 0.7) - 0.8 * Math.cos(6.3 * v - 0.4) + 0.7 * Math.sin(9 * u + 5 * v)); }
	function vel(u, v) { var h = 1e-3; return [(psi(u, v + h) - psi(u, v - h)) / (2 * h), -(psi(u + h, v) - psi(u - h, v)) / (2 * h)]; }
	var memo = {};
	function M(u, v) {
		var key = u.toFixed(5) + ',' + v.toFixed(5), was = memo[key]; if (was) return was;
		var a = u, b = v, h = 1 / 5, s, k1, k2, k3, k4; for (s = 0; s < 5; s++) { k1 = vel(a, b); k2 = vel(a + h / 2 * k1[0], b + h / 2 * k1[1]); k3 = vel(a + h / 2 * k2[0], b + h / 2 * k2[1]); k4 = vel(a + h * k3[0], b + h * k3[1]); a += h / 6 * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]); b += h / 6 * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]); }
		var x = X(a), f = far(x); return (memo[key] = [x, f + clamp(b, 0, 1) * (near(x) - f)]);
	}
	W.M = M; W.AREA = AREA;
	W.area = function (p) { var a = 0; p.forEach(function (q, i) { var r = p[(i + 1) % p.length]; a += q[0] * r[1] - r[0] * q[1]; }); return Math.abs(a / 2); };
	/* ---- who gets which part of the square: the largest at one side, the rest beside it from far to near, water always at the near edge ---- */
	W.quarters = function (s) {
		var n = s.length, R = [], u = 0, k = 0, v = 0, w; if (n === 1) return [[0, 0, 1, 1]]; if (n === 2) return [[0, 0, s[0], 1], [s[0], 0, 1, 1]];
		if (s[0] >= 0.38) { u = s[0]; k = 1; R.push([0, 0, u, 1]); } else { u = s[0] + s[1]; k = 2; R.push([0, 0, u, s[0] / u], [0, s[0] / u, u, 1]); }
		w = 1 - u; for (; k < n; k++) { if (k === n - 2 && n > 3) { var both = s[k] + s[k + 1], m = u + w * s[k + 1] / both; R.push([m, v, 1, 1], [u, v, m, 1]); break; } var h = s[k] / w; R.push([u, v, 1, Math.min(1, v + h)]); v += h; } return R;
	};
	/* a rectangle shared out, each part as near a square as it goes (squarified) */
	W.share = function (parts, r) {
		var KX = 10, KZ = 6.2, out = [], total = parts.reduce(function (a, b) { return a + b; }, 0) || 1, rest = parts.map(function (p, i) { return { i: i, a: p / total * (r[2] - r[0]) * (r[3] - r[1]) }; }).filter(function (p) { return p.a > 1e-9; }).sort(function (a, b) { return b.a - a.a; }), q = r.slice();
		function worst(row, len, across) { var s = row.reduce(function (a, b) { return a + b.a; }, 0), t = s / len; return Math.max.apply(null, row.map(function (p) { var w = p.a / t, x = across ? w * KX : w * KZ, y = across ? t * KZ : t * KX; return Math.max(x / y, y / x); })); }
		while (rest.length) {
			var w = (q[2] - q[0]) * KX, h = (q[3] - q[1]) * KZ, across = w < h, len = across ? q[2] - q[0] : q[3] - q[1], row = [rest.shift()];
			while (rest.length && worst(row.concat(rest[0]), len, across) <= worst(row, len, across)) row.push(rest.shift());
			var s = row.reduce(function (a, b) { return a + b.a; }, 0), t = s / len, at = across ? q[0] : q[1];
			row.forEach(function (p) { var d = p.a / t; out[p.i] = across ? [at, q[1], at + d, q[1] + t] : [q[0], at, q[0] + t, at + d]; at += d; });
			if (across) q[1] += t; else q[0] += t;
		} return out;
	};
	/* ---- faces ---- */
	function norm(p) { var n = [0, 0, 0]; p.forEach(function (a, i) { var b = p[(i + 1) % p.length]; n[0] += (a[1] - b[1]) * (a[2] + b[2]); n[1] += (a[2] - b[2]) * (a[0] + b[0]); n[2] += (a[0] - b[0]) * (a[1] + b[1]); }); var l = Math.hypot(n[0], n[1], n[2]) || 1; return [n[0] / l, n[1] / l, n[2] / l]; }
	/* o: s colour, m how light (a number, or one a corner), r the record, c a point inside, g lit from within, w 1 three.js only, 2 the painter only */
	function face(L, p, o) { var n = norm(p); if (o.c) { var q = p[0], d = (q[0] - o.c[0]) * n[0] + (q[1] - o.c[1]) * n[1] + (q[2] - o.c[2]) * n[2]; if (d < 0) { p = p.slice().reverse(); n = [-n[0], -n[1], -n[2]]; if (o.m && o.m.length) o = Object.assign({}, o, { m: o.m.slice().reverse() }); } } else if (o.up && n[1] < 0) { p = p.slice().reverse(); n = [-n[0], -n[1], -n[2]]; } L.push({ p: p, n: n, s: o.s, m: o.m == null ? 1 : o.m, r: o.r == null ? -1 : o.r, g: o.g || 0, w: o.w || 0 }); }
	function mid(b) { var x = 0, z = 0; b.forEach(function (p) { x += p[0]; z += p[1]; }); return [x / b.length, z / b.length]; }
	function shrink(b, k, c) { c = c || mid(b); return b.map(function (p) { return [c[0] + (p[0] - c[0]) * k, c[1] + (p[1] - c[1]) * k]; }); }
	/* walls and a lid on a base; top: how much of the base the lid keeps */
	function prism(L, b, y0, y1, o) {
		var c = mid(b), t = shrink(b, o.top == null ? 1 : o.top, c), C = [c[0], (y0 + y1) / 2, c[1]], n = b.length, j;
		for (var i = 0; i < n; i++) { j = (i + 1) % n; face(L, [[b[i][0], y0, b[i][1]], [b[j][0], y0, b[j][1]], [t[j][0], y1, t[j][1]], [t[i][0], y1, t[i][1]]], { s: o.s, m: o.ao === 0 ? 1 : [0.8, 0.8, 1, 1], r: o.r, c: C }); }
		if (o.lid !== 0) face(L, t.map(function (p) { return [p[0], y1, p[1]]; }), { s: o.ts || o.s, r: o.r, up: 1 });
	}
	/* a patch on the wall from a to b (seen from outside), t along it, y up it */
	function patch(L, a, b, c, t0, t1, y0, y1, o) { var dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, nx = dz / l, nz = -dx / l; if ((a[0] - c[0]) * nx + (a[1] - c[1]) * nz < 0) { nx = -nx; nz = -nz; } var e = 0.016 * (o.out || 1); function q(t, y) { return [a[0] + dx * t + nx * e, y, a[1] + dz * t + nz * e]; } face(L, [q(t0, y0), q(t1, y0), q(t1, y1), q(t0, y1)], { s: o.s, r: o.r, g: o.g, c: [c[0], (y0 + y1) / 2, c[1]] }); }
	function strip(L, a, b, w, y, o) { var dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, nx = -dz / l * w / 2, nz = dx / l * w / 2; face(L, [[a[0] + nx, y, a[1] + nz], [b[0] + nx, y, b[1] + nz], [b[0] - nx, y, b[1] - nz], [a[0] - nx, y, a[1] - nz]], Object.assign({ up: 1 }, o)); }
	/* the four corners of a part of the square, k of it kept about its middle: far left, far right, near right, near left */
	function quad(r, k) { var cu = (r[0] + r[2]) / 2, cv = (r[1] + r[3]) / 2, a = (r[2] - r[0]) / 2 * k, b = (r[3] - r[1]) / 2 * k; return [M(cu - a, cv - b), M(cu + a, cv - b), M(cu + a, cv + b), M(cu - a, cv + b)]; }
	function edge(r, d) { var out = []; [[r[0], r[1], r[2], r[1]], [r[2], r[1], r[2], r[3]], [r[2], r[3], r[0], r[3]], [r[0], r[3], r[0], r[1]]].forEach(function (e) { var a = M(e[0], e[1]), b = M(e[2], e[3]), n = Math.max(2, Math.round(Math.hypot(a[0] - b[0], a[1] - b[1], (e[0] - e[2]) * 6) / (d || 0.4))); for (var i = 0; i < n; i++) out.push(M(mix(e[0], e[2], i / n), mix(e[1], e[3], i / n))); }); return out; }
	function sheet(L, r, y, o, d) { var a = M(r[0], (r[1] + r[3]) / 2), b = M(r[2], (r[1] + r[3]) / 2), c = M((r[0] + r[2]) / 2, r[1]), e = M((r[0] + r[2]) / 2, r[3]), n = Math.max(1, Math.round(Math.max(Math.hypot(a[0] - b[0], a[1] - b[1]), (r[2] - r[0]) * 8) / (d || 0.5))), m = Math.max(1, Math.round(Math.hypot(c[0] - e[0], c[1] - e[1]) / (d || 0.5))), i, j; function q(i, j) { var p = M(mix(r[0], r[2], i / n), mix(r[1], r[3], j / m)); return [p[0], y, p[1]]; } for (i = 0; i < n; i++) for (j = 0; j < m; j++) face(L, [q(i, j), q(i + 1, j), q(i + 1, j + 1), q(i, j + 1)], Object.assign({ up: 1, w: 1 }, o)); face(L, edge(r, 0.3).map(function (p) { return [p[0], y, p[1]]; }), Object.assign({ up: 1, w: 2 }, o)); }
	W.edge = edge; W.quad = quad;

	/* ---- what stands on the ground: folded paper and clay ---- */
	function tree(L, x, z, s, rnd, r) { var n = 6, a0 = rnd(0, 1), h = 0.5 * s, up = [[0.3, 0.16, 0.5], [0.24, 0.42, 0.46], [0.16, 0.66, 0.4]]; prism(L, [[x - 0.03 * s, z - 0.03 * s], [x + 0.03 * s, z - 0.03 * s], [x + 0.03 * s, z + 0.03 * s], [x - 0.03 * s, z + 0.03 * s]], 0, 0.22 * s, { s: 'i0', r: r }); up.forEach(function (t, k) { var y0 = t[1] * s, y1 = (t[1] + t[2]) * s, i, p = []; for (i = 0; i < n; i++) p.push([x + Math.cos((i + a0) / n * 6.283) * t[0] * s, z + Math.sin((i + a0) / n * 6.283) * t[0] * s]); p.forEach(function (q, i) { var b = p[(i + 1) % n]; face(L, [[q[0], y0, q[1]], [b[0], y0, b[1]], [x, y1, z]], { s: i % 2 ? 'it' : 'iu', m: [0.82, 0.82, 1], r: r, c: [x, y0, z] }); }); }); return h; }
	function P(q) { return function (s, t) { var a = q[0], b = q[1], c = q[2], d = q[3]; return [mix(mix(a[0], b[0], s), mix(d[0], c[0], s), t), mix(mix(a[1], b[1], s), mix(d[1], c[1], s), t)]; }; }
	function turnTo(q) { return Math.hypot(q[0][0] - q[1][0], q[0][1] - q[1][1]) >= Math.hypot(q[1][0] - q[2][0], q[1][1] - q[2][1]) ? q : [q[1], q[2], q[3], q[0]]; }
	/* a roof: two slopes from its eaves to a ridge, with a thickness; the ridge runs along s */
	function roof(L, p, s0, s1, t0, t1, y, up, r, dark) { var tm = (t0 + t1) / 2, th = 0.07, a = p(s0, t0), b = p(s1, t0), c = p(s1, t1), d = p(s0, t1), e = p(s0, tm), f = p(s1, tm), C = p((s0 + s1) / 2, tm), I = [C[0], y - 1, C[1]]; function v(q, h) { return [q[0], h, q[1]]; }
		face(L, [v(a, y), v(b, y), v(f, y + up), v(e, y + up)], { s: 'i1', r: r, c: I }); face(L, [v(d, y), v(c, y), v(f, y + up), v(e, y + up)], { s: 'i1', r: r, c: I });
		[[a, b], [d, c]].forEach(function (g) { face(L, [v(g[0], y - th), v(g[1], y - th), v(g[1], y), v(g[0], y)], { s: dark || 'i0', r: r, c: [C[0], y, C[1]] }); });
		[[a, e, s0], [d, e, s0], [b, f, s1], [c, f, s1]].forEach(function (g) { face(L, [v(g[0], y - th), v(g[1], y + up - th), v(g[1], y + up), v(g[0], y)], { s: dark || 'i0', r: r, c: [C[0], y, C[1]] }); }); }
	function gable(L, p, s, t0, t1, y, up, r, inn) { var a = p(s, t0), b = p(s, t1), e = p(s, (t0 + t1) / 2), I = p(inn, (t0 + t1) / 2); face(L, [[a[0], y, a[1]], [b[0], y, b[1]], [e[0], y + up, e[1]]], { s: 'i4', r: r, c: [I[0], y, I[1]] }); }
	function house(L, r0, r) {
		var q = turnTo(r0), p = P(q), big = Math.sqrt(W.area(q)) > 1.7, hw = big ? 1.02 : 0.62, up = big ? 0.95 : 0.5, body = [p(0, 0), p(1, 0), p(1, 0.82), p(0, 0.82)], C = p(0.5, 0.41);
		prism(L, body, 0, hw, { s: 'i4', r: r, lid: 0 }); gable(L, p, 0, 0, 0.82, hw, up, r, 0.5); gable(L, p, 1, 0, 0.82, hw, up, r, 0.5); roof(L, p, -0.04, 1.04, -0.06, 0.88, hw - 0.03, up + 0.06, r);
		if (!big) { patch(L, body[3], body[2], C, 0.14, 0.36, 0.2, 0.46, { s: 'iw', g: 1, r: r }); patch(L, body[3], body[2], C, 0.46, 0.62, 0, 0.42, { s: 'i0', r: r }); patch(L, body[3], body[2], C, 0.7, 0.9, 0.2, 0.46, { s: 'iw', g: 1, r: r }); return hw + up; }
		/* the front wing, with its own gable */
		var wing = [p(0.08, 0.4), p(0.46, 0.4), p(0.46, 1), p(0.08, 1)], w = function (s, t) { return p(0.08 + 0.38 * t, 0.4 + 0.6 * s); }, wc = p(0.27, 0.8);
		prism(L, wing, 0, hw, { s: 'i4', r: r, lid: 0 }); gable(L, w, 1, 0, 1, hw, up * 0.8, r, 0.3); roof(L, w, 0, 1.07, -0.1, 1.1, hw - 0.05, up * 0.8 + 0.08, r);
		function pane(a, b, c, t0, t1, y0, y1) { patch(L, a, b, c, t0 - 0.02, t1 + 0.02, y0 - 0.04, y1 + 0.04, { s: 'i0', r: r }); patch(L, a, b, c, t0, t1, y0, y1, { s: 'iw', g: 1, r: r, out: 1.6 }); }
		pane(wing[3], wing[2], wc, 0.2, 0.46, 0.18, 0.46); pane(wing[3], wing[2], wc, 0.54, 0.8, 0.18, 0.46); pane(wing[3], wing[2], wc, 0.34, 0.66, 0.66, 0.96);
		patch(L, body[3], body[2], C, 0.55, 0.66, 0, 0.5, { s: 'i0', r: r, out: 1 }); patch(L, body[3], body[2], C, 0.565, 0.645, 0, 0.46, { s: 'i1', r: r, out: 1.8 }); pane(body[3], body[2], C, 0.74, 0.92, 0.2, 0.46); pane(body[3], body[2], C, 0.74, 0.92, 0.64, 0.88); pane(body[3], body[2], C, 0.53, 0.68, 0.64, 0.88);
		[[body[2], body[1]], [body[0], body[3]], [body[1], body[0]]].forEach(function (g) { pane(g[0], g[1], C, 0.18, 0.36, 0.2, 0.46); pane(g[0], g[1], C, 0.62, 0.8, 0.2, 0.46); pane(g[0], g[1], C, 0.18, 0.36, 0.64, 0.88); pane(g[0], g[1], C, 0.62, 0.8, 0.64, 0.88); });
		/* its porch and its chimney */
		var s0 = [p(0.52, 0.82), p(0.69, 0.82), p(0.69, 0.98), p(0.52, 0.98)]; prism(L, s0, 0, 0.05, { s: 'i3', r: r }); prism(L, shrink(s0, 1.12), 0.56, 0.62, { s: 'i1', r: r });
		var ch = [p(0.78, 0.2), p(0.87, 0.2), p(0.87, 0.36), p(0.78, 0.36)]; prism(L, ch, hw + 0.2, hw + up + 0.36, { s: 'i2', r: r }); prism(L, shrink(ch, 1.25), hw + up + 0.36, hw + up + 0.44, { s: 'i0', r: r });
		return hw + up;
	}
	function flats(L, q, r, floors, rnd) {
		var fh = 0.27, b = shrink(q, 0.93), c = mid(q), i, f; prism(L, b, 0, floors * fh, { s: 'i4', r: r, ts: 'i3' });
		for (f = 0; f < floors; f++) for (i = 0; i < 4; i++) { var a = b[(i + 1) % 4], d = b[i], y = f * fh; if (f === 0 && i === 2) { patch(L, a, d, c, 0.4, 0.6, 0, 0.2, { s: 'i0', r: r }); continue; } [[0.1, 0.3], [0.4, 0.6], [0.7, 0.9]].forEach(function (t) { patch(L, a, d, c, t[0], t[1], y + 0.07, y + 0.21, { s: rnd(0, 1) > 0.25 ? 'iw' : 'i0', g: 1, r: r }); }); }
		for (f = 1; f < floors; f++) prism(L, shrink(q, 0.985), f * fh - 0.02, f * fh + 0.02, { s: 'i2', r: r, ao: 0 });
		prism(L, q, floors * fh, floors * fh + 0.07, { s: 'i1', r: r, ao: 0 }); var t = shrink(q, 0.3, [mix(q[0][0], c[0], 0.5), mix(q[0][1], c[1], 0.5)]); prism(L, t, floors * fh + 0.07, floors * fh + 0.27, { s: 'i2', r: r }); return floors * fh + 0.27;
	}
	function building(L, q, r) {
		var fh = 0.33, f, b = shrink(q, 0.92); for (f = 0; f < 5; f++) { if (f) prism(L, q, f * fh - 0.03, f * fh + 0.03, { s: 'i3', r: r, ao: 0 }); if (f < 4) b.forEach(function (p) { prism(L, shrink([[p[0] - 0.05, p[1] - 0.05], [p[0] + 0.05, p[1] - 0.05], [p[0] + 0.05, p[1] + 0.05], [p[0] - 0.05, p[1] + 0.05]], 1), f * fh, (f + 1) * fh, { s: 'i2', r: r, lid: 0, ao: 0 }); }); }
		prism(L, shrink(q, 0.8), 0, fh * 1, { s: 'i4', r: r, lid: 0 }); var m = [q[1][0] + 0.12, q[1][1]], k = 0.035; prism(L, [[m[0] - k, m[1] - k], [m[0] + k, m[1] - k], [m[0] + k, m[1] + k], [m[0] - k, m[1] + k]], 0, 2.1, { s: 'i0', r: r }); prism(L, [[m[0] - 1.1, m[1] - k], [m[0] + 0.4, m[1] - k], [m[0] + 0.4, m[1] + k], [m[0] - 1.1, m[1] + k]], 2.1, 2.17, { s: 'i1', r: r }); prism(L, [[m[0] + 0.22, m[1] - 0.09], [m[0] + 0.42, m[1] - 0.09], [m[0] + 0.42, m[1] + 0.09], [m[0] + 0.22, m[1] + 0.09]], 1.9, 2.1, { s: 'i0', r: r }); return 2.1;
	}
	/* a locked case: a chest with a round lid, two bands and a lock */
	function chest(L, r0, r, h) {
		var q = turnTo(r0), p = P(q), size = Math.sqrt(W.area(q)), k = Math.min(1, 0.45 + size * 0.45), y = (h || 0.55) * k, up = 0.36 * k, n = size > 0.5 ? 6 : 3, C = p(0.5, 0.5), I = [C[0], y, C[1]], i;
		function lid(s0, s1, g, slot) { function v(s, a) { var t = 0.5 - 0.5 * g * Math.cos(a), w = p(s, t); return [w[0], y + up * g * Math.sin(a), w[1]]; } for (i = 0; i < n; i++) { var a = Math.PI * i / n, b = Math.PI * (i + 1) / n; face(L, [v(s0, a), v(s1, a), v(s1, b), v(s0, b)], { s: slot, r: r, c: I }); } [s0, s1].forEach(function (s) { var e = []; for (i = 0; i <= n; i++) e.push(v(s, Math.PI * i / n)); face(L, e, { s: slot, r: r, c: I }); }); }
		prism(L, q, 0, y, { s: 'i3', r: r, lid: 0 }); lid(0, 1, 1, 'i2'); if (size < 0.4) return y + up;
		[0.16, 0.76].forEach(function (s) { prism(L, [p(s, -0.02), p(s + 0.08, -0.02), p(s + 0.08, 1.02), p(s, 1.02)], 0, y, { s: 'i0', r: r, lid: 0 }); lid(s, s + 0.08, 1.05, 'i0'); });
		var f = [p(0.41, 0.9), p(0.59, 0.9), p(0.59, 1.05), p(0.41, 1.05)]; prism(L, f, y - 0.2 * k, y + 0.12 * k, { s: 'i4', r: r, ao: 0 }); patch(L, f[3], f[2], mid(f), 0.38, 0.62, y - 0.12 * k, y + 0.05 * k, { s: 'i0', r: r }); return y + up;
	}
	function ice(L, q, r) { var s = Math.sqrt(W.area(q)), h = 0.34 + Math.min(0.2, s * 0.24), c = mid(q); prism(L, q, 0, h * 0.72, { s: 'i3', r: r, lid: 0 }); var b = q, t = shrink(q, 0.72, [c[0] - s * 0.05, c[1] - s * 0.04]), i; for (i = 0; i < 4; i++) { var j = (i + 1) % 4; face(L, [[b[i][0], h * 0.72, b[i][1]], [b[j][0], h * 0.72, b[j][1]], [t[j][0], h, t[j][1]], [t[i][0], h, t[i][1]]], { s: i % 2 ? 'i4' : 'ih', r: r, c: [c[0], 0, c[1]] }); } face(L, t.map(function (p) { return [p[0], h, p[1]]; }), { s: 'i4', r: r, up: 1 }); return h; }
	/* goods for the market: a bale with its cloth; on Assets what it gained is its top layer, on the same scale as the rest of it */
	function bale(L, q, r, pic, how) { var s = Math.sqrt(W.area(q)), h = 0.3 + Math.min(0.22, s * 0.2); if (how && pic && pic.kind === 'block') { h = 0.62; var k = clamp(pic.share, 0.02, 1); prism(L, q, 0, h * k, { s: 'i3', r: r, ts: 'i4' }); prism(L, q, h * k, h, { s: pic.up ? 'rise' : 'drop', r: r, ao: 0 }); return h; } prism(L, q, 0, h, { s: 'i3', r: r, lid: 0 }); prism(L, shrink(q, 1.05), h, h + 0.06, { s: 'i4', r: r, ao: 0 }); return h + 0.06; }

	/* ---- one quarter: its plots, its pieces, its rock ---- */
	W.KINDS = { property: { t: 'k-c1', liq: 'illiquid' }, pensions: { t: 'k-c2', liq: 'locked_in' }, cash: { t: 'k-c3', liq: 'liquid' }, investments: { t: 'k-c4', liq: 'marketable' }, deposits: { t: 'k-c5', liq: 'fixed_term' } };
	function quarter(id, r, recs, how) {
		var G = [], T = [], rnd = U.rnd(id.length * 7 + 3), wet = id === 'cash', y = wet ? -0.09 : 0, rim = edge(r, 0.34), c = mid(rim), plots = [];
		sheet(G, r, y - 0.014, { s: 'ig', m: 0.96 }, 0.7);
		var cells = W.share(recs.map(function (x) { return x.size; }), r);
		recs.forEach(function (x, k) {
			var cell = cells[k]; if (!cell) { plots.push(null); return; } var m = 1 - 0.09 * ((k * 5) % 3) / 2, q = quad(cell, 0.62), at = mid(quad(cell, 1)), s = Math.sqrt(W.area(quad(cell, 1))), h = 0;
			sheet(G, cell, y, { s: 'ig', m: m, r: k }, 0.6);
			if (id === 'property') { if (x.kind === 'floors') h = building(T, shrink(q, 0.96), k); else if (/flat|apartment/i.test(x.name)) h = flats(T, shrink(q, 0.96), k, 6, rnd); else h = house(T, quad(cell, s > 2 ? 0.6 : 0.66), k); if (s > 1) [[0.08, 0.1], [0.92, 0.12], [0.07, 0.9], [0.93, 0.9], [0.5, 0.94], [0.94, 0.5]].forEach(function (g, j) { if (s < 2 && j % 2) return; var p = M(mix(cell[0], cell[2], g[0]), mix(cell[1], cell[3], g[1])); tree(T, p[0], p[1], (s > 2 ? 1.15 : 0.72) * rnd(0.8, 1.15), rnd, k); }); }
			else if (id === 'pensions') h = chest(T, quad(cell, 0.66), k); else if (id === 'investments') h = bale(T, quad(cell, 0.74), k, x.pic, how); else if (id === 'deposits') h = x.liq === 'locked_in' ? chest(T, quad(cell, 0.7), k, 0.4) : ice(T, quad(cell, 0.76), k);
			else if (wet) { var e = quad(cell, 0.66); [0.3, 0.66].forEach(function (g, j) { if (s < 0.3) return; var a = [mix(e[0][0], e[3][0], g), mix(e[0][1], e[3][1], g)], b = [mix(e[1][0], e[2][0], g), mix(e[1][1], e[2][1], g)]; strip(G, [mix(a[0], b[0], j ? 0.3 : 0), mix(a[1], b[1], j ? 0.3 : 0)], [mix(a[0], b[0], j ? 1 : 0.6), mix(a[1], b[1], j ? 1 : 0.6)], 0.035, y + 0.012, { s: 'i4', r: k }); }); }
			plots.push({ k: k, id: x.id, name: x.name, c: at, h: h, s: s, r: cell });
			/* the paths between plots; between pools, low walls */
			if (recs.length > 1 && s > 0.16) { var w = wet ? 0.07 : Math.min(0.09, 0.03 + s * 0.03); [[cell[2], cell[1], cell[2], cell[3], cell[2] < r[2] - 1e-6], [cell[0], cell[3], cell[2], cell[3], cell[3] < r[3] - 1e-6]].forEach(function (e) { if (!e[4]) return; var n = Math.max(1, Math.round(s / 0.4)), i; for (i = 0; i < n; i++) { var a = M(mix(e[0], e[2], i / n), mix(e[1], e[3], i / n)), b = M(mix(e[0], e[2], (i + 1) / n), mix(e[1], e[3], (i + 1) / n)); strip(G, a, b, w, y + (wet ? 0.05 : 0.008), { s: wet ? 'i3' : 'ip' }); if (wet) prism(G, [[a[0], a[1] - w / 2], [b[0], b[1] - w / 2], [b[0], b[1] + w / 2], [a[0], a[1] + w / 2]], y, y + 0.05, { s: 'i1', lid: 0 }); } }); }
		});
		/* the lip of turf, then the rock, a few folds of it down to a keel */
		var R = [], n = rim.length, i, j, C = [c[0], -1, c[1]], big = Math.sqrt(W.area(rim)); for (i = 0; i < n; i++) { var a = rim[i], b = rim[(i + 1) % n]; face(R, [[a[0], -0.2, a[1]], [b[0], -0.2, b[1]], [b[0], 0, b[1]], [a[0], 0, a[1]]], { s: 'il', c: C }); }
		var step = Math.max(1, Math.round(n / clamp(big * 5.5, 7, 22))), base = rim.filter(function (p, i) { return i % step === 0; }), K = [c[0] * 0.62, c[1] * 0.5], D = [0.2, 0.75, 1.3, 1.85].map(function (d) { return d * clamp(0.45 + big * 0.16, 0.6, 1); }), F = [0.985, 0.8, 0.47, 0.12], rings = F.map(function (f, k) { return base.map(function (p) { var g = k ? f * rnd(0.84, 1.14) : f; return [mix(k ? mix(c[0], K[0], k / 3) : c[0], p[0], g), -D[k] * (k ? rnd(0.88, 1.12) : 1), mix(k ? mix(c[1], K[1], k / 3) : c[1], p[1], g)]; }); });
		for (j = 0; j < 3; j++) for (i = 0; i < base.length; i++) { var p = rings[j][i], q = rings[j][(i + 1) % base.length], s = rings[j + 1][i], t = rings[j + 1][(i + 1) % base.length], w = ['i1', 'ir', 'i0']; face(R, [p, q, t], { s: w[(i + j) % 2 + (j > 1 ? 1 : 0)], c: C }); face(R, [p, t, s], { s: w[(i + j + 1) % 2 + (j > 0 ? 1 : 0)], c: C }); }
		face(R, rings[3].slice(), { s: 'i0', c: C });
		/* pebbles that never quite fell */
		if (big > 1.2) for (i = 0; i < 3; i++) { var g = base[Math.floor(rnd(0, base.length - 0.01))], o = [mix(c[0], g[0], rnd(0.5, 1)), -rnd(1.5, 2.3), mix(c[1], g[1], rnd(0.5, 1))], z = rnd(0.07, 0.15); [[1, 0, 0, 0, 0, 1], [0, 0, 1, -1, 0, 0], [-1, 0, 0, 0, 0, -1], [0, 0, -1, 1, 0, 0]].forEach(function (e) { [1, -1].forEach(function (h) { face(R, [[o[0] + e[0] * z, o[1], o[2] + e[2] * z], [o[0] + e[3] * z, o[1], o[2] + e[5] * z], [o[0], o[1] + h * z * 1.2, o[2]]], { s: h > 0 ? 'i2' : 'i0', c: o }); }); }); }
		/* cash runs: over the near edge and down */
		if (wet && r[3] > 0.999) for (i = 0; i < 7; i++) { var u0 = mix(r[0], r[2], 0.12 + 0.76 * i / 7), u1 = mix(r[0], r[2], 0.12 + 0.76 * (i + 1) / 7), e0 = M(u0, 1), e1 = M(u1, 1), len = 2.15 + rnd(0, 0.9), m = 7, last = null, sl = ['i2', 'i4', 'i3'][i % 3]; for (j = 0; j <= m; j++) { var f = j / m, out = 0.06 + 0.34 * (1 - (1 - f) * (1 - f)), yy = 0.012 + y - len * f * f, now = [[e0[0], yy, e0[1] + out], [e1[0], yy, e1[1] + out]]; if (last) face(R, [last[0], last[1], now[1], now[0]], { s: sl, c: [e0[0], yy, e0[1] - 3] }); last = now; } strip(R, [e0[0], e0[1] - 0.12], [e0[0], e0[1] + 0.07], Math.hypot(e1[0] - e0[0], e1[1] - e0[1]) * 1.02, y + 0.013, { s: sl }); }
		return { id: id, tone: W.KINDS[id] ? W.KINDS[id].t : 'k-c2', r: r, rim: rim, c: c, R: R, G: G, T: T, plots: plots };
	}
	W.quarter = quarter;
	/* ---- stone, sand, iron, paper ---- */
	W.block = function (r, seed) { var L = [], rnd = U.rnd(seed + 5), b = [], n = 3, i, H = 0.62, g = 0.035, x0 = r[0] + g, z0 = r[1] + g, x1 = r[2] - g, z1 = r[3] - g; [[x0, z0, x1, z0], [x1, z0, x1, z1], [x1, z1, x0, z1], [x0, z1, x0, z0]].forEach(function (e) { for (i = 0; i < n; i++) b.push([mix(e[0], e[2], i / n), mix(e[1], e[3], i / n)]); }); var c = mid(b), C = [c[0], H / 2, c[1]], t = b.map(function (p, i) { return [p[0], H * (i % n ? rnd(0.78, 1) : rnd(0.84, 0.97)), p[1]]; }), s = Math.min(x1 - x0, z1 - z0), k = Math.min(0.12, s * 0.2), top = b.map(function (p) { return [clamp(p[0], x0 + k, x1 - k), H, clamp(p[1], z0 + k, z1 - k)]; });
		b.forEach(function (p, i) { var j = (i + 1) % b.length; face(L, [[p[0], -0.06, p[1]], [b[j][0], -0.06, b[j][1]], t[j], t[i]], { s: i % 2 ? 's1' : 's2', m: [0.7, 0.7, 1, 1], c: C }); face(L, [t[i], t[j], top[j]], { s: 's3', c: C }); face(L, [t[i], top[j], top[i]], { s: 's2', c: C }); }); face(L, top, { s: 's3', up: 1 }); return { f: L, c: c, r: [x0, z0, x1, z1] }; };
	W.sand = function () { var L = [], X0 = -30, X1 = 30, Z0 = -13, Z1 = 14, nx = 30, nz = 14, i, j; function q(i, j) { var x = mix(X0, X1, i / nx), z = mix(Z0, Z1, j / nz), d = Math.hypot(x / 7, z / 5), k = clamp(d - 0.7, 0, 1); x += 0.5 * Math.sin(j * 2.1 + i) * k; if (j === 0) z += 1.6 * Math.sin(x * 0.21 + 0.8) + 0.9 * Math.sin(x * 0.47); return [x, k * (0.42 * Math.sin(x * 0.42 + z * 0.23) + 0.3 * Math.sin(z * 0.6 - x * 0.2) - (j === 0 ? 0.4 : 0)), z]; } for (i = 0; i < nx; i++) for (j = 0; j < nz; j++) { var a = q(i, j), b = q(i + 1, j), c = q(i + 1, j + 1), d = q(i, j + 1), s = j < 3 ? 'n1' : j < 7 ? 'n2' : 'n3'; face(L, [a, b, c], { s: s, up: 1 }); face(L, [a, c, d], { s: s, up: 1, m: 0.985 }); } return L; };
	W.link = function () { var L = [], n = 10, m = 5, i, j, R = 0.085, T = 0.028; function v(i, j) { var a = i / n * 6.2832, b = j / m * 6.2832, k = R + T * Math.cos(b); return [k * Math.cos(a), k * Math.sin(a) * 1.75, T * Math.sin(b)]; } for (i = 0; i < n; i++) for (j = 0; j < m; j++) { var a = (i + 0.5) / n * 6.2832; face(L, [v(i, j), v(i + 1, j), v(i + 1, j + 1), v(i, j + 1)], { s: 'iron', c: [R * Math.cos(a), R * Math.sin(a) * 1.75, 0] }); } return L; };
	W.parcel = function (a) { var L = [], h = 0.32, k = Math.sqrt(a) / 2, b = [[-k, -k], [k, -k], [k, k], [-k, k]], g = 0.12; prism(L, b, 0, h, { s: 'paper', ts: 'paper2' }); [[[-k * 1.02, -k * g], [k * 1.02, -k * g], [k * 1.02, k * g], [-k * 1.02, k * g]], [[-k * g, -k * 1.02], [k * g, -k * 1.02], [k * g, k * 1.02], [-k * g, k * 1.02]]].forEach(function (p) { prism(L, p, 0, h + 0.012, { s: 'rise', ao: 0 }); }); [[-1, 0.5], [1, 0.5]].forEach(function (d) { face(L, [[0, h, 0], [d[0] * k * 0.55, h + 0.2, -k * 0.25], [d[0] * k * 0.6, h + 0.12, k * 0.3]], { s: 'rise', up: 1 }); }); return L; };
	W.keel = function () { var L = [], b = [], i; for (i = 0; i < 8; i++) b.push([Math.cos(i / 8 * 6.283) * 0.3, Math.sin(i / 8 * 6.283) * 0.3]); prism(L, shrink(b, 0.72, [0, 0]), -2.02, -1.74, { s: 'iron', top: 1.5, ao: 0 }); face(L, shrink(b, 0.72, [0, 0]).map(function (p) { return [p[0], -2.02, p[1]]; }), { s: 'iron', c: [0, 0, 0] }); return L; };
	W.clamp = clamp; W.mix = mix; W.mid = mid; W.face = face; W.sheet = sheet;
})();
/* ================= how it is seen =================
   W.view(host, o) draws the faces in host. o: {recs: [{id, items}], stones: [{id, size}], parcels: [{id, size, at}], how, total}.
   Nothing draws while nothing moves: every change goes through V.go, whose one frame loop ends with the last movement. */
(function () {
	'use strict';
	var W = window.W, mix = W.mix, clamp = W.clamp, el = U.el, cv = document.createElement('canvas').getContext('2d', { willReadFrequently: true }); cv.canvas.width = cv.canvas.height = 1;
	function lin(v) { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }
	function byte(v) { v = clamp(v, 0, 1); return Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055)); }
	var E = { out: function (t) { return 1 - Math.pow(1 - t, 4); }, io: function (t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }, spring: function (t) { return t >= 1 ? 1 : 1 - Math.exp(-6.2 * t) * Math.cos(7.4 * t) * (1 - t * t * t); }, drop: function (t) { return t < 0.72 ? Math.pow(t / 0.72, 2) : 1 - 0.09 * Math.sin((t - 0.72) / 0.28 * Math.PI); }, line: function (t) { return t; } };
	W.E = E;
	W.view = function (host, o) {
		var V = { p: null, gl: null, flat: K.flat(), flags: [], on: [] }, two = el('canvas', 'w-two', null, { 'aria-hidden': 'true' }), ctx = two.getContext('2d'), size = { w: 0, h: 0 }, tw = {}, raf = 0, dirty = true, seen = true, col = {}, light = {};
		host.insertBefore(two, host.firstChild);
		/* S pixels to a unit where the eye rests (tx, ty, tz), D how far the eye is, ph how high it stands, cx cy where that point falls in the host */
		var p = (V.p = { S: 46, D: 34, ph: 0.47, tx: 0, ty: 0, tz: 0, cx: 0, cy: 0, yaw: 0, Y: 0, ex: 0, sun: 0, links: 0, loose: 0, over: 0, land: 1, low: 0 });
		var Q = (V.Q = []), stones = (V.stones = []), parcels = (V.parcels = []), groups = [], over = null, chain = null, keel = null, sand = null, tone = function () { return 0; };

		/* ---- colours: the app's own tokens, read as the page has them ---- */
		var SLOTS = ['i0', 'i1', 'i2', 'i3', 'i4', 'iw', 'ig', 'il', 'ir', 'ip', 'it', 'iu', 'ih'], REST = ['s1', 's2', 's3', 'n1', 'n2', 'n3', 'iron', 'paper', 'paper2', 'rise', 'drop', 'fog'];
		function read() {
			var b = el('i', '', null, { css: 'display:none' }); host.appendChild(b); function get(v) { b.style.color = 'var(' + v + ')'; cv.clearRect(0, 0, 1, 1); cv.fillStyle = '#000'; cv.fillStyle = getComputedStyle(b).color; cv.fillRect(0, 0, 1, 1); var d = cv.getImageData(0, 0, 1, 1).data; return [lin(d[0]), lin(d[1]), lin(d[2])]; }
			col = {}; ['k-c1', 'k-c2', 'k-c3', 'k-c4', 'k-c5'].forEach(function (k) { b.className = 'i-k ' + k; SLOTS.forEach(function (s) { col[k + s] = get('--' + s); }); }); b.className = ''; REST.forEach(function (s) { col[s] = get('--w-' + s); });
			var night = document.documentElement.classList.contains('t-dark'); V.night = night; light = night ? { sun: [0.72, 0.8, 1], si: 0.62, sky: [0.62, 0.7, 1], gnd: [0.3, 0.28, 0.5], hi: 0.5 } : { sun: [1, 0.955, 0.87], si: 0.76, sky: [0.93, 0.91, 1], gnd: [0.8, 0.68, 0.62], hi: 0.5 }; b.remove();
		}
		function sunAt(t) { var a = mix(-0.98, -0.42, t), e = mix(0.74, 1.12, t), n = [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e) * 0.62], l = Math.hypot(n[0], n[1], n[2]); return [n[0] / l, n[1] / l, n[2] / l]; }
		function shade(n, L) { var h = 0.5 + 0.5 * n[1], d = Math.max(0, n[0] * L[0] + n[1] * L[1] + n[2] * L[2]) * light.si; return [0, 1, 2].map(function (i) { return mix(light.gnd[i], light.sky[i], h) * light.hi + light.sun[i] * d; }); }
		function dye(g, f) { var c = col[(g.tone || '') + f.s] || col[f.s] || [1, 0, 1], t = g.q == null ? 0 : tone(g.q, f.r, f), z = t < 0 ? 0.66 : 0; return z ? c.map(function (v, i) { return mix(v, col.fog[i], z); }) : c; }

		/* ---- the groups: each a list of faces and where they stand ---- */
		function group(name, f, at, more) { var g = Object.assign({ name: name, f: f, at: at }, more || {}); groups.push(g); return g; }
		function hung() { return { c: Math.cos(p.yaw), s: Math.sin(p.yaw), k: 1, px: 0, pz: 0, ox: 0, oy: 0, oz: 0, tx: 0, ty: p.Y, tz: 0 }; }
		function still() { return { c: 1, s: 0, k: 1, px: 0, pz: 0, ox: 0, oy: 0, oz: 0, tx: 0, ty: 0, tz: 0 }; }
		function put(a, q) { var x = (q[0] - a.px) * a.k + a.px + a.ox, y = q[1] * (a.ky == null ? 1 : a.ky) + a.oy, z = (q[2] - a.pz) * a.k + a.pz + a.oz; return [x * a.c + z * a.s + a.tx, y + a.ty, -x * a.s + z * a.c + a.tz]; }
		function out(q) { var a = hung(), e = p.ex, l = Math.hypot(q.dir[0], q.dir[1]) || 1; a.ox = q.dir[0] * e + p['x' + q.i]; a.oz = q.dir[1] * e + p['z' + q.i]; a.oy = p['l' + q.i] + (q.up || 0) * e; return a; }
		V.build = function (d) {
			o = Object.assign(o, d || {}); groups = []; Q.length = stones.length = parcels.length = 0; var sum = o.recs.reduce(function (a, k) { return a + k.size; }, 0) || 1, R = W.quarters(o.recs.map(function (k) { return k.size / sum; }));
			sand = o.land === false ? null : group('sand', W.sand(), still, { flat: true });
			/* the stone: every loan a block, its top as large on the ground scale as what is left of it */
			if (o.stones && o.stones.length) { var S = o.stones.reduce(function (a, s) { return a + s.size; }, 0), A = W.AREA * S / (o.total || sum), w = Math.sqrt(A * 1.5), h = A / w, r0 = [-w * 0.42, -h * 0.5, w * 0.58, h * 0.5], cell = (function () { var R = W.share(o.stones.map(function (s) { return s.size; }), [0, 0, 1, h * 10 / 6.2 / w]); return R.map(function (c) { var f = h * 10 / 6.2 / w; return c && [mix(r0[0], r0[2], c[0]), mix(r0[1], r0[3], c[1] / f), mix(r0[0], r0[2], c[2]), mix(r0[1], r0[3], c[3] / f)]; }); })(); V.pile = r0;
				var marks = []; cell.forEach(function (c) { if (c) W.face(marks, [[c[0] + 0.02, 0.012, c[1] + 0.02], [c[2] - 0.02, 0.012, c[1] + 0.02], [c[2] - 0.02, 0.012, c[3] - 0.02], [c[0] + 0.02, 0.012, c[3] - 0.02]], { s: 'n1', m: 0.8, up: 1 }); }); V.marks = group('marks', marks, still, { flat: true });
				o.stones.forEach(function (s, i) { if (!cell[i]) return; var b = W.block(cell[i], i), g = group('stone', b.f, function () { var a = still(); a.k = Math.sqrt(Math.max(0, p['s' + i])); a.px = b.c[0]; a.pz = b.c[1]; a.oy = -p['d' + i] * 0.85; a.off = p['d' + i] > 0.98; return a; }, { b: b, i: i, id: s.id }); stones.push(g); if (p['s' + i] == null) { p['s' + i] = 1; p['d' + i] = 0; } }); }
			var gone = o.stones && o.stones.length; chain = gone ? group('chain', W.link(), still, { many: true }) : null; keel = o.keel === false ? null : group('keel', W.keel(), hung);
			o.recs.forEach(function (k, i) {
				var q = W.quarter(k.id, R[i], k.items, o.how); q.i = i; q.size = k.size; var l = Math.hypot(q.c[0], q.c[1]) || 1; q.dir = o.dir ? o.dir[i] : [q.c[0] / l, q.c[1] / l]; q.face = Math.atan2(-q.c[0], q.c[1]); Q.push(q); ['l', 'x', 'z', 'n'].forEach(function (c) { if (p[c + i] == null) p[c + i] = 0; });
				var at = function () { return out(q); }; q.at = at; q.g = [group('rock', q.R, at, { tone: q.tone, q: i }), group('ground', q.G, at, { tone: q.tone, q: i, flat: true }), group('pieces', q.T, function () { var a = out(q); a.ky = 1 - 0.97 * p.low; return a; }, { tone: q.tone, q: i })];
			});
			over = group('over', [], hung, { over: true });
			(o.parcels || []).forEach(function (c, i) { var q = Q[c.q], t = q && q.plots.filter(function (x) { return x && x.id === c.id; })[0], at = t ? t.c : q.c, g = group('parcel', W.parcel(c.size), function () { var a = out(q), k = p['f' + i]; a.ox += at[0]; a.oz += at[1]; a.oy += (t ? t.h * 0.7 : 0.4) + (1 - k) * 7; a.off = k <= 0.001; return a; }, { i: i }); parcels.push(g); if (p['f' + i] == null) p['f' + i] = 0; });
			cover(); if (V.gl) V.gl.build(); dirty = true;
		};
		/* the part of each quarter's ground that is lit: share of it, near to far, exactly as large as that part is */
		var part = null; function cover() { if (!over) return; over.f = []; over.each = []; if (!part || p.over <= 0) return; part.forEach(function (s, i) { var q = Q[i], k = s * p.over; if (!q || k <= 0.0005) return; var L = [], r = q.r; W.sheet(L, [r[0], r[3] - (r[3] - r[1]) * k, r[2], r[3]], q.id === 'cash' ? -0.05 : 0.02, { s: 'ig' }, 0.45); L.forEach(function (f) { f.tone = q.tone; f.q = q; over.f.push(f); }); }); }
		V.part = function (s, now) { if (s) { part = s; p.over = now ? 1 : 0; V.go({ over: 1 }, 520, E.out); } else { V.go({ over: 0 }, 260, E.out, 0, function () { part = null; }); } };
		V.tone = function (go) { tone = go || function () { return 0; }; if (V.gl) V.gl.dye(); wake(); };

		/* ---- where a point falls ---- */
		function eye(q) { var x = q[0] - p.tx, y = q[1] - p.ty, z = q[2] - p.tz, c = Math.cos(p.ph), s = Math.sin(p.ph), d = p.D - (y * s + z * c), k = p.S * p.D / d; return [p.cx + x * k, p.cy - (y * c - z * s) * k, d]; }
		V.eye = eye; V.of = function (q, pt) { return eye(put(q.at(), pt)); }; V.hung = function (pt) { return eye(put(hung(), pt)); };

		/* ---- the painter: far faces first, on a flat canvas ---- */
		function css(c, e, m) { return 'rgb(' + byte(c[0] * e[0] * m) + ',' + byte(c[1] * e[1] * m) + ',' + byte(c[2] * e[2] * m) + ')'; }
		function paint() {
			var L = sunAt(p.sun), dpr = Math.min(2, devicePixelRatio || 1); if (two.width !== Math.round(size.w * dpr) || two.height !== Math.round(size.h * dpr)) { two.width = Math.round(size.w * dpr); two.height = Math.round(size.h * dpr); } ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, size.w, size.h); ctx.lineJoin = 'round';
			function faces(g, a, list, sorted) {
				var v = []; list.forEach(function (f) { if (f.w === 1) return; var n = f.n, w = [n[0] * a.c + n[2] * a.s, n[1], -n[0] * a.s + n[2] * a.c], s = f.p.map(function (q) { return eye(put(a, q)); }), A = 0, d = 0; s.forEach(function (q, i) { var r = s[(i + 1) % s.length]; A += q[0] * r[1] - r[0] * q[1]; d += q[2]; }); var c = Math.cos(p.ph), si = Math.sin(p.ph); if (w[1] * si + w[2] * c < -0.12) return; v.push({ s: s, d: d / s.length, f: f, w: w }); });
				if (sorted !== false) v.sort(function (a, b) { return b.d - a.d; });
				v.forEach(function (q) { var f = q.f, c = dye(f.tone ? { tone: f.tone } : g, f), m = f.m.length ? f.m.reduce(function (x, y) { return x + y; }, 0) / f.m.length : f.m, z = f.g && V.night ? css(c, [1, 1, 1], 1) : css(c, shade(q.w, L), m); ctx.beginPath(); q.s.forEach(function (t, i) { if (i) ctx.lineTo(t[0], t[1]); else ctx.moveTo(t[0], t[1]); }); ctx.closePath(); ctx.fillStyle = z; ctx.fill(); ctx.strokeStyle = z; ctx.lineWidth = 0.7; ctx.stroke(); });
			}
			function blot(pts, alpha) { if (pts.length < 3) return; ctx.beginPath(); pts.forEach(function (t, i) { if (i) ctx.lineTo(t[0], t[1]); else ctx.moveTo(t[0], t[1]); }); ctx.closePath(); ctx.fillStyle = 'rgba(' + (V.night ? '4,8,22,' : '34,28,66,') + alpha + ')'; ctx.fill(); }
			function hull(a) { a = a.slice().sort(function (p, q) { return p[0] - q[0] || p[1] - q[1]; }); var h = [], i, k; function x(o, a, b) { return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]); } for (i = 0; i < a.length; i++) { while (h.length > 1 && x(h[h.length - 2], h[h.length - 1], a[i]) <= 0) h.pop(); h.push(a[i]); } for (k = h.length + 1, i = a.length - 2; i >= 0; i--) { while (h.length >= k && x(h[h.length - 2], h[h.length - 1], a[i]) <= 0) h.pop(); h.push(a[i]); } h.pop(); return h; }
			function cast(q, y) { var t = (q[1] - y) / L[1]; return [q[0] - L[0] * t, y, q[2] - L[2] * t]; }
			if (sand && p.land > 0) { ctx.globalAlpha = p.land; faces(sand, still(), sand.f); if (V.marks) faces(V.marks, still(), V.marks.f, false); if (p.ex < 0.02) { var hang = []; Q.forEach(function (q) { q.rim.forEach(function (t) { hang.push(eye(cast(put(q.at(), [t[0], 0, t[1]]), 0.02))); }); q.R.forEach(function (f) { f.p.forEach(function (t) { hang.push(eye(cast(put(q.at(), t), 0.02))); }); }); }); blot(hull(hang), 0.2); }
				stones.slice().sort(function (a, b) { return a.b.c[1] - b.b.c[1]; }).forEach(function (g) { var a = g.at(), h = []; if (a.off || a.k < 0.01) return; g.f.forEach(function (f) { f.p.forEach(function (t) { h.push(eye(cast(put(a, t), 0.015))); }); }); blot(hull(h), 0.26); }); stones.slice().sort(function (a, b) { return a.b.c[1] - b.b.c[1]; }).forEach(function (g) { var a = g.at(); if (!a.off && a.k > 0.01) faces(g, a, g.f); }); ctx.globalAlpha = 1; }
			if (chain && p.loose < 1) { ctx.globalAlpha = 1 - p.loose; ctx.strokeStyle = css(col.iron, [0.86, 0.86, 0.86], 1); for (var i = 0; i < Math.ceil(p.links); i++) { var b = eye([0, V.linkY(i), 0]), k = b[2] ? p.S * p.D / b[2] : p.S; ctx.lineWidth = 0.055 * k; ctx.beginPath(); ctx.ellipse(b[0], b[1], (i % 2 ? 0.02 : 0.085) * k, 0.15 * k * Math.cos(p.ph), 0, 0, 6.2832); ctx.stroke(); } ctx.globalAlpha = 1; }
			if (keel && p.ex < 0.02) faces(keel, hung(), keel.f);
			Q.slice().sort(function (a, b) { return V.of(b, [b.c[0], 0, b.c[1]])[2] - V.of(a, [a.c[0], 0, a.c[1]])[2]; }).forEach(function (q) {
				var a = q.at(); faces(q.g[0], a, q.R); faces(q.g[1], a, q.G, false); faces(over, a, over.f.filter(function (f) { return f.q === q; }), false);
				ctx.save(); ctx.beginPath(); q.rim.forEach(function (t, i) { var s = eye(put(a, [t[0], 0, t[1]])); if (i) ctx.lineTo(s[0], s[1]); else ctx.moveTo(s[0], s[1]); }); ctx.closePath(); ctx.clip(); var by = {}; q.T.forEach(function (f) { (by[f.r] = by[f.r] || []).push(f); }); q.plots.forEach(function (t) { if (!t || !by[t.k]) return; var h = []; by[t.k].forEach(function (f) { f.p.forEach(function (x) { h.push(eye(cast(put(a, x), a.ty + a.oy))); }); }); if (p.low < 0.5) blot(hull(h), 0.2); }); ctx.restore();
				q.plots.filter(Boolean).map(function (t) { return { t: t, d: eye(put(a, [t.c[0], 0, t.c[1]]))[2] }; }).sort(function (x, y) { return y.d - x.d; }).forEach(function (x) { if (by[x.t.k]) { var b = q.g[2].at(); if (V.lit && V.lit.q === q.i && V.lit.k === x.t.k) b.oy += 0.32 * p['n' + q.i]; faces(q.g[2], b, by[x.t.k]); } });
				parcels.forEach(function (g) { var b = g.at(); if (!b.off && o.parcels[g.i].q === q.i) faces(g, b, g.f); });
			});
		}
		/* links hang from the keel: one for every step of what is ours, the lowest still half in its stone */
		V.linkY = function (i) { return p.Y - 2.06 - (i + 0.5) * o.pitch; };

		/* ---- three.js: the same faces, the same light, real shadows ---- */
		function GL(T) {
			var G = {}, ren = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' }), sc = new T.Scene(), cam = new T.Camera(), sun = new T.DirectionalLight(0xffffff, 1), hemi = new T.HemisphereLight(0xffffff, 0xffffff, 1), meshes = [], tris = 0, c3 = ren.domElement;
			c3.className = 'w-three'; c3.setAttribute('aria-hidden', 'true'); ren.shadowMap.enabled = true; ren.shadowMap.type = T.PCFShadowMap; ren.shadowMap.autoUpdate = false; sc.add(sun, sun.target, hemi); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 5; sun.shadow.normalBias = 0.03; sun.shadow.bias = -0.0006; cam.matrixAutoUpdate = false; cam.isPerspectiveCamera = true;
			var mat = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide, shadowSide: T.DoubleSide }), glow = new T.MeshBasicMaterial({ vertexColors: true }), lay = new T.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
			/* unglazed: a fine grain that belongs to the thing, not to the screen */
			[mat, lay].forEach(function (m) { m.onBeforeCompile = function (s) { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGr;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGr = position * 26.0;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vGr;\nfloat grain(vec3 q) { return fract(sin(dot(q, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }').replace('#include <color_fragment>', '#include <color_fragment>\nvec3 gc = floor(vGr); vec3 gf = smoothstep(0.0, 1.0, fract(vGr));\nfloat gn = mix(mix(grain(gc), grain(gc + vec3(1.0, 0.0, 0.0)), gf.x), mix(grain(gc + vec3(0.0, 1.0, 1.0)), grain(gc + vec3(1.0, 1.0, 1.0)), gf.x), gf.y);\ndiffuseColor.rgb *= 0.955 + 0.09 * gn;'); }; });
			function fill(g, m) { var f = m.userData.f, c = m.geometry.attributes.color, a = c.array, n = 0; f.forEach(function (x) { var d = dye(x.tone ? { tone: x.tone } : g, x), k; for (k = 1; k < x.p.length - 1; k++) [0, k, k + 1].forEach(function (i) { var s = x.m.length ? x.m[i] : x.m; a[n++] = d[0] * s; a[n++] = d[1] * s; a[n++] = d[2] * s; }); }); c.needsUpdate = true; }
			function mesh(g, f, m) { var n = 0, geo = new T.BufferGeometry(), pos, nor, i = 0, r = {}; f.forEach(function (x) { n += (x.p.length - 2) * 3; }); pos = new Float32Array(n * 3); nor = new Float32Array(n * 3); f.forEach(function (x) { var from = i; for (var k = 1; k < x.p.length - 1; k++) [0, k, k + 1].forEach(function (j) { pos[i] = x.p[j][0]; pos[i + 1] = x.p[j][1]; pos[i + 2] = x.p[j][2]; nor[i] = x.n[0]; nor[i + 1] = x.n[1]; nor[i + 2] = x.n[2]; i += 3; }); (r[x.r] = r[x.r] || []).push([from, i]); }); geo.setAttribute('position', new T.BufferAttribute(pos, 3)); geo.setAttribute('normal', new T.BufferAttribute(nor, 3)); geo.setAttribute('color', new T.BufferAttribute(new Float32Array(n * 3), 3)); var x = new T.Mesh(geo, m); x.matrixAutoUpdate = false; x.frustumCulled = false; x.userData = { f: f, g: g, r: r, y0: pos.slice() }; x.castShadow = m !== glow && !g.flat && !g.over; x.receiveShadow = m !== glow; fill(g, x); return x; }
			function drop() { meshes.forEach(function (m) { sc.remove(m); m.geometry.dispose(); if (m.dispose) m.dispose(); }); meshes = []; }
			G.build = function () {
				drop(); groups.forEach(function (g) { g.m = []; var f = g.f.filter(function (x) { return x.w !== 2; }), a = f.filter(function (x) { return !x.g; }), b = f.filter(function (x) { return x.g; }); if (g.over) return; [[a, g.name === 'marks' ? lay : mat], [b, V.night ? glow : mat]].forEach(function (t) { if (!t[0].length) return; var m = mesh(g, t[0], t[1]), n; if (g.many) { n = new T.InstancedMesh(m.geometry, mat, 64); n.count = 0; n.userData = m.userData; n.castShadow = n.receiveShadow = true; n.frustumCulled = false; n.matrixAutoUpdate = false; m = n; } g.m.push(m); meshes.push(m); sc.add(m); }); });
			};
			G.dye = function () { if (V.night !== G.night) { G.night = V.night; G.build(); return; } meshes.forEach(function (m) { fill(m.userData.g, m); }); };
			var mt = new T.Matrix4(), b0 = new T.Vector3(), b1 = new T.Vector3(), b2 = new T.Vector3(), raised = null;
			function lift() { var l = V.lit, was = raised; [was, l].forEach(function (x, i) { if (!x || (i === 0 && l && x.q === l.q && x.k === l.k)) return; var q = Q[x.q]; if (!q) return; q.g[2].m.forEach(function (m) { var a = m.geometry.attributes.position, y = m.userData.y0, r = m.userData.r[x.k], h = i ? 0.32 * p['n' + x.q] : 0; if (!r) return; r.forEach(function (s) { for (var j = s[0]; j < s[1]; j += 3) a.array[j + 1] = y[j + 1] + h; }); a.needsUpdate = true; }); }); raised = l ? { q: l.q, k: l.k } : null; }
			G.draw = function () {
				var c = Math.cos(p.ph), s = Math.sin(p.ph), w = size.w, h = size.h, n = Math.max(2, p.D - 26), f = p.D + 44, e = cam.projectionMatrix.elements;
				cam.matrix.makeBasis(b0.set(1, 0, 0), b1.set(0, c, -s), b2.set(0, s, c)).setPosition(p.tx, p.ty + p.D * s, p.tz + p.D * c); e.fill(0); e[0] = 2 * p.S * p.D / w; e[5] = 2 * p.S * p.D / h; e[8] = 1 - 2 * p.cx / w; e[9] = 2 * p.cy / h - 1; e[10] = -(f + n) / (f - n); e[11] = -1; e[14] = -2 * f * n / (f - n); cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); cam.matrixWorldNeedsUpdate = true;
				var L = sunAt(p.sun), my = p.Y * 0.5; sun.color.setRGB(light.sun[0], light.sun[1], light.sun[2]); sun.intensity = light.si * Math.PI; hemi.color.setRGB(light.sky[0], light.sky[1], light.sky[2]); hemi.groundColor.setRGB(light.gnd[0], light.gnd[1], light.gnd[2]); hemi.intensity = light.hi * Math.PI; sun.target.position.set(0, my, 0); sun.position.set(L[0] * 24, my + L[1] * 24, L[2] * 24); var r = 7.6 + p.ex * 1.1 + my * 0.35, S = sun.shadow.camera; S.left = -r; S.right = r; S.top = r; S.bottom = -r; S.near = 4; S.far = 46; S.updateProjectionMatrix();
				groups.forEach(function (g) { if (g.over || !g.m) return; var a = g.at(); g.m.forEach(function (m) { m.visible = !(a.off || a.k < 0.01 || (g.name === 'keel' && p.ex > 0.02) || ((g.name === 'sand' || g.name === 'marks' || g.name === 'stone') && p.land <= 0) || (g.many && p.loose >= 1)); if (g.many) { m.count = Math.min(64, Math.ceil(p.links)); for (var i = 0; i < m.count; i++) { mt.makeRotationY(i % 2 ? Math.PI / 2 : 0); mt.setPosition(0, V.linkY(i) - p.loose * p.loose * 9, 0); m.setMatrixAt(i, mt); } m.instanceMatrix.needsUpdate = true; return; } var ky = a.ky == null ? 1 : a.ky, x0 = a.px * (1 - a.k) + a.ox, z0 = a.pz * (1 - a.k) + a.oz; m.matrix.set(a.c * a.k, 0, a.s * a.k, a.c * x0 + a.s * z0 + a.tx, 0, ky, 0, a.oy + a.ty, -a.s * a.k, 0, a.c * a.k, -a.s * x0 + a.c * z0 + a.tz, 0, 0, 0, 1); m.matrixWorldNeedsUpdate = true; }); });
				lift(); if (G.ov) { sc.remove(G.ov); G.ov.geometry.dispose(); G.ov = null; } if (over.f.length) { var v = over.f.filter(function (x) { return x.w !== 2; }).map(function (x) { var a = x.q.at(); return Object.assign({}, x, { p: x.p.map(function (t) { return put(a, t); }) }); }); G.ov = mesh(over, v, lay); G.ov.matrix.identity(); sc.add(G.ov); }
				ren.shadowMap.needsUpdate = true; ren.render(sc, cam); G.tris = ren.info.render.triangles; G.calls = ren.info.render.calls;
			};
			G.size = function () { ren.setPixelRatio(Math.min(2, devicePixelRatio || 1)); ren.setSize(size.w, size.h, false); };
			G.free = function () { drop(); [mat, glow, lay].forEach(function (m) { m.dispose(); }); sun.shadow.dispose(); ren.dispose(); ren.forceContextLoss(); c3.remove(); };
			c3.addEventListener('webglcontextlost', function (e) { e.preventDefault(); if (V.gl) { V.gl = null; c3.remove(); two.style.display = ''; V.flat = true; wake(); } });
			G.night = V.night; G.c3 = c3; return G;
		}

		/* ---- one frame, and the loop that ends ---- */
		function draw() { dirty = false; if (!size.w || !o.recs) return; if (V.pre) V.pre(p); if (part || over.f.length) cover(); if (V.gl) V.gl.draw(); else paint(); V.on.forEach(function (go) { go(V); }); V.frames = (V.frames || 0) + 1; }
		function wake() { dirty = true; if (!raf && seen) raf = requestAnimationFrame(tick); }
		function tick(t) { raf = 0; var k, live = false, ends = []; for (k in tw) { var x = tw[k], f = clamp((t - x.t) / x.ms, 0, 1); if (t < x.t) { live = true; continue; } if (x.a == null) x.a = p[k]; p[k] = f >= 1 ? x.b : mix(x.a, x.b, x.e(f)); if (f >= 1) { delete tw[k]; if (x.done) ends.push(x.done); } else live = true; dirty = true; } if (dirty) draw(); ends.forEach(function (go) { go(); }); if ((live || dirty) && seen && !raf) raf = requestAnimationFrame(tick); }
		V.wake = wake;
		/* every movement: from where it is now to where it goes, so a new one always takes over cleanly; drawn flat, or under Reduce Motion, it is simply there */
		V.go = function (to, ms, e, wait, done) { var still = K.reduced() || V.flat || !V.gl || !ms, now = performance.now(), last = Object.keys(to).length; Object.keys(to).forEach(function (k) { last--; if (still) { delete tw[k]; p[k] = to[k]; } else tw[k] = { a: wait ? null : p[k], b: to[k], t: now + (wait || 0), ms: ms, e: e || E.out, done: last ? null : done }; }); if (still) { if (done) { draw(); done(); } wake(); } else wake(); };
		V.stop = function () { Object.keys(tw).forEach(function (k) { p[k] = tw[k].b; }); tw = {}; wake(); };
		V.moving = function () { return Object.keys(tw).length > 0; };
		/* what is under a point: the nearest quarter, and the piece on it */
		function inside(P, x, y) { var c = false; for (var i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > y) !== (P[j][1] > y) && x < (P[j][0] - P[i][0]) * (y - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; }
		V.hit = function (x, y) {
			var best = null; Q.forEach(function (q) { var a = q.at(); q.plots.forEach(function (t) { if (!t) return; var c = eye(put(a, [t.c[0], t.h * 0.5, t.c[1]])), pts = W.edge(t.r, 0.6); [0, t.h].forEach(function (h, j) { var k = j ? 0.7 : 1, P = pts.map(function (z) { return eye(put(a, [mix(t.c[0], z[0], k), h, mix(t.c[1], z[1], k)])); }); if (inside(P, x, y)) { var d = c[2] - j * 0.4; if (!best || d < best.d) best = { q: q.i, k: t.k, id: t.id, d: d }; } }); }); if (!best && inside(q.rim.map(function (z) { return eye(put(a, [z[0], 0, z[1]])); }), x, y)) best = { q: q.i, k: null, d: 99 }; });
			if (!best && V.pile && p.land > 0) stones.forEach(function (g) { var a = g.at(), b = g.b.r; if (a.off) return; [0, 0.6].forEach(function (h) { if (inside([[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]]].map(function (z) { return eye(put(a, [z[0], h, z[1]])); }), x, y)) best = { stone: g.i }; }); }); return best;
		};
		V.fit = function (w, h) { size.w = w; size.h = h; [two].concat(V.gl ? [V.gl.c3] : []).forEach(function (c) { c.style.width = w + 'px'; c.style.height = h + 'px'; }); if (V.gl) V.gl.size(); wake(); };
		V.draw = function () { if (raf) { cancelAnimationFrame(raf); raf = 0; } draw(); };
		new IntersectionObserver(function (a) { seen = a[a.length - 1].isIntersecting; if (seen && (dirty || V.moving())) wake(); }).observe(host);
		new MutationObserver(function () { var was = V.night; read(); if (was !== V.night) { if (V.gl) V.gl.dye(); wake(); } }).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
		addEventListener('pagehide', function () { if (V.gl) { V.gl.free(); V.gl = null; two.style.display = ''; } });
		addEventListener('pageshow', function (e) { if (e.persisted) { wake(); V.load(V.ready); } });
		/* the drawn still is there first; the real one takes its place in the very same pose */
		V.load = function (then) { V.ready = then; if (V.flat) { then(false); return; } var url = window.THREE_URL || new URL('kit/vendor/three.module.min.js', U.HERE).href; import(url).then(function (T) { try { V.gl = GL(T); V.gl.build(); host.insertBefore(V.gl.c3, two); V.fit(size.w, size.h); V.draw(); two.style.display = 'none'; then(true); } catch (e) { V.gl = null; V.flat = true; wake(); then(false); } }, function () { V.flat = true; wake(); then(false); }); };
		read(); V.read = read; return V;
	};

	/* ---- plates over the scene: each a real button on a pole that stands on what it names; none covers another ---- */
	W.plates = function (V, list, box, o) {
		o = o || {}; var got = list.filter(function (f) { return !f.off; }).map(function (f) { var a = f.at(); return { f: f, x: a[0], y: a[1], d: a[2], w: f.w, h: f.h, up: f.up == null ? 54 : f.up }; }).sort(function (a, b) { return b.y - a.y; }), put = (o.avoid || []).map(function (r) { return { X: r[0], Y: r[1], w: r[2], h: r[3], fixed: true }; });
		function meets(g, x, y) { for (var i = 0; i < put.length; i++) { var b = put[i]; if (x < b.X + b.w + 5 && x + g.w + 5 > b.X && y < b.Y + b.h + 5 && y + g.h + 5 > b.Y) return b; } return null; }
		got.forEach(function (g) { var X = clamp(g.x - g.w / 2, box[0], box[2] - g.w), Y = clamp(g.y - g.up - g.h, box[1], (box[3] || 1e5) - g.h), best = null; /* the nearest free place: above first, then beside, then below */
			for (var dy = 0; dy <= 260; dy += 7) [-1, 1].forEach(function (s) { [0, -28, 28, -56, 56, -92, 92].forEach(function (dx) { var x = clamp(X + dx, box[0], box[2] - g.w), y = Y + s * dy, c = Math.abs(dx) * 1.15 + dy * (s > 0 ? 1.9 : 1); if (y < box[1] || y + g.h > (box[3] || 1e5) || (best && c >= best.c) || meets(g, x, y)) return; best = { x: x, y: y, c: c }; }); }); g.X = best ? best.x : X; g.Y = best ? best.y : Y; put.push(g); });
		got.forEach(function (g) { var n = g.f.el; n.style.transform = 'translate(' + g.X.toFixed(1) + 'px,' + g.Y.toFixed(1) + 'px)'; if (g.f.pole) { var x = clamp(g.x, g.X + 10, g.X + g.w - 10), from = g.Y + g.h / 2, len = g.y - from, slant = g.x - x, l = Math.hypot(len, slant), show = o.poles !== false && (g.y > g.Y + g.h + 3 || g.y < g.Y - 3 || Math.abs(slant) > 4); g.f.pole.style.visibility = g.f.foot.style.visibility = show ? '' : 'hidden'; g.f.pole.style.transform = 'translate(' + (x - 1).toFixed(1) + 'px,' + from.toFixed(1) + 'px) rotate(' + (-Math.atan2(slant, len)).toFixed(4) + 'rad) scaleY(' + (l / 100).toFixed(3) + ')'; g.f.foot.style.transform = 'translate(' + (g.x - 4).toFixed(1) + 'px,' + (g.y - 4).toFixed(1) + 'px)'; } n.style.zIndex = 20 + Math.round(40 - g.d); });
	};

})();
/* ================= what both pages do with it: the records as pieces, the sky, the turning ================= */
(function () {
	'use strict';
	var W = window.W, inside = document.getElementById('device') || document.body, el = U.el, A = K.all.assets, H = K.all.home.page;
	/* a record's worth in pounds, as the document says it: its own figure, or the one beside it */
	W.worth = function (r) { return +(r.fig.currency === A.currency ? r.fig.amount : r.alt ? r.alt.amount : r.fig.amount); };
	W.recs = function () { return A.groups.map(function (g) { return { id: g.id, size: U.hidden ? 1 : +g.total.amount, name: g.name, items: g.rows.map(function (r) { return { id: r.id, name: r.name, size: U.hidden ? 1 : W.worth(r), kind: r.pic.kind, pic: U.hidden ? { kind: 'one' } : r.pic, liq: r.tags.liquidity }; }) }; }); };
	W.groups = A.groups; W.kind = function (id) { return A.groups.filter(function (g) { return g.id === id; })[0]; }; W.find = function (id) { var out = null; A.groups.forEach(function (g, q) { g.rows.forEach(function (r, k) { if (r.id === id) out = { g: g, r: r, q: q, k: k }; }); }); return out; };
	W.tone = function (id) { return (W.KINDS[id] || {}).t || 'k-c2'; };
	W.home = H;
	/* clouds at three depths: as the island turns, the near ones pass faster than the far ones */
	W.sky = function (host, w, h, list) { U.empty(host); host.appendChild(el('div', 'dawn')); host.appendChild(U.night(w, h, w > 760 ? w * 0.62 : w * 0.86, w > 760 ? 40 : 26)); var c = list.map(function (l) { var n = U.cloud(l[0], l[3] * w); n.style.left = l[1] * w + 'px'; n.style.top = l[2] * h + 'px'; n.style.opacity = l[4] < 0.6 ? 0.72 : 1; host.appendChild(n); return { n: n, k: l[4] }; }); return function (p) { c.forEach(function (x) { x.n.style.transform = 'translate(' + (Math.sin(p.yaw) * 46 * x.k).toFixed(1) + 'px,' + ((p.drift || 0) * 30 * x.k).toFixed(1) + 'px)'; }); }; };
	/* a finger, a mouse or the arrow keys turn it; a press that did not move is a press on what is there */
	W.turning = function (V, scene, o) {
		var n = el('div', 'w-turn', null, { role: 'slider', tabindex: '0', 'aria-label': o.label, 'aria-valuemin': 0, 'aria-valuemax': 359 }), down = null, p = V.p; scene.insertBefore(n, scene.querySelector('.w-flag, .h-gauge, .w-tools'));
		function say() { n.setAttribute('aria-valuenow', Math.round(((p.yaw * 57.3) % 360 + 360) % 360)); n.setAttribute('aria-valuetext', o.say()); }
		n.addEventListener('pointerdown', function (e) { if (e.button) return; down = { x: e.clientX, y: e.clientY, yaw: p.yaw, ph: p.ph, far: 0, last: e.clientX, t: e.timeStamp, v: 0 }; try { n.setPointerCapture(e.pointerId); } catch (x) { /* a made-up pointer */ } });
		n.addEventListener('pointermove', function (e) { if (!down) return; var dx = e.clientX - down.x, dy = e.clientY - down.y; down.far = Math.max(down.far, Math.hypot(dx, dy)); if (down.far < 6) return; scene.classList.add('held'); var dt = Math.max(1, e.timeStamp - down.t); down.v = 0.7 * down.v + 0.3 * (e.clientX - down.last) / dt; down.last = e.clientX; down.t = e.timeStamp; V.go({ yaw: down.yaw + dx / (o.reach ? o.reach() : 230), ph: o.lean === false ? p.ph : W.clamp(down.ph + (e.pointerType === 'mouse' ? dy * 0.0016 : 0), 0.3, 0.68) }, 0); });
		function up(e) { if (!down) return; var d = down; down = null; scene.classList.remove('held'); if (e.type === 'pointerup' && d.far < 6) { var r = scene.getBoundingClientRect(); o.press(V.hit(e.clientX - r.left, e.clientY - r.top)); return; } if (d.far >= 6) { V.go({ yaw: p.yaw + W.clamp(d.v * 0.7, -0.5, 0.5), ph: d.ph }, 620, W.E.out, 0, say); if (o.turned) o.turned(); } }
		n.addEventListener('pointerup', up); n.addEventListener('pointercancel', up);
		n.addEventListener('keydown', function (e) { var s = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (s) { e.preventDefault(); V.go({ yaw: p.yaw + s * Math.PI / 9 }, 320, W.E.out, 0, say); if (o.turned) o.turned(); } else if (e.key === 'Home') { e.preventDefault(); V.go({ yaw: 0 }, 420, W.E.out, 0, say); } });
		n.say = say; say(); return n;
	};
	W.round = function (from, to) { var d = (to - from) % (2 * Math.PI); if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; return from + d; };
	W.tool = function (icon, words, name, go) { return el('button', 'w-tool', [U.icon(icon), words ? el('span', '', words) : null], { type: 'button', 'aria-label': name, go: go }); };
	/* on a phone, what was pressed and its answer are brought into one view, under whatever stays put at the top */
	W.toView = function (n) { var s = K.scroller; if (!s) return; var r = n.getBoundingClientRect(), top = 0, x = r.left + 20; for (var y = 4; y < 260; y += 8) { var e = document.elementFromPoint(x, y), hit = false; if (inside.shadowRoot) { var d = inside.shadowRoot.elementFromPoint(x, y); if (d && !inside.contains(d) && d !== inside && getComputedStyle(d).position !== 'static') hit = true; } if (hit || !e) top = y + 8; } if (K.device === 'iphone') top = Math.max(top, 166); s.scrollBy({ top: r.top - top - 6, behavior: K.reduced() ? 'auto' : 'smooth' }); };
	/* the theme goes with a link to the other page */
	W.href = function (page, more) { return document.documentElement.dataset.option + '-' + page + '-' + K.device + '.html#' + (document.documentElement.classList.contains('t-dark') ? 'dark' : 'light') + (location.hash.indexOf('calm') > 0 ? '-calm' : '') + (location.hash.indexOf('flat') > 0 ? '-flat' : '') + (more ? '&' + more : ''); };
	W.size = function (scene, go) { var w = 0, h = 0; function at() { var r = scene.getBoundingClientRect(), a = Math.round(r.width), b = Math.round(r.height); if (a && b && (a !== w || b !== h)) { w = a; h = b; go(w, h); } } new ResizeObserver(at).observe(scene); at(); };
})();
