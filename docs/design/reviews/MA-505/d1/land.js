/* MA-505, option d1, The climb: a land of cut paper with real depth, the twin of ../MA-501/1a/land.js (its range, its walker, its one clock). World(o) is the place: a sky of paper rings with the
   day's own light, and sheets that lie nearer or further off. Every sheet is drawn once and only moved after that, each by its own share of what the eye moves: f 0 is the sky, 1 the true ridge, more is nearer than it.

   World({ host, css, seed, fit(W, H, big), draw(w), frame(w), hand: { down(p), pan(p, d), up(p, d), press(p) } })
     fit gives { ground, sunx, sun, hills: [height, seed, where they come down to the sea], clouds, cams: [least, most], walker }
   w.cam, w.day (0 first light, 1 gold) are set in frame(w); w.plane(f, cls) w.svg(plane, cls, a, b, top, h, kids) w.reach(f) w.move(key, ms, step, done) w.wake() w.build() w.off() */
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
	var LAY = {
		big: [{ lo: 0.84, hi: 0.99, k: 1.3, min: 60, n: 0 }, { lo: 0.72, hi: 0.985, k: 1.02, min: 54, n: 1 }, { lo: 0.42, hi: 0.68, k: 0.86, min: 48, n: 2 }, { lo: 0.23, hi: 0.4, k: 0.74, min: 42, n: 3 }, { lo: 0.07, hi: 0.18, k: 0.6, min: 40, n: 4, soft: 1 }],
		small: [{ lo: 0.84, hi: 0.99, k: 1.1, min: 44, n: 0 }, { lo: 0.7, hi: 0.98, k: 0.78, min: 34, n: 1 }, { lo: 0.4, hi: 0.66, k: 0.62, min: 30, n: 2 }, { lo: 0.12, hi: 0.26, k: 0.5, min: 28, n: 4, soft: 1 }],
		foot: [{ lo: 0.5, hi: 0.9, k: 2.2, min: 46, n: 2 }, { lo: 0.18, hi: 0.4, k: 2, min: 50, n: 4, soft: 1 }]
	};
	function mid(a, b, f, up) { return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f + (up || 0)]; }
	function range(o) {
		var R = dice(o.seed), B = o.B, all = [], lay = LAY[o.lay], deep = o.deep || [0, 0, 0, 0, 0], top0 = o.top;
		lay.forEach(function (L, li) {
			var far = deep[L.n] || 0; o.top = function (x) { return top0(x + far * Math.max(o.cam0 || 0, x - (o.eye || 0)) / (1 - far)); };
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
			all.push({ g: box, far: far, n: L.n });
		});
		o.top = top0;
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
		return all;
	}
	function tree(x, y, h) { var q = [[0, 1], [0.17, 0.64], [0.09, 0.66], [0.27, 0.33], [0.14, 0.35], [0.36, 0]]; return 'M' + q.map(function (c) { return pt(x + c[0] * h, y - c[1] * h); }).concat(q.slice(1).reverse().map(function (c) { return pt(x - c[0] * h * 0.94, y - c[1] * h * 0.97); })).join(' L') + ' Z '; }


	var P = (window.Paper = { sv: sv, el: el, pt: pt, r1: r1, clamp: clamp, mix: mix, poly: poly, dice: dice, seedOf: seedOf, tree: tree, range: range });
	P.inout = function (p) { return p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2; };
	P.cubic = function (p) { return p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2; };
	P.out = function (p) { return 1 - Math.pow(1 - p, 3); };
	P.part = function (p, a, b) { return clamp((p - a) / (b - a), 0, 1); };
	P.smooth = function (p) { p = clamp(p, 0, 1); return p * p * (3 - 2 * p); };

	/* ---- the walker: a coat, a hat, a scarf and a lantern, on legs of two bones ---- */
	P.walker = function (stage, S, night) {
			var G = { S: S };
			var S = G.S, p = function (d, c) { return sv('path', { d: d, 'class': c }); }, coat = 'M-5.4 -50 C-9 -41 -13.6 -27 -15.6 -15.4 L-4.6 -12.6 L10.8 -15 C9.8 -27 8 -41 5.6 -50 Z', hat = 'M-9 -58.6 L12.2 -60.4 L11.4 -62.2 L7.2 -62.2 L5.4 -70.4 L-3.8 -69.4 L-4.8 -61.4 L-9.2 -60.4 Z';
			function leg(c) { var a = p('', 'wk-l ' + c), b = p('', 'wk-b ' + c); return { n: sv('g', {}, [a, b]), a: a, b: b }; }
			var A = leg(''), Z = leg('far'), ha = p('', 'wk-l wk-h'), hz = p('', 'wk-l wk-h'), tail = sv('g', { 'class': 'wk-tail' }, [p('M-4 -50.6 C-10 -51.6 -14 -47 -22 -49.4 L-20 -43.6 C-13.4 -42 -9.4 -45.6 -3.6 -45.8 Z', 'wk-sc')]);
			var lamp = sv('g', { 'class': 'wk-lamp' }, [p('M18 -37.6 V-33.4', 'wk-wire'), p('M13 -31 L15 -34 H21 L23 -31 Z', 'wk-cap'), sv('rect', { x: 13.8, y: -31, width: 8.4, height: 11, 'class': 'wk-pane' }), p('M18 -29 C20.6 -25.6 20.4 -22 18 -21.4 C15.6 -22 15.4 -25.6 18 -29 Z', 'wk-fire'), p('M12.8 -20 H23.2 V-18 H12.8 Z', 'wk-cap')]);
			var body = sv('g', { 'class': 'wk-body' }, [tail, sv('g', { 'class': 'wk-halo' }, [p(coat, ''), p(hat, ''), sv('circle', { cx: 1.4, cy: -56, r: 5.4 })]), p(coat, 'wk-coat'), p('M-5.4 -50 C-9 -41 -13.6 -27 -15.6 -15.4 L-4.6 -12.6 C-4 -26 -2.6 -40 -0.6 -50 Z', 'wk-fold'), p('M5.6 -50 L1.6 -49 L3 -35 L7.4 -42.6 Z', 'wk-lapel'), sv('circle', { cx: 1.4, cy: -56, r: 5.4, 'class': 'wk-skin' }), p(hat, 'wk-hat'), p('M-4.8 -61.8 L7.2 -62.9 L6.6 -65.4 L-4.5 -64.4 Z', 'wk-sc'), p('M-6 -53 L7 -52.4 L7.4 -47.4 L-6.4 -46.8 Z', 'wk-sc'), lamp, p('M0.6 -46.6 L5.6 -47 L18.4 -40 L16.8 -35.8 L2 -39 Z', 'wk-arm'), sv('circle', { cx: 18, cy: -37.8, r: 2.1, 'class': 'wk-skin' })]);
			var pool = sv('g', { 'class': 'wk-pool' }, [sv('ellipse', { cx: 21, cy: 0, rx: 25, ry: 5.2, 'class': 'p2' }), sv('ellipse', { cx: 20, cy: 0, rx: 14, ry: 2.8, 'class': 'p1' })]), ray = p('M16 -19 L4 0 H42 L20.6 -19 Z', 'wk-ray'), turn = sv('g', { 'class': 'wk-turn' }, [pool, ray, hz, ha, Z.n, A.n, body]);
			G.glow = stage.appendChild(el('rz-glow w-glow')); G.man = stage.appendChild(el('rz-man w-man', { 'aria-hidden': 'true', style: 'left:' + r1(-42 * S) + 'px;top:' + r1(-74 * S) + 'px;width:' + r1(84 * S) + 'px;height:' + r1(84 * S) + 'px' }, [sv('svg', { width: 84 * S, height: 84 * S, viewBox: '-42 -74 84 84', 'aria-hidden': 'true' }, [turn])]));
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
			G.who.man = G.man; G.who.glow = G.glow; G.who.S = S; G.who.arm = turn;
			return G.who;
	};

	/* ---- a breath of mist: soft, without an edge. list: [x, y, rx, ry, how much] in the sheet's own places ---- */
	P.mist = function (w, plane, cls, a, b, top, h, list) {
		var id = 'mz' + ++ids, defs = sv('defs', {}, [sv('radialGradient', { id: id }, [sv('stop', { offset: 0, 'class': 'mz0' }), sv('stop', { offset: 0.5, 'class': 'mz1' }), sv('stop', { offset: 1, 'class': 'mz2' })])]);
		return w.svg(plane, 'w-mist ' + cls, a, b, top, h, [defs].concat(list.map(function (q) { return sv('ellipse', { cx: r1(q[0]), cy: r1(q[1]), rx: r1(q[2]), ry: r1(q[3]), fill: 'url(#' + id + ')', opacity: q[4] == null ? 1 : q[4] }); })));
	};
	/* ---- a near shoulder of land, dark, with pines on it: it hides only the foot of the ground ---- */
	P.near = function (w, f, cls, seed, high, low, tall, every) {
		var q = w.reach(f), R = dice(seedOf(seed)), x = q[0] - 20, H = w.H, pts = [], d, ps = '', i; while (x < q[1] + 420) { pts.push([x, H - mix(low, high, pts.length % 2 ? 0.55 + 0.45 * R() : 0.3 * R())]); x += every * (0.6 + 0.8 * R()); }
		d = 'M' + pt(pts[0][0], H + 4) + ' L' + pt(pts[0][0], pts[0][1]); for (i = 1; i < pts.length - 1; i++) d += ' Q' + pt(pts[i][0], pts[i][1]) + ' ' + pt((pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2);
		function on(x) { for (var i = 1; i < pts.length; i++) if (x <= pts[i][0]) { var a = pts[i - 1], b = pts[i]; return mix(a[1], b[1], (x - a[0]) / (b[0] - a[0])) ; } return H; }
		x = q[0]; while (tall && x < q[1]) { var many = 2 + Math.floor(R() * 3), k; for (k = 0; k < many; k++) { var h = tall * (0.55 + 0.6 * R()); ps += tree(x, on(x) + 6, h); x += h * (0.5 + 0.5 * R()); } x += every * (0.6 + 2.2 * R()); }
		var pl = w.plane(f, 'w-near ' + cls); return w.svg(pl, '', q[0] - 20, q[1] + 20, H - high - tall - 12, high + tall + 12, [sv('path', { d: ps, 'class': 'nr-p' }), sv('path', { d: d + ' V' + (H + 4) + ' Z', 'class': 'nr-f' }), sv('path', { d: d, 'class': 'nr-e' })]);
	};
	/* ---- one tall pine, very near: it goes by in front of everything ---- */
	P.pine = function (w, f, xs, h) { var pl = w.plane(f, 'w-pine'), a = Math.min.apply(null, xs) - h, b = Math.max.apply(null, xs) + h; return w.svg(pl, '', a, b, w.H - h - 6, h + 6, [sv('path', { d: xs.map(function (x, i) { return tree(x, w.H + 8, h * (i % 2 ? 0.86 : 1)) + tree(x + h * 0.34, w.H + 12, h * 0.62); }).join(''), 'class': 'nr-p' })]); };

	/* ---------- the place ---------- */
	window.World = function (o) {
		var host = o.host, w = { cam: 0, day: 0, planes: [], busy: false }, stage = null, gone = false, tweens = {}, raf = 0, night = root.classList.contains('t-dark'), sky = {}, was = {};
		function calm() { return K.reduced(); }
		/* one clock: a new move of the same name starts from where it is; nothing is drawn when nothing moves */
		w.move = function (key, ms, step, done) { var old = tweens[key]; if (old) old.stop(); if (calm() || !ms) { delete tweens[key]; step(1); if (done) done(); if (!raf) paint(); return Promise.resolve(true); } return new Promise(function (ok) { tweens[key] = { at: null, ms: ms, step: step, done: function () { if (done) done(); ok(true); }, stop: function () { ok(false); } }; w.wake(); }); };
		w.wake = function () { if (!raf && !gone) raf = requestAnimationFrame(tick); };
		w.moves = function (key) { return !!tweens[key]; }; w.halt = function (key) { var q = tweens[key]; if (q) { delete tweens[key]; q.stop(); } };
		w.still = function () { Object.keys(tweens).forEach(function (k) { var q = tweens[k]; delete tweens[k]; q.step(1); q.done(); }); };
		function tick(now) {
			raf = 0; if (gone) return; var ends = []; Object.keys(tweens).forEach(function (k) { var q = tweens[k]; if (q.at == null) q.at = now; var p = clamp((now - q.at) / q.ms, 0, 1); q.step(p); if (p >= 1 && tweens[k] === q) { delete tweens[k]; ends.push(q); } });
			ends.forEach(function (q) { q.done(); }); var more = o.tick ? o.tick(now) : false; paint(); if (Object.keys(tweens).length || more) w.wake();
		}
		w.build = function () {
			if (stage) stage.remove(); var W = Math.max(1, host.clientWidth), H = Math.max(1, host.clientHeight), big = W >= 700, f = o.fit(W, H, big); Object.assign(w, { W: W, H: H, B: H - f.ground, big: big, f: f, S: f.walker || (big ? 0.86 : 0.68), night: night, planes: [] }); was = {};
			stage = w.stage = el('rz climb w' + (big ? ' big' : '') + (night ? ' dk t-dark' : ' t-light') + (o.cls ? ' ' + o.cls : ''), { style: 'height:' + H + 'px;--c:' + o.css + ';--own:' + o.css + (o.warm ? ';--dim:var(--dim-w)' : '') }); host.insertBefore(stage, host.firstChild); scenery(); o.draw(w); paint();
		};
		w.reach = function (f) { return [f0()[0] * f - 30, w.W + f0()[1] * f + 30]; }; function f0() { return w.f.cams || [0, 0]; }
		w.plane = function (f, cls, into) { var n = (into || stage).appendChild(el('w-pl ' + (cls || ''))), p = { n: n, f: f }; w.planes.push(p); return p; };
		w.svg = function (p, cls, a, b, top, h, kids) { var s = sv('svg', { 'class': cls, width: r1(b - a), height: r1(h), viewBox: r1(a) + ' ' + r1(top) + ' ' + r1(b - a) + ' ' + r1(h), style: 'left:' + r1(a) + 'px;top:' + r1(top) + 'px', 'aria-hidden': 'true' }, kids); (p.n || p).appendChild(s); return s; };
		w.blur = function (defs, by, box) { var id = 'wb' + ++ids; defs.appendChild(sv('filter', { id: id, filterUnits: 'userSpaceOnUse', x: r1(box[0]), y: r1(box[1]), width: r1(box[2]), height: r1(box[3]), 'color-interpolation-filters': 'sRGB' }, [sv('feGaussianBlur', { stdDeviation: by })])); return 'url(#' + id + ')'; };
		w.id = function () { return 'w' + ++ids; };

		function scenery() {
			var W = w.W, B = w.B, big = w.big, sr = (w.sr = w.f.sun || (big ? 58 : 34)), sx = (w.sx = w.f.sunx), R = dice(seedOf('air' + o.seed)), sizes = [2.1, 3.5, 5.4, 8, 11.6, 16.6, 24], i;
			function flat(cls, kids) { return stage.appendChild(sv('svg', { width: W, height: w.H, viewBox: '0 0 ' + W + ' ' + w.H, 'class': cls, 'aria-hidden': 'true' }, kids)); }
			function rings(cls, edge) { var g = sv('g', { 'class': cls }, [sv('rect', { width: W, height: w.H, 'class': 'sk', style: '--p:0%' })]); sizes.filter(function (q) { return q * sr < Math.max(sx, W - sx) + 200; }).reverse().forEach(function (q, i, all) { var p = (i + 1) / all.length, two = p > 0.55, rr = r1(q * sr); g.appendChild(sv('circle', { cx: r1(sx), cy: B, r: rr + 3, 'class': 'sk-sh' })); g.appendChild(sv('circle', { cx: r1(sx), cy: B, r: rr, 'class': 'sk' + (two ? ' two' : '') + (edge ? '' : ' thin'), style: '--p:' + r1(two ? (p - 0.55) / 0.45 * 100 : p / 0.55 * 100) + '%' })); }); return g; }
			var stars = sv('g', { 'class': 'stars' }); for (i = 0; i < (big ? 46 : 26); i++) stars.appendChild(sv('circle', { cx: r1(W * R()), cy: r1(8 + B * 0.62 * R()), r: r1(0.7 + R() * 0.9) }));
			flat('rz-noon', [rings('noon'), stars]); sky.gold = flat('rz-gold', [rings('gold', 1)]);
			sky.orb = sv('svg', { width: sr * 4, height: sr * 4, viewBox: '-2 -2 4 4', 'class': 'rz-orb', 'aria-hidden': 'true' }, [sv('circle', { r: 1.66, 'class': 'o-c' }), sv('g', { 'class': 'o-sun' }, [sv('circle', { r: 1.28, 'class': 'o-b' }), sv('circle', { r: 1, 'class': 'o-a' })]), sv('g', { 'class': 'o-noon' }, [sv('circle', { r: 1.28, 'class': 'o-n1' }), sv('circle', { r: 1, 'class': 'o-n0' })]), sv('g', { 'class': 'o-moon' }, [sv('circle', { r: 1, 'class': 'o-m0' }), sv('path', { d: 'M0.28 -0.96 A1 1 0 1 0 0.96 0.28 A0.86 0.86 0 1 1 0.28 -0.96 Z', 'class': 'o-m1' })])]);
			sky.orb.style.left = r1(sx - sr * 2) + 'px'; stage.appendChild(el('rz-orbs', { style: 'height:' + B + 'px' }, [sky.orb])); sky.lit = K.$$('.o-moon, .o-noon', sky.orb); sky.sun = sky.orb.querySelector('.o-sun');
			var c = w.plane(0.05), d = '', u0 = big ? 1 : 0.62, u = 7 * u0; (w.f.clouds || []).forEach(function (q) { var x = q[0] * W, y = B * q[1]; d += strip(x, y, q[2] * 0.5 * u0, u) + strip(x - 34 * u0, y + 2 * u - 1, q[2] * u0, u) + strip(x + 22 * u0, y + 4 * u - 2, q[2] * 0.62 * u0, u); }); w.svg(c, 'rz-cloud', -40, W + 160, 0, B, [sv('path', { d: d })]);
			(w.f.hills || []).forEach(function (q, i) { hills(q, i); });
			sky.gull = stage.appendChild(sv('svg', { width: 34, height: 16, viewBox: '0 0 34 16', 'class': 'rz-gull', 'aria-hidden': 'true' }, [sv('path', { d: 'M1 5 C6 1 11 2 16.4 9 C20 2.6 26 0.6 33 3.4 C27 3.8 22.4 6.6 18.4 13.4 L15.4 13.8 C12 8.2 7 5.4 1 5 Z' })])); if (!w.f.gull) sky.gull.style.display = 'none';
		}
		function strip(x, y, l, t) { return 'M' + pt(x, y) + ' h' + r1(l) + ' a' + t + ' ' + t + ' 0 0 1 0 ' + 2 * t + ' h' + r1(-l) + ' a' + t + ' ' + t + ' 0 0 1 0 ' + -2 * t + ' Z '; }
		P.strip = strip;
		/* far hills: q = { f, high, wide, end (where they come down to the sea, as a place on the screen when the eye is at its last), cls } */
		function hills(q, n) {
			var B = w.B, r = w.reach(q.f), R = dice(seedOf('far' + n + o.seed) + 3), x = r[0] - 20, pts = [[x, B]], up = true, faces = [], end = q.end == null ? r[1] : q.end + f0()[1] * q.f, pl = w.plane(q.f, 'w-far'), gid = w.id(), i;
			function env(x) { var t = (x - r[0]) / (end - r[0]); return q.end == null ? 0.8 + 0.2 * Math.sin(x / 130 + n) : Math.max(0, 1 - Math.pow(Math.max(0, t), 4)) * (0.78 + 0.22 * Math.sin(x / 140 + n * 2)); }
			while (x < end) { var h = q.high * env(x) * (up ? 0.72 + 0.28 * R() : 0.42 + 0.16 * R()); pts.push([x, B - Math.max(1, h)]); up = !up; x += q.wide * (0.6 + 0.8 * R()); } pts.push([end + 30, B]);
			for (i = 1; i < pts.length - 1; i += 2) { var p = pts[i], v = pts[i + 1], ht = B - p[1], dx = v[0] - p[0]; faces.push(poly([p, v, [v[0] + dx * 0.25, B], [p[0] + dx * 0.05, B], [p[0] + dx * 0.24, p[1] + ht * 0.62], [p[0] - dx * 0.08, p[1] + ht * 0.36], [p[0] + dx * 0.14, p[1] + ht * 0.16]])); }
			var d = poly(pts), top = B - q.high - 6; w.svg(pl, 'rz-far ' + q.cls, r[0] - 20, Math.max(end + 40, r[0] + 40), top, q.high + 6, [sv('defs', {}, [sv('linearGradient', { id: gid, x1: 0, y1: 0, x2: 0, y2: 1 }, [sv('stop', { offset: 0.2, 'class': 'hz0' }), sv('stop', { offset: 1, 'class': 'hz1' })])]), sv('path', { d: d, 'class': 'f-f' }), sv('path', { d: faces.join(' '), 'class': 'f-l' }), sv('path', { d: d, 'class': 'f-e' }), sv('path', { d: d, fill: 'url(#' + gid + ')' })]);
		}
		/* the sea from a to the right, in three folds of paper, and the sun's road over it */
		w.sea = function (p, a, top, cls) { var b = w.reach(p.f)[1] + 60, h = w.H - top, g = w.f.ground, kids = [sv('rect', { x: r1(a), y: top, width: r1(b - a), height: h, 'class': 'w0' })]; [[0.24, 24, 5], [0.5, 30, 16], [0.78, 36, 2]].forEach(function (q, i) { var x = a - q[2], d = 'M' + pt(x, top + g * q[0]); while (x < b) { d += ' q' + q[1] / 2 + ' ' + r1(-q[1] / 4.4) + ' ' + q[1] + ' 0'; x += q[1]; } kids.push(sv('path', { d: d + ' V' + (w.H + 4) + ' H' + r1(a - 9) + ' Z', 'class': 'w' + (i + 1) })); }); return w.svg(p, 'rz-sea ' + (cls || ''), a, b, top, h, kids); };
		w.road = function (top) { var R = dice(7), sr = w.sr, deep = w.H - top, y = 3, i = 0, s = sv('svg', { width: sr * 3, height: deep, viewBox: r1(-sr * 1.5) + ' 0 ' + r1(sr * 3) + ' ' + deep, 'class': 'rz-road', 'aria-hidden': 'true', style: 'left:' + r1(w.sx - sr * 1.5) + 'px;top:' + top + 'px' }); while (y < deep - 3) { var ww = sr * (1.5 - 0.95 * Math.min(1, y / w.f.ground) + 0.34 * (R() - 0.5)), x2 = (R() - 0.5) * sr * 0.4 * Math.min(1, y / 18); s.appendChild(sv('rect', { x: r1(x2 - ww / 2), y: r1(y), width: r1(ww), height: 2.6, rx: 1.3 })); y += 6.4 + i * 0.9; i++; } sky.road = stage.appendChild(s); return s; };

		function paint() {
			if (gone || !stage) return; o.frame(w);
			if (was.cam !== w.cam) { was.cam = w.cam; w.planes.forEach(function (p) { p.n.style.transform = 'translate3d(' + (-w.cam * p.f).toFixed(2) + 'px,0,0)'; }); sky.gull.style.transform = 'translate3d(' + r1(w.W * 0.3 - w.cam * 0.12) + 'px,' + r1(w.B * (w.f.gull || 0)) + 'px,0)'; }
			var d = clamp(w.day, 0, 1); if (was.day !== d) { was.day = d; var high = mix(d < 0.5 ? 0.42 : 0.08, w.f.noon || 1.5, Math.sin(Math.PI * d)); sky.gold.style.opacity = r1(d * d * 46 + d * 54) / 100; sky.orb.style.transform = 'translate3d(0,' + r1(w.B - w.sr * high - w.sr * 2) + 'px,0)'; sky.lit.forEach(function (n, i) { n.style.opacity = 1 - clamp(i ? (d - 0.34) / 0.32 : d / 0.8, 0, 1); }); sky.sun.style.opacity = night ? clamp((d - 0.34) / 0.32, 0, 1) : ''; if (sky.road) sky.road.style.opacity = r1(6 + 4 * d) / 10; }
			if (o.after) o.after(w);
		}
		w.paint = function () { if (!raf) paint(); };

		/* ---- the hand ---- */
		var hand = null; function spot(e) { var r = host.getBoundingClientRect(), k = host.clientWidth / (r.width || 1); return { x: (e.clientX - r.left) * k, y: (e.clientY - r.top) * k, t: e.timeStamp, touch: e.pointerType === 'touch' }; }
		function down(e) { if (e.button || gone || (e.target.closest && e.target.closest('button, a, input, [role=slider], .sht'))) return; var p = spot(e); hand = { id: e.pointerId, at: p, last: p, v: 0, go: false }; if (o.hand.down) o.hand.down(p); }
		function drag(e) {
			if (!hand || e.pointerId !== hand.id) { if (!hand && o.hand.hover && e.pointerType === 'mouse') o.hand.hover(spot(e)); return; } var p = spot(e), dx = p.x - hand.at.x, dy = p.y - hand.at.y;
			if (!hand.go) { if (Math.hypot(dx, dy) < 7) return; if (!o.free && p.touch && Math.abs(dy) > Math.abs(dx) * 1.3) { hand = null; return; } hand.go = true; hand.at = p; hand.last = p; dx = dy = 0; try { host.setPointerCapture(e.pointerId); } catch (q) { /* a made-up pointer */ } stage.classList.add('drag'); if (o.hand.start) o.hand.start(p); }
			var dt = Math.max(1, p.t - hand.last.t); hand.v = mix(hand.v, (p.x - hand.last.x) / dt, 0.45); hand.last = p; o.hand.pan(p, { x: dx, y: dy, v: hand.v });
		}
		function drop(e) { if (!hand || e.pointerId !== hand.id) return; var h = hand, p = spot(e); hand = null; stage.classList.remove('drag'); if (h.go) { e.stopPropagation(); if (p.t - h.last.t > 90) h.v = 0; o.hand.up(p, { x: p.x - h.at.x, y: p.y - h.at.y, v: h.v }); } else if (e.type !== 'pointercancel' && o.hand.press) o.hand.press(p); }
		host.addEventListener('pointerdown', down); host.addEventListener('pointermove', drag); host.addEventListener('pointerup', drop); host.addEventListener('pointercancel', drop); w.held = function () { return !!(hand && hand.go); };
		function theme() { var n = root.classList.contains('t-dark'); if (n !== night) { night = n; w.build(); if (o.theme) o.theme(); } } addEventListener('hashchange', theme);
		w.off = function () { gone = true; if (raf) cancelAnimationFrame(raf); [['pointerdown', down], ['pointermove', drag], ['pointerup', drop], ['pointercancel', drop]].forEach(function (q) { host.removeEventListener(q[0], q[1]); }); removeEventListener('hashchange', theme); if (stage) stage.remove(); };
		return w;
	};
})();
