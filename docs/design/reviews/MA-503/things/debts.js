/* MA-503: what each debt was for, and the card. Cars, a signed loan, a shopping bag paid for in parts, a bank card, and a sack of borrowed money for any other loan.
   The homes that are owed on are drawn by things/homes.js.   Facts they can show: country ('IN' gives the rupee, otherwise the pound; 'both' gives neither), full (the share repaid: loan lines read, tags filled), form 'van'.
   Everything is built in the size it was drawn at in MA-496 (about 4.5 across) and brought down to 2 by one scale at the top of each maker. */
(function () {
	'use strict';
	var Pic = window.Pic, Things = window.Things, PI = Math.PI, TAU = PI * 2, round = Pic.round, arc = Pic.arc, strip = Pic.strip;
	/* gold turns olive under the blue light of the night: it is warmed once, before the drawing starts */
	function put(type, v, t) { function eve(go) { return function (p, C, o) { if (o.S.night) { C.gold.r *= 1.6; C.gold.g *= 1.08; C.gold.b *= 0.55; } go(p, C, o); }; } t.draw = eve(t.draw); if (t.low) t.low = eve(t.low); Things.add(type, v, t); }
	function mid(o, a, b) { return a.clone().lerp(b, o); }
	function share(o) { return o.hidden || o.full === undefined || o.full === null ? null : Math.max(0, Math.min(1, +o.full)); }

	/* ---- the signs, as lines in a box 1 high, its middle at x = 0: the same lines in 3D and flat ---- */
	var POUND = [arc(0.05, 0.69, 0.24, 0.3, PI, 6).concat([[-0.14, 0.44], [-0.17, 0.24], [-0.32, 0.09]]), [[-0.36, 0.08], [0.36, 0.08]], [[-0.34, 0.46], [0.18, 0.46]]];
	var RUPEE = [[[-0.34, 0.92], [0.36, 0.92]], [[-0.34, 0.7], [0.36, 0.7]], [[-0.34, 0.92], [-0.1, 0.92]].concat(arc(-0.06, 0.7, 0.22, 1.35, -1.35, 5), [[-0.1, 0.48], [-0.34, 0.48]]), [[-0.2, 0.48], [0.24, 0.05]]];
	var PER = [[[-0.28, 0.04], [0.28, 0.96]], arc(-0.27, 0.76, 0.15, 0, TAU, 8), arc(0.27, 0.24, 0.15, 0, TAU, 8)];
	function money(o, other) { return o.country === 'IN' ? RUPEE : o.country === 'both' ? other || [] : POUND; }
	/* a line of corners made w wide */
	function band(pts, w) {
		var l = [], r = [], shut = pts.length > 3 && Math.hypot(pts[0][0] - pts[pts.length - 1][0], pts[0][1] - pts[pts.length - 1][1]) < 0.001;
		pts.forEach(function (p, i) { var a = pts[i ? i - 1 : shut ? pts.length - 2 : 0], b = pts[i < pts.length - 1 ? i + 1 : shut ? 1 : i], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, x = -(b[1] - a[1]) / d * w / 2, y = (b[0] - a[0]) / d * w / 2; l.push([p[0] + x, p[1] + y]); r.push([p[0] - x, p[1] - y]); });
		return l.concat(r.reverse());
	}
	/* a sign h high standing at its foot, d deep, w its stroke against its height */
	/* the rupee has two bars close together, so it is written with a finer line */
	function nib(lines, w) { return (w || 0.16) * (lines === RUPEE ? 0.78 : 1); }
	function mark(p, lines, h, d, o) { lines.forEach(function (q) { p.cut(band(q.map(function (c) { return [c[0] * h, c[1] * h]; }), nib(lines, o.w) * h), d, o); }); }

	/* ---- the flat twins: the same corners as in 3D, looked at from where the island shows its best side, each face one flat colour ----
	   eye(f, yaw, pitch, k, go)   go gets a place like the 3D one: sub, face (a list of [x, y, z]), cut (an outline d deep: its front, and those of its edges that can be seen), box, disc, line, sign.
	   When it is done the whole is set on its feet in the middle of the pen's box and made to fill it */
	function turned(at, turn, k) {
		var a = turn || [0, 0, 0], c = Math.cos, s = Math.sin, x = a[0], y = a[1], z = a[2]; k = k || 1; at = at || [0, 0, 0];
		return function (v, way) {
			var p = [v[0] * k, v[1] * k, v[2] * k], q = [p[0] * c(z) - p[1] * s(z), p[0] * s(z) + p[1] * c(z), p[2]]; q = [q[0] * c(y) + q[2] * s(y), q[1], -q[0] * s(y) + q[2] * c(y)]; q = [q[0], q[1] * c(x) - q[2] * s(x), q[1] * s(x) + q[2] * c(x)];
			return way ? q : [q[0] + at[0], q[1] + at[1], q[2] + at[2]];
		};
	}
	function eye(f, yaw, pitch, go) {
		var cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), U = 23, b = [1e9, -1e9, 1e9, -1e9], g;
		function see(v) { return [(v[0] * cy - v[2] * sy) * U, -(v[1] * cp - (v[0] * sy + v[2] * cy) * sp) * U]; }
		function near(n) { return (n[0] * sy + n[2] * cy) * cp + n[1] * sp; }
		function d(list, open, w) { return list.map(function (q, i) { w = w || 0; b = [Math.min(b[0], q[0] - w), Math.max(b[1], q[0] + w), Math.min(b[2], q[1] - w), Math.max(b[3], q[1] + w)]; return (i ? 'L' : 'M') + q[0].toFixed(1) + ' ' + q[1].toFixed(1); }).join('') + (open ? '' : 'Z'); }
		function Spot(map, warp) {
			var p = {}; function all(list) { return list.map(function (v) { v = v.slice(); if (warp) warp(v); return see(map(v)); }); }
			p.at = function (v) { return all([v])[0]; };
			p.sub = function (at, turn, k, bend) { var m = turned(at, turn, k); return Spot(function (v, way) { return map(m(v, way), way); }, bend || null); };
			p.bend = function (w) { return Spot(map, w); };
			p.face = function (fill, list) { f.path(fill, d(all(list))); return p; };
			p.line = function (col, list, w) { f.line(col, d(all(list), true, w / 2), w); return p; };
			/* an outline standing at z, dz deep behind it: its edges first, then its front. side and top colour the edges that can be seen */
			p.cut = function (fill, pts, z, dz, side, top) {
				var turn = 0; pts.forEach(function (a, i) { var c = pts[(i + 1) % pts.length]; turn += a[0] * c[1] - c[0] * a[1]; }); if (dz) pts.forEach(function (a, i) { var c = pts[(i + 1) % pts.length], n = [(c[1] - a[1]) * (turn > 0 ? 1 : -1), (a[0] - c[0]) * (turn > 0 ? 1 : -1), 0], l = Math.hypot(n[0], n[1]) || 1; if (near(map(n, true)) / l > 0.02) p.face(n[1] / l > 0.55 ? top || side : side, [[a[0], a[1], z], [c[0], c[1], z], [c[0], c[1], z - dz], [a[0], a[1], z - dz]]); });
				return p.face(fill, pts.map(function (a) { return [a[0], a[1], z]; }));
			};
			p.box = function (fill, x, y, w, h, z, dz, side, top) { return p.cut(fill, [[x - w / 2, y], [x + w / 2, y], [x + w / 2, y + h], [x - w / 2, y + h]], z, dz || 0, side, top); };
			p.disc = function (fill, x, y, r, z, n) { return p.face(fill, arc(x, y, r, 0, TAU, n || 20).map(function (c) { return [c[0], c[1], z]; })); };
			p.sign = function (col, lines, x, y, h, z, w) { lines.forEach(function (q) { p.line(col, q.map(function (c) { return [x + c[0] * h, y + c[1] * h, z]; }), nib(lines, w) * h * U); }); return p; };
			/* a round bar from y0 to y1, r0 and r1 thick, with a lit side */
			p.rod = function (fill, lit, y0, y1, r0, r1) { var a = p.at([0, y0, 0]), c = p.at([0, y1, 0]), l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1, nx = -(c[1] - a[1]) / l * U, ny = (c[0] - a[0]) / l * U; function q(s, t) { return [[a[0] - nx * r0 * s, a[1] - ny * r0 * s], [a[0] - nx * r0 * t, a[1] - ny * r0 * t], [c[0] - nx * r1 * t, c[1] - ny * r1 * t], [c[0] - nx * r1 * s, c[1] - ny * r1 * s]]; } f.path(fill, d(q(-1, 1))); if (lit) f.path(lit, d(q(-1, -0.3))); return p; };
			return p;
		}
		g = f.group('', function () { go(Spot(function (v) { return v; })); }); var w = b[1] - b[0], h = b[3] - b[2], k = Math.min(97 / w, 97 / h); g.setAttribute('transform', 'matrix(' + [k, 0, 0, k, -(b[0] + b[1]) / 2 * k, -b[3] * k].map(function (n) { return n.toFixed(4); }).join(' ') + ')');
	}
	/* the pen's names for the shades of Pic.Paint */
	function hues(f) { var q = { deep: f.mix('tone', 'tone-dark', 0.45), paint: /c4|8A5300/i.test(f.tone) ? f.mix('tone', 'gold', f.night ? 0.8 : 0.62) : f.c('tone'), tyre: f.mix('ink', 'glass', f.night ? 0 : 0.4) }; if (f.night) q.tyre = f.c('ink'); q.roof = f.mix(q.paint, 'white', 0.2); q.nose = f.mix(q.paint, 'tone-dark', 0.3); q.shade = f.mix('cream', 'tone-lit', 0.4); return q; }
	function rim(x, y, r, z) { return arc(x, y, r, 0, TAU, 20).map(function (c) { return [c[0], c[1], z]; }); }
	function across(x, z, y, rz, ry) { return arc(0, 0, 1, 0, TAU, 12).map(function (c) { return [x, y + c[1] * ry, z + c[0] * rz]; }); }

	/* ---- the cars: today's, without their road (isles/debts.js lays it) ---- */
	function wheels(p, C, xs, w, r) { xs.forEach(function (x) { [-1, 1].forEach(function (s) { var q = p.sub([x, r, s * w]); q.disc(r, 0.32, { col: C.tyre, sides: 14 }).disc(r * 0.62, 0.05, { at: [0, 0, s * 0.165], col: C.white, sides: 10 }).disc(r * 0.24, 0.05, { at: [0, 0, s * 0.2], col: C.paint, sides: 6 }); }); }); }
	function arch(p, C, x, y, r, d) { p.cut(arc(x, y, r + 0.075, 0.12, PI - 0.12, 8).concat(arc(x, y, r - 0.02, PI - 0.12, 0.12, 8)), d, { col: C.line }); }
	function headlight(p, C, T, x, y, z) { p.add(new T.CylinderGeometry(0.17, 0.2, 0.12, 10).rotateZ(-PI / 2), { at: [x, y, z], col: mid(0.45, C.gold, C.white), glow: true }); }
	var CAR = 0.43;
	function sill(a, b) { return arc(a, 0.46, 0.6, PI, 0, 7).concat(arc(b, 0.46, 0.6, PI, 0, 7)); }
	var HATCH = { x: [-1.36, 1.42], w: 2.02, top: 0.22, from: 1.2, body: [[-2.12, 0.42]].concat(sill(-1.36, 1.42), [[2.22, 0.42], [2.34, 0.62], [2.32, 0.98], [2.14, 1.2], [1.78, 1.33], [1.02, 1.44], [-2.02, 1.44], [-2.24, 1.2], [-2.3, 0.74]]),
		cabin: [[-2.06, 1.36], [-1.96, 1.72], [-1.68, 2.08], [-1.18, 2.32], [-0.5, 2.4], [0.02, 2.33], [0.44, 2.14], [1.2, 1.36]], panes: [[[-1.8, 1.48], [-1.74, 1.7], [-1.5, 1.98], [-1.1, 2.17], [-0.62, 2.22], [-0.62, 1.48]], [[-0.46, 1.48], [-0.46, 2.22], [-0.06, 2.17], [0.3, 1.99], [0.8, 1.48]]] };
	var WAGON = { x: [-1.42, 1.5], w: 2.06, top: 0.1, from: 1.3, body: [[-2.34, 0.44]].concat(sill(-1.42, 1.5), [[2.36, 0.44], [2.44, 0.66], [2.42, 1.2], [2.3, 1.38], [-2.38, 1.42], [-2.42, 0.7]]),
		cabin: [[-2.36, 1.38], [-2.3, 2.42], [-2.16, 2.54], [0.72, 2.54], [0.96, 2.44], [1.5, 1.52], [2.24, 1.42], [2.34, 1.34]], panes: [[[-2.12, 1.6], [-2.1, 2.3], [-1.28, 2.3], [-1.28, 1.6]], [[-1.12, 1.6], [-1.12, 2.3], [-0.24, 2.3], [-0.24, 1.6]], [[-0.08, 1.6], [-0.08, 2.3], [0.78, 2.3], [1.16, 1.6]]] };
	function car(p, C, o) {
		var T = o.S.T, W = 2.02, r = 0.5, xs = [-1.36, 1.42], c = p.sub([-0.01, 0, 0], 0, CAR);
		function lean(v) { v.z *= 1 - 0.22 * Math.max(0, v.y - 1.2); }
		c.cut(HATCH.body, W, { bevel: 0.09, col: C.paint, warp: lean });
		c.cut(HATCH.cabin, W * 0.96, { bevel: 0.08, col: C.paint, top: mid(0.14, C.paint, C.white), warp: lean });
		/* the windows go right through, so both sides match */
		HATCH.panes.forEach(function (w) { c.cut(w, W * 0.96 + 0.035, { col: C.cab, glow: true, warp: lean }); });
		c.cut(strip([[0.43, 2.17], [1.13, 1.46]], 0.03), W * 0.78, { col: C.cab, glow: true, warp: lean }); c.cut(strip([[-2.02, 1.56], [-1.8, 1.92], [-1.62, 2.08]], 0.03), W * 0.72, { col: C.cab, glow: true, warp: lean });
		/* a pale waist and sills, the doors' lines, handles */
		c.cut([[-2.24, 1.04], [2.3, 1.0], [2.3, 1.07], [-2.24, 1.11]], W + 0.03, { col: C.white }); c.box(1.5, 0.12, W + 0.02, { at: [0.03, 0.42, 0], col: C.line });
		c.box(0.03, 0.9, W + 0.012, { at: [-0.54, 0.54, 0], col: C.deep }).box(0.03, 0.78, W + 0.012, { at: [0.82, 0.62, 0], turn: [0, 0, 0.05], col: C.deep }).box(0.24, 0.05, W + 0.07, { at: [-0.3, 1.2, 0], col: C.white });
		arch(c, C, xs[0], 0.46, 0.6, W + 0.06); arch(c, C, xs[1], 0.46, 0.6, W + 0.06); wheels(c, C, xs, W / 2 - 0.13, r);
		[-1, 1].forEach(function (s) { headlight(c, C, T, 2.27, 0.92, s * 0.66); c.box(0.06, 0.24, 0.2, { at: [-2.28, 0.84, s * 0.74], col: C.coral, glow: true }).box(0.16, 0.13, 0.17, { at: [0.72, 1.5, s * (W / 2 + 0.05)], col: C.paint }); });
		c.box(0.16, 0.16, W * 0.94, { at: [2.33, 0.44, 0], col: C.white }).box(0.16, 0.16, W * 0.94, { at: [-2.28, 0.44, 0], col: C.white }).box(0.05, 0.16, 0.6, { at: [2.36, 0.72, 0], col: C.line });
	}
	function van(p, C, o) {
		var T = o.S.T, W = 2.06, r = 0.5, xs = [-1.42, 1.5], c = p.sub([0, 0, 0], 0, CAR);
		function lean(v) { v.z *= 1 - 0.1 * Math.max(0, v.y - 1.3); }
		c.cut(WAGON.body, W, { bevel: 0.07, col: C.paint });
		c.cut(WAGON.cabin, W * 0.97, { bevel: 0.07, col: C.wall, warp: lean });
		WAGON.panes.forEach(function (w) { c.cut(w, W * 0.97 + 0.035, { col: C.cab, glow: true, warp: lean }); });
		c.cut(strip([[0.98, 2.36], [1.4, 1.64]], 0.03), W * 0.82, { col: C.cab, glow: true, warp: lean });
		c.box(4.72, 0.07, W + 0.035, { at: [0.0, 1.36, 0], col: C.line }).box(1.62, 0.13, W + 0.02, { at: [0.04, 0.42, 0], col: C.line }); [-1.2, -0.16, 1.08].forEach(function (x) { c.box(0.03, 0.86, W + 0.012, { at: [x, 0.54, 0], col: C.deep }); }); [-0.96, 0.08].forEach(function (x) { c.box(0.24, 0.05, W + 0.07, { at: [x, 1.18, 0], col: C.white }); });
		arch(c, C, xs[0], 0.46, 0.6, W + 0.06); arch(c, C, xs[1], 0.46, 0.6, W + 0.06); wheels(c, C, xs, W / 2 - 0.13, r);
		[-1, 1].forEach(function (s) { headlight(c, C, T, 2.43, 1.0, s * 0.7); c.box(0.06, 0.36, 0.16, { at: [-2.42, 0.86, s * 0.86], col: C.coral, glow: true }).box(0.16, 0.2, 0.17, { at: [1.24, 1.62, s * (W / 2 + 0.05)], col: C.paint }); });
		c.box(0.16, 0.18, W * 0.96, { at: [2.44, 0.46, 0], col: C.white }).box(0.16, 0.18, W * 0.96, { at: [-2.42, 0.46, 0], col: C.white }).box(0.05, 0.22, 0.86, { at: [2.44, 0.89, 0], col: C.line });
		/* on the roof: a rack, two cases, a rolled rug */
		[-0.78, 0.78].forEach(function (z) { c.bar([-2.1, 2.66, z], [0.5, 2.66, z], 0.07, { col: C.line }); }); [-1.9, -0.7, 0.3].forEach(function (x) { c.box(0.06, 0.12, 1.62, { at: [x, 2.53, 0], col: C.line }); });
		c.cut(round(1.5, 0.62, 0.1, 1), 1.3, { at: [-1.2, 2.67, 0], col: C.deep }).box(0.1, 0.64, 1.34, { at: [-1.6, 2.67, 0], col: C.wall }).box(0.1, 0.64, 1.34, { at: [-0.8, 2.67, 0], col: C.wall }).cut(round(0.86, 0.4, 0.08, 1), 1.1, { at: [0.08, 2.67, 0], col: C.paint });
		c.bar([-1.95, 3.45, -0.05], [-0.5, 3.45, -0.05], 0.34, { col: C.lit, sides: 8 });
	}
	/* the same two in under 120 triangles: body, cabin, windows, two axles with a wheel at each end */
	function lowCar(p, C, o) {
		var big = o.form === 'van', c = p.sub([0, 0, 0], 0, CAR), A = big ? WAGON : HATCH, W = A.w;
		c.cut(big ? [[-2.38, 0.4], [2.4, 0.4], [2.42, 1.38], [-2.4, 1.38]] : [[-2.25, 0.4], [2.3, 0.4], [2.3, 1.12], [1.1, 1.44], [-2.2, 1.44]], W, { col: C.paint });
		c.cut(big ? [[-2.36, 1.38], [-2.28, 2.54], [0.86, 2.54], [1.5, 1.38]] : [[-2.06, 1.4], [-1.5, 2.24], [0.2, 2.34], [1.2, 1.4]], W * 0.86, { col: big ? C.wall : C.paint, top: big ? C.wall : mid(0.14, C.paint, C.white) });
		c.cut(big ? [[-2.1, 1.6], [-2.1, 2.3], [0.78, 2.3], [1.16, 1.6]] : [[-1.74, 1.5], [-1.34, 2.08], [0.16, 2.14], [0.84, 1.5]], W * 0.86 + 0.06, { col: C.cab, glow: true });
		A.x.forEach(function (x) { c.disc(0.52, W + 0.08, { at: [x, 0.52, 0], col: C.tyre, sides: 7 }); }); if (big) c.box(1.5, 0.6, 1.3, { at: [-1.1, 2.54, 0], col: C.deep });
	}
	function flatCar(f, o) {
		var big = o.form === 'van', A = big ? WAGON : HATCH, h = hues(f), z = A.w / 2, glass = 'glass', wall = big ? f.c('cream') : h.paint;
		eye(f, 0.4, 0.17, function (q) {
			var c = q.bend(function (v) { v[2] *= 1 - A.top * Math.max(0, v[1] - A.from); }), n = f.small;
			A.x.forEach(function (x) { c.face(h.tyre, rim(x, 0.5, 0.5, -z + 0.25)); }); c.box(h.tyre, 0, 0.34, 4.1, 0.3, z - 0.3, A.w - 0.5, h.tyre);
			c.cut(h.paint, A.body, z, A.w, h.nose, h.roof); c.cut(wall, A.cabin, z * 0.97, A.w * 0.96, big ? h.shade : h.paint, big ? f.c('white') : h.roof);
			/* the screen at the front, and the panes */
			var s = big ? [[0.98, 2.38], [1.44, 1.6]] : [[0.5, 2.06], [1.1, 1.46]], y = z * 0.8; c.face(glass, [[s[0][0], s[0][1], y], [s[1][0], s[1][1], y], [s[1][0], s[1][1], -y], [s[0][0], s[0][1], -y]].map(function (v) { return [v[0] + 0.03, v[1] + 0.03, v[2]]; }));
			if (n) { var a = A.panes; c.cut(glass, big ? [[-2.1, 1.6], [-2.1, 2.3], [0.78, 2.3], [1.16, 1.6]] : [[-1.8, 1.5], [-1.5, 1.98], [-0.62, 2.2], [0.1, 2.12], [0.8, 1.5]], z + 0.02, 0); if (big) c.box(wall, -0.7, 1.6, 0.2, 0.7, z + 0.03, 0); else c.box(h.paint, -0.54, 1.48, 0.2, 0.76, z + 0.03, 0); } else A.panes.forEach(function (w) { c.cut(glass, w, z + 0.02, 0); });
			if (!n) { c.cut('white', big ? [[-2.4, 1.33], [2.4, 1.3], [2.4, 1.38], [-2.4, 1.42]] : [[-2.24, 1.02], [2.3, 0.98], [2.3, 1.07], [-2.24, 1.11]], z + 0.02, 0); (big ? [-1.2, -0.16, 1.08] : [-0.54, 0.84]).forEach(function (x) { c.line(h.deep, [[x, 0.5, z + 0.02], [x, 1.36, z + 0.02]], 0.9); }); (big ? [-0.96, 0.08] : [-0.3]).forEach(function (x) { c.box('white', x, 1.18, 0.26, 0.07, z + 0.03, 0); }); c.box('tone-dark', 0.03, 0.42, 1.55, 0.12, z + 0.02, 0); }
			/* the nose: lamps, grille, bumper */
			[0.62, -0.62].forEach(function (k) { c.face(f.mix('gold', 'white', 0.45), across(big ? 2.45 : 2.35, k, big ? 1.0 : 0.9, n ? 0.27 : 0.21, n ? 0.25 : 0.2)); }); if (!n) c.face('tone-dark', [[2.4, 0.66, 0.32], [2.4, 0.66, -0.32], [2.4, 0.84, -0.32], [2.4, 0.84, 0.32]]);
			c.cut('white', [[2.24, 0.42], [2.46, 0.42], [2.46, 0.6], [2.24, 0.6]], z * 0.96, A.w * 0.96, 'white', 'white');
			A.x.forEach(function (x) { c.face('tone-dark', arc(x, 0.46, 0.68, 0, PI, 12).map(function (k) { return [k[0], k[1], z + 0.02]; })); c.face(h.tyre, rim(x, 0.5, 0.5, z + 0.05)).face('white', rim(x, 0.5, n ? 0.25 : 0.31, z + 0.06)); if (!n) c.face(h.paint, rim(x, 0.5, 0.13, z + 0.07)); });
			if (big) { var t = c.sub([0, 0, 0]); if (!n) t.line('tone-dark', [[-2.1, 2.66, 0.78], [0.5, 2.66, 0.78]], 1.6); t.box(h.deep, -1.2, 2.62, 1.5, 0.66, 0.65, 1.3, f.mix(h.deep, 'tone-dark', 0.5), f.mix(h.deep, 'tone', 0.6)); if (!n) [-1.6, -0.8].forEach(function (x) { t.box('cream', x, 2.62, 0.13, 0.66, 0.67, 0); }); t.box(h.paint, 0.08, 2.62, 0.86, 0.46, 0.55, 1.1, h.nose, h.roof); if (!n) t.line('tone-lit', [[-1.85, 3.42, 0], [-0.55, 3.42, 0]], 7); }
		});
	}
	put('car_loan', 'a', { say: 'The car the loan bought.', draw: function (p, C, o) { (o.form === 'van' ? van : car)(p, C, o); }, low: lowCar, flat: flatCar });

	/* ---- a personal loan: the paper, signed, and the pen leaning on it ---- */
	var SIGNED = [[-1.12, 0.52], [-0.86, 1.02], [-0.72, 0.56], [-0.5, 0.86], [-0.34, 0.56], [-0.12, 0.76], [0.04, 0.58], [0.3, 0.72], [0.72, 0.6]];
	var PAGE = [[-1.45, 0], [1.45, 0], [1.45, 3.02], [0.82, 3.7], [-1.45, 3.7]], EAR = [[0.82, 3.02], [1.45, 3.02], [0.82, 3.7]], LINES = [2.3, 2.3, 1.6], ALL = 6.2;
	/* how much of each line is read: [from the left edge, its length, read or not] */
	function lines(o, go) { var left = (share(o) || 0) * ALL; LINES.forEach(function (l, i) { var y = 1.9 - i * 0.3, d = Math.max(0, Math.min(l, left)); left -= d; if (d < l) go(-1.15 + d, y, l - d, false); if (d > 0) go(-1.15, y, d, true); }); }
	function pen(n, C) {
		n.drum(0.02, 0.2, 0.55, { col: C.gold, sides: 4 }).drum(0.22, 0.25, 0.42, { at: [0, 0.53, 0], col: C.line, sides: 9 }).drum(0.28, 0.28, 0.12, { at: [0, 0.95, 0], col: C.gold, sides: 9 }).drum(0.28, 0.3, 1.25, { at: [0, 1.07, 0], col: C.tone, sides: 9 })
			.drum(0.33, 0.33, 0.12, { at: [0, 2.32, 0], col: C.gold, sides: 9 }).drum(0.33, 0.29, 1.35, { at: [0, 2.44, 0], col: C.deep, sides: 9 }).drum(0.27, 0.14, 0.16, { at: [0, 3.79, 0], col: C.gold, sides: 9 }).box(0.1, 1.0, 0.08, { at: [0, 2.66, 0.32], col: C.gold });
	}
	put('personal_loan', 'a', {
		say: 'A loan agreement, signed, with the pen that signed it.',
		move: { say: 'The pen writes the signature, then comes to rest against the page.', at: function (t) { return t; } },
		draw: function (p, C, o) {
			var q = p.sub([-0.16, 0, 0], 0, 0.5), s = q.sub([0, 0, -0.1], [-0.11, 0, 0]), t = o.t === undefined ? 1 : Math.max(0, Math.min(1, o.t)), done = Math.min(1, t / 0.75) * (SIGNED.length - 1), rest = Math.max(0, (t - 0.75) / 0.25), tip = [SIGNED[0][0], SIGNED[0][1]];
			s.cut(PAGE, 0.08, { at: [0.16, 0.02, -0.13], turn: [0, 0, -0.05], col: C.lit }).cut(PAGE, 0.1, { col: C.white }).cut(EAR, 0.15, { col: C.lit });
			mark(s, money(o, PER), 1.15, 0.08, { at: [-0.72, 2.28, 0.06], col: C.tone, w: 0.17 });
			s.box(0.78, 0.17, 0.05, { at: [0.28, 2.98, 0.05], col: C.deep }).box(0.9, 0.12, 0.05, { at: [0.34, 2.62, 0.05], col: C.pale });
			/* the lines are read as the loan is repaid */
			lines(o, function (x, y, l, read) { s.box(l, 0.12, read ? 0.06 : 0.05, { at: [x + l / 2, y, 0.05], col: read ? C.deep : C.pale }); });
			s.box(2.1, 0.05, 0.05, { at: [-0.1, 0.36, 0.05], col: C.deep });
			SIGNED.forEach(function (c, i) { if (!i) return; var b = SIGNED[i - 1], k = Math.max(0, Math.min(1, done - i + 1)); if (!k) return; tip = [b[0] + (c[0] - b[0]) * k, b[1] + (c[1] - b[1]) * k]; s.bar([b[0], b[1], 0.07], [tip[0], tip[1], 0.07], 0.1, { col: C.tone, sides: 4 }); });
			rest = rest * rest * (3 - 2 * rest); pen(q.sub([tip[0] + (1.02 - tip[0]) * rest, tip[1] * (1 - rest), 0.1 + 0.8 * rest], [0.3 - 0.55 * rest, 0, -0.45 + 0.15 * rest]), C);
		},
		low: function (p, C, o) {
			var s = p.sub([-0.16, 0, 0], 0, 0.5); s.cut(PAGE, 0.12, { col: C.white }); [[0.9, -0.62, 2.95, 0.5], [2.3, 0, 1.8, 0.3], [1.9, -0.2, 0.62, 0.3]].forEach(function (b, i) { s.box(b[0], b[3], 0.05, { at: [b[1], b[2], 0.08], col: i === 1 ? C.pale : C.tone }); });
			var n = s.sub([1.02, 0, 0.7], [-0.2, 0, -0.3]); n.drum(0.02, 0.3, 0.9, { col: C.gold, sides: 5 }).drum(0.31, 0.3, 3.0, { at: [0, 0.9, 0], col: C.tone, sides: 5 });
		},
		flat: function (f, o) {
			var h = hues(f), n = f.small;
			eye(f, -0.3, 0.16, function (q) {
				var s = q.sub([0, 0, -0.1], [-0.11, 0, 0]), b = s.sub([0.16, 0.02, -0.13], [0, 0, -0.05]); b.cut('tone-lit', PAGE, 0, 0); s.cut('white', PAGE, 0.05, 0.14, h.shade, h.shade); s.cut(f.mix('tone-lit', 'white', 0.25), EAR, 0.06, 0);
				if (n) { s.sign('tone', money(o, PER), -0.5, 1.7, 1.55, 0.06, 0.2); s.line('tone', [[-1.0, 0.55, 0.06], [-0.7, 1.05, 0.06], [-0.45, 0.6, 0.06], [-0.1, 0.95, 0.06], [0.15, 0.62, 0.06], [0.5, 0.75, 0.06]], 4.6); }
				else {
					s.sign('tone', money(o, PER), -0.72, 2.28, 1.15, 0.06, 0.17); s.line(h.deep, [[0.0, 3.06, 0.06], [0.58, 3.06, 0.06]], 4); s.line('tone-pale', [[0.0, 2.68, 0.06], [0.7, 2.68, 0.06]], 2.8);
					lines(o, function (x, y, l, read) { s.line(read ? h.deep : 'tone-pale', [[x + 0.05, y + 0.06, 0.06], [x + l - 0.05, y + 0.06, 0.06]], 2.8); });
					s.line(h.deep, [[-1.15, 0.38, 0.06], [0.95, 0.38, 0.06]], 1.3); s.line('tone', SIGNED.map(function (c) { return [c[0], c[1], 0.06]; }), 2.4);
				}
				var k = n ? 1.3 : 1, e = q.sub([1.02, 0, 0.9], [-0.25, 0, -0.3]); e.rod('gold', null, 0, 0.55, 0.02, 0.2 * k).rod('tone-dark', null, 0.5, 0.97, 0.22 * k, 0.25 * k).rod('tone', 'tone-lit', 0.95, 2.34, 0.28 * k, 0.3 * k).rod(h.deep, 'tone', 2.34, 3.8, 0.33 * k, 0.29 * k).rod('gold', null, 3.79, 3.95, 0.27 * k, 0.15 * k);
				if (!n) e.rod('gold', null, 0.95, 1.08, 0.29, 0.29).rod('gold', null, 2.3, 2.46, 0.34, 0.34).line('gold', [[0.05, 2.6, 0.32], [0.05, 3.6, 0.32]], 2.2); else e.rod('gold', null, 2.2, 2.5, 0.42, 0.42);
			});
		}
	});
	/* b: what was lent: notes in an envelope */
	var EW = 3.7, EH = 2.15, NOTES = [[-0.72, 0.36, 0.2], [0.72, 0.36, -0.2], [0, 0.62, 0.02]];
	var BACK = [[-EW / 2, 0], [EW / 2, 0], [EW / 2, EH], [0.5, EH + 1.15], [-0.5, EH + 1.15], [-EW / 2, EH]], POCKET = [[-EW / 2, 0], [EW / 2, 0], [EW / 2, EH], [0, EH * 0.46], [-EW / 2, EH]], FOLD = [[-EW / 2, 0], [EW / 2, 0], [0.14, EH * 0.56], [-0.14, EH * 0.56]];
	put('personal_loan', 'b', {
		say: 'An envelope of borrowed notes, its wax stamped with a per cent sign.',
		draw: function (p, C, o) {
			var q = p.sub([0, 0, 0], 0, 0.5), e = q.sub([0, 0, 0], [-0.06, 0, 0]); e.cut(BACK, 0.1, { at: [0, 0, -0.34], col: mid(0.35, C.wall, C.lit) });
			NOTES.forEach(function (n, i) {
				var s = e.sub([n[0], n[1], -0.2 + i * 0.12], [0, 0, n[2]]), c = i < 2 ? C.deep : C.tone; s.box(1.6, 3.0, 0.07, { col: c }).box(1.36, 2.76, 0.09, { at: [0, 0.12, 0], col: C.wash }).box(1.22, 2.62, 0.11, { at: [0, 0.19, 0], col: c }); if (i < 2) return;
				s.disc(0.52, 0.13, { at: [0, 2.14, 0], col: C.white, sides: 14 }); mark(s, money(o), 0.74, 0.06, { at: [0, 1.77, 0.08], col: C.deep, w: 0.17 });
			});
			e.cut(POCKET, 0.12, { at: [0, 0, 0.2], col: C.wall }); e.cut(FOLD, 0.08, { at: [0, 0, 0.29], col: C.white });
			[-1, 1].forEach(function (s) { e.bar([s * EW / 2, 0.03, 0.33], [s * 0.14, EH * 0.56, 0.33], 0.06, { col: C.tone }).bar([s * EW / 2, EH, 0.26], [s * 0.18, EH * 0.52, 0.27], 0.07, { col: C.tone }); });
			/* the wax it is closed with: it is lent at a rate */
			e.disc(0.62, 0.16, { at: [0, EH * 0.47, 0.36], col: C.tone, top: C.lit, sides: 14 }); mark(e, PER, 0.66, 0.08, { at: [0, EH * 0.47 - 0.33, 0.45], col: C.white, w: 0.17 });
		},
		low: function (p, C) { var e = p.sub([0, 0, 0], 0, 0.5); e.cut(BACK, 0.1, { at: [0, 0, -0.3], col: C.shade }); NOTES.forEach(function (n, i) { e.box(1.5, 3.0, 0.08, { at: [n[0], n[1], -0.2 + i * 0.12], turn: [0, 0, n[2]], col: i < 2 ? C.deep : C.tone }); }); e.disc(0.5, 0.1, { at: [0, 2.72, 0.1], col: C.white, sides: 5 }); e.cut(POCKET, 0.12, { at: [0, 0, 0.2], col: C.wall }); e.disc(0.62, 0.1, { at: [0, EH * 0.47, 0.34], col: C.deep, sides: 6 }); },
		flat: function (f, o) {
			var h = hues(f), n = f.small;
			eye(f, -0.3, 0.16, function (q) {
				q.cut(h.shade, BACK, -0.3, 0.1, 'tone-pale', 'tone-pale');
				NOTES.forEach(function (c, i) { var s = q.sub([c[0], c[1], -0.2 + i * 0.12], [0, 0, c[2]]), col = i < 2 ? h.deep : 'tone'; s.box(col, 0, 0, 1.6, 3, 0.04, 0.08, 'tone-dark', 'tone-dark'); if (!n) s.box('tone-wash', 0, 0.12, 1.36, 2.76, 0.05).box(col, 0, 0.19, 1.22, 2.62, 0.05); else s.line('tone-wash', [[-0.8, 0, 0.05], [-0.8, 3, 0.05]], 1.6); if (i === 2) s.disc('white', 0, n ? 2.05 : 2.14, n ? 0.68 : 0.52, 0.06).sign(h.deep, money(o), 0, n ? 1.6 : 1.77, n ? 0.92 : 0.74, 0.07, n ? 0.2 : 0.17); });
				q.cut('cream', POCKET, 0.26, 0.5, h.shade, h.shade).cut('white', FOLD, 0.33, 0); [-1, 1].forEach(function (s) { q.line('tone', [[s * EW / 2, 0.03, 0.33], [s * 0.14, EH * 0.56, 0.33]], n ? 3.4 : 1.6).line('tone', [[s * EW / 2, EH, 0.26], [s * 0.2, EH * 0.52, 0.27]], n ? 3.4 : 1.8); }); q.disc('tone', 0, EH * 0.47, n ? 0.82 : 0.64, 0.4, 20); if (n) q.line('white', [[-0.28, EH * 0.47 - 0.4, 0.42], [0.28, EH * 0.47 + 0.4, 0.42]], 3.6).disc('white', -0.32, EH * 0.47 + 0.27, 0.19, 0.42, 10).disc('white', 0.32, EH * 0.47 - 0.27, 0.19, 0.42, 10); else q.sign('white', PER, 0, EH * 0.47 - 0.34, 0.68, 0.42, 0.16);
			});
		}
	});

	/* ---- buy now, pay later: the shopping, and its price in three tags ---- */
	var BW = 2.7, BH = 2.85, BD = 1.5, STRING = [[-1.24, 2.56], [-0.84, 2.3], [0, 2.12], [0.84, 2.3], [1.24, 2.56]], LEAN = [0.1, -0.02, -0.1], TAG = [[-0.35, -1.42], [0.35, -1.42], [0.35, -0.2], [0.17, 0.08], [-0.17, 0.08], [-0.35, -0.2]];
	function part(f, i) { return f === null ? 0 : Math.max(0, Math.min(1, f * 3 - i)); }
	function bag(q, C, o, small) {
		var T = o.S.T, f = share(o), t = o.t === undefined ? 1 : Math.max(0, Math.min(1, o.t)), i;
		q.lay([[-BW / 2, -BD / 2], [BW / 2, -BD / 2], [BW / 2, 0], [BW / 2, BD / 2], [-BW / 2, BD / 2], [-BW / 2, 0]], BH, { col: C.deep, top: C.tone, warp: function (v) { if (Math.abs(v.z) < 0.01) v.x *= 1 - 0.2 * v.y / BH; } });
		q.lay([[-BW / 2 + 0.07, -BD / 2 + 0.07], [BW / 2 - 0.07, -BD / 2 + 0.07], [BW / 2 - 0.36, 0], [BW / 2 - 0.07, BD / 2 - 0.07], [-BW / 2 + 0.07, BD / 2 - 0.07], [-BW / 2 + 0.36, 0]], 0.02, { at: [0, BH, 0], col: C.line });
		/* tissue paper, two sheets pulled up in points */
		q.cut([[-0.95, 0], [0.75, 0], [0.86, 0.34], [0.5, 0.22], [0.22, 0.5], [-0.12, 0.26], [-0.5, 0.56], [-0.72, 0.24], [-1.02, 0.36]], 0.06, { at: [0, BH - 0.05, -0.28], turn: [-0.16, 0, 0], col: C.shade }).cut([[-0.9, 0], [0.9, 0], [1.0, 0.44], [0.62, 0.2], [0.3, 0.32], [0.02, 0.14], [-0.36, 0.36], [-0.66, 0.16], [-0.96, 0.24]], 0.06, { at: [0.05, BH - 0.05, 0.14], turn: [0.14, 0, 0], col: C.white });
		/* two handles of cord */
		[-1, 1].forEach(function (s) { q.add(new T.TorusGeometry(0.62, 0.08, 5, 10, PI), { at: [0, BH - 0.1, s * BD / 2], scale: [1, 1.5, 1], turn: [s * 0.1, 0, 0], col: C.wall }); });
		if (small) return;
		/* the tags on their string; they swing in one after another */
		var front = q.sub([0, 0, BD / 2]); STRING.forEach(function (c, j) { if (j) front.bar([STRING[j - 1][0], STRING[j - 1][1], 0.06], [c[0], c[1], 0.06], 0.06, { col: C.wall, sides: 4 }); });
		for (i = 0; i < 3; i++) {
			var u = Math.max(0, Math.min(1, t * 1.6 - i * 0.3)), g = front.sub([STRING[i + 1][0], STRING[i + 1][1], 0.1 + i % 2 * 0.05], [-0.7 * (1 - u), 0, LEAN[i] + Math.sin(u * 11) * 0.5 * (1 - u) * (1 - u)]), paid = part(f, i);
			g.cut(TAG, 0.08, { col: C.white }).disc(0.07, 0.1, { at: [0, -0.1, 0], col: C.line, sides: 6 }); mark(g, money(o), 0.66, 0.05, { at: [0, f === null ? -1.08 : -0.96, 0.05], col: C.deep, w: 0.18 });
			/* the strip at its foot fills as that part is paid */
			if (f !== null) { g.box(0.54, 0.2, 0.05, { at: [0, -1.3, 0.04], col: C.pale }); if (paid) g.box(0.54 * paid, 0.2, 0.07, { at: [-0.27 * (1 - paid), -1.3, 0.04], col: C.deep }); }
		}
	}
	function lowBag(p, C) { var q = p.sub([0, 0, 0], 0, 0.5); q.box(BW, BH, BD, { col: C.deep, top: C.tone }).cut([[-0.7, 0], [-0.5, 0], [-0.42, 0.8], [0.42, 0.8], [0.5, 0], [0.7, 0], [0.56, 1.0], [-0.56, 1.0]], 0.14, { at: [0, BH, 0.6], col: C.wall }); [-0.84, 0, 0.84].forEach(function (x, i) { q.box(0.66, 1.3, 0.06, { at: [x, i === 1 ? 0.75 : 0.95, BD / 2 + 0.02], col: C.white }); }); }
	/* the tags a little narrower when small, so that three stay three */
	function flatBag(q, f, o, h, tags) {
		var n = f.small, x = BW / 2, z = BD / 2, d = x * 0.8, paid = share(o);
		function loop(k, col, w) { q.line(col, arc(0, 0, 1, PI, 0, 14).map(function (c) { return [c[0] * 0.62, BH - 0.12 + c[1] * 0.95, k * z]; }), w); }
		q.face(f.mix(h.deep, 'tone-dark', 0.3), [[-x, 0, -z], [-x, 0, 0], [-d, BH, 0], [-x, BH, -z]]).face(f.mix(h.deep, 'tone', 0.3), [[-x, 0, 0], [-x, 0, z], [-x, BH, z], [-d, BH, 0]]);
		q.face('tone-dark', [[-x, BH, -z], [x, BH, -z], [d, BH, 0], [x, BH, z], [-x, BH, z], [-d, BH, 0]]); loop(-1, h.shade, n ? 5 : 3.4);
		q.face(h.shade, [[-0.95, BH - 0.1, -0.28], [-1.02, BH + 0.4, -0.3], [-0.72, BH + 0.26, -0.3], [-0.5, BH + 0.6, -0.3], [-0.12, BH + 0.3, -0.3], [0.22, BH + 0.54, -0.3], [0.5, BH + 0.24, -0.3], [0.86, BH + 0.38, -0.3], [0.8, BH - 0.1, -0.28]]).face('white', [[-0.9, BH - 0.3, 0.2], [-0.96, BH + 0.26, 0.2], [-0.66, BH + 0.16, 0.2], [-0.36, BH + 0.4, 0.2], [0.02, BH + 0.16, 0.2], [0.3, BH + 0.34, 0.2], [0.62, BH + 0.22, 0.2], [1.0, BH + 0.46, 0.2], [0.95, BH - 0.3, 0.2]]);
		q.face('tone', [[-x, 0, z], [x, 0, z], [x, BH, z], [-x, BH, z]]); if (!n) q.face(f.mix('tone', 'tone-lit', 0.45), [[-x, BH - 0.3, z], [x, BH - 0.3, z], [x, BH, z], [-x, BH, z]]); loop(1, 'cream', n ? 6 : 3.8); if (!tags) return;
		q.line('cream', STRING.map(function (c) { return [c[0], c[1], z + 0.05]; }), n ? 0.1 : 1.5);
		[0, 1, 2].forEach(function (i) {
			var g = q.sub([STRING[i + 1][0] * (n ? 1.06 : 1), STRING[i + 1][1] + (n ? 0.1 : 0), z + 0.1], [0, 0, n ? 0 : LEAN[i]], n ? 1.06 : 1), full = part(paid, i); g.cut('white', TAG, 0, 0.06, 'tone-pale', 'tone-pale');
			if (n) { g.disc('tone-dark', 0, -0.24, 0.13, 0.02, 10); } else { g.disc('tone-dark', 0, -0.12, 0.08, 0.02, 10); g.sign(h.deep, money(o), 0, paid === null ? -1.1 : -0.96, 0.68, 0.02, 0.18); }
			if (paid !== null) { g.box('tone-pale', 0, n ? -1.36 : -1.32, 0.56, n ? 0.34 : 0.22, 0.02); if (full) g.box(h.deep, -0.28 * (1 - full), n ? -1.36 : -1.32, 0.56 * full, n ? 0.34 : 0.22, 0.03); }
		});
	}
	put('bnpl', 'a', {
		say: 'A shopping bag, its price split into tags to pay one by one.',
		move: { say: 'The tags swing in on their string, one after another.', at: function (t) { return t; } },
		draw: function (p, C, o) { bag(p.sub([0, 0, 0], 0, 0.5), C, o); }, low: lowBag,
		flat: function (f, o) { var h = hues(f); eye(f, -0.34, 0.2, function (q) { flatBag(q, f, o, h, true); }); }
	});
	/* b: the shopping now, and the page of the calendar it is paid on */
	function days(o, go) { var f = share(o), i, k; for (i = 0; i < 9; i++) { k = f === null ? (i === 8 ? 1 : 0) : Math.max(0, Math.min(1, f * 9 - i)); go((i % 3 - 1) * 0.54, 1.08 - Math.floor(i / 3) * 0.44, k); } }
	function leaf(q, C, o) {
		q.cut(round(1.9, 2.05, 0.12, 2), 0.22, { col: C.white }).box(1.9, 0.52, 0.26, { at: [0, 1.56, 0], col: C.line }); [-0.5, 0.5].forEach(function (x) { q.box(0.15, 0.42, 0.34, { at: [x, 1.84, 0], col: C.gold }); });
		days(o, function (x, y, k) { if (k < 1) q.box(0.36, 0.28, 0.04, { at: [x, y, 0.12], col: C.pale }); if (k) q.box(0.36 * k, 0.28, 0.06, { at: [x - 0.18 * (1 - k), y, 0.12], col: C.tone }); });
	}
	put('bnpl', 'b', {
		say: 'A shopping bag now, and the calendar for paying later.',
		draw: function (p, C, o) { var q = p.sub([0, 0, 0], 0, 0.5); bag(q.sub([-0.55, 0, -0.35]), C, o, true); mark(q.sub([-0.95, 1.05, BD / 2 - 0.35]), money(o), 1.1, 0.1, { col: C.white, w: 0.17 }); leaf(q.sub([1.05, 0.02, 1.0], [-0.16, -0.12, 0]), C, o); },
		low: function (p, C) { var q = p.sub([0, 0, 0], 0, 0.5); q.box(BW, BH, BD, { at: [-0.55, 0, -0.35], col: C.deep, top: C.tone }).cut([[-0.7, 0], [-0.5, 0], [-0.42, 0.8], [0.42, 0.8], [0.5, 0], [0.7, 0], [0.56, 1.0], [-0.56, 1.0]], 0.14, { at: [-0.55, BH, 0.2], col: C.wall }).box(1.9, 1.56, 0.24, { at: [1.05, 0, 1.0], col: C.white }).box(1.9, 0.5, 0.26, { at: [1.05, 1.56, 1.0], col: C.line }).box(0.6, 0.5, 0.06, { at: [1.05, 0.5, 1.12], col: C.tone }); },
		flat: function (f, o) {
			var h = hues(f), n = f.small;
			eye(f, -0.34, 0.2, function (q) {
				var b = q.sub([-0.55, 0, -0.35]), l = q.sub([n ? 0.95 : 1.05, 0.02, 1.0], [-0.16, -0.12, 0], n ? 1.2 : 1); flatBag(b, f, o, h, false); b.sign('white', money(o), -0.45, 1.0, 1.15, BD / 2 + 0.05, 0.18); l.cut('white', round(1.9, 2.05, 0.12, 2), 0.11, 0.22, 'tone-pale', 'tone-pale').box('tone-dark', 0, 1.5, 1.9, 0.56, 0.13);
				[-0.5, 0.5].forEach(function (x) { l.line('gold', [[x, 1.86, 0.15], [x, 2.24, 0.15]], n ? 5 : 3.6); }); if (n) l.box('tone', 0.38, 0.26, 0.72, 0.66, 0.14).box('tone-pale', -0.45, 0.26, 0.6, 0.66, 0.14); else days(o, function (x, y, k) { if (k < 1) l.box('tone-pale', x, y - 0.02, 0.36, 0.28, 0.13); if (k) l.box('tone', x - 0.18 * (1 - k), y - 0.02, 0.36 * k, 0.28, 0.14); });
			});
		}
	});

	/* ---- the card: today's, with its paper hills; no name on it, no number ---- */
	var CW = 4.3, CH = 2.71, CL = CW / 2 - 0.02, FAR = [[-CL, 1.16], [-1.5, 1.42], [-0.7, 1.3], [0.2, 0.98], [1.1, 1.12], [CL, 1.5], [CL, 0.4], [-CL, 0.4]], NEAR = arc(-CL + 0.22, 0.24, 0.22, PI, PI * 1.5, 4).concat(arc(CL - 0.22, 0.24, 0.22, -PI / 2, 0, 4), [[CL, 0.86], [1.3, 0.62], [0.4, 0.5], [-0.5, 0.74], [-1.3, 0.86], [-CL, 0.68]]);
	function card(c, C, o) {
		c.cut(round(CW, CH, 0.24, 4), 0.13, { bevel: 0.02, col: C.tone });
		[-1, 1].forEach(function (s) {
			var f = c.sub([0, 0, s * 0.07], s < 0 ? PI : 0); f.cut(FAR, 0.02, { col: mid(0.55, C.tone, o.S.c('c2')) }); f.cut(NEAR, 0.03, { at: [0, 0, 0.012], col: C.coral });
			if (s < 0) { f.box(CW - 0.04, 0.46, 0.03, { at: [0, 1.86, 0], col: C.ink }); return; }
			f.cut(round(0.78, 0.6, 0.1, 2), 0.05, { at: [-1.38, 1.62, 0.02], col: C.gold }); f.box(0.78, 0.03, 0.06, { at: [-1.38, 1.81, 0.02], col: C.line }).box(0.78, 0.03, 0.06, { at: [-1.38, 2.0, 0.02], col: C.line }).box(0.03, 0.6, 0.06, { at: [-1.38, 1.62, 0.02], col: C.line });
			[0.18, 0.34, 0.5].forEach(function (r) { f.cut(arc(-0.78, 1.92, r, -0.8, 0.8, 5).concat(arc(-0.78, 1.92, r - 0.065, 0.8, -0.8, 5)), 0.03, { col: C.white }); });
		});
	}
	function lowCard(c, C, o) { c.cut([[-2.05, 0], [2.05, 0], [2.15, 0.1], [2.15, 2.61], [2.05, 2.71], [-2.05, 2.71], [-2.15, 2.61], [-2.15, 0.1]], 0.13, { col: C.tone }).box(CW - 0.04, 0.55, 0.17, { at: [0, 0.16, 0], col: C.coral }).box(CW - 0.04, 0.5, 0.15, { at: [0, 0.7, 0], col: mid(0.55, C.tone, o.S.c('c2')) }).box(0.8, 0.6, 0.19, { at: [-1.3, 1.65, 0], col: C.gold }); }
	function flatCard(c, f) {
		var n = f.small, edge = f.mix('tone', 'tone-dark', 0.7); c.cut('tone', round(CW, CH, 0.26, 5), 0.07, 0.14, edge, edge).cut(f.mix('tone', 'c2', 0.55), FAR, 0.075, 0).cut('c1', NEAR, 0.08, 0);
		c.cut('gold', n ? round(1.05, 0.8, 0.14, 3).map(function (q) { return [q[0] - 1.3, q[1] + 1.5]; }) : round(0.8, 0.62, 0.11, 3).map(function (q) { return [q[0] - 1.38, q[1] + 1.62]; }), 0.09, 0);
		if (!n) [[[-1.78, 1.83], [-0.98, 1.83]], [[-1.78, 2.03], [-0.98, 2.03]], [[-1.38, 1.62], [-1.38, 2.24]]].forEach(function (l) { c.line('tone-dark', l.map(function (q) { return [q[0], q[1], 0.1]; }), 0.9); });
		(n ? [0.34, 0.68] : [0.16, 0.32, 0.48]).forEach(function (r) { c.line('white', arc(n ? -0.5 : -0.78, 1.92, r, -0.8, 0.8, 7).map(function (q) { return [q[0], q[1], 0.1]; }), n ? 4.4 : 1.9); });
	}
	/* for isles/debts.js, whose raft carries it */
	Things.card = { solid: card, flat: flatCard, low: lowCard, eye: eye };
	var FOOT = [[-1.05, 0], [1.05, 0], [0.9, 0.3], [-0.9, 0.3]];
	put('credit_card', 'a', {
		say: 'A bank card.',
		draw: function (p, C, o) { var q = p.sub([0, 0, 0], 0, 0.46); q.cut(FOOT, 0.9, { col: C.pale, top: C.wash }); card(q.sub([0.06, 0.14, 0], [-0.13, 0, 0.07]), C, o); },
		low: function (p, C, o) { var q = p.sub([0, 0, 0], 0, 0.46); q.box(1.9, 0.3, 0.9, { col: C.pale }); lowCard(q.sub([0.06, 0.14, 0], [-0.13, 0, 0.07]), C, o); },
		flat: function (f, o) { eye(f, -0.3, 0.16, function (q) { var c = q.sub([0.06, 0.14, 0], [-0.13, 0, 0.07]); flatCard(c, f); q.cut('tone-wash', f.small ? [[-1.05, 0], [1.05, 0], [0.86, 0.42], [-0.86, 0.42]] : FOOT, 0.45, 0.36, 'tone-pale', 'white'); }); }
	});
	var SLIP = [[-0.8, 0], [0.8, 0], [0.8, 0.95], [0.55, 0.82], [0.28, 0.97], [0, 0.82], [-0.28, 0.97], [-0.55, 0.82], [-0.8, 0.95]];
	put('credit_card', 'b', {
		say: 'A bank card at its card machine.',
		draw: function (p, C, o) {
			var q = p.sub([0, 0, 0], 0, 0.46), S = o.S, m = q.sub([1.0, 0, -0.45], [-0.26, -0.1, 0]), i, j; m.cut(round(2.3, 3.7, 0.34, 3), 0.75, { bevel: 0.08, col: C.wash }).cut(round(1.86, 1.05, 0.1, 2), 0.05, { at: [0, 2.3, 0.37], col: C.ink }).cut(round(1.66, 0.85, 0.06, 1), 0.05, { at: [0, 2.4, 0.39], col: C.sky, glow: true, always: true });
			for (i = 0; i < 3; i++) for (j = 0; j < 4; j++) m.box(0.46, 0.3, 0.1, { at: [(i - 1) * 0.6, 1.76 - j * 0.42, 0.38], col: j < 3 ? C.white : [C.coral, C.gold, S.c('c3')][i] });
			m.cut(SLIP, 0.05, { at: [0, 3.66, -0.05], col: C.white }).box(1.0, 0.1, 0.07, { at: [0, 4.15, -0.05], col: C.pale }); card(q.sub([-0.85, 0.04, 0.72], [-0.3, 0.12, 0.05], 0.78), C, o);
		},
		low: function (p, C, o) { var q = p.sub([0, 0, 0], 0, 0.46), m = q.sub([1.0, 0, -0.45], [-0.26, -0.1, 0]); m.box(2.3, 3.7, 0.75, { col: C.wash }).box(1.7, 0.9, 0.05, { at: [0, 2.4, 0.39], col: C.sky, glow: true }).box(1.5, 0.8, 0.05, { at: [0, 3.7, 0], col: C.white }); lowCard(q.sub([-0.85, 0.04, 0.72], [-0.3, 0.12, 0.05], 0.78), C, o); },
		flat: function (f) {
			var n = f.small;
			eye(f, 0.3, 0.16, function (q) {
				var m = q.sub([1.0, 0, -0.45], [-0.26, -0.1, 0]), i, j; m.cut('white', SLIP.map(function (c) { return [c[0], c[1] + 3.6]; }), -0.05, 0); if (!n) m.line('tone-pale', [[-0.5, 4.2, 0], [0.5, 4.2, 0]], 2); m.cut('tone-wash', round(2.3, 3.7, 0.34, 3), 0.37, 0.75, 'tone-pale', 'tone-pale').cut('ink', round(1.86, 1.05, 0.1, 2).map(function (c) { return [c[0], c[1] + 2.3]; }), 0.38, 0).box(f.mix('c2', 'white', 0.4), 0, 2.42, 1.62, 0.8, 0.39);
				for (i = 0; i < 3; i++) for (j = 0; j < (n ? 2 : 4); j++) m.box(j < (n ? 1 : 3) ? 'white' : ['c1', 'gold', 'c3'][i], (i - 1) * 0.62, n ? 1.6 - j * 0.7 : 1.76 - j * 0.42, n ? 0.5 : 0.46, n ? 0.5 : 0.3, 0.39); flatCard(q.sub([-0.85, 0.04, 0.72], [-0.3, 0.12, 0.05], 0.78), f);
			});
		}
	});

	/* ---- any other loan: a sack of money, and the tag with its rate ---- */
	var BELLY = [[0.001, 0], [0.98, 0], [1.3, 0.34], [1.36, 0.86], [1.12, 1.46], [0.66, 1.94], [0.34, 2.16]], RUFF = [[0.34, 2.14], [0.5, 2.4], [0.84, 2.72], [0.6, 2.74], [0.001, 2.5]], RATE = [[-0.45, -1.24], [0.45, -1.24], [0.45, -0.2], [0.2, 0.1], [-0.2, 0.1], [-0.45, -0.2]];
	put('other_loan', 'a', {
		say: 'A sack of borrowed money with the tag of its interest.',
		draw: function (p, C, o) {
			var S = o.S, T = S.T, q = p.sub([0, 0, 0], 0, 0.62), jute = mid(0.3, C.wall, S.c('c4')), dark = mid(0.28, jute, C.ink), n = 12; function spin(l) { return new T.LatheGeometry(l.map(function (c) { return new T.Vector2(c[0], c[1]); }), n); }
			function fold(v) { var a = Math.atan2(v.z, v.x), k = Math.round(a / TAU * n); if (v.y > 1.55 && Math.hypot(v.x, v.z) > 0.05) { var g = 1 + (k % 2 ? -0.14 : 0.12); v.x *= g; v.z *= g; } v.z *= 0.86; }
			q.add(spin(BELLY), { col: dark, top: jute, rough: 0.05, warp: fold }); q.add(spin(RUFF), { col: dark, top: mid(0.4, jute, C.white), rough: 0.05, warp: fold }); q.add(new T.TorusGeometry(0.36, 0.1, 5, 10).rotateX(PI / 2), { at: [0, 2.14, 0], scale: [1, 1, 0.9], col: C.tone });
			mark(q.sub([-0.22, 0.28, 1.12], [-0.08, -0.14, 0]), money(o), 1.3, 0.36, { col: o.S.night ? C.line : C.deep, w: 0.17, warp: function (v) { v.z -= 0.26 * v.x * v.x + 0.2 * Math.pow(v.y - 0.5, 2); } });
			q.bar([0.3, 2.12, 0.16], [1.1, 1.76, 0.86], 0.09, { col: C.tone, sides: 4 }); var g = q.sub([1.1, 1.86, 0.86], [-0.14, 0.12, 0.12], 1.46); g.cut(RATE, 0.1, { col: C.deep, top: C.tone, bevel: 0.02 }).disc(0.08, 0.13, { at: [0, -0.08, 0], col: C.gold, sides: 8 }); mark(g, PER, 0.8, 0.07, { at: [0, -1.12, 0.06], col: C.white, w: 0.18 });
			/* two coins that fell out */
			q.drum(0.42, 0.42, 0.15, { at: [-1.2, 0, 1.0], col: C.gold, sides: 12 }).drum(0.42, 0.42, 0.15, { at: [-1.06, 0.15, 1.06], col: mid(0.25, C.gold, C.white), sides: 12 });
		},
		low: function (p, C, o) { var q = p.sub([0, 0, 0], 0, 0.62), jute = mid(0.3, C.wall, o.S.c('c4')); q.drum(1.0, 1.34, 0.7, { col: mid(0.28, jute, C.ink), sides: 7 }).drum(1.34, 0.36, 1.46, { at: [0, 0.7, 0], col: jute, sides: 7 }).drum(0.36, 0.8, 0.56, { at: [0, 2.16, 0], col: C.wall, sides: 6 }).box(0.5, 0.8, 0.1, { at: [-0.1, 0.5, 1.2], col: C.deep }).box(1.2, 1.7, 0.1, { at: [1.1, 0.1, 1.0], turn: [0, 0.12, 0.12], col: C.deep }); },
		flat: function (f, o) {
			var n = f.small, jute = f.mix('cream', 'c4', 0.16), dim = f.mix(jute, 'ink', f.night ? 0.16 : 0.1), low = f.mix(jute, 'ink', f.night ? 0.34 : 0.24), lit = f.mix(jute, 'white', 0.45), h = hues(f);
			eye(f, 0, 0.1, function (q) {
				function half(l, a, b) { return l.map(function (c) { return [c[0] * a, c[1], 0]; }).concat(l.slice().reverse().map(function (c) { return [c[0] * b, c[1], 0]; })); }
				var B = BELLY.slice(1);
				q.face(low, [[-0.86, 2.74, 0], [-0.44, 2.62, 0], [0, 2.56, 0], [0.44, 2.62, 0], [0.86, 2.74, 0], [0.46, 2.86, 0], [0, 2.82, 0], [-0.46, 2.88, 0]]).face(jute, [[-0.34, 2.14, 0], [0.34, 2.14, 0], [0.52, 2.42, 0], [0.86, 2.74, 0], [0.42, 2.6, 0], [0, 2.68, 0], [-0.42, 2.58, 0], [-0.86, 2.74, 0], [-0.52, 2.42, 0]]); q.face(dim, [[0.06, 2.14, 0], [0.34, 2.14, 0], [0.52, 2.42, 0], [0.86, 2.74, 0], [0.42, 2.6, 0]]);
				q.face(jute, half(B, -1, 1)).face(lit, half(B, -1, -0.42)).face(dim, half(B, 0.3, 1)).face(low, half(B, 0.74, 1));
				if (!n) [[-0.2, -0.5], [0.08, 0.1], [0.24, 0.62]].forEach(function (c) { q.line(low, [[c[0], 2.06, 0], [c[1], 1.62, 0]], 1.4); });
				q.line('tone', [[-0.38, 2.16, 0], [0, 2.1, 0], [0.38, 2.16, 0]], n ? 7 : 5.4); q.sign(f.night ? 'tone-dark' : h.deep, money(o), -0.34, 0.24, n ? 1.45 : 1.3, 0, n ? 0.19 : 0.17);
				q.line('tone', [[0.3, 2.12, 0], [1.02, 1.74, 0]], n ? 3 : 1.8); var g = q.sub([1.08, 1.8, 0], [0, 0, 0.12], n ? 1.6 : 1.44); g.cut(h.deep, RATE, 0.05, 0); if (!n) g.disc('gold', 0, -0.1, 0.09, 0.06, 10); if (n) { g.line('white', [[-0.2, -1.04, 0.06], [0.2, -0.26, 0.06]], 4.6).disc('white', -0.22, -0.42, 0.16, 0.06, 12).disc('white', 0.22, -0.9, 0.16, 0.06, 12); } else g.sign('white', PER, 0, -1.1, 0.8, 0.06, 0.16);
				[[-1.2, 0.0], [-1.06, 0.17]].forEach(function (c, i) { var w = i ? f.mix('gold', 'white', 0.3) : 'gold', e = f.mix('gold', 'c4', 0.45); q.face(e, arc(c[0], c[1], 0.44, PI, TAU, 10).map(function (k) { return [k[0], c[1] + (k[1] - c[1]) * 0.3, 0]; }).concat([[c[0] + 0.44, c[1] + 0.16, 0], [c[0] - 0.44, c[1] + 0.16, 0]])).face(w, arc(c[0], 0, 0.44, 0, TAU, 20).map(function (k) { return [k[0], c[1] + 0.16 + k[1] * 0.3, 0]; })); });
			});
		}
	});
	/* b: the sign of a loan itself: money, at interest */
	put('other_loan', 'b', {
		say: 'A coin with a per cent sign: money lent at interest.',
		draw: function (p, C, o) {
			var q = p.sub([0, 0, 0], 0, 0.5); q.cut([[-1.3, 0], [1.3, 0], [1.05, 0.5], [-1.05, 0.5]], 1.2, { col: C.deep, top: C.tone }); var c = q.sub([0, 2.0, 0], [-0.08, 0, 0]);
			c.disc(1.75, 0.36, { col: mid(0.25, C.gold, o.S.c('c4')), sides: 20 }).disc(1.45, 0.42, { col: C.gold, sides: 20 }); mark(c, PER, 1.75, 0.5, { at: [0, -0.88, 0], col: o.S.night ? C.line : C.deep, w: 0.15 });
		},
		low: function (p, C) { var q = p.sub([0, 0, 0], 0, 0.5); q.box(2.3, 0.5, 1.2, { col: C.deep }).disc(1.75, 0.36, { at: [0, 2, 0], col: C.gold, sides: 10 }).box(0.24, 1.7, 0.44, { at: [0.45, 1.25, 0], turn: [0, 0, -0.5], col: C.deep }).box(0.45, 0.45, 0.44, { at: [-0.5, 2.2, 0], col: C.deep }).box(0.45, 0.45, 0.44, { at: [0.55, 1.3, 0], col: C.deep }); },
		flat: function (f) {
			var n = f.small, e = f.mix('gold', 'c4', 0.5), h = hues(f);
			eye(f, -0.3, 0.12, function (q) { q.cut(h.deep, [[-1.3, 0], [1.3, 0], [1.05, 0.5], [-1.05, 0.5]], 0.6, 1.2, 'tone-dark', 'tone'); var c = q.sub([0, 2.0, 0], [-0.08, 0, 0]); c.disc(e, 0, 0, 1.75, -0.18, 28).disc(f.mix('gold', 'c4', 0.22), 0, 0, 1.75, 0.18, 28).disc('gold', 0, 0, n ? 1.55 : 1.45, 0.21, 28).sign(f.night ? 'tone-dark' : h.deep, PER, 0, -0.95, 1.9, 0.25, n ? 0.19 : 0.15); });
		}
	});
})();
