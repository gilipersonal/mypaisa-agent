/* MA-501, option 1a, The climb: land that rises to today. Climb(o) draws one record's value as cut paper, from the first day on record at the left to today at the right (or to its last
   day, where its own terms fix it), with a walker who goes along it from date to date. It is ../MA-496/1d/ridge.js turned the other way up: the paper, the hills inside it, the walker
   and the colours (ridge.css) are that one's; the land, its cut face, the uncut paper ahead, the chain and the unrolling are this one's.
   Every height is a figure, from zero, on one scale: y = B - v * k. Between two dates the paper is one straight fold (pts) or a step (step: true): nothing in between is claimed.

   Climb({ host, tone, t0, t1, now, rest, stops: [{ id, x }], sheets: [{ id, css, pts: [[x, v]], step, inner, from, to }], ghost: { pts, base }, marks: [{ id, x, kind, css }], fit(W, H, big), say(id), label, hidden })
     x is a month with its day as a fraction (F.story's x). sheets: the back one first, each drawn from the ground up; from: the x it starts at; torn: what was there before is not on record
     A record with one figure is one step: one: { at(), say(v), go(by) } makes the walker's slider say two things instead of dates, and heap: { v, css, things } is paper that
     can be laid on top of the step, c.heap(0..1), until all of it is v high, with the things standing on it
   c.go(id, ms) c.step(by) c.play(ms) c.X(x) c.Y(v) c.top(x) c.at c.box c.chain(ax, ay, bx, by, slack) c.day(d) c.fit(more) c.on('move' | 'frame' | 'press' | 'let', f) */
(function () {
	'use strict';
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

	function inout(p) { return p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2; }
	/* up: a page of a pop-up book, over by a little, then still */
	function rise(p) { p = clamp(p, 0, 1); return p < 0.62 ? 1.06 * (1 - Math.pow(1 - p / 0.62, 2.6)) : 1 + 0.03 * (1 + Math.cos((p - 0.62) / 0.38 * Math.PI)); }
	function soft(p) { var q = p * p * (3 - 2 * p); return 1 - Math.pow(1 - q, 1.7); }


	window.Climb = function (o) {
		var host = o.host, ears = {}, G = null, stage = null, pos = null, gone = false, tweens = {}, raf = 0, night = root.classList.contains('t-dark'), lastX = null, hand = { down: null, busy: false }, light = 0;
		var c = { at: o.rest, on: function (k, f) { (ears[k] = ears[k] || []).push(f); return c; } };
		function say(k, a, b) { (ears[k] || []).forEach(function (f) { f(a, b); }); }
		function calm() { return K.reduced(); }
		function stopOf(id) { return o.stops.filter(function (s) { return s.id === id; })[0]; }

		/* ---- one clock: a new move of the same name starts from where it is ---- */
		function move(key, ms, step, done) { var was = tweens[key]; if (was) was.stop(); if (calm() || !ms) { delete tweens[key]; step(1); if (done) done(); if (!raf) paint(); return Promise.resolve(true); } return new Promise(function (ok) { tweens[key] = { at: null, ms: ms, step: step, done: function () { if (done) done(); ok(true); }, stop: function () { ok(false); } }; wake(); }); }
		function wake() { if (!raf && !gone) raf = requestAnimationFrame(tick); }
		function tick(now) {
			raf = 0; if (gone) return; var ends = []; Object.keys(tweens).forEach(function (k) { var w = tweens[k]; if (w.at == null) w.at = now; var p = clamp((now - w.at) / w.ms, 0, 1); w.step(p); if (p >= 1 && tweens[k] === w) { delete tweens[k]; ends.push(w); } });
			if (hand.busy) follow(); ends.forEach(function (w) { w.done(); }); paint(); if (Object.keys(tweens).length || hand.busy) wake();
		}
		c.move = move;

		/* ---- the figures as heights ---- */
		function valueOf(s, x) { var p = s.pts, n = p.length, i; if (x <= p[0][0]) return p[0][1]; if (x >= p[n - 1][0]) return p[n - 1][1]; for (i = 1; i < n; i++) if (x < p[i][0]) { if (s.step) return p[i - 1][1]; return mix(p[i - 1][1], p[i][1], (x - p[i - 1][0]) / (p[i][0] - p[i - 1][0] || 1)); } return p[n - 1][1]; }
		function total(x) { if (o.heap) return Math.max(G.sheets[0].pts[0][1], G.hv - (1 - G.hp) * G.deep / G.k); return G.ghost && x > o.now ? valueOf(G.ghost, x) : valueOf(G.sheets[0], x); }

		function build() {
			if (stage) stage.remove(); var W = Math.max(1, host.clientWidth), H = Math.max(1, host.clientHeight), big = W >= 700, f = o.fit(W, H, big), B = H - f.ground, S = f.walker || (big ? 0.86 : 0.66);
			var sheets = o.sheets, ghost = o.ghost, hp = G ? G.hp : 0;
			/* hidden: the land is level and its sheets are as thick as each other: only the dates are true */
			if (o.hidden) { sheets = sheets.map(function (s, i) { var v = o.heap ? 40 : 80 * (sheets.length - i) / sheets.length; return Object.assign({}, s, { step: false, pts: [[s.pts[0][0], v], [s.pts[s.pts.length - 1][0], v]] }); }); if (ghost) ghost = { step: false, base: 40, pts: [[ghost.pts[0][0], 80], [ghost.pts[ghost.pts.length - 1][0], 80]] }; }
			var most = 0; sheets.concat(ghost ? [ghost] : []).forEach(function (s) { s.pts.forEach(function (p) { most = Math.max(most, p[1]); }); }); if (o.heap) most = Math.max(most, o.heap.v); if (o.hidden) most = 100;
			G = { W: W, H: H, B: B, S: S, big: big, x0: f.left, x1: f.edge, tall: f.tall, k: f.tall / (most || 1), uid: 'cl' + ++ids, sheets: sheets, ghost: ghost, f: f, land: f.ground, hp: hp || 0, hv: o.heap ? o.hidden ? 80 : o.heap.v : 0 };
			G.X = function (x) { return G.x0 + (G.x1 - G.x0) * clamp((x - o.t0) / (o.t1 - o.t0 || 1), -0.2, 1); }; G.Y = function (v) { return B - v * G.k; };
			if (pos == null) pos = stopOf(o.rest).x;
			stage = el('rz climb' + (big ? ' big' : '') + (night ? ' dk t-dark' : ' t-light'), { style: 'height:' + H + 'px;--c:' + tone(o.tone) + (o.tone === 'c1' || o.tone === 'c4' ? ';--dim:var(--dim-w)' : '') + ';--own:' + tone(o.tone) }); G.box = { width: W, height: H, viewBox: '0 0 ' + W + ' ' + H, 'aria-hidden': 'true' }; host.insertBefore(stage, host.firstChild);
			scenery(); G.roll = stage.appendChild(el('cl-roll')); if (ghost) uncut(ghost); if (o.heap) pile(); land(); ground(); G.marks = o.marks.map(flag); links(); person(); G.day = null; G.try_ = null; paint(); face();
			c.box = { W: W, H: H, B: B, x0: G.x0, x1: G.x1, k: G.k, big: big, S: S }; c.stage = stage;
		}
		function tone(t) { return 'var(--z' + t[1] + ')'; }
		function layer(cls, kids, into) { return (into || stage).appendChild(sv('svg', Object.assign({}, G.box, { 'class': cls }), kids)); }

		/* ---- the sky and what stands for nothing: noon, the gold of a first or a last light over it, two pale ranges, cloud, the sea and the sun's road ---- */
		function scenery() {
			var W = G.W, H = G.H, B = G.B, big = G.big, sr = (G.sr = G.f.sun || (big ? 58 : 34)), sx = (G.sx = G.f.sunx), id = G.uid, R = dice(seedOf('air' + o.tone));
			function rings(cls, list, edge) { var g = sv('g', { 'class': cls }, [sv('rect', { width: W, height: B + 2, 'class': 'sk', style: '--p:0%' })]); list.filter(function (q) { return q * sr < Math.max(sx, W - sx) + 120; }).reverse().forEach(function (q, i, all) { var p = (i + 1) / all.length, two = p > 0.55, rr = r1(q * sr); g.appendChild(sv('circle', { cx: r1(sx), cy: B, r: rr + 3, 'class': 'sk-sh' })); g.appendChild(sv('circle', { cx: r1(sx), cy: B, r: rr, 'class': 'sk' + (two ? ' two' : '') + (edge ? '' : ' thin'), style: '--p:' + r1(two ? (p - 0.55) / 0.45 * 100 : p / 0.55 * 100) + '%' })); }); return g; }
			var sizes = [2.1, 3.5, 5.4, 8, 11.6, 16.6]; layer('rz-noon', [rings('noon', sizes), stars()]); G.gold = layer('rz-gold', [rings('gold', sizes, 1)]);
			function stars() { var g = sv('g', { 'class': 'stars' }), i; for (i = 0; i < (big ? 30 : 16); i++) g.appendChild(sv('circle', { cx: r1(W * R()), cy: r1(8 + B * 0.5 * R()), r: r1(0.7 + R() * 0.9) })); return g; }
			G.far = [[0.7, 1.2, 'a', 5], [0.46, 0.9, 'b', 9]].map(function (q) { return stage.appendChild(hills(q)); }); G.cloud = stage.appendChild(clouds());
			G.orb = sv('svg', { width: sr * 4, height: sr * 4, viewBox: '-2 -2 4 4', 'class': 'rz-orb', 'aria-hidden': 'true' }, [sv('circle', { r: 1.66, 'class': 'o-c' }), sv('g', { 'class': 'o-sun' }, [sv('circle', { r: 1.28, 'class': 'o-b' }), sv('circle', { r: 1, 'class': 'o-a' })]), sv('g', { 'class': 'o-noon' }, [sv('circle', { r: 1.28, 'class': 'o-n1' }), sv('circle', { r: 1, 'class': 'o-n0' })]), sv('g', { 'class': 'o-moon' }, [sv('circle', { r: 1, 'class': 'o-m0' }), sv('path', { d: 'M0.28 -0.96 A1 1 0 1 0 0.96 0.28 A0.86 0.86 0 1 1 0.28 -0.96 Z', 'class': 'o-m1' })])]);
			G.orb.style.left = r1(sx - sr * 2) + 'px'; stage.appendChild(el('rz-orbs', { style: 'height:' + B + 'px' }, [G.orb])); G.lit = K.$$('.o-moon, .o-noon', G.orb); G.day1 = G.orb.querySelector('.o-sun');
			G.gull = stage.appendChild(sv('svg', { width: 34, height: 16, viewBox: '0 0 34 16', 'class': 'rz-gull', 'aria-hidden': 'true' }, [sv('path', { d: 'M1 5 C6 1 11 2 16.4 9 C20 2.6 26 0.6 33 3.4 C27 3.8 22.4 6.6 18.4 13.4 L15.4 13.8 C12 8.2 7 5.4 1 5 Z' })]));
			/* far hills right across, lower towards the sea: pale enough that nobody reads a height in them */
			function hills(q) {
				var over = 70, w = W + over * 2, RR = dice(seedOf('far' + q[2] + o.tone) + 3), x = -20, pts = [[-20, B]], up = true, faces = [], end = over + G.x1 + (big ? 210 : 90);
				function env(x) { return Math.max(0, 1 - Math.pow(Math.max(0, x) / end, 3.2)) * (0.72 + 0.28 * Math.sin(x / w * 5 + q[3])); }
				while (x < end) { var h = Math.min(f0(), 230) * q[0] * env(x) * (up ? 0.72 + 0.28 * RR() : 0.4 + 0.16 * RR()); pts.push([x, B - Math.max(1, h)]); up = !up; x += (big ? 84 : 58) * q[1] * (0.6 + 0.8 * RR()); } pts.push([end + 30, B]);
				for (var i = 1; i < pts.length - 1; i += 2) { var p = pts[i], v = pts[i + 1], ht = B - p[1], dx = v[0] - p[0]; faces.push(poly([p, v, [v[0] + dx * 0.25, B], [p[0] + dx * 0.05, B], [p[0] + dx * 0.24, p[1] + ht * 0.62], [p[0] - dx * 0.08, p[1] + ht * 0.36], [p[0] + dx * 0.14, p[1] + ht * 0.16]])); }
				var d = poly(pts), gid = id + 'h' + q[2], th = r1(f0() * q[0] * 0.8); return sv('svg', { width: w, height: B, viewBox: '0 0 ' + w + ' ' + B, 'class': 'rz-far ' + q[2], 'aria-hidden': 'true', 'data-slide': q[3], style: 'left:' + -over + 'px' }, [sv('defs', {}, [sv('linearGradient', { id: gid, x1: 0, y1: 0, x2: 0, y2: 1 }, [sv('stop', { offset: 0, 'class': 'hz0' }), sv('stop', { offset: 1, 'class': 'hz1' })])]), sv('path', { d: d, 'class': 'f-f' }), sv('path', { d: faces.join(' '), 'class': 'f-l' }), sv('path', { d: d, 'class': 'f-e' }), sv('rect', { x: 0, y: B - th, width: w, height: th, fill: 'url(#' + gid + ')' })]);
			}
			function f0() { return G.f.hills || G.tall * 1.12; }
			function clouds() { function strip(x, y, w, t) { return 'M' + pt(x, y) + ' h' + r1(w) + ' a' + t + ' ' + t + ' 0 0 1 0 ' + 2 * t + ' h' + r1(-w) + ' a' + t + ' ' + t + ' 0 0 1 0 ' + -2 * t + ' Z '; } var u0 = big ? 1 : 0.6, d = ''; (G.f.clouds || [[0.2, 0.36, 118], [0.4, 0.2, 86]]).forEach(function (q) { var x = q[0] * W, y = B * q[1], u = 7 * u0; d += strip(x, y, q[2] * 0.5 * u0, u) + strip(x - 34 * u0, y + 2 * u - 1, q[2] * u0, u) + strip(x + 22 * u0, y + 4 * u - 2, q[2] * 0.62 * u0, u); }); return sv('svg', { width: W + 80, height: B, viewBox: '0 0 ' + (W + 80) + ' ' + B, 'class': 'rz-cloud', 'aria-hidden': 'true', 'data-slide': 14 }, [sv('path', { d: d })]); }
			function scallop(yy, w, off) { var d = 'M' + pt(-off, yy), x = -off; while (x < W + w) { d += ' q' + w / 2 + ' ' + r1(-w / 4.4) + ' ' + w + ' 0'; x += w; } return d + ' V' + (H + 4) + ' H' + -off + ' Z'; }
			var deep = H - B, from = Math.max(0, Math.floor(G.x1 - 40)), wsv = sv('svg', { width: W - from, height: deep, viewBox: from + ' ' + B + ' ' + (W - from) + ' ' + deep, 'class': 'rz-sea', 'aria-hidden': 'true', style: 'left:' + from + 'px;top:' + B + 'px' }, [sv('rect', { x: from, y: B, width: W - from, height: deep, 'class': 'w0' })]);
			[[0.24, 24, 5], [0.5, 30, 16], [0.78, 36, 2]].forEach(function (q, i) { wsv.appendChild(sv('path', { d: scallop(B + G.land * q[0], q[1], q[2]), 'class': 'w' + (i + 1) })); }); stage.appendChild(wsv);
			var road = sv('svg', { width: sr * 3, height: deep, viewBox: r1(-sr * 1.5) + ' 0 ' + r1(sr * 3) + ' ' + deep, 'class': 'rz-road', 'aria-hidden': 'true', style: 'left:' + r1(sx - sr * 1.5) + 'px;top:' + B + 'px' }), y = 3, i = 0; while (y < deep - 3) { var ww = sr * (1.5 - 0.95 * Math.min(1, y / G.land) + 0.34 * (R() - 0.5)), sx2 = (R() - 0.5) * sr * 0.4 * Math.min(1, y / 18); road.appendChild(sv('rect', { x: r1(sx2 - ww / 2), y: r1(y), width: r1(ww), height: 2.6, rx: 1.3 })); y += 6.4 + i * 0.9; i++; } G.road = stage.appendChild(road);
		}

		/* ---- the edge of a sheet, from its first day to its last: one straight fold between two dates, or a step on the day ---- */
		function edge(s, a, b) { var p = [[a, valueOf(s, a)]], i; s.pts.forEach(function (q, i) { if (q[0] <= a || q[0] >= b) return; if (s.step) p.push([q[0], s.pts[i - 1] ? s.pts[i - 1][1] : q[1]]); p.push(q); }); p.push([b, s.step ? valueOf(s, b - 1e-6) : valueOf(s, b)]); return p.map(function (q) { return [G.X(q[0]), G.Y(q[1])]; }); }
		function blur(defs, by) { var id = G.uid + 'b' + ++ids; defs.appendChild(sv('filter', { id: id, filterUnits: 'userSpaceOnUse', x: -20, y: 0, width: G.W + 40, height: G.H, 'color-interpolation-filters': 'sRGB' }, [sv('feGaussianBlur', { stdDeviation: by })])); return 'url(#' + id + ')'; }
		function land() {
			var defs = sv('defs'), svg = layer('cl-land', [defs], G.roll), B = G.B, base = G.sheets[0], e0 = edge(base, base.from == null ? o.t0 : base.from, Math.min(o.now, o.t1)), hold = [], rims = [], rim = svg.appendChild(sv('g'));
			G.sheets.forEach(function (s, j) {
				var a = s.from == null ? o.t0 : s.from, b = s.to == null ? Math.min(o.now, o.t1) : s.to, pts = edge(s, a, b), up = 'M' + pts.map(function (p) { return pt(p[0], p[1]); }).join(' L'), xa = pts[0][0], xb = pts[pts.length - 1][0], body = up + ' V' + B + ' H' + r1(xa) + ' Z', g = sv('g', Object.assign({ 'class': 'cl-sh', style: '--c:' + s.css, 'data-sheet': s.id }, j ? { 'clip-path': 'url(#' + G.uid + 'c0)' } : {})), id = G.uid + 'c' + j, h = B - Math.min.apply(null, pts.map(function (p) { return p[1]; }));
				if (b >= Math.min(o.now, o.t1)) { rims.push([body, s.css]); }
				if (s.torn) { torn(s, pts, h, g, defs, id); hold.push(g); svg.appendChild(g); return; }
				defs.appendChild(sv('clipPath', { id: id }, [sv('path', { d: body })]));
				/* paper lying on paper: a soft shade along the front sheet's edge, on the one behind */
				if (j) g.appendChild(sv('path', { d: up + ' V' + B, 'class': 'sh-s', filter: blur(defs, 4) }));
				g.appendChild(sv('path', { d: body, 'class': 'sh-f' }));
				if (s.inner) {
					var gm = G.uid + 'm' + j; defs.appendChild(sv('linearGradient', { id: gm, gradientUnits: 'userSpaceOnUse', x1: 0, y1: r1(B - h * 0.7), x2: 0, y2: B }, [sv('stop', { offset: 0, 'class': 'ms0' }), sv('stop', { offset: 1, 'class': 'ms1' })])); var k = 1;
					g.appendChild(sv('g', { 'clip-path': 'url(#' + id + ')' }, [range({ x0: xa, x1: xb + 60, cliff: true, B: B, lay: G.big && h > 90 ? 'big' : 'small', seed: seedOf(o.seed || s.id), snow: s.snow === false ? 0 : h > 60 ? B - h * 0.58 : 0, pines: h > 50 ? (G.big ? 13 : 9) : 0, blur: blur(defs, 5), mist: 'url(#' + gm + ')', top: function (x) { x = clamp(x, xa, xb); while (k > 1 && x < pts[k - 1][0]) k--; while (k < pts.length - 1 && x > pts[k][0]) k++; var p = pts[k - 1], q = pts[k]; return mix(p[1], q[1], q[0] > p[0] ? clamp((x - p[0]) / (q[0] - p[0]), 0, 1) : 1); } })]));
				} else g.appendChild(sv('path', { d: up, 'class': 'sh-t', 'clip-path': 'url(#' + id + ')' }));
				g.appendChild(sv('path', { d: 'M' + pt(xa, B) + ' L' + up.slice(1) + (b >= Math.min(o.now, o.t1) ? ' V' + B : ''), 'class': 'sh-e' })); hold.push(g); svg.appendChild(g);
			});
			[[9, 'cl-u2'], [4.5, 'cl-u1']].forEach(function (q) { rims.forEach(function (r) { rim.appendChild(sv('path', { d: r[0], 'class': q[1], style: '--c:' + r[1], transform: 'translate(' + q[0] + ' 0)' })); }); });
			G.paper = hold; G.svg = svg;
			/* the walked way: footprints, left and right, up to the newest date on record */
			var feet = sv('g', { 'class': 'feet' }), x = G.x0 + 9, end = G.X(stopOf(o.rest).x) - 9, n = 0; while (x < end) { var y0 = topAt(x), y1 = topAt(x + 3); if (Math.abs(y1 - y0) < 4) feet.appendChild(sv('ellipse', { rx: G.big ? 2.4 : 1.8, ry: G.big ? 1.15 : 0.95, transform: 'translate(' + pt(x, y0 + (n % 2 ? 7.5 : 4.6)) + ') rotate(' + r1(Math.atan2(y1 - y0, 3) * 57.3) + ')' })); x += G.big ? 11 : 8; n++; } svg.appendChild(feet);
		}
		/* a sheet whose past is not on record: its left edge is torn, not cut, and the ground before it says nothing of it */
		function torn(s, pts, h, g, defs, id) {
			var R = dice(seedOf('torn' + o.seed)), y0 = pts[0][1], xa = pts[0][0], xb = pts[pts.length - 1][0], B = G.B, w = xb - xa, n = Math.max(5, Math.round(h / 11)), i, e = [], q = []; for (i = 0; i <= n; i++) { var x = xa + w * (0.1 + 0.16 * (i % 2) + 0.16 * R()); e.push([x, mix(y0, B, i / n)]); q.push([x - 2.5 - 3.5 * R(), mix(y0, B, i / n)]); }
			var body = 'M' + pt(xb, y0) + ' L' + e.map(function (c) { return pt(c[0], c[1]); }).join(' L') + ' L' + pt(xb, B) + ' Z', rim = 'M' + pt(xb, y0) + ' L' + q.map(function (c) { return pt(c[0], c[1]); }).join(' L') + ' L' + pt(xb, B) + ' Z'; defs.appendChild(sv('clipPath', { id: id }, [sv('path', { d: body })]));
			g.appendChild(sv('path', { d: rim, 'class': 'sh-s', filter: blur(defs, 4) })); g.appendChild(sv('path', { d: rim, 'class': 'tn-r' })); g.appendChild(sv('path', { d: body, 'class': 'sh-f' }));
			/* a few broad facets, so that it is the same stone as the land */
			var f = sv('g', { 'clip-path': 'url(#' + id + ')' }), lay = [[0.0, 0.3, 'a'], [0.3, 0.58, 'b'], [0.58, 1, 'a']]; lay.forEach(function (k, j) { var a = mix(y0, B, k[0]), c = mix(y0, B, k[1]), m = xa + w * (0.45 + 0.2 * R()); f.appendChild(sv('path', { d: poly([[xa - 4, mix(a, c, 0.5)], [m, a + (c - a) * 0.15], [xb + 4, mix(a, c, 0.62)], [xb + 4, c + 6], [xa - 4, c + 2]]), 'class': 'tn-' + k[2] })); f.appendChild(sv('path', { d: poly([[m, a + (c - a) * 0.15], [xb + 4, mix(a, c, 0.62)], [xb + 4, c + 6], [m + w * 0.06, c]]), 'class': 'tn-l' })); }); g.appendChild(f);
			g.appendChild(sv('path', { d: 'M' + pt(e[0][0], y0) + ' L' + pt(xb, y0) + ' V' + B, 'class': 'sh-e' }));
		}
		/* more of the same money, laid on the one step there is: it comes up from behind it, and what stands on it with it */
		function pile() {
			var B = G.B, y = G.Y(G.hv), y1 = G.Y(G.sheets[0].pts[0][1]), a = G.x0, b = G.x1, h = B - y, gm = G.uid + 'hm', id = G.uid + 'hc', top = o.heap.things ? o.heap.things() : [], w = Math.min(G.big ? 92 : 58, (b - a) * 0.8 / Math.max(1, top.length)), defs = sv('defs', {}, [sv('clipPath', { id: id }, [sv('rect', { x: a, y: y, width: b - a, height: h })]), sv('linearGradient', { id: gm, gradientUnits: 'userSpaceOnUse', x1: 0, y1: r1(B - h * 0.7), x2: 0, y2: B }, [sv('stop', { offset: 0, 'class': 'ms0' }), sv('stop', { offset: 1, 'class': 'ms1' })])]);
			G.deep = y1 - y + (G.big ? 96 : 62); G.wish = layer('cl-wish', [sv('path', { d: 'M' + pt(a, y1) + ' V' + r1(y) + ' H' + r1(b) + ' V' + r1(y1), 'class': 'h' }), sv('path', { d: 'M' + pt(a, y1) + ' V' + r1(y) + ' H' + r1(b) + ' V' + r1(y1) })], G.roll);
			var inn = el('cl-pile', { style: '--c:' + o.heap.css }, [sv('svg', Object.assign({}, G.box, {}), [defs, sv('rect', { x: b, y: y, width: 9, height: h, 'class': 'cl-u2' }), sv('rect', { x: b, y: y, width: 4.5, height: h, 'class': 'cl-u1' }), sv('rect', { x: a, y: y, width: b - a, height: h, 'class': 'sh-f' }), sv('g', { 'clip-path': 'url(#' + id + ')' }, [range({ x0: a, x1: b + 60, cliff: true, B: B, lay: G.big && h > 90 ? 'big' : 'small', seed: seedOf('pile' + o.seed), snow: 0, pines: 0, blur: blur(defs, 5), mist: 'url(#' + gm + ')', top: function () { return y; } })]), sv('path', { d: 'M' + pt(a, B) + ' V' + r1(y) + ' H' + r1(b) + ' V' + B, 'class': 'sh-e' })])]);
			top.forEach(function (n, i) { var x = a + (b - a) * (0.06 + 0.72 * (i + 0.5) / top.length) - w / 2; n.style.cssText = 'position:absolute;width:' + r1(w) + 'px;height:' + r1(w) + 'px;left:' + r1(x) + 'px;top:' + r1(y - w * 0.97) + 'px'; inn.appendChild(n); }); G.pile = inn; G.roll.appendChild(el('cl-heap', { style: 'height:' + B + 'px' }, [inn])); lift();
		}
		function lift() { if (!G.pile) return; G.pile.style.transform = 'translate3d(0,' + r1((1 - G.hp) * G.deep) + 'px,0)'; G.pile.style.visibility = G.hp < 0.005 ? 'hidden' : ''; G.wish.style.opacity = clamp(1 - G.hp * 2, 0, 1); }
		c.heap = function (p) { if (!G || !o.heap) return; G.hp = p; lift(); };

		/* what the terms fix but has not happened: the same steps on pale, uncut paper with a dashed edge */
		function uncut(g) {
			var pts = edge({ pts: g.pts, step: g.step }, o.now, o.t1), up = 'M' + pts.map(function (p) { return pt(p[0], p[1]); }).join(' L'), y = r1(G.Y(g.base)), a = pts[0][0], b = G.x1; var pid = G.uid + 'p', gm = G.uid + 'pm', h = G.B - y, soft = sv('defs', {}, [sv('clipPath', { id: pid }, [sv('rect', { x: r1(a), y: y, width: r1(b - a), height: r1(h) })]), sv('linearGradient', { id: gm, gradientUnits: 'userSpaceOnUse', x1: 0, y1: r1(G.B - h * 0.7), x2: 0, y2: G.B }, [sv('stop', { offset: 0, 'class': 'ms0' }), sv('stop', { offset: 1, 'class': 'ms1' })])]);
			G.plan = layer('cl-ghost', [soft, sv('path', { d: up + ' V' + G.B + ' H' + r1(a) + ' Z', 'class': 'gh-f' }), sv('path', { d: up + ' V' + y + ' H' + r1(a) + ' Z', 'class': 'cl-gh2' }), sv('g', { 'class': 'cl-pencil', 'clip-path': 'url(#' + pid + ')' }, [range({ x0: a - 30, x1: b + 40, cliff: true, B: G.B, lay: G.big && h > 90 ? 'big' : 'small', seed: seedOf('ahead' + o.seed), snow: G.B - h * 0.58, pines: G.big ? 13 : 9, blur: 'none', mist: 'url(#' + gm + ')', top: function () { return y; } })]), sv('path', { d: 'M' + pt(a, y) + ' H' + r1(b), 'class': 'cl-ghl' }), sv('path', { d: up + ' V' + G.B, 'class': 'gh-l' })], G.roll);
		}

		/* a try: the land's edge as it would be, in dashes, over the land as it is */
		c.sketch = function (pts, step) { if (!G) return; if (G.try_) G.try_.remove(); G.try_ = null; if (!pts || o.hidden) return; var p = edge({ pts: pts, step: step }, pts[0][0], pts[pts.length - 1][0]), d = 'M' + p.map(function (q) { return pt(q[0], q[1]); }).join(' L'); G.try_ = layer('cl-try', [sv('path', { d: d, 'class': 'h' }), sv('path', { d: d })]); };

		/* ---- the ground, at the height of nothing: plain paper, so that a year can be read on it. It stops at the shore ---- */
		function ground() {
			var B = G.B, H = G.H, gx = G.x1 + 7, q = H - B, edge = ' L' + pt(gx - 1, B) + ' q-7 7 -2 14 t-6 15 t-3 ' + r1(q - 29), body = 'M-2 ' + B + edge + ' L-2 ' + H + ' Z', id = G.uid + 'g', defs = sv('defs', {}, [sv('clipPath', { id: id }, [sv('path', { d: body })])]), dune = B + G.land * 0.8, d = '', y;
			G.ground = layer('rz-ground', [defs, sv('path', { d: body, 'class': 'gr-s', transform: 'translate(9 0)' }), sv('path', { d: body, 'class': 'gr-s', transform: 'translate(5 0)' }), sv('path', { d: body, 'class': 'gr-a' })]); G.ground.appendChild(sv('g', { 'clip-path': 'url(#' + id + ')' }, [sv('path', { d: 'M-4 ' + r1(dune + 3) + ' C' + pt(G.x1 * 0.2, dune - 9) + ' ' + pt(G.x1 * 0.36, dune + 9) + ' ' + pt(G.x1 * 0.56, dune + 1) + ' S' + pt(G.x1 * 0.86, dune - 6) + ' ' + pt(gx + 20, dune + 8) + ' V' + H + ' H-4 Z', 'class': 'gr-d' })])); G.ground.appendChild(sv('path', { d: 'M-2 ' + B + ' L' + pt(gx - 1, B), 'class': 'gr-e' }));
			if (o.one) d = 'M' + pt(G.X(stopOf(o.rest).x), B) + ' v8 '; else for (y = Math.ceil(o.t0 / 12); y * 12 <= o.t1; y++) d += 'M' + pt(G.X(y * 12), B) + ' v8 '; G.ground.appendChild(sv('path', { d: d, 'class': 'gr-t' }));
		}

		/* ---- marks ---- */
		function flag(m, i) {
			var S = G.big ? 1 : 0.82, n = sv('svg', { width: 60 * S, height: 72 * S, viewBox: '-14 -64 60 72', 'class': 'rz-mark ' + m.kind, 'aria-hidden': 'true', style: (m.css ? '--c:' + m.css + ';' : '') + 'left:' + r1(-14 * S) + 'px;top:' + r1(-64 * S) + 'px' });
			if (m.kind === 'peg') { n.appendChild(sv('path', { d: 'M0 2 V-9', 'class': 'mk-h' })); n.appendChild(sv('path', { d: 'M0 2 V-9', 'class': 'mk-p' })); }
			else { var y = -(m.tall || 34); n.appendChild(sv('path', { d: 'M0 2 V' + (y - 2), 'class': 'mk-h' })); n.appendChild(sv('path', { d: 'M0 2 V' + (y - 2), 'class': 'mk-p' })); n.appendChild(sv('g', { transform: 'translate(0 ' + y + ')' }, [sv('g', { 'class': 'mk-c' }, [sv('path', { d: 'M1 0 C6 -2.6 11 2.6 19 0 V12 C11 14.6 6 9.4 1 12 Z', 'class': 'mk-f' })])])); }
			stage.appendChild(n); return { m: m, node: n };
		}
		/* ---- a light chain: links face on and edge on, hung between two points ---- */
		function links() { var g = sv('g'), i, n = G.big ? 24 : 18; G.link = []; for (i = 0; i < n; i++) { var k = i % 2 ? sv('path', { d: 'M-4.200 0 H4.200', 'class': 'cl-k' }) : sv('ellipse', { rx: 5.4, ry: 3.3, 'class': 'cl-k o' }); g.appendChild(k); G.link.push(k); } G.ring = sv('g', { 'class': 'cl-ring' }, [sv('ellipse', { rx: 6.4, ry: 3.4, 'class': 'h' }), sv('ellipse', { rx: 6.4, ry: 3.4 })]); G.chain = layer('cl-chain', [G.ring, g]); }
		c.chain = function (ax, ay, bx, by, slack, drop) {
			if (!G) return; var n = G.link.length, u = G.big ? 1 : 0.8, len = 8.6 * u, far = Math.hypot(bx - ax, by - ay), sag = far * (slack || 0.2) + 6, pts = [], i, L = 0; for (i = 0; i <= 40; i++) { var t = i / 40; pts.push([ax + (bx - ax) * t, ay + (by - ay) * t + sag * 4 * t * (1 - t)]); if (i) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); }
			var many = Math.min(n, Math.max(2, Math.round(L / len))), gap = L / many, at = gap / 2, run = 0, j = 1; G.ring.setAttribute('transform', 'translate(' + pt(ax, ay) + ')');
			for (i = 0; i < n; i++) { var k = G.link[i]; if (i >= many) { k.setAttribute('visibility', 'hidden'); continue; } while (j < 40 && run + Math.hypot(pts[j][0] - pts[j - 1][0], pts[j][1] - pts[j - 1][1]) < at) { run += Math.hypot(pts[j][0] - pts[j - 1][0], pts[j][1] - pts[j - 1][1]); j++; } var p = pts[j - 1], q = pts[j], s = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, f = clamp((at - run) / s, 0, 1); k.setAttribute('visibility', 'visible'); k.setAttribute('transform', 'translate(' + pt(mix(p[0], q[0], f), mix(p[1], q[1], f)) + ') rotate(' + r1(Math.atan2(q[1] - p[1], q[0] - p[0]) * 57.3) + ') scale(' + r1(u * clamp(gap / len, 0.8, 1.5) * 100) / 100 + ')'); at += gap; }
			G.chain.style.opacity = drop == null ? 1 : drop;
		};

		function person() {
			var S = G.S, p = function (d, c) { return sv('path', { d: d, 'class': c }); }, coat = 'M-5.4 -50 C-9 -41 -13.6 -27 -15.6 -15.4 L-4.6 -12.6 L10.8 -15 C9.8 -27 8 -41 5.6 -50 Z', hat = 'M-9 -58.6 L12.2 -60.4 L11.4 -62.2 L7.2 -62.2 L5.4 -70.4 L-3.8 -69.4 L-4.8 -61.4 L-9.2 -60.4 Z';
			function leg(c) { var a = p('', 'wk-l ' + c), b = p('', 'wk-b ' + c); return { n: sv('g', {}, [a, b]), a: a, b: b }; }
			var A = leg(''), Z = leg('far'), ha = p('', 'wk-l wk-h'), hz = p('', 'wk-l wk-h'), tail = sv('g', { 'class': 'wk-tail' }, [p('M-4 -50.6 C-10 -51.6 -14 -47 -22 -49.4 L-20 -43.6 C-13.4 -42 -9.4 -45.6 -3.6 -45.8 Z', 'wk-sc')]);
			var lamp = sv('g', { 'class': 'wk-lamp' }, [p('M18 -37.6 V-33.4', 'wk-wire'), p('M13 -31 L15 -34 H21 L23 -31 Z', 'wk-cap'), sv('rect', { x: 13.8, y: -31, width: 8.4, height: 11, 'class': 'wk-pane' }), p('M18 -29 C20.6 -25.6 20.4 -22 18 -21.4 C15.6 -22 15.4 -25.6 18 -29 Z', 'wk-fire'), p('M12.8 -20 H23.2 V-18 H12.8 Z', 'wk-cap')]);
			var body = sv('g', { 'class': 'wk-body' }, [tail, sv('g', { 'class': 'wk-halo' }, [p(coat, ''), p(hat, ''), sv('circle', { cx: 1.4, cy: -56, r: 5.4 })]), p(coat, 'wk-coat'), p('M-5.4 -50 C-9 -41 -13.6 -27 -15.6 -15.4 L-4.6 -12.6 C-4 -26 -2.6 -40 -0.6 -50 Z', 'wk-fold'), p('M5.6 -50 L1.6 -49 L3 -35 L7.4 -42.6 Z', 'wk-lapel'), sv('circle', { cx: 1.4, cy: -56, r: 5.4, 'class': 'wk-skin' }), p(hat, 'wk-hat'), p('M-4.8 -61.8 L7.2 -62.9 L6.6 -65.4 L-4.5 -64.4 Z', 'wk-sc'), p('M-6 -53 L7 -52.4 L7.4 -47.4 L-6.4 -46.8 Z', 'wk-sc'), lamp, p('M0.6 -46.6 L5.6 -47 L18.4 -40 L16.8 -35.8 L2 -39 Z', 'wk-arm'), sv('circle', { cx: 18, cy: -37.8, r: 2.1, 'class': 'wk-skin' })]);
			var pool = sv('g', { 'class': 'wk-pool' }, [sv('ellipse', { cx: 21, cy: 0, rx: 25, ry: 5.2, 'class': 'p2' }), sv('ellipse', { cx: 20, cy: 0, rx: 14, ry: 2.8, 'class': 'p1' })]), ray = p('M16 -19 L4 0 H42 L20.6 -19 Z', 'wk-ray'), turn = sv('g', { 'class': 'wk-turn' }, [pool, ray, hz, ha, Z.n, A.n, body]);
			G.glow = stage.appendChild(el('rz-glow')); G.man = stage.appendChild(el('rz-man', { role: 'slider', tabindex: '0', 'aria-label': o.label || 'Walk along the land', 'aria-valuemin': 0, 'aria-valuemax': o.stops.length - 1, style: 'left:' + r1(-42 * S) + 'px;top:' + r1(-74 * S) + 'px;width:' + r1(84 * S) + 'px;height:' + r1(84 * S) + 'px' }, [sv('svg', { width: 84 * S, height: 84 * S, viewBox: '-42 -74 84 84', 'aria-hidden': 'true' }, [turn])]));
			G.man.addEventListener('keydown', keys);
			/* a leg as two bones: the hip, the knee, the ankle; ph 0 to 1 is one stride */
			var STRIDE = 9.5, last = null, ph = 0.16, dir = 1, slope = 0, easeIn = 0;
			function bone(L, H, ph, live) {
				ph -= Math.floor(ph); var fx, fy, tip; if (ph < 0.6) { fx = STRIDE * (1 - ph / 0.3); fy = 0; tip = ph > 0.46 ? (ph - 0.46) / 0.14 * 26 : ph < 0.08 ? -14 * (1 - ph / 0.08) : 0; } else { var q = (ph - 0.6) / 0.4, z = q * q * (3 - 2 * q); fx = STRIDE * (2 * z - 1); fy = -6.5 * Math.sin(q * Math.PI); tip = mix(26, -14, z); }
				fx *= live; fy *= live; tip *= live; fy += clamp(slope, -0.7, 0.62) * fx * dir; var hx = 0.2, hy = -25, ax = fx - 0.6, ay = fy - 3.4, dx = ax - hx, dy = ay - hy, d = Math.min(21.9, Math.hypot(dx, dy)), a = 11.4, b = 10.6, c = clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1), th = Math.atan2(dy, dx) - Math.acos(c), kx = hx + a * Math.cos(th), ky = hy + a * Math.sin(th);
				var dd = 'M' + pt(hx, hy) + ' L' + pt(kx, ky) + ' L' + pt(ax, ay); L.a.setAttribute('d', dd); H.setAttribute('d', dd); L.b.setAttribute('d', 'M-2.6 -1.6 L2.4 -1.6 C3.4 0.6 6 1.2 7 2 V3.4 H-2.8 Z'); L.b.setAttribute('transform', 'translate(' + pt(ax, ay) + ') rotate(' + r1(tip + Math.atan(clamp(slope, -0.7, 0.62)) * 57.3 * dir) + ')');
			}
			G.who = {
				light: function (d) { ray.style.opacity = pool.style.opacity = night ? 1 : r1(0.25 + 0.75 * d); },
				go: function (x, walks, sl) {
					var d = last == null ? 0 : x - last; last = x; slope = sl; pool.style.transform = 'rotate(' + r1(Math.atan(clamp(sl, -0.7, 0.62)) * 57.3 * dir) + 'deg)'; if (!walks) { if (!easeIn) bone(A, ha, 0.09, 0.5), bone(Z, hz, 0.49, 0.5); return; }
					if (Math.abs(d) > 0.3 && (d < 0 ? -1 : 1) !== dir) { dir = -dir; turn.style.transform = dir < 0 ? 'scaleX(-1)' : 'none'; } easeIn = Math.min(1, easeIn + 0.2); ph += Math.min(0.13, Math.abs(d) / S / (STRIDE / 0.3)); var s = Math.sin(ph * Math.PI * 4);
					bone(A, ha, ph, easeIn); bone(Z, hz, ph + 0.5, easeIn); body.style.transform = 'translateY(' + r1(-0.9 - 0.9 * s) + 'px) rotate(' + r1(2 + clamp(Math.abs(d) * 0.25, 0, 4)) + 'deg)'; tail.style.transform = 'rotate(' + r1(Math.sin(ph * Math.PI * 2) * 7 - 3 - clamp(Math.abs(d) * 0.8, 0, 12)) + 'deg)'; lamp.style.transform = 'rotate(' + r1(Math.sin(ph * Math.PI * 2 - 0.6) * 9 + clamp(Math.abs(d) * 0.7, 0, 14)) + 'deg)'; G.man.classList.add('go');
				},
				stand: function () { easeIn = 0; ph = 0.16; if (dir < 0) { dir = 1; turn.style.transform = 'none'; } bone(A, ha, 0.09, 0.5); bone(Z, hz, 0.49, 0.5); body.style.transform = tail.style.transform = lamp.style.transform = 'none'; G.man.classList.remove('go'); }
			}; G.who.stand();
		}


		/* ---- where things are ---- */
		function topAt(px) { var x = o.t0 + (px - G.x0) / (G.x1 - G.x0) * (o.t1 - o.t0); return G.Y(total(clamp(x, o.t0, o.t1))); }
		/* the walker takes a step over some pixels, never in one */
		function wayAt(px) { var a = 0, i; px = clamp(px, G.x0 + 2, G.x1 - 2); for (i = -2; i <= 2; i++) a += topAt(clamp(px + i * 2.2, G.x0, G.x1)); return a / 5; }
		c.X = function (x) { return G.X(x); }; c.Y = function (v) { return G.Y(v); }; c.top = function (x) { return G.Y(total(x)); }; c.has = function (x) { return total(x); };
		function near(x) { var b = o.stops[0]; o.stops.forEach(function (s) { if (Math.abs(s.x - x) < Math.abs(b.x - x)) b = s; }); return b; }
		c.day = function (d) { light = clamp(d, 0, 1); shine(light); };
		function shine(d) { if (!G || !G.orb) return; if (d !== G.day) { G.day = d; if (G.who) G.who.light(d); G.gold.style.opacity = r1(d * d * 40 + d * 56) / 100; G.orb.style.transform = 'translate3d(0,' + r1(G.B - G.sr * mix(1.12, 0.1, d) - G.sr * 2) + 'px,0)'; G.lit.forEach(function (n, i) { n.style.opacity = 1 - clamp(i ? (d - 0.34) / 0.32 : d / 0.8, 0, 1); }); G.day1.style.opacity = night ? clamp((d - 0.34) / 0.32, 0, 1) : ''; G.road.style.opacity = r1(7 + 3 * d) / 10; } }

		function paint() {
			if (!G || gone) return; var x = clamp(G.X(pos), G.x0 + 7 * G.S, G.x1 - 9 * G.S), y = wayAt(x), d = light, walks = !!(tweens.walk || hand.busy) && lastX !== pos && !calm(); lastX = pos;
			shine(d);
			var p = (pos - o.t0) / (o.t1 - o.t0 || 1); G.cloud.style.transform = 'translate3d(' + r1(-p * 16) + 'px,0,0)'; G.far.forEach(function (f) { f.style.transform = 'translate3d(' + r1((0.5 - p) * f.dataset.slide * (G.big ? 5 : 3)) + 'px,0,0)'; }); G.gull.style.transform = 'translate3d(' + r1(mix(G.x0, G.x1, 0.34 + 0.12 * p)) + 'px,' + r1(G.B * (G.f.gull || 0.26) + 10 * p) + 'px,0)';
			G.marks.forEach(function (q) { q.node.style.transform = 'translate3d(' + r1(G.X(q.m.x)) + 'px,' + r1(topAt(clamp(G.X(q.m.x) + 0.6, G.x0, G.x1 - 0.5))) + 'px,0)'; });
			if (G.man) { var sl = (wayAt(x + 2) - wayAt(x - 2)) / 4; G.who.go(x, walks, sl); G.man.style.transform = 'translate3d(' + r1(x) + 'px,' + r1(y) + 'px,0)'; G.glow.style.transform = 'translate3d(' + r1(x + 18 * G.S) + 'px,' + r1(y - 4 * G.S) + 'px,0)'; c.man = { x: x, y: y }; }
			c.pos = pos; say('frame', c);
		}
		function face() { if (!G.man) return; if (o.one) { G.man.setAttribute('aria-valuemax', 1); G.man.setAttribute('aria-valuenow', o.one.at()); G.man.setAttribute('aria-valuetext', o.one.say()); return; } var i = o.stops.findIndex(function (s) { return s.id === c.at; }); G.man.setAttribute('aria-valuenow', i); G.man.setAttribute('aria-valuetext', o.say(c.at)); }
		c.face = face;
		function arrive(id, by) { if (id === c.at) return; c.at = id; face(); say('move', id, by); }
		function rest() { if (G.who) G.who.stand(); }

		/* ---- the walk ---- */
		c.go = function (id, ms, by) {
			var s = stopOf(id); if (!s) return Promise.resolve(); hand.busy = false; var from = pos, far = Math.abs(G.X(s.x) - G.X(from)); if (ms == null) ms = clamp(240 + far * 1.4, 280, 760);
			arrive(id, by || 'go'); if (far < 0.5) { pos = s.x; paint(); return Promise.resolve(); } return move('walk', ms, function (p) { pos = p >= 1 ? s.x : mix(from, s.x, inout(p)); }, function () { rest(); say('let', id); });
		};
		c.step = function (by) { var i = o.stops.findIndex(function (s) { return s.id === c.at; }) + by; if (o.stops[i]) c.go(o.stops[i].id, null, 'step'); return !!o.stops[i]; };
		function keys(e) { var k = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (o.one) { var v = e.key === 'Home' ? -1 : e.key === 'End' ? 1 : k; if (v) { e.preventDefault(); e.stopPropagation(); o.one.go(v); } } else if (k) { e.preventDefault(); e.stopPropagation(); c.step(k); } else if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); e.stopPropagation(); c.go(o.stops[e.key === 'Home' ? 0 : o.stops.length - 1].id); } }

		/* ---- the hand: a drag takes the walker along; let go, they stand at the nearest date. A flick on the sky is one date on ---- */
		function spot(e) { var r = host.getBoundingClientRect(), k = host.clientWidth / (r.width || 1); return { x: (e.clientX - r.left) * k, y: (e.clientY - r.top) * k }; }
		function xAt(px) { return clamp(o.t0 + (px - G.x0) / (G.x1 - G.x0) * (o.t1 - o.t0), o.stops[0].x, o.stops[o.stops.length - 1].x); }
		function follow() { var to = xAt(hand.x + hand.lag); hand.lag *= 0.9; pos = to; arrive(near(pos).id, 'hand'); }
		function down(e) { if (e.button || gone || (e.target.closest && e.target.closest('button, a, input, .sht'))) return; var p = spot(e); hand.down = { id: e.pointerId, x: p.x, y: p.y, sky: c.lock || o.one ? true : G ? p.y < topAt(clamp(p.x, G.x0, G.x1)) - 74 * G.S : false, t: e.timeStamp }; }
		function drag(e) {
			var d = hand.down; if (!d || e.pointerId !== d.id) return; var p = spot(e); if (!d.moved) { if (Math.abs(p.x - d.x) < 8) return; if (Math.abs(p.y - d.y) > Math.abs(p.x - d.x) * 1.4 && e.pointerType === 'touch') { hand.down = null; return; } d.moved = true; try { host.setPointerCapture(e.pointerId); } catch (q) { /* a made-up pointer */ } if (!d.sky) { if (tweens.walk) { tweens.walk.stop(); delete tweens.walk; } hand.lag = G.X(pos) - p.x; hand.busy = true; } stage.classList.add('drag'); }
			hand.x = p.x; if (d.sky) { say('pull', p.x - d.x); return; } if (calm()) hand.lag = 0; wake();
		}
		function drop(e) {
			var d = hand.down; if (!d || e.pointerId !== d.id) return; hand.down = null; stage.classList.remove('drag'); var p = spot(e);
			if (d.moved) { e.stopPropagation(); if (d.sky) { say('pull', 0, true); if (c.lock || o.one) return; var dx = p.x - d.x; if (Math.abs(dx) > 36) c.step(dx < 0 ? 1 : -1); return; } hand.busy = false; c.go(near(pos).id, 180, 'hand'); return; } if (e.type === 'pointercancel') return; say('press', { x: p.x, y: p.y, id: near(xAt(p.x)).id, land: p.y > topAt(clamp(p.x, G.x0, G.x1)) - 26 && p.x < G.x1 + 6 });
		}
		host.addEventListener('pointerdown', down); host.addEventListener('pointermove', drag); host.addEventListener('pointerup', drop); host.addEventListener('pointercancel', drop);

		/* ---- the arrival: the land unrolls to the right under the walker's feet, and the flags go up as they pass ---- */
		c.play = function (ms) {
			if (calm() || gone) return Promise.resolve(); var to = stopOf(c.at).x, a = o.stops[0].x, W = G.W; pos = a; hand.busy = false;
			G.marks.forEach(function (q) { var f = clamp((q.m.x - a) / (o.t1 - a || 1), 0, 1); K.play(q.node.firstChild.parentNode.querySelector('.mk-c') || q.node.firstChild, [{ transform: 'scaleX(0.02) skewY(-14deg)' }, { transform: 'scaleX(0.7) skewY(14deg)', offset: 0.6 }, {}], 300, { delay: ms * (0.16 + f * 0.7), easing: 'ease-out' }); K.play(q.node, [{ opacity: 0 }, { opacity: 1 }], 90, { delay: ms * (0.12 + f * 0.7) }); });
			K.play(G.roll, [{ clipPath: 'inset(-40px ' + r1(W - G.x0 - 6) + 'px 0 -20px)' }, { clipPath: 'inset(-40px ' + r1(W - G.x1 - 30) + 'px 0 -20px)' }], ms * 0.92, { easing: 'cubic-bezier(0.45, 0.05, 0.35, 1)' });
			return move('walk', ms, function (p) { pos = p >= 1 ? to : mix(a, to, p < 0.04 ? 0 : 1 - Math.pow(1 - (p - 0.04) / 0.96, 1.7)); }, rest);
		};
		c.still = function () { Object.keys(tweens).forEach(function (k) { var w = tweens[k]; delete tweens[k]; w.step(1); w.done(); }); };
		c.fit = function (more) { if (more) Object.assign(o, more); c.still(); if (more && more.rest) { pos = null; c.at = more.rest; } build(); };
		c.off = function () { gone = true; if (raf) cancelAnimationFrame(raf); [['pointerdown', down], ['pointermove', drag], ['pointerup', drop], ['pointercancel', drop]].forEach(function (q) { host.removeEventListener(q[0], q[1]); }); removeEventListener('hashchange', theme); if (stage) stage.remove(); };
		function theme() { var n = root.classList.contains('t-dark'); if (n !== night) { night = n; build(); say('theme', n); } } addEventListener('hashchange', theme);
		build(); return c;
	};
})();
