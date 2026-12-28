/* MA-496, option 1c, Tickets out: what every page of it shares. window.TK holds the engraver (skies, clouds, trains, rosettes, a scene for each
   debt, the aqueduct), the ticket, the turning letters, the pop-up and the small print. Every line is drawn by formula from the record's figures. */
(function () {
	'use strict';
	var NS = 'http://www.w3.org/2000/svg', ALL = K.all, MIN = '−';
	var TK = (window.TK = { hidden: false, again: [] });
	var IC = {
		'chevron-left': [["path",{"d":"m15 18-6-6 6-6"}]],
		'chevron-right': [["path",{"d":"m9 18 6-6-6-6"}]],
		'x': [["path",{"d":"M18 6 6 18"}],["path",{"d":"m6 6 12 12"}]],
		'pencil': [["path",{"d":"M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"}],["path",{"d":"m15 5 4 4"}]],
		'square-pen': [["path",{"d":"M12 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"}],["path",{"d":"M18.375 2.625a1 1 0 0 1 3 3l-9.013 9.014a2 2 0 0 1-.853.505l-2.873.84a.5.5 0 0 1-.62-.62l.84-2.873a2 2 0 0 1 .506-.852z"}]],
		'house': [["path",{"d":"M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"}],["path",{"d":"M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"}]],
		'building-2': [["path",{"d":"M10 12h4"}],["path",{"d":"M10 8h4"}],["path",{"d":"M14 21v-3a2 2 0 0 0-4 0v3"}],["path",{"d":"M6 10H4a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-2"}],["path",{"d":"M6 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16"}]],
		'car': [["path",{"d":"M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2"}],["circle",{"cx":"7","cy":"17","r":"2"}],["path",{"d":"M9 17h6"}],["circle",{"cx":"17","cy":"17","r":"2"}]],
		'hand-coins': [["path",{"d":"M11 15h2a2 2 0 1 0 0-4h-3c-.6 0-1.1.2-1.4.6L3 17"}],["path",{"d":"m7 21 1.6-1.4c.3-.4.8-.6 1.4-.6h4c1.1 0 2.1-.4 2.8-1.2l4.6-4.4a2 2 0 0 0-2.75-2.91l-4.2 3.9"}],["path",{"d":"m2 16 6 6"}],["circle",{"cx":"16","cy":"9","r":"2.9"}],["circle",{"cx":"6","cy":"5","r":"3"}]],
		'smartphone': [["rect",{"x":"6","y":"2","width":"12","height":"20","rx":"2","ry":"2"}],["path",{"d":"M12 18h.01"}]],
		'check': [["path",{"d":"M20 6 9 17l-5-5"}]],
		'info': [["circle",{"cx":"12","cy":"12","r":"10"}],["path",{"d":"M12 16v-4"}],["path",{"d":"M12 8h.01"}]],
		'repeat-2': [["path",{"d":"m2 9 3-3 3 3"}],["path",{"d":"M13 18H7a2 2 0 0 1-2-2V6"}],["path",{"d":"m22 15-3 3-3-3"}],["path",{"d":"M11 6h6a2 2 0 0 1 2 2v10"}]],
		'credit-card': [["rect",{"width":"20","height":"14","x":"2","y":"5","rx":"2"}],["line",{"x1":"2","x2":"22","y1":"10","y2":"10"}],["path",{"d":"M6 14h2"}]],
		'landmark': [["path",{"d":"M10 18v-7"}],["path",{"d":"M11.119 2.205a2 2 0 0 1 1.762 0l7.84 3.846A.5.5 0 0 1 20.5 7h-17a.5.5 0 0 1-.22-.949z"}],["path",{"d":"M14 18v-7"}],["path",{"d":"M18 18v-7"}],["path",{"d":"M3 22h18"}],["path",{"d":"M6 18v-7"}]],
		'layers': [["path",{"d":"M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83z"}],["path",{"d":"M2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12"}],["path",{"d":"M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17"}]],
		'calendar-days': [["path",{"d":"M8 2v3"}],["path",{"d":"M16 2v3"}],["rect",{"x":"3","y":"3","width":"18","height":"18","rx":"2"}],["path",{"d":"M3 9h18"}],["path",{"d":"M8 13h.01"}],["path",{"d":"M12 13h.01"}],["path",{"d":"M16 13h.01"}],["path",{"d":"M8 17h.01"}],["path",{"d":"M12 17h.01"}],["path",{"d":"M16 17h.01"}]]
	};

	/* ---------- making things ---------- */
	function s(tag, at, kids) { var n = document.createElementNS(NS, tag); Object.keys(at || {}).forEach(function (k) { if (at[k] != null) n.setAttribute(k, at[k]); }); [].concat(kids || []).forEach(function (k) { n.appendChild(k); }); return n; }
	/* words into a node; while amounts are hidden, every amount and share in them goes behind the app's own mask */
	function words(n, t) {
		String(t).split(/([₹£]\d[\d,]*(?:\.\d+)?(?<!,)|\d+(?:\.\d+)?%)/).forEach(function (w, i) {
			if (i % 2 && TK.hidden) { var m = document.createElement('span'); m.className = 'mp-mask'; m.dataset.ccy = w[0] === '₹' ? 'INR' : w[0] === '£' ? 'GBP' : 'none'; n.appendChild(m); }
			else if (w) n.appendChild(document.createTextNode(w.replace(/ · /g, '\u00a0· ')));
		}); return n;
	}
	function plain(t) { return TK.hidden ? String(t).replace(/[₹£]\d[\d,]*(?:\.\d+)?(?<!,)|\d+(?:\.\d+)?%/g, 'hidden') : String(t); }
	/* h(tag, class, kids, attributes): `css` sets the style, `go` answers a press, words are masked as above */
	function h(tag, cls, kids, at) {
		var n = document.createElement(tag); if (cls) n.className = cls;
		[].concat(kids == null ? [] : kids).forEach(function (k) { if (k && k.nodeType) n.appendChild(k); else if (k != null && k !== false) words(n, k); });
		Object.keys(at || {}).forEach(function (k) { if (at[k] == null) return; if (k === 'css') n.style.cssText = at.css; else if (k === 'go') n.addEventListener('click', at.go); else n.setAttribute(k, at[k]); });
		return n;
	}
	function empty(n) { while (n.firstChild) n.firstChild.remove(); return n; }
	function icon(name, size) {
		var g = s('svg', { width: size || 18, height: size || 18, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true', 'class': 'tk-ic' });
		(IC[name] || []).forEach(function (p) { g.appendChild(s(p[0], p[1])); }); return g;
	}
	function sr(t) { return h('span', 'sr-only', t); }

	/* ---------- a debt, as a ticket reads it ---------- */
	var KIND = { 'Mortgage': ['mortgage', 'house'], 'Home loan': ['home', 'building-2'], 'Car loan': ['car', 'car'], 'Personal loan': ['personal', 'hand-coins'], 'Buy now, pay later': ['bnpl', 'smartphone'], 'Card': ['card', 'credit-card'] };
	var SCENES = { mortgage: ['train'], home: ['viaduct', 'lake', 'banyan'], car: ['river', 'sky'], personal: ['gate', 'light'], bnpl: ['phone'], card: ['harbour'] };
	/* the debts of the page, each with its colour (k), its shade among its kind (v), its scene, its end and its next payment */
	TK.debts = function () {
		var D = ALL.debts, seen = {}, mem = {};
		Object.keys(D.member_debts || {}).forEach(function (w) { D.member_debts[w].forEach(function (x) { (mem[x.label.replace(' (half)', '')] = mem[x.label.replace(' (half)', '')] || []).push({ who: w, say: x.say, note: x.note, half: / \(half\)$/.test(x.label) }); }); });
		return D.debts.map(function (d) {
			var k = KIND[d.kind] || ['personal', 'landmark'], v = seen[k[0]] = (seen[k[0]] == null ? -1 : seen[k[0]]) + 1, bits = d.note.split(' · '), who = bits.shift(), m = mem[d.name] || [];
			var said = (m[0] || {}).note || d.note, pay = said.split(' · ').filter(function (b) { return / a month/.test(b); })[0], end = said.split(' · ').filter(function (b) { return /^(ends|planned payoff)/.test(b); })[0];
			var last = -1; D.schedule.forEach(function (x, i) { if (x.loans[d.id]) last = i; });
			var e = last >= 0 ? D.schedule[last + 1] : null, up = D.coming_up.filter(function (c) { return c.id === d.id; })[0];
			var parts = d.name.split(' · '), lone = parts.length === 1;
			return { id: d.id, d: d, name: d.name, kind: d.kind, k: k[0], ic: k[1], v: v % 3, scene: SCENES[k[0]][v % SCENES[k[0]].length], who: who, of: m, pay: pay, endSaid: end || null, whole: /planned payoff/.test(end || ''),
				short: lone ? d.name : k[0] === 'mortgage' ? 'Mortgage, ' + parts[1] : parts[1].replace(', pre-EMI', '') + (k[0] === 'home' ? '' : ', ' + d.kind.replace(' loan', '').toLowerCase()),
				end: e ? e.say : null, endAt: e ? last + 1 : null, up: up || null, n: d.in_pounds.n, seed: Math.round(d.owes.n / 7) + (v + 1) * 101 };
		});
	};
	function dress(n, t) { n.dataset.k = t.k; n.dataset.v = t.v; return n; }

	/* ---------- the engraver ---------- */
	function rng(seed) { var a = (seed >>> 0) || 1; return function () { a = (a + 0x6D2B79F5) | 0; var t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
	function f1(n) { return Math.round(n * 10) / 10; }
	function line(pts, shut) { return pts.map(function (p, i) { return (i ? 'L' : 'M') + f1(p[0]) + ' ' + f1(p[1]); }).join('') + (shut ? 'Z' : ''); }
	/* P(g, d, fill, stroke, width): tones are names of the ladder t0 (darkest) to t5 (lightest), or any css colour */
	function tone(c) { return !c ? 'none' : /^(t[0-5]|k|on|lit)$/.test(c) ? 'var(--' + c + ')' : c; }
	function P(g, d, fill, stroke, w, more) { var n = s('path', Object.assign({ d: d }, more || {})); n.style.cssText = 'fill:' + tone(fill) + ';stroke:' + tone(stroke) + (w ? ';stroke-width:' + w : ''); g.appendChild(n); return n; }
	function R(g, x, y, w, hh, fill, r) { return P(g, 'M' + f1(x + (r || 0)) + ' ' + f1(y) + 'h' + f1(w - 2 * (r || 0)) + (r ? 'a' + r + ' ' + r + ' 0 0 1 ' + r + ' ' + r : '') + 'v' + f1(hh - 2 * (r || 0)) + (r ? 'a' + r + ' ' + r + ' 0 0 1 -' + r + ' ' + r : '') + 'h' + f1(-(w - 2 * (r || 0))) + (r ? 'a' + r + ' ' + r + ' 0 0 1 -' + r + ' -' + r : '') + 'v' + f1(-(hh - 2 * (r || 0))) + (r ? 'a' + r + ' ' + r + ' 0 0 1 ' + r + ' -' + r : '') + 'z', fill); }
	function ring(x, y, r) { return 'M' + f1(x - r) + ' ' + f1(y) + 'a' + f1(r) + ' ' + f1(r) + ' 0 1 0 ' + f1(2 * r) + ' 0a' + f1(r) + ' ' + f1(r) + ' 0 1 0 ' + f1(-2 * r) + ' 0'; }
	function G(g, at) { var n = s('g', at); g.appendChild(n); return n; }
	/* ruled lines from y0 to y1, each moved by f(x, y): how an engraver shades a sky, a hill or water */
	function relief(x0, x1, y0, y1, step, f) { var d = ''; for (var y = y0; y <= y1; y += step) { var p = []; for (var x = x0; x <= x1 + 5; x += 5) p.push([x, y + f(x, y)]); d += line(p); } return d; }
	/* the sky: a ground, its ruled lines, bent round the moon, and the moon with its shaded side */
	function sky(g, w, hh, seed, moon, o) {
		o = o || {}; var a = 24 + (seed % 17), b = 1.4 + (seed % 5) * 0.35, m = moon;
		R(g, 0, 0, w, hh, o.fill || 't1');
		P(g, relief(0, w, -4, hh + 4, o.step || 4.2, function (x, y) { var q = Math.sin(x / a + y * 0.09) * b; if (!m) return q; var dx = x - m[0], dy = y - m[1], r = m[2]; return q + (dy < 0 ? -1 : 1) * r * 0.85 * Math.exp(-(dx * dx + dy * dy) / (3.2 * r * r)); }), null, o.line || 't2', 0.9);
		if (m) { P(g, ring(m[0], m[1], m[2]), 't5'); var d = ''; for (var y = -m[2] + 2; y < m[2] - 1; y += 2.6) { var c = Math.sqrt(m[2] * m[2] - y * y), in0 = c * (0.15 + 0.35 * Math.abs(y / m[2])); d += 'M' + f1(m[0] + in0) + ' ' + f1(m[1] + y) + 'H' + f1(m[0] + c - 0.6); } P(g, d, null, 't3', 0.9); }
	}
	/* a bank of cloud: each puff is a disc with rings inside it, laid like scales; the ground under it is filled to `to` */
	function clouds(g, y, x0, x1, r, seed, o) {
		o = o || {}; var q = rng(seed), fill = o.fill || 't4', ln = o.line || 't3';
		if (o.to) R(g, x0, y, x1 - x0, o.to - y, fill);
		for (var x = x0; x <= x1 + r * 0.5; x += r * 1.12) { var rr = r * (0.72 + 0.56 * q()), cy = y + (q() - 0.5) * r * 0.5 + (o.lift ? o.lift(x) : 0); P(g, ring(x, cy, rr) + ring(x, cy, rr * 0.74) + ring(x, cy, rr * 0.48) + ring(x, cy, rr * 0.22), fill, ln, o.w || 0.9); }
	}
	/* a guilloche rosette: P waves round a circle, their number and their depth from the figure */
	function rosette(g, x, y, r, seed, stroke, w) {
		var n = 5 + (seed % 9), many = 9 + (Math.floor(seed / 9) % 6), deep = 0.2 + (Math.floor(seed / 54) % 5) * 0.035, d = '';
		for (var p = 0; p < many; p++) { var pts = []; for (var i = 0; i <= 150; i++) { var t = i / 150 * Math.PI * 2, q = r * (1 - deep - 0.02 + deep * Math.sin(n * t + p / many * Math.PI * 2)) * (1 - 0.1 * Math.cos(2 * n * t)); pts.push([x + q * Math.cos(t), y + q * Math.sin(t)]); } d += line(pts, true); }
		for (p = 0; p < 5; p++) { pts = []; for (i = 0; i <= 90; i++) { t = i / 90 * Math.PI * 2; q = r * (0.3 + 0.13 * Math.sin((n + 2) * t + p / 5 * Math.PI * 2)); pts.push([x + q * Math.cos(t), y + q * Math.sin(t)]); } d += line(pts, true); }
		return P(g, d, null, stroke || 't3', w || 0.7);
	}
	/* a woven band between x0 and x1 (or down, with `up`): the edge of a banknote */
	function weave(g, x0, x1, y, amp, seed, stroke, w, up) {
		var many = 7 + (seed % 4), len = 34 + (seed % 23), d = '';
		for (var p = 0; p < many; p++) { var pts = []; for (var x = x0; x <= x1 + 3; x += 3) { var v = y + amp * Math.sin(x / len * Math.PI * 2 + p / many * Math.PI * 2) * (0.62 + 0.38 * Math.cos(x / (len * 2.3) * Math.PI * 2)); pts.push(up ? [v, x] : [x, v]); } d += line(pts); }
		return P(g, d, null, stroke || 't2', w || 0.8);
	}
	/* a wall of arches from x0 to x1, its deck at y, open to the sky below */
	function arcade(g, x0, x1, y, base, n, fill, ln, head) {
		var w = (x1 - x0) / n, d = 'M' + f1(x0) + ' ' + f1(y) + 'H' + f1(x1) + 'V' + f1(base) + 'H' + f1(x0) + 'Z', sh = '';
		for (var i = 0; i < n; i++) { var a = x0 + w * (i + 0.17), b = x0 + w * (i + 0.83), r = (b - a) / 2, t = y + (head || 6) + r; d += 'M' + f1(a) + ' ' + f1(base) + 'V' + f1(t) + 'A' + f1(r) + ' ' + f1(r) + ' 0 0 1 ' + f1(b) + ' ' + f1(t) + 'V' + f1(base) + 'Z'; sh += 'M' + f1(b + 1.6) + ' ' + f1(t) + 'V' + f1(base); }
		P(g, d, fill, null, 0, { 'fill-rule': 'evenodd' }); if (ln) { P(g, sh, null, ln, 1.1); P(g, 'M' + f1(x0) + ' ' + f1(y + 3) + 'H' + f1(x1), null, ln, 0.9); }
	}
	/* the train, side on: its nose at (0,0) on the rails, facing right; `cars` carriages behind it */
	function train(g, x, y, k, cars, deg) {
		var t = G(g, { transform: 'translate(' + f1(x) + ' ' + f1(y) + ') rotate(' + (deg || 0) + ') scale(' + k + ')' });
		P(t, 'M-37 -4V-19H-22V-14H-9a6 5 0 0 1 6 5v5z', 't0'); R(t, -39, -21, 19, 2.4, 't0', 1); R(t, -11, -21, 4, 8, 't0'); R(t, -12, -22, 6, 2, 't0'); P(t, 'M-19 -14a3 3 0 0 1 6 0z', 't0'); R(t, -34, -17, 9, 6, 't5', 1);
		P(t, 'M-20 -11.5H-6M-20 -8.5H-4', null, 't3', 0.9); P(t, 'M-3 -5l5 4.5h-6z', 't0');
		var w = ring(-31, -3, 3) + ring(-20, -3, 3) + ring(-9, -2.6, 2.6);
		for (var i = 0; i < cars; i++) { var a = -40 - (i + 1) * 36; R(t, a, -17, 34, 13, 't0', 2); R(t, a - 0.5, -19, 35, 2.6, 't0', 1); for (var j = 0; j < 4; j++) R(t, a + 3.5 + j * 7.4, -14, 5, 5, 't5', 0.8); P(t, 'M' + (a + 3) + ' -6.5h28', null, 't3', 0.9); w += ring(a + 7, -3, 2.6) + ring(a + 27, -3, 2.6); R(t, a + 33, -6, 4, 1.6, 't0'); }
		P(t, w, 't0', 't4', 0.9); return t;
	}
	function steam(g, x, y, r, n, seed, fill, ln) { var q = rng(seed); for (var i = n - 1; i >= 0; i--) { var rr = r * (0.45 + i * 0.28); P(g, ring(x - i * r * 1.5 - i * i * r * 0.16, y - Math.sqrt(i) * r * 0.75 - q() * 2, rr) + ring(x - i * r * 1.5 - i * i * r * 0.16, y - Math.sqrt(i) * r * 0.75, rr * 0.55), fill || 't4', ln || 't3', 0.8); } }
	/* a house, its door at (x, y); lit windows */
	function house(g, x, y, k) {
		var t = G(g, { transform: 'translate(' + f1(x) + ' ' + f1(y) + ') scale(' + k + ')' });
		P(t, 'M-15 0V-17L0 -30L15 -17V0z', 't5'); P(t, 'M4 0V-26.6L15 -17V0z', 't4'); R(t, 7, -33, 5, 11, 't0'); P(t, 'M-19 -15L0 -32L19 -15', null, 't0', 3.4, { 'stroke-linejoin': 'round', 'stroke-linecap': 'round' });
		R(t, -3.5, -10, 7, 10, 't0', 0.4); R(t, -11.5, -13, 5.5, 6, 'lit', 0.6); R(t, 6.5, -13, 5.5, 6, 'lit', 0.6); P(t, 'M-2.6 -19.5a2.6 2.6 0 0 1 5.2 0v2.4h-5.2z', 'lit'); return t;
	}
	function car(g, x, y, k, flip) {
		var t = G(g, { transform: 'translate(' + f1(x) + ' ' + f1(y) + ') scale(' + (flip ? -k : k) + ' ' + k + ')' });
		P(t, 'M-22 -5c0 -6 2 -7 7 -8l6 -7c1 -1 2 -1.5 4 -1.5h9c2 0 3 .6 4.500 2l5 6c6 .6 8 3 8 8v1h-44z', 't5', 't0', 1); P(t, 'M-11 -13l4.500 -5.500h5.500v5.500zM1.500 -13v-5.500h3.500c1 0 1.600 .3 2.300 1l4 4.500z', 't0'); P(t, ring(-12, -4, 4.4) + ring(11, -4, 4.4), 't0', 't4', 1.6); R(t, -22, -8, 44, 2.2, 'lit'); R(t, 18, -10, 4, 3, 'lit', 1);
	}

	/* a scene for each debt. Each is drawn at the width and height it is given, so nothing is stretched. */
	var SC = {
		train: function (g, w, h_, n) {
			var mx = w * 0.62; sky(g, w, h_, n, [mx, h_ * 0.33, h_ * 0.2]); clouds(g, h_ * 0.66, w * 0.35, w + 10, h_ * 0.09, n + 3, { fill: 't2', line: 't3', to: h_ });
			steam(g, w * 0.5 - 12, h_ * 0.4, h_ * 0.09, 5, n); clouds(g, h_ * 0.8, -6, w + 8, h_ * 0.13, n + 5, { fill: 't3', line: 't4', to: h_ });
			train(g, w * 0.5, h_ * 0.7, h_ / 124 * 1.05, Math.max(2, Math.floor(w / 150)), 0); house(g, w * 0.86, h_ * 0.72, h_ / 124 * 1.35);
			clouds(g, h_ * 0.86, w * 0.7, w + 8, h_ * 0.12, n + 7, { to: h_ }); clouds(g, h_ * 0.98, -6, w + 8, h_ * 0.17, n + 9, { to: h_ });
		},
		viaduct: function (g, w, h_, n) {
			sky(g, w, h_, n, [w * 0.2, h_ * 0.27, h_ * 0.17]); clouds(g, h_ * 0.7, w * 0.3, w + 8, h_ * 0.1, n, { fill: 't2', line: 't3', to: h_ });
			var x = w * 0.66, fw = Math.min(74, w * 0.19), top = h_ * 0.12; R(g, x, top, fw, h_, 't5'); R(g, x + fw * 0.72, top, fw * 0.28, h_, 't4'); R(g, x - 3, top - 4, fw + 6, 5, 't0'); R(g, x + fw * 0.2, top - 13, 12, 9, 't0');
			for (var r = 0; r < 8; r++) for (var c = 0; c < 4; c++) R(g, x + 6 + c * (fw - 8) / 4, top + 8 + r * 13, (fw - 8) / 4 - 5, 7.5, (r * 4 + c + n) % 7 === 0 ? 'lit' : 't1', 0.8);
			arcade(g, -4, w * 0.51, h_ * 0.5, h_, Math.max(4, Math.round(w / 62)), 't4', 't2', 6); P(g, 'M' + f1(w * 0.51) + ' ' + f1(h_ * 0.5) + 'h9l-4 3h7l-6 3.500h-6z', 't4');
			train(g, w * 0.36, h_ * 0.5, 0.72 * h_ / 124, 2); clouds(g, h_ * 0.93, -6, w + 8, h_ * 0.15, n + 4, { to: h_ });
		},
		lake: function (g, w, h_, n) {
			var y = h_ * 0.55, x = w * 0.46, fw = Math.min(64, w * 0.17), st = 9.4, i, d = ''; sky(g, w, h_, n, [w * 0.78, h_ * 0.24, h_ * 0.15]);
			P(g, relief(0, w, y - 20, y, 3.4, function (q, yy) { return -Math.abs(Math.sin(q / 58 + 1)) * 13 * (1 - (y - yy) / 26); }), 't2', 't3', 0.8); R(g, 0, y, w, h_, 't0');
			for (i = 0; i < 4; i++) { R(g, x, y - (i + 1) * st, fw, st - 1.6, 't5'); d += 'M' + f1(x + fw * 0.34) + ' ' + f1(y - (i + 1) * st) + 'v' + (st - 1.6) + 'M' + f1(x + fw * 0.67) + ' ' + f1(y - (i + 1) * st) + 'v' + (st - 1.6); }
			P(g, d, null, 't1', 1.2); d = ''; for (i = 0; i < 5; i++) d += 'M' + f1(x + i * fw / 4) + ' ' + f1(y - 4 * st) + 'v-' + (i % 2 ? 9 : 13); P(g, d, null, 't5', 1.6);
			var cx = x + fw + 13; P(g, 'M' + cx + ' ' + y + 'V' + f1(h_ * 0.08) + 'M' + (cx + 5) + ' ' + y + 'V' + f1(h_ * 0.08) + 'M' + (cx - 48) + ' ' + f1(h_ * 0.13) + 'H' + (cx + 22) + 'M' + (cx - 48) + ' ' + f1(h_ * 0.13) + 'L' + (cx + 2) + ' ' + f1(h_ * 0.03) + 'L' + (cx + 22) + ' ' + f1(h_ * 0.13) + 'M' + (cx - 38) + ' ' + f1(h_ * 0.13) + 'V' + f1(y - 4 * st - 18), null, 't5', 1.5);
			/* the reflection is the finished building */
			var rf = G(g); for (i = 0; i < 9; i++) { R(rf, x + 1, y + 2 + i * 6.8, fw - 2, 5.2, 't3'); for (var c = 0; c < 4; c++) R(rf, x + 5 + c * (fw - 6) / 4, y + 3 + i * 6.8, (fw - 6) / 4 - 4, 3, (i + c) % 4 ? 't0' : 'lit'); }
			P(g, relief(0, w, y + 3, h_ + 3, 3.4, function (q, yy) { return Math.sin(q / 9 + yy) * 0.9; }), null, 't2', 0.8); clouds(g, y + 1, -6, w * 0.24, h_ * 0.08, n, { fill: 't3', line: 't4' }); clouds(g, y + 1, w * 0.8, w + 8, h_ * 0.09, n + 2, { fill: 't3', line: 't4' });
		},
		banyan: function (g, w, h_, n) {
			var x = w * 0.52, y = h_ * 0.92, q = rng(n), d = '', i; sky(g, w, h_, n, [w * 0.14, h_ * 0.3, h_ * 0.16]); clouds(g, h_ * 0.84, -6, w + 8, h_ * 0.11, n + 1, { fill: 't2', line: 't3', to: h_ });
			P(g, 'M' + (x - 13) + ' ' + y + 'c6 -20 4 -40 -14 -58h54c-18 18 -20 38 -14 58z', 't0');
			for (i = 0; i < 26; i++) { var rx = x - w * 0.3 + i / 25 * w * 0.6; if (Math.abs(rx - x) < 17) continue; d += 'M' + f1(rx) + ' ' + f1(h_ * 0.42) + 'q' + f1((q() - 0.5) * 7) + ' ' + f1(h_ * 0.2) + ' ' + f1((q() - 0.5) * 5) + ' ' + f1(h_ * (0.3 + q() * 0.18)); } P(g, d, null, 't5', 1.2);
			clouds(g, h_ * 0.42, x - w * 0.3, x + w * 0.3, h_ * 0.13, n + 2, { fill: 't3', line: 't1' }); clouds(g, h_ * 0.27, x - w * 0.22, x + w * 0.22, h_ * 0.13, n + 4, { fill: 't4', line: 't2' }); clouds(g, h_ * 0.14, x - w * 0.1, x + w * 0.1, h_ * 0.11, n + 6, { fill: 't4', line: 't2' });
			P(g, 'M' + (x - 5.5) + ' ' + y + 'v-13a5.500 5.500 0 0 1 11 0v13z', 'lit'); house(g, x + w * 0.02, h_ * 0.33, 0.66 * h_ / 124); clouds(g, h_ * 1, -6, w + 8, h_ * 0.15, n + 8, { to: h_ });
		},
		river: function (g, w, h_, n) {
			var y = h_ * 0.46, i, a = [], b = []; sky(g, w, h_, n, [w * 0.74, h_ * 0.42, h_ * 0.25]); P(g, relief(0, w, y, h_ + 4, 3.6, function (x, yy) { return -10 * Math.sin(x / 70 + n % 5) * (1 - (yy - y) / h_) - 3 * Math.sin(x / 23); }), 't2', 't3', 0.9);
			/* one ribbon: near, a road with its dashes; far, water with a boat */
			for (i = 0; i <= 60; i++) { var t = i / 60, yy = h_ + 6 - (h_ + 6 - y + 6) * Math.pow(t, 0.72), cx = w * (0.3 + 0.44 * t) - Math.cos(t * 6.6) * w * 0.17 * (1 - t * 0.55), ww = w * 0.125 * Math.pow(1 - t, 1.15) + 3; a.push([cx - ww, yy]); b.unshift([cx + ww, yy]); }
			var mid = 25, road = a.slice(0, mid + 1).concat(b.slice(60 - mid)), water = a.slice(mid).concat(b.slice(0, 61 - mid)); P(g, line(water, true), 't5'); P(g, line(road, true), 't0');
			var d = ''; for (i = 1; i < mid; i += 3) d += line([[(a[i][0] + b[60 - i][0]) / 2, a[i][1]], [(a[i + 1][0] + b[59 - i][0]) / 2, a[i + 1][1]]]); P(g, d, null, 't5', 2.2); d = '';
			for (i = mid; i < 59; i += 2) { var l = a[i][0], r = b[60 - i][0], m = (r - l) / 4; d += 'M' + f1(l) + ' ' + f1(a[i][1]) + 'q' + f1(m / 2) + ' -2 ' + f1(m) + ' 0t' + f1(m) + ' 0t' + f1(m) + ' 0t' + f1(m) + ' 0'; } P(g, d, null, 't2', 1);
			car(g, (a[9][0] + b[51][0]) / 2, a[9][1] + 4, 1.12 * h_ / 124); var bx = (a[41][0] + b[19][0]) / 2, by = a[41][1]; P(g, 'M' + f1(bx - 10) + ' ' + f1(by) + 'h20l-4 5h-12zM' + f1(bx + 1) + ' ' + f1(by - 2) + 'v-20l10 20zM' + f1(bx - 1) + ' ' + f1(by - 2) + 'v-15l-7 15z', 't0'); clouds(g, h_ * 1.02, w * 0.62, w + 8, h_ * 0.16, n, { to: h_ });
		},
		sky: function (g, w, h_, n) {
			var m = [w * 0.8, h_ * 0.36, h_ * 0.24]; sky(g, w, h_, n, m); clouds(g, h_ * 0.74, -6, w + 8, h_ * 0.1, n + 1, { fill: 't2', line: 't3', to: h_ });
			var a = [], b = [], c = [], i; for (i = 0; i <= 50; i++) { var t = i / 50, x = w * (0.02 + 0.74 * t), y = h_ * (0.98 - 0.62 * Math.pow(t, 1.7)) - Math.sin(t * Math.PI) * h_ * 0.02, ww = h_ * 0.115 * (1 - t * 0.72); a.push([x, y - ww]); b.unshift([x + ww * 0.4, y + ww]); c.push([x, y]); }
			P(g, line(a.concat(b), true), 't0', 't4', 1.3); var d = ''; for (i = 2; i < 48; i += 4) d += line([c[i], c[i + 2]]); P(g, d, null, 't5', 1.8);
			for (i = 0, d = ''; i < 5; i++) { var p = c[8 + i * 8]; d += 'M' + f1(p[0]) + ' ' + f1(p[1] + 12 - i) + 'v' + f1(h_ - p[1]); } P(g, d, null, 't4', 2.4);
			var at = c[25], u = c[28], g2 = G(g, { transform: 'translate(' + f1(at[0]) + ' ' + f1(at[1] - 1) + ') rotate(' + f1(Math.atan2(u[1] - at[1], u[0] - at[0]) * 57.3) + ')' }); car(g2, 0, 0, 1.05 * h_ / 124);
			clouds(g, h_ * 0.96, -6, w + 8, h_ * 0.15, n + 3, { to: h_ }); clouds(g, h_ * 0.66, w * 0.68, w * 0.94, h_ * 0.08, n + 5);
		},
		gate: function (g, w, h_, n) {
			var x = w * 0.5, y = h_ * 0.8, dw = h_ * 0.4, top = h_ * 0.1; sky(g, w, h_, n, null); P(g, relief(0, w, h_ * 0.58, h_ + 6, 3.3, function (q, yy) { return -11 * Math.sin(q / 64 + n % 6) * (1 - (yy - h_ * 0.58) / h_ / 0.6) - 5 * Math.cos(q / 31); }), 't2', 't3', 0.9);
			/* the light that falls through it, over the hills */
			P(g, 'M' + f1(x - dw / 2) + ' ' + y + 'L' + f1(x + dw / 2) + ' ' + y + 'L' + f1(x + dw * 0.1) + ' ' + h_ + 'L' + f1(x - dw * 2.7) + ' ' + h_ + 'z', 't4'); var d = ''; for (var i = 0; i < 9; i++) d += line([[x - dw / 2 + dw * i / 8, y], [x - dw * 2.7 + dw * 2.8 * i / 8, h_]]); P(g, d, null, 't3', 0.9);
			P(g, 'M' + f1(x - dw / 2) + ' ' + y + 'V' + f1(top + dw / 2) + 'a' + f1(dw / 2) + ' ' + f1(dw / 2) + ' 0 0 1 ' + f1(dw) + ' 0V' + y + 'z', 't5', 't0', 5); for (i = 0, d = ''; i < 5; i++) d += ring(x, y - h_ * 0.2, 5 + i * 5.5); P(g, d, null, 't3', 1); P(g, ring(x, y - h_ * 0.2, 7), 'lit'); clouds(g, y - 3, x - dw * 0.36, x + dw * 0.36, 6.5, n, { fill: 't4', line: 't2' });
			var hx = x + dw / 2 + 2; P(g, 'M' + f1(hx) + ' ' + y + 'V' + f1(top + dw * 0.42) + 'l' + f1(dw * 0.62) + ' -' + f1(dw * 0.2) + 'V' + f1(y + 9) + 'z', 't0'); P(g, 'M' + f1(hx + 6) + ' ' + f1(y - 6) + 'V' + f1(top + dw * 0.6) + 'l' + f1(dw * 0.42) + ' -' + f1(dw * 0.13) + 'V' + f1(y - 1) + 'z', null, 't3', 1.1); P(g, ring(hx + dw * 0.52, y - h_ * 0.3, 2), 'lit');
			clouds(g, h_ * 0.26, w * 0.06, w * 0.28, h_ * 0.08, n + 2, { fill: 't3', line: 't2' }); clouds(g, h_ * 0.36, w * 0.76, w * 0.97, h_ * 0.09, n + 4, { fill: 't3', line: 't2' });
		},
		light: function (g, w, h_, n) {
			var x = w * 0.3, top = h_ * 0.2, y = h_ * 0.86; sky(g, w, h_, n, null); P(g, 'M' + f1(x + 6) + ' ' + f1(top) + 'L' + w + ' ' + f1(-h_ * 0.12) + 'V' + f1(h_ * 0.5) + 'z', 't4'); var d = ''; for (var i = 0; i < 9; i++) d += line([[x + 8, top], [w, -h_ * 0.1 + h_ * 0.6 * i / 8]]); P(g, d, null, 't3', 0.9);
			clouds(g, h_ * 0.74, w * 0.4, w + 8, h_ * 0.1, n, { fill: 't2', line: 't3', to: h_ }); var bx = w * 0.72, by = h_ * 0.74; P(g, 'M' + f1(bx - 26) + ' ' + by + 'h52l-9 13h-34z', 't0'); P(g, 'M' + f1(bx + 2) + ' ' + f1(by - 3) + 'v-46c16 12 22 26 23 46zM' + f1(bx - 2) + ' ' + f1(by - 3) + 'v-38c-9 10 -17 22 -19 38z', 't5', 't0', 1);
			P(g, 'M' + f1(x - 12) + ' ' + y + 'L' + f1(x - 7) + ' ' + f1(top + 11) + 'h14L' + f1(x + 12) + ' ' + y + 'z', 't5'); for (i = 0, d = ''; i < 3; i++) { var a = top + 22 + i * 20, k = 7.6 + i * 1.6; d += 'M' + f1(x - k) + ' ' + a + 'h' + f1(2 * k) + 'l1 9h-' + f1(2 * k + 2) + 'z'; } P(g, d, 't0');
			R(g, x - 10, top + 7, 20, 4, 't0', 1); R(g, x - 6, top - 6, 12, 13, 'lit', 1); P(g, 'M' + f1(x - 9) + ' ' + f1(top - 6) + 'L' + x + ' ' + f1(top - 15) + 'L' + f1(x + 9) + ' ' + f1(top - 6) + 'z', 't0'); clouds(g, h_ * 0.93, -6, w + 8, h_ * 0.14, n + 5, { to: h_ });
		},
		phone: function (g, w, h_, n) {
			var x = w * 0.54, pw = h_ * 0.44, top = h_ * 0.08; sky(g, w, h_, n, null); P(g, relief(0, w, h_ * 0.62, h_ + 6, 3.3, function (q, yy) { return -9 * Math.sin(q / 60 + n % 5) * (1 - (yy - h_ * 0.62) / h_ / 0.6); }), 't2', 't3', 0.9);
			/* the wires come over the hills and go in at the screen */
			var d = '', i; for (i = 0; i < 4; i++) { var px = w * (0.05 + i * 0.105), ph = h_ * (0.62 - i * 0.1), by = h_ * (0.86 - i * 0.04); P(g, 'M' + f1(px) + ' ' + f1(by) + 'V' + f1(by - ph) + 'M' + f1(px - 9 + i) + ' ' + f1(by - ph + 6) + 'h' + (18 - 2 * i) + 'M' + f1(px - 7 + i) + ' ' + f1(by - ph + 13) + 'h' + (14 - 2 * i), null, 't0', 3 - i * 0.4); var qx = i < 3 ? w * (0.05 + (i + 1) * 0.105) : x, qy = i < 3 ? h_ * (0.86 - (i + 1) * 0.04) - h_ * (0.62 - (i + 1) * 0.1) + 6 : h_ * 0.36; [0, 7].forEach(function (z) { d += 'M' + f1(px) + ' ' + f1(by - ph + 6 + z) + 'Q' + f1((px + qx) / 2) + ' ' + f1((by - ph + qy) / 2 + 20 + z) + ' ' + f1(qx) + ' ' + f1(qy + z * 0.6); }); }
			R(g, x - 4, top - 4, pw + 8, h_ * 0.86, 't0', 9); var c = G(g, { transform: 'translate(' + f1(x) + ' ' + f1(top) + ')' }); R(c, 0, 0, pw, h_ * 0.78, 't5', 6); P(c, ring(pw * 0.5, h_ * 0.27, h_ * 0.12), 'lit'); for (i = 0; i < 4; i++) P(c, ring(pw * 0.5, h_ * 0.27, h_ * (0.15 + i * 0.022)), null, 't3', 0.9); clouds(c, h_ * 0.62, pw * 0.1, pw * 0.9, h_ * 0.075, n, { fill: 't3', line: 't1' });
			P(g, d, null, 't5', 1.2); clouds(g, h_ * 0.24, w * 0.77, w * 0.97, h_ * 0.09, n + 1, { fill: 't3', line: 't2' }); clouds(g, h_ * 0.99, -6, w + 8, h_ * 0.15, n + 2, { to: h_ });
		},
		harbour: function (g, w, h_, n) { sky(g, w, h_, n, [w * 0.8, h_ * 0.3, h_ * 0.2]); for (var i = 0; i < 5; i++) weave(g, 0, w, h_ * (0.52 + i * 0.12), 9, n + i, i % 2 ? 't3' : 't2', 0.9); }
	};
	/* TK.scene(name, width, height, seed): an svg of that size. It takes its colours from the nearest [data-k] */
	TK.scene = function (name, w, hh, seed) { var g = s('svg', { width: w, height: hh, viewBox: '0 0 ' + w + ' ' + hh, preserveAspectRatio: 'xMidYMax slice', 'aria-hidden': 'true' }); (SC[name] || SC.train)(g, w, hh, seed); return g; };

	/* ---------- letters that turn over ---------- */
	TK.setFlap = function (n, t) { setFlap(n, t); };
	TK.flap = function (t, cls) { var n = h('span', 'tk-flap ' + (cls || '')); setFlap(n, t); return n; };
	function setFlap(n, t) { empty(n); n.dataset.t = t; n.appendChild(sr(t)); t.split(' ').forEach(function (w) { var g = h('span', 'tk-fw', null, { 'aria-hidden': 'true' }); w.split('').forEach(function (c) { g.appendChild(h('i', '', c)); }); n.appendChild(g); }); }
	/* turns a board's letters to new words (or once, in place, as it arrives) */
	TK.turnOver = function (n, t, delay) {
		var was = n.dataset.t; if (t != null && t !== was) setFlap(n, t);
		K.$$('i', n).forEach(function (c, i) { if (t != null && was && was.replace(/ /g, '')[i] === c.textContent && !delay) return; K.play(c, [{ transform: 'rotateX(0deg)' }, { transform: 'rotateX(-88deg)', offset: 0.5 }, { transform: 'rotateX(0deg)' }], 220, { delay: (delay || 0) + i * 16, fill: 'none' }); });
	};

	/* turns a name's letters over, one after the other, and leaves it as it was */
	TK.spell = function (n, delay) { if (K.reduced()) return; var t = n.textContent; if (n.dataset.busy) return; n.dataset.busy = 1; empty(n); var all = t.split('').map(function (c, i) { var x = h('i', 'tk-sp', c === ' ' ? '\u00a0' : c); n.appendChild(x); return K.play(x, [{ transform: 'rotateX(0deg)' }, { transform: 'rotateX(-88deg)', offset: 0.5 }, { transform: 'rotateX(0deg)' }], 220, { delay: (delay || 0) + i * 14, fill: 'none' }); }); Promise.all(all).then(function () { delete n.dataset.busy; empty(n).appendChild(document.createTextNode(t)); }); };

	/* the paid mark: TK.mark(words, under) makes it, TK.thud(mark, give, o) brings it down. It falls, lands past its size, the thing it lands on gives,
	   the ink runs out from under it, and it stays. o: delay, then(): called as it lands */
	TK.mark = function (big, small) {
		var w = s('svg', { 'class': 'pm-w', width: 92, height: 52, viewBox: '0 0 92 52', 'aria-hidden': 'true' }), i; for (i = 0; i < 4; i++) w.appendChild(s('path', { d: 'M92 ' + (8 + i * 12) + 'q-11.500 -9 -23 0t-23 0t-23 0t-21 0', pathLength: 1, 'stroke-dasharray': '1 1' }));
		return h('span', 'pm', [w, h('i', 'pm-s'), h('span', 'pm-p', [h('b', '', big), h('span', '', small)])], { 'aria-hidden': 'true' });
	};
	/* a mark falls on to `n`'s place, lands past its size and stays; r is how it rests. What it lands on gives: `o.rest` is that thing's own transform, `o.soft` for a big one */
	TK.land = function (n, r, d, from) { r = r || ''; K.play(n, [{ transform: 'translateY(-54px) ' + r + ' rotate(12deg) scale(' + (from || 2.3) + ')', opacity: 0, easing: 'cubic-bezier(0.5,0,0.95,0.5)' }, { opacity: 1, offset: 0.015 }, { transform: r + ' scale(0.88)', opacity: 1, offset: 0.36, easing: 'cubic-bezier(0.2,0.7,0.3,1)' }, { transform: r + ' scale(1.05)', opacity: 1, offset: 0.66, easing: 'ease-in-out' }, { transform: r || 'none', opacity: 1 }], 420, { delay: d || 0, easing: 'linear' }); };
	TK.give = function (n, o) { var t = o.rest ? o.rest + ' ' : ''; K.play(n, [{ transform: o.rest || 'none', easing: 'cubic-bezier(0.1,0.8,0.3,1)' }, { transform: t + (o.soft ? 'translateY(7px) scale(0.995,0.988)' : 'translateY(9px) scale(0.982,0.968)'), offset: 0.22, easing: 'cubic-bezier(0.4,0,0.4,1)' }, { transform: t + 'translateY(-3px) scale(1.002)', offset: 0.6 }, { transform: o.rest || 'none' }], 380, { delay: (o.delay || 0) + 150, easing: 'linear', fill: 'none' }); };
	TK.thud = function (m, give, o) {
		o = o || {}; var d = o.delay || 0; TK.land(K.$('.pm-p', m), 'rotate(-7deg)', d);
		K.play(K.$('.pm-s', m), [{ opacity: 0, transform: 'translate(8px,34px) rotate(-7deg) scale(1.5)' }, { opacity: 0.5, transform: 'rotate(-7deg) scale(1)', offset: 0.36 }, { opacity: 0, transform: 'rotate(-7deg)' }], 420, { delay: d, easing: 'linear' });
		K.$$('.pm-w path', m).forEach(function (w, i) { K.play(w, [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], 260, { delay: d + 150 + i * 22 }); });
		if (give) TK.give(give, o);
	};
	/* the words on a picture: what happens next, or then, and the way back to today */
	TK.say = function (home) { var b = h('b', '', ''), n = h('span', '', ''), go = h('button', 'tk-home', 'Back to today', { type: 'button', go: home }), box = h('div', 'tk-say', [h('div', '', [b, n]), go]); box.addEventListener('pointerdown', function (e) { e.stopPropagation(); }); return { node: box, set: function (a, c, back) { empty(b); words(b, a); empty(n); words(n, c || ''); go.hidden = !back; } }; };
	/* a count that a finger can take over: TK.uncount() lets go of it where it stands */
	var counting = null; TK.uncount = function () { if (counting) { counting.off = true; counting = null; } };
	TK.count = function (n, from, to, say, ms) { TK.uncount(); if (K.reduced() || TK.hidden) { empty(n); words(n, say(to)); return; } var c = (counting = { off: false, land: function () { n.textContent = say(to); } }), t0 = performance.now(); n.textContent = say(from); (function step(t) { if (c.off) return; var p = Math.min(1, Math.max(0, (t - t0) / ms)); n.textContent = say(p === 1 ? to : from + (to - from) * (1 - Math.pow(1 - p, 4))); if (p < 1) requestAnimationFrame(step); else if (counting === c) counting = null; })(t0); };

	/* ---------- the ticket ----------
	   TK.ticket(t, o): t from TK.debts(). o: pick(id), ride(id) (the train goes to where it ends), half (what one member's part is, with whose).
	   An edge at each end is what shows of it in the wallet; the body turns over: the front is the journey, with the stub; the back is every other fact. */
	TK.ticket = function (t, o) {
		o = o || {}; var D = ALL.debts, d = t.d, n = dress(h('div', 'tkt', null, { 'data-id': t.id }), t), inn = h('div', 'tkt-in');
		var one = o.half ? o.half.say : d.in_pounds.say, head = t.name.length > 30 && t.name.indexOf(' · ') > 0 ? t.name.split(' · ').slice(1).join(' · ') : t.name;
		function edge(cls, kids) { return h('button', 'tkt-edge' + cls, [h('span', 'tkt-ew', null, { 'aria-hidden': 'true' }), sr(plain(t.name + ', ' + one + ', ends ' + t.end)), icon(t.ic, 18)].concat(kids || [], h('span', 'tkt-ck', icon('check', 16), { 'aria-hidden': 'true' })), { type: 'button', title: t.short, 'aria-expanded': 'false', go: function () { if (o.pick) o.pick(t.id, n); } }); }
		var ea = h('b', 'tkt-ea', one, { 'aria-hidden': 'true' }), lft = edge('', [TK.flap(t.end || 'No end', 'tkt-m'), h('span', 'tkt-en', [icon(t.ic, 16), h('span', '', t.short)], { 'aria-hidden': 'true' }), ea]), rgt = edge(' r');
		/* the front */
		var pic = h('div', 'tkt-pic', null, { role: 'img', 'aria-label': WHAT[t.scene] }), share = d.repaid ? d.repaid.share : null, tr = h('div', 'tkt-trk');
		tr.style.setProperty('--p', share == null || TK.hidden ? 0 : share); tr.appendChild(h('i', 'a')); if (share != null && !TK.hidden) { tr.appendChild(h('i', 'b')); var sv = s('svg', { width: 40, height: 18, viewBox: '-39 -23 40 24', 'aria-hidden': 'true' }); train(sv, 0, 0, 1, 0); tr.appendChild(sv); }
		var from = h('div', 'tkt-jr', [
			h('div', 'tkt-end', [h('span', 'mp-foot', o.half ? o.half.who + '’s half' : 'Owed today'), h('b', 'tkt-big', one)]),
			h('div', 'tkt-mid', [tr, h('span', 'mp-foot', d.repaid ? d.repaid.text : 'No start date')]),
			h('div', 'tkt-end r', [h('span', 'mp-foot', t.end ? 'Free in ' + t.end : 'No end date'), h('b', 'tkt-big', TK.hidden ? 'Clear' : '£0')])]);
		var who = t.who === 'Joint' ? 'Joint, half each' : t.who, facts = h('div', 'tkt-fs', [cell('Each month', t.pay ? t.pay.replace(/^pre-EMI /, '').replace(' a month', '') : 'None on record'), cell('Class', t.kind), cell('Held by', who)]);
		var stub = t.up ? [h('span', 'mp-foot', 'Next payment'), h('b', 'tkt-day', t.up.title.split(' · ')[0]), h('span', 'mp-sub', t.up.say || 'to come'), h('span', 'mp-foot', /asks/.test(t.up.note) ? 'MyPaisa asks' : 'autopay')] : [h('span', 'mp-foot', 'One payment'), h('b', 'tkt-day', t.end), h('span', 'mp-sub', 'All of it'), h('span', 'mp-foot', 'as planned')];
		var go = t.endAt == null || !o.ride ? null : h('button', 'tkt-ride', 'See it paid off', { type: 'button', go: function () { o.ride(t.id); } });
		var rz = h('span', 'tkt-rz', null, { 'aria-hidden': 'true' }), front = h('div', 'tkt-face tkt-front', [h('div', 'tkt-body', [pic, h('div', 'tkt-paper', [h('div', 'tkt-nm', [h('h3', '', head), go, h('button', 'tkt-tb', [icon('repeat-2'), 'Back'], { type: 'button', 'aria-label': 'Turn over ' + t.name, go: function () { flip(); } })]), from, facts])]), h('div', 'tkt-stub', [rz, h('div', 'tkt-st', stub)])]);
		/* the back */
		var S = D.schedule, pts = [], i, own = t.endAt == null ? 0 : t.endAt; for (i = 0; i < own; i++) if (own <= 14 || S[i].month.slice(5) === '12') pts.push([S[i].say, S[i].loans[t.id]]);
		var most = Math.max.apply(null, pts.map(function (p) { return p[1]; }).concat(1)), bars = h('div', 'tkt-bars', pts.map(function (p) { return h('i', '', null, { css: 'height:' + (TK.hidden ? 60 : Math.max(2, 100 * p[1] / most)) + '%' }); }), { 'aria-hidden': 'true' });
		var fall = t.whole ? 'Stays level, then is cleared whole in ' + t.end + '.' : 'Left at the end of each ' + (own <= 14 ? 'month' : 'year') + ', from its own payments.';
		var date = t.endSaid ? t.endSaid.replace(/^ends |^planned payoff /, '') : null, odd = date && !t.whole && date !== t.end;
		var back = h('div', 'tkt-face tkt-back', [h('div', 'tkt-bl', [
			h('div', 'tkt-nm', [h('h3', '', head), h('button', 'tkt-tb', [icon('repeat-2'), 'Front'], { type: 'button', 'aria-label': 'Turn back ' + t.name, go: function () { flip(); } })]),
			h('dl', 'tkt-dl', [row('In pounds', d.in_pounds.say), row('In rupees', d.in_rupees ? d.in_rupees.say : 'none'), row('Of the total', d.share), row('Repaid', d.repaid ? d.repaid.text.replace(' repaid', '') : 'not on record'), row(t.whole ? 'Planned payoff' : 'Ends', date || t.end), row('Country', d.country), t.pay && /pre-EMI|from/.test(t.pay) ? row('Payment', t.pay) : null]),
			odd ? h('p', 'mp-foot', 'On record it ends ' + date + '; its payments clear it in ' + t.end + '.') : null]),
			h('div', 'tkt-br', [h('p', 'mp-foot', fall), bars, h('div', 'tkt-bx', [h('span', 'mp-foot', pts.length ? [pts[0][0].replace(/^Dec /, ''), ' ', h('b', '', '£' + Math.round(pts[0][1]).toLocaleString('en-GB'))] : ''), h('span', 'mp-foot', t.end)])]), h('div', 'tkt-act', h('a', 'tkt-go', ['Open this loan', icon('chevron-right', 16)], { href: '#' }))], { hidden: '' });
		var turn = h('div', 'tkt-turn', [front, back]), pm = TK.mark('PAID', t.end || ''); [lft, turn, rgt].forEach(function (x) { inn.appendChild(x); }); n.appendChild(inn); n.appendChild(pm);
		function row(a, b) { return h('div', '', [h('dt', 'mp-foot', a), h('dd', 'mp-sub', b)]); }
		function cell(a, b) { return h('div', '', [h('span', 'mp-foot', a), h('b', 'mp-sub', b)]); }
		function show(b) { back.hidden = !b; front.hidden = b; pm.style.display = b ? 'none' : ''; }
		var turned = false; [front, back].forEach(function (f) { f.addEventListener('click', function (e) { if (!e.target.closest('button,a') && !(o.busy && o.busy())) flip(); }); });
		function flip(to) {
			turned = to == null ? !turned : to; var b = turned; if (K.reduced() || to != null) { show(b); return; }
			show(!b); K.play(turn, [{ transform: 'perspective(1500px) rotateY(0deg)' }, { transform: 'perspective(1500px) rotateY(' + (b ? 88 : -88) + 'deg)' }], 150, { easing: 'cubic-bezier(0.5,0,1,0.6)', fill: 'none' }).then(function () { if (turned !== b) return; show(b); (b ? back : front).querySelector('.tkt-tb').focus({ preventScroll: true }); K.play(turn, [{ transform: 'perspective(1500px) rotateY(' + (b ? -88 : 88) + 'deg)' }, { transform: 'perspective(1500px) rotateY(0deg)' }], 230, { easing: K.ease.smooth, fill: 'none' }); });
		}
		var drawn = '';
		n.tk = {
			t: t, flip: flip, mark: pm, inn: inn, lft: lft, rgt: rgt, get turned() { return turned; },
			/* open: its body can be read and pressed; shut: only the edge that shows (`right`: the one on its right) */
			open: function (y, right) { n.classList.toggle('on', y); turn.inert = !y; lft.inert = !!right && !y; rgt.inert = y || !right; [lft, rgt].forEach(function (e) { e.setAttribute('aria-expanded', y); }); if (!y && turned) flip(false); },
			paid: function (y) { n.classList.toggle('paid', y); empty(ea); words(ea, y ? 'Paid' : one); if (go) { empty(go); words(go, y ? 'Back to today' : 'See it paid off'); } },
			/* draws the engraving at the size it now has */
			draw: function () { var w = pic.clientWidth, y = pic.clientHeight, H = lft.clientHeight; if (!w || drawn === w + 'x' + y) return; drawn = w + 'x' + y; empty(pic); pic.appendChild(TK.scene(t.scene, w, y, t.seed)); empty(rz); var g = s('svg', { width: 150, height: 150, viewBox: '0 0 150 150' }); rosette(g, 75, 75, 74, t.seed, 't3', 0.7); rz.appendChild(g); if (rgt.clientWidth) [lft, rgt].forEach(function (b) { var ew = K.$('.tkt-ew', b), e = s('svg', { width: 30, height: H }); empty(ew); weave(e, -4, H, 15, 15, t.seed, 't2', 0.8, true); ew.appendChild(e); }); }
		};
		n.tk.open(false); return n;
	};
	var WHAT = { train: 'An engraving of a night train crossing the clouds to a house', viaduct: 'An engraving of a viaduct that ends in the sky beside a block of flats', lake: 'An engraving of a half-built tower whose reflection in the lake is finished', banyan: 'An engraving of a banyan tree with a house in its branches', river: 'An engraving of a road that turns into a river', sky: 'An engraving of a road that climbs to the moon', gate: 'An engraving of an open door standing in the hills', light: 'An engraving of a lighthouse above a sea of cloud', phone: 'An engraving of a telephone standing in the hills, with wires going in', harbour: 'An engraving of harbour waves under the moon' };
	TK.WHAT = WHAT;
	/* a credit card, drawn as one: harbour waves and a rosette from its own last statement, a chip, its holder. draw() engraves it at its size */
	TK.plastic = function (t) {
		var art = h('span', 'pl-art', null, { 'aria-hidden': 'true' }), n = dress(h('span', 'pl', [art, h('b', 'pl-n', t.name), h('span', 'pl-h', t.who), h('b', 'pl-o', t.d.owes.say + ' owed')]), t);
		n.draw = function () {
			var w = n.clientWidth, y = n.clientHeight, g = s('svg', { width: w, height: y }), i; empty(art); R(g, 0, 0, w, y, 't1');
			P(g, relief(0, w, -4, y, 4.4, function (q, yy) { return Math.sin(q / 37 + yy * 0.05) * 5; }), null, 't2', 0.8); rosette(g, w * 0.8, y * 0.36, y * 0.56, 1458 * 3, 't3', 0.7); P(g, ring(w * 0.8, y * 0.36, y * 0.13), 'var(--mp-coral)');
			for (i = 0; i < 4; i++) clouds(g, y * (0.62 + i * 0.13), -6, w + 6, y * (0.07 + i * 0.022), 40 + i, { fill: i % 2 ? 't2' : 't1', line: 't3', to: y });
			P(g, 'M' + f1(w * 0.52) + ' ' + f1(y * 0.6) + 'h38l-7 9h-25zM' + f1(w * 0.52 + 20) + ' ' + f1(y * 0.58) + 'v-30c11 8 14 18 15 30zM' + f1(w * 0.52 + 17) + ' ' + f1(y * 0.58) + 'v-24c-6 7 -11 15 -12 24z', 'on');
			var c = G(g, { transform: 'translate(' + f1(w * 0.075) + ' ' + f1(y * 0.33) + ')' }); R(c, 0, 0, 36, 27, 't4', 5); P(c, 'M0 9h11v9H0M36 9H25v9h11M11 0v27M25 0v27M11 13.500h14', null, 't0', 1.2); P(c, 'M46 8q5 5.500 0 11M51 5q8 8.500 0 17M56 2q11 11.500 0 23', null, 'on', 2, { 'stroke-linecap': 'round' }); art.appendChild(g);
		};
		return n;
	};

	/* ---------- the pop-up: from the bottom on a phone, in the middle on a laptop; its body scrolls ---------- */
	TK.sheet = function (title, sub, body, more) {
		var from = document.activeElement, kin = from && from.closest && from.closest('[data-k]'), box = from && from !== document.body ? from.getBoundingClientRect() : null, going = false, dlg = h('dialog', 'tk-dlg', null, { 'aria-label': plain(title) }), shut = h('button', 'tk-x', icon('x', 20), { type: 'button', 'aria-label': 'Close', go: function () { close(); } });
		dlg.appendChild(h('header', 'tk-dh', [h('div', '', [h('h2', 'mp-hl', title), sub ? h('p', 'mp-foot mp-ink2', sub) : null]), shut])); var b = h('div', 'tk-db', body, { 'data-scrolls': '', tabindex: '0' }); dlg.appendChild(b);
		if (more) dlg.appendChild(h('footer', 'tk-df', more)); (document.getElementById('rec') || document.body).appendChild(dlg); if (kin) dress(dlg, { k: kin.dataset.k, v: kin.dataset.v });
		function home() { var r = dlg.getBoundingClientRect(); return box && box.width ? 'translate(' + (box.left + box.width / 2 - r.left - r.width / 2) + 'px,' + (box.top + box.height / 2 - r.top - r.height / 2) + 'px) scale(' + Math.max(0.12, Math.min(0.6, box.width / r.width)) + ')' : 'translateY(24px)'; }
		function close() { if (going) return; going = true; if (K.reduced()) { dlg.close(); return; } K.play(dlg, [{ transform: 'none', opacity: 1 }, { transform: home(), opacity: 0 }], 170, { easing: K.ease.out, fill: 'forwards' }).then(function () { if (dlg.open) dlg.close(); }); }
		dlg.addEventListener('cancel', function (e) { e.preventDefault(); close(); }); dlg.addEventListener('close', function () { dlg.remove(); if (from && from.focus) from.focus(); }); dlg.addEventListener('click', function (e) { if (e.target === dlg) close(); });
		dlg.showModal(); shut.focus(); K.play(dlg, [{ transform: home(), opacity: 0.3 }, { opacity: 1, offset: 0.4 }, { transform: 'none', opacity: 1 }], 320, { easing: K.ease.sheet }); return { node: dlg, body: b, close: close };
	};
	/* rows for a pop-up: [title, note, amount, tag] */
	TK.rows = function (list) { return h('ul', 'tk-rows', list.map(function (r) { return h('li', '', [h('div', 'tk-rt', [h('span', 'mp-sub', r[0]), r[1] ? h('span', 'mp-foot mp-ink2', r[1]) : null]), r[3] || null, r[2] ? h('b', 'mp-sub', r[2]) : null]); })); };

	/* ---------- things that move by themselves ride here, so K.stop() lands them ---------- */
	var riding = null, stop = K.stop;
	K.stop = function () { stop(); if (counting) { var c = counting; TK.uncount(); c.land(); } if (riding) { var r = riding; riding = null; r.off = true; r.go(1); } };
	/* TK.ride(go, ms): calls go(0..1), eased; a new ride lands the old one first */
	TK.ride = function (go, ms, linear) {
		if (riding) { riding.off = true; } if (K.reduced()) { riding = null; go(1); return; } var r = (riding = { off: false, go: go }), t0 = performance.now();
		(function step(t) { if (r.off) return; var p = Math.min(1, Math.max(0, (t - t0) / ms)); go(p === 1 ? 1 : linear ? p : p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2); if (p < 1) requestAnimationFrame(step); else if (riding === r) riding = null; })(t0);
	};
	/* a thing dragged: follow(x, y) while the finger moves, tap(x, y) when it did not. Sideways only on a phone, so the page still scrolls */
	TK.drag = function (n, follow, end) {
		var on = null; n.addEventListener('pointerdown', function (e) { if (e.button) return; on = { x: e.clientX, y: e.clientY, id: e.pointerId, moved: false }; });
		n.addEventListener('pointermove', function (e) { if (!on || e.pointerId !== on.id) return; if (!on.moved && Math.abs(e.clientX - on.x) > 5) { on.moved = true; try { n.setPointerCapture(e.pointerId); } catch (_) { } } if (on.moved) follow(e.clientX, e.clientY, e.clientX - on.x); });
		function up(e) { if (!on) return; var o = on; on = null; if (end) end(o.moved, e.clientX, e.clientY, e.clientX - o.x, e.type === 'pointercancel'); } n.addEventListener('pointerup', up); n.addEventListener('pointercancel', up);
	};

	/* ---------- the aqueduct: a balance as a bridge coming down to the clouds ----------
	   o: months (across), at (index of today), paid and ahead [{i, left}], plan [{i, left}] or null, top (the figure at full height), storey (what one tier is worth),
	   ends (index), sign (index where the rate changes) or null. Height is money, across is time, an arch is a year, a tier is one storey. Returns { x(i), y(v), left(i), put(i) } */
	TK.aqueduct = function (g, w, hh, o) {
		var L = o.padL || 0, Rr = o.padR || 26, base = hh - (o.foot || 30), H = base - (o.head || 40), all = o.paid.concat(o.ahead.slice(o.paid.length ? 1 : 0)), by = {};
		all.forEach(function (p) { by[p.i] = p.left; }); function x(i) { return L + (w - L - Rr) * i / o.months; } function y(v) { return base - H * v / o.top; }
		function left(i) { var a = Math.floor(i), b = Math.ceil(i), va = by[a] == null ? (a < 1 ? o.top : 0) : by[a], vb = by[b] == null ? 0 : by[b]; return va + (vb - va) * (i - a); }
		sky(g, w, hh, o.seed || 7, o.moon || [w * 0.8, hh * 0.24, Math.min(34, hh * 0.13)], { step: 4.6 }); clouds(g, base - 16, w * 0.3, w + 10, 15, 11, { fill: 't2', line: 't3', to: hh });
		function part(a, b, fill, ln, open, g) {
			var top = [], i; for (i = a; i <= b; i++) top.push([x(i), y(left(i))]); 
			var d = line(top) + 'L' + f1(x(b)) + ' ' + f1(base + 20) + 'L' + f1(x(a)) + ' ' + f1(base + 20) + 'Z', tiers = '', sh = '', tier = H * o.storey / o.top;
			for (var k = o.firstYear || 0; k < o.months; k += 12) { var x0 = x(k), x1 = x(k + 12), ww = x1 - x0, l = x0 + ww * 0.2, r = x1 - ww * 0.2, rad = (r - l) / 2; if (k < a - 0.5 || k + 12 > b + 0.5) continue; var deck = Math.max(y(left(k)), y(left(k + 12)));
				for (var t = 0; t * tier < H + tier; t++) { var bot = t ? base - t * tier : base + 20, tp = Math.max(base - (t + 1) * tier + 5, deck + 7); if (bot - tp < rad + 4) continue; d += 'M' + f1(l) + ' ' + f1(bot) + 'V' + f1(tp + rad) + 'A' + f1(rad) + ' ' + f1(rad) + ' 0 0 1 ' + f1(r) + ' ' + f1(tp + rad) + 'V' + f1(bot) + 'Z'; sh += 'M' + f1(r + 1.5) + ' ' + f1(tp + rad) + 'V' + f1(bot); } }
			for (t = 1; t * tier < H; t++) { var run = null; for (i = a; i <= b; i++) { if (left(i) > t * o.storey) run = i; } if (run != null && run > a) tiers += 'M' + f1(x(a)) + ' ' + f1(base - t * tier) + 'H' + f1(x(run)); }
			P(g, d, fill, open ? 't4' : null, open ? 1 : 0, { 'fill-rule': 'evenodd' }); P(g, sh, null, ln, 1); P(g, tiers, null, ln, open ? 0.9 : 1.6); var cut = open && o.sign ? Math.max(0, o.sign - a) : top.length; P(g, line(top.slice(0, cut + 1)), null, open ? 't4' : 't5', open ? 3 : 5, { 'stroke-linejoin': 'round' }); if (cut < top.length) P(g, line(top.slice(cut)), null, 't4', 3, { 'stroke-dasharray': '7 4' }); if (!open) P(g, line(top.map(function (p) { return [p[0], p[1] + 4]; })), null, 't3', 1);
		}
		/* the whole of it in outline, and over that the whole of it built: a clip lets the built one stand as far as the train has come */
		part(0, o.ends, 't1', 't3', true, g); var cid = 'aq' + (o.seed || 7), rect = s('rect', { x: -20, y: -20, width: x(o.at) + 20, height: hh + 40 }); g.appendChild(s('clipPath', { id: cid }, rect)); part(0, o.ends, 't5', 't3', false, G(g, { 'clip-path': 'url(#' + cid + ')' }));
		if (o.plan) P(g, line(o.plan.map(function (p) { return [x(p.i), y(p.left)]; })), null, 't4', 1.4, { 'stroke-dasharray': '4 4' });
		house(g, x(o.ends) + 1, base + 1, o.house || 1.1); clouds(g, base + 14, -8, w + 10, 13, 23, { to: hh }); clouds(g, base + 28, -8, w + 10, 17, 29, { to: hh });
		return { build: function (i) { rect.setAttribute('width', Math.max(0, x(i) + 20)); }, x: x, y: y, left: left, base: base, slope: function (i) { return Math.atan2(y(left(Math.min(o.ends, i + 3))) - y(left(Math.max(0, i - 3))), x(3) * 2 - 2 * x(0)) * 57.3; } };
	};

	/* ---------- a record's page: the parts every details page has ---------- */
	/* TK.head(D, upd): the back link, whose, the name, the figure, the line, the chips and Update. D is the page's record */
	TK.head = function (D) {
		return h('header', 'rc-head', [h('a', 'rc-back', [icon('chevron-left', 18), 'All debts'], { href: '#' }), h('div', 'rc-name', [h('span', 'mp-foot mp-ink2', D.over), h('h2', 'mp-t2', D.title)]), h('p', 'rc-val', h('b', 'mp-num-l', D.value.say)), h('p', 'rc-then mp-sub', [D.today ? TK.flap(D.today, 'rc-mon') : null, h('span', '', D.valueNote), D.alt && !D.today ? h('span', '', D.alt.say) : null]), h('p', 'mp-sub rc-line', D.line), h('div', 'rc-chips', D.chips.map(function (c) { return h('span', 'mp-chip mp-' + (c.tone === 'pause' ? 'pause' : c.tone === 'add' ? 'add' : 'neutral'), c.text); })), h('button', 'mp-btn mp-btn-tinted rc-upd', [icon('square-pen'), 'Update', sr(' ' + D.title)], { type: 'button' })]);
	};
	/* TK.stub(seed, [label, day, amount, note]): the tear-off, with its rosette; draw() engraves it */
	TK.stub = function (seed, t) { var rz = h('span', 'tkt-rz', null, { 'aria-hidden': 'true' }), n = h('aside', 'tkt-stub rc-stub', [rz, h('div', 'tkt-st', [h('span', 'mp-foot', t[0]), h('b', 'tkt-day', t[1]), h('span', 'mp-sub', t[2]), h('span', 'mp-foot', t[3])])], { 'aria-label': t[0] }); n.draw = function () { empty(rz); var g = s('svg', { width: 150, height: 150, viewBox: '0 0 150 150' }); rosette(g, 75, 75, 74, seed, 't3', 0.7); rz.appendChild(g); }; return n; };
	/* TK.files(F): the record's files, or what to do for one */
	TK.files = function (F) { return h('div', 'tk-f tk-files', [h('span', 'tk-fl', 'Files'), h('span', 'tk-fv', F.rows.length ? F.rows.length + ' on record' : 'None yet'), h('span', 'tk-fn', F.rows.length ? '' : F.empty.replace(/^No files yet\. /, ''))]); };

	/* the page's one figure: set(amount, month, words) moves it. TK.figure finds its parts in the head */
	TK.figure = function (head) { var b = K.$('.rc-val b', head), m = K.$('.rc-mon', head), t = m.nextSibling; return { b: b, m: m, set: function (say, month, under, quiet) { TK.uncount(); empty(b); words(b, say); if (m.dataset.t !== month) { if (quiet) setFlap(m, month); else TK.turnOver(m, month); } empty(t); words(t, under); } }; };
	/* what a picture's words and key leave of it to draw in */
	TK.room = function (pic, say) { return pic.clientHeight - pic.lastChild.offsetHeight - (getComputedStyle(say).position === 'relative' ? say.offsetHeight : 0); };
	/* the stations under a picture: list of [id, name, when]; go(id) rides there */
	TK.stops = function (n, list, go) { empty(n); list.forEach(function (x) { n.appendChild(h('button', 'rc-stop', [h('b', '', x[1]), h('span', '', x[2])], { type: 'button', 'data-id': x[0], 'aria-pressed': 'false', go: function () { go(x[0]); } })); }); };

	/* ---------- the small print ---------- */
	/* one quiet line at the foot: list of [label, value, icon, press] */
	TK.small = function (n, list) { empty(n); n.className = 'rc-small'; list.forEach(function (x) { n.appendChild(h('button', '', [h('span', '', x[0]), x[1] ? h('b', '', x[1]) : null, icon(x[2] || 'chevron-right', 16)], { type: 'button', 'aria-haspopup': 'dialog', go: x[3] })); }); };
	/* what every record's small print has: the details it holds, how many it does not, its files */
	TK.smallprint = function (D) { /* the files come second, so a narrow phone sets these two to a line */
		var out = D.details_on_record.map(function (r) { return [r.label, r.say, r.edit ? 'pencil' : null, function () { if (r.edit) TK.correct(r); else TK.sheet(r.label, null, h('p', 'mp-sub', r.say)); }]; });
		out.push(['Files', D.files.rows.length ? String(D.files.rows.length) : 'none yet', null, function () { TK.sheet('Files', null, D.files.rows.length ? TK.rows(D.files.rows.map(function (f) { return [f.title || f.name, f.note]; })) : h('p', 'mp-sub', D.files.empty)); }]);
		if (D.details_not_on_record.length) out.push(['Not on record', D.details_not_on_record.length + ' details', null, function () { TK.gaps(D.details_not_on_record, D.details_note); }]); return out;
	};
	/* a fact: label, figure, note; `edit` gives it its pencil and makes the whole cell the button */
	TK.fact = function (r, more) {
		var kids = [h('span', 'tk-fl', [r.label, r.edit ? icon('pencil', 16) : null]), h('span', 'tk-fv', r.say), r.note ? h('span', 'tk-fn', r.note) : null, more || null];
		return r.edit ? h('button', 'tk-f', kids, { type: 'button', 'aria-label': plain('Correct ' + r.label.toLowerCase() + ', ' + r.say), go: function () { TK.correct(r); } }) : h('div', 'tk-f', kids);
	};
	TK.correct = function (r) { var i = h('input', 'tk-in', null, { value: r.say || '', 'aria-label': r.label, placeholder: 'Not on record' }), sh = TK.sheet(r.label, r.say ? r.say + ' on record' : 'Not on record yet', [h('label', 'mp-foot mp-ink2', 'The right ' + r.label.toLowerCase()), i], h('button', 'mp-btn mp-btn-tinted', 'Save', { type: 'button', go: function () { sh.close(); } })); i.focus(); };
	/* details with nothing on record: one cell says how many, a press shows them, each with its pencil */
	TK.missing = function (list, note) {
		return h('button', 'tk-f', [h('span', 'tk-fl', ['Not on record', icon('chevron-right', 16)]), h('span', 'tk-fv', list.length + (list.length === 1 ? ' detail' : ' details')), h('span', 'tk-fn', list.map(function (x) { return x.label; }).slice(0, 2).join(', ') + ' and more')], { type: 'button', 'aria-haspopup': 'dialog', go: function () { TK.gaps(list, note); } });
	};
	TK.gaps = function (list, note) {
			TK.sheet('Not on record', note, [h('ul', 'tk-rows', list.map(function (x) { return h('li', '', x.edit ? h('button', 'tk-add', [x.label, h('span', '', [icon('pencil', 16), 'Add'])], { type: 'button', go: function () { TK.correct({ label: x.label, say: '' }); } }) : [h('span', 'mp-sub', x.label), h('span', 'mp-foot mp-ink2', 'Not on record')]); }))]);
	};
	TK.info = function (label, title, text) { return h('button', 'tk-i', icon('info', 18), { type: 'button', 'aria-label': label, 'aria-haspopup': 'dialog', go: function () { TK.sheet(title, null, [].concat(text).map(function (t) { return h('p', 'mp-sub', t); })); } }); };
	TK.seg = function (label, list, on, go) { var g = h('div', 'tk-seg', null, { role: 'group', 'aria-label': label }); list.forEach(function (x) { g.appendChild(h('button', '', x[1], { type: 'button', 'aria-pressed': x[0] === on, go: function () { K.$$('button', g).forEach(function (b, i) { b.setAttribute('aria-pressed', list[i] === x); }); go(x[0]); } })); }); return g; };

	/* the page's own Hide amounts button: every page draws itself again through TK.onDraw */
	var draw = null; TK.onDraw = function (go) { draw = go; go(); var b = K.$('[data-testid="mp.head.hide"], button[aria-label="Hide amounts"]', K.scroller ? K.scroller.getRootNode() : document) || K.$('[data-testid="mp.head.hide"]'); if (b) b.addEventListener('click', function () { TK.hidden = !TK.hidden; b.setAttribute('aria-pressed', TK.hidden); K.stop(); draw(); }); };
	/* draws again when the record's width changes, never while it is only scrolled */
	TK.onWidth = function (n, go) { var was = n.clientWidth; new ResizeObserver(function () { if (Math.abs(n.clientWidth - was) > 1) { was = n.clientWidth; K.stop(); go(); } }).observe(n); };
	Object.assign(TK, { h: h, s: s, P: P, R: R, G: G, icon: icon, sr: sr, words: words, plain: plain, empty: empty, dress: dress, rng: rng, ring: ring, line: line, relief: relief, sky: sky, clouds: clouds, rosette: rosette, weave: weave, arcade: arcade, train: train, steam: steam, house: house, car: car, f1: f1, MIN: MIN });
	/* the page's own title and line are the app's: only their space before a dot is changed, so no line starts with one */
	document.querySelectorAll('.ttl, .pp').forEach(function (n) { n.textContent = n.textContent.replace(/ \u00b7/g, '\u00a0\u00b7'); });
})();
