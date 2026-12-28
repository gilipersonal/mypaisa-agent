/* MA-496, option 1a, Paper mountains: what every page shares. window.P holds the drawing (P.land, P.hill, P.creditCard) and the
   made parts round it (rows, stats, leaves, details, pop-ups). Every length is worked out from the record's figures. */
(function () {
	'use strict';
	var NS = 'http://www.w3.org/2000/svg', ids = 0, redraw = [], root = document.documentElement;
	var P = (window.P = { hidden: false, rec: document.getElementById('rec'), phone: function () { return P.rec.clientWidth < 700; } });
	var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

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
		String(t).split(MONEY).forEach(function (w, i) {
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
	var TONE = { c1: '--mp-chart-line', c2: '--mp-chart-2', c3: '--mp-chart-3', c4: '--mp-chart-4', c5: '--mp-chart-5' };
	/* a kind is a colour; the second and third of a kind go deeper and take a pattern */
	P.paint = function (tone, nth) { var c = 'var(' + (TONE[tone] || '--mp-hero') + ')', deep = [100, 80, 62, 90][(nth || 0) % 4]; return deep === 100 ? c : 'color-mix(in oklab, ' + c + ' ' + deep + '%, var(--mp-ink))'; };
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

	/* ---------- the landscape ----------
	   o: host, t (months, one for each point), sheets [{id, name, tone, nth, end, v}], tall (height of the highest point in px), height, ground, shore (px from the left),
	   near {t, share} (the months before t take that share of the width), ghost {v} (a paler sheet behind), cut (t: the sheet is lighter after it), loose (t: hatched
	   after it), flags [{t, y, month, names:[{text, tone, nth}]}], at (the point the walker starts on), say(i) (the slider's words), move(i, how), pick(id), keep (nodes the flags avoid) */
	P.land = function (o) {
		var W = o.host.clientWidth, H = o.height, B = H - (o.ground || 42), n = o.t.length, t0 = o.t[0], t1 = o.t[n - 1], x0 = o.left || 0, sh = o.shore, near = o.near && o.near.t > t0 && o.near.t < t1 ? o.near : null;
		var sum = o.t.map(function (_, i) { return o.sheets.reduce(function (a, s) { return a + s.v[i]; }, 0); }), top = Math.max.apply(null, sum.concat(o.ghost ? o.ghost.v : [])) || 1, k = o.tall / top;
		function X(t) { t = Math.max(t0, Math.min(t1, t)); if (!near) return x0 + (sh - x0) * (t - t0) / (t1 - t0); var m = x0 + (sh - x0) * near.share; return t <= near.t ? x0 + (m - x0) * (t - t0) / (near.t - t0) : m + (sh - m) * (t - near.t) / (t1 - near.t); }
		function at(v, t) { if (t <= t0) return v[0]; if (t >= t1) return v[n - 1]; var i = 1; while (o.t[i] < t) i++; return v[i - 1] + (v[i] - v[i - 1]) * (t - o.t[i - 1]) / (o.t[i] - o.t[i - 1]); }
		var Y = function (v) { return B - v * k; }, r1 = function (a) { return Math.round(a * 10) / 10; }, pt = function (x, y) { return r1(x) + ' ' + r1(y); };
		var stage = el('div', 'p-stage', null, { css: 'height:' + H + 'px' }), svg = sv('svg', { 'class': 'p-land', width: W, height: H, viewBox: '0 0 ' + W + ' ' + H, 'aria-hidden': 'true' }), defs = sv('defs'), uid = 'l' + ++ids;
		svg.appendChild(defs); defs.appendChild(sv('clipPath', { id: uid + 'a' }, [sv('rect', { x: 0, y: 0, width: W, height: B })])); defs.appendChild(sv('clipPath', { id: uid + 'w' }, [sv('rect', { x: 0, y: B, width: W, height: H - B })]));

		/* the sky: every band is a year, and lands on the ground at that year's 1 January; the sun stands on the shore, where nothing is owed */
		var sky = sv('g', { 'clip-path': 'url(#' + uid + 'a)' }), bands = [], y; sky.appendChild(sv('rect', { width: W, height: B, 'class': 'sk', style: '--p:0%' }));
		for (y = Math.ceil((t0 + 0.5) / 12); y * 12 < t1 - 3; y++) bands.push(sh - X(y * 12));
		bands.forEach(function (r, i) {
			var p = (i + 1) / bands.length, style = p < 0.6 ? '--p:' + r1(p / 0.6 * 100) + '%' : '--p:' + r1((p - 0.6) / 0.4 * 100) + '%', cls = p < 0.6 ? 'sk' : 'sk two';
			sky.appendChild(sv('circle', { cx: sh, cy: B, r: r1(r + 2.5), 'class': 'sk-sh' })); sky.appendChild(sv('circle', { cx: sh, cy: B, r: r1(r), 'class': cls, style: style }));
		});
		var veil = sv('rect', { width: W, height: B, 'class': 'sk-day' }), sr = o.sun || 40, sun = sv('g', { 'class': 'p-sun' }, [sv('circle', { cx: sh, cy: B, r: sr + 9, 'class': 'sun-b' }), sv('circle', { cx: sh, cy: B, r: sr, 'class': 'sun-a' })]);
		sky.appendChild(veil); sky.appendChild(sun);
		/* two drifts of mist, cut as strips: the only part of the picture that stands for nothing */
		(W >= 700 ? [[0.17, 0.075, 210], [0.37, 0.13, 260], [0.7, 0.62, 170]] : [[0.62, 0.4, 96]]).forEach(function (q) { var x = q[0] * W, my = q[1] * H; sky.appendChild(sv('path', { d: strip(x, my, q[2] * 0.62) + strip(x - 34, my + 13, q[2]) + strip(x + 46, my + 26, q[2] * 0.5), 'class': 'mist' })); });
		function strip(x, y, w) { return 'M' + pt(x, y) + ' h' + r1(w) + ' a7 7 0 0 1 0 14 h' + r1(-w) + ' a7 7 0 0 1 0 -14 Z '; }
		svg.appendChild(sky);

		/* the water past the shore, cut in strips, and the sun lying on it */
		var sea = sv('g', { 'clip-path': 'url(#' + uid + 'w)', 'class': 'p-sea' });
		function scallop(yy, w, off) { var d = 'M' + pt(-off, yy), x = -off; while (x < W + w) { d += ' q' + w / 2 + ' ' + r1(-w / 4.2) + ' ' + w + ' 0'; x += w; } return d + ' V' + (H + 4) + ' H' + -off + ' Z'; }
		sea.appendChild(sv('rect', { y: B, width: W, height: H - B, 'class': 'w0' }));
		[[13, 22, 5], [25, 26, 14], [37, 30, 0]].forEach(function (q, i) { sea.appendChild(sv('path', { d: scallop(B + q[0], q[1], q[2]), 'class': 'w' + (i + 1) })); if (i < 2) sea.appendChild(sv('rect', { x: r1(sh + 4 + i * 6 - (i ? 0 : 0)), y: B + 4 + i * 13, width: r1(sr * (0.95 - i * 0.3)), height: 3, rx: 1.5, 'class': 'w-sun' })); });
		svg.appendChild(sea);

		/* a paler sheet behind: the plan, or what may still be drawn */
		if (o.ghost) { var gt = o.ghost.t || o.t, far = (sh - X(near ? near.t : t0)) / (t1 - (near ? near.t : t0)), Xg = function (q) { return q > t1 ? sh + (q - t1) * far : X(q); }, gd = 'M' + pt(-3, Y(o.ghost.v[0])); gt.forEach(function (q, i) { gd += ' L' + pt(Xg(q), Y(o.ghost.v[i])); }); svg.appendChild(sv('g', { 'class': 'p-ghost' }, [sv('path', { d: gd + ' L' + pt(-3, B) + ' Z', 'class': 'gh-f' }), sv('path', { d: gd, 'class': 'gh-l' })])); }

		/* the sheets, from the ground up */
		var under = o.t.map(function () { return 0; }), groups = {}, order = [], front = sv('g', { 'clip-path': 'url(#' + uid + 'a)', 'class': 'p-sheets' });
		o.sheets.forEach(function (s, si) {
			var over = under.map(function (u, i) { return u + s.v[i]; }), last = 0; s.v.forEach(function (v, i) { if (v > 0) last = i; }); last = Math.min(n - 1, last + 1);
			var up = pt(-3, Y(over[0])), low = ' L' + pt(-3, Y(under[0])), i; for (i = 0; i <= last; i++) { up += ' L' + pt(X(o.t[i]), Y(over[i])); low = ' L' + pt(X(o.t[i]), Y(under[i])) + low; }
			var g = sv('g', { 'class': 'p-sheet', 'data-sheet': s.id, style: '--c:' + P.paint(s.tone, s.nth) }), body = 'M' + up + low + ' Z', pat = P.pattern(defs, s.nth);
			g.appendChild(sv('path', { d: body, 'class': 'sh-f' })); if (pat) g.appendChild(sv('path', { d: body, fill: pat }));
			if (!si && o.cut) region(g, body, o.cut, t1, 'sh-ahead');
			if (!si && !P.flat) peaks(g, over);
			if (!si && o.loose) { var lp = P.pattern(defs, 1); region(g, body, o.loose, t1, 'sh-loose', lp); }
			g.appendChild(sv('path', { d: 'M' + up, 'class': 'sh-e' }));
			if (si) g.appendChild(sv('path', { d: 'M' + low.slice(2), 'class': 'sh-s' }));
			front.appendChild(g); groups[s.id] = { g: g, over: over, under: under, last: last }; order.push(s.id); under = over;
		});
		svg.appendChild(front);
		function region(g, body, a, b, cls, fill) { var id = uid + 'r' + ++ids; defs.appendChild(sv('clipPath', { id: id }, [sv('rect', { x: X(a), y: 0, width: X(b) - X(a), height: H })])); g.appendChild(sv('path', { d: body, 'class': cls, fill: fill, 'clip-path': 'url(#' + id + ')' })); }
		/* the bottom sheet is folded once a year: each fold is a peak whose top is what was owed that 1 January, lit on the side of the sun */
		function peaks(g, over) {
			var id = uid + 'p', d = 'M' + pt(-3, B) + ' L' + pt(-3, Y(over[0])); o.t.forEach(function (t, i) { d += ' L' + pt(X(t), Y(over[i])); }); defs.appendChild(sv('clipPath', { id: id }, [sv('path', { d: d + ' L' + pt(X(t1), B) + ' Z' })]));
			var box = sv('g', { 'clip-path': 'url(#' + id + ')' });
			for (var yr = Math.floor(t0 / 12); yr * 12 <= t1; yr++) {
				var a = yr * 12, ax = X(a), ay = Y(at(over, a)), l = X(a - 6), r = X(a + 6), h = B - ay; if (a < t0 || h < 3) continue;
				if (a - 6 < t0) l = ax - (r - ax);
				var z = r - l > 44 ? 1 : 0, c1 = pt(ax + (r - ax) * 0.16 * z, ay + h * 0.3), c2 = pt(ax - (ax - l) * 0.1 * z, ay + h * 0.52), c3 = pt(ax + (r - ax) * 0.2 * z, ay + h * 0.78), c4 = pt(ax + (r - ax) * 0.02, B);
				box.appendChild(sv('path', { d: 'M' + pt(ax, ay) + ' L' + c1 + ' L' + c2 + ' L' + c3 + ' L' + c4 + ' L' + pt(l, B) + ' Z', 'class': 'pk-d' }));
				box.appendChild(sv('path', { d: 'M' + pt(ax, ay) + ' L' + c1 + ' L' + c2 + ' L' + c3 + ' L' + c4 + ' L' + pt(r, B) + ' Z', 'class': 'pk-l' }));
				/* the cap: the first tenth of the way down, cut like the edge of a torn sheet */
				var s = Math.min(0.2, 26 / h), lx = ax - (ax - l) * s, rx = ax + (r - ax) * s, w = rx - lx, cy = ay + h * s;
				if (w > 6 && r - l > 30) box.appendChild(sv('path', { d: 'M' + pt(ax, ay) + ' L' + pt(rx, cy) + ' L' + pt(rx - w * 0.2, cy - 5) + ' L' + pt(rx - w * 0.4, cy + 4) + ' L' + pt(rx - w * 0.6, cy - 4) + ' L' + pt(rx - w * 0.8, cy + 5) + ' L' + pt(lx, cy) + ' Z', 'class': 'pk-c' }));
			}
			g.appendChild(box);
		}
		if (o.inside) o.inside(svg, { X: X, Y: Y, B: B, k: k, uid: uid, defs: defs, at: at });

		/* the ground they stand on, with the years: it stops at the shore; where the years are drawn closer the paper is folded */
		var gx = sh + 6, g0 = sv('g', { 'class': 'p-ground' }), edge = ' L' + pt(gx, B) + ' q-9 8 -3 15 t-5 14 t-4 ' + (H - B - 29);
		g0.appendChild(sv('path', { d: 'M0 ' + (B + 1.5) + edge + ' L0 ' + H + ' Z', 'class': 'gr-s', transform: 'translate(5 0)' })); g0.appendChild(sv('path', { d: 'M0 ' + B + edge + ' L0 ' + H + ' Z', 'class': 'gr-a' }));
		(o.grounds || (near ? [{ from: near.t, cls: 'gr-b' }] : [])).forEach(function (q) { var id = uid + 'g' + ++ids; defs.appendChild(sv('clipPath', { id: id }, [sv('rect', { x: X(q.from), y: B, width: X(q.to || t1) + 20 - X(q.from), height: H - B })])); g0.appendChild(sv('path', { d: 'M0 ' + B + edge + ' L0 ' + H + ' Z', 'class': q.cls, 'clip-path': 'url(#' + id + ')' })); g0.appendChild(sv('path', { d: 'M' + pt(X(q.from), B) + ' V' + H, 'class': 'gr-f' })); });
		var ticks = '', yrs = [], lastX = -99; for (y = Math.ceil(t0 / 12); y * 12 < t1; y++) { var tx = X(y * 12); ticks += 'M' + pt(tx, B) + ' v' + (y % 5 ? 5 : 8) + ' '; yrs.push([y, tx]); }
		g0.appendChild(sv('path', { d: ticks, 'class': 'gr-t' })); svg.appendChild(g0); stage.appendChild(svg);
		/* a year is named where there is room for it; the fives first where they are close */
		var put = [], years = []; function room(x) { return x > 18 && x < sh - 14 && put.every(function (q) { return Math.abs(q - x) > 40; }); }
		yrs.filter(function (q) { return near && q[0] * 12 < near.t; }).concat(yrs.filter(function (q) { return q[0] % 5 === 0; }), yrs.length < 9 ? yrs : []).forEach(function (q) { if (room(q[1])) { var yn = el('span', 'p-year', String(q[0]), { css: 'left:' + r1(q[1]) + 'px;top:' + (B + 12) + 'px', 'aria-hidden': 'true' }); put.push(q[1]); years.push({ n: yn, x: q[1] }); stage.appendChild(yn); } });

		/* the walker, who can be dragged, and the month they stand in */
		var beam = el('i', 'p-beam'), pill = el('span', 'p-now', '', { 'aria-hidden': 'true' }), man = el('div', 'p-man', walker(), { role: 'slider', tabindex: '0', 'aria-label': o.label || 'Walk through the months', 'aria-valuemin': 0, 'aria-valuemax': n - 1 });
		var flagBox = el('div', 'p-flags'), tag = el('div', 'p-tag', null, { hidden: '' }); stage.appendChild(beam); stage.appendChild(flagBox); stage.appendChild(pill); stage.appendChild(man); stage.appendChild(tag); P.empty(o.host).appendChild(stage);
		var pos = o.at || 0, step = 0, going = null;
		function place(i) {
			pos = i; var a = Math.floor(i), f = i - a, t = a + 1 < n ? o.t[a] + (o.t[a + 1] - o.t[a]) * f : o.t[n - 1], v = a + 1 < n ? sum[a] + (sum[a + 1] - sum[a]) * f : sum[n - 1], x = X(t), yy = Y(v);
			man.style.transform = 'translate(' + r1(x) + 'px,' + r1(yy) + 'px)'; beam.style.transform = 'translate(' + r1(x) + 'px,' + r1(yy) + 'px) scaleY(' + r1(B - yy) + ')';
			var half = pill.offsetWidth / 2 || 26; pill.style.transform = 'translate(' + r1(Math.max(4, Math.min(W - half * 2 - 4, x - half))) + 'px,' + (B + 8) + 'px)';
			var mid = Math.max(4 + half, Math.min(W - half - 4, x)); years.forEach(function (q) { q.n.style.visibility = Math.abs(q.x - mid) < half + 19 ? 'hidden' : ''; }); var day = (x - x0) / (sh - x0); veil.style.opacity = r1(day * 100) / 100; sun.style.transform = 'translateY(' + r1(-day * sr * 0.72) + 'px)'; return v;
		}
		function face(i) { man.setAttribute('aria-valuenow', i); man.setAttribute('aria-valuetext', P.plain(o.say ? o.say(i) : '')); pill.textContent = o.pill(i); order.forEach(function (id) { groups[id].g.classList.toggle('done', i >= groups[id].last && i > 0); }); 
			/* a flag the walker would stand in front of goes up its pole until it is clear of the hat */
			var wx = X(o.t[i]), wy = Y(sum[i]), risen = null; flags.forEach(function (q) { var past = o.t[i] >= q.t, fresh = past && !q.past && planted; q.past = past; q.node.classList.toggle('past', past); if (fresh) K.play(q.small ? q.node : q.stamp, q.small ? [{ transform: 'translateY(-12px)' }, { transform: 'none' }] : [{ transform: 'scale(0.2) rotate(-40deg)' }, { transform: 'none' }], 420, { easing: K.ease.spring }); var b = q.box, up = !q.small && b[0] < wx + 26 && b[2] > wx - 16 && b[3] > wy - 50 && b[1] < wy ? Math.max(0, Math.min(b[1] - 11, b[3] - wy + 50)) : 0; q.node.style.transform = up ? 'translateY(' + r1(-up) + 'px)' : ''; q.node.classList.toggle('up', !!up); if (up) risen = [b[0], b[1] - up, b[2], b[3] - up, q]; q.pole.style.transform = up ? 'scaleY(' + (q.tall + up) / q.tall + ')' : ''; });
			/* the raised flag has the sky to itself: one it would cover is furled until the walker has gone on */
			flags.forEach(function (q) { var b = q.box, off = !!risen && risen[4] !== q && b[0] < risen[2] && b[2] > risen[0] && b[1] < risen[3] && b[3] > risen[1]; q.node.classList.toggle('furl', off); q.pole.classList.toggle('furl', off); }); }
		/* walks to a point; a new press starts from where they are. move() is told every step, and `done` with the exact point */
		function walk(i, ms) {
			i = Math.max(0, Math.min(n - 1, i)); if (going) going.off = true; going = null; var from = pos; if (i === step && Math.abs(from - i) < 0.01) return; step = i; face(i);
			if (K.reduced() || !ms) { place(i); o.move && o.move(i, true, sum[i]); return; }
			var me = (going = { off: false }), start = performance.now(), xa = xOf(from), xb = X(o.t[i]); man.classList.add('go');
			(function tick(now) {
				if (me.off) return; var p = Math.min(1, Math.max(0, (now - start) / ms)), e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2, v = place(p === 1 ? i : iAt(xa + (xb - xa) * e, true));
				o.move && o.move(i, p === 1, p === 1 ? sum[i] : v); if (p < 1) requestAnimationFrame(tick); else { going = null; man.classList.remove('go'); }
			})(performance.now());
		}
		function xOf(i) { var a = Math.floor(i); return a + 1 < n ? X(o.t[a] + (o.t[a + 1] - o.t[a]) * (i - a)) : X(o.t[n - 1]); }
		function iAt(x, fine) { for (var i = 1; i < n; i++) { var b = X(o.t[i]); if (x <= b) { var a = X(o.t[i - 1]), f = b > a ? (x - a) / (b - a) : 1; return fine ? i - 1 + Math.max(0, f) : f < 0.5 ? i - 1 : i; } } return n - 1; }
		man.addEventListener('keydown', function (e) { var d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1, PageDown: 12, PageUp: -12 }[e.key]; if (d) { e.preventDefault(); walk(step + d, 0); } else if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); walk(e.key === 'Home' ? 0 : n - 1, 600); } });
		var down = null; stage.addEventListener('pointerdown', function (e) { if (e.button || e.target.closest('button,a,.p-tag,[data-keep]')) return; down = { x: e.clientX, y: e.clientY, move: false, hit: e.target.closest('[data-sheet]') }; });
		stage.addEventListener('pointermove', function (e) { if (!down) return; if (!down.move && Math.abs(e.clientX - down.x) > 5) { down.move = true; stage.setPointerCapture(e.pointerId); stage.classList.add('drag'); lift(null); } if (down.move) walk(iAt(e.clientX - stage.getBoundingClientRect().left), 0); });
		stage.addEventListener('pointerup', function (e) { if (!down) return; var d = down; down = null; stage.classList.remove('drag'); if (d.move) { K.play(man.firstChild, [{ transform: 'translateY(-6px)' }, { transform: 'none' }], 420, { easing: K.ease.spring }); return; } var x = e.clientX - stage.getBoundingClientRect().left; if (d.hit && o.pick) lift(lifted === d.hit.dataset.sheet ? null : d.hit.dataset.sheet, x); else if (lifted) lift(null); else walk(iAt(x), 520); });
		stage.addEventListener('pointercancel', function () { down = null; stage.classList.remove('drag'); });
		stage.addEventListener('keydown', function (e) { if (e.key === 'Escape' && lifted) { lift(null); man.focus(); } });

		/* a sheet lifts out of the range, with those that lie on it; its tag stands over it */
		var lifted = null; function lift(id, x) {
			lifted = id && groups[id] ? id : null; var k0 = order.indexOf(lifted); stage.classList.toggle('lifting', !!lifted);
			order.forEach(function (q, i) { groups[q].g.style.transform = !lifted || i < k0 ? 'none' : 'translateY(' + (i === k0 ? -9 : -20) + 'px)'; groups[q].g.classList.toggle('on', q === lifted); });
			tag.hidden = !lifted; if (o.pick) o.pick(lifted); if (!lifted) return;
			P.empty(tag); [].concat(o.tag(lifted)).forEach(function (q) { tag.appendChild(q); }); var g = groups[lifted], end = X(o.t[g.last]); x = Math.max(X(t0), Math.min(end, x == null ? (X(t0) + end) / 2 : x)); var i = iAt(x), w = tag.offsetWidth, h = tag.offsetHeight;
			var ly = o.tagLow ? Math.min(B - h - 10, Math.max(Y(g.under[i]), Y(sum[0])) + 14) : Y(sum[i]) - 30 - h, lx = Math.max(8, Math.min(W - w - 8, x - w / 2)); tag.style.transform = 'translate(' + r1(lx) + 'px,' + r1(Math.max(o.roof || 8, ly)) + 'px)'; K.play(tag, [{ opacity: 0.4 }, { opacity: 1 }], 160);
		}
		/* the flags: planted where a sheet comes down to the one below it, each on a pole long enough to clear the last */
		var flags = [], planted = false, boxes = (o.keep || []).map(function (q) { var a = q.getBoundingClientRect(), b = stage.getBoundingClientRect(); return [a.left - b.left - 26, a.top - b.top - 8, a.right - b.left + 8, a.bottom - b.top + 4]; });
		(function () { var i = o.at || 0, x = X(o.t[i]), yy = Y(sum[i]); boxes.push([x - 14, yy - 48, x + 24, yy]); })();
		/* the last is planted first, so that an earlier one, whose name runs on to the right, stands above the poles it would cross */
		(o.flags || []).slice().reverse().forEach(function (q) {
			var x = X(q.t), foot = Y(q.v != null ? q.v : at(sum, q.t)), f = el(q.small ? 'span' : 'button', 'p-flag', q.small ? q.names.map(function (m) { return el('i', '', null, { css: '--c:' + P.paint(m.tone, m.nth) }); }) : [el('span', 'fl-m', q.month)].concat(q.names.map(function (m) { return el('span', 'fl-n', m.text, { css: '--c:' + (m.tone ? P.paint(m.tone, m.nth) : 'var(--mp-ink)') }); })), q.small ? { 'aria-hidden': 'true' } : { type: 'button', 'aria-label': P.plain(q.say), go: function () { q.go(); } });
			if (q.small) f.classList.add('small'); var ok = q.small ? null : f.appendChild(el('i', 'fl-ok', P.icon('check'), { 'aria-hidden': 'true' })); flagBox.appendChild(f); var w = f.offsetWidth, h = f.offsetHeight, back = x + w > W - 6, l = back ? x - w : x, pole = q.pole || 14, ytop, tries = 0;
			do { ytop = foot - pole - h; var hit = boxes.some(function (b) { return l < b[2] && l + w > b[0] && ytop < b[3] && (q.small ? ytop + h : ytop + h) > b[1]; }); if (hit) pole += 6; } while (hit && ++tries < 40);
			if (q.small && ytop < (boxes.length && o.keep ? boxes[0][3] : 0)) { pole = 14; ytop = foot - pole - h; hit = false; }
			/* no room to the right: the flag flies the other way; still none: it is left out, and the arrows still reach it */
			if ((hit || ytop < 4) && !q.small && !back) { back = true; l = x - w; pole = q.pole || 14; tries = 0; do { ytop = foot - pole - h; hit = l < 4 || boxes.some(function (b) { return l < b[2] && l + w > b[0] && ytop < b[3] && ytop + h > b[1]; }) || Math.min(Y(at(sum, o.t[iAt(l)])), Y(at(sum, o.t[iAt(l + w / 2)]))) < ytop + h; if (hit) pole += 6; } while (hit && ++tries < 40); }
			if ((hit || ytop < 4) && !q.small) { f.remove(); return; } boxes.push([l - 4, ytop - 4, l + w + 4, foot]);
			f.style.cssText = 'left:' + r1(l) + 'px;top:' + r1(ytop) + 'px'; if (back) f.classList.add('back'); var p = el('i', 'p-pole', null, { css: 'left:' + r1(x - 1) + 'px;top:' + r1(ytop) + 'px;height:' + r1(pole + h) + 'px' }); flagBox.insertBefore(p, f); flags.unshift({ stamp: ok, node: f, pole: p, t: q.t, small: q.small, box: [l, ytop, l + w, ytop + h], tall: pole + h });
		});
		/* signs of height on the slope: the line runs through the paper to where that much is left */
		(P.hidden ? [] : o.marks || []).forEach(function (m) {
			for (var i = 0; i < n - 1 && sum[i + 1] >= m.v; i++); if (i >= n - 1) return; var x = xOf(i + (sum[i] - m.v) / (sum[i] - sum[i + 1] || 1)), yy = Y(m.v);
			front.appendChild(sv('path', { d: 'M0 ' + r1(yy) + ' H' + r1(x), 'class': 'p-cont' })); var s = el('span', 'p-sign', m.say, { css: 'left:' + r1(x + 5) + 'px;top:' + r1(yy - 22) + 'px', 'aria-hidden': 'true' }); stage.appendChild(s); var w = s.offsetWidth; if (boxes.some(function (b) { return x + 5 < b[2] && x + 5 + w > b[0] && yy - 22 < b[3] && yy > b[1]; }) || x + 5 + w > W) s.remove();
		});
		step = pos; pill.textContent = o.pill(pos); face(pos); place(pos); planted = true;
		return {
			stage: stage, X: X, Y: Y, B: B, W: W, sum: sum, walk: walk, lift: lift, at: function () { return step; }, lifted: function () { return lifted; },
			quiet: function (keep) { order.forEach(function (id) { groups[id].g.classList.toggle('mute', !!keep && keep.indexOf(id) < 0); }); },
			/* the arrival: a pop-up book opens. The sheets come up from the ground one after another, then the flags are planted */
			play: function () {
				if (going) { going.off = true; going = null; } man.classList.remove('go'); step = pos = o.at || 0; face(step); lift(null); place(step);
				order.forEach(function (id, i) { K.play(groups[id].g, [{ transform: 'translateY(' + (i ? 46 + i * 5 : 90) + 'px)' }, { transform: 'none' }], 520, { delay: Math.min(i * 45, 320), easing: K.ease.smooth }); });
				K.play(sun, [{ transform: 'translateY(' + (sr + 14) + 'px)' }, { transform: sun.style.transform || 'none' }], 700); K.play(man, [{ transform: man.style.transform.replace(/,\s*(-?[\d.]+)px\)/, function (_, a) { return ',' + (+a - 34) + 'px)'; }) }, { transform: man.style.transform }], 360, { delay: 380 });
				flags.forEach(function (q, i) { K.play(q.pole, [{ transform: 'scaleY(0)' }, { transform: q.pole.style.transform || 'none' }], 260, { delay: 420 + i * 50 }); K.play(q.node, [{ clipPath: q.node.classList.contains('back') ? 'inset(0 0 0 100%)' : 'inset(0 100% 0 0)' }, { clipPath: 'inset(0)' }], 260, { delay: 480 + i * 50 }); });
			}
		};
	};
	/* the walker: a paper figure in a long coat, a staff and a lit lantern held out ahead; their feet are at 0,0 */
	function walker() {
		return sv('svg', { width: 60, height: 60, viewBox: '-30 -48 60 60', 'class': 'p-walker', 'aria-hidden': 'true' }, [
			sv('circle', { cx: 15, cy: -15, r: 11, 'class': 'wk-glow' }),
			sv('g', { 'class': 'wk-cut' }, [sv('path', { d: 'M-4 -10 L-7 0 L-3.5 0 L0 -9 L3 0 L6.5 0 L4 -11 Z M-1 -29 C-6 -26 -8 -15 -9 -7 L8 -7 C7 -15 5.5 -24 2.5 -29 Z' }), sv('circle', { cx: 1, cy: -33, r: 4.6 }), sv('path', { d: 'M-6 -35 L8.5 -36.5 L7 -38.5 L4.5 -39 L3.5 -43 L-2.5 -42.4 L-3 -38.2 Z' }), sv('path', { d: 'M2 -25 L15 -24 L15 -21', 'class': 'wk-arm' })]),
			sv('g', { 'class': 'wk' }, [sv('g', { 'class': 'wk-leg a' }, [sv('path', { d: 'M-4 -10 L-7 0 L-3.5 0 L0 -9 Z' })]), sv('g', { 'class': 'wk-leg b' }, [sv('path', { d: 'M0 -9 L3 0 L6.5 0 L4 -11 Z' })]), sv('path', { d: 'M-1 -29 C-6 -26 -8 -15 -9 -7 L8 -7 C7 -15 5.5 -24 2.5 -29 Z' }), sv('circle', { cx: 1, cy: -33, r: 4 }), sv('path', { d: 'M-6 -35 L8.5 -36.5 L7 -38.5 L4.5 -39 L3.5 -43 L-2.5 -42.4 L-3 -38.2 Z' }), sv('path', { d: 'M2 -25 L15 -24 L15 -21', 'class': 'wk-arm' })]),
			sv('rect', { x: 11.5, y: -21, width: 7, height: 10, rx: 1.5, 'class': 'wk-lamp' }), sv('path', { d: 'M11.5 -21 H18.5 M11.5 -11 H18.5 M12 -21 V-11 M18 -21 V-11', 'class': 'wk-arm' })
		]);
	}

	/* ---- one debt's own hill, small: a slope if it is paid month by month, a cliff if it is cleared whole. sheets: one or several, stacked ---- */
	P.hill = function (sheets, t, more) {
		more = more || {}; var w = more.w || 88, h = more.h || 56, B = h - 7, svg = sv('svg', { 'class': 'p-hill', viewBox: '0 0 ' + w + ' ' + h, preserveAspectRatio: 'none', 'aria-hidden': 'true' }), defs = sv('defs'); svg.appendChild(defs);
		if (P.hidden) sheets = P.even(sheets, 1); var last = 1; sheets.forEach(function (s) { s.v.forEach(function (v, i) { if (v > 0) last = Math.max(last, i + 1); }); }); last = Math.min(last, t.length - 1);
		var base = sheets[0], sum = t.map(function (_, i) { return sheets.reduce(function (a, s) { return a + s.v[i]; }, 0); }), was = more.was && !P.hidden ? more.was : 0, top = Math.max(sum[0], was) || 1, l = was ? w * 0.24 : 0, r = w * 0.86, X = function (i) { return l + (r - l) * (t[i] - t[0]) / (t[last] - t[0]); }, Y = function (v) { return B - v / top * (h - 20); };
		svg.appendChild(sv('rect', { width: w, height: h, 'class': 'hl-sky', style: '--c:' + P.paint(base.tone, 0) })); svg.appendChild(sv('circle', { cx: r, cy: B, r: h * 0.62, 'class': 'hl-r' })); svg.appendChild(sv('circle', { cx: r, cy: B, r: h * 0.36, 'class': 'hl-r' })); svg.appendChild(sv('circle', { cx: r, cy: B, r: h * 0.15, 'class': 'sun-a' }));
		if (was) svg.appendChild(sv('path', { d: 'M0 ' + B + ' V' + Y(was) + ' L' + l + ' ' + Y(sum[0]) + ' V' + B + ' Z', 'class': 'hl-was', style: '--c:' + P.paint(base.tone, base.nth) }));
		var under = t.map(function () { return 0; }); sheets.forEach(function (s, k) {
			var up = '', low = '', i; for (i = 0; i <= last; i++) { up += (i ? ' L' : 'M') + X(i).toFixed(1) + ' ' + Y(under[i] + s.v[i]).toFixed(1); low = ' L' + X(i).toFixed(1) + ' ' + Y(under[i]).toFixed(1) + low; }
			var g = sv('g', { style: '--c:' + P.paint(s.tone, s.nth) }), pat = P.pattern(defs, s.nth); g.appendChild(sv('path', { d: up + low + ' Z', 'class': 'sh-f' })); if (pat) g.appendChild(sv('path', { d: up + low + ' Z', fill: pat }));
			if (!k) { var a = X(0), b = X(last), m = a + (b - a) * 0.42; g.appendChild(sv('path', { d: 'M' + a + ' ' + Y(s.v[0]) + ' L' + (a + (b - a) * 0.12) + ' ' + (B - 12) + ' L' + (a + (b - a) * 0.05) + ' ' + (B - 8) + ' L' + m + ' ' + B + ' H' + a + ' Z', 'class': 'pk-d' })); }
			g.appendChild(sv('path', { d: up, 'class': 'sh-e' })); svg.appendChild(g); under = under.map(function (u, j) { return u + s.v[j]; });
		});
		svg.appendChild(sv('rect', { y: B, width: w, height: 7, 'class': 'hl-g' })); return svg;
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
		if (!dlg) { dlg = el('dialog', 'p-dlg mp adp', null, { 'aria-labelledby': 'p-dt' }); document.body.appendChild(dlg); dlg.addEventListener('click', function (e) { if (e.target === dlg) P.close(); }); dlg.addEventListener('cancel', function (e) { e.preventDefault(); P.close(); }); dlg.addEventListener('close', function () { leaving = false; if (grown) grown.style.visibility = ''; grown = null; dlg.getAnimations().forEach(function (a) { a.cancel(); }); if (back && back.isConnected) back.focus(); back = null; }); }
		if (!dlg.open) back = from || document.activeElement; P.empty(dlg); dlg.className = 'p-dlg mp adp' + (field ? ' fld' : ''); dlg.style.setProperty('--c', field || 'var(--mp-hero)');
		dlg.appendChild(el('div', 'p-dh', [el('div', '', [el('h2', 'mp-hl', title, { id: 'p-dt' }), sub ? el('p', 'mp-foot mp-ink2', sub) : null]), el('button', 'p-x', P.icon('x'), { type: 'button', 'aria-label': 'Close', go: function () { P.close(); } })]));
		dlg.appendChild(el('div', 'p-db', body, { 'data-scrolls': '1', tabindex: '-1' })); if (!dlg.open) { dlg.showModal(); if (field && from) { grown = from; K.play(dlg, grow(), P.phone() ? 420 : 380, { easing: K.ease.sheet }); from.style.visibility = 'hidden'; } else K.play(dlg, P.phone() ? [{ transform: 'translateY(100%)' }, { transform: 'none' }] : [{ transform: 'translateY(14px) scale(0.98)' }, { transform: 'none' }], P.phone() ? 320 : 220, { easing: K.ease.sheet }); } return dlg;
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
	P.side = function (D) { var h = P.empty(P.host('details')); h.appendChild(P.details(D)); if (D.stats.note) h.appendChild(el('p', 'p-note r-note', [P.icon('info'), el('span', '', D.stats.note, { raw: 1 })])); };
	/* a page's own record tries other households by its hash: #few (2 debts), #many (25), #none */
	P.trial = (location.hash.match(/few|many|none/) || [''])[0];
})();
