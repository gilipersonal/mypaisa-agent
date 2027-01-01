/* MA-503: pensions. The life after work, kept behind a garden gate until an age: what one looks forward to.
   Workplace: a, a rocking chair on its porch, a blanket over its back; b, two deckchairs under one parasol. SIPP, chosen by oneself: a hammock between two palms at the water. NPS: a jhoola, the swing seat of an Indian home.
   In every one the same gate stands at the front: its bars are the rays of a rising sun, and on the sun is the age it opens (o.age, or nothing). It is shut; with o.lock === false it stands open.
   o.look (0, 1, 2 ...) tells two pensions of one type apart: another cloth, another side for the gate. At night the lanterns are lit. */
(function () {
	'use strict';
	var Pic = window.Pic, PI = Math.PI, TAU = PI * 2, arc = Pic.arc, strip = Pic.strip, flats = {};

	/* ---- the colours of the place: the kit's own, its pale blues kept blue, and warm wood ---- */
	function hues(S, C) {
		var h = {}, T = S.T, H = { wood: S.c('sand').lerp(S.c('gold'), 0.34), bark: S.c('sand', 'deep').lerp(S.c('gold', 'deep'), 0.45), gold: C.gold, white: C.white, cream: C.wall, tone: C.tone, deep: C.deep, line: C.line, ink: C.ink, sand: S.c('sand', 'lit'), water: S.c('water') }; H.ray = C.gold.clone().lerp(C.white, 0.08); H.sun = C.gold;
		/* gold and wood turn olive and grey under the blue light of the night: warmed, but for what is lit by itself */
		if (S.night) { H.gold = C.gold.clone(); [H.gold, H.wood, H.bark].forEach(function (c) { c.r *= 1.55; c.g *= 1.12; c.b *= 0.62; }); } H.shade = C.wall.clone().lerp(C.tone, 0.16);
		C.tone.getHSL(h, T.SRGBColorSpace); function up(t) { return new T.Color().setHSL(h.h, Math.max(h.s, 0.7), h.l + (1 - h.l) * t, T.SRGBColorSpace); }
		H.lit = up(0.2); H.pale = up(S.night ? 0.42 : 0.5); H.wash = up(S.night ? 0.6 : 0.76); return H;
	}
	/* ---- shapes the kit has no word for ---- */
	/* loose triangles; both: seen from either side */
	function skin(S, list, both) {
		var n = list.length, p = new Float32Array(n * 9 * (both ? 2 : 1)), i = 0, g = new S.T.BufferGeometry(); function put(t) { t.forEach(function (v) { p[i++] = v[0]; p[i++] = v[1]; p[i++] = v[2]; }); }
		list.forEach(put); if (both) list.forEach(function (t) { put([t[0], t[2], t[1]]); }); g.setAttribute('position', new S.T.BufferAttribute(p, 3)); return g;
	}
	function quad(out, a, b, c, d) { out.push([a, b, c], [a, c, d]); }
	/* cloth: a line of [x, y] hung from z0 to z1 */
	function cloth(S, pts, z0, z1) { var out = [], i; for (i = 0; i < pts.length - 1; i++) quad(out, [pts[i][0], pts[i][1], z1], [pts[i + 1][0], pts[i + 1][1], z1], [pts[i + 1][0], pts[i + 1][1], z0], [pts[i][0], pts[i][1], z0]); return skin(S, out, true); }
	/* the ten figures, each one line of a pen in a box 1 wide and 1.6 high */
	function bow(x, y, rx, ry, a, z, n) { var out = [], i; for (i = 0; i <= n; i++) { var k = (a + (z - a) * i / n) * PI / 180; out.push([x + Math.cos(k) * rx, y + Math.sin(k) * ry]); } return out; }
	function figure(d) {
		switch (d) {
			case '0': return bow(0.5, 0.8, 0.42, 0.72, 90, 450, 12); case '1': return [[0.16, 1.2], [0.56, 1.52], [0.56, 0.08]];
			case '2': return bow(0.5, 1.1, 0.4, 0.42, 165, -38, 6).concat([[0.1, 0.08], [0.94, 0.08]]); case '3': return bow(0.46, 1.16, 0.38, 0.36, 150, -80, 6).concat(bow(0.46, 0.46, 0.42, 0.38, 80, -150, 7));
			case '4': return [[0.7, 0.08], [0.7, 1.52], [0.06, 0.48], [0.98, 0.48]]; case '5': return [[0.86, 1.52], [0.24, 1.52], [0.18, 0.86]].concat(bow(0.46, 0.54, 0.42, 0.46, 110, -145, 8));
			case '6': return [[0.72, 1.52], [0.34, 1.16], [0.1, 0.72]].concat(bow(0.5, 0.5, 0.41, 0.42, 165, -195, 11)); case '7': return [[0.08, 1.52], [0.92, 1.52], [0.36, 0.08]];
			case '8': return bow(0.5, 1.16, 0.34, 0.36, -90, 270, 9).concat(bow(0.5, 0.44, 0.41, 0.37, 90, -270, 10)); default: return [[0.28, 0.08], [0.66, 0.44], [0.9, 0.88]].concat(bow(0.5, 1.1, 0.41, 0.42, -15, 345, 11));
		}
	}
	/* a pen line as a flat ribbon that faces +z */
	function ribbon(out, pts, w, z) { var n = pts.length, L = [], R = [], i; for (i = 0; i < n; i++) { var a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], p = pts[i], d1 = [p[0] - a[0], p[1] - a[1]], d2 = [b[0] - p[0], b[1] - p[1]], l1 = Math.hypot(d1[0], d1[1]) || 1, l2 = Math.hypot(d2[0], d2[1]) || 1, n1 = i ? [-d1[1] / l1, d1[0] / l1] : [-d2[1] / l2, d2[0] / l2], n2 = i < n - 1 ? [-d2[1] / l2, d2[0] / l2] : n1, m = [n1[0] + n2[0], n1[1] + n2[1]], k = Math.min(1.9, 2 / Math.max(0.3, m[0] * m[0] + m[1] * m[1])) * w / 2; L.push([p[0] + m[0] * k, p[1] + m[1] * k, z]); R.push([p[0] - m[0] * k, p[1] - m[1] * k, z]); } for (i = 0; i < n - 1; i++) quad(out, R[i], R[i + 1], L[i + 1], L[i]); }
	function number(S, p, text, x, y, h, z, col, d) { var k = h / 1.6, step = 1.26 * k, x0 = x - (text.length * step - 0.26 * k) / 2, out = []; text.split('').forEach(function (c, i) { ribbon(out, figure(c).filter(function (v, j, l) { return d > 1 || l.length < 7 || c === '5' || c === '2' || j % 2 === 0 || j === l.length - 1; }).map(function (q) { return [x0 + i * step + q[0] * k, y + q[1] * k]; }), 0.24 * k, z); }); p.add(skin(S, out), { col: col }); }
	function ageOf(o) { var a = Math.round(+o.age); return a > 0 && a < 100 ? String(a) : ''; }

	/* ---- the gate: two posts, an arched leaf whose bars are rays, a sun with the age on it. w, h, up: how wide, how high at its posts, how much the arch rises; r: the sun ---- */
	var GATE = { w: 0.82, h: 0.5, up: 0.3, r: 0.3, y: 0.13, rays: [20, 55, 90, 125, 160] };
	function rayEnd(a) { var l = GATE.r, c = GATE.w / 2 - 0.05; while (l < 1 && Math.abs(Math.cos(a) * l) < c && GATE.y + Math.sin(a) * l < GATE.h - 0.05 + GATE.up * (1 - Math.pow(Math.cos(a) * l / c, 2))) l += 0.01; return l; }
	function gateTop() { var i, out = []; for (i = 0; i <= 6; i++) { var f = 1 - i / 3; out.push([f * (GATE.w / 2 - 0.035), GATE.h + GATE.up * (1 - f * f)]); } return out; }
	function gate(p, C, o, H, x, z, k, d) {
		var S = o.S, q = p.sub([x, 0, z], 0, k), w = GATE.w, t = 0.065, shut = o.lock !== false, text = ageOf(o);
		[-1, 1].forEach(function (s) { q.box(0.13, 0.84, 0.13, { at: [s * (w / 2 + 0.08), 0, 0], col: H.white }).add(new S.T.ConeGeometry(0.13, 0.13, 4, 1, true).rotateY(PI / 4).translate(0, 0.065, 0), { at: [s * (w / 2 + 0.08), 0.84, 0], col: H.tone }); });
		var g = q.sub([-w / 2, 0.05, 0], shut ? 0 : -1.2).sub([w / 2, 0, 0]), line = gateTop(); if (d < 2) line = line.filter(function (v, i) { return i % 2 === 0; });
		g.cut(strip([[w / 2 - 0.035, 0]].concat(line, [[0.035 - w / 2, 0]]), t), 0.07, { col: H.tone }); g.box(w - 0.05, 0.1, 0.07, { at: [0, GATE.y - 0.1, 0], col: H.tone });
		GATE.rays.forEach(function (a) { a *= PI / 180; var l = rayEnd(a); g.sub([0, GATE.y, 0], [0, 0, a - PI / 2]).box(0.055, l - 0.2, 0.035, { at: [0, 0.2, 0], col: H.ray, glow: true }); });
		g.cut(arc(0, GATE.y, GATE.r, 0, PI, d < 2 ? 6 : 9), 0.1, { col: H.sun, glow: true }); if (text) number(S, g, text, 0, GATE.y + 0.03, 0.21, 0.052, H.line, d);
	}
	/* a low picket fence along x */
	function pickets(p, H, x0, x1, z, h, n) { var i; for (i = 0; i < n; i++) { var x = x0 + (x1 - x0) * (n < 2 ? 0 : i / (n - 1)); p.cut([[-0.05, 0], [0.05, 0], [0.05, h - 0.05], [0, h], [-0.05, h - 0.05]], 0.035, { at: [x, 0, z], col: H.white }); } p.box(Math.abs(x1 - x0), 0.04, 0.03, { at: [(x0 + x1) / 2, h * 0.5, z - 0.03], col: H.white }); }
	/* the garden's front: m is 1 with the gate on the right, -1 on the left */
	function front(p, C, o, H, z, m, d) { gate(p, C, o, H, m * 0.62, z, 0.84, d); pickets(p, H, -m * 0.98, m * 0.1, z, 0.28, d < 2 ? 4 : 7); }
	/* a lantern that is lit at night: on the ground, or hung from a hook (hang: its top is at y) */
	function lantern(p, H, x, y, z, k, hang) { var q = p.sub([x, y, z], 0.4, k); if (hang) { q.box(0.022, 0.12, 0.022, { at: [0, -0.12, 0], col: H.line }); q = q.sub([0, -0.42, 0]); } q.drum(0.1, 0.1, 0.03, { col: H.line, sides: 6 }).drum(0.075, 0.085, 0.19, { at: [0, 0.03, 0], col: H.sun, sides: 6, glow: true }).drum(0.115, 0.02, 0.1, { at: [0, 0.22, 0], col: H.line, sides: 6 }); }
	/* the ground each stands on: a soft square, its edge a little uneven; seed moves the unevenness */
	function ground(rx, rz, cz, seed, n) { var pts = [], i; for (i = 0; i < n; i++) { var a = (i + 0.5) / n * TAU, c = Math.cos(a), q = Math.sin(a), k = Math.pow(Math.pow(Math.abs(c), 3.2) + Math.pow(Math.abs(q), 3.2), -1 / 3.2) * (1 + 0.022 * Math.sin(a * 3 + seed) + 0.018 * Math.sin(a * 5 + seed * 2)); pts.push([c * k * rx, cz + q * k * rz]); } return pts; }
	function patch(p, seed, rx, rz, cz, h, col) { p.lay(ground(rx, rz, cz, seed, 16), h, { col: col }); }
	function level(o) { return o.det === undefined ? 2 : o.det; }
	/* how a thing that hangs comes to rest, t from 0 to 1 */
	function sway(t, far) { return t === undefined || t >= 1 ? 0 : far * Math.cos(t * PI * 3.5) * (1 - t) * (1 - t); }
	function at(t) { return { t: t < 0 ? 0 : t > 1 ? 1 : t }; }

	/* ---- two deckchairs under a parasol ---- */
	var SLING = [[-0.5, 1.0], [-0.34, 0.68], [-0.17, 0.43], [0.02, 0.3], [0.2, 0.31], [0.42, 0.47]], RAILS = [[[0.44, 0], [-0.54, 1.06], 1], [[-0.5, 0], [0.46, 0.5], 0.9]];
	function deckchair(p, C, o, H, x, z, turn, k, flip, d) {
		var S = o.S, q = p.sub([x, 0, z], turn - PI / 2, k), w = 0.34, i, n = d < 2 ? 3 : 5, a = flip ? H.cream : H.tone, b = flip ? H.tone : H.cream, line = d < 2 ? [SLING[0], SLING[2], SLING[3], SLING[5]] : SLING;
		for (i = 0; i < n; i++) q.add(cloth(S, line, -w + 2 * w * i / n, -w + 2 * w * (i + 1) / n), { col: i % 2 ? b : a });
		[-1, 1].forEach(function (s) { RAILS.forEach(function (r) { var e = s * (w + 0.045) * r[2]; q.bar([r[0][0], r[0][1], e], [r[1][0], r[1][1], e], 0.08, { col: H.wood, sides: 4 }); }); });
		q.bar([-0.5, 1.02, -w - 0.06], [-0.5, 1.02, w + 0.06], 0.075, { col: H.wood, sides: 4 }); if (d > 1) q.bar([0.43, 0.48, -w - 0.06], [0.43, 0.48, w + 0.06], 0.075, { col: H.wood, sides: 4 });
	}
	/* one panel of a parasol from a to b: its corners from the tip down, open from 0 to 1 */
	function panel(a, b, h, R, open) {
		var r = R * (0.1 + 0.9 * open), drop = R * 0.44 + (1 - open) * R * 0.8, P = function (g, l, y) { return [Math.sin(g) * l, y, Math.cos(g) * l]; }, y1 = h - drop * 0.3, y2 = h - drop;
		return { tip: P(a, 0, h), a1: P(a, r * 0.54, y1), b1: P(b, r * 0.54, y1), a2: P(a, r, y2), b2: P(b, r, y2), low: P((a + b) / 2, r * 0.97, y2 - R * 0.13) };
	}
	var TURN = 0.2;
	function parasol(p, C, o, H, x, z, h, R, look, d, m) {
		var S = o.S, n = 8, i, q = p.sub([x, 0, z], [0.07, 0, -0.1 * m]), open = o.t === undefined ? 1 : Math.min(1, 1 - Math.pow(1 - o.t, 3)); if (d > 1) q.drum(0.2, 0.17, 0.09, { col: H.cream, sides: 8 }); q.bar([0, 0, 0], [0, h, 0], 0.08, { col: H.wood, sides: 5 });
		for (i = 0; i < n; i++) {
			var P = panel(i / n * TAU + TURN, (i + 1) / n * TAU + TURN, h, R, open), top = [], rim = [], back = [];
			/* look 0 is striped by panels; 1 is blue with a cream border, 2 cream with a blue one */
			top.push([P.tip, P.a1, P.b1]); quad(look ? top : top, P.a1, P.a2, P.b2, P.b1); rim.push([P.a2, P.low, P.b2]); back.push([P.a2, P.b2, P.low]); quad(back, P.a1, P.b1, P.b2, P.a2);
			var cream = look === 2 || (look === 0 && i % 2 === 1); q.add(skin(S, top), { col: cream ? H.cream : H.tone }); q.add(skin(S, rim), { col: look === 1 ? H.cream : look === 2 ? H.tone : cream ? H.cream : H.tone }); q.add(skin(S, back), { col: cream ? H.shade : H.deep });
			if (look) { var e = [], lift = function (v, k) { return [v[0] * k, v[1] + 0.012, v[2] * k]; }, mid = function (u, v, f) { return [u[0] + (v[0] - u[0]) * f, u[1] + (v[1] - u[1]) * f, u[2] + (v[2] - u[2]) * f]; }; quad(e, lift(mid(P.a1, P.a2, 0.55), 1.006), lift(P.a2, 1.006), lift(P.b2, 1.006), lift(mid(P.b1, P.b2, 0.55), 1.006)); q.add(skin(S, e), { col: look === 1 ? H.cream : H.tone }); }
		}
		q.ball(0.07, { at: [0, h + 0.05, 0], fine: d > 1 ? 1 : 0, col: H.gold });
	}
	window.Things.add('workplace_pension', 'b', {
		say: 'Two deckchairs under one parasol, behind a garden gate that stays shut until its age.',
		move: { say: 'The parasol opens.', at: at },
		draw: function (p, C, o) {
			var H = hues(o.S, C), look = (o.look || 0) % 3, d = level(o), m = o.side || (look === 1 ? -1 : 1);
			patch(p, look, 1.18, 1.12, 0.02, 0.05, H.sand);
			parasol(p, C, o, H, 0.04 * m, -0.36, 2.02, 1.08, look, d, m); deckchair(p, C, o, H, -0.5 * m, -0.02, 0.58 * m, 0.95, look === 2, d); deckchair(p, C, o, H, 0.44 * m, -0.34, 0.58 * m, 0.95, look === 2, d);
			if (d > 1) { var t = p.sub([0.02 * m, 0.04, 0.36]); t.drum(0.16, 0.16, 0.03, { at: [0, 0.26, 0], col: H.wood, sides: 8 }).box(0.05, 0.27, 0.05, { col: H.bark }); lantern(t, H, 0, 0.29, 0, 0.8); }
			front(p, C, o, H, 0.96, m, d);
		},
		low: function (p, C, o) {
			var H = hues(o.S, C), S = o.S, look = (o.look || 0) % 3, n = 6, h = 2.02, a = [], b = [], i; lowGate(p, S, H); panes(p, S, H.wood, [wall(-0.05, 0.05, 0, h - 0.4, -0.36)], true);
			for (i = 0; i < n; i++) { var P = panel(i / n * TAU, (i + 1) / n * TAU, h, 1.1, 1); (i % 2 ? a : b).push([P.tip, P.a2, P.b2]); } panes(p, S, look === 2 ? H.cream : H.tone, a, false, { at: [0, 0, -0.36] }); panes(p, S, look === 1 ? H.tone : H.cream, b, false, { at: [0, 0, -0.36] });
			[[-0.52, -0.02], [0.44, -0.34]].forEach(function (q) { var c = p.sub([q[0], 0, q[1]], 0.58 - PI / 2, 0.95), w = 0.36, l = [SLING[0], SLING[3], SLING[5]], k = function (z0, z1, up) { return [0, 1].map(function (j) { return [[l[j][0], l[j][1] + up, z0], [l[j][0], l[j][1] + up, z1], [l[j + 1][0], l[j + 1][1] + up, z1], [l[j + 1][0], l[j + 1][1] + up, z0]]; }); }; panes(c, S, H.tone, k(-w, w, 0)); panes(c, S, H.cream, k(-0.12, 0.12, 0.012)); panes(c, S, H.wood, [[[0.42, 0, w], [0.5, 0, w], [-0.16, 0.62, w], [-0.24, 0.62, w]], [[-0.52, 0, w], [-0.44, 0, w], [0.46, 0.5, w], [0.38, 0.5, w]]]); });
		},
		flat: function (f, o) { flats.b(f, o); }
	});
	/* ---- the same four for a crowd: only the faces that are seen ---- */
	function wall(x0, x1, y0, y1, z) { return [[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]]; }
	function floor(x0, x1, z0, z1, y) { return [[x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]]; }
	function panes(p, S, col, list, both, o) { var out = []; list.forEach(function (q) { if (q.length === 4) quad(out, q[0], q[1], q[2], q[3]); else out.push(q); }); p.add(skin(S, out, both), Object.assign({ col: col }, o)); }
	function lowGate(p, S, H) { var a = arc(0.62, 0.1, 0.27, 0, PI, 4); panes(p, S, H.white, [wall(0.2, 0.3, 0, 0.72, 0.96), wall(0.94, 1.04, 0, 0.72, 0.96)]); panes(p, S, H.sun, [[a[0], a[1], a[2]], [a[0], a[2], a[3]], [a[0], a[3], a[4]]].map(function (t) { return t.map(function (v) { return [v[0], v[1], 0.96]; }); }), false, { glow: true }); }

	/* ---- a rocking chair on its porch. Its sides are drawn from the side: [z, y] corners, x across ---- */
	var ROCK = { w: 0.46, R: 1.55, a: 0.52, seat: 0.62, k: 1.06, x: -0.2, z: -0.12, turn: 0.82, post: [[-0.4, 0.1], [-0.47, 0.72], [-0.74, 1.72]], leg: [[0.36, 0.08], [0.4, 0.98]], arm: [[-0.52, 0.94], [0.52, 1.02]] };
	function runner(n) { var out = [], i; for (i = 0; i <= n; i++) { var a = -ROCK.a * 1.12 + ROCK.a * 2.1 * i / n; out.push([Math.sin(a) * ROCK.R, ROCK.R - Math.cos(a) * ROCK.R]); } return out; }
	/* across the back at a height v from 0 to 1, along the slope of its posts */
	function slope(v) { var a = ROCK.post[1], b = ROCK.post[2]; return [a[0] + (b[0] - a[0]) * v, a[1] + (b[1] - a[1]) * v]; }
	function rocker(p, C, o, H, m, look, d) {
		var r = ROCK, i, n = d > 1 ? 4 : 3, q = p.sub([r.x * m, 0.13, r.z], [0, r.turn * m, 0], r.k).sub([0, 0, 0], [sway(o.t, 0.2), 0, 0]), cloth3 = look === 2 ? H.cream : H.tone, band = look === 2 ? H.tone : H.cream, lean = Math.atan2(r.post[1][0] - r.post[2][0], r.post[2][1] - r.post[1][1]);
		[-1, 1].forEach(function (s) {
			var e = q.sub([s * r.w, 0, 0], -PI / 2); e.cut(strip(runner(d > 1 ? 7 : 4), 0.1), 0.1, { col: H.bark, top: H.wood }); e.bar([r.leg[0][0], r.leg[0][1], 0], [r.leg[1][0], r.leg[1][1], 0], 0.1, { col: H.wood }); e.bar([r.post[0][0], r.post[0][1], 0], [r.post[1][0], r.post[1][1], 0], 0.11, { col: H.wood }).bar([r.post[1][0], r.post[1][1], 0], [r.post[2][0], r.post[2][1], 0], 0.1, { col: H.wood });
			e.cut(strip([r.arm[0], [0.2, 0.97], r.arm[1]], 0.075), 0.15, { col: H.wood, top: H.sand });
		});
		q.box(r.w * 2, 0.08, 0.9, { at: [0, r.seat - 0.08, -0.03], col: H.bark, top: H.wood }); q.cut(Pic.round(r.w * 2 - 0.12, 0.17, 0.07, d > 1 ? 2 : 1), 0.84, { at: [0, r.seat, -0.02], bevel: d > 1 ? 0.04 : 0, col: cloth3, top: look === 2 ? H.white : H.lit });
		/* the back: a rail on top, slats, and a blanket thrown over it, in stripes */
		var top = slope(1), foot = slope(0.06), b = q.sub([0, foot[1], foot[0]], [-lean, 0, 0]), L = Math.hypot(top[0] - foot[0], top[1] - foot[1]); b.cut([[-r.w - 0.08, L - 0.1], [r.w + 0.08, L - 0.1], [r.w + 0.08, L + 0.06], [r.w * 0.5, L + 0.17], [-r.w * 0.5, L + 0.17], [-r.w - 0.08, L + 0.06]], 0.1, { col: H.wood, top: H.sand }); for (i = 0; i < n; i++) b.box(0.08, L - 0.08, 0.05, { at: [(i - (n - 1) / 2) * r.w * 1.72 / n, 0, 0], col: H.wood });
		[[0, 0.17, cloth3], [0.17, 0.1, band], [0.27, 0.32, cloth3], [0.59, 0.1, band], [0.69, 0.22, cloth3]].forEach(function (c) { b.box(r.w * 1.36, L * c[1] * 1.02, 0.14, { at: [0, L * c[0] + 0.1, 0.03], col: c[2] }); }); b.box(r.w * 1.36, 0.05, 0.2, { at: [0, L + 0.13, -0.01], col: cloth3, top: look === 2 ? H.white : H.lit });
		if (d > 1) q.sub([0.05, r.seat + 0.17, -0.3], [-0.42, 0, 0.16]).cut(Pic.round(0.44, 0.38, 0.08, 1), 0.14, { bevel: 0.04, col: H.gold });
	}
	window.Things.add('workplace_pension', 'a', {
		say: 'A rocking chair with a blanket on its porch, behind a garden gate that stays shut until its age.',
		move: { say: 'The chair rocks to rest.', at: at },
		draw: function (p, C, o) {
			var H = hues(o.S, C), look = (o.look || 0) % 3, d = level(o), m = o.side || (look === 1 ? -1 : 1), i, n = d > 1 ? 6 : 3;
			/* the porch: its boards, and a step */
			p.box(2.16, 0.1, 1.62, { at: [0, 0, -0.06], col: H.cream }); for (i = 0; i < n; i++) p.box(2.1, 0.03, 1.56 / n - 0.03, { at: [0, 0.1, -0.84 + 1.56 * (i + 0.5) / n], col: i % 2 ? H.sand : H.wood }); rocker(p, C, o, H, m, look === 1 ? 2 : 0, d); front(p, C, o, H, 0.96, m, d);
		},
		low: function (p, C, o) {
			var H = hues(o.S, C), S = o.S, r = ROCK, q = p.sub([r.x, 0.12, r.z], [0, r.turn, 0], r.k), t = slope(1), b = slope(0), L = runner(2), w = r.w; lowGate(p, S, H); panes(p, S, H.wood, [floor(-1.08, 1.08, -0.86, 0.76, 0.12)]); panes(p, S, H.cream, [wall(-1.08, 1.08, 0, 0.12, 0.76)]);
			[-w, w].forEach(function (x) { panes(q, S, H.wood, L.slice(1).map(function (v, i) { return [[x, L[i][1], L[i][0]], [x, v[1], v[0]], [x, v[1] + 0.12, v[0]], [x, L[i][1] + 0.12, L[i][0]]]; }).concat([[[x, 0.05, 0.3], [x, 0.05, 0.42], [x, 1, 0.46], [x, 1, 0.34]], [[x, 0.94, -0.52], [x, 1.0, 0.52], [x, 1.08, 0.52], [x, 1.02, -0.52]]]), true); });
			q.box(w * 2, 0.24, 0.9, { at: [0, r.seat - 0.06, 0], col: H.tone, top: H.lit }); panes(q, S, H.tone, [[[-w, b[1], b[0]], [w, b[1], b[0]], [w, t[1], t[0]], [-w, t[1], t[0]]]], true); panes(q, S, H.cream, [[[-w, 1.05, slope(0.33)[0] + 0.03], [w, 1.05, slope(0.33)[0] + 0.03], [w, 1.2, slope(0.48)[0] + 0.03], [-w, 1.2, slope(0.48)[0] + 0.03]]]);
		},
		flat: function (f, o) { flats.a(f, o); }
	});

	/* ---- a hammock between two palms ---- */
	var PALMS = [{ x: -0.94, z: -0.2, h: 1.76, lean: -0.1, turn: 0.5 }, { x: 0.94, z: -0.2, h: 2.06, lean: 0.06, turn: 1.1 }], HANG = { x: 0.8, y: 1.14, tie: 1.34, sag: 0.62, w: 0.54, z: -0.1, post: 0.95 };
	function trunk(q, n) { var out = [], i; for (i = 0; i <= n; i++) { var f = i / n; out.push([q.x + q.lean * (f * f * 0.9 + 0.1 * f), q.h * f, q.z]); } return out; }
	/* a leaf: three lines of points, its two edges and its rib */
	function frond(c, a, L, n) { var out = [], j, cs = Math.sin(a), sn = Math.cos(a); for (j = 0; j <= n; j++) { var t = j / n, l = L * (t - 0.1 * t * t), y = 0.3 * Math.sin(t * 2.2) - 0.44 * t * t, w = 0.19 * Math.sin(0.35 + t * 2.75); out.push([[c[0] + cs * l - sn * w, c[1] + y - w * 0.55, c[2] + sn * l + cs * w], [c[0] + cs * l, c[1] + y, c[2] + sn * l], [c[0] + cs * l + sn * w, c[1] + y - w * 0.55, c[2] + sn * l - cs * w]]); } return out; }
	function fronds(q, c, m) { var out = [], i; for (i = 0; i < m; i++) out.push({ a: q.turn + i / m * TAU + (i % 3 - 1) * 0.1, L: 0.62 + (i * 5 % 3) * 0.05, dark: i % 2 === 0 }); return out; }
	function palm(p, S, H, q, d) {
		var n = d > 1 ? 4 : 2, pts = trunk(q, n), i, c = pts[n], k = d > 1 ? 3 : 2; for (i = 0; i < n; i++) p.bar(pts[i], [pts[i + 1][0], pts[i + 1][1] + 0.02, pts[i + 1][2]], 0.2 - i * 0.08 / n, { col: i % 2 ? H.wood : H.bark, sides: d > 1 ? 6 : 5 });
		fronds(q, c, d > 1 ? 7 : 6).forEach(function (l) { var f = frond(c, l.a, l.L, k), out = [], j; for (j = 0; j < k; j++) { quad(out, f[j][0], f[j + 1][0], f[j + 1][1], f[j][1]); quad(out, f[j][1], f[j + 1][1], f[j + 1][2], f[j][2]); } p.add(skin(S, out, true), { col: l.dark ? H.deep : H.tone, top: l.dark ? H.tone : H.lit }); });
		if (d > 1) [0.3, 2.6].forEach(function (a) { p.ball(0.075, { at: [c[0] + Math.sin(a) * 0.1, c[1] - 0.05, c[2] + Math.cos(a) * 0.1], fine: 0, col: H.bark }); });
	}
	/* the hammock's cloth: u along it from tree to tree, v across it, the far edge a little higher so that one looks into it */
	function hung(u, v) { var e = Math.sin(Math.max(0, Math.min(1, u)) * PI), s = v * 2 - 1; return [-HANG.x + 2 * HANG.x * u * 1 + 0, HANG.y - HANG.sag * e + s * s * 0.17 * e - s * 0.11 * e, HANG.z + s * (0.05 + (HANG.w - 0.05) * Math.pow(e, 0.55))]; }
	window.Things.add('sipp', 'a', {
		say: 'A hammock slung between two palms, behind a garden gate that stays shut until its age.',
		move: { say: 'The hammock swings to rest.', at: at },
		draw: function (p, C, o) {
			var S = o.S, H = hues(S, C), look = (o.look || 0) % 3, d = level(o), m = o.side || (look === 1 ? -1 : 1), i, j, n = d > 1 ? 8 : 5, k = d > 1 ? 5 : 3, a = look === 2 ? H.cream : H.tone, b = look === 2 ? H.tone : H.cream;
			patch(p, look + 1, 1.22, 1.0, 0.14, 0.05, H.sand); PALMS.forEach(function (q) { palm(p, S, H, { x: q.x * m, z: q.z, h: q.h, lean: q.lean * m, turn: q.turn }, d); });
			var g = p.sub([0, HANG.tie, HANG.z], [sway(o.t, 0.5), 0, 0]).sub([0, -HANG.tie, -HANG.z]);
			for (i = 0; i < k; i++) { var out = []; for (j = 0; j < n; j++) quad(out, hung(j / n, i / k), hung(j / n, (i + 1) / k), hung((j + 1) / n, (i + 1) / k), hung((j + 1) / n, i / k)); g.add(skin(S, out, true), { col: i % 2 ? b : a }); }
			[-1, 1].forEach(function (s) { [0, 1].forEach(function (v) { var e = hung(s > 0 ? 1 : 0, v); g.bar([s * HANG.post, HANG.tie, HANG.z], e, 0.035, { col: H.wood, sides: 3 }); }); });
			if (d > 1) { g.sub([-0.42 * m, 0.8, HANG.z - 0.03], [-0.2, 0.1 * m, -0.55 * m]).cut(Pic.round(0.34, 0.15, 0.06, 1), 0.38, { bevel: 0.03, col: H.gold }); lantern(p, H, -0.66 * m, 0.04, 0.44, 1.1); }
			front(p, C, o, H, 0.96, m, d);
		},
		low: function (p, C, o) {
			var H = hues(o.S, C), S = o.S, look = (o.look || 0) % 3, i, j, leaves = []; lowGate(p, S, H);
			PALMS.forEach(function (q) { var c = trunk(q, 1)[1], i; panes(p, S, H.wood, [[[q.x - 0.1, 0, q.z], [q.x + 0.1, 0, q.z], [c[0] + 0.06, c[1], q.z], [c[0] - 0.06, c[1], q.z]]], true); for (i = 0; i < 5; i++) { var f = frond(c, q.turn + i / 5 * TAU, 0.86, 2); leaves.push([f[1][0], f[2][1], c], [c, f[2][1], f[1][2]]); } }); panes(p, S, H.tone, leaves);
			for (i = 0; i < 3; i++) { var h = []; for (j = 0; j < 3; j++) h.push([hung(j / 3, i / 3), hung(j / 3, (i + 1) / 3), hung((j + 1) / 3, (i + 1) / 3), hung((j + 1) / 3, i / 3)]); panes(p, S, (i % 2 === 0) === (look !== 2) ? H.deep : H.cream, h); }
		},
		flat: function (f, o) { flats.sipp(f, o); }
	});

	/* ---- a jhoola: two turned posts, a cusped arch, a seat on four brass chains ---- */
	var SWING = { W: 1.0, top: 1.74, z: -0.16, y: 0.42, e: 0.76, d: 0.38, post: [[0.09, 0.14], [0.13, 0.25], [0.07, 0.36], [0.1, 0.82], [0.07, 1.2], [0.13, 1.32], [0.09, 1.44], [0.09, 1.7]] };
	/* the arch: five foils between the posts, their cusps pointing in */
	function foils(n) { var W = SWING.W - 0.05, top = SWING.top + 0.02, y = top - 0.4, m = 5, i, j, out = [[W, top], [W, y]]; for (i = 0; i < m; i++) for (j = 0; j < n; j++) { var a = (i + j / n) / m * PI, b = 0.13 * Math.pow(Math.sin(j / n * PI), 0.75); out.push([Math.cos(a) * (W - 0.1 + b * 0.6), y + Math.sin(a) * (0.16 + b)]); } return out.concat([[-W + 0.1, y], [-W, y], [-W, top]]); }
	window.Things.add('nps', 'a', {
		say: 'A jhoola, the swing seat of an Indian home, behind a garden gate that stays shut until its age.',
		move: { say: 'The swing comes to rest.', at: at },
		draw: function (p, C, o) {
			var S = o.S, H = hues(S, C), look = (o.look || 0) % 3, d = level(o), m = o.side || (look === 1 ? -1 : 1), W = SWING.W, top = SWING.top, i, z = SWING.z, y = SWING.y, paint = look === 2 ? H.cream : H.tone, line = d > 1 ? SWING.post : SWING.post.filter(function (v, j) { return j % 2; });
			p.box(2.36, 0.07, 1.86, { at: [0, 0, 0.16], col: H.wash }); p.box(1.7, 0.02, 1.06, { at: [0, 0.07, -0.08], col: H.pale });
			[-1, 1].forEach(function (s) { var q = p.sub([s * W, 0.07, z]); q.box(0.26, 0.15, 0.3, { col: paint === H.tone ? H.deep : H.cream }); q.add(new S.T.LatheGeometry(line.map(function (v) { return new S.T.Vector2(v[0], v[1]); }), d > 1 ? 6 : 5), { col: paint, top: paint === H.tone ? H.lit : H.white }); q.drum(0.1, 0.05, 0.09, { at: [0, top + 0.06, 0], col: H.gold, sides: 6 }).ball(0.085, { at: [0, top + 0.21, 0], fine: 0, col: H.gold }).add(new S.T.ConeGeometry(0.035, 0.1, 5), { at: [0, top + 0.32, 0], col: H.gold }); });
			p.box(2.34, 0.17, 0.24, { at: [0, top - 0.01, z], col: H.tone, top: H.lit }); p.cut(foils(d > 1 ? 4 : 2), 0.08, { at: [0, 0, z], col: H.cream });
			/* the seat swings from the beam */
			var E = SWING.e, F = SWING.d, s = p.sub([0, top, z], [sway(o.t, 0.42), 0, 0]).sub([0, -top, 0]); s.box(E * 2, 0.09, F * 2, { at: [0, y, 0], col: H.wood }).cut(Pic.round(E * 2 - 0.08, 0.17, 0.07, 1), F * 2 - 0.06, { at: [0, y + 0.09, 0.01], bevel: d > 1 ? 0.04 : 0, col: H.wash, top: H.white });
			[-1, 1].forEach(function (e) { [-F + 0.05, F - 0.05].forEach(function (f) { s.bar([e * (E - 0.05), y, f], [e * (E - 0.05), top, f * 0.3], 0.055, { col: H.gold, sides: d > 1 ? 4 : 3 }); }); s.add(new S.T.CylinderGeometry(0.17, 0.17, F * 2 - 0.16, d > 1 ? 8 : 6).rotateX(PI / 2), { at: [e * (E - 0.24), y + 0.42, 0.03], col: H.tone, top: H.lit }); if (d > 1) s.add(new S.T.CircleGeometry(0.09, 6), { at: [e * (E - 0.24), y + 0.42, F - 0.045], col: H.gold }); });
			if (d > 1) { s.cut(strip([[E - 0.05, 0.56], [0.4, 0.66], [0, 0.71], [-0.4, 0.66], [0.05 - E, 0.56]], 0.08), 0.06, { at: [0, y, -F + 0.03], col: H.wood }); for (i = 0; i < 7; i++) s.box(0.05, 0.56, 0.04, { at: [-0.63 + i * 0.21, y + 0.08, -F + 0.03], col: H.wood }); } else s.box(E * 2 - 0.1, 0.52, 0.05, { at: [0, y + 0.09, -F + 0.03], col: H.wood });
			[[-0.2, H.gold], [0.2, H.tone]].forEach(function (q) { s.sub([q[0], y + 0.25, -0.14], [-0.25, 0, 0]).cut(Pic.round(0.4, 0.38, 0.07, 1), 0.13, { bevel: d > 1 ? 0.04 : 0, col: q[1] }); });
			front(p, C, o, H, 0.96, m, d);
		},
		low: function (p, C, o) {
			var H = hues(o.S, C), S = o.S, W = SWING.W, top = SWING.top, z = SWING.z, paint = (o.look || 0) % 3 === 2 ? H.cream : H.tone; lowGate(p, S, H);
			panes(p, S, paint, [wall(-W - 0.08, -W + 0.08, 0, top, z), wall(W - 0.08, W + 0.08, 0, top, z)], true); panes(p, S, H.lit, [wall(-1.1, 1.1, top, top + 0.16, z + 0.1), floor(-1.1, 1.1, z - 0.1, z + 0.1, top + 0.16)]); panes(p, S, H.gold, [[[-W - 0.09, top + 0.16, z], [-W + 0.09, top + 0.16, z], [-W, top + 0.38, z]], [[W - 0.09, top + 0.16, z], [W + 0.09, top + 0.16, z], [W, top + 0.38, z]], wall(-0.74, -0.67, 0.6, top, z + 0.16), wall(0.67, 0.74, 0.6, top, z + 0.16)]);
			panes(p, S, H.cream, [[[-W, top, z + 0.01], [-W, top - 0.5, z + 0.01], [-W + 0.5, top, z + 0.01]], [[W, top, z + 0.01], [W - 0.5, top, z + 0.01], [W, top - 0.5, z + 0.01]]]); panes(p, S, H.wash, [wall(-0.76, 0.76, 0.42, 0.68, z + 0.38), floor(-0.76, 0.76, z - 0.36, z + 0.38, 0.68)]); panes(p, S, H.wood, [wall(-0.72, 0.72, 0.68, 1.12, z - 0.33)]); panes(p, S, H.gold, [wall(-0.4, 0, 0.68, 1.05, z - 0.1)]); panes(p, S, H.tone, [wall(0, 0.4, 0.68, 1.05, z - 0.1)]);
		},
		flat: function (f, o) { flats.nps(f, o); }
	});

	/* ------------------------------------------------------------------ the flat twins: the same points seen from the same side, with no 3D */
	function hsl(hex, t) { var c = [1, 3, 5].map(function (i) { return parseInt(hex.slice(i, i + 2), 16) / 255; }), M = Math.max(c[0], c[1], c[2]), m = Math.min(c[0], c[1], c[2]), l = (M + m) / 2, d = M - m || 1e-6, s = Math.max(0.7, d / (1 - Math.abs(2 * l - 1))), h = (M === c[0] ? (c[1] - c[2]) / d + 6 : M === c[1] ? (c[2] - c[0]) / d + 2 : (c[0] - c[1]) / d + 4) % 6; l += (1 - l) * t; var C = (1 - Math.abs(2 * l - 1)) * s, x = C * (1 - Math.abs(h % 2 - 1)), o = l - C / 2, q = [[C, x, 0], [x, C, 0], [0, C, x], [0, x, C], [x, 0, C], [C, 0, x]][Math.floor(h)]; return '#' + q.map(function (v) { return ('0' + Math.round(Math.max(0, Math.min(1, v + o)) * 255).toString(16)).slice(-2); }).join(''); }
	function dyes(f) { var n = f.night, t = f.c('tone'), D = { tone: t, deep: f.c('tone-deep'), line: f.c('tone-dark'), lit: hsl(t, n ? 0.14 : 0.2), pale: hsl(t, n ? 0.34 : 0.5), wash: hsl(t, n ? 0.5 : 0.76), cream: n ? f.mix('cream', 'tone', 0.24) : f.c('cream'), white: n ? f.mix('white', 'tone', 0.16) : f.c('white'), gold: f.c('gold'), glow: n ? f.c('glass') : f.c('gold'), sand: n ? f.mix('sand', 'tone', 0.2) : f.c('sand-lit') }; D.wood = f.mix('sand', 'gold', 0.34); if (n) D.wood = f.mix(D.wood, 'sand-lit', 0.25); D.bark = f.mix('sand-deep', 'gold-deep', 0.45); return D; }
	/* an eye at the left, a little above: V.poly a surface, V.face only if it looks at us, V.line a rod; each face takes the light from its own slope */
	function Eye(f, D, k, dx, dy, map, box) {
		var ey = -0.38, eu = 0.2, cy = Math.cos(ey), sy = Math.sin(ey), cu = Math.cos(eu), su = Math.sin(eu), V = { D: D, map: map }, L = [-0.52, 0.72, 0.46];
		V.at = function (v) { v = map(v); var X = v[0] * cy - v[2] * sy, Y = v[1] * cu - (v[0] * sy + v[2] * cy) * su; if (box) { box[0] = Math.min(box[0], X); box[1] = Math.max(box[1], X); box[2] = Math.min(box[2], Y); box[3] = Math.max(box[3], Y); } return [X * k + dx, -Y * k + dy]; };
		function d(q, open) { return 'M' + q.map(function (p) { return p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join('L') + (open ? '' : 'Z'); }
		function lit(pts) { var w = pts.map(map), n = [0, 0, 0], i, l; for (i = 0; i < w.length; i++) { var a = w[i], b = w[(i + 1) % w.length]; n[0] += (a[1] - b[1]) * (a[2] + b[2]); n[1] += (a[2] - b[2]) * (a[0] + b[0]); n[2] += (a[0] - b[0]) * (a[1] + b[1]); } l = Math.hypot(n[0], n[1], n[2]) || 1; if (n[0] * sy * cu + n[1] * su + n[2] * cy * cu < 0) l = -l; return (n[0] * L[0] + n[1] * L[1] + n[2] * L[2]) / l; }
		function shade(col, pts) { var b = lit(pts); if (b > 0.62 && (col === D.tone || col === D.deep || col === D.lit)) return hsl(col, Math.min(0.12, (b - 0.62) * 0.36)); return b > 0.62 ? window.Flat.mix(col, D.white, Math.min(0.12, (b - 0.62) * 0.34)) : window.Flat.mix(col, D.line, Math.min(0.34, (0.62 - b) * 0.36)); }
		V.poly = function (col, pts, plain) { var q = pts.map(V.at); if (!f) return V; var c = plain ? col : shade(col, pts); f.path(c, d(q), c, 0.5); return V; };
		V.face = function (col, pts) { var q = pts.map(V.at), a = 0, i; for (i = 0; i < q.length; i++) { var n = q[(i + 1) % q.length]; a += q[i][0] * n[1] - n[0] * q[i][1]; } if (a < 0) V.poly(col, pts); return V; };
		V.line = function (col, pts, w) { var q = pts.map(V.at); if (f) f.line(col, d(q, true), w * k); return V; };
		V.sub = function (at, turn, s) { turn = typeof turn === 'number' ? [0, turn, 0] : turn || [0, 0, 0]; s = s || 1; var c = turn.map(Math.cos), n = turn.map(Math.sin); return Eye(f, D, k, dx, dy, function (v) { var x = v[0] * s, y = v[1] * s, z = v[2] * s, a = x * c[2] - y * n[2], b = x * n[2] + y * c[2], e = a * c[1] + z * n[1], g = -a * n[1] + z * c[1], h = b * c[0] - g * n[0], i = b * n[0] + g * c[0]; return map([e + at[0], h + at[1], i + at[2]]); }, box); };
		/* an outline of [x, y] corners between z0 and z1; a box is one */
		V.slab = function (pts, z0, z1, col, cap) { var a = 0; pts.forEach(function (p, i) { var q = pts[(i + 1) % pts.length]; a += p[0] * q[1] - q[0] * p[1]; }); if (a < 0) pts = pts.slice().reverse(); pts.forEach(function (p, i) { var q = pts[(i + 1) % pts.length]; V.face(col, [[p[0], p[1], z1], [p[0], p[1], z0], [q[0], q[1], z0], [q[0], q[1], z1]]); }); return V.face(cap || col, pts.map(function (p) { return [p[0], p[1], z1]; })); };
		V.box = function (x0, x1, y0, y1, z0, z1, col) { return V.slab([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], z0, z1, col); };
		/* a turned post: its outline as we see it, the side away from the sun in shade */
		V.turned = function (line, x, z, col) { function side(a, b) { return line.map(function (v) { return [x + cy * v[0] * b, v[1], z - sy * v[0] * b]; }).concat(line.slice().reverse().map(function (v) { return [x + cy * v[0] * a, v[1], z - sy * v[0] * a]; })); } V.poly(col, side(-1, 1), true); return V.poly(window.Flat.mix(col, D.line, 0.24), side(0.25, 1), true); };
		V.ball = function (x, y, z, r, col) { var q = V.at([x, y, z]); V.at([x, y + r, z]); if (f) { f.oval(window.Flat.mix(col, D.line, 0.14), q[0], q[1], r * k); f.oval(col, q[0] - r * k * 0.18, q[1] - r * k * 0.18, r * k * 0.74); } return V; };
		return V;
	}
	/* drawn once to measure it, then again so that it fills its box and stands on its foot */
	function picture(draw, small) { return function (f, o) { if (f.small) return small(f, dyes(f), o); var D = dyes(f), b = [1e9, -1e9, 1e9, -1e9], id = function (v) { return v; }; draw(Eye(null, D, 1, 0, 0, id, b), D, o); var k = Math.min(99 / (b[1] - b[0]), 98 / (b[3] - b[2])); draw(Eye(f, D, k, -(b[0] + b[1]) / 2 * k, b[2] * k - 0.5, id), D, o); }; }
	function flatGround(V, D, pts, h, col) { var low = pts.map(function (v) { return [v[0], 0, v[1]]; }), top = pts.map(function (v) { return [v[0], h, v[1]]; }); V.poly(window.Flat.mix(col, D.line, 0.3), low, true); V.poly(window.Flat.mix(col, D.line, 0.3), low.map(function (v) { return [v[0], h / 2, v[2]]; }), true); V.poly(col, top, true); }
	function flatFront(V, D, o) {
		var z = 0.96, i, n = 7, text = ageOf(o), g = V.sub([0.62, 0, z], 0, 0.84), w = GATE.w, shut = o.lock !== false;
		V.line(D.white, [[-0.98, 0.14, z - 0.03], [0.1, 0.14, z - 0.03]], 0.04); for (i = 0; i < n; i++) { var x = -0.98 + 1.08 * i / (n - 1); V.slab([[x - 0.05, 0], [x + 0.05, 0], [x + 0.05, 0.23], [x, 0.28], [x - 0.05, 0.23]], z - 0.02, z + 0.02, D.white); }
		[-1, 1].forEach(function (s) { var x = s * (w / 2 + 0.08); g.box(x - 0.065, x + 0.065, 0, 0.84, -0.065, 0.065, D.white); [[-1, 1, -1, -1], [-1, 1, 1, 1]].forEach(function (e, j) { var r = 0.092; g.face(D.tone, j ? [[x - r, 0.84, r], [x + r, 0.84, r], [x, 0.97, 0]] : [[x - r, 0.84, -r], [x - r, 0.84, r], [x, 0.97, 0]]); }); });
		var l = g.sub([-w / 2, 0.05, 0], shut ? 0 : -1.2).sub([w / 2, 0, 0]); GATE.rays.forEach(function (a) { a *= PI / 180; var e = rayEnd(a); l.line(D.glow, [[Math.cos(a) * 0.26, GATE.y + Math.sin(a) * 0.26, 0], [Math.cos(a) * e, GATE.y + Math.sin(a) * e, 0]], 0.05); });
		l.line(D.tone, [[w / 2 - 0.035, 0.03, 0]].concat(gateTop().map(function (v) { return [v[0], v[1], 0]; }), [[0.035 - w / 2, 0.03, 0]]), 0.062); l.box(-w / 2 + 0.02, w / 2 - 0.02, GATE.y - 0.1, GATE.y, -0.035, 0.035, D.tone); l.poly(D.glow, arc(0, GATE.y, GATE.r, 0, PI, 12).map(function (v) { return [v[0], v[1], 0.05]; }), true);
		var k = 0.21 / 1.6, step = 1.26 * k, x0 = -(text.length * step - 0.26 * k) / 2; text.split('').forEach(function (c, i) { l.line(D.line, figure(c).map(function (q) { return [x0 + i * step + q[0] * k, GATE.y + 0.03 + q[1] * k, 0.055]; }), 0.036); });
	}
	function flatLantern(V, D, x, y, z, k, hang) { var q = V.sub([x, y, z], 0, k); if (hang) { q.line(D.line, [[0, 0, 0], [0, -0.12, 0]], 0.03); q = q.sub([0, -0.42, 0]); } q.turned([[0.1, 0], [0.1, 0.03]], 0, 0, D.line).turned([[0.075, 0.03], [0.085, 0.22]], 0, 0, D.glow).turned([[0.115, 0.22], [0.02, 0.32]], 0, 0, D.line); }

	function flatChair(V, D, x, z) {
		var q = V.sub([x, 0, z], 0.58 - PI / 2, 0.95), w = 0.34, i, rails = function (s) { RAILS.forEach(function (r) { var e = s * (w + 0.045) * r[2]; q.line(s < 0 ? D.bark : D.wood, [[r[0][0], r[0][1] + 0.03, e], [r[1][0], r[1][1], e]], 0.062); }); };
		rails(-1); for (i = 0; i < 5; i++) { var a = -w + 2 * w * i / 5, b = a + 2 * w / 5, c = i % 2 ? D.cream : D.tone; [[0, 1, 2, 3], [3, 4, 5]].forEach(function (j) { q.poly(c, j.map(function (n) { return [SLING[n][0], SLING[n][1], a]; }).concat(j.slice().reverse().map(function (n) { return [SLING[n][0], SLING[n][1], b]; }))); }); }
		q.line(D.wood, [[-0.5, 1.02, -w - 0.05], [-0.5, 1.02, w + 0.05]], 0.06).line(D.wood, [[0.43, 0.48, -w - 0.05], [0.43, 0.48, w + 0.05]], 0.06); rails(1);
	}
	flats.b = picture(function (V, D, o) {
		flatGround(V, D, ground(1.18, 1.12, 0.02, 0, 16), 0.05, D.sand); flatChair(V, D, 0.44, -0.34); var h = 2.02, n = 8, i, P, q = V.sub([0.04, 0, -0.36], [0.07, 0, -0.1]), list = []; q.line(D.wood, [[0, 0.08, 0], [0, h - 0.3, 0]], 0.075); flatChair(V, D, -0.5, -0.02);
		for (i = 0; i < n; i++) list.push(panel(i / n * TAU + TURN, (i + 1) / n * TAU + TURN, h, 1.08, 1)); q.poly(D.deep, list.map(function (p) { return p.a2; }), true); list.forEach(function (p, i) { var c = i % 2 ? D.cream : D.tone; q.face(c, [p.a2, p.low, p.b2]); q.face(c, [p.a1, p.a2, p.b2, p.b1]); q.face(c, [p.tip, p.a1, p.b1]); }); q.ball(0, h + 0.05, 0, 0.07, D.gold);
		var t = V.sub([0.02, 0.04, 0.36]); t.line(D.bark, [[0, 0.02, 0], [0, 0.26, 0]], 0.05).turned([[0.16, 0.26], [0.16, 0.3]], 0, 0, D.wood); flatLantern(t, D, 0, 0.3, 0, 0.8); flatFront(V, D, o);
	}, function (f, D, o) {
		var k = 54, e = Eye(f, D, k, -9, -1, function (v) { return v; }).sub([0, 0, 0], 0.66 - PI / 2, 1), w = 0.3, L = [[-0.46, 1.0], [-0.2, 0.5], [0.02, 0.33], [0.24, 0.33], [0.44, 0.46]];
		f.line(D.wood, 'M8 -66L8 -3', 6); e.line(D.bark, [[0.42, 0.04, -w], [-0.5, 1.02, -w]], 0.1).line(D.bark, [[-0.46, 0.04, -w], [0.46, 0.48, -w]], 0.1);
		[[-w, -0.1, D.tone], [-0.1, 0.1, D.wash], [0.1, w, D.tone]].forEach(function (q) { e.poly(q[2], L.map(function (v) { return [v[0], v[1], q[0]]; }).concat(L.slice().reverse().map(function (v) { return [v[0], v[1], q[1]]; })), true); });
		e.line(D.wood, [[0.42, 0.04, w], [-0.5, 1.02, w]], 0.11).line(D.wood, [[-0.46, 0.04, w], [0.46, 0.48, w]], 0.11).line(D.wood, [[-0.48, 1.0, -w], [-0.48, 1.0, w]], 0.1);
		f.path(D.tone, 'M-43 -64C-39 -86 -20 -98 6 -98C32 -98 48 -86 50 -64L38 -58L23 -64L7 -58L-9 -64L-28 -58Z'); f.path(D.pale, 'M-28 -58L-9 -64C-8 -80 -2 -92 6 -98C-13 -92 -26 -78 -28 -58Z'); f.path(D.pale, 'M23 -64L38 -58C37 -78 23 -92 6 -98C16 -90 23 -79 23 -64Z'); f.oval(D.gold, 6, -97, 5);
	});

	flats.a = picture(function (V, D, o) {
		var r = ROCK, w = r.w, i, q, side; V.box(-1.08, 1.08, 0, 0.1, -0.87, 0.75, D.cream); for (i = 0; i < 6; i++) { var z = -0.84 + 0.26 * i; V.poly(i % 2 ? D.sand : D.wood, [[-1.05, 0.13, z], [1.05, 0.13, z], [1.05, 0.13, z + 0.24], [-1.05, 0.13, z + 0.24]], true); } V.poly(window.Flat.mix(D.wood, D.line, 0.26), [[-0.75, 0.135, 0.3], [0.3, 0.135, 0.42], [0.75, 0.135, -0.3], [-0.2, 0.135, -0.62]], true);
		q = V.sub([r.x, 0.13, r.z], r.turn, r.k); side = function (s, c) { var x = s * w, L = function (l, t, col) { q.line(col || c, l.map(function (v) { return [x, v[1], v[0]]; }), t); }; L(runner(8).map(function (v) { return [v[0], v[1] + 0.05]; }), 0.1, s > 0 ? D.bark : window.Flat.mix(D.wood, D.bark, 0.4)); L(r.leg, 0.085); L(r.post, 0.09); L([[r.arm[0][0], r.arm[0][1] + 0.03], [r.arm[1][0], r.arm[1][1] + 0.03]], 0.1, s > 0 ? c : D.sand); };
		side(1, D.bark); var at2 = function (v, x, lift) { var c = slope(v); return [x, c[1] + 0.03, c[0] + (lift || 0)]; }, band = function (a, b, x, col, lift) { q.poly(col, [at2(a, -x, lift), at2(a, x, lift), at2(b, x, lift), at2(b, -x, lift)]); };
		[-0.3, -0.1, 0.1, 0.3].forEach(function (x) { q.line(D.wood, [at2(0, x), at2(0.95, x)], 0.06); }); band(0.9, 1.1, w + 0.06, D.wood, 0); band(0.02, 1.1, w * 0.72, D.tone, 0.07); [[0.24, 0.34], [0.66, 0.76]].forEach(function (b) { band(b[0], b[1], w * 0.72, D.cream, 0.075); });
		q.box(-w, w, r.seat - 0.08, r.seat, -0.46, 0.42, D.wood); q.slab(Pic.round(w * 2 - 0.08, 0.18, 0.07, 3).map(function (v) { return [v[0], v[1] + r.seat]; }), -0.42, 0.42, D.lit, D.tone).poly(D.lit, [[-w + 0.09, r.seat + 0.18, 0.4], [w - 0.09, r.seat + 0.18, 0.4], [w - 0.09, r.seat + 0.18, -0.4], [-w + 0.09, r.seat + 0.18, -0.4]]); q.sub([0.05, r.seat + 0.18, -0.26], [-0.42, 0, 0.16]).slab(Pic.round(0.42, 0.36, 0.08, 3), -0.06, 0.06, D.gold); side(-1, D.wood); flatFront(V, D, o);
	}, function (f, D, o) {
		/* from the side, as a rocking chair is known */
		f.line(D.bark, 'M-46 -13Q-4 7 40 -13', 8); f.line(D.wood, 'M-22 -6L-27 -48L-41 -95M20 -7L22 -58', 8); f.line(D.tone, 'M-20 -50L-32 -90', 15); f.line(D.cream, 'M-29 -64L-20 -67M-34 -80L-25 -83', 5); f.rect(D.tone, -29, -45, 56, 13, 6); f.rect(D.lit, -29, -45, 56, 6, 3); f.line(D.wood, 'M-28 -62L28 -62', 8);
	});

	flats.sipp = picture(function (V, D, o) {
		flatGround(V, D, ground(1.22, 1.0, 0.14, 1, 16), 0.05, D.sand); var crowns = [], i, j, k = 5, n = 10;
		PALMS.forEach(function (q) { var l = trunk(q, 4), c = l[4]; for (i = 0; i < 4; i++) V.line(i % 2 ? D.wood : D.bark, [l[i], l[i + 1]], 0.17 - i * 0.02); crowns.push([q, c]); });
		[1, -1].forEach(function (s) { [0, 1].forEach(function (v) { V.line(D.wood, [[s * HANG.post, HANG.tie, HANG.z], hung(s > 0 ? 1 : 0, v)], 0.03); }); });
		for (i = 0; i < k; i++) { var pts = [], back = []; for (j = 0; j <= n; j++) { pts.push(hung(j / n, (i + 1) / k)); back.unshift(hung(j / n, i / k)); } V.poly(window.Flat.mix(i % 2 ? D.cream : D.tone, D.line, i < 2 ? 0.16 : 0), pts.concat(back), true); if (i === 2) V.sub([-0.42, 0.8, HANG.z - 0.03], [-0.2, 0.1, -0.55]).slab(Pic.round(0.34, 0.15, 0.06, 2), -0.19, 0.19, D.gold); }
		crowns.forEach(function (q) { fronds(q[0], q[1], 7).sort(function (a, b) { return Math.cos(a.a) - Math.cos(b.a); }).forEach(function (l) { var e = frond(q[1], l.a, l.L, 4), c = l.dark ? D.tone : D.lit; [0, 1].forEach(function (s) { V.poly(c, e.map(function (v) { return v[s]; }).concat(e.slice().reverse().map(function (v) { return v[s + 1]; }))); }); }); [-0.08, 0.08].forEach(function (x) { V.ball(q[1][0] + x, q[1][1] - 0.06, q[1][2] + 0.1, 0.075, D.bark); }); });
		flatLantern(V, D, -0.66, 0.04, 0.44, 1.1); flatFront(V, D, o);
	}, function (f, D, o) {
		f.line(D.wood, 'M-28 -3Q-24 -36 -29 -66', 8); f.line(D.wood, 'M28 -3Q24 -42 29 -76', 8);
		f.path(D.tone, 'M-27 -50Q0 -28 27 -50Q20 -9 0 -9Q-20 -9 -27 -50Z'); f.line(D.pale, 'M-23 -39Q0 -16 23 -39', 5);
		[[-29, -68], [29, -79]].forEach(function (c) { [[-20, 11, 17, 'tone'], [20, 11, 17, 'tone'], [-11, 20, 7, 'lit'], [11, 20, 7, 'lit'], [-13, -11, 9, 'tone'], [13, -11, 9, 'tone']].forEach(function (l) { var a = 'M' + c[0] + ' ' + c[1] + 'Q' + (c[0] + l[0] * 0.6) + ' ' + (c[1] - l[2]) + ' ' + (c[0] + l[0]) + ' ' + (c[1] + l[1]) + 'Q' + (c[0] + l[0] * 0.5) + ' ' + (c[1] - l[2] + 15) + ' ' + c[0] + ' ' + (c[1] + 5) + 'Z'; f.path(D[l[3]], a); }); });
	});

	flats.nps = picture(function (V, D, o) {
		var W = SWING.W, top = SWING.top, z = SWING.z, y = SWING.y, E = SWING.e, F = SWING.d, i, post = function (x) { V.box(x - 0.13, x + 0.13, 0.07, 0.22, z - 0.15, z + 0.15, D.deep); V.turned(SWING.post.map(function (v) { return [v[0], v[1] + 0.07]; }), x, z, D.tone); };
		V.box(-1.18, 1.18, 0, 0.07, -0.77, 1.09, D.wash); V.poly(D.pale, [[-0.85, 0.08, 0.45], [0.85, 0.08, 0.45], [0.85, 0.08, -0.61], [-0.85, 0.08, -0.61]], true); V.poly(window.Flat.mix(D.pale, D.line, 0.22), [[-0.5, 0.085, 0.3], [0.85, 0.085, 0.3], [0.85, 0.085, -0.5], [-0.5, 0.085, -0.5]], true);
		post(W); V.slab(foils(6), z - 0.04, z + 0.04, D.cream); V.box(-1.17, 1.17, top - 0.01, top + 0.16, z - 0.12, z + 0.12, D.tone);
		var s = V.sub([0, 0, z]), chain = function (d) { [-1, 1].forEach(function (e) { s.line(D.gold, [[e * (E - 0.05), y + 0.05, d], [e * (E - 0.05), top, d * 0.3]], 0.045); }); }; chain(-F + 0.05); for (i = 0; i < 7; i++) s.line(D.wood, [[-0.63 + i * 0.21, y + 0.1, -F + 0.03], [-0.63 + i * 0.21, y + 0.62, -F + 0.03]], 0.05); s.line(D.wood, [[0.05 - E, y + 0.6, -F + 0.03], [-0.4, y + 0.7, -F + 0.03], [0, y + 0.75, -F + 0.03], [0.4, y + 0.7, -F + 0.03], [E - 0.05, y + 0.6, -F + 0.03]], 0.08);
		s.box(-E, E, y, y + 0.09, -F, F, D.wood).box(-E + 0.04, E - 0.04, y + 0.09, y + 0.25, -F + 0.03, F - 0.02, D.wash); var bolster = function (e) { s.line(D.tone, [[e * (E - 0.24), y + 0.42, -0.14], [e * (E - 0.24), y + 0.42, 0.18]], 0.33); s.poly(D.gold, arc(e * (E - 0.24), y + 0.42, 0.09, 0, TAU, 12).slice(1).map(function (v) { return [v[0], v[1], F - 0.04]; }), true); }; bolster(1); [[0.2, D.lit], [-0.2, D.gold]].forEach(function (q) { s.sub([q[0], y + 0.25, -0.12], [-0.25, 0, 0]).slab(Pic.round(0.4, 0.38, 0.08, 2), -0.06, 0.06, q[1]); }); bolster(-1); chain(F - 0.05);
		post(-W); [-W, W].forEach(function (x) { V.turned([[0.1, top + 0.15], [0.05, top + 0.24], [0.085, top + 0.3], [0.03, top + 0.38], [0.005, top + 0.48]], x, z, D.gold); }); flatFront(V, D, o);
	}, function (f, D, o) {
		f.rect(D.tone, -46, -84, 10, 82, 2); f.rect(D.tone, 36, -84, 10, 82, 2); f.rect(D.tone, -51, -88, 102, 11, 3); [-41, 41].forEach(function (x) { f.path(D.gold, 'M' + (x - 7) + ' -88L' + x + ' -101L' + (x + 7) + ' -88Z'); });
		f.line(D.gold, 'M-28 -76L-28 -22', 5); f.line(D.gold, 'M28 -76L28 -22', 5); f.rect(D.wood, -31, -58, 62, 8, 4); f.rect(D.gold, -22, -50, 22, 22, 5); f.rect(D.lit, 2, -50, 22, 22, 5); f.rect(D.tone, -34, -30, 68, 12, 5); f.rect(D.wood, -36, -19, 72, 7, 3);
	});
})();
