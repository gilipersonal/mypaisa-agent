/* MA-505, option d1, The climb: the way down. Way(o) is a debt as the land it is: a ridge whose height is what is left to pay, month by month, from nothing, all at one scale, with the thing it bought hanging
   over its far end as high as what is left. The eye goes with the walker; World (land.js) moves what is near and what is far.

   Way({ host, tone, css, seed, hidden, t: [months], v: [what is left], now, rest, stairs, plan: { month: left }, marks: [{ kind, m, n }], fit(W, H, big), isle: { what, country, angle, door: [x, y] }, years, band: { all(m), part(m) } })
     fit gives World's own and { tall, left, u (a month, in px), a0, ar, a1 (where the walker stands on the screen at the start, at rest, at the end), px (the island), restx, far (its size from afar) }
   c.go(month, ms) c.at (the month) c.near(on) c.inside(on) c.arrive() c.leave() c.fit(more) c.sx(month) c.top(month) c.on('step' | 'rest' | 'frame' | 'press' | 'near', f) */
(function () {
	'use strict';
	var K = window.K, P = window.Paper, sv = P.sv, el = P.el, pt = P.pt, r1 = P.r1, clamp = P.clamp, mix = P.mix;

	window.Way = function (o) {
		var c = { at: o.rest }, ears = {}, t0 = o.t[0], n = o.t.length, t1 = o.t[n - 1], most = Math.max.apply(null, o.v), pos = o.rest, eye = o.rest, w = null, G = {}, thing = null, drop = o.rest === t1 ? 1 : 0, inn = drop, kn = 0, tilt = 0, pull = 0, hang = 1, from = null, fly = null, band = 0, walks = false, lastX = null, angle = o.isle.angle;
		c.on = function (k, f) { (ears[k] = ears[k] || []).push(f); return c; }; function say(k, a, b) { (ears[k] || []).forEach(function (f) { f(a, b); }); }

		/* ---- the figures as heights ---- */
		function val(m) { var i = clamp(m - t0, 0, n - 1), a = Math.floor(i), f = i - a; if (o.hidden) return a >= n - 1 ? 0 : a === n - 2 ? most * 0.62 * (1 - f) : most * 0.62; if (a >= n - 1) return o.v[n - 1]; return o.stairs ? mix(o.v[a], o.v[a + 1], P.smooth((f - 0.5) / 0.5)) : mix(o.v[a], o.v[a + 1], f); }
		function X(m) { return G.left + (m - t0) * G.u; } function Y(v) { return w.B - v * G.k; }
		function cam(m) { var a = m <= o.rest || o.rest === t1 ? mix(G.a0, G.ar, o.rest > t0 ? (m - t0) / (o.rest - t0) : 1) : mix(G.ar, G.a1, (m - o.rest) / (t1 - o.rest)); return X(m) - a; }
		c.X = X; c.Y = Y; c.sx = function (m) { return X(m) - w.cam; }; c.top = function (m) { return Y(val(m)); }; c.val = val;

		function fit(W, H, big) { var f = o.fit(W, H, big); Object.assign(G, f, { k: f.tall / most }); if (o.rest === t1) G.ar = G.a1; w0 = W; f.cams = [X(t0) - G.a0, X(t1) - G.a1]; return f; } var w0 = 0;

		/* ---- the edge of the paper: the height stays from one payment to the next, and comes down on the day ---- */
		function edge(a, b) { var d = [], i, y; for (i = a; i <= b; i++) { y = o.hidden ? val(t0 + i) : o.v[i]; if (i > a) d.push([X(t0 + i), d[d.length - 1][1]]); d.push([X(t0 + i), Y(y)]); } return d; }
		function path(p) { return 'M' + p.map(function (q) { return pt(q[0], q[1]); }).join(' L'); }
		function draw() {
			var B = w.B, H = w.H, big = w.big, x0 = X(t0), x1 = X(t1), top = Math.floor(Y(most)) - 60, dot = w.id(), i, cams = w.f.cams, done = Math.min(n - 1, o.now - t0), xn = X(o.now);
			var seaP = w.plane(1, 'w-sea'); w.sea(seaP, x1 - 30, B); w.road(B);
			G.chain = w.stage.appendChild(sv('svg', { 'class': 'w-chain', width: w.W, height: H, viewBox: '0 0 ' + w.W + ' ' + H, 'aria-hidden': 'true' }, [sv('path', { 'class': 'c1' }), sv('path', { 'class': 'c2' }), sv('path', { 'class': 'c3' })])); G.links = K.$$('path', G.chain);
			G.seat = w.stage.appendChild(el('w-seat'));
			var fr = w.plane(1, 'w-front'), fx = x1 + 4, b = w.reach(1)[1] + 60, d = 'M' + pt(fx, B + 3), x = fx, sw = big ? 42 : 34; while (x < b) { d += ' q' + sw / 2 + ' ' + r1(-sw / 5) + ' ' + sw + ' 0'; x += sw; } w.svg(fr, '', fx, b, B - 10, H - B + 10, [sv('path', { d: d + ' V' + H + ' H' + r1(fx) + ' Z', 'class': 'fw' }), sv('path', { d: d, 'class': 'fl' })]);

			/* the true ridge, in one plane */
			var pl = w.plane(1, 'w-ridge'), all = edge(0, n - 1), defs = sv('defs'), rough = poly(all), W1 = x1 - x0;
			/* the back of the mountain: pale, it belongs to no month */
			w.svg(pl, 'w-back', x0 - 240, x0 + 40, top, B - top, [sv('path', { d: P.poly([[x0 + 30, B], [x0 + 30, Y(val(t0)) + 26], [x0 - 14, Y(val(t0)) + 30], [x0 - 46, Y(val(t0) * 0.66)], [x0 - 92, Y(val(t0) * 0.56)], [x0 - 138, Y(val(t0) * 0.26)], [x0 - 180, Y(val(t0) * 0.2)], [x0 - 236, B]]), 'class': 'bk' }), sv('path', { d: P.poly([[x0 - 14, Y(val(t0)) + 30], [x0 - 46, Y(val(t0) * 0.66)], [x0 - 66, B], [x0 + 30, B], [x0 + 30, Y(val(t0)) + 26]]), 'class': 'bk2' })]);
			if (o.plan && !o.hidden) { var pd = [], m; for (m = t0; m <= t1; m++) if (o.plan[m] != null && m >= o.gap) pd.push([X(m), Y(o.plan[m]) - 1.5]); w.svg(pl, 'w-plan', x0, x1 + 4, top, B - top, [sv('path', { d: path(pd), 'class': 'h' }), sv('path', { d: path(pd) })]); }
			w.svg(pl, '', x0 - 20, x1 + 20, top, B - top, [defs, sv('path', { d: path(all) + ' V' + B + ' H' + r1(x0) + ' Z', 'class': 'w-sh', filter: w.blur(defs, 7, [x0 - 40, top, W1 + 80, B - top]), transform: 'translate(-3 -2)' })]);
			/* inside it, sheets that lie further and further back; what is seen of them is cut by the ridge itself */
			var hole = pl.n.appendChild(el('w-in', { style: 'left:' + r1(x0) + 'px;top:0;width:' + r1(W1) + 'px;height:' + B + 'px;clip-path:path("M' + all.map(function (q) { return pt(q[0] - x0, q[1]); }).join(' L') + ' V' + B + ' H0 Z")' }));
			var deep = o.stairs ? [0.24, 0.17, 0.1, 0.05, 0] : [0.2, 0.14, 0.08, 0.035, 0], hi = B - Y(most), gid = w.id(); G.deep = [];
			P.range({ x0: x0, x1: x1 + 120, cliff: true, B: B, lay: hi > 90 ? 'big' : 'small', seed: P.seedOf(o.seed), deep: deep, cam0: cams[0], eye: w0 * 0.3, snow: B - hi * 0.42, pines: big ? 15 : 11, blur: 'none', top: function (x) { return Y(val(clamp(t0 + (x - x0) / G.u, t0, t1 - 0.4))) + 1; } }).forEach(function (s, i) {
				var df = sv('defs', {}, [sv('linearGradient', { id: gid + i, gradientUnits: 'userSpaceOnUse', x1: 0, y1: r1(B - hi * 0.7), x2: 0, y2: B }, [sv('stop', { offset: 0, 'class': 'ms0' }), sv('stop', { offset: 1, 'class': 'ms1' })])]), b = w.blur(df, 5, [x0 - 80, B - hi - 30, W1 + 260, hi + 60]); K.$$('.rg-s.b', s.g).forEach(function (q) { q.setAttribute('filter', b); });
				s.g.appendChild(sv('rect', { x: x0 - 60, y: r1(B - hi * 0.7), width: W1 + 220, height: r1(hi * 0.7), fill: 'url(#' + gid + i + ')' })); var g = sv('svg', { width: r1(W1 + 200), height: r1(hi + 30), viewBox: r1(x0 - 60) + ' ' + r1(B - hi - 30) + ' ' + r1(W1 + 200) + ' ' + r1(hi + 30), style: 'left:-60px;top:' + r1(B - hi - 30) + 'px', 'aria-hidden': 'true' }, [df, s.g]); hole.appendChild(g); G.deep.push({ n: g, k: s.far });
			});
			/* the way that has been walked is pale; the way to come is the whole colour. Then the cut edge, and a step for every payment made */
			var kids = [], past = edge(0, done), feet = '', under = '', gw = (G.u * (G.u < 3.5 ? 0.68 : 0.76)).toFixed(2); kids.push(sv('path', { d: path(past) + ' V' + B + ' H' + r1(x0) + ' Z', 'class': 'past' })); if (o.now < t1) kids.push(sv('path', { d: 'M' + pt(xn, B) + ' V' + r1(Y(val(o.now))), 'class': 'w-now' }));
			kids.push(sv('path', { d: 'M' + pt(x0, B) + ' L' + path(all).slice(1), 'class': 'sh-e' }));
			for (i = 1; i <= done; i++) { var yy = Y(o.hidden ? val(t0 + i) : o.v[i]), xx = X(t0 + i); if (i === n - 1) break; if (o.stairs) { feet += 'M' + pt(xx - 1, yy) + ' h' + r1(G.u + 1) + ' v4 h' + r1(-G.u - 1) + ' Z '; under += 'M' + pt(xx, yy + 5.4) + ' h' + r1(G.u - 1); } else { feet += 'M' + (xx + 0.3).toFixed(2) + ' ' + r1(yy - 1.4) + ' h' + gw + ' v4.600 h-' + gw + ' Z '; under += 'M' + (xx + 0.3).toFixed(2) + ' ' + r1(yy + 5) + ' h' + gw + ' '; } }
			if (o.stairs) { var y0 = Y(val(t0)); feet += 'M' + pt(x0 - 1, y0) + ' h' + r1(G.u + 1) + ' v4 h' + r1(-G.u - 1) + ' Z '; under += 'M' + pt(x0, y0 + 5.4) + ' h' + r1(G.u - 1); }
			kids.push(sv('path', { d: under, 'class': 'w-st2' }), sv('path', { d: feet, 'class': 'w-st' })); w.svg(pl, '', x0 - 20, x1 + 20, top, B - top + 4, kids);
			if (o.band && !o.hidden) cut(pl, x0, x1);
			/* beyond the gate the rate is not known: thin mist lies on the mountain there */
			if (o.fog) { var fa = X(o.fog[0]), fb = X(o.fog[1]), fl = [], fx1, Rf = P.dice(9); for (fx1 = fa + 60; fx1 < fb; fx1 += 120) fl.push([fx1 + 30 * Rf(), B - (val(o.fog[0]) * G.k) * (0.24 + 0.42 * Rf()), 110 + 50 * Rf(), 16 + 12 * Rf(), 0.62 * (1 - (fx1 - fa) / (fb - fa) * 0.7)]); P.mist(w, w.plane(1.04, 'w-fog'), '', fa - 120, fb + 200, top, B - top, fl); }
			/* the ground, at the height of nothing, with the years on it; it stops at the shore */
			var gp = w.plane(1, 'w-ground'), a = w.reach(1)[0] - 20, gx = x1 + 7, q = H - B, tk = '', lab = el('w-years', { 'data-scrolls': '1' }); var nth = [1, 2, 5, 10].filter(function (k) { return k * 12 * G.u >= 46; })[0] || 10, end = Math.floor(t1 / 12); for (i = Math.ceil(t0 / 12); i * 12 <= t1; i++) { var said = (end - i) % nth === 0; tk += 'M' + pt(X(i * 12), B) + ' v' + (said ? 7 : 4) + ' '; if (!said) continue; var s = el('yr', { style: 'left:' + r1(X(i * 12)) + 'px' }); s.textContent = i; lab.appendChild(s); }
			var body = 'M' + pt(a, B) + ' L' + pt(gx - 1, B) + ' q-7 7 -2 14 t-6 15 t-3 ' + r1(q - 29) + ' L' + pt(a, H) + ' Z'; w.svg(gp, 'rz-ground', a, x1 + 30, B - 2, q + 2, [sv('path', { d: body, 'class': 'gr-s', transform: 'translate(9 0)' }), sv('path', { d: body, 'class': 'gr-s', transform: 'translate(5 0)' }), sv('path', { d: body, 'class': 'gr-a' }), sv('path', { d: 'M' + pt(a, B) + ' L' + pt(gx - 1, B), 'class': 'gr-e' }), sv('path', { d: tk, 'class': 'gr-t' })]); lab.style.top = B + 'px';
			G.marks = {}; o.marks.forEach(function (q) { G.marks[q.kind] = mark(pl, q); }); post(gp, x1);
			G.who = P.walker(w.stage, w.S, w.night);
			/* mist lies where the way is not known yet, and low in the near valley */
			var R = P.dice(P.seedOf('mist' + o.seed)), ml = [], r = w.reach(1.16); for (x = r[0]; x < r[1]; x += (big ? 250 : 190) * (0.7 + 0.7 * R())) { ml.push([x, B + 2, (big ? 120 : 92) * (0.6 + 0.7 * R()), (big ? 20 : 15) * (0.7 + 0.8 * R()), 0.45 + 0.4 * R()]); if (R() > 0.45) ml.push([x + 70, B - 26 - 30 * R(), (big ? 84 : 60) * (0.7 + 0.6 * R()), 9 + 5 * R(), 0.5]); } var mp = w.plane(1.16, 'w-low'); P.mist(w, mp, '', r[0] - 160, r[1] + 160, B - 84, 124, ml);
			var yp = w.plane(1, 'w-yrs'); yp.n.appendChild(lab); P.near(w, 1.42, 'n1', 'near' + o.seed, big ? 44 : 40, big ? 18 : 20, big ? 34 : 26, big ? 170 : 130); if (w.f.pines) P.pine(w, 1.95, w.f.pines, big ? 190 : 150);
			seat(); lastX = null; G.turned = null;
		}
		function poly(p) { return path(p); }

		/* ---- what stands on the way ---- */
		function mark(pl, q) {
			var x = X(q.m), y = Y(val(q.m)), S = (w.big ? 1 : 0.9) * (G.u < 3 ? 0.84 : 1), kids, s;
			if (q.kind === 'flag') kids = [sv('path', { d: 'M0 2 V-36', 'class': 'mk-h' }), sv('path', { d: 'M0 2 V-36', 'class': 'mk-p' }), sv('path', { d: 'M1 -35 C6 -37.600 11 -32.400 19 -35 V-23 C11 -20.400 6 -25.600 1 -23 Z', 'class': 'mk-f' })];
			if (q.kind === 'gate') kids = [sv('path', { d: 'M-15 3 V-50 M15 3 V-50 M-22 -50 H22', 'class': 'gt-h' }), sv('g', { 'class': 'gt-d' }, [sv('path', { d: 'M-13 0 V-33 L0 -37 V0 Z', 'class': 'gt-l' }), sv('path', { d: 'M-9.500 -3 V-30 M-5 -3 V-31.500 M-13 -11 L0 -22', 'class': 'gt-b' })]), sv('g', { 'class': 'gt-e' }, [sv('path', { d: 'M13 0 V-33 L0 -37 V0 Z', 'class': 'gt-l' }), sv('path', { d: 'M9.500 -3 V-30 M5 -3 V-31.500 M13 -11 L0 -22', 'class': 'gt-b' })]), sv('path', { d: 'M-15 3 V-50 M15 3 V-50', 'class': 'gt-p' }), sv('path', { d: 'M-25 -49 L-17 -58 H17 L25 -49 Z', 'class': 'gt-r' }), sv('circle', { cx: 0, cy: -43, r: 13, 'class': 'gt-g' }), sv('path', { d: 'M0 -49 V-46 M-3.500 -46 H3.500 L4.500 -38 H-4.500 Z', 'class': 'gt-m' })];
			if (q.kind === 'car') {
				/* the ride is as long as the months it took off the way */
				var L = q.n * G.u, y2 = Y(val(q.m + q.n)) - y; kids = [sv('path', { d: 'M0 3 L-5 -46 M0 3 L5 -46 M-9 -46 H9 M' + pt(L, y2 + 3) + ' l-5 -49 m5 49 l5 -49 M' + pt(L - 9, y2 - 46) + ' h18', 'class': 'mk-h' }), sv('path', { d: 'M0 3 L-5 -46 M0 3 L5 -46 M-9 -46 H9 M' + pt(L, y2 + 3) + ' l-5 -49 m5 49 l5 -49 M' + pt(L - 9, y2 - 46) + ' h18 M-3 -26 H3', 'class': 'mk-p' }), sv('path', { d: 'M-22 -38 L0 -46 Q' + pt(L / 2, y2 / 2 - 38) + ' ' + pt(L, y2 - 46) + ' L' + pt(L + 22, y2 - 38), 'class': 'cw-h' }), sv('path', { d: 'M-22 -38 L0 -46 Q' + pt(L / 2, y2 / 2 - 38) + ' ' + pt(L, y2 - 46) + ' L' + pt(L + 22, y2 - 38), 'class': 'cw' }),
					sv('g', { 'class': 'cabin' }, [sv('path', { d: 'M0 -44 V-34', 'class': 'mk-p' }), sv('path', { d: 'M-9 -34 H9 L11 -29 V-17 L8 -13 H-8 L-11 -17 V-29 Z', 'class': 'cb' }), sv('path', { d: 'M-8 -28 H-1 V-21 H-8 Z M1 -28 H8 V-21 H1 Z', 'class': 'cb-w' })])];
			}
			s = sv('svg', { 'class': 'w-mark ' + q.kind, width: 10, height: 10, style: 'left:' + r1(x) + 'px;top:' + r1(y) + 'px', 'aria-hidden': 'true' }, [sv('g', { transform: 'scale(' + S + ')' }, kids)]); pl.n.appendChild(s); var cab = s.querySelector('.cabin'); if (cab) cab.style.transform = 'translate(' + r1(q.n * G.u * 0.5) + 'px,' + r1(4) + 'px)'; return { q: q, n: s, cab: cab, L: q.kind === 'car' ? q.n * G.u : 0, x: x, y: y };
		}
		function post(gp, x1) { gp.n.appendChild(sv('svg', { 'class': 'w-mark moor', width: 10, height: 10, style: 'left:' + r1(x1 + 2) + 'px;top:' + w.B + 'px', 'aria-hidden': 'true' }, [sv('path', { d: 'M0 3 V-11', 'class': 'pst' }), sv('ellipse', { cx: 0, cy: -8, rx: 6, ry: 3.2, 'class': 'rg' })])); }
		/* the ride: the cabin goes over and comes back to the middle */
		c.ride = function () { var q = G.marks.car; if (!q || K.reduced()) return; var a = q.L * 0.5; K.play(q.cab, [{ transform: 'translate(' + r1(a) + 'px,4px)' }, { transform: 'translate(0px,-1px)', offset: 0.3 }, { transform: 'translate(' + r1(q.L) + 'px,-1px)', offset: 0.78 }, { transform: 'translate(' + r1(a) + 'px,4px)' }], 900, { easing: 'ease-in-out' }); };

		/* ---- look inside: every payment cut open, side by side along the same months. The whole height is that month's payment; the warm part of it was, or will be, interest ---- */
		function cut(pl, x0, x1) {
			var h = (G.bh = w.big ? 104 : 86), B = w.B, all = '', warm = [], i, x, y; for (i = 1; i < n; i++) { x = X(t0 + i - 1); y = B - h * (1 - o.band.part(t0 + i) / (o.band.all(t0 + i) || 1)); if (i > 1) warm.push([x, warm[warm.length - 1][1]]); warm.push([x, y]); } warm.push([x1, warm[warm.length - 1][1]]);
			for (i = 12; i < n; i += 12) all += 'M' + pt(X(t0 + i), B - h) + ' V' + B + ' '; G.band = pl.n.appendChild(el('w-band', {}, [])); G.bandx = x0;
			w.svg(G.band, '', x0 - 4, x1 + 6, B - h - 4, h + 6, [sv('rect', { x: r1(x0), y: B - h, width: r1(x1 - x0), height: h, 'class': 'bd-a' }), sv('path', { d: 'M' + pt(x0, B - h) + ' L' + warm.map(function (q) { return pt(q[0], q[1]); }).join(' L') + ' V' + (B - h) + ' Z', 'class': 'bd-b' }), sv('path', { d: all, 'class': 'bd-y' }), sv('path', { d: path(warm), 'class': 'bd-l' }), sv('rect', { x: r1(x0), y: B - h, width: r1(x1 - x0), height: h, 'class': 'bd-e' })]);
			G.core = G.band.appendChild(el('w-core', { style: 'top:' + (B - h - 5) + 'px;height:' + (h + 5) + 'px' })); G.band.hidden = !band; G.band.style.opacity = '';
		}
		c.inside = function (on) {
			if (!G.band) return; band = on ? 1 : 0; w.stage.classList.toggle('cut', !!on); G.band.hidden = false; var x = X(pos) - X(t0), W1 = X(t1) - X(t0), shut = 'inset(-10px ' + r1(W1 - x) + 'px 0 ' + r1(x) + 'px)';
			if (K.reduced()) { G.band.hidden = !on; say('frame'); w.paint(); return; } w.paint(); var b = G.band; b.style.width = r1(W1 + 8) + 'px'; b.style.left = '0'; var off = X(t0); shut = 'inset(0 0 0 ' + r1(x + off) + 'px)'; K.play(b.querySelector('svg'), on ? [{ clipPath: 'inset(0 ' + r1(W1 - x) + 'px 0 ' + r1(x) + 'px)' }, { clipPath: 'inset(0 0 0 0)' }] : [{ clipPath: 'inset(0 0 0 0)' }, { clipPath: 'inset(0 ' + r1(W1 - x) + 'px 0 ' + r1(x) + 'px)' }], on ? 460 : 240, { easing: K.ease.out }).then(function () { if (!band) b.hidden = true; }); say('frame');
		};
		c.band = function () { if (!band || !G.bh) return null; var m = clamp(Math.round(pos), t0 + 1, t1), s = o.band.part(m) / (o.band.all(m) || 1); return { m: m, x: c.sx(m) - G.u / 2, top: w.B - G.bh, mid: w.B - G.bh * (1 - s), foot: w.B, all: o.band.all(m), part: o.band.part(m) }; };

		/* ---- the island ---- */
		function seat() { if (thing) { G.seat.appendChild(thing.node); thing.size(G.px); thing.again(); } else { thing = c.thing = window.Thing({ host: G.seat, size: G.px, what: o.isle.what, country: o.isle.country, full: o.isle.full, tone: o.tone, angle: o.isle.angle, pitch: o.isle.pitch, onswap: function () { w.paint(); say('frame'); } }); thing.ready(function () { w.paint(); say('frame'); }); } }
		function hangs() {
			var D = X(t1) - G.a1 - w.cam, rest = X(t1) - G.a1 - cam(o.rest), q = rest > 1 ? D / rest : D / 300, px = G.px, home = G.a1 + px * (G.ashore || 0.4), x = home + (G.restx != null ? (G.restx - home) * q : D * 0.1), k = mix(1, G.far || 1, clamp(q, 0, 1.25)), h = thing.hook, B = w.B;
			var foot = Y(val(eye)) - (drop ? 0 : 2), y = foot - (h.y - 0.5) * px * k + P.smooth(drop) * ((h.y - thing.turf) * px * k - px * (o.isle.dry || 0.15)) + 0; if (pull) x += pull;
			if (kn) { var U = G.use, big = w.big; x = mix(x, U / 2, kn); y = mix(y, B * (big ? 0.56 : 0.6), kn); k = mix(k, big ? 1.5 : 1.34, kn); }
			G.seat.style.zIndex = kn > 0.3 ? 3 : ''; thing.zoom(kn > 0.02 ? 1.5 : 1); thing.node.style.transform = 'translate3d(' + (x - px / 2).toFixed(1) + 'px,' + (y - px / 2).toFixed(1) + 'px,0) scale(' + k.toFixed(4) + ')'; c.isle = { x: x, y: y, k: k, r: px * k / 2, turf: y + (thing.turf - 0.5) * px * k, foot: y + (h.y - 0.5) * px * k };
			var a = angle + tilt + pull * 0.004 + (1 - kn) * -0.42 * clamp(q, 0, 1.2); if (G.turned == null || Math.abs(a - G.turned) > 0.012) { G.turned = a; thing.turn(a); } var hr = Math.round(w.day * 24) / 24; if (hr !== G.hr) { G.hr = hr; thing.hour(hr); }
			/* the chain: from the rock's foot to the ring on the far shore. On the last day it lets go */
			var ax = X(t1) + 2 - w.cam, ay = B - 8, hx = x + (h.x - 0.5) * px * k, hy = c.isle.foot - 4, free = P.smooth(drop * 1.6), op = (1 - P.smooth(kn * 2)) * (1 - P.part(drop, 0.62, 1)); G.chain.style.opacity = op; if (op > 0.01) { hy = mix(hy, B + 6, free); hx = mix(hx, ax + 64, free); var far = Math.hypot(ax - hx, ay - hy), sag = Math.min(70, 10 + far * 0.13) * (1 - free * 0.9), d = 'M' + pt(hx, hy) + ' Q' + pt((hx + ax) / 2, (hy + ay) / 2 + sag) + ' ' + pt(ax, ay); G.links.forEach(function (l) { l.setAttribute('d', d); }); }
		}

		/* ---- each frame ---- */
		function frame() {
			w.cam = cam(eye); w.day = o.day ? o.day(eye) : clamp((eye - o.rest) / (t1 - o.rest || 1), 0, 1); hangs();
			if (w.cam !== G.was) { G.was = w.cam; G.deep.forEach(function (s) { if (s.k) s.n.style.transform = 'translate3d(' + (w.cam * s.k).toFixed(2) + 'px,0,0)'; }); }
			var S = w.S, off = o.stairs ? G.u * 0.5 : 0, x = X(pos) + off * (pos >= t1 - 0.5 ? clamp((t1 - pos) * 2, 0, 1) : 1) - w.cam, y = Y(val(pos)), sl = o.stairs ? 0 : (Y(val(pos + 0.6)) - Y(val(pos - 0.6))) / (1.2 * G.u), moving = walks && lastX !== pos; c.man = { x: x, y: y }; lastX = pos;
			var man = G.who.man, s = 1, op = 1; if (inn) { var dr = o.isle.door, I = c.isle, ex = I.x + (dr[0] - 0.5) * G.px, ey = I.y + (dr[1] - 0.5) * G.px, p1 = P.part(inn, 0, 0.9); x = mix(x, ex, p1); y = mix(y, ey, P.smooth(p1)) - Math.sin(p1 * Math.PI) * 3; s = mix(1, 0.56, p1); op = 1 - P.part(inn, 0.84, 1); if (o.stays) { op = 1; } moving = inn < 0.9; }
			if (G.ghost != null) op *= G.ghost; G.who.go(x + w.cam, moving, inn ? 0 : sl); G.who.light(w.day); man.style.transform = 'translate3d(' + r1(x) + 'px,' + r1(y) + 'px,0) scale(' + s.toFixed(3) + ')'; man.style.opacity = op * (1 - kn); G.who.glow.style.transform = 'translate3d(' + r1(x + 18 * S * s) + 'px,' + r1(y - 20 * S * s) + 'px,0)'; G.who.glow.style.opacity = op * (1 - kn) * (w.night ? 1 : 0.5);
			if (band && G.core) { var b = c.band(); G.core.style.transform = 'translate3d(' + r1(b.x + w.cam - G.u / 2) + 'px,0,0)'; }
			var gate = G.marks.gate; if (gate) { var open = pos > gate.q.m - 4.5; if (open !== gate.open) { gate.open = open; gate.n.classList.toggle('open', open); } }
			c.pos = pos; c.cam = w.cam; say('frame');
		}
		function step(by) { var m = clamp(Math.round(pos), t0, t1); if (m !== c.at) { c.at = m; say('step', m, by); } }

		/* ---- the walk ---- */
		c.go = function (m, ms, by) {
			m = clamp(Math.round(m), t0, t1); w.halt('fling'); if (kn) c.near(false); var a = pos, e = eye, far = Math.abs(X(m) - X(a)); if (ms == null) ms = clamp(300 + far * 0.55, 320, 900); if (m !== t1 || far > 0.5) land(0); walks = true; G.ghost = null; var tell = by || 'go'; if (c.at !== m) { c.at = m; say('step', m, tell, true); }
			if (far < 0.01 && Math.abs(e - m) < 0.01) { rest(); return Promise.resolve(); } return w.move('walk', ms, function (p) { var q = P.inout(p); pos = p >= 1 ? m : mix(a, m, q); eye = p >= 1 ? m : mix(e, m, q); }, rest);
		};
		/* straight to a month, as the map under the picture is drawn along */
		c.set = function (m) { w.halt('walk'); if (kn) c.near(false); land(0); walks = true; place(m); w.wake(); step('hand'); };
		function rest() { walks = false; G.who.stand(); if (pos === t1 && drop < 1) land(1); say('rest', c.at); }
		/* the last day: the chain lets go, the island comes down to the shore, and the walker goes in */
		function land(on) { var a = drop, b = inn; if (on ? a === 1 : !a && !b) return; if (on) w.move('land', 860, function (p) { drop = mix(a, 1, p < 1 ? settle(P.part(p, 0, 0.62)) : 1); walks = true; inn = mix(b, 1, P.part(p, 0.46, 1)); }, function () { walks = false; G.who.stand(); w.stage.classList.add('home'); say('rest', c.at); say('home', true); }); else { w.stage.classList.remove('home'); w.move('land', 260, function (p) { drop = mix(a, 0, P.out(p)); inn = b * (1 - P.part(p, 0, 0.5)); }); say('home', false); } }
		/* down onto the water, a little under, and up to rest */
		function settle(p) { return p < 0.7 ? Math.pow(p / 0.7, 1.9) * 1.07 : 1 + 0.07 * Math.cos((p - 0.7) / 0.3 * Math.PI / 2) * (1 - (p - 0.7) / 0.3); }
		function place(m) { pos = eye = clamp(m, t0, t1); }

		var grab = null, hand = {
			down: function (p) { grab = null; },
			start: function (p) { if (kn) { grab = { tilt: tilt }; return; } var on = c.man && Math.hypot(p.x - c.man.x, p.y - (c.man.y - 24)) < 40; w.halt('walk'); land(0); walks = true; grab = { at: pos, man: on, e: eye }; },
			pan: function (p, d) { if (!grab) return; if (kn) { tilt = clamp(grab.tilt + d.x * 0.008, -2.8, 2.8); w.wake(); return; } var g = grab.man ? 2.4 : -1, m = grab.at + g * d.x / G.u, lo = t0, hi = t1; if (m < lo) m = lo - (lo - m) * 0.18; if (m > hi) m = hi + (m - hi) * 0.18; grab.to = m; if (K.reduced()) m = Math.round(m); place(m); eye = clamp(m, t0 - 6, t1 + 3); w.wake(); step('hand'); },
			up: function (p, d) { if (!grab) return; if (kn) { var v0 = clamp(d.v, -2, 2), a0 = tilt; w.move('spin', 420, function (q) { tilt = clamp(a0 + v0 * 0.7 * P.out(q), -2.8, 2.8); }); return; } var g = grab.man ? 0.6 : -1, to = pos + g * d.v * 260 / G.u, near = null; to = clamp(to, t0, t1); (o.stops || []).forEach(function (s) { if (Math.abs(s - to) < Math.max(1.5, 12 / G.u) && (near == null || Math.abs(s - to) < Math.abs(near - to))) near = s; }); grab = null; c.go(near == null ? to : near, clamp(200 + Math.abs(to - pos) * G.u * 0.9, 200, 620), 'hand'); },
			press: function (p) { var I = c.isle; if (kn) { c.near(false); return; } if (Math.hypot(p.x - I.x, p.y - I.y) < I.r * 0.82) { c.near(true); return; } var q = G.marks.car; if (q && Math.abs(p.x - (q.x - w.cam + q.L / 2)) < 34 && Math.abs(p.y - (q.y - 24)) < 34) { c.go(q.q.m); c.ride(); return; } var m = t0 + (p.x + w.cam - G.left) / G.u; if (m >= t0 - 1 && m <= t1 + 1 && p.y > c.top(clamp(m, t0, t1)) - 34) c.go(m); }
		};
		/* nearer: the island comes to the middle and turns under the finger */
		c.near = function (on) { on = !!on; if (on === !!c.close) return; c.close = on; if (on && c.at === t1 && drop) { /* it comes off the shore for a moment */ } w.stage.classList.toggle('near', on); var a = kn, b = on ? 1 : 0, t = tilt; w.move('near', on ? 380 : 320, function (p) { kn = mix(a, b, P.out(p)); if (!on) tilt = t * (1 - P.out(p)); }, function () { say('frame'); }); say('near', on); };

		/* ---- the arrival: from the thing itself, back over the whole way it was bought by, to where he stands today ---- */
		c.arrive = function (ms) {
			if (K.reduced()) return Promise.resolve(); ms = ms || 880; w.still(); var to = o.rest; kn = 1; pos = to; c.playing = true; c.close = false; w.stage.classList.remove('near', 'home'); K.$$('.w-near, .w-pine', w.stage).forEach(function (q) { K.play(q, [{ opacity: 0 }, { opacity: 1 }], 300, { delay: ms * 0.3 }); });
			if (to === t1) { drop = inn = 0; eye = pos = t0; walks = true; return w.move('walk', ms, function (p) { var q = P.inout(P.part(p, 0.06, 0.7)); kn = 1 - P.cubic(P.part(p, 0, 0.34)); eye = pos = mix(t0, t1, q); drop = settle(P.part(p, 0.68, 0.95)); if (p >= 1) { kn = 0; drop = 1; eye = pos = t1; } }, function () { c.playing = false; c.at = t1; w.move('land', 420, function (p) { inn = p; walks = true; }, function () { walks = false; G.who.stand(); w.stage.classList.add('home'); say('rest', c.at); say('home', true); }); say('rest', c.at); }); }
			eye = t1; G.ghost = 0; return w.move('walk', ms, function (p) { kn = 1 - P.cubic(P.part(p, 0, 0.62)); eye = mix(t1, to, P.cubic(P.part(p, 0.08, 1))); G.ghost = P.part(p, 0.72, 0.9); if (p >= 1) { kn = 0; eye = to; G.ghost = null; } }, function () { c.playing = false; c.at = to; say('rest', c.at); });
		};
		/* and away: the thing comes to the middle again and the land goes from under it */
		c.leave = function () { if (K.reduced()) return Promise.resolve(); c.playing = true; var a = kn; say('frame'); K.play(w.stage.querySelector('.w-ridge'), [{ transform: w.stage.querySelector('.w-ridge').style.transform }, { transform: w.stage.querySelector('.w-ridge').style.transform + ' translateY(70px)', opacity: 0 }], 380, { easing: 'ease-in', fill: 'forwards' }); return w.move('near', 400, function (p) { kn = mix(a, 1, P.inout(p)); }); };

		c.fit = function (more) { if (more) Object.assign(o, more); w.still(); kn = 0; tilt = 0; c.close = false; pos = eye = c.at; drop = inn = pos === t1 ? 1 : 0; w.build(); if (drop) w.stage.classList.add('home'); if (band) { G.band.hidden = false; w.stage.classList.add('cut'); } w.paint(); };
		c.pull = function (dx) { pull = dx; w.paint(); };
		c.avoid = function () { var a = [], I = c.isle; if (I && !c.close) a.push({ l: I.x - I.r * 0.74, r: I.x + I.r * 0.8, t: I.y - I.r * 0.86, b: I.y + I.r * (drop ? 0.2 : 0.8) }); if (c.man && !c.close && inn < 0.5) a.push({ l: c.man.x - 14, r: c.man.x + 20, t: c.man.y - 66 * w.S, b: c.man.y }); return a; };
		c.off = function () { w.off(); if (thing) thing.off(); }; c.still = function () { w.still(); }; c.halt = function (k) { w.halt(k); };
		w = c.w = window.World({ host: o.host, css: o.css, seed: o.seed, cls: 'way' + (o.stairs ? ' stairs' : ''), warm: o.tone === 'c1' || o.tone === 'c4', fit: fit, draw: draw, frame: frame, hand: hand, theme: function () { if (band) c.inside(true); say('theme'); } });
		function begin() { w.build(); if (drop) w.stage.classList.add('home'); } c.begin = begin; begin(); return c;
	};
})();
