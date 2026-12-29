/* MA-497, option 2d, Tickets in: what Home and Assets share. The other side of the switch: the same railway as MA-496 1c.
   window.TK first holds 1c's own engraver, letters, mark, pop-up and drag (copied from ../MA-496/1c.js, so a line drawn here is the line drawn there),
   then what these two pages add: the kinds, the stage in depth, the hall, the viaducts and their trains. */
(function () {
	'use strict';
	var NS = 'http://www.w3.org/2000/svg', ALL = K.all, MIN = '−';
	var TK = (window.TK = { hidden: false, again: [] });
	var MONEY = /([₹£$€]\d[\d,]*(?:\.\d+)?(?<!,)(?: Cr\b|k\b|m\b)?|\d+(?:\.\d+)?%)/;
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
		String(t).split(MONEY).forEach(function (w, i) {
			if (i % 2 && TK.hidden) { var m = document.createElement('span'); m.className = 'mp-mask'; m.dataset.ccy = { '₹': 'INR', '£': 'GBP', '$': 'USD', '€': 'EUR' }[w[0]] || 'none'; n.appendChild(m); }
			else if (w) n.appendChild(document.createTextNode(w.replace(/ · /g, '\u00a0· ')));
		}); return n;
	}
	function plain(t) { return TK.hidden ? String(t).replace(new RegExp(MONEY.source, 'g'), 'hidden') : String(t); }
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

	/* ---------- the pop-up: the kit's own sheet (kit/sheet.js), from the bottom on a phone, a window on a laptop. It wears the colour of what was pressed ---------- */
	TK.sheet = function (title, sub, body, more, tone) {
		var from = document.activeElement, kin = from && from.closest && from.closest('[data-k]'), k = tone || (kin && kin.dataset.k), said = function (x) { return x == null || x.nodeType ? x : words(document.createDocumentFragment(), x); };
		var o = Sheet.open({ title: said(title), sub: said(sub), body: h('div', 'tk-db', body), foot: more, tone: k, from: from }); if (k) dress(o.node, { k: k, v: kin ? kin.dataset.v : 0 }); return o;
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
	/* TK.glide(go, from, to, v): the same, on a spring that starts at the finger's own speed (v, a millisecond) and settles once: what is thrown lands like the islands' ring */
	TK.glide = function (go, from, to, v) {
		if (riding) riding.off = true; if (K.reduced() || from === to && !v) { riding = null; go(to, true); return; }
		var r = (riding = { off: false, go: function () { go(to, true); } }), z = 0.86, w = Math.PI * 2 / 470, wd = w * Math.sqrt(1 - z * z), A = from - to, B = ((v || 0) + z * w * A) / wd, t0 = performance.now();
		requestAnimationFrame(function step(t) { if (r.off) return; var q = Math.max(0, t - t0), e = Math.exp(-z * w * q), x = e * (A * Math.cos(wd * q) + B * Math.sin(wd * q)); if (q > 1300 || (q > 160 && Math.abs(x) < 0.004 && e < 0.05)) { if (riding === r) riding = null; go(to, true); return; } go(to + x); requestAnimationFrame(step); });
	};
	/* TK.hold(): what is gliding stops under the finger, where it is */
	TK.hold = function () { if (riding) riding.off = true; riding = null; };
	/* a standing sheet comes up under the thing it is about: the page scrolls with it, one to one, so `node` is still whole above it when it is half way up. TK.above(sheet, node) -> its onmove */
	TK.above = function (sheet, node) {
		var base = null, goal = 0, last = 0;
		return function (px) {
			var S = sheet(), n = node(), P = K.scroller; if (!S || !n) return; var low = S.px('low'), half = S.px('half'), p = Math.max(0, Math.min(1, (px - low) / Math.max(1, half - low)));
			if (base === null) { if (p <= 0.004) return; base = P.scrollTop; last = base; goal = Math.max(0, n.getBoundingClientRect().bottom - (innerHeight - half) + 12); }
			if (Math.abs(P.scrollTop - last) > 2) base += P.scrollTop - last; P.scrollTop = base + goal * p; last = P.scrollTop; if (p <= 0.004) base = null;
		};
	};
	/* a thing dragged: follow(x, y) while the finger moves, tap(x, y) when it did not. Sideways only on a phone, so the page still scrolls */
	TK.drag = function (n, follow, end) {
		var on = null; n.addEventListener('pointerdown', function (e) { if (e.button) return; on = { x: e.clientX, y: e.clientY, id: e.pointerId, moved: false, m: [] }; });
		n.addEventListener('pointermove', function (e) { if (!on || e.pointerId !== on.id) return; on.m.push([e.timeStamp, e.clientX]); while (on.m.length > 2 && e.timeStamp - on.m[0][0] > 90) on.m.shift(); if (!on.moved && Math.abs(e.clientX - on.x) > 5) { on.moved = true; on.x = e.clientX; try { n.setPointerCapture(e.pointerId); } catch (_) { } } if (on.moved) follow(e.clientX, e.clientY, e.clientX - on.x); });
		function up(e) { if (!on) return; var o = on, a = o.m[0], z = o.m[o.m.length - 1]; on = null; if (end) end(o.moved, e.clientX, e.clientY, e.clientX - o.x, e.type === 'pointercancel', a && z[0] - a[0] > 4 && e.timeStamp - z[0] < 70 && e.type === 'pointerup' ? (z[1] - a[1]) / (z[0] - a[0]) : 0); } n.addEventListener('pointerup', up); n.addEventListener('pointercancel', up);
	};

	TK.info = function (label, title, text) { return h('button', 'tk-i', icon('info', 18), { type: 'button', 'aria-label': label, 'aria-haspopup': 'dialog', go: function () { TK.sheet(title, null, [].concat(text).map(function (t) { return h('p', 'mp-sub', t); })); } }); };
	TK.seg = function (label, list, on, go) { var g = h('div', 'tk-seg', null, { role: 'group', 'aria-label': label }); list.forEach(function (x) { g.appendChild(h('button', '', x[1], { type: 'button', 'aria-pressed': x[0] === on, go: function () { K.$$('button', g).forEach(function (b, i) { b.setAttribute('aria-pressed', list[i] === x); }); go(x[0]); } })); }); return g; };

	/* the page's own Hide amounts button: every page draws itself again through TK.onDraw */
	var draw = null; TK.onDraw = function (go) { draw = go; go(); var b = K.$('[data-testid="mp.head.hide"], button[aria-label="Hide amounts"]', K.scroller ? K.scroller.getRootNode() : document) || K.$('[data-testid="mp.head.hide"]'); if (b) b.addEventListener('click', function () { TK.hidden = !TK.hidden; b.setAttribute('aria-pressed', TK.hidden); K.stop(); draw(); }); };
	/* draws again when the record's width changes, never while it is only scrolled */
	TK.onWidth = function (n, go) { var was = n.clientWidth; new ResizeObserver(function () { if (Math.abs(n.clientWidth - was) > 1) { was = n.clientWidth; K.stop(); go(); } }).observe(n); };

	var LUC = {"umbrella":[["path",{"d":"M12 13v7a2 2 0 0 0 4 0 M12 2v2 M20.992 13a1 1 0 0 0 .97-1.274 10.284 10.284 0 0 0-19.923 0A1 1 0 0 0 3 13z"}]],"trending-up":[["path",{"d":"M16 7h6v6"}],["path",{"d":"m22 7-8.500 8.500-5-5L2 17"}]],"banknote":[["path",{"d":"M4 6h16a2 2 0 0 1 2 2v8a2 2 0 0 1 -2 2h-16a2 2 0 0 1 -2 -2v-8a2 2 0 0 1 2 -2Z M10 12a2 2 0 1 0 4 0a2 2 0 1 0 -4 0 M6 12h.01M18 12h.01"}]],"wallet":[["path",{"d":"M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1 M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"}]],"lock":[["path",{"d":"M5 11h14a2 2 0 0 1 2 2v7a2 2 0 0 1 -2 2h-14a2 2 0 0 1 -2 -2v-7a2 2 0 0 1 2 -2Z M7 11V7a5 5 0 0 1 10 0v4"}]],"search":[["path",{"d":"m21 21-4.34-4.34 M3 11a8 8 0 1 0 16 0a8 8 0 1 0 -16 0"}]],"rotate-ccw":[["path",{"d":"M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8 M3 3v5h5"}]],"arrow-up":[["path",{"d":"m5 12 7-7 7 7 M12 19V5"}]],"arrow-right":[["path",{"d":"M5 12h14 m12 5 7 7-7 7"}]],"sliders-horizontal":[["path",{"d":"M10 5H3 M12 19H3 M14 3v4 M16 17v4 M21 12h-9 M21 19h-5 M21 5h-7 M8 10v4 M8 12H3"}]],"clock":[["path",{"d":"M2 12a10 10 0 1 0 20 0a10 10 0 1 0 -20 0 M12 6v6l4 2"}]],"globe":[["path",{"d":"M2 12a10 10 0 1 0 20 0a10 10 0 1 0 -20 0 M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20 M2 12h20"}]],"user":[["path",{"d":"M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2 M8 7a4 4 0 1 0 8 0a4 4 0 1 0 -8 0"}]],"users":[["path",{"d":"M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M16 3.128a4 4 0 0 1 0 7.744 M22 21v-2a4 4 0 0 0-3-3.87 M5 7a4 4 0 1 0 8 0a4 4 0 1 0 -8 0"}]]};

	/* ======== what these two pages add ======== */
	Object.assign(IC, LUC);
	TK.money = function (f) {
		if (f == null) return ''; if (typeof f === 'string') return f; var n = Math.abs(+f.amount), c = f.currency, t = Math.round(n).toLocaleString(c === 'INR' ? 'en-IN' : 'en-GB');
		return (+f.amount < 0 ? MIN : '') + ({ GBP: '£', INR: '₹', USD: '$', EUR: '€' }[c] || c + ' ') + t;
	};
	TK.note = function (list) { return (list || []).map(function (x) { return x.fig ? TK.money(x.fig) : x.text; }).join(''); };
	/* a kind: its colour is on data-k, its icon and its plain name are here */
	TK.KIND = { property: 'house', pensions: 'umbrella', investments: 'trending-up', deposits: 'landmark', cash: 'banknote' };
	TK.TONE = { c1: 'property', c2: 'pensions', c4: 'investments', c5: 'deposits', c3: 'cash' };
	TK.tile = function (k, size) { return dress(h('span', 'ktl', icon(TK.KIND[k] || k, size || 18), { 'aria-hidden': 'true' }), { k: k, v: 0 }); };
	/* a figure that moved, lit (MA-492): the app's own span, arrow first. c is a change as the server sends it */
	TK.lit = function (c, tail, size) {
		var ar = s('svg', { 'class': 'lit-ar', viewBox: '4 2.6 16 18.8', 'aria-hidden': 'true' }, [s('path', { d: 'M12 19.800V4.600M5.600 11 12 4.600 18.400 11' })]);
		return h('span', 'lit' + (c.way === 'down' ? ' down' : '') + (c.good === false || (c.good == null && c.way === 'down') ? ' bad' : ''), [sr(c.way === 'down' ? 'down ' : 'up '), ar, h('span', 'lit-f', TK.money(c.fig)), tail ? h('span', 'lit-t', tail) : null], { 'data-size': size || 'small' });
	};
	/* figures on the board: each letter is a flap, and only a letter that changed turns over */
	TK.flaps = function (n, t) {
		if (n.dataset.t === t) return; n.dataset.t = t; n.classList.toggle('fl-s', t.length > 8); if (!n.firstChild) { n.appendChild(sr('')); n.appendChild(h('span', 'fl-c', null, { 'aria-hidden': 'true' })); }
		n.firstChild.textContent = plain(t); var c = n.lastChild, now = performance.now();
		if (TK.hidden && MONEY.test(t)) { empty(c); words(c, t); c.dataset.m = 1; return; } if (c.dataset.m) { empty(c); delete c.dataset.m; }
		while (c.children.length > t.length) c.firstChild.remove(); while (c.children.length < t.length) c.insertBefore(document.createElement('i'), c.firstChild);
		for (var i = 0; i < t.length; i++) { var e = c.children[i]; if (e.textContent === t[i]) continue; var had = e.textContent; e.textContent = t[i]; e.className = /[,. ]/.test(t[i]) ? 'p' : ''; if (had && now - (e.at || 0) > 150) { e.at = now; K.play(e, [{ transform: 'rotateX(-86deg)' }, { transform: 'none' }], 150, { fill: 'none' }); } }
	};

	/* ---------- the stage: planes at real distances. A plane at z is drawn (P - z) / P larger about the eye, so at rest every plane falls exactly
	   where the flat page puts it and a pound is the same length on each; only a tilt shows how far apart they stand ---------- */
	var EYE = 1200;
	TK.plane = function (z, cls, kids) { var n = h('div', 'pn ' + (cls || ''), kids); n.style.setProperty('--z', z); if (!K.flat()) n.dataset.z = z; return n; };
	TK.tilt = function (stage, cam, o) {
		o = o || {}; var at = [0, 0], to = [0, 0], on = false, held = false, most = o.most || 9;
		function set() { cam.style.transform = Math.abs(at[0]) + Math.abs(at[1]) < 0.02 ? '' : 'rotateX(' + at[1].toFixed(2) + 'deg) rotateY(' + at[0].toFixed(2) + 'deg)'; }
		function step() { var d = 0; for (var i = 0; i < 2; i++) { at[i] += (to[i] - at[i]) * 0.14; d += Math.abs(to[i] - at[i]); } if (d < 0.03) { at = to.slice(); on = false; } set(); if (on) requestAnimationFrame(step); }
		function go(x, y) { if (K.flat() || K.reduced()) return; to = [x, y]; if (!on) { on = true; requestAnimationFrame(step); } }
		if (matchMedia('(hover: hover)').matches) { stage.addEventListener('pointermove', function (e) { if (held || e.pointerType !== 'mouse' || e.buttons) return; var r = stage.getBoundingClientRect(); go((((e.clientX - r.left) / r.width) - 0.5) * 6, -(((e.clientY - r.top) / r.height) - 0.5) * 3); }); stage.addEventListener('pointerleave', function () { if (!held) go(0, 0); }); }
		if (!o.still) TK.drag(stage, function (x, y, dx) { held = true; stage.classList.add('held'); go(Math.max(-most, Math.min(most, dx / 26)), 0); }, function (moved, x, y, dx, off) { held = false; stage.classList.remove('held'); go(0, 0); if (o.end) o.end(moved, x, y, dx, off); });
		return { go: go, still: function () { at = [0, 0]; to = [0, 0]; on = false; set(); } };
	};
	/* the hall: a vault of iron arches that runs away to a fan window, and through it the sky, with the sun for a clock.
	   o: w, hh (the drawn size), cx and hz (the foot of the window), r (its radius), clock (draw the months round the sun) */
	TK.hall = function (cam, o) {
		var W = o.w, H = o.hh, B = 170, cx = o.cx, hz = o.hz, r = o.r, sr_ = r * 0.36, sy = hz - r * 0.47, made = {};
		function svg() { var g = s('svg', { width: W + 2 * B, height: H + 60, viewBox: -B + ' -30 ' + (W + 2 * B) + ' ' + (H + 60), 'aria-hidden': 'true' }); g.style.left = -B + 'px'; g.style.top = '-30px'; return g; }
		var a = svg(), id = 'hs' + Math.round(W); a.appendChild(s('defs', null, [s('linearGradient', { id: id, x1: 0, y1: 0, x2: 0, y2: 1 }, [s('stop', { offset: '0%', 'class': 'ln-s1' }), s('stop', { offset: '100%', 'class': 'ln-s2' })])]));
		P(a, 'M' + (cx - r - 30) + ' ' + (hz - r - 30) + 'h' + (2 * r + 60) + 'v' + (r + 60) + 'h-' + (2 * r + 60) + 'z', 'url(#' + id + ')');
		P(a, relief(cx - r - 20, cx + r + 20, hz - r - 10, hz + 10, 4.6, function (x, y) { var dx = x - cx, dy = y - sy; return Math.sin(x / 31 + y * 0.09) * 1.8 + (dy < 0 ? -1 : 1) * sr_ * 0.7 * Math.exp(-(dx * dx + dy * dy) / (3.4 * sr_ * sr_)); }), null, 'var(--ln-c1)', 0.9);
		rosette(a, cx, sy, sr_ * 1.62, 27, 'var(--ln-sr)', 0.9); P(a, ring(cx, sy, sr_), 'var(--mp-coral)'); var d = '';
		for (var y = -sr_ + 3; y < sr_ - 1; y += 3.4) { var c = Math.sqrt(sr_ * sr_ - y * y); d += 'M' + f1(cx - c) + ' ' + f1(sy + y) + 'H' + f1(cx + c); } P(a, d, null, 'var(--ln-sl)', 0.9);
		clouds(a, hz - r * 0.02, cx - r - 20, cx + r + 20, r * 0.085, 41, { fill: 'var(--ln-c2)', line: 'var(--ln-c1)', to: hz + 40 });
		cam.appendChild(TK.plane(-820, '', a));
		/* the sun's own face: twelve months round it, and one hand */
		if (o.clock) { var f = s('svg', { width: 2 * sr_, height: 2 * sr_, viewBox: [-sr_, -sr_, 2 * sr_, 2 * sr_].join(' '), 'class': 'clk', 'aria-hidden': 'true' }); f.style.left = cx - sr_ + 'px'; f.style.top = sy - sr_ + 'px'; for (var i = 0; i < 12; i++) f.appendChild(s('path', { d: 'M0 ' + f1(-sr_ * (i % 3 ? 0.83 : 0.74)) + 'V' + f1(-sr_ * 0.93), transform: 'rotate(' + i * 30 + ')', 'class': 'clk-m' }));
			var hand = s('g', { 'class': 'clk-h' }, [s('path', { d: 'M' + f1(-sr_ * 0.045) + ' ' + f1(sr_ * 0.16) + 'L0 ' + f1(-sr_ * 0.7) + 'L' + f1(sr_ * 0.045) + ' ' + f1(sr_ * 0.16) + 'z' }), s('circle', { r: f1(sr_ * 0.09) })]); f.appendChild(hand); cam.appendChild(TK.plane(-800, '', f)); made.hand = hand; }
		/* the window: its end wall, its ribs like a fan */
		var w = svg(), fan = '', arc = function (q) { return 'M' + f1(cx - q) + ' ' + hz + 'A' + f1(q) + ' ' + f1(q) + ' 0 0 1 ' + f1(cx + q) + ' ' + hz; };
		P(w, 'M' + -B + ' -30H' + (W + B) + 'V' + (H + 30) + 'H' + -B + 'z' + arc(r) + 'z', 'var(--v0)', null, 0, { 'fill-rule': 'evenodd' });
		for (i = 1; i < 12; i++) { var t = Math.PI * i / 12, q0 = i % 2 ? 0.74 : 0.62; fan += 'M' + f1(cx - r * q0 * Math.cos(t)) + ' ' + f1(hz - r * q0 * Math.sin(t)) + 'L' + f1(cx - r * Math.cos(t)) + ' ' + f1(hz - r * Math.sin(t)); }
		P(w, fan + arc(r * 0.74), null, 'var(--v-ln)', 2.4); P(w, arc(r), null, 'var(--v-ln)', 6); P(w, arc(r - 6), null, 'var(--v-hi)', 1.4); cam.appendChild(TK.plane(-760, '', w));
		/* the vault, three bays, each nearer and darker */
		[[1.3, -620, 1], [1.78, -460, 2], [2.42, -300, 3]].forEach(function (b) {
			var g = svg(), q = r * b[0], sp = '', rr = r * (b[0] + 0.62), n = 22; P(g, 'M' + -B + ' -30H' + (W + B) + 'V' + (H + 30) + 'H' + -B + 'z' + arc(q) + 'z', 'var(--v' + b[2] + ')', null, 0, { 'fill-rule': 'evenodd' });
			for (var i = 1; i < n; i++) { var t = Math.PI * i / n; sp += 'M' + f1(cx - (q + 5) * Math.cos(t)) + ' ' + f1(hz - (q + 5) * Math.sin(t)) + 'L' + f1(cx - rr * Math.cos(t)) + ' ' + f1(hz - rr * Math.sin(t)); }
			P(g, sp + arc(q + r * 0.2) + arc(q + r * 0.4), null, 'var(--v-ln)', 0.9); P(g, arc(q), null, 'var(--v-ln)', 7); P(g, arc(q - 5), null, 'var(--v-hi)', 1.6); cam.appendChild(TK.plane(b[1], '', g));
		});
		return made;
	};
	/* a train, side on, its tail at x = 0 on the rail and as long as w says; a carriage is one step of the scale */
	TK.train = function (w, th, step, seed) {
		var W = Math.max(w, 3), g = s('svg', { width: f1(W) + 24, height: th + 6, viewBox: '0 0 ' + (f1(W) + 24) + ' ' + (th + 6), 'aria-hidden': 'true', 'class': 'trn' }), top = 3, base = th - 4, nose = Math.min(W * 0.6, th * 0.62), b, win = '', cut = '', wh = '', i;
		P(g, 'M' + f1(W + 1) + ' ' + f1(base - 7) + 'l22 -7v15l-22 -2z', 'var(--ln-f)');
		P(g, 'M0 ' + (top + 2) + 'q0 -2 2 -2H' + f1(W - nose) + 'C' + f1(W - nose * 0.4) + ' ' + top + ' ' + f1(W - 1) + ' ' + f1(base - th * 0.42) + ' ' + f1(W) + ' ' + f1(base - 2) + 'q0 2 -2 2H1q-1 0 -1 -1z', 'var(--s)');
		if (W > 8) {
			P(g, 'M2 ' + (top + 1) + 'H' + f1(W - nose), null, 't0', 2.4); P(g, 'M1 ' + f1(base - 3.500) + 'H' + f1(W - 2), null, 't4', 1.3);
			var ww = step / 3 * 0.62, h0 = th * 0.27, y0 = top + th * 0.18;
			for (b = 0; b < W; b += step) { for (i = 0; i < 3; i++) { var x = b + step * (i + 0.5) / 3 - ww / 2; if (x + ww < W - nose * 0.95 && x > 1) win += 'M' + f1(x) + ' ' + f1(y0) + 'h' + f1(ww) + 'v' + f1(h0) + 'h-' + f1(ww) + 'z'; } if (b) cut += 'M' + f1(b) + ' ' + top + 'V' + base; wh += (b + step * 0.22 < W - 2 ? ring(b + step * 0.22, base + 1, th * 0.085) : '') + (b + step * 0.78 < W - 2 ? ring(b + step * 0.78, base + 1, th * 0.085) : ''); }
			P(g, win, 't5'); if (W > 14) P(g, 'M' + f1(W - nose * 0.86) + ' ' + f1(y0) + 'h' + f1(nose * 0.3) + 'q' + f1(nose * 0.2) + ' ' + f1(h0 * 0.5) + ' ' + f1(nose * 0.26) + ' ' + f1(h0) + 'h-' + f1(nose * 0.56) + 'z', 't5'); P(g, cut, null, 't0', 2); P(g, wh, 't0', 't4', 1);
		} return g;
	};
	/* a viaduct as wide as the hall, seen from its middle: the paving of its deck runs to one point, and each arch shows the side of its pier that faces us */
	TK.bridge = function (g, o) { /* x, n, sw, y, foot, vx, deep; c: { wall, side, sky, deck, edge, ln } */
		var c = o.c, i, x1 = o.x + o.n * o.sw, a, b, r = o.sw * 0.33, t = o.y + o.deep * 0.8 + 4 + r, op = '', bk = '', pv = ''; TK.R(g, o.x, o.y, x1 - o.x, o.foot - o.y, c.wall);
		for (i = 0; i < o.n; i++) { a = o.x + o.sw * (i + 0.17); b = o.x + o.sw * (i + 0.83); var d = Math.max(-r * 0.85, Math.min(r * 0.85, (o.vx - (a + b) / 2) * 0.016)), l = a + Math.max(0, d), q = b + Math.min(0, d), m = (a + b) / 2 + d / 2, top = t - Math.sqrt(r * r - d * d / 4); op += 'M' + f1(a) + ' ' + f1(o.foot) + 'V' + f1(t) + 'A' + f1(r) + ' ' + f1(r) + ' 0 0 1 ' + f1(b) + ' ' + f1(t) + 'V' + f1(o.foot) + 'z'; bk += 'M' + f1(l) + ' ' + f1(o.foot) + 'V' + f1(t) + 'A' + f1(r) + ' ' + f1(r) + ' 0 0 1 ' + f1(m) + ' ' + f1(top) + 'A' + f1(r) + ' ' + f1(r) + ' 0 0 1 ' + f1(q) + ' ' + f1(t) + 'V' + f1(o.foot) + 'z'; }
		P(g, op, c.side); P(g, bk, c.sky); TK.R(g, o.x, o.y - o.deep, x1 - o.x, o.deep, c.deck);
		for (i = 0; i <= o.n; i++) { a = o.x + o.sw * i; pv += 'M' + f1(a) + ' ' + f1(o.y) + 'L' + f1(a + (o.vx - a) * 0.05) + ' ' + f1(o.y - o.deep); } P(g, pv, null, c.ln, 0.9); TK.R(g, o.x, o.y, x1 - o.x, Math.max(3, o.deep * 0.4), c.edge); P(g, 'M' + f1(o.x) + ' ' + f1(o.y + Math.max(3, o.deep * 0.4)) + 'H' + f1(x1), null, c.side, 1.2);
	};
	/* the plate that says one thing, a pressable ticket gate, and the page's one key */
	TK.stub = function (o) { /* k, v, top: node or words, big, name, note, href or go, label */
		var n = h(o.href ? 'a' : 'button', 'cs', [h('span', 'cs-top', o.top), h('span', 'cs-bd', [o.big ? h('b', '', o.big) : null, h('span', 'cs-n', o.name), o.note ? h('span', 'mp-foot', o.note) : null])], o.href ? { href: o.href, 'aria-label': o.label && plain(o.label) } : { type: 'button', go: o.go, 'aria-label': o.label && plain(o.label) }); return dress(n, { k: o.k, v: o.v || 0 });
	};
	/* the way between the two pages carries the theme and the kind */
	TK.to = function (page, more) { var hs = location.hash, th = hs.indexOf('dark') > 0 ? 'dark' : 'light'; return '2d-' + page + '-' + K.device + '.html#' + th + (hs.indexOf('flat') > 0 ? '-flat' : '') + (hs.indexOf('calm') > 0 ? '-calm' : '') + (more ? '-' + more : ''); };
	/* what a record's tags say on its ticket: the stamp in a railway's words, the tag's own word, and what it means (web/src/lib/wealth/tags.ts) */
	TK.TAG = { liquid: ['Liquid', 'Cash now. You can spend it today.'], marketable: ['Marketable', 'Sold on a market, and cash in a few days, at that day’s price.'], fixed_term: ['Fixed term', 'Pays on a date already agreed. Taking it early usually costs some of the interest.'], locked_in: ['Locked in', 'Cannot be taken before a date or an age.'], illiquid: ['Illiquid', 'No date. It has to be sold, which can take months.'], immovable: ['Immovable', 'Land, or a building fixed to it. It cannot be moved, only sold where it stands.'], movable: ['Movable', 'It is not fixed to land, so it can change hands.'] };
	TK.stamp = function (g) { var w = (g.when || '').replace(/^until /, ''); return { liquid: 'Open return', marketable: 'Open return', fixed_term: 'Fixed date', illiquid: 'Not transferable', locked_in: /^\d+$/.test(w) ? 'Not valid before ' + w : /no date/.test(w) || !w ? 'Held, no date' : 'Not before ' + w }[g.liquidity] || ''; };
	TK.step = function (px) { var n = [500, 1000, 2500, 5000, 10000, 25000, 50000, 100000, 250000, 500000, 1000000, 2500000, 5000000, 10000000]; for (var i = 0; i < n.length; i++) if (n[i] * px >= 20) return n[i]; return n[n.length - 1]; };
	TK.slim = function (n) { return K.pounds(n); };
	Object.assign(TK, { h: h, s: s, P: P, R: R, G: G, icon: icon, sr: sr, words: words, plain: plain, empty: empty, dress: dress, rng: rng, ring: ring, f1: f1, line: line, relief: relief, sky: sky, clouds: clouds, rosette: rosette, weave: weave, arcade: arcade, steam: steam, house: house, car: car, MIN: MIN, EYE: EYE });
})();
