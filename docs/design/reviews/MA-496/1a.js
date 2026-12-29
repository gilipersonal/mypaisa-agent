/* MA-496, option 1a, Paper mountains: what every page shares. window.P holds the drawing (P.land, P.hill, P.creditCard) and the
   made parts round it (rows, stats, leaves, details, pop-ups). Every length is worked out from the record's figures. */
(function () {
	'use strict';
	var NS = 'http://www.w3.org/2000/svg', ids = 0, redraw = [], root = document.documentElement;
	var P = (window.P = { hidden: false, rec: document.getElementById('rec'), phone: function () { return P.rec.clientWidth < 700; }, mid: function () { var w = P.rec.clientWidth; return w >= 700 && w < 1000; } });
	var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

	/* the day's own colours, read once from the tokens: by night a debt's field is a deeper mix of the same colour, not the pale line colour of the dark theme */
	(function () { var q = document.body.appendChild(document.createElement('i')), s; q.className = 't-light'; q.hidden = true; s = getComputedStyle(q); [['1', '--mp-chart-line'], ['2', '--mp-chart-2'], ['3', '--mp-chart-3'], ['4', '--mp-chart-4'], ['5', '--mp-chart-5']].forEach(function (k) { root.style.setProperty('--day-' + k[0], s.getPropertyValue(k[1]).trim()); }); q.remove(); })();
	/* the app's own header: a dot stays with the word before it, and a name too long for its button gives way to plain words */
	K.$$('.mp-pagehead *, .mp-pagepad header *').forEach(function (n) { Array.prototype.forEach.call(n.childNodes, function (q) { if (q.nodeType === 3 && !P.rec.contains(q) && / · /.test(q.data)) q.data = q.data.replace(/ · /g, '\u00a0· '); }); });
	(function () { var a = K.$('.askp-t'); if (a && a.scrollWidth > a.clientWidth + 1) a.textContent = K.page === 'card' ? 'Ask about this card' : 'Ask about this loan'; })();
	function calm() { root.classList.toggle('p-calm', K.reduced()); } calm(); addEventListener('hashchange', calm);

	/* ---- nodes and words ---- */
	var IC = {
		pencil: ['M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z', 'm15 5 4 4'],
		right: ['m9 18 6-6-6-6'], left: ['m15 18-6-6 6-6'], down: ['m6 9 6 6 6-6'], x: ['M18 6 6 18', 'm6 6 12 12'], check: ['M20 6 9 17l-5-5'],
		update: ['M12 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7', 'M18.375 2.625a1 1 0 0 1 3 3l-9.013 9.014a2 2 0 0 1-.853.505l-2.873.84a.5.5 0 0 1-.62-.62l.84-2.873a2 2 0 0 1 .506-.852z'],
		info: ['M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z', 'M12 16v-4', 'M12 8h.01'], clip: ['m16 6-8.414 8.586a2 2 0 0 0 2.829 2.829l8.414-8.586a4 4 0 1 0-5.657-5.657l-8.379 8.551a6 6 0 1 0 8.485 8.485l8.379-8.551'],
		calendar: ['M8 2v3', 'M16 2v3', 'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z', 'M3 9h18'], paid: ['M8 2v3', 'M16 2v3', 'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z', 'M3 9h18', 'm9 15 2 2 4-4'],
		drop: ['M12 17V3', 'm6 11 6 6 6-6', 'M19 21H5'], flag: ['M4 22V4a1 1 0 0 1 .4-.8A6 6 0 0 1 8 2c3 0 5 2 7.333 2q2 0 3.067-.8A1 1 0 0 1 20 4v10a1 1 0 0 1-.4.8A6 6 0 0 1 16 16c-3 0-5-2-8-2a6 6 0 0 0-4 1.528'],
		layers: ['M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83z', 'M2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12', 'M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17']
	};
	var MONEY = /([₹£][\d,]+(?:\.\d+)?|\d+(?:\.\d+)?%)/, sv = (P.sv = function (name, at, kids) {
		var n = document.createElementNS(NS, name); Object.keys(at || {}).forEach(function (k) { if (at[k] != null) n.setAttribute(k, at[k]); });
		(kids || []).forEach(function (k) { if (k) n.appendChild(k); }); return n;
	});
	P.icon = function (name, cls) { return sv('svg', { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true', 'class': 'p-ic ' + (cls || '') }, IC[name].map(function (d) { return sv('path', { d: d }); })); };
	/* words into a node; while amounts are hidden every amount and share goes behind the app's own mask (raw: a rate, which stays) */
	P.words = function (n, t, raw) {
		String(t).replace(/ · /g, '\u00a0· ').split(MONEY).forEach(function (w, i) {
			if (i % 2 && P.hidden && !raw) { var m = document.createElement('span'); m.className = 'mp-mask'; m.dataset.ccy = w[0] === '₹' ? 'INR' : w[0] === '£' ? 'GBP' : 'none'; n.appendChild(m); }
			else if (w) n.appendChild(document.createTextNode(w));
		}); return n;
	};
	P.plain = function (t) { return P.hidden ? String(t).replace(/[₹£][\d,]+(?:\.\d+)?|\d+(?:\.\d+)?%/g, 'hidden') : String(t); };
	var el = (P.el = function (tag, cls, kids, at) {
		var n = document.createElement(tag); at = at || {}; if (cls) n.className = cls;
		[].concat(kids == null ? [] : kids).forEach(function (k) { if (typeof k === 'string') P.words(n, k, at.raw); else if (k) n.appendChild(k); });
		Object.keys(at).forEach(function (k) { if (k === 'css') n.style.cssText = at.css; else if (k === 'go') n.addEventListener('click', at.go); else if (k !== 'raw' && at[k] != null) n.setAttribute(k, at[k]); });
		return n;
	});
	P.empty = function (n) { while (n.firstChild) n.firstChild.remove(); return n; };
	P.host = function (name) { return K.$('[data-host="' + name + '"]', P.rec); };
	/* a page's draw runs at once, again when amounts are hidden or shown, and when the width of the page changes */
	P.draw = function (go) { redraw.push(go); go(true); };
	function again() { K.stop(); redraw.forEach(function (go) { go(false); }); }
	var tog = K.$('button.tog[aria-label="Hide amounts"]');
	if (tog) tog.addEventListener('click', function () { P.hidden = !P.hidden; tog.setAttribute('aria-pressed', P.hidden); K.$('span', tog) && (K.$('span', tog).textContent = P.hidden ? 'Show amounts' : 'Hide amounts'); again(); });
	if (location.hash.indexOf('hide') > 0) P.hidden = true;
	var wide = P.rec.clientWidth; new ResizeObserver(function () { var w = P.rec.clientWidth; if (Math.abs(w - wide) > 1) { wide = w; again(); } }).observe(P.rec);

	/* ---- time: t is a count of months; the balance after a month's payment stands at that month's end ---- */
	P.month = function (ym) { return +ym.slice(0, 4) * 12 + +ym.slice(5, 7) - 1; };
	P.sayMonth = function (m) { return MON[((m % 12) + 12) % 12] + ' ' + Math.floor(m / 12); };
	P.short = function (name) { var a = name.split(' · '); return a[1] || a[0]; };
	/* a kind is a colour; the second and third of a kind go deeper and take a pattern (the shades are in the css, for day and for night) */
	P.paint = function (tone, nth) { return 'var(--k' + (/^c[1-5]$/.test(tone) ? tone[1] + ['', 'b', 'c', 'd'][(nth || 0) % 4] : '0') + ')'; };
	P.pattern = function (defs, nth) {
		var k = (nth || 0) % 4; if (!k) return null; var id = 'pt' + ++ids, p = sv('pattern', { id: id, width: 6, height: 6, patternUnits: 'userSpaceOnUse', patternTransform: k === 1 ? 'rotate(45)' : k === 3 ? 'rotate(-45)' : '' });
		p.appendChild(k === 2 ? sv('circle', { cx: 2, cy: 2, r: 1, 'class': 'pt-f' }) : sv('path', { d: 'M0 0V6', 'class': 'pt-l' })); defs.appendChild(p); return 'url(#' + id + ')';
	};
	/* debts and the server's schedule into sheets of paper: the last to end lies at the bottom, the first to end on top */
	P.sheets = function (debts, points, part) {
		var seen = {}; debts = debts.filter(function (d) { return d.last_month_owed; });
		debts.forEach(function (d) { seen[d.tone] = seen[d.tone] || []; seen[d.tone].push(d.id); });
		return debts.map(function (d) {
			var f = part ? part[d.id] || 0 : 1, end = P.month(d.last_month_owed) + 1;
			return { id: d.id, name: d.name, d: d, tone: d.tone, nth: (P.nth[d.id] != null ? P.nth[d.id] : seen[d.tone].indexOf(d.id)), end: end, v: points.map(function (p) { return f * (p.loans[d.id] || 0); }) };
		}).filter(function (s) { return s.v[0] > 0; }).sort(function (a, b) { return b.end - a.end || b.v[0] - a.v[0]; });
	};
	P.nth = {};
	/* while amounts are hidden every sheet is as thick as the next and level to its last month: only the dates are true, and the key says so */
	P.even = function (sheets, total) { return sheets.map(function (s) { var c = {}, n = s.v.length; Object.keys(s).forEach(function (k) { c[k] = s[k]; }); c.v = s.v.map(function (v) { return v > 0 ? total / sheets.length : 0; }); if (s === sheets[0] && !s.d) c.v = c.v.map(function (v, i) { return total * (1 - i / (n - 1)); }); return c; }); };

	/* ---------- a range of cut paper ----------
	   What is owed is a mass whose top edge is the data. Inside it stand sheets of paper, each with a ridge cut by hand: the back ones light and high, the front
	   ones dark and low. A ridge is worked out from the height of the data over it, so it falls as the debt falls; nothing in it says a figure or a date.
	   o: x0, x1, top(x) (the y of the data's edge), B, seed, lay (which sheets), snow (the y above which there is snow), pines (their size, 0 for none) */
	function dice(s) { return function () { s = (s + 0x6D2B79F5) | 0; var t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
	function seedOf(s) { var n = 17, i; for (i = 0; i < s.length; i++) n = n * 31 + s.charCodeAt(i) | 0; return n; }
	var LAY = {
		big: [{ lo: 0.84, hi: 0.99, k: 1.3, min: 60, n: 0 }, { lo: 0.72, hi: 0.985, k: 1.02, min: 54, n: 1 }, { lo: 0.42, hi: 0.68, k: 0.86, min: 48, n: 2 }, { lo: 0.23, hi: 0.4, k: 0.74, min: 42, n: 3 }, { lo: 0.07, hi: 0.18, k: 0.6, min: 40, n: 4, soft: 1 }],
		small: [{ lo: 0.84, hi: 0.99, k: 1.1, min: 44, n: 0 }, { lo: 0.7, hi: 0.98, k: 0.78, min: 34, n: 1 }, { lo: 0.4, hi: 0.66, k: 0.62, min: 30, n: 2 }, { lo: 0.12, hi: 0.26, k: 0.5, min: 28, n: 4, soft: 1 }],
		foot: [{ lo: 0.5, hi: 0.9, k: 2.2, min: 46, n: 2 }, { lo: 0.18, hi: 0.4, k: 2, min: 50, n: 4, soft: 1 }]
	};
	function d1(a) { return Math.round(a * 10) / 10; }
	function poly(list) { return 'M' + list.map(function (p) { return d1(p[0]) + ' ' + d1(p[1]); }).join(' L') + ' Z'; }
	P.range = function (o) {
		var R = dice(o.seed), B = o.B, g = sv('g', { 'class': 'rg' });
		function mid(a, b, f, up) { return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f + up]; }
		LAY[o.lay].forEach(function (L) {
			var H0 = B - o.top(o.x0), x = o.x0 + Math.max(L.min, H0 * L.k) * (0.12 + 0.5 * R()), v = [o.x0 - 30, B - H0 * L.lo * (0.6 + 0.3 * R())], pts = [v], tops = [], was = -1, span = L.hi - L.lo;
			while (x < o.x1 - 4) {
				var h = B - o.top(x); if (h * L.hi < 8) break; var f = R(); if (was >= 0 && Math.abs(f - was) < 0.3) f = (f + 0.45) % 1; was = f; f = L.lo + span * f;
				var step = Math.max(L.min, h * L.k) * (0.58 + 0.92 * R()), p = [x, B - h * f], vx = x + step * (0.36 + 0.3 * R()), vh = B - o.top(Math.min(o.x1 - 1, vx)), w = [vx, B - Math.max(0.5, vh * (L.lo * (0.5 + 0.38 * R())))];
				var a = mid(v, p, 0.42 + 0.24 * R(), (v[1] - p[1]) * (0.16 * R() - 0.04)), b = mid(p, w, 0.3 + 0.3 * R(), (w[1] - p[1]) * (0.12 * R() - 0.12)); pts.push(a, p, b, w); tops.push({ p: p, v: v, a: a, b: b, w: w }); v = w; x += step;
			}
			pts.push([o.x1 + 30, o.cliff ? v[1] : B]); var d = 'M' + d1(pts[0][0]) + ' ' + d1(pts[0][1]), i, box = sv('g', { 'class': 'rg-l' });
			for (i = 1; i < pts.length; i++) d += L.soft && i < pts.length - 1 ? ' Q' + d1(pts[i][0]) + ' ' + d1(pts[i][1]) + ' ' + d1((pts[i][0] + pts[i + 1][0]) / 2) + ' ' + d1((pts[i][1] + pts[i + 1][1]) / 2) : ' L' + d1(pts[i][0]) + ' ' + d1(pts[i][1]);
			var body = d + ' V' + B + ' H' + d1(pts[0][0]) + ' Z'; box.appendChild(sv('path', { d: body, 'class': 'rg-s', transform: 'translate(-1.5 -3)' })); box.appendChild(sv('path', { d: body, 'class': 'rg-' + L.n }));
			if (!L.soft && L.n) tops.forEach(function (q) {
				/* a few large faces: a spine runs down from the summit; the side towards the sun is lit */
				var p = q.p, wd = q.w[0] - q.v[0], ht = B - p[1], s = [[p[0] + wd * (0.03 + 0.09 * R()), p[1] + ht * (0.18 + 0.1 * R())], [p[0] - wd * (0.03 + 0.09 * R()), p[1] + ht * (0.42 + 0.12 * R())], [p[0] + wd * (0.05 + 0.13 * R()), p[1] + ht * (0.7 + 0.12 * R())], [p[0] + wd * 0.02, B]];
				box.appendChild(sv('path', { d: poly([p, q.a, q.v, [q.v[0] - wd * 0.04, B], s[3], s[2], s[1], s[0]]), 'class': 'rg-' + L.n }));
				box.appendChild(sv('path', { d: poly([p, q.b, q.w, [q.w[0] + wd * 0.16, B], s[3], s[2], s[1], s[0]]), 'class': 'rl-' + L.n }));
				if (ht > 40) box.appendChild(sv('path', { d: poly([mid(p, q.a, 0.55, 0), q.a, mid(q.a, q.v, 0.6, 0), [q.v[0] + (p[0] - q.v[0]) * (0.3 + 0.2 * R()), p[1] + ht * (0.6 + 0.2 * R())]]), 'class': 'rm' }));
				if (L.n < 3 && o.snow && p[1] < o.snow) snow(box, q, s, Math.max(8, Math.min(ht * 0.36, (o.snow - p[1]) * 0.85)));
			});
			box.appendChild(sv('path', { d: d, 'class': 'rg-e' }));
			if (o.pines && L.n > 2) box.appendChild(sv('path', { d: pines(pts, L), 'class': 'rg-p' + (L.n > 3 ? ' near' : '') })); g.appendChild(box);
		});
		/* the snow lies on the high ground alone: its lower edge is torn, never twice the same */
		function snow(box, q, s, deep) {
			var yc = q.p[1] + deep; function down(b, c) { return yc <= b[1] ? mid(q.p, b, deep / Math.max(1, b[1] - q.p[1]), 0) : yc < c[1] ? mid(b, c, (yc - b[1]) / (c[1] - b[1]), 0) : c; }
			var l = down(q.a, q.v), r = down(q.b, q.w), n = 3 + Math.round((r[0] - l[0]) / 13), t = [], i; for (i = 1; i < n; i++) t.push([l[0] + (r[0] - l[0]) * (i + (R() - 0.5) * 0.6) / n, yc + deep * (i % 2 ? 0.05 + 0.42 * R() : -0.06 - 0.3 * R())]);
			var hiL = yc > q.a[1] ? [q.a] : [], hiR = yc > q.b[1] ? [q.b] : [], back = t.slice().reverse(); box.appendChild(sv('path', { d: poly([q.p].concat(hiR, [r], back, [l], hiL)), 'class': 'sn-b' }));
			box.appendChild(sv('path', { d: poly([q.p].concat(hiR, [r], back.filter(function (c) { return c[0] > s[0][0]; }), [[s[0][0], Math.min(yc, s[0][1])]])), 'class': 'sn-a' }));
		}
		function pines(pts, L) {
			var d = '', x = o.x0 + 16 + 60 * R(), k; function on(x) { for (var i = 1; i < pts.length; i++) if (x <= pts[i][0]) { var a = pts[i - 1], b = pts[i]; return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0] || 1); } return B; }
			while (x < o.x1 - 20) { var many = 1 + Math.floor(R() * 4); for (k = 0; k < many; k++) { var h = o.pines * (0.62 + 0.75 * R()) * (L.n > 3 ? 1.12 : 0.8), y = on(x) + 2; if (h * 2.6 < B - o.top(x) && x < o.x1 - 14) { d += tree(x, Math.min(B, y + (L.soft ? 2 : 0)), h); } x += h * (0.5 + 0.6 * R()); } x += o.pines * (2.2 + 9 * R()); } return d;
		}
		function tree(x, y, h) { var q = [[0, 1], [0.17, 0.64], [0.09, 0.66], [0.27, 0.33], [0.14, 0.35], [0.36, 0]]; return 'M' + q.map(function (c) { return d1(x + c[0] * h) + ' ' + d1(y - c[1] * h); }).concat(q.slice(1).reverse().map(function (c) { return d1(x - c[0] * h * 0.94) + ' ' + d1(y - c[1] * h * 0.97); })).join(' L') + ' Z '; }
		return g;
	};

	/* ---------- the landscape ----------
	   o: host, t (months, one for each point), sheets [{id, name, tone, nth, end, v}], tall (height of the highest point in px), height, ground, shore (px from the left),
	   near {t, share} (the months before t take that share of the width), ghost {v} (a paler sheet behind), cut (t: the sheet is lighter after it), loose (t: hatched
	   after it), flags [{t, y, month, names:[{text, tone, nth}]}], at (the point the walker starts on), say(i) (the slider's words), pick(id), keep (nodes the flags avoid),
	   move(i, done, v): told on every step of the way, with the month the walker is in, the amount there, and whether they have stopped */
	P.land = function (o) {
		var W = o.host.clientWidth, H = o.height, B = H - (o.ground || 42), n = o.t.length, t0 = o.t[0], t1 = o.t[n - 1], x0 = o.left || 0, sh = o.shore, near = o.near && o.near.t > t0 && o.near.t < t1 ? o.near : null, big = W >= 700;
		var sum = o.t.map(function (_, i) { return o.sheets.reduce(function (a, s) { return a + s.v[i]; }, 0); }), top = Math.max.apply(null, sum.concat(o.ghost ? o.ghost.v : [])) || 1, k = o.tall / top;
		function X(t) { t = Math.max(t0, Math.min(t1, t)); if (!near) return x0 + (sh - x0) * (t - t0) / (t1 - t0); var m = x0 + (sh - x0) * near.share; return t <= near.t ? x0 + (m - x0) * (t - t0) / (near.t - t0) : m + (sh - m) * (t - near.t) / (t1 - near.t); }
		function at(v, t) { if (t <= t0) return v[0]; if (t >= t1) return v[n - 1]; var i = 1; while (o.t[i] < t) i++; return v[i - 1] + (v[i] - v[i - 1]) * (t - o.t[i - 1]) / (o.t[i] - o.t[i - 1]); }
		var Y = function (v) { return B - v * k; }, r1 = d1, pt = function (x, y) { return r1(x) + ' ' + r1(y); };
		var stage = el('div', 'p-stage', null, { css: 'height:' + H + 'px' }), box = { width: W, height: H, viewBox: '0 0 ' + W + ' ' + H, 'aria-hidden': 'true' }, sky0 = sv('svg', Object.assign({ 'class': 'p-skyl' }, box)), svg = sv('svg', Object.assign({ 'class': 'p-land' }, box)), defs = sv('defs'), uid = 'l' + ++ids;
		svg.appendChild(defs); defs.appendChild(sv('clipPath', { id: uid + 'a' }, [sv('rect', { x: 0, y: 0, width: W, height: B })])); defs.appendChild(sv('clipPath', { id: uid + 'w' }, [sv('rect', { x: 0, y: B, width: W, height: H - B })])); stage.appendChild(sky0); stage.appendChild(svg);

		/* the sky: rings of paper round the sun, which stands on the shore, where nothing is owed */
		sky0.appendChild(sv('defs', {}, [sv('clipPath', { id: uid + 's' }, [sv('rect', { x: 0, y: 0, width: W, height: B })])]));
		var sr = o.sun || 40, sky = sv('g', { 'clip-path': 'url(#' + uid + 's)' }), rings = [1.7, 2.7, 4.1, 5.9, 8.3, 11.2, 15, 20.5].filter(function (q) { return q * sr < sh + 30; }).reverse(); sky.appendChild(sv('rect', { width: W, height: B, 'class': 'sk', style: '--p:0%' }));
		rings.forEach(function (q, i) { var p = (i + 1) / rings.length, two = p > 0.6, r = r1(q * sr); sky.appendChild(sv('circle', { cx: sh, cy: B, r: r + 3, 'class': 'sk-sh' })); sky.appendChild(sv('circle', { cx: sh, cy: B, r: r, 'class': two ? 'sk two' : 'sk', style: '--p:' + r1(two ? (p - 0.6) / 0.4 * 100 : p / 0.6 * 100) + '%' })); });
		var veil = sv('rect', { width: W, height: B, 'class': 'sk-day' }), sun = sv('g', { 'class': 'p-sun' }, [sv('circle', { cx: sh, cy: B, r: sr + 9, 'class': 'sun-b' }), sv('circle', { cx: sh, cy: B, r: sr, 'class': 'sun-a' })]);
		sky.appendChild(veil); sky.appendChild(sun);
		/* drifts of mist, cut as strips: they stand for nothing */
		(big ? [[0.17, 0.075, 210], [0.37, 0.13, 260], [0.7, 0.62, 170]] : [[0.62, 0.4, 96]]).forEach(function (q) { var x = q[0] * W, my = q[1] * H; sky.appendChild(sv('path', { d: strip(x, my, q[2] * 0.62) + strip(x - 34, my + 13, q[2]) + strip(x + 46, my + 26, q[2] * 0.5), 'class': 'mist' })); });
		function strip(x, y, w) { return 'M' + pt(x, y) + ' h' + r1(w) + ' a7 7 0 0 1 0 14 h' + r1(-w) + ' a7 7 0 0 1 0 -14 Z '; }
		sky0.appendChild(sky);

		/* the water past the shore, cut in strips, and the sun lying on it */
		var sea = sv('g', { 'clip-path': 'url(#' + uid + 'w)', 'class': 'p-sea' });
		function scallop(yy, w, off) { var d = 'M' + pt(-off, yy), x = -off; while (x < W + w) { d += ' q' + w / 2 + ' ' + r1(-w / 4.2) + ' ' + w + ' 0'; x += w; } return d + ' V' + (H + 4) + ' H' + -off + ' Z'; }
		sea.appendChild(sv('rect', { y: B, width: W, height: H - B, 'class': 'w0' }));
		[[13, 22, 5], [25, 26, 14], [37, 30, 0]].forEach(function (q, i) { sea.appendChild(sv('path', { d: scallop(B + q[0], q[1], q[2]), 'class': 'w' + (i + 1) })); if (i < 2) sea.appendChild(sv('rect', { x: r1(sh + 4 + i * 6), y: B + 4 + i * 13, width: r1(sr * (0.95 - i * 0.3)), height: 3, rx: 1.5, 'class': 'w-sun' })); });
		svg.appendChild(sea);

		/* a paler sheet behind: the plan, or what may still be drawn */
		if (o.ghost) { var gt = o.ghost.t || o.t, far = (sh - X(near ? near.t : t0)) / (t1 - (near ? near.t : t0)), Xg = function (q) { return q > t1 ? sh + (q - t1) * far : X(q); }, gd = 'M' + pt(-3, Y(o.ghost.v[0])); gt.forEach(function (q, i) { gd += ' L' + pt(Xg(q), Y(o.ghost.v[i])); }); svg.appendChild(sv('g', { 'class': 'p-ghost' }, [sv('path', { d: gd + ' L' + pt(-3, B) + ' Z', 'class': 'gh-f' }), sv('path', { d: gd, 'class': 'gh-l' })])); }

		/* the sheets, from the ground up */
		var under = o.t.map(function () { return 0; }), groups = {}, order = [], front = sv('g', { 'clip-path': 'url(#' + uid + 'a)', 'class': 'p-sheets' }), ridges = [], base = null;
		o.sheets.forEach(function (s, si) {
			var over = under.map(function (u, i) { return u + s.v[i]; }), last = 0; s.v.forEach(function (v, i) { if (v > 0) last = i; }); last = Math.min(n - 1, last + 1);
			var up = pt(-3, Y(over[0])), low = ' L' + pt(-3, Y(under[0])), i; for (i = 0; i <= last; i++) { up += ' L' + pt(X(o.t[i]), Y(over[i])); low = ' L' + pt(X(o.t[i]), Y(under[i])) + low; }
			var g = sv('g', { 'class': 'p-sheet' + (si ? '' : ' base'), 'data-sheet': s.id, style: '--c:' + P.paint(s.tone, s.nth) }), body = 'M' + up + low + ' Z', pat = P.pattern(defs, s.nth);
			g.appendChild(sv('path', { d: body, 'class': 'sh-sky' })); g.appendChild(sv('path', { d: body, 'class': 'sh-f' })); if (pat && si) g.appendChild(sv('path', { d: body, fill: pat }));
			if (!si) {
				var xs = o.t.map(X), hold = sv('g', { 'clip-path': 'url(#' + uid + 'b)' }); defs.appendChild(sv('clipPath', { id: uid + 'b' }, [sv('path', { d: body })]));
				var seen = 1, r = P.range({ x0: 0, x1: X(o.t[last]), cliff: s.v[last - 1] > s.v[0] * 0.3, B: B, lay: big ? 'big' : 'small', seed: seedOf(s.id) + (o.seed || 0), snow: B - (B - Y(over[0])) * 0.56, pines: big ? 13 : 9, top: function (x) { if (x < xs[seen - 1]) seen = 1; while (seen < n - 1 && xs[seen] < x) seen++; var a = xs[seen - 1], b = xs[seen], f = b > a ? Math.max(0, Math.min(1, (x - a) / (b - a))) : 0; return Y(over[seen - 1] + (over[seen] - over[seen - 1]) * f); } });
				ridges = Array.prototype.slice.call(r.childNodes); hold.appendChild(r); g.appendChild(hold); base = g;
				if (o.cut) region(g, body, o.cut, t1, 'sh-ahead'); if (o.loose) region(g, body, o.loose, t1, 'sh-loose', hatch());
			}
			g.appendChild(sv('path', { d: 'M' + up, 'class': 'sh-e' })); if (si) g.appendChild(sv('path', { d: 'M' + low.slice(2), 'class': 'sh-s' }));
			front.appendChild(g); groups[s.id] = { g: g, over: over, under: under, last: last, v: s.v }; order.push(s.id); under = over;
		});
		svg.appendChild(front);
		function hatch() { var id = 'pt' + ++ids; defs.appendChild(sv('pattern', { id: id, width: 11, height: 11, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(38)' }, [sv('path', { d: 'M0 0V11', 'class': 'pt-h' })])); return 'url(#' + id + ')'; }
		function region(g, body, a, b, cls, fill) { var id = uid + 'r' + ++ids; defs.appendChild(sv('clipPath', { id: id }, [sv('rect', { x: X(a), y: 0, width: X(b) - X(a), height: H })])); g.appendChild(sv('path', { d: body, 'class': cls, fill: fill, 'clip-path': 'url(#' + id + ')' })); }
		if (o.inside) o.inside(svg, { X: X, Y: Y, B: B, k: k, uid: uid, defs: defs, at: at, sky: sky0, base: base });

		/* ---- folding: a sheet lies down flat along its own foot, and whatever lay on it comes down with it. a is how far each one stands: 1 up, flat[i] folded ---- */
		var fits = order.map(function (id, j) { var e = Math.max(1, groups[id].last - 1); return { foot: fit(groups[id].under, e, true), on: order.slice(0, j).map(function (q) { return fit(groups[q].v, e); }) }; }), flat = order.map(function (id) { return Math.min(0.6, 3.4 / Math.max(1, groups[id].v[0] * k)); }), stand = order.map(function () { return 1; });
		/* the straight line that runs closest along it, in px: over the short life of a loan it is all but exact */
		function fit(v, e, y) { var m = e + 1, a = 0, b = 0, c = 0, d = 0, i, x, q; for (i = 0; i <= e; i++) { x = X(o.t[i]); q = y ? Y(v[i]) : v[i] * k; a += x; b += q; c += x * q; d += x * x; } var s = m * d - a * a ? (m * c - a * b) / (m * d - a * a) : 0; return [s, (b - s * a) / m]; }
		function pose(j, a) { var f = fits[j], b = (1 - a[j]) * f.foot[0], c = (1 - a[j]) * f.foot[1]; f.on.forEach(function (q, i) { b += (1 - a[i]) * q[0]; c += (1 - a[i]) * q[1]; }); return 'matrix(1,' + b.toFixed(5) + ',0,' + a[j].toFixed(4) + ',0,' + c.toFixed(2) + ')'; }
		function rest() { order.forEach(function (id, j) { var up = !lifted || j < order.indexOf(lifted) ? '' : 'translateY(' + (id === lifted ? -9 : -20) + 'px) '; groups[id].g.style.transform = up + pose(j, stand); }); }
		/* every sheet's way from one stance to another, worked out frame by frame so that nothing ever parts from what it lies on */
		function moveSheets(how, ms) { if (K.reduced()) return; var f = Math.round(ms / 40), keys = order.map(function () { return []; }), i; for (i = 0; i <= f; i++) { var a = how(i / f); order.forEach(function (_, j) { keys[j].push({ transform: pose(j, a) }); }); } order.forEach(function (id, j) { K.play(groups[id].g, keys[j], ms, { easing: 'linear' }); }); }
		/* down: it lifts a little, falls, and settles once */
		function fall(p) { return p < 0.2 ? -0.13 * Math.sin(p / 0.2 * Math.PI / 2) : p < 0.62 ? -0.13 + 1.13 * Math.pow((p - 0.2) / 0.42, 2) : 1 - 0.07 * Math.sin((p - 0.62) / 0.38 * Math.PI); }
		/* up: a page of a pop-up book, over by a little, then still */
		function rise(p) { p = Math.max(0, Math.min(1, p)); return p < 0.62 ? 1.07 * (1 - Math.pow(1 - p / 0.62, 2.6)) : 1 + 0.07 * (1 + Math.cos((p - 0.62) / 0.38 * Math.PI)) / 2; }

		/* the ground they stand on, with the years: it stops at the shore; where the years are drawn closer the paper is folded */
		var gx = sh + 6, g0 = sv('g', { 'class': 'p-ground' }), edge = ' L' + pt(gx, B) + ' q-9 8 -3 15 t-5 14 t-4 ' + (H - B - 29);
		g0.appendChild(sv('path', { d: 'M0 ' + (B + 1.5) + edge + ' L0 ' + H + ' Z', 'class': 'gr-s', transform: 'translate(5 0)' })); g0.appendChild(sv('path', { d: 'M0 ' + B + edge + ' L0 ' + H + ' Z', 'class': 'gr-a' }));
		(o.grounds || (near ? [{ from: near.t, cls: 'gr-b' }] : [])).forEach(function (q) { var id = uid + 'g' + ++ids; defs.appendChild(sv('clipPath', { id: id }, [sv('rect', { x: X(q.from), y: B, width: X(q.to || t1) + 20 - X(q.from), height: H - B })])); g0.appendChild(sv('path', { d: 'M0 ' + B + edge + ' L0 ' + H + ' Z', 'class': q.cls, 'clip-path': 'url(#' + id + ')' })); g0.appendChild(sv('path', { d: 'M' + pt(X(q.from), B) + ' V' + H, 'class': 'gr-f' })); });
		var ticks = '', yrs = [], y; for (y = Math.ceil(t0 / 12); y * 12 < t1; y++) { var tx = X(y * 12); ticks += 'M' + pt(tx, B) + ' v' + (y % 5 ? 5 : 8) + ' '; yrs.push([y, tx]); }
		g0.appendChild(sv('path', { d: ticks, 'class': 'gr-t' })); svg.appendChild(g0);
		/* a year is named where there is room for it; the fives first where they are close */
		var put = [], years = []; function room(x) { return x > 18 && x < sh - 14 && put.every(function (q) { return Math.abs(q - x) > 40; }); }
		yrs.filter(function (q) { return near && q[0] * 12 < near.t; }).concat(yrs.filter(function (q) { return q[0] % 5 === 0; }), yrs.length < 9 ? yrs : []).forEach(function (q) { if (room(q[1])) { var yn = el('span', 'p-year', String(q[0]), { css: 'left:' + r1(q[1]) + 'px;top:' + (B + 12) + 'px', 'aria-hidden': 'true' }); put.push(q[1]); years.push({ n: yn, x: q[1] }); stage.appendChild(yn); } });

		/* the walker, who can be dragged, and the month they stand in */
		var S = o.walker || (big ? 1 : 0.68), beam = el('i', 'p-beam'), pill = el('span', 'p-now', '', { 'aria-hidden': 'true' }), who = walker(S), man = el('div', 'p-man', who.svg, { role: 'slider', tabindex: '0', 'aria-label': o.label || 'Walk through the months', 'aria-valuemin': 0, 'aria-valuemax': n - 1, css: 'left:' + -42 * S + 'px;top:' + -74 * S + 'px;width:' + 84 * S + 'px;height:' + 84 * S + 'px' });
		var flagBox = el('div', 'p-flags'), tag = el('div', 'p-tag', null, { hidden: '' }); stage.appendChild(beam); stage.appendChild(flagBox); stage.appendChild(pill); stage.appendChild(man); stage.appendChild(tag); P.empty(o.host).appendChild(stage);
		var pos = o.at || 0, step = 0, going = null, inMonth = -1, coming = false, lifted = null;
		function spot(i) { var a = Math.floor(i), f = i - a, more = a + 1 < n; return { t: more ? o.t[a] + (o.t[a + 1] - o.t[a]) * f : o.t[n - 1], v: more ? sum[a] + (sum[a + 1] - sum[a]) * f : sum[n - 1] }; }
		function place(i, walks) {
			pos = i; var q = spot(i), x = X(q.t), yy = Y(q.v), next = spot(Math.min(n - 1, i + 0.5)), lean = Math.atan2(Y(next.v) - yy, Math.max(1, X(next.t) - x)) * 57.3; who.go(x, walks, Math.max(-8, Math.min(32, lean)));
			man.style.transform = 'translate(' + r1(x) + 'px,' + r1(yy) + 'px)'; beam.style.transform = 'translate(' + r1(x) + 'px,' + r1(yy) + 'px) scaleY(' + r1(B - yy) + ')'; month(Math.floor(i + 1e-6));
			var half = pillHalf; pill.style.transform = 'translate(' + r1(Math.max(4, Math.min(W - half * 2 - 4, x - half))) + 'px,' + (B + 8) + 'px)';
			var mid = Math.max(4 + half, Math.min(W - half - 4, x)); years.forEach(function (q) { var off = Math.abs(q.x - mid) < half + 19; if (off !== q.off) { q.off = off; q.n.style.visibility = off ? 'hidden' : ''; } }); var day = (x - x0) / (sh - x0); veil.style.opacity = r1(day * 72) / 100; sun.style.transform = 'translateY(' + r1(-day * sr * 0.72) + 'px)'; return q.v;
		}
		/* the month the walker is in, not the one they are going to: at a debt's end its sheet folds and its flag opens, once */
		var pillHalf = 26; function month(c) {
			if (c === inMonth) return; inMonth = c; var text = o.pill(c); if (pill.textContent !== text) { pill.textContent = text; pillHalf = pill.offsetWidth / 2 || 26; }
			var was = stand.slice(), turned = false; order.forEach(function (id, j) { var done = c >= groups[id].last && c > 0, a = done ? flat[j] : 1; if (a !== stand[j]) { stand[j] = a; turned = true; groups[id].g.classList.toggle('done', done); } });
			if (turned) { var to = stand.slice(), down = to.some(function (a, j) { return a < was[j]; }); stage.classList.toggle('free', order.length > 0 && stand[0] < 1); rest(); if (planted) moveSheets(function (p) { var e = down ? fall(p) : rise(p); return to.map(function (a, j) { return was[j] + (a - was[j]) * e; }); }, down ? 560 : 420); }
			flags.forEach(function (q) { var past = o.t[c] >= q.t - 1e-6; if (past === q.past) return; q.past = past; q.node.classList.toggle('past', past); if (past && planted) unfurl(q); }); poles();
		}
		/* the cloth runs out from the pole, overshoots and hangs; the stamp lands last */
		function unfurl(q) {
			K.$$(q.small ? 'i' : '.fl-c', q.node).forEach(function (c, i) { K.play(c, q.small ? [{ transform: 'scaleX(0.3)' }, { transform: 'scaleX(1.35) skewY(-14deg)', offset: 0.45 }, { transform: 'scaleX(0.92) skewY(6deg)', offset: 0.72 }, { transform: 'none' }] : [{ clipPath: 'inset(0 100% 0 0)', transform: 'skewY(-9deg)' }, { clipPath: 'inset(0 0 0 0)', transform: 'skewY(5deg)', offset: 0.5 }, { clipPath: 'inset(0)', transform: 'skewY(-2deg)', offset: 0.75 }, { clipPath: 'inset(0)', transform: 'none' }], 560, { delay: i * 45 }); });
			if (q.stamp) K.play(q.stamp, [{ transform: 'scale(0)' }, { transform: 'scale(1.35)', offset: 0.6 }, { transform: 'none' }], 300, { delay: 240, easing: 'ease-out' });
		}
		/* a pole reaches whatever it stands on: the sheets still standing there, or the bare ground once the last is down */
		function poles() { flags.forEach(function (q) { var up = q.up || 0, h = 0; if (q.v != null) h = q.v * k * (order.length ? stand[0] : 1); else order.forEach(function (id, j) { h += at(groups[id].v, q.t) * k * stand[j]; }); var tall = B - h - q.box[1] + up; q.pole.style.transform = up || Math.abs(tall - q.tall) > 0.6 ? 'translateY(' + r1(-up) + 'px) scaleY(' + r3(tall / q.tall) + ')' : ''; }); }
		function r3(a) { return Math.round(a * 1000) / 1000; }
		function face(i) {
			man.setAttribute('aria-valuenow', i); man.setAttribute('aria-valuetext', P.plain(o.say ? o.say(i) : ''));
			/* a flag the walker would stand in front of goes up its pole until it is clear of the hat */
			var wx = X(o.t[i]), wy = Y(sum[i]), hat = 70 * S, risen = null; flags.forEach(function (q) { var b = q.box, up = !q.small && b[0] < wx + 30 * S && b[2] > wx - 24 * S && b[3] > wy - hat && b[1] < wy ? Math.max(0, Math.min(b[1] - 11, b[3] - wy + hat)) : 0; q.up = up; q.node.style.transform = up ? 'translateY(' + r1(-up) + 'px)' : ''; q.node.classList.toggle('up', !!up); if (up) risen = [b[0], b[1] - up, b[2], b[3] - up, q]; });
			/* the raised flag has the sky to itself: one it would cover is furled until the walker has gone on */
			flags.forEach(function (q) { var b = q.box, off = !!risen && risen[4] !== q && b[0] < risen[2] && b[2] > risen[0] && b[1] < risen[3] && b[3] > risen[1]; q.node.classList.toggle('furl', off); q.pole.classList.toggle('furl', off); }); poles();
		}
		/* a press while the picture is still arriving ends the arrival there and then */
		function settle() { if (coming) { coming = false; K.stop(); } }
		/* walks to a point; a new press starts from where they are. move() is told every step, and `done` with the exact point */
		function walk(i, ms) {
			i = Math.max(0, Math.min(n - 1, i)); settle(); if (going) going.off = true; going = null; var from = pos; if (i === step && Math.abs(from - i) < 0.01) return; step = i; face(i);
			if (K.reduced() || !ms) { place(i); who.stand(); o.move && o.move(i, true, sum[i]); return; }
			var me = (going = { off: false }), start = performance.now(), xa = xOf(from), xb = X(o.t[i]); man.classList.add('go');
			(function tick(now) {
				if (me.off) return; var p = Math.min(1, Math.max(0, (now - start) / ms)), e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2, v = place(p === 1 ? i : iAt(xa + (xb - xa) * e, true), true);
				if (p < 1) { o.move && o.move(inMonth, false, v); requestAnimationFrame(tick); } else { going = null; man.classList.remove('go'); who.stand(); o.move && o.move(i, true, sum[i]); }
			})(performance.now());
		}
		/* under a finger: the walker is where the finger is, on the same frame; let go, they step onto the nearest month */
		var dragTo = null, asked = false; function drag(x) { dragTo = x; if (asked) return; asked = true; requestAnimationFrame(function () { asked = false; if (dragTo == null) return; if (going) going.off = true; going = null; var v = place(iAt(dragTo, true), true); man.classList.add('go'); if (step !== inMonth) { step = inMonth; face(step); } o.move && o.move(inMonth, false, v); }); }
		function drop() { dragTo = null; var i = iAt(xOf(pos)); if (Math.abs(pos - i) < 0.01) { step = i; place(i); man.classList.remove('go'); who.stand(); o.move && o.move(i, true, sum[i]); } else { step = -1; walk(i, 160); } }
		function xOf(i) { var a = Math.floor(i); return a + 1 < n ? X(o.t[a] + (o.t[a + 1] - o.t[a]) * (i - a)) : X(o.t[n - 1]); }
		function iAt(x, fine) { for (var i = 1; i < n; i++) { var b = X(o.t[i]); if (x <= b) { var a = X(o.t[i - 1]), f = b > a ? (x - a) / (b - a) : 1; return fine ? i - 1 + Math.max(0, f) : f < 0.5 ? i - 1 : i; } } return n - 1; }
		man.addEventListener('keydown', function (e) { var d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1, PageDown: 12, PageUp: -12 }[e.key]; if (d) { e.preventDefault(); walk(step + d, 0); } else if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); walk(e.key === 'Home' ? 0 : n - 1, 600); } });
		var down = null; stage.addEventListener('pointerdown', function (e) { if (e.button || e.target.closest('button,a,.p-tag,[data-keep]')) return; settle(); down = { x: e.clientX, y: e.clientY, move: false, hit: e.target.closest('[data-sheet]') }; });
		stage.addEventListener('pointermove', function (e) { if (!down) return; if (!down.move && Math.abs(e.clientX - down.x) > 5) { down.move = true; stage.setPointerCapture(e.pointerId); stage.classList.add('drag'); lift(null); } if (down.move) drag(e.clientX - stage.getBoundingClientRect().left); });
		stage.addEventListener('pointerup', function (e) { if (!down) return; var d = down; down = null; stage.classList.remove('drag'); if (d.move) { drop(); return; } var x = e.clientX - stage.getBoundingClientRect().left; if (d.hit && o.pick) lift(lifted === d.hit.dataset.sheet ? null : d.hit.dataset.sheet, x); else if (lifted) lift(null); else walk(iAt(x), 520); });
		stage.addEventListener('pointercancel', function () { if (down && down.move) drop(); down = null; stage.classList.remove('drag'); });
		document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && lifted && stage.isConnected && !document.querySelector('dialog[open]')) { lift(null); man.focus({ preventScroll: true }); } });

		/* a sheet lifts out of the range, with those that lie on it; its tag stands over it */
		function lift(id, x) {
			lifted = id && groups[id] ? id : null; stage.classList.toggle('lifting', !!lifted); if (lifted && stand[order.indexOf(lifted)] < 1) walk(0, 0);
			order.forEach(function (q) { groups[q].g.classList.toggle('on', q === lifted); }); rest();
			tag.hidden = !lifted; if (o.pick) o.pick(lifted); if (!lifted) return;
			P.empty(tag); [].concat(o.tag(lifted)).forEach(function (q) { tag.appendChild(q); }); var g = groups[lifted], end = X(o.t[g.last]); x = Math.max(X(t0), Math.min(end, x == null ? (X(t0) + end) / 2 : x)); var i = iAt(x), w = tag.offsetWidth, h = tag.offsetHeight;
			var ly = o.tagLow ? Math.min(B - h - 10, Math.max(Y(g.under[i]), Y(sum[0])) + 14) : Y(sum[i]) - 30 - h, lx = Math.max(8, Math.min(W - w - 8, x - w / 2)); tag.style.transform = 'translate(' + r1(lx) + 'px,' + r1(Math.max(o.roof || 8, ly)) + 'px)'; K.play(tag, [{ transform: tag.style.transform + ' translateY(14px)' }, { transform: tag.style.transform }], 200);
		}
		/* the flags: planted where a sheet comes down to the one below it, each on a pole long enough to clear the last. Rolled until its debt has ended: the name can be read, the cloth is in */
		var flags = [], planted = false, boxes = (o.keep || []).map(function (q) { var a = q.getBoundingClientRect(), b = stage.getBoundingClientRect(); return [a.left - b.left - 26, a.top - b.top - 8, a.right - b.left + 8, a.bottom - b.top + 11]; });
		(function () { var i = o.at || 0, x = X(o.t[i]), yy = Y(sum[i]); boxes.push([x - 22 * S, yy - 68 * S, x + 28 * S, yy]); })();
		/* the last is planted first, so that an earlier one, whose name runs on to the right, stands above the poles it would cross */
		(o.flags || []).slice().reverse().forEach(function (q) {
			var x = X(q.t), foot = Y(q.v != null ? q.v : at(sum, q.t)), f = el(q.small ? 'span' : 'button', 'p-flag', q.small ? q.names.map(function (m) { return el('i', '', null, { css: '--c:' + P.paint(m.tone, m.nth) }); }) : [el('span', 'fl-m', q.month)].concat(q.names.map(function (m) { return el('span', 'fl-n', [el('span', '', m.text), el('span', 'fl-c', m.text, { 'aria-hidden': 'true' })], { css: '--c:' + (m.tone ? P.paint(m.tone, m.nth) : 'var(--k0)') }); })), q.small ? { 'aria-hidden': 'true' } : { type: 'button', 'aria-label': P.plain(q.say), go: function () { q.go(); } });
			if (q.small) f.classList.add('small'); var ok = q.small ? null : f.appendChild(el('i', 'fl-ok', P.icon('check'), { 'aria-hidden': 'true' })); flagBox.appendChild(f); var w = f.offsetWidth, h = f.offsetHeight, back = x + w > W - 6, l = back ? x - w : x, pole = q.pole || 14, ytop, tries = 0;
			do { ytop = foot - pole - h; var hit = boxes.some(function (b) { return l < b[2] && l + w > b[0] && ytop < b[3] && ytop + h > b[1]; }); if (hit) pole += 6; } while (hit && ++tries < 40);
			if (q.small && ytop < (boxes.length && o.keep ? boxes[0][3] : 0)) { pole = 14; ytop = foot - pole - h; hit = false; }
			/* no room to the right: the flag flies the other way; still none: it is left out, and the arrows still reach it */
			if ((hit || ytop < 4) && !q.small && !back) { back = true; l = x - w; pole = q.pole || 14; tries = 0; do { ytop = foot - pole - h; hit = l < 4 || boxes.some(function (b) { return l < b[2] && l + w > b[0] && ytop < b[3] && ytop + h > b[1]; }) || Math.min(Y(at(sum, o.t[iAt(l)])), Y(at(sum, o.t[iAt(l + w / 2)]))) < ytop + h; if (hit) pole += 6; } while (hit && ++tries < 40); }
			/* nor may its pole be driven through a name already up */
			if (!q.small && flags.some(function (a) { return x > a.box[0] - 3 && x < a.box[2] + 3 && ytop < a.box[3] && foot > a.box[1]; })) hit = true;
			if ((hit || ytop < 4) && !q.small) { f.remove(); return; } boxes.push([l - 4, ytop - 4, l + w + 4, foot]);
			f.style.cssText = 'left:' + r1(l) + 'px;top:' + r1(ytop) + 'px'; if (back) f.classList.add('back'); var p = el('i', 'p-pole', null, { css: 'left:' + r1(x - 1) + 'px;top:' + r1(ytop) + 'px;height:' + r1(pole + h) + 'px' }); flagBox.insertBefore(p, f); flags.unshift({ v: q.v, stamp: ok, node: f, pole: p, t: q.t, small: q.small, box: [l, ytop, l + w, ytop + h], tall: pole + h });
		});
		/* signs of height on the slope: each stands where that much is left, with a short line into the paper */
		(P.hidden ? [] : o.marks || []).forEach(function (m) {
			for (var i = 0; i < n - 1 && sum[i + 1] >= m.v; i++); if (i >= n - 1) return; var x = xOf(i + (sum[i] - m.v) / (sum[i] - sum[i + 1] || 1)), yy = Y(m.v);
			var line = sv('path', { d: 'M' + r1(x - 3) + ' ' + r1(yy) + ' H' + r1(x - (big ? 58 : 34)), 'class': 'p-cont' }); front.appendChild(line); var s = el('span', 'p-sign', m.say, { css: 'left:' + r1(x + 5) + 'px;top:' + r1(yy - 22) + 'px', 'aria-hidden': 'true' }); stage.appendChild(s); var w = s.offsetWidth; if (boxes.some(function (b) { return x + 5 < b[2] && x + 5 + w > b[0] && yy - 22 < b[3] && yy > b[1]; }) || x + 5 + w > W) { s.remove(); line.remove(); }
		});
		step = pos; place(pos); face(pos); who.stand(); planted = true;
		return {
			stage: stage, X: X, Y: Y, B: B, W: W, sum: sum, walk: walk, lift: lift, at: function () { return step; }, lifted: function () { return lifted; },
			quiet: function (keep) { order.forEach(function (id) { groups[id].g.classList.toggle('mute', !!keep && keep.indexOf(id) < 0); }); },
			/* the arrival: a pop-up book opens. The mountains stand up off the page, the debts unfold on their backs one after another with the walker riding up on top,
			   the sun comes over the water, and the flags go up */
			play: function () {
				if (going) { going.off = true; going = null; } man.classList.remove('go'); step = pos = o.at || 0; planted = false; lift(null); place(step); face(step); who.stand(); planted = true; if (K.reduced()) return; coming = true; setTimeout(function () { coming = false; }, 900);
				var ms = 800, own = order.map(function (_, j) { return j ? 170 + Math.min((order.length - 1 > 8 ? 360 / (order.length - 1) : 45) * j, 360) : 0; }), long = order.map(function (_, j) { return j ? 340 : 520; });
				function a(p) { return order.map(function (_, j) { return Math.max(flat[j] * 0.5, rise((p * ms - own[j]) / long[j])); }); }
				moveSheets(a, ms); ridges.forEach(function (g, i) { K.play(g, [{ transform: 'translateY(' + (34 + i * 16) + 'px)' }, { transform: 'none' }], 420, { delay: 160 + i * 80, easing: K.ease.spring }); });
				var f = 20, i, ride = [], ray = [], q = spot(pos), x = X(q.t); for (i = 0; i <= f; i++) { var e = a(i / f), h = 0; order.forEach(function (id, j) { h += at(groups[id].v, q.t) * k * e[j]; }); ride.push({ transform: 'translate(' + r1(x) + 'px,' + r1(B - h) + 'px)' }); ray.push({ transform: 'translate(' + r1(x) + 'px,' + r1(B - h) + 'px) scaleY(' + r1(h) + ')' }); } K.play(man, ride, ms, { easing: 'linear' }); K.play(beam, ray, ms, { easing: 'linear' });
				K.$$('.p-sign', stage).forEach(function (n, i) { K.play(n, [{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0)' }], 180, { delay: 620 + i * 45 }); }); K.$$('.p-cont', front).forEach(function (n) { K.play(n, [{ clipPath: 'inset(-2px 0 -2px 100%)' }, { clipPath: 'inset(-2px)' }], 200, { delay: 600 }); });
				K.play(sun, [{ transform: 'translateY(' + (sr + 14) + 'px)' }, { transform: sun.style.transform || 'none' }], 860, { easing: K.ease.smooth });
				flags.forEach(function (q, i) { var d = 430 + Math.min(i, 8) * 40, to = q.pole.style.transform || 'none'; K.play(q.pole, [{ transform: 'translateY(' + q.tall + 'px) scaleY(0)' }, { transform: to }], 240, { delay: d }); K.play(q.node, [{ clipPath: q.node.classList.contains('back') ? 'inset(-10px 0 0 100%)' : 'inset(-10px 100% 0 0)', transform: 'skewY(-10deg)' }, { clipPath: 'inset(-10px)', transform: 'skewY(4deg)', offset: 0.6 }, { clipPath: 'inset(-10px)', transform: q.node.style.transform || 'none' }], 300, { delay: d + 90 }); });
			}
		};
	};
	/* the walker: a paper figure in a long coat and a coral scarf, a lantern held out ahead that lights a patch of the path; their feet are at 0,0.
	   The legs go by the distance covered, so they stop when the walker does */
	function walker(S) {
		var p = function (d, c) { return sv('path', { d: d, 'class': c }); }, leg = 'M-3.6 -25 L-2.6 -9 L-4 -2.8 L-4.2 0 H4.4 C4.4 -1.9 3 -2.7 1.6 -3 L2 -9 L4.4 -25 Z', coat = 'M-5.4 -50 C-9 -41 -13.6 -27 -15.6 -15.4 L-4.6 -12.6 L10.8 -15 C9.8 -27 8 -41 5.6 -50 Z', hat = 'M-9 -58.6 L12.2 -60.4 L11.4 -62.2 L7.2 -62.2 L5.4 -70.4 L-3.8 -69.4 L-4.8 -61.4 L-9.2 -60.4 Z';
		var a = sv('g', { 'class': 'wk-leg' }, [p(leg, 'wk-l')]), b = sv('g', { 'class': 'wk-leg' }, [p(leg, 'wk-l far')]), tail = sv('g', { 'class': 'wk-tail' }, [p('M-4 -50.6 C-10 -51.6 -14 -47 -22 -49.4 L-20 -43.6 C-13.4 -42 -9.4 -45.6 -3.6 -45.8 Z', 'wk-sc')]);
		var lamp = sv('g', { 'class': 'wk-lamp' }, [p('M18 -37.6 V-33.4', 'wk-wire'), p('M13 -31 L15 -34 H21 L23 -31 Z', 'wk-cap'), sv('rect', { x: 13.8, y: -31, width: 8.4, height: 11, 'class': 'wk-pane' }), p('M18 -29 C20.6 -25.6 20.4 -22 18 -21.4 C15.6 -22 15.4 -25.6 18 -29 Z', 'wk-fire'), p('M12.8 -20 H23.2 V-18 H12.8 Z', 'wk-cap')]);
		var body = sv('g', { 'class': 'wk-body' }, [tail, sv('g', { 'class': 'wk-halo' }, [p(coat, ''), p(hat, ''), sv('circle', { cx: 1.4, cy: -56, r: 5.4 })]), p(coat, 'wk-coat'), p('M-5.4 -50 C-9 -41 -13.6 -27 -15.6 -15.4 L-4.6 -12.6 C-4 -26 -2.6 -40 -0.6 -50 Z', 'wk-fold'), p('M5.6 -50 L1.6 -49 L3 -35 L7.4 -42.6 Z', 'wk-lapel'), sv('circle', { cx: 1.4, cy: -56, r: 5.4, 'class': 'wk-skin' }), p(hat, 'wk-hat'), p('M-4.8 -61.8 L7.2 -62.9 L6.6 -65.4 L-4.5 -64.4 Z', 'wk-sc'), p('M-6 -53 L7 -52.4 L7.4 -47.4 L-6.4 -46.8 Z', 'wk-sc'), lamp, p('M0.6 -46.6 L5.6 -47 L18.4 -40 L16.8 -35.8 L2 -39 Z', 'wk-arm'), sv('circle', { cx: 18, cy: -37.8, r: 2.1, 'class': 'wk-skin' })]);
		var pool = sv('g', { 'class': 'wk-pool' }, [sv('ellipse', { cx: 21, cy: 0, rx: 25, ry: 5.4, 'class': 'p2' }), sv('ellipse', { cx: 20, cy: 0, rx: 14, ry: 3, 'class': 'p1' })]), turn = sv('g', { 'class': 'wk-turn' }, [pool, p('M16 -19 L4 0 H42 L20.6 -19 Z', 'wk-ray'), sv('g', { 'class': 'wk-halo legs' }, [p(leg, '')]), b, a, body]);
		var last = null, phase = 0, dir = 1; return {
			svg: sv('svg', { width: 84 * S, height: 84 * S, viewBox: '-42 -74 84 84', 'class': 'p-walker', 'aria-hidden': 'true' }, [turn]),
			go: function (x, walks, lean) { var d = last == null ? 0 : x - last; last = x; pool.style.transform = 'rotate(' + d1(lean) * dir + 'deg)'; if (!walks || Math.abs(d) < 0.05) return; if (Math.abs(d) > 0.25 && (d < 0 ? -1 : 1) !== dir) { dir = -dir; turn.style.transform = dir < 0 ? 'scaleX(-1)' : 'none'; } phase += Math.abs(d) / Math.max(15 * S, Math.abs(d) * 5) * Math.PI; var s = Math.sin(phase); a.style.transform = 'rotate(' + d1(s * 27) + 'deg)'; b.style.transform = 'rotate(' + d1(-s * 27) + 'deg)'; body.style.transform = 'translateY(' + d1(Math.abs(s) * 1.8 - 0.4) + 'px) rotate(2.5deg)'; tail.style.transform = 'rotate(' + d1(s * 9 - 4) + 'deg)'; lamp.style.transform = 'rotate(' + d1(-s * 12) + 'deg)'; },
			stand: function () { a.style.transform = 'rotate(-7deg)'; b.style.transform = 'rotate(9deg)'; body.style.transform = tail.style.transform = lamp.style.transform = 'none'; if (dir < 0) { dir = 1; turn.style.transform = 'none'; } }
		};
	}

	/* ---- a scene in small. sheets: one or several, stacked; more: w, h, was (what was borrowed, where it is on record), foot (it runs along a card's foot, with no sky of its own) ---- */
	P.hill = function (sheets, t, more) {
		var w = more.w, h = more.h, foot = more.foot, B = h, uid = 'h' + ++ids, svg = sv('svg', { 'class': 'p-hill' + (foot ? ' foot' : ''), viewBox: '0 0 ' + w + ' ' + h, preserveAspectRatio: 'none', 'aria-hidden': 'true' }), defs = sv('defs'); svg.appendChild(defs);
		if (P.hidden) sheets = P.even(sheets, 1); var last = 1; sheets.forEach(function (s) { s.v.forEach(function (v, i) { if (v > 0) last = Math.max(last, i + 1); }); }); last = Math.min(last, t.length - 1);
		var base = sheets[0], sum = t.map(function (_, i) { return sheets.reduce(function (a, s) { return a + s.v[i]; }, 0); }), was = more.was && !P.hidden ? more.was : 0, top = Math.max(sum[0], was) || 1, l = was ? w * 0.2 : 0, r = w - Math.max(20, Math.min(64, h * 0.62)), rs = Math.min(h * 0.4, 44), X = function (i) { return l + (r - l) * (t[i] - t[0]) / (t[last] - t[0]); }, Y = function (v) { return B - v / top * (h - (foot ? 4 : 16)); };
		if (!foot) { svg.appendChild(sv('rect', { width: w, height: h, 'class': 'hl-sky', style: '--c:' + P.paint(base.tone, 0) })); [3.6, 2.2].forEach(function (q) { svg.appendChild(sv('circle', { cx: r, cy: B, r: rs * q, 'class': 'hl-r' })); }); } else svg.appendChild(sv('circle', { cx: r, cy: B, r: rs * 1.7, 'class': 'hl-r' }));
		svg.appendChild(sv('circle', { cx: r, cy: B, r: rs, 'class': 'sun-a' }));
		if (was) svg.appendChild(sv('path', { d: 'M0 ' + B + ' V' + d1(Y(was)) + ' L' + d1(l) + ' ' + d1(Y(sum[0])) + ' V' + B + ' Z', 'class': 'hl-was', style: '--c:' + P.paint(base.tone, base.nth) }));
		var under = t.map(function () { return 0; }); sheets.forEach(function (s, k) {
			var up = '', low = '', i; for (i = 0; i <= last; i++) { up += (i ? ' L' : 'M') + d1(X(i)) + ' ' + d1(Y(under[i] + s.v[i])); low = ' L' + d1(X(i)) + ' ' + d1(Y(under[i])) + low; }
			var g = sv('g', { style: '--c:' + P.paint(s.tone, s.nth) }), pat = P.pattern(defs, s.nth); g.appendChild(sv('path', { d: up + low + ' Z', 'class': 'sh-f' })); if (pat && (k || foot)) g.appendChild(sv('path', { d: up + low + ' Z', fill: pat, 'class': 'hl-pt' }));
			if (!k) {
				var id = uid + 'c', xs = t.slice(0, last + 1).map(function (_, i) { return X(i); }); defs.appendChild(sv('clipPath', { id: id }, [sv('path', { d: up + low + ' Z' })]));
				g.appendChild(sv('g', { 'clip-path': 'url(#' + id + ')' }, [P.range({ x0: l, x1: r, cliff: s.v[last - 1] > s.v[0] * 0.3, B: B, lay: foot && h < 60 ? 'foot' : 'small', seed: seedOf(s.id), snow: h > 60 ? B - (B - Y(s.v[0])) * 0.6 : 0, pines: h > 60 ? 9 : 0, top: function (x) { for (var i = 1; i < last && xs[i] < x; i++); var f = Math.max(0, Math.min(1, (x - xs[i - 1]) / (xs[i] - xs[i - 1] || 1))); return Y(s.v[i - 1] + (s.v[i] - s.v[i - 1]) * f); } })]));
			}
			g.appendChild(sv('path', { d: up, 'class': 'sh-e' })); svg.appendChild(g); under = under.map(function (u, j) { return u + s.v[j]; });
		}); return svg;
	};

	/* ---- the credit card, drawn as a card: paper hills in the hero's navy; it carries only what is on record ---- */
	P.creditCard = function (o) {
		var s = sv('svg', { viewBox: '0 0 300 189', preserveAspectRatio: 'xMidYMid slice', 'aria-hidden': 'true' }), i;
		s.appendChild(sv('rect', { width: 300, height: 189, 'class': 'cc-0' })); for (i = 4; i > 0; i--) s.appendChild(sv('circle', { cx: 236, cy: 150, r: 26 + i * 30, 'class': 'cc-r', style: '--p:' + (34 - i * 6) + '%' }));
		s.appendChild(sv('circle', { cx: 236, cy: 150, r: 25, 'class': 'cc-sun' })); s.appendChild(sv('path', { d: 'M0 150 L46 108 L78 134 L120 88 L176 146 L206 128 L300 170 V189 H0 Z', 'class': 'cc-1' })); s.appendChild(sv('path', { d: 'M120 88 L128 108 L120 118 L132 146 H176 Z M46 108 L52 124 L48 150 H78 V134 Z', 'class': 'cc-1l' })); s.appendChild(sv('path', { d: 'M0 172 L60 150 L130 171 L200 158 L300 176 V189 H0 Z', 'class': 'cc-2' }));
		var chip = sv('svg', { 'class': 'cc-chip', viewBox: '0 0 34 26', 'aria-hidden': 'true' }, [sv('rect', { x: 0.75, y: 0.75, width: 32.5, height: 24.5, rx: 5, 'class': 'cc-c' }), sv('path', { d: 'M0 9 H11 M0 17 H11 M34 9 H23 M34 17 H23 M11 1 V25 M23 1 V25 M11 13 H23', 'class': 'cc-l' })]);
		var wave = sv('svg', { 'class': 'cc-wave', viewBox: '0 0 20 24', 'aria-hidden': 'true' }, [sv('path', { d: 'M3 8 a7 7 0 0 1 0 8 M8 5 a12 12 0 0 1 0 14 M13 2 a17 17 0 0 1 0 20' })]);
		return el('div', 'p-cc' + (o.small ? ' small' : ''), [s, o.small ? null : el('b', 'cc-n', o.name), chip, o.small ? null : wave, o.small ? null : el('span', 'cc-w', o.who)], { 'data-drawn': '1' });
	};

	/* ---- made parts ---- */
	/* a note in its own parts: a part that opens a line loses its dot (the box clips it) */
	P.parts = function (text, cls) { return el('span', 'p-parts ' + (cls || ''), el('span', '', text.split(' · ').map(function (q) { return el('span', '', q); }))); };
	P.leaf = function (text, tone) { var p = text.split(' '); return el('span', 'p-leaf', [el('i', '', p[2] || p[0]), el('b', '', p[2] ? p[1] : p[1] || ''), el('span', '', p[2] ? p[0] : '')], { css: tone ? '--c:' + tone : null }); };
	/* what a debt gives back each month when it ends: only the amounts its own record states */
	P.monthly = function (d) { var m = /([£₹][\d,]+) a month/.exec(d.note); return m ? m[1] : ''; };
	P.frees = function (list) { var a = list.map(P.monthly); return a.every(Boolean) && a.length ? 'frees ' + a.join(' and ') + ' a month' : ''; };
	P.chip = function (text, tone, ic) { return el('span', 'mp-chip mp-' + (tone || 'neutral'), [ic ? P.icon(ic, 's') : null, el('span', '', text)]); };
	P.more = function (text, go) { return el('button', 'p-more', [el('span', '', text), P.icon('right')], { type: 'button', 'aria-haspopup': 'dialog', go: go }); };
	/* a card's head: its name, and one quiet line or a control on the right */
	P.head = function (title, aside, id) { return el('header', 'p-hd', [el('h2', 'mp-hl', title, { id: id }), typeof aside === 'string' ? el('span', 'mp-foot mp-ink2', aside) : aside]); };
	/* stats: label, figure, note; the pencil only where the record may be corrected */
	P.stat = function (r) { return el('div', 'p-st' + (r.edit ? ' ed' : ''), [el('span', 'mp-foot mp-ink2', r.label), el('b', '', r.say, { raw: r.id === 'rate' ? 1 : null }), r.note ? el('span', 'mp-foot mp-ink2', r.note, { raw: /%/.test(r.note) && !/[£₹]/.test(r.note) ? 1 : null }) : null, r.edit ? P.pencil(r.label, r.say) : null], { 'data-stat': r.id }); };
	P.pencil = function (label, now) { return el('button', 'p-pen', P.icon('pencil'), { type: 'button', 'aria-label': 'Correct ' + label.toLowerCase(), 'aria-haspopup': 'dialog', go: function (e) { P.edit(label, now, e.currentTarget); } }); };
	P.edit = function (label, now, from) {
		var i = el('input', 'p-in', null, { type: 'text', id: 'p-in', value: now || '', autocomplete: 'off' });
		P.pop(label, now ? 'On record: ' + now : 'Not on record yet', el('form', 'p-form', [el('label', 'mp-foot mp-ink2', label, { 'for': 'p-in' }), i, el('div', 'p-acts', [el('button', 'mp-btn mp-btn-tinted', 'Cancel', { type: 'button', go: function () { P.close(); } }), el('button', 'mp-btn p-save', 'Save', { type: 'button', go: function () { P.close(); } })])]), from); i.focus();
	};
	P.event = function (r, ic, go) { return el('li', 'p-ev', [el('span', 'mp-icontile tl', P.icon(ic, 's')), el('div', 'p-ev-t', [el('span', 'mp-sub', r.title), el('span', 'mp-foot mp-ink2', r.note)]), el('div', 'p-ev-v', [r.next ? el('span', 'tinychip info', 'Next') : null, el('b', 'mp-sub', r.say)])], { 'data-ev': r.id }); };
	/* the details: what is on record has a line; what is not is one line that says how many, and opens */
	P.details = function (D) {
		var none = D.details_not_on_record, out = D.details_on_record.map(function (r) { return el('div', 'p-dl', [el('span', 'mp-foot mp-ink2', r.label.replace('Matures or ends', 'Last payment')), el('b', 'mp-sub', r.say), r.edit ? P.pencil(r.label, r.say) : null]); });
		if (none.length) out.push(el('button', 'p-dl go', [el('span', 'mp-foot mp-ink2', D.details_on_record.length ? 'Other details' : 'Key details'), el('b', 'mp-sub', none.length + ' not on record'), P.icon('right')], { type: 'button', 'aria-haspopup': 'dialog', go: function (e) { P.pop('Key details', none.length + ' not on record. ' + D.details_note, el('ul', 'p-list', none.map(function (r) { return el('li', 'p-dl', [el('b', 'mp-sub', r.label), el('span', 'mp-foot mp-ink2', r.edit ? 'not on record' : 'comes from a document'), r.edit ? P.pencil(r.label, '') : null]); })), e.currentTarget); } }));
		var i = D.files.empty.indexOf('. '); out.push(el('button', 'p-dl go', [el('span', 'mp-foot mp-ink2', 'Files'), el('b', 'mp-sub', D.files.empty.slice(0, i)), P.icon('clip')], { type: 'button', 'aria-haspopup': 'dialog', go: function (e) { P.pop('Files', D.files.empty.slice(0, i), el('p', 'p-say', D.files.empty.slice(i + 2)), e.currentTarget); } }));
		return el('div', 'p-dls', out);
	};
	/* the pop-up: a sheet from the bottom on a phone, a window on a laptop; its body scrolls, Esc and the ground behind close it, focus goes back */
	var dlg = null, back = null, grown = null, leaving = false; P.pop = function (title, sub, body, from, field) {
		if (!dlg) { dlg = el('dialog', 'p-dlg mp adp', null, { 'aria-labelledby': 'p-dt' }); document.body.appendChild(dlg); dlg.addEventListener('click', function (e) { if (e.target === dlg) P.close(); }); dlg.addEventListener('cancel', function (e) { e.preventDefault(); P.close(); }); dlg.addEventListener('close', function () { leaving = false; if (grown) grown.classList.remove('p-gone'); grown = null; dlg.getAnimations().forEach(function (a) { a.cancel(); }); if (back && back.isConnected) back.focus(); back = null; }); }
		if (!dlg.open) back = from || document.activeElement; P.empty(dlg); dlg.className = 'p-dlg mp adp' + (field ? ' fld' : ''); dlg.style.setProperty('--c', field || 'var(--mp-hero)');
		dlg.appendChild(el('div', 'p-dh', [el('div', '', [el('h2', 'mp-hl', title, { id: 'p-dt' }), sub ? el('p', 'mp-foot mp-ink2', sub) : null]), el('button', 'p-x', P.icon('x'), { type: 'button', 'aria-label': 'Close', go: function () { P.close(); } })]));
		dlg.appendChild(el('div', 'p-db', body, { 'data-scrolls': '1', tabindex: '-1' })); if (!dlg.open) { dlg.showModal(); if (from && from.isConnected && from.getBoundingClientRect().width) { grown = from; K.play(dlg, grow(), P.phone() ? 420 : 380, { easing: K.ease.sheet }); from.classList.add('p-gone'); } else K.play(dlg, P.phone() ? [{ transform: 'translateY(100%)' }, { transform: 'none' }] : [{ transform: 'translateY(14px) scale(0.98)' }, { transform: 'none' }], P.phone() ? 320 : 220, { easing: K.ease.sheet }); } return dlg;
	};
	/* continuity: the pop-up starts as the card that was pressed, at its size and place, and goes back into it on close */
	function grow() {
		var a = grown.getBoundingClientRect(), b = dlg.getBoundingClientRect(), s = a.width / b.width;
		return [{ transformOrigin: '0 0', transform: 'translate(' + (a.left - b.left) + 'px,' + (a.top - b.top) + 'px) scale(' + s + ')', clipPath: 'inset(0 0 ' + Math.max(0, b.height - a.height / s) + 'px 0 round ' + 18 / s + 'px)' }, { transformOrigin: '0 0', transform: 'none', clipPath: 'inset(0 0 0 0 round 20px)' }];
	}
	P.close = function () {
		if (!dlg || !dlg.open || leaving) return; if (!grown || !grown.isConnected || K.reduced()) return dlg.close();
		leaving = true; K.play(dlg, grow().reverse(), 280, { easing: K.ease.sheet, fill: 'both' }).then(function () { if (dlg.open) dlg.close(); });
	};
	/* the stops: back, on, and one line that says where the walker is. stops: [{i, next, here}] */
	P.stops = function (land, stops, say) {
		var b = el('button', 'p-go', P.icon('left'), { type: 'button', 'aria-label': 'Back a stop' }), f = el('button', 'p-go', P.icon('right'), { type: 'button', 'aria-label': 'On to the next stop' }), box = el('div', 'p-stops', [b, f]);
		function find(d) { var i = land().at(); if (d > 0) return stops.filter(function (s) { return s.i > i; })[0]; return stops.filter(function (s) { return s.i < i; }).pop(); }
		b.addEventListener('click', function () { var s = find(-1); if (s) land().walk(s.i, 700); }); f.addEventListener('click', function () { var s = find(1); if (s) land().walk(s.i, 800); });
		box.show = function () { b.toggleAttribute('aria-disabled', !find(-1)); f.toggleAttribute('aria-disabled', !find(1)); [b, f].forEach(function (q) { if (q.hasAttribute('aria-disabled')) q.setAttribute('aria-disabled', 'true'); }); }; return box;
	};
	/* ---------- a record's own page: the plaque with its name and figure, the strip of stats, the events, the details ---------- */
	P.record = function (D, tone, nth) {
		P.rec.style.setProperty('--c', P.paint(tone, nth));
		var R = {}, h = P.host('plaque'), back = P.host('back');
		if (back) { P.empty(back).appendChild(el('a', 'r-back', [P.icon('left'), el('span', '', 'All debts')], { href: '#' })); }
		var acts = P.host('acts'); if (acts) P.empty(acts).appendChild(el('button', 'r-btn', [P.icon('update'), el('span', '', 'Update'), el('span', 'sr-only', D.update.replace('Update', ''))], { type: 'button', 'aria-haspopup': 'dialog', go: function (e) { P.edit(D.valueNote[0].toUpperCase() + D.valueNote.slice(1), P.hidden ? '' : D.value.say, e.currentTarget); } }));
		R.fig = el('span', 'fig', D.value.say); R.note = el('span', 'mp-sub mp-ink2', D.valueNote); R.alt = el('span', 'fig2', D.alt ? D.alt.say : ''); var on = D.sub.split(' · ')[0], lone = /^On /.test(on);
		P.empty(h).appendChild(el('p', 'mp-foot mp-ink2', D.over + (lone ? ' · ' + on.replace('On', 'on') : ''))); h.appendChild(el('h2', 'mp-t2 r-ttl', D.title)); h.appendChild(el('div', 'figs', [R.fig, D.alt ? R.alt : null, R.note]));
		if (D.chips) h.appendChild(el('div', 'r-chips', D.chips.map(function (c) { return P.chip(c.text, c.tone, c.tone === 'add' ? 'check' : c.tone === 'pause' ? 'info' : 'calendar'); })));
		var st = P.host('stats'); if (st) { P.empty(st); st.style.setProperty('--n', D.stats.rows.length); D.stats.rows.forEach(function (r) { st.appendChild(P.stat(r)); }); }
		R.light = function (id) { K.$$('[data-stat],[data-ev]', P.rec).forEach(function (n) { n.classList.toggle('p-on', !!id && id.split(' ').indexOf(n.dataset.stat || n.dataset.ev) >= 0); }); };
		return R;
	};
	/* events: the first few on the page, all of them in the pop-up; `all` {text, go} is the button in the head */
	P.EVIC = { next: 'calendar', last: 'paid', paid: 'paid', overpaid: 'drop', fixed: 'flag', payoff: 'flag', first: 'flag', statement: 'clip' };
	P.events = function (D, few, all) { var h = P.empty(P.host('events')); h.appendChild(P.head('Events', all ? el('button', 'p-all', [el('span', '', all.text), P.icon('right')], { type: 'button', 'aria-haspopup': 'dialog', go: all.go }) : D.events.aside)); h.appendChild(el('ul', 'r-ev', D.events.rows.slice(0, few || 9).map(function (r) { return P.event(r, P.EVIC[r.id] || 'calendar'); }))); };
	P.side = function (D, more) { var h = P.empty(P.host('details')), say = D.stats.note || more; h.appendChild(P.details(D)); if (say) h.appendChild(el('p', 'p-note r-note', [P.icon('info'), el('span', '', say, { raw: 1 })])); };
	/* a page's own record tries other households by its hash: #few (2 debts), #many (25), #none */
	P.trial = (location.hash.match(/few|many|none/) || [''])[0];
})();
