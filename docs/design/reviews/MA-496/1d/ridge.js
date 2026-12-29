/* MA-496, option 1d: the paper range. What is owed is a mass of cut paper whose top edge is the data; the walker goes along it, month by month, to the sea.
   Ridge(o) and Ridge.small(o) as kit/blend.md says; it needs only K. Every height is drawn from zero, on one scale, and nothing in here is a word: the page labels
   what it wants from r.x, r.y and r.foot.

   Beyond the contract, all of it optional:
   o.say(month) the slider's spoken value; o.label its name; o.play false: no arrival; o.auto false: sheets fold only when the page says; o.roof the share of the host kept
   clear at the top; o.walker a number sizes them. r.play() the arrival again; r.total(month); r.end(id); r.shore {x, y}; r.sun() {x, y, r}; r.hit(x, y); r.set({...}) new sheets,
   marks or months in the same picture; r.on('press', f) with { id, t, x, y }: a press on the paper that was no drag. 'move' says (month, { by: 'hand' | 'go' | 'key', owed }) */
(function () {
	'use strict';
	var BLEED = 120, BACK = 0.16; /* how far a mountain runs on to the left of its first month; how much lower the rest stand when one is lifted */
	var K = window.K, NS = 'http://www.w3.org/2000/svg', ids = 0, root = document.documentElement;
	function sv(name, at, kids) { var n = document.createElementNS(NS, name), k; for (k in at || {}) if (at[k] != null) n.setAttribute(k, at[k]); (kids || []).forEach(function (c) { if (c) n.appendChild(c); }); return n; }
	function el(cls, at, kids) { var n = document.createElement('div'), k; n.className = cls; for (k in at || {}) if (at[k] != null) n.setAttribute(k, at[k]); (kids || []).forEach(function (c) { if (c) n.appendChild(c); }); return n; }
	function r1(a) { return Math.round(a * 10) / 10; }
	function pt(x, y) { return r1(x) + ' ' + r1(y); }
	function clamp(a, lo, hi) { return a < lo ? lo : a > hi ? hi : a; }
	function mix(a, b, f) { return a + (b - a) * f; }
	function poly(list) { return 'M' + list.map(function (p) { return pt(p[0], p[1]); }).join(' L') + ' Z'; }
	function dice(s) { return function () { s = (s + 0x6D2B79F5) | 0; var t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
	function seedOf(s) { var n = 17, i; s = String(s); for (i = 0; i < s.length; i++) n = n * 31 + s.charCodeAt(i) | 0; return n; }
	/* the kinds' colours as the day has them, for the night's deep paper */
	(function () { var q = document.body.appendChild(document.createElement('i')), s; q.className = 't-light'; q.hidden = true; s = getComputedStyle(q); [['1', '--mp-chart-line'], ['2', '--mp-chart-2'], ['3', '--mp-chart-3'], ['4', '--mp-chart-4'], ['5', '--mp-chart-5'], ['c', '--mp-pause-bg'], ['h', '--mp-coral'], ['g', '--mp-hero-2']].forEach(function (k) { root.style.setProperty('--rz-d' + k[0], s.getPropertyValue(k[1]).trim()); }); q.remove(); })();
	/* warm paper has warm shadows, cool paper cool ones */
	function dye(t, nth) { return '--c:' + tone(t, nth) + (t === 'c1' || t === 'c4' ? ';--dim:var(--dim-w)' : ''); }
	function tone(t, nth) { return 'var(--z' + (/^c[1-5]$/.test(t) ? t[1] + ['', 'b', 'c', 'd'][(nth || 0) % 4] : '0') + ')'; }
	function pattern(defs, nth) {
		var k = (nth || 0) % 4; if (!k) return null; var id = 'rzp' + ++ids, p = sv('pattern', { id: id, width: 6, height: 6, patternUnits: 'userSpaceOnUse', patternTransform: k === 1 ? 'rotate(45)' : k === 3 ? 'rotate(-45)' : null });
		p.appendChild(k === 2 ? sv('circle', { cx: 2, cy: 2, r: 1, 'class': 'z-ptf' }) : sv('path', { d: 'M0 0V6', 'class': 'z-ptl' })); defs.appendChild(p); return 'url(#' + id + ')';
	}
	/* hidden: every sheet is as thick as the next and level to its last month; one alone is a plain slope. Only the dates are true */
	function even(sheets, total) {
		return sheets.map(function (s) {
			var c = Object.assign({}, s), n = s.v.length, last = n - 1; while (last > 0 && !(s.v[last] > 0)) last--;
			c.v = s.v.map(function (v, i) { return sheets.length < 2 ? total * Math.max(0, 1 - i / Math.min(n - 1, last + 1 || 1)) : v > 0 ? total / sheets.length : 0; }); if (sheets.length < 2 && last === n - 1) c.v = s.v.map(function () { return total; }); return c;
		});
	}

	/* ---------- the inside of a mountain: sheets of paper, each with a ridge cut by hand, the back ones light and high, the front ones dark and low, a breath of mist
	   between them. All of it is worked out from the height of the data over it, so it falls as the debt falls; nothing in it says a figure or a date.
	   o: x0, x1, top(x), B, seed, lay, snow (the y above which there is snow), pines (their size), mist (a gradient's url) ---------- */
	var LAY = {
		big: [{ lo: 0.84, hi: 0.99, k: 1.3, min: 60, n: 0 }, { lo: 0.72, hi: 0.985, k: 1.02, min: 54, n: 1 }, { lo: 0.42, hi: 0.68, k: 0.86, min: 48, n: 2 }, { lo: 0.23, hi: 0.4, k: 0.74, min: 42, n: 3 }, { lo: 0.07, hi: 0.18, k: 0.6, min: 40, n: 4, soft: 1 }],
		small: [{ lo: 0.84, hi: 0.99, k: 1.1, min: 44, n: 0 }, { lo: 0.7, hi: 0.98, k: 0.78, min: 34, n: 1 }, { lo: 0.4, hi: 0.66, k: 0.62, min: 30, n: 2 }, { lo: 0.12, hi: 0.26, k: 0.5, min: 28, n: 4, soft: 1 }],
		foot: [{ lo: 0.5, hi: 0.9, k: 2.2, min: 46, n: 2 }, { lo: 0.18, hi: 0.4, k: 2, min: 50, n: 4, soft: 1 }]
	};
	function mid(a, b, f, up) { return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f + (up || 0)]; }
	function range(o) {
		var R = dice(o.seed), B = o.B, g = sv('g', { 'class': 'rg' }), lay = LAY[o.lay];
		lay.forEach(function (L, li) {
			var H0 = B - o.top(o.x0), x = o.x0 + Math.max(L.min, H0 * L.k) * (0.12 + 0.5 * R()), v = [o.x0 - 40, B - H0 * L.lo * (0.44 + 0.34 * R())], pts = o.left ? [[v[0] - o.left, v[1]], v] : [v], tops = [], was = -1, span = L.hi - L.lo;
			while (x < o.x1 - 4) {
				var h = B - o.top(x); if (h * L.hi < 8) break; var f = R(); if (was >= 0 && Math.abs(f - was) < 0.3) f = (f + 0.45) % 1; was = f; f = L.lo + span * f;
				var step = Math.max(L.min, h * L.k) * (0.58 + 0.92 * R()), p = [x, B - h * f], vx = x + step * (0.36 + 0.3 * R()), vh = B - o.top(Math.min(o.x1 - 1, vx)), w = [vx, B - Math.max(0.5, vh * (L.lo * (0.5 + 0.38 * R())))];
				var a = mid(v, p, 0.42 + 0.24 * R(), (v[1] - p[1]) * (0.16 * R() - 0.04)), b = mid(p, w, 0.3 + 0.3 * R(), (w[1] - p[1]) * (0.12 * R() - 0.12)); pts.push(a, p, b, w); tops.push({ p: p, v: v, a: a, b: b, w: w }); v = w; x += step;
			}
			pts.push([o.x1 + 30, o.cliff ? v[1] : B]); var d = 'M' + pt(pts[0][0], pts[0][1]), i, box = sv('g');
			for (i = 1; i < pts.length; i++) d += L.soft && i < pts.length - 1 ? ' Q' + pt(pts[i][0], pts[i][1]) + ' ' + pt((pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2) : ' L' + pt(pts[i][0], pts[i][1]);
			var body = d + ' V' + B + ' H' + r1(pts[0][0]) + ' Z'; box.appendChild(sv('path', { d: body, 'class': 'rg-s' + (o.blur ? ' b' : ''), transform: o.blur ? 'translate(-4 -5)' : 'translate(-1.5 -3)', filter: o.blur })); box.appendChild(sv('path', { d: body, 'class': 'rg-' + L.n }));
			if (!L.soft && L.n) tops.forEach(function (q) {
				/* a few large faces: a spine runs down from the summit; the side towards the sun is lit */
				var p = q.p, wd = q.w[0] - q.v[0], ht = B - p[1], s = [[p[0] + wd * (0.03 + 0.09 * R()), p[1] + ht * (0.18 + 0.1 * R())], [p[0] - wd * (0.03 + 0.09 * R()), p[1] + ht * (0.42 + 0.12 * R())], [p[0] + wd * (0.05 + 0.13 * R()), p[1] + ht * (0.7 + 0.12 * R())], [p[0] + wd * 0.02, B]];
				box.appendChild(sv('path', { d: poly([p, q.a, q.v, [q.v[0] - wd * 0.04, B], s[3], s[2], s[1], s[0]]), 'class': 'rg-' + L.n }));
				box.appendChild(sv('path', { d: poly([p, q.b, q.w, [q.w[0] + wd * 0.16, B], s[3], s[2], s[1], s[0]]), 'class': 'rl-' + L.n }));
				if (ht > 40) box.appendChild(sv('path', { d: poly([mid(p, q.a, 0.55), q.a, mid(q.a, q.v, 0.6), [q.v[0] + (p[0] - q.v[0]) * (0.3 + 0.2 * R()), p[1] + ht * (0.6 + 0.2 * R())]]), 'class': 'rm' }));
				if (L.n < 3 && o.snow && p[1] < o.snow) snow(box, q, s, Math.max(8, Math.min(ht * 0.36, (o.snow - p[1]) * 0.85)));
			});
			box.appendChild(sv('path', { d: d, 'class': 'rg-e' }));
			if (o.pines && L.n > 2) box.appendChild(sv('path', { d: pines(pts, L), 'class': 'rg-p' + (L.n > 3 ? ' near' : '') }));
			/* mist lies in the valley before the next sheet comes in front of it */
			if (o.mist && L.n && li < lay.length - 1) box.appendChild(sv('path', { d: body, fill: o.mist }));
			g.appendChild(box);
		});
		/* the snow lies on the high ground alone: its lower edge is torn, never twice the same */
		function snow(box, q, s, deep) {
			var yc = q.p[1] + deep; function down(b, c) { return yc <= b[1] ? mid(q.p, b, deep / Math.max(1, b[1] - q.p[1])) : yc < c[1] ? mid(b, c, (yc - b[1]) / (c[1] - b[1])) : c; }
			var l = down(q.a, q.v), r = down(q.b, q.w), n = 3 + Math.round((r[0] - l[0]) / 13), t = [], i; for (i = 1; i < n; i++) t.push([l[0] + (r[0] - l[0]) * (i + (R() - 0.5) * 0.6) / n, yc + deep * (i % 2 ? 0.05 + 0.42 * R() : -0.06 - 0.3 * R())]);
			var hiL = yc > q.a[1] ? [q.a] : [], hiR = yc > q.b[1] ? [q.b] : [], back = t.slice().reverse(); box.appendChild(sv('path', { d: poly([q.p].concat(hiR, [r], back, [l], hiL)), 'class': 'sn-b' }));
			box.appendChild(sv('path', { d: poly([q.p].concat(hiR, [r], back.filter(function (c) { return c[0] > s[0][0]; }), [[s[0][0], Math.min(yc, s[0][1])]])), 'class': 'sn-a' }));
		}
		function pines(pts, L) {
			var d = '', x = o.x0 + 16 + 60 * R(), k; function on(x) { for (var i = 1; i < pts.length; i++) if (x <= pts[i][0]) { var a = pts[i - 1], b = pts[i]; return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0] || 1); } return B; }
			while (x < o.x1 - 20) { var many = 1 + Math.floor(R() * 4); for (k = 0; k < many; k++) { var h = o.pines * (0.62 + 0.75 * R()) * (L.n > 3 ? 1.12 : 0.8), y = on(x) + 2; if (h * 2.6 < B - o.top(x) && x < o.x1 - 14) d += tree(x, Math.min(B, y + (L.soft ? 2 : 0)), h); x += h * (0.5 + 0.6 * R()); } x += o.pines * (2.2 + 9 * R()); } return d;
		}
		return g;
	}
	function tree(x, y, h) { var q = [[0, 1], [0.17, 0.64], [0.09, 0.66], [0.27, 0.33], [0.14, 0.35], [0.36, 0]]; return 'M' + q.map(function (c) { return pt(x + c[0] * h, y - c[1] * h); }).concat(q.slice(1).reverse().map(function (c) { return pt(x - c[0] * h * 0.94, y - c[1] * h * 0.97); })).join(' L') + ' Z '; }

	/* ---- curves of time ---- */
	function inout(p) { return p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2; }
	/* down: it lifts a little, falls, and settles once */
	function fall(p) { return p < 0.2 ? -0.1 * Math.sin(p / 0.2 * Math.PI / 2) : p < 0.62 ? -0.1 + 1.1 * Math.pow((p - 0.2) / 0.42, 2) : 1 - 0.06 * Math.sin((p - 0.62) / 0.38 * Math.PI); }
	/* up: a page of a pop-up book, over by a little, then still */
	function rise(p) { p = clamp(p, 0, 1); return p < 0.62 ? 1.06 * (1 - Math.pow(1 - p / 0.62, 2.6)) : 1 + 0.03 * (1 + Math.cos((p - 0.62) / 0.38 * Math.PI)); }
	function soft(p) { var q = p * p * (3 - 2 * p); return 1 - Math.pow(1 - q, 1.7); }

	window.Ridge = function (o) {
		o = Object.assign({}, o);
		var ears = {}, host = o.host, calm = function () { return !!o.calm || K.reduced(); }, hidden = !!o.hidden, night = o.night == null ? root.classList.contains('t-dark') : !!o.night;
		function say(k, v, more) { (ears[k] || []).slice().forEach(function (f) { f(v, more); }); }
		var r = { t: 0, lifted: null, on: function (k, f) { (ears[k] = ears[k] || []).push(f); return r; } };
		var G = null, pos = null, went = null, stage = null, gone = false, tweens = {}, raf = 0, manual = {};
		if (getComputedStyle(host).position === 'static') host.style.position = 'relative';

		/* ---- one clock for everything that moves: each thing has a name, a new move of the same name starts from where it is ---- */
		function move(key, ms, step, done) { var was = tweens[key]; if (was && was.stop) was.stop(); if (calm() || !ms) { delete tweens[key]; step(1); if (done) done(); return Promise.resolve(); }
			return new Promise(function (ok) { tweens[key] = { at: null, ms: ms, step: step, done: function () { if (done) done(); ok(true); }, stop: function () { ok(false); } }; wake(); }); }
		function wake() { if (!raf && !gone) raf = requestAnimationFrame(tick); }
		function tick(now) {
			raf = 0; if (gone) return; var ends = []; Object.keys(tweens).forEach(function (k) { var w = tweens[k]; if (w.at == null) w.at = now; var p = clamp((now - w.at) / w.ms, 0, 1); w.step(p); if (p >= 1 && tweens[k] === w) { delete tweens[k]; ends.push(w); } });
			if (hand.run) hand.run(now); ends.forEach(function (w) { w.done(); }); paint(); if (Object.keys(tweens).length || (hand && hand.busy)) wake();
		}

		/* ---- everything that is worked out from the size and the figures ---- */
		function build() {
			if (stage) stage.remove(); var W = Math.max(1, host.clientWidth), H = Math.max(1, Math.round(o.height || host.clientHeight || 400)), big = W >= 700, pad = Object.assign({ top: 0, right: 0, bottom: 0, left: 0 }, o.pad), n = o.t.length, t0 = o.t[0], t1 = o.t[n - 1];
			var land = o.ground || (big ? 54 : 44), B = H - pad.bottom - land, off = Math.max(0, host.clientHeight - H), S = o.walker === false ? 0 : typeof o.walker === 'number' ? o.walker : big ? 0.86 : 0.66, uid = 'rz' + ++ids;
			var sea = clamp(W * 0.145, 62, 176), x0 = pad.left + (big ? 34 : 22), sh = W - pad.right - sea, roof = Math.max(pad.top, (o.roof || (big ? 0.45 : 0.42)) * (H - pad.bottom)), tall = Math.max(40, Math.min(B - roof - 34 * S, o.roof ? H : B - (big ? 0.45 : 0.42) * H)), now = clamp(o.now == null ? t0 : o.now, t0, t1);
			var sheets = o.sheets.filter(function (s) { return s.v.some(function (v) { return v > 0; }); }), sums = function (list) { return o.t.map(function (_, i) { return list.reduce(function (a, s) { return a + s.v[i]; }, 0); }); }, ghost = o.ghost && !hidden ? o.ghost : null;
			if (hidden) sheets = even(sheets, 1000); var top = Math.max.apply(null, sums(sheets).concat(ghost ? ghost.v : [])) || 1, k = tall / top;
			var near = o.near && o.near.t > t0 && o.near.t < t1 ? o.near : null;
			function way(a, b, q) { return function (m) { m = clamp(m, a, b); if (!q) return x0 + (sh - x0) * (m - a) / (b - a || 1); var c = x0 + (sh - x0) * q.share; return m <= q.t ? x0 + (c - x0) * (m - a) / (q.t - a) : c + (sh - c) * (m - q.t) / (b - q.t); }; }
			var X = way(t0, t1, near); function Y(v) { return B - v * k; }
			function idx(m) { if (m <= t0) return 0; if (m >= t1) return n - 1; var a = 0, b = n - 1; while (b - a > 1) { var c = a + b >> 1; if (o.t[c] <= m) a = c; else b = c; } return a + (m - o.t[a]) / (o.t[b] - o.t[a]); }
			function at(v, m) { var i = idx(m), a = Math.floor(i); return a + 1 < n ? v[a] + (v[a + 1] - v[a]) * (i - a) : v[n - 1]; }
			G = { W: W, H: H, B: B, S: S, off: off, big: big, land: land, x0: x0, sh: sh, tall: tall, k: k, t0: t0, t1: t1, n: n, now: now, X: X, Y: Y, at: at, idx: idx, uid: uid, own: {}, ghost: ghost, near: near };
			if (pos == null) pos = now; pos = clamp(pos, t0, t1);
			stage = el('rz' + (big ? ' big' : '') + (night ? ' dk t-dark' : ' t-light'), { style: 'height:' + H + 'px' }); G.box = { width: W, height: H, viewBox: '0 0 ' + W + ' ' + H, 'aria-hidden': 'true' };
			host.insertBefore(stage, host.firstChild);
			scenery(); if (ghost) plan(ghost); G.rest = stage.appendChild(el('rz-rest')); G.order = sheets.map(function (s, j) { return sheet(s, j, sheets); }); fits(); ground(); G.marks = (o.marks || []).map(flag); if (S) person();
			G.order.forEach(function (s) { s.a = done(s) && o.auto !== false ? s.flat : 1; if (manual[s.id] != null) s.a = manual[s.id] ? s.flat : 1; }); went = null; months(true); if (r.lifted) lift(r.lifted.id, 0); G.dirty = true; paint(); face();
		}
		function layer(cls, kids) { return stage.appendChild(sv('svg', Object.assign({}, G.box, { 'class': cls }), kids)); }

		/* ---- the sky and what stands for nothing: a clear noon, the gold of the evening over it, the sun, two pale ranges in haze, a gull, the sea ---- */
		function scenery() {
			var W = G.W, H = G.H, B = G.B, big = G.big, sr = (G.sr = o.sun || (big ? 64 : 37)), sx = (G.sx = G.sh + Math.min((W - G.sh) * 0.5, sr * 0.72)), id = G.uid, R = dice(seedOf('air') + Math.round(W / 50));
			function rings(cls, list, edge) { var g = sv('g', { 'class': cls }, [sv('rect', { width: W, height: B + 2, 'class': 'sk', style: '--p:0%' })]); list.filter(function (q) { return q * sr < sx + 90; }).reverse().forEach(function (q, i, all) { var p = (i + 1) / all.length, two = p > 0.55, rr = r1(q * sr); g.appendChild(sv('circle', { cx: r1(sx), cy: B, r: rr + 3, 'class': 'sk-sh' })); g.appendChild(sv('circle', { cx: r1(sx), cy: B, r: rr, 'class': 'sk' + (two ? ' two' : '') + (edge ? '' : ' thin'), style: '--p:' + r1(two ? (p - 0.55) / 0.45 * 100 : p / 0.55 * 100) + '%' })); }); return g; }
			var sizes = [2.1, 3.5, 5.4, 8, 11.6, 16.6];
			layer('rz-noon', [rings('noon', sizes), stars()]); G.gold = layer('rz-gold', [rings('gold', sizes, 1)]);
			function stars() { var g = sv('g', { 'class': 'stars' }), i; for (i = 0; i < (big ? 26 : 14); i++) g.appendChild(sv('circle', { cx: r1(W * R()), cy: r1(8 + B * 0.5 * R()), r: r1(0.7 + R() * 0.9) })); return g; }
			G.far = [[0.86, 1.15, 'a', 5, 0.5, 0.94], [0.6, 0.86, 'b', 9, 0.42, 0.86]].map(function (q) { return stage.appendChild(hills(q)); }); G.cloud = stage.appendChild(clouds());
			/* the sun: it stands over the water and goes down into it; by night the moon, which the first light takes over */
			G.orb = sv('svg', { width: sr * 4, height: sr * 4, viewBox: '-2 -2 4 4', 'class': 'rz-orb', 'aria-hidden': 'true' }, [sv('circle', { r: 1.66, 'class': 'o-c' }), sv('g', { 'class': 'o-sun' }, [sv('circle', { r: 1.28, 'class': 'o-b' }), sv('circle', { r: 1, 'class': 'o-a' })]), sv('g', { 'class': 'o-noon' }, [sv('circle', { r: 1.28, 'class': 'o-n1' }), sv('circle', { r: 1, 'class': 'o-n0' })]), sv('g', { 'class': 'o-moon' }, [sv('circle', { r: 1, 'class': 'o-m0' }), sv('path', { d: 'M0.28 -0.96 A1 1 0 1 0 0.96 0.28 A0.86 0.86 0 1 1 0.28 -0.96 Z', 'class': 'o-m1' })])]);
			G.orb.style.left = r1(sx - sr * 2) + 'px'; stage.appendChild(el('rz-orbs', { style: 'height:' + B + 'px' }, [G.orb]));
			G.lit = K.$$('.o-moon, .o-noon', G.orb); G.day1 = G.orb.querySelector('.o-sun');
			G.gull = stage.appendChild(sv('svg', { width: 34, height: 16, viewBox: '0 0 34 16', 'class': 'rz-gull', 'aria-hidden': 'true' }, [sv('path', { d: 'M1 5 C6 1 11 2 16.4 9 C20 2.6 26 0.6 33 3.4 C27 3.8 22.4 6.6 18.4 13.4 L15.4 13.8 C12 8.2 7 5.4 1 5 Z' })]));
			/* q: how high (a share of the mountain), how wide its peaks, its name, how far it slides, where along the land it is highest and where it has come down to the sea */
			function hills(q) {
				var over = 70, w = W + over * 2, end = over + mix(G.x0, sx - sr * 1.5, q[5] / 0.94), pk = over + G.x0 + (G.sh - G.x0) * (q[4] + 0.12), RR = dice(seedOf('far' + q[2]) + 3), x = -20, pts = [[-20, B]], up = true, faces = [];
				function env(x) { return x < pk ? mix(0.62, 1, Math.max(0, x) / pk) : Math.max(0, 1 - Math.pow((x - pk) / (end - pk), 1.5)); }
				while (x < end) { var h = G.tall * q[0] * env(x) * (up ? 0.72 + 0.28 * RR() : 0.4 + 0.16 * RR()); pts.push([x, B - Math.max(1, h)]); up = !up; x += (big ? 84 : 58) * q[1] * (0.6 + 0.8 * RR()); } pts.push([end + 30, B]);
				for (var i = 1; i < pts.length - 1; i += 2) { var p = pts[i], v = pts[i + 1], ht = B - p[1], dx = v[0] - p[0]; faces.push(poly([p, v, [v[0] + dx * 0.25, B], [p[0] + dx * 0.05, B], [p[0] + dx * 0.24, p[1] + ht * 0.62], [p[0] - dx * 0.08, p[1] + ht * 0.36], [p[0] + dx * 0.14, p[1] + ht * 0.16]])); }
				var d = poly(pts), gid = id + 'h' + q[2], th = r1(G.tall * q[0] * 0.8); return sv('svg', { width: w, height: B, viewBox: '0 0 ' + w + ' ' + B, 'class': 'rz-far ' + q[2], 'aria-hidden': 'true', 'data-slide': q[3], style: 'left:' + -over + 'px' }, [sv('defs', {}, [sv('linearGradient', { id: gid, x1: 0, y1: 0, x2: 0, y2: 1 }, [sv('stop', { offset: 0, 'class': 'hz0' }), sv('stop', { offset: 1, 'class': 'hz1' })])]), sv('path', { d: d, 'class': 'f-f' }), sv('path', { d: faces.join(' '), 'class': 'f-l' }), sv('path', { d: d, 'class': 'f-e' }), sv('rect', { x: 0, y: B - th, width: w, height: th, fill: 'url(#' + gid + ')' })]);
			}
			/* a bank of cloud cut as strips, low over the water */
			function clouds() { function strip(x, y, w, t) { return 'M' + pt(x, y) + ' h' + r1(w) + ' a' + t + ' ' + t + ' 0 0 1 0 ' + 2 * t + ' h' + r1(-w) + ' a' + t + ' ' + t + ' 0 0 1 0 ' + -2 * t + ' Z '; } var c = big ? 1 : 0.6, d = ''; [[0.69, 0.92, 118], [0.9, 0.7, 92]].forEach(function (q) { var x = q[0] * W, y = B - G.tall * q[1], u = 7 * c; d += strip(x, y, q[2] * 0.5 * c, u) + strip(x - 34 * c, y + 2 * u - 1, q[2] * c, u) + strip(x + 22 * c, y + 4 * u - 2, q[2] * 0.62 * c, u); }); return sv('svg', { width: W + 80, height: B, viewBox: '0 0 ' + (W + 80) + ' ' + B, 'class': 'rz-cloud', 'aria-hidden': 'true', 'data-slide': 14 }, [sv('path', { d: d })]); }
			/* the water: four cut strips, and the sun's road over them */
			function scallop(yy, w, off) { var d = 'M' + pt(-off, yy), x = -off; while (x < W + w) { d += ' q' + w / 2 + ' ' + r1(-w / 4.4) + ' ' + w + ' 0'; x += w; } return d + ' V' + (H + 4) + ' H' + -off + ' Z'; }
			var deep = H - B, from = Math.max(0, Math.floor(G.sh - 40)), wsv = sv('svg', { width: W - from, height: deep, viewBox: from + ' ' + B + ' ' + (W - from) + ' ' + deep, 'class': 'rz-sea', 'aria-hidden': 'true', style: 'left:' + from + 'px;top:' + B + 'px' }, [sv('rect', { x: from, y: B, width: W - from, height: deep, 'class': 'w0' })]);
			[[0.24, 24, 5], [0.5, 30, 16], [0.78, 36, 2]].forEach(function (q, i) { wsv.appendChild(sv('path', { d: scallop(B + G.land * q[0], q[1], q[2]), 'class': 'w' + (i + 1) })); }); stage.appendChild(wsv);
			var road = sv('svg', { width: sr * 3, height: deep, viewBox: r1(-sr * 1.5) + ' 0 ' + r1(sr * 3) + ' ' + deep, 'class': 'rz-road', 'aria-hidden': 'true', style: 'left:' + r1(sx - sr * 1.5) + 'px;top:' + B + 'px' }), y = 3, i = 0; while (y < deep - 3) { var ww = sr * (1.5 - 0.95 * Math.min(1, y / G.land) + 0.34 * (R() - 0.5)), sx2 = (R() - 0.5) * sr * 0.4 * Math.min(1, y / 18); road.appendChild(sv('rect', { x: r1(sx2 - ww / 2), y: r1(y), width: r1(ww), height: 2.6, rx: 1.3 })); y += 6.4 + i * 0.9; i++; } G.road = stage.appendChild(road);
		}

		/* a paler sheet behind: a first plan, or what may still be drawn; past the shore it runs on over the water */
		function plan(g) {
			var t = g.t || o.t, far = (G.sh - G.X(G.near ? G.near.t : G.t0)) / (G.t1 - (G.near ? G.near.t : G.t0) || 1), d = 'M' + pt(-3, G.Y(g.v[0])); t.forEach(function (q, i) { d += ' L' + pt(q > G.t1 ? G.sh + (q - G.t1) * far : G.X(q), G.Y(g.v[i])); });
			var last = t[t.length - 1], ex = last > G.t1 ? G.sh + (last - G.t1) * far : G.X(last); G.plan = layer('rz-ghost', [sv('path', { d: d + ' L' + pt(ex, G.B) + ' L' + pt(-3, G.B) + ' Z', 'class': 'gh-f', style: '--c:' + tone((o.sheets[0] || {}).tone, 0) }), sv('path', { d: d, 'class': 'gh-l' })]);
		}

		/* ---- a sheet: its own picture, so that it can move without anything being drawn again ---- */
		function shape(v, X, y, foot, last, left, drop) { var up = pt(left || -6, y(v[0], 0)), low = ' L' + pt(left || -6, foot(0)), i, x; for (i = 0; i <= last; i++) { x = X(o.t[i]); if (drop && i === last) { up += ' L' + pt(x - 4, y(v[i - 1], i - 1)) + ' L' + pt(x - 1, drop); low = ' L' + pt(x - 1, drop) + low; break; } up += ' L' + pt(x, y(v[i], i)); low = ' L' + pt(x, foot(i)) + low; } return { up: 'M' + up, low: 'M' + low.slice(2), body: 'M' + up + low + ' Z' }; }
		function lastOf(v) { var l = 0; v.forEach(function (q, i) { if (q > 0) l = i; }); return Math.min(G.n - 1, l + 1); }
		function endOf(s) { var m = (o.marks || []).filter(function (q) { return q.kind === 'end' && q.id === s.id; })[0]; if (m) return m.t; return s.v[G.n - 1] > 0 ? null : o.t[lastOf(s.v)]; }
		function blur(defs, by, wide) { var id = G.uid + 'b' + ++ids; defs.appendChild(sv('filter', { id: id, filterUnits: 'userSpaceOnUse', x: -140, y: 0, width: r1(wide + 180), height: G.H, 'color-interpolation-filters': 'sRGB' }, [sv('feGaussianBlur', { stdDeviation: by })])); return 'url(#' + id + ')'; }
		/* the inside of a mountain, clipped to its own edge, with the walked part paler and the evening lying on it */
		function insides(svg, defs, s, path, X, y, last, key, left) {
			var id = G.uid + 'c' + ++ids, h = G.B - y(s.v[0], 0), xs = o.t.slice(0, last + 1).map(X), seen = 1, gm = G.uid + 'm' + ++ids; defs.appendChild(sv('clipPath', { id: id }, [sv('path', { d: path.body })])); defs.appendChild(sv('linearGradient', { id: gm, gradientUnits: 'userSpaceOnUse', x1: 0, y1: r1(G.B - h * 0.7), x2: 0, y2: G.B }, [sv('stop', { offset: 0, 'class': 'ms0' }), sv('stop', { offset: 1, 'class': 'ms1' })]));
			var hold = sv('g', { 'clip-path': 'url(#' + id + ')' }), x1 = X(o.t[last]); hold.appendChild(range({ left: left, x0: left ? G.x0 : Math.min(G.x0, G.big ? 34 : 22), x1: x1, cliff: s.v[last - 1] > s.v[0] * 0.3, B: G.B, lay: G.big ? 'big' : 'small', seed: seedOf(key || s.id), snow: h > 60 ? G.B - h * 0.56 : 0, pines: h > 50 ? (G.big ? 13 : 9) : 0, blur: blur(defs, 5, x1), mist: 'url(#' + gm + ')', top: function (x) { if (x < xs[seen - 1]) seen = 1; while (seen < last && xs[seen] < x) seen++; var a = xs[seen - 1], b = xs[seen], f = b > a ? clamp((x - a) / (b - a), 0, 1) : 0; return mix(y(s.v[seen - 1], seen - 1), y(s.v[seen], seen), f); } }));
			if (G.now > G.t0) { var nx = X(G.now); hold.appendChild(sv('rect', { x: -6, y: 0, width: r1(nx + 6), height: G.B, 'class': 'past' })); hold.appendChild(sv('path', { d: 'M' + pt(nx, 0) + ' V' + G.B, 'class': 'past-e' })); hold.appendChild(steps(X, y, s)); }
			svg.appendChild(hold); return id;
		}
		/* the evening on the paper: gold from the sun's side. It comes with the walk */
		function warm(box, d, x1) { var id = G.uid + 'w' + ++ids; return sv('svg', Object.assign({}, box, { 'class': 'rz-warm', 'aria-hidden': 'true' }), [sv('defs', {}, [sv('linearGradient', { id: id, gradientUnits: 'userSpaceOnUse', x1: r1(x1 * 0.1), y1: r1(G.B - G.tall), x2: r1(x1), y2: G.B }, [sv('stop', { offset: 0, 'class': 'wm0' }), sv('stop', { offset: 0.5, 'class': 'wm2' }), sv('stop', { offset: 1, 'class': 'wm1' })])]), sv('path', { d: d, fill: 'url(#' + id + ')' })]); }
		/* footprints along the walked part, left and right */
		function steps(X, y, s) { var g = sv('g', { 'class': 'feet' }), x = G.x0 + 8, end = X(G.now) - 8, i = 0, gap = G.big ? 11 : 8, a = 0; function yy(x) { while (a < G.n - 2 && X(o.t[a + 1]) < x) a++; var p = X(o.t[a]), q = X(o.t[a + 1]); return mix(y(s.v[a], a), y(s.v[a + 1], a + 1), clamp((x - p) / (q - p || 1), 0, 1)); } while (x < end) { var y0 = yy(x), y1 = yy(x + 3); g.appendChild(sv('ellipse', { rx: G.big ? 2.5 : 1.9, ry: G.big ? 1.2 : 1, transform: 'translate(' + pt(x, y0 + (i % 2 ? 7.5 : 4.5)) + ') rotate(' + r1(Math.atan2(y1 - y0, 3) * 57.3) + ')' })); x += gap; i++; } return g; }
		function sheet(s, j, all) {
			var B = G.B, under = o.t.map(function (_, i) { var a = 0, q; for (q = 0; q < j; q++) a += all[q].v[i]; return a; }), over = under.map(function (u, i) { return u + s.v[i]; }), last = lastOf(s.v), foot = function (i) { return G.Y(under[i]); }, y = function (v, i) { return G.Y(under[i] + v); }, mates = all.filter(function (q) { return q !== s && lastOf(q.v) === last && q.v[last] === 0; }).length && s.v[last] === 0, step = 0, q; if (mates) for (q = 0; q < j; q++) step += lastOf(all[q].v) === last ? all[q].v[last - 1] : all[q].v[last]; var p = shape(s.v, G.X, y, foot, last, 0, mates ? G.Y(step) : 0);
			var hi = Math.max.apply(null, over.slice(0, last + 1)), lo = Math.min.apply(null, under.slice(0, last + 1)), tp = Math.floor(G.Y(hi) - 14), bt = j ? Math.min(B, Math.ceil(G.Y(lo) + 20)) : B, wd = Math.ceil(G.X(o.t[last]) + 8), defs = sv('defs');
			var svg = sv('svg', { width: wd + 6, height: bt - tp, viewBox: '-6 ' + tp + ' ' + (wd + 6) + ' ' + (bt - tp), 'aria-hidden': 'true' }, [defs]), pat = pattern(defs, s.nth);
			if (j) { var under0 = G.uid + 'c' + ++ids; defs.appendChild(sv('clipPath', { id: under0 }, [sv('path', { d: p.low + ' V' + B + ' H-6 Z' })])); svg.appendChild(sv('g', { 'clip-path': 'url(#' + under0 + ')' }, [sv('path', { d: p.low, 'class': 'sh-s', filter: blur(defs, 4, wd) })])); }
			svg.appendChild(sv('path', { d: p.body, 'class': 'sh-f' })); if (pat && j) svg.appendChild(sv('path', { d: p.body, fill: pat }));
			if (!j) insides(svg, defs, s, p, G.X, y, last); else { var id = G.uid + 'c' + ++ids; defs.appendChild(sv('clipPath', { id: id }, [sv('path', { d: p.body })])); svg.appendChild(sv('path', { d: p.up, 'class': 'sh-t', 'clip-path': 'url(#' + id + ')' })); }
			svg.appendChild(sv('path', { d: p.up, 'class': 'sh-e' })); var node = el('rz-sheet' + (j ? '' : ' base'), { 'data-sheet': s.id, style: 'left:-6px;top:' + tp + 'px;width:' + (wd + 6) + 'px;height:' + (bt - tp) + 'px;transform-origin:6px ' + -tp + 'px;' + dye(s.tone, s.nth) }, [svg]); if (!j) node.appendChild(warm({ width: wd + 6, height: bt - tp, viewBox: '-6 ' + tp + ' ' + (wd + 6) + ' ' + (bt - tp) }, p.body, G.X(o.t[last]))); G.rest.appendChild(node);
			return { id: s.id, s: s, v: s.v, node: node, under: under, over: over, last: last, end: endOf(s), a: 1, lift: 0, swell: 1, flat: Math.min(0.6, 3.4 / Math.max(1, s.v[0] * G.k)), base: !j };
		}
		/* the straight lines that run closest along a sheet's foot and along what it lies on: a sheet lies down by them, so nothing ever parts from what is under it */
		function fits() {
			function line(v, e, y) { var m = e + 1, a = 0, b = 0, c = 0, d = 0, i, x, q; for (i = 0; i <= e; i++) { x = G.X(o.t[i]); q = y ? G.Y(v[i]) : v[i] * G.k; a += x; b += q; c += x * q; d += x * x; } var s = m * d - a * a ? (m * c - a * b) / (m * d - a * a) : 0; return [s, (b - s * a) / m]; }
			G.order.forEach(function (s, j) { var e = Math.max(1, s.last - 1); s.foot = line(s.under, e, true); s.on = G.order.slice(0, j).map(function (q) { return line(q.v, e); }); });
		}
		/* how a sheet stands: [b, a, c] of matrix(1, b, 0, a, 0, c) */
		function pose(j) { var s = G.order[j], own = stands(s), b = (1 - own) * s.foot[0], c = (1 - own) * s.foot[1]; s.on.forEach(function (q, i) { var a = 1 - stands(G.order[i]); b += a * q[0]; c += a * q[1]; }); return [b, own, c]; }
		function stands(s) { return s.a * (1 - s.lift) + s.lift * 0.001; }
		function find(id) { return G.order.filter(function (s) { return s.id === id; })[0]; }

		/* ---- its own mountain: the same months and the same figures, drawn taller by a round number of times and as wide as the land ---- */
		function round2(a) { if (a <= 1) return 1; if (a < 10) return Math.floor(a * 10 + 1e-6) / 10; var p = Math.pow(10, Math.floor(Math.log(a) / Math.LN10) - 1); return Math.floor(a / p + 1e-6) * p; }
		function ownOf(s) {
			if (G.own[s.id]) return G.own[s.id]; var most = Math.max.apply(null, s.v), times = round2(G.tall / (most * G.k)), end = s.end == null ? G.t1 : s.end, kk = G.k * times, nr = G.near && G.near.t < end - 18 ? G.near : null;
			var c0 = G.x0, X = (function () { return function (m) { m = clamp(m, G.t0, end); if (!nr) return c0 + (G.sh - c0) * (m - G.t0) / (end - G.t0 || 1); var c = c0 + (G.sh - c0) * nr.share; return m <= nr.t ? c0 + (c - c0) * (m - G.t0) / (nr.t - G.t0) : c + (G.sh - c) * (m - nr.t) / (end - nr.t); }; })();
			var y = function (v) { return G.B - v * kk; }, last = s.last, p = shape(s.v, X, y, function () { return G.B; }, last, -BLEED), defs = sv('defs'), vb = { width: G.W + BLEED, height: G.B, viewBox: -BLEED + ' 0 ' + (G.W + BLEED) + ' ' + G.B, style: 'left:' + -BLEED + 'px' }, svg = sv('svg', Object.assign({ 'aria-hidden': 'true' }, vb), [defs, sv('path', { d: p.body, 'class': 'sh-f' })]), node = el('rz-own', { style: 'height:' + G.B + 'px;' + dye(s.s.tone, s.s.nth) }, [svg, warm(vb, p.body, X(end))]);
			insides(svg, defs, s.s, p, X, y, last, s.id, BLEED); svg.appendChild(sv('path', { d: p.up, 'class': 'sh-e' })); G.ground.parentNode.insertBefore(node, G.ground);
			var xa = G.X(G.t0), xb = G.X(end), px = (xb - xa) / (X(end) - X(G.t0)); var ticks = years(X, end); ticks.style.opacity = 0; G.day = null; return (G.own[s.id] = { node: node, times: times, k: kk, X: X, end: end, px: px, qx: xa - px * X(G.t0), ticks: ticks });
		}
		function ownPose(s, w) {
			var e = s.lift, q = pose0(G.order.indexOf(s)), t = w.times, A = w.px, Bm = A * (q[0] + q[1] * s.foot[0]), D = q[1] / t, E = w.qx, F = q[0] * E + q[1] * (s.foot[0] * E + s.foot[1] - G.B / t) + q[2], up = s.swell;
			return 'matrix(' + [mix(A, 1, e), up * mix(Bm, 0, e), 0, up * mix(D, s.a, e), mix(E, 0, e), G.B + up * (mix(F, G.B * (1 - s.a), e) - G.B)].map(function (z) { return z.toFixed(5); }).join(',') + ')';
		}
		function pose0(j) { var s = G.order[j], b = (1 - s.a) * s.foot[0], c = (1 - s.a) * s.foot[1]; s.on.forEach(function (q, i) { var a = 1 - G.order[i].a; b += a * q[0]; c += a * q[1]; }); return [b, s.a, c]; }

		/* ---- the ground, at the height of nothing owed; it stops at the shore. Where the years are drawn closer the paper is folded ---- */
		function years(X, end) { var d = '', y; for (y = Math.ceil(G.t0 / 12); y * 12 < end; y++) d += 'M' + pt(X(y * 12), G.B) + ' v' + (y % 5 ? 5 : 9) + ' '; var g = sv('path', { d: d, 'class': 'gr-t' }); G.ground.appendChild(g); return g; }
		function ground() {
			var B = G.B, H = G.H, gx = G.sh + 7, q = H - B, edge = ' L' + pt(gx - 1, B) + ' q-7 7 -2 14 t-6 15 t-3 ' + r1(q - 29), body = 'M-2 ' + B + edge + ' L-2 ' + H + ' Z', id = G.uid + 'g', defs = sv('defs', {}, [sv('clipPath', { id: id }, [sv('path', { d: body })])]);
			G.ground = layer('rz-ground', [defs, sv('path', { d: body, 'class': 'gr-s', transform: 'translate(9 0)' }), sv('path', { d: body, 'class': 'gr-s', transform: 'translate(5 0)' }), sv('path', { d: body, 'class': 'gr-a' })]); var fold = sv('g', { 'clip-path': 'url(#' + id + ')' });
			if (G.near) { var x = r1(G.X(G.near.t)); fold.appendChild(sv('rect', { x: x, y: B, width: G.W, height: q, 'class': 'gr-b' })); fold.appendChild(sv('path', { d: 'M' + x + ' ' + B + ' V' + H, 'class': 'gr-f' })); } G.ground.appendChild(fold); G.fold = fold; var dune = B + G.land * 0.78; G.ground.appendChild(sv('g', { 'clip-path': 'url(#' + id + ')' }, [sv('path', { d: 'M-4 ' + r1(dune + 3) + ' C' + pt(G.sh * 0.2, dune - 9) + ' ' + pt(G.sh * 0.36, dune + 9) + ' ' + pt(G.sh * 0.56, dune + 1) + ' S' + pt(G.sh * 0.86, dune - 6) + ' ' + pt(gx + 20, dune + 8) + ' V' + H + ' H-4 Z', 'class': 'gr-d' })])); G.ground.appendChild(sv('path', { d: 'M-2 ' + B + ' L' + pt(gx - 1, B), 'class': 'gr-e' })); G.ticks = years(G.X, G.t1);
		}

		/* ---- marks: a flag where a loan ends, with the ring its chain is made fast to; a plain flag; a lamp on its post; a notch in the ridge ---- */
		function flag(m) {
			var S = G.big ? 1 : 0.82, twin = function (q) { return q.same && (o.marks || []).some(function (z) { return z !== q && !z.same && z.t === q.t && z.kind === q.kind && z.tone === q.tone && (z.nth || 0) === (q.nth || 0); }); }, same = (o.marks || []).filter(function (q) { return q.t === m.t && q.kind === m.kind && !twin(q); }), i = same.indexOf(m), up = i * 13, n = sv('svg', { width: 60 * S, height: 72 * S, viewBox: '-14 -64 60 72', 'class': 'rz-mark ' + m.kind, 'aria-hidden': 'true', style: '--c:' + tone(m.tone, m.nth) + ';left:' + r1(-14 * S) + 'px;top:' + r1(-64 * S) + 'px' });
			if (i < 0) { /* the same loan's flag stands here already, under another name */ } else if (m.kind === 'notch') n.appendChild(sv('g', {}, [sv('path', { d: 'M-8 -1.5 L0 11 L8 -1.5', 'class': 'mk-v' }), sv('path', { d: 'M-8 -1.5 L0 11 L8 -1.5', 'class': 'mk-ve' })]));
			else if (m.kind === 'lamp') { n.appendChild(sv('circle', { cx: 0, cy: -25, r: 13, 'class': 'mk-glow' })); n.appendChild(sv('path', { d: 'M0 1 V-17', 'class': 'mk-p' })); n.appendChild(sv('path', { d: 'M-5 -18 H5 L4 -30 H-4 Z', 'class': 'mk-l' })); n.appendChild(sv('path', { d: 'M-6 -30 H6 L0 -36 Z M-6 -18 H6 V-16 H-6 Z', 'class': 'mk-k' })); }
			else { var f = m.kind === 'end' ? 'M1 0 H19 L14.6 6 L19 12 H1 Z' : 'M1 0 C6 -2.6 11 2.6 19 0 V12 C11 14.6 6 9.4 1 12 Z', y = -32 - up; n.appendChild(sv('path', { d: 'M0 2 V' + (y - 2), 'class': 'mk-h' })); n.appendChild(sv('path', { d: 'M0 2 V' + (y - 2), 'class': 'mk-p' })); if (m.kind === 'end') { n.appendChild(sv('ellipse', { cx: 0, cy: 0.6, rx: 5.6, ry: 2.8, 'class': 'mk-r h' })); n.appendChild(sv('ellipse', { cx: 0, cy: 0.6, rx: 5.6, ry: 2.8, 'class': 'mk-r' })); } n.appendChild(sv('g', { transform: 'translate(0 ' + y + ')' }, [sv('g', { 'class': 'mk-c' }, [sv('path', { d: f, 'class': 'mk-f' })])])); }
			stage.appendChild(n); return { m: m, node: n, past: null };
		}
		/* where a mark stands now: on its own mountain if that is lifted, else on the range, near or standing back */
		function footOf(m) {
			var s = lifting(), w = s && G.own[s.id], e = s ? s.lift : 0, x = G.X(m.t), y = backY(stackY(m.t), e); if (s && w && (m.id === s.id || !find(m.id))) { x = mix(x, w.X(m.t), e); y = mix(stackY(m.t), G.B - G.at(s.v, m.t) * w.k * s.a * s.swell, e); } return { x: x, y: y };
		}
		function lifting() { var best = null; G.order.forEach(function (s) { if (s.lift > 0 && (!best || s.lift > best.lift)) best = s; }); return best; }
		function stackY(m) { var h = 0; G.order.forEach(function (s) { h += G.at(s.v, m) * G.k * stands(s); }); return G.B - h; }
		function backY(y, e) { return G.B - (G.B - y) * (1 - BACK * e); }

		/* ---- the walker: a paper figure in a long coat and a coral scarf, a lantern held out ahead. Their feet are at 0,0. A foot on the ground stays where it is while the
		   body goes over it; the other swings past, bends at the knee and comes down on the slope: all by the distance covered, so they stop when the walker does ---- */
		function person() {
			var S = G.S, p = function (d, c) { return sv('path', { d: d, 'class': c }); }, coat = 'M-5.4 -50 C-9 -41 -13.6 -27 -15.6 -15.4 L-4.6 -12.6 L10.8 -15 C9.8 -27 8 -41 5.6 -50 Z', hat = 'M-9 -58.6 L12.2 -60.4 L11.4 -62.2 L7.2 -62.2 L5.4 -70.4 L-3.8 -69.4 L-4.8 -61.4 L-9.2 -60.4 Z';
			function leg(c) { var a = p('', 'wk-l ' + c), b = p('', 'wk-b ' + c); return { n: sv('g', {}, [a, b]), a: a, b: b }; }
			var A = leg(''), Z = leg('far'), ha = p('', 'wk-l wk-h'), hz = p('', 'wk-l wk-h'), tail = sv('g', { 'class': 'wk-tail' }, [p('M-4 -50.6 C-10 -51.6 -14 -47 -22 -49.4 L-20 -43.6 C-13.4 -42 -9.4 -45.6 -3.6 -45.8 Z', 'wk-sc')]);
			var lamp = sv('g', { 'class': 'wk-lamp' }, [p('M18 -37.6 V-33.4', 'wk-wire'), p('M13 -31 L15 -34 H21 L23 -31 Z', 'wk-cap'), sv('rect', { x: 13.8, y: -31, width: 8.4, height: 11, 'class': 'wk-pane' }), p('M18 -29 C20.6 -25.6 20.4 -22 18 -21.4 C15.6 -22 15.4 -25.6 18 -29 Z', 'wk-fire'), p('M12.8 -20 H23.2 V-18 H12.8 Z', 'wk-cap')]);
			var body = sv('g', { 'class': 'wk-body' }, [tail, sv('g', { 'class': 'wk-halo' }, [p(coat, ''), p(hat, ''), sv('circle', { cx: 1.4, cy: -56, r: 5.4 })]), p(coat, 'wk-coat'), p('M-5.4 -50 C-9 -41 -13.6 -27 -15.6 -15.4 L-4.6 -12.6 C-4 -26 -2.6 -40 -0.6 -50 Z', 'wk-fold'), p('M5.6 -50 L1.6 -49 L3 -35 L7.4 -42.6 Z', 'wk-lapel'), sv('circle', { cx: 1.4, cy: -56, r: 5.4, 'class': 'wk-skin' }), p(hat, 'wk-hat'), p('M-4.8 -61.8 L7.2 -62.9 L6.6 -65.4 L-4.5 -64.4 Z', 'wk-sc'), p('M-6 -53 L7 -52.4 L7.4 -47.4 L-6.4 -46.8 Z', 'wk-sc'), lamp, p('M0.6 -46.6 L5.6 -47 L18.4 -40 L16.8 -35.8 L2 -39 Z', 'wk-arm'), sv('circle', { cx: 18, cy: -37.8, r: 2.1, 'class': 'wk-skin' })]);
			var pool = sv('g', { 'class': 'wk-pool' }, [sv('ellipse', { cx: 21, cy: 0, rx: 25, ry: 5.2, 'class': 'p2' }), sv('ellipse', { cx: 20, cy: 0, rx: 14, ry: 2.8, 'class': 'p1' })]), ray = p('M16 -19 L4 0 H42 L20.6 -19 Z', 'wk-ray'), turn = sv('g', { 'class': 'wk-turn' }, [pool, ray, hz, ha, Z.n, A.n, body]);
			G.glow = stage.appendChild(el('rz-glow')); G.man = stage.appendChild(el('rz-man', { role: 'slider', tabindex: '0', 'aria-label': o.label || 'Walk through the months', 'aria-valuemin': 0, 'aria-valuemax': G.n - 1, style: 'left:' + r1(-42 * S) + 'px;top:' + r1(-74 * S) + 'px;width:' + r1(84 * S) + 'px;height:' + r1(84 * S) + 'px' }, [sv('svg', { width: 84 * S, height: 84 * S, viewBox: '-42 -74 84 84', 'aria-hidden': 'true' }, [turn])]));
			G.man.addEventListener('keydown', keys);
			/* a leg as two bones: the hip, the knee, the ankle; ph 0 to 1 is one stride */
			var STRIDE = 9.5, last = null, ph = 0.16, dir = 1, slope = 0, easeIn = 0;
			function bone(L, H, ph, live) {
				ph -= Math.floor(ph); var fx, fy, tip; if (ph < 0.6) { fx = STRIDE * (1 - ph / 0.3); fy = 0; tip = ph > 0.46 ? (ph - 0.46) / 0.14 * 26 : ph < 0.08 ? -14 * (1 - ph / 0.08) : 0; } else { var q = (ph - 0.6) / 0.4, z = q * q * (3 - 2 * q); fx = STRIDE * (2 * z - 1); fy = -6.5 * Math.sin(q * Math.PI); tip = mix(26, -14, z); }
				fx *= live; fy *= live; tip *= live; fy += clamp(slope, -0.2, 0.62) * fx * dir; var hx = 0.2, hy = -25, ax = fx - 0.6, ay = fy - 3.4, dx = ax - hx, dy = ay - hy, d = Math.min(21.9, Math.hypot(dx, dy)), a = 11.4, b = 10.6, c = clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1), th = Math.atan2(dy, dx) - Math.acos(c), kx = hx + a * Math.cos(th), ky = hy + a * Math.sin(th);
				var dd = 'M' + pt(hx, hy) + ' L' + pt(kx, ky) + ' L' + pt(ax, ay); L.a.setAttribute('d', dd); H.setAttribute('d', dd); L.b.setAttribute('d', 'M-2.6 -1.6 L2.4 -1.6 C3.4 0.6 6 1.2 7 2 V3.4 H-2.8 Z'); L.b.setAttribute('transform', 'translate(' + pt(ax, ay) + ') rotate(' + r1(tip + Math.atan(clamp(slope, -0.2, 0.62)) * 57.3 * dir) + ')');
			}
			G.who = {
				light: function (d) { ray.style.opacity = pool.style.opacity = night ? 1 : r1(0.25 + 0.75 * d); },
				go: function (x, walks, sl) {
					var d = last == null ? 0 : x - last; last = x; slope = sl; pool.style.transform = 'rotate(' + r1(Math.atan(clamp(sl, -0.2, 0.62)) * 57.3 * dir) + 'deg)'; if (!walks) { if (!easeIn) bone(A, ha, 0.09, 0.5), bone(Z, hz, 0.49, 0.5); return; }
					if (Math.abs(d) > 0.3 && (d < 0 ? -1 : 1) !== dir) { dir = -dir; turn.style.transform = dir < 0 ? 'scaleX(-1)' : 'none'; } easeIn = Math.min(1, easeIn + 0.2); ph += Math.min(0.13, Math.abs(d) / S / (STRIDE / 0.3)); var s = Math.sin(ph * Math.PI * 4);
					bone(A, ha, ph, easeIn); bone(Z, hz, ph + 0.5, easeIn); body.style.transform = 'translateY(' + r1(-0.9 - 0.9 * s) + 'px) rotate(' + r1(2 + clamp(Math.abs(d) * 0.25, 0, 4)) + 'deg)'; tail.style.transform = 'rotate(' + r1(Math.sin(ph * Math.PI * 2) * 7 - 3 - clamp(Math.abs(d) * 0.8, 0, 12)) + 'deg)'; lamp.style.transform = 'rotate(' + r1(Math.sin(ph * Math.PI * 2 - 0.6) * 9 + clamp(Math.abs(d) * 0.7, 0, 14)) + 'deg)'; G.man.classList.add('go');
				},
				stand: function () { easeIn = 0; ph = 0.16; if (dir < 0) { dir = 1; turn.style.transform = 'none'; } bone(A, ha, 0.09, 0.5); bone(Z, hz, 0.49, 0.5); body.style.transform = tail.style.transform = lamp.style.transform = 'none'; G.man.classList.remove('go'); }
			}; G.who.stand();
		}

		/* ---- where things are now ---- */
		function limit() { return r.lifted ? G.own[r.lifted.id].end : G.t1; }
		r.x = function (m) { var s = lifting(), x = G.X(m); return s && G.own[s.id] ? mix(x, G.own[s.id].X(m), s.lift) : x; };
		function yOf(m) { var s = lifting(), y = stackY(m); return s && G.own[s.id] ? mix(y, G.B - G.at(s.v, m) * G.own[s.id].k * s.a * s.swell, s.lift) : y; }
		r.y = function (m) { return yOf(m) + G.off; };
		r.foot = function (id) { var m = (o.marks || []).filter(function (q) { return q.id === id; })[0], s = find(id), p; if (m) p = footOf(m); else if (s) p = footOf({ id: id, t: s.end == null ? G.t1 : s.end }); else p = { x: G.sh, y: G.B }; return { x: p.x, y: p.y + G.off }; };
		r.total = function (m) { m = m == null ? r.t : m; return o.sheets.reduce(function (a, s) { return a + G.at(s.v, m); }, 0); };
		r.end = function (id) { var s = find(id); return s ? s.end : null; };
		r.sun = function () { var d = day(); return { x: G.sx, y: orbY(d) + G.off, r: G.sr }; };
		function day() { var a = r.x(G.now); return clamp((r.x(pos) - a) / (G.sh - a || 1), 0, 1); }
		function orbY(d) { return G.B - G.sr * mix(1.05, -0.34, d); }
		function monthAt(x) { var a = G.t0, b = limit(), i; if (x <= r.x(a)) return a; if (x >= r.x(b)) return b; for (i = 0; i < 26; i++) { var c = (a + b) / 2; if (r.x(c) < x) a = c; else b = c; } return (a + b) / 2; }

		/* ---- one frame: everything put where it belongs, by transform and opacity ---- */
		var lastX = null;
		function paint() {
			if (!G || gone) return; var x = r.x(pos), y = yOf(pos), d = day(), s = lifting(), e = s ? s.lift : 0, walks = !!(tweens.walk || hand.busy || hand.down) && lastX !== pos && !calm(); lastX = pos;
			if (d !== G.day) { G.day = d; if (G.who) G.who.light(d); G.gold.style.opacity = r1(d * d * 40 + d * 60) / 100; G.orb.style.transform = 'translate3d(0,' + r1(orbY(d) - G.sr * 2) + 'px,0)'; G.lit.forEach(function (n, i) { n.style.opacity = 1 - clamp(i ? (d - 0.34) / 0.32 : d / 0.8, 0, 1); }); if (night) G.day1.style.opacity = clamp((d - 0.34) / 0.32, 0, 1); else G.day1.style.opacity = ''; G.warms = K.$$('.rz-warm', stage); G.warms.forEach(function (w) { w.style.opacity = r1(d * 100) / 100; }); G.cloud.style.transform = 'translate3d(' + r1(-d * 14 * (G.big ? 3 : 2)) + 'px,0,0)'; G.road.style.transform = 'scale(' + (0.7 + 0.3 * d).toFixed(3) + ',1)'; G.road.style.opacity = r1(7 + 3 * d) / 10; G.far.forEach(function (f) { f.style.transform = 'translate3d(' + r1(-d * f.dataset.slide * (G.big ? 6 : 3)) + 'px,0,0)'; }); G.gull.style.transform = 'translate3d(' + r1(G.W * mix(0.54, 0.63, d)) + 'px,' + r1(G.B - G.tall * mix(1.14, 1.06, d)) + 'px,0)'; }
			if (G.dirty) {
				G.dirty = false; G.order.forEach(function (q, j) { var p = pose(j), w = G.own[q.id]; q.node.style.transform = 'matrix(1,' + p[0].toFixed(5) + ',0,' + p[1].toFixed(4) + ',0,' + p[2].toFixed(2) + ')'; q.node.style.visibility = q.lift > 0 ? 'hidden' : ''; if (w) { w.node.style.visibility = q.lift > 0 ? '' : 'hidden'; w.ticks.style.opacity = r1(q.lift * 10) / 10; if (q.lift > 0) w.node.style.transform = ownPose(q, w); } });
				G.rest.style.opacity = r1((1 - 0.68 * e) * 100) / 100; G.rest.style.transform = e ? 'translate3d(0,' + r1(G.B * BACK * e) + 'px,0) scale(1,' + (1 - BACK * e).toFixed(4) + ')' : ''; G.ticks.style.opacity = G.fold.style.opacity = r1((1 - e) * 10) / 10; if (G.plan) G.plan.style.opacity = 1 - e;
				G.marks.forEach(function (q) { var f = footOf(q.m), mine = !s || q.m.id === s.id || !find(q.m.id); q.node.style.transform = 'translate3d(' + r1(f.x) + 'px,' + r1(f.y) + 'px,0)'; q.node.style.opacity = mine ? 1 : r1((1 - e) * 10) / 10; });
			}
			if (G.man) { var nx = Math.min(limit(), pos + 0.6), dx = r.x(nx) - x, sl = dx > 0.5 ? (yOf(nx) - y) / dx : 0; G.who.go(x, walks, sl); G.man.style.transform = 'translate3d(' + r1(x) + 'px,' + r1(y) + 'px,0)'; G.glow.style.transform = 'translate3d(' + r1(x + 18 * G.S) + 'px,' + r1(y - 4 * G.S) + 'px,0)'; }
			say('frame', r);
		}

		/* ---- the month the walker is in: at a loan's end its sheet lies down, once; going back it stands up again ---- */
		function done(s) { return s.end != null && Math.floor(pos + 1e-6) >= s.end; }
		function months(quiet, by) {
			var m = Math.floor(pos + 1e-6); if (m === went && !quiet) return; var was = went; went = m; r.t = m;
			G.order.forEach(function (s) { var now = done(s); if (now !== s.done) { s.done = now; if (!quiet) { delete manual[s.id]; if (o.auto !== false) fold(s, now); } } });
			G.marks.forEach(function (q) { var past = m >= q.m.t; if (past !== q.past) { q.past = past; q.node.classList.toggle('past', past); } });
			if (!quiet && m !== was) { face(); say('move', m, { by: by || 'go', owed: r.total(m) }); }
		}
		function face() { if (!G.man) return; var m = r.t, y = Math.floor(m / 12), t = o.say ? o.say(m) : ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][m - y * 12] + ' ' + y + (hidden ? '' : ', ' + K.pounds(r.total(m)) + ' left'); G.man.setAttribute('aria-valuenow', Math.round(G.idx(m))); G.man.setAttribute('aria-valuetext', t); }
		function fold(s, on, ms) { var a = s.a, to = on ? s.flat : 1; if (Math.abs(a - to) < 1e-4) return Promise.resolve(); return move('fold:' + s.id, ms == null ? (on ? 620 : 460) : ms, function (p) { s.a = Math.max(0.004, p >= 1 ? to : mix(a, to, on ? fall(p) : rise(p))); G.dirty = true; }); }
		r.fold = function (id, on, ms) { var s = find(id); if (!s) return Promise.resolve(); manual[id] = !!on; var p = fold(s, !!on, ms); if (!raf) paint(); return p; };

		/* ---- walking: to a month, by the finger, by the keys ---- */
		r.go = function (m, ms) {
			m = clamp(Math.round(m), G.t0, limit()); hand.off(); var a = r.x(pos), b = r.x(m), from = pos, by = r.by; if (Math.abs(from - m) < 1e-6 && !tweens.walk) return Promise.resolve(true); if (ms == null) ms = clamp(360 + Math.abs(b - a) * 0.9, 380, 900);
			return move('walk', ms, function (p) { pos = p >= 1 ? m : clamp(monthAt(mix(r.x(from), r.x(m), inout(p))), G.t0, limit()); months(false, by); }, function () { pos = m; months(false, by); if (G.who) G.who.stand(); if (calm() || !ms) paint(); });
		};
		function keys(e) { var d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 12, PageDown: -12 }[e.key], to = d ? r.t + d : e.key === 'Home' ? G.t0 : e.key === 'End' ? limit() : null; if (to == null) return; e.preventDefault(); r.by = 'key'; r.go(to, d ? 120 : 700); r.by = null; }
		/* under a finger: the walker catches up with it, then is where it is, on the same frame; let go, they step onto the nearest month */
		var hand = {
			down: null, x: 0, lag: 0, busy: false, off: function () { hand.busy = false; },
			run: function (now) { if (!hand.busy) return; var dt = Math.min(64, now - hand.at); hand.at = now; hand.lag *= Math.pow(0.978, dt); if (Math.abs(hand.lag) < 0.4) hand.lag = 0; pos = monthAt(hand.x + hand.lag); months(false, 'hand'); if (!hand.lag) hand.busy = false; }
		};
		function spot(e) { var b = stage.getBoundingClientRect(); return { x: (e.clientX - b.left) * (G.W / b.width || 1), y: (e.clientY - b.top) * (G.H / b.height || 1) }; }
		function markAt(p) { var best = null, far = 22; G.marks.forEach(function (q) { var f = footOf(q.m), dx = Math.abs(f.x + 6 - p.x), dy = p.y > f.y ? p.y - f.y : Math.max(0, f.y - 46 - p.y), d = Math.hypot(dx, dy); if (+q.node.style.opacity > 0.5 && d < far) { far = d; best = q.m; } }); return best; }
		function ours(p) { return p.y > yOf(monthAt(p.x)) - 26 || (G.man && Math.abs(p.x - r.x(pos)) < 26 && Math.abs(p.y - yOf(pos) + 28 * G.S) < 40 * G.S) || !!markAt(p); }
		function down(e) { if (gone || e.button || !G.man || e.target.closest('button,a,input,select,textarea,[data-keep]')) return; var p = spot(e); if (!ours(p)) return; hand.down = { id: e.pointerId, x: p.x, y: p.y, moved: false }; e.stopPropagation(); }
		function drag(e) {
			var d = hand.down; if (!d || e.pointerId !== d.id) return; e.stopPropagation(); var p = spot(e); if (!d.moved) { if (Math.abs(p.x - d.x) < 8) return; if (Math.abs(p.y - d.y) > Math.abs(p.x - d.x) * 1.4 && e.pointerType === 'touch') { hand.down = null; return; } d.moved = true; try { host.setPointerCapture(e.pointerId); } catch (q) { } if (tweens.walk) { tweens.walk.stop(); delete tweens.walk; } hand.lag = r.x(pos) - p.x; stage.classList.add('drag'); }
			hand.x = p.x; hand.at = hand.busy ? hand.at : performance.now(); hand.busy = true; if (calm()) hand.lag = 0; wake();
		}
		function drop(e) {
			var d = hand.down; if (!d || e.pointerId !== d.id) return; hand.down = null; e.stopPropagation(); stage.classList.remove('drag'); var p = spot(e);
			if (d.moved) { pos = monthAt(hand.x); hand.busy = false; var to = Math.round(pos); r.by = 'hand'; r.go(to, 180).then(function () { say('let', r.t); }); r.by = null; return; } if (e.type === 'pointercancel') return;
			var best = markAt(p);
			if (best) return say('mark', best.id, best); say('press', { id: r.hit(p.x, p.y + G.off), t: Math.round(monthAt(p.x)), x: p.x, y: p.y + G.off });
		}
		/* which loan is under a finger. A thick sheet is its own size; a thin one is never less than 24 px to a finger, as far as its neighbours leave it */
		r.hit = function (x, y) {
			y -= G.off; if (r.lifted) return r.lifted.id; var m = monthAt(x), h = 0, best = null, near = 1e9, up = G.B; G.order.forEach(function (s) { var a = G.at(s.v, m) * G.k * s.a; if (!(a > 0)) return; var c = G.B - h - a / 2, half = Math.max(12, a / 2), q = Math.abs(y - c) / half; h += a; up = c - a / 2; if (q < near + 1e-9) { near = q; best = s.id; } });
			return y > G.B + 6 || y < up - 24 ? null : best;
		};
		host.addEventListener('pointerdown', down, true); host.addEventListener('pointermove', drag, true); host.addEventListener('pointerup', drop, true); host.addEventListener('pointercancel', drop, true);

		/* ---- nearer: the loan's sheet comes out of the range and grows to its own mountain; the rest close up behind it and stand back ---- */
		function lift(id, ms) {
			var s = id == null ? null : find(id), all = []; ms = ms == null ? 640 : ms; r.lifted = null; if (s) { var w = ownOf(s); r.lifted = { id: s.id, times: hidden ? null : w.times }; G.ground.parentNode.insertBefore(w.node, G.ground); if (pos > w.end) pos = w.end; if (done(s) && ms) { r.by = 'lift'; all.push(r.go(G.now, ms)); r.by = null; } }
			G.order.forEach(function (q) { var a = q.lift, to = q === s ? 1 : 0; if (a !== to) all.push(move('lift:' + q.id, ms, function (p) { q.lift = p >= 1 ? to : mix(a, to, soft(p)); q.swell = to && p < 1 ? 1 + 0.05 * Math.sin(clamp((p - 0.5) / 0.5, 0, 1) * Math.PI) : 1; G.dirty = true; })); }); stage.classList.toggle('near', !!s); if (!raf) paint(); return Promise.all(all);
		}
		r.lift = function (id, ms) { return lift(id, ms); };

		/* ---- the arrival: a pop-up book opens. The mountain stands up off the page, the loans unfold on its back one after another with the walker riding on top, the flags go up ---- */
		r.play = function () {
			if (calm() || gone) return Promise.resolve(); var L = G.order, each = L.length > 9 ? 360 / (L.length - 1) : 42, to = L.map(function (s) { return s.a; });
			G.marks.forEach(function (q, i) { var c = q.node.querySelector('.mk-c'); K.play(c || q.node, c ? [{ transform: 'scaleX(0.02) skewY(-14deg)' }, { transform: 'scaleX(0.7) skewY(14deg)', offset: 0.6 }, {}] : [{ opacity: 0 }, {}], 320, { delay: 470 + Math.min(i, 9) * 36, easing: 'ease-out' }); });
			return Promise.all(L.map(function (s, j) { s.a = Math.min(to[j], s.flat * 0.5); var from = s.a, wait = j ? 150 + j * each : 0, long = j ? 340 : 560, all = wait + long; return move('fold:' + s.id, all, function (p) { s.a = p >= 1 ? to[j] : mix(from, to[j], rise((p * all - wait) / long)); G.dirty = true; }); }));
		};

		r.hide = function (on) { if (hidden === !!on) return; hidden = !!on; still(); build(); };
		r.dark = function (on) { night = !!on; stage.classList.toggle('dk', night); stage.classList.toggle('t-dark', night); stage.classList.toggle('t-light', !night); if (G) { G.day = null; paint(); } };
		function still() { Object.keys(tweens).forEach(function (k) { var w = tweens[k]; delete tweens[k]; w.step(1); w.done(); }); }
		r.fit = function (more) { if (gone) return; if (more) Object.assign(o, more); else if (G && G.W === host.clientWidth && G.H === Math.round(o.height || host.clientHeight || 400) && G.off === Math.max(0, host.clientHeight - G.H)) return; still(); build(); };
		r.set = function (more) { r.fit(more || {}); };
		r.free = function () { gone = true; if (raf) cancelAnimationFrame(raf); watch.disconnect(); removeEventListener('hashchange', theme); host.removeEventListener('pointerdown', down, true); host.removeEventListener('pointermove', drag, true); host.removeEventListener('pointerup', drop, true); host.removeEventListener('pointercancel', drop, true); if (stage) stage.remove(); ears = {}; };
		function theme() { if (o.night == null) r.dark(root.classList.contains('t-dark')); } addEventListener('hashchange', theme);
		build(); r.shore = { get x() { return G.sh; }, get y() { return G.B + G.off; } }; r.ground = { get y() { return G.B + G.off; }, get h() { return G.land; } };
		var watch = new ResizeObserver(function () { if (!gone && host.clientWidth) r.fit(); }); watch.observe(host);
		if (o.play !== false) { var seen = host.getBoundingClientRect(); if (seen.bottom > 0 && seen.top < innerHeight * 0.8) r.play(); else K.seen(host, r.play); if (K.onPlay) K.onPlay(function () { if (!gone) r.play(); }); }
		return r;
	};

	/* ---------- a range in small, still, for a card or a row: to a given scale (o.most pounds are its full height), so that several can be compared.
	   It stands on whatever it is laid on: no sky and no ground of its own. o: sheets, t, width, height, most, sun, hidden ---------- */
	window.Ridge.small = function (o) {
		var w = o.width, h = o.height, B = h, n = o.t.length, t = o.t, uid = 'rzs' + ++ids, defs = sv('defs'), svg = sv('svg', { width: w, height: h, viewBox: '0 0 ' + w + ' ' + h, preserveAspectRatio: 'none', 'class': 'rz-small', 'aria-hidden': 'true' }, [defs]), sheets = o.hidden ? even(o.sheets, 100) : o.sheets;
		var sum = t.map(function (_, i) { return sheets.reduce(function (a, s) { return a + s.v[i]; }, 0); }), most = o.hidden ? 100 / 0.7 : o.most || Math.max.apply(null, sum) || 1, rs = o.sun === false ? 0 : Math.min(h * 0.24, 20), r = w - (rs ? rs * 1.9 + 4 : 2), X = function (m) { return r * (m - t[0]) / (t[n - 1] - t[0] || 1); }, Y = function (v) { return B - Math.max(v > 0 ? 3 : 0, v / most * (h - 4)); }, last = 0; sum.forEach(function (v, i) { if (v > 0) last = i; }); last = Math.min(n - 1, last + 1);
		if (rs) { var sx = X(t[last]) + rs * 0.5; svg.appendChild(sv('circle', { cx: r1(sx), cy: B, r: r1(rs * 1.45), 'class': 'o-b' })); svg.appendChild(sv('circle', { cx: r1(sx), cy: B, r: r1(rs), 'class': 'o-a' })); }
		svg.appendChild(sv('path', { d: 'M' + pt(X(t[last]), B - 0.8) + ' H' + w, 'class': 'sm-l' }));
		var under = t.map(function () { return 0; }); sheets.forEach(function (s, k) {
			var up = '', low = '', i, l = 0; s.v.forEach(function (v, q) { if (v > 0) l = q; }); l = Math.min(n - 1, l + 1); for (i = 0; i <= l; i++) { up += (i ? ' L' : 'M') + pt(X(t[i]), Y(under[i] + s.v[i])); low = ' L' + pt(X(t[i]), Y(under[i])) + low; }
			var g = sv('g', { style: dye(s.tone, s.nth) }), pat = pattern(defs, s.nth); g.appendChild(sv('path', { d: up + low + ' Z', 'class': 'sh-f' })); if (pat && k) g.appendChild(sv('path', { d: up + low + ' Z', fill: pat }));
			var hh = B - Y(s.v[0]); if (!k && hh > 10) { var id = uid + 'c'; defs.appendChild(sv('clipPath', { id: id }, [sv('path', { d: up + low + ' Z' })])); g.appendChild(sv('g', { 'clip-path': 'url(#' + id + ')' }, [range({ x0: 0, x1: X(t[l]), cliff: s.v[l - 1] > s.v[0] * 0.3, B: B, lay: h < 64 || hh < 40 ? 'foot' : 'small', seed: seedOf(s.id), snow: hh > 60 ? B - hh * 0.6 : 0, pines: hh > 60 ? 8 : 0, top: function (x) { for (var i = 1; i < l && X(t[i]) < x; i++); var a = X(t[i - 1]), b = X(t[i]); return Y(mix(s.v[i - 1], s.v[i], clamp((x - a) / (b - a || 1), 0, 1))); } })])); }
			g.appendChild(sv('path', { d: up, 'class': 'sh-e' })); svg.appendChild(g); under = under.map(function (u, q) { return u + s.v[q]; });
		}); return svg;
	};
})();
