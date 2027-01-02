/* MA-503, the homes lane: a house, a flat, a villa, a plot and a home still being built, each as it looks in Britain or in India, and the loans that bought them.
   A home is a function home(p, C, o) that builds it in storeys (1 is a storey and a bit), so that a loan stands the very same home behind the lender's key. Everything faces +z.
   What is true in them: the form and the country are the record's; a flat is one flat (its own floor in full colour and lit, the rest quiet); in a home being built the floors that
   have their walls are the share of its loan that has been drawn (o.full), and with none on record they stand as they always did, two of five.
   window.Homes.garden(type, p, C, o) is what grows round a home and stays on the ground when the home is lifted (isles/property.js); o.bare leaves it out of the home itself. */
(function () {
	'use strict';
	var PI = Math.PI, TAU = PI * 2, Pic = window.Pic, Things = window.Things;

	/* ---- solids the kit does not have ---- */
	function solid(T, tris) { var p = new Float32Array(tris.length * 9), i = 0, g; tris.forEach(function (t) { t.forEach(function (v) { p[i++] = v[0]; p[i++] = v[1]; p[i++] = v[2]; }); }); g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.computeVertexNormals(); return g; }
	/* an outline with holes in it: the kit asks a shape whether it is one, and three's own do not say */
	function shape(T) { var s = new T.Shape(); s.isShape = true; return s; }
	/* the colours of a home: today's, and the quiet ones of the flats that are somebody else's */
	function Hue(C, S) {
		var h = Object.assign({}, C); h.roof = C.tone; h.roof2 = C.tone.clone().lerp(C.line, 0.3); h.brick = C.lit.clone().lerp(C.tone, 0.25); h.wall2 = C.wall.clone().lerp(C.lit, 0.24);
		h.unlit = S.night ? S.c('ink').lerp(S.c('c2'), 0.3) : C.glass; h.warm = S.night ? C.glass : C.gold.clone().lerp(C.white, 0.3);
		h.still = C.wall.clone().lerp(C.pale, 0.1); h.still2 = C.pale.clone().lerp(C.wall, 0.15); h.slate = C.pale.clone().lerp(C.lit, 0.55); h.pane = S.night ? h.unlit : C.pale.clone().lerp(C.lit, 0.3); return h;
	}
	function Kit(p, C, o) {
		var S = o.S, T = S.T, k = { S: S, T: T, C: Hue(C, S), die: o.die };
		/* one flat face on a wall, w by h from its foot: two triangles */
		k.face = function (p, w, h, q) { return p.add(new T.PlaneGeometry(w, h).translate(0, h / 2, 0), q); };
		/* a square bar from one point to another */
		k.rod = function (p, a, c, t, col) { var A = new T.Vector3(a[0], a[1], a[2]), V = new T.Vector3(c[0], c[1], c[2]).sub(A), E = new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), V.clone().normalize())); return p.box(t, V.length(), t, { at: a, turn: [E.x, E.y, E.z], col: col }); };
		/* a window on the wall behind it: x, y is the middle of its foot. A frame, a pane, bars, a sill */
		k.pane = function (p, x, y, w, h, q) {
			q = q || {}; var C = k.C, f = q.frame === undefined ? 0.055 : q.frame, i, on = q.on === undefined || q.on;
			if (f && q.still) k.face(p, w + f * 2, h + f * 2, { at: [x, y - f, 0.02], col: q.col }); else if (f) p.box(w + f * 2, h + f * 2, 0.05, { at: [x, y - f, 0.015], col: q.col || C.line });
			k.face(p, w, h, { at: [x, y, 0.05], col: q.glass || (on ? C.glass : C.unlit), glow: on && !q.still });
			for (i = 1; i < (q.cols || 1); i++) k.face(p, 0.045, h, { at: [x - w / 2 + w * i / q.cols, y, 0.062], col: q.bars || C.wall });
			if (q.bar) k.face(p, w, 0.045, { at: [x, y + h * q.bar, 0.062], col: q.bars || C.wall });
			if (q.sill !== 0) p.box(w + 0.24, 0.07, 0.17, { at: [x, y - 0.12, 0.05], col: q.silled || C.wash });
			/* the thin slab that keeps the sun and the rain off a window in India */
			if (q.shade) p.box(w + 0.36, 0.07, 0.34, { at: [x, y + h + 0.08, 0.17], turn: [0.12, 0, 0], col: q.shade });
			if (q.shut) [-1, 1].forEach(function (s) { p.box(w * 0.36, h + 0.06, 0.05, { at: [x + s * (w * 0.68 + 0.05), y - 0.03, 0.03], col: C.roof }); });
		};
		/* a roof of two slopes over a w by d block, its ridge along z: gables in the wall's colour, courses of tiles, a ridge */
		k.gable = function (p, w, h, d, q) {
			q = q || {}; var C = k.C, over = q.over === undefined ? 0.2 : q.over, end = q.end === undefined ? 0.16 : q.end, t = q.t || 0.13, m = h / (w / 2), X = w / 2 + over, y0 = -over * m, i, rows = q.rows === undefined ? 4 : q.rows, len = d + end * 2, up = t * Math.sqrt(1 + m * m), a = Math.atan(m);
			p.cut([[-w / 2, 0], [w / 2, 0], [0, h]], d, { col: q.wall || C.wall });
			p.cut([[-X, y0], [0, h], [X, y0], [X, y0 + up], [0, h + up], [-X, y0 + up]], len, { col: q.col || C.roof });
			if (q.trim !== 0) [-1, 1].forEach(function (s) { p.cut([[-X - 0.02, y0 - 0.05], [0, h - 0.05], [X + 0.02, y0 - 0.05], [X + 0.02, y0 + up + 0.02], [0, h + up + 0.03], [-X - 0.02, y0 + up + 0.02]], 0.06, { at: [0, 0, s * len / 2], col: q.edge || C.line }); });
			for (i = 1; i < rows; i++) [-1, 1].forEach(function (s) { var f = i / rows; p.box(0.05, 0.035, len - 0.04, { at: [s * X * (1 - f), y0 + (h - y0) * f + up - 0.012, 0], turn: [0, 0, -s * a], col: C.roof2 }); });
			if (rows) p.box(0.16, 0.09, len + 0.04, { at: [0, h + up - 0.05, 0], col: C.line });
		};
		/* a roof of four slopes, its ridge along x, `ridge` long */
		k.hip = function (p, w, h, d, ridge, q) {
			q = q || {}; var C = k.C, X = w / 2, Z = d / 2, r = ridge / 2, A = [-X, 0, Z], B = [X, 0, Z], D = [X, 0, -Z], E = [-X, 0, -Z], L = [-r, h, 0], R = [r, h, 0], i;
			p.add(solid(T, [[A, B, R], [A, R, L], [D, E, L], [D, L, R], [E, A, L], [B, D, R]]), { at: [0, 0.07, 0], col: q.col || C.roof }); p.box(w, 0.09, d, { at: [0, 0, 0], col: q.edge || C.line });
			for (i = 1; i < (q.rows || 0); i++) { var f = i / q.rows, x = X + (r - X) * f, z = Z * (1 - f); p.box(x * 2, 0.04, 0.05, { at: [0, 0.07 + h * f, z], col: q.line || C.roof2 }); p.box(0.05, 0.04, z * 2, { at: [-x, 0.07 + h * f, 0], col: q.line || C.roof2 }).box(0.05, 0.04, z * 2, { at: [x, 0.07 + h * f, 0], col: q.line || C.roof2 }); }
			if (ridge) p.box(ridge + 0.14, 0.09, 0.14, { at: [0, h + 0.04, 0], col: q.edge || C.line });
		};
		k.pot = function (p, x, y, z, col) { p.drum(0.085, 0.07, 0.24, { at: [x, y, z], col: col || k.C.line, sides: 7 }); };
		k.pickets = function (p, a, c) {
			var L = Math.hypot(c[0] - a[0], c[1] - a[1]), n = Math.max(2, Math.round(L / 0.3)), q = p.sub([a[0], 0, a[1]], -Math.atan2(c[1] - a[1], c[0] - a[0])), i;
			for (i = 0; i <= n; i++) q.cut([[-0.065, 0], [0.065, 0], [0.065, 0.46], [0, 0.57], [-0.065, 0.46]], 0.04, { at: [i / n * L, 0.02, 0.02], col: k.C.wall });
			q.box(L, 0.05, 0.03, { at: [L / 2, 0.16, -0.02], col: k.C.shade }).box(L, 0.05, 0.03, { at: [L / 2, 0.34, -0.02], col: k.C.shade });
		};
		/* the water tank on every roof in India: dark, ribbed, with a domed lid */
		k.tank = function (p, r, h, col, n) { n = n || 12; p.box(r * 1.7, 0.16, r * 1.7, { col: k.C.wall }).drum(r, r, h, { at: [0, 0.16, 0], sides: n, col: col || k.C.line }).drum(r * 1.0, r * 0.3, r * 0.42, { at: [0, 0.16 + h, 0], sides: n, col: col || k.C.line }).drum(r * 0.26, r * 0.26, 0.09, { at: [0, 0.16 + h + r * 0.4, 0], sides: 8, col: k.C.roof2 }); [0.3, 0.68].forEach(function (f) { p.drum(r * 1.06, r * 1.06, 0.07, { at: [0, 0.16 + h * f, 0], sides: n, col: col ? k.C.still : k.C.roof2 }); }); };
		k.palm = function (p, h, lean) {
			var C = k.C, i, a, x = 0, y = 0; for (i = 0; i < 5; i++) { var nx = lean * Math.pow((i + 1) / 5, 2), ny = h * (i + 1) / 5; k.rod(p, [x, y, 0], [nx, ny + 0.02, 0], 0.17 - i * 0.018, i % 2 ? C.line : C.roof2); x = nx; y = ny; }
			for (i = 0; i < 9; i++) { a = i / 9 * TAU + 0.2; var q = p.sub([x, y, 0], [0, a, 0], 1), l = 1.12 + (i % 3) * 0.1, M = [l * 0.5, 0.26, 0], E = [l, -0.22, 0], w = 0.2; q.add(solid(T, [[[0, 0, 0], [l * 0.45, 0.12, w], M], [[0, 0, 0], M, [l * 0.45, 0.12, -w]], [M, [l * 0.45, 0.12, w], E], [M, E, [l * 0.45, 0.12, -w]], [[0, 0, 0], [l * 0.5, 0.18, 0], [l * 0.45, 0.12, w]], [[0, 0, 0], [l * 0.45, 0.12, -w], [l * 0.5, 0.18, 0]], [[l * 0.5, 0.18, 0], E, [l * 0.45, 0.12, w]], [[l * 0.5, 0.18, 0], [l * 0.45, 0.12, -w], E]]), { col: i % 2 ? C.roof : C.lit }); }
			[0, 2.1, 4.2].forEach(function (b) { p.ball(0.1, { at: [x + Math.cos(b) * 0.13, y - 0.1, Math.sin(b) * 0.13], fine: 0, col: C.line }); });
		};
		k.bush = function (p, x, z, w) { p.ball(w, { at: [x, w * 0.45, z], turn: [0, k.die() * 6, 0], scale: [1.15, 0.8, 1], fine: w > 0.24 ? 1 : 0, col: k.C.roof, top: k.C.lit, rough: 0.05 }); };
		return k;
	}

	/* ---- the homes: each returns nothing and is drawn in storeys about the middle of its plot ---- */

	/* Britain: today's family house, its ground floor in brick, a bay window, a porch and a chimney with two pots */
	function houseUK(p, k) {
		var C = k.C, T = k.T, pane = k.pane, H = 2.6, B = 1.3, w = p.sub([0.75, 0, -0.35]), g = p.sub([-1.3, 0, 0.08]), f, d, dm, ch, bay, s;
		function walls(q, W, D, h) { q.box(W, h, D, { col: C.wall }).box(W + 0.07, B, D + 0.07, { col: C.brick }).box(W + 0.13, 0.09, D + 0.13, { at: [0, B, 0], col: C.wash }).box(W + 0.13, 0.16, D + 0.13, { col: C.roof2 }); [0.42, 0.68, 0.94].forEach(function (y) { q.box(W + 0.085, 0.025, D + 0.085, { at: [0, y, 0], col: C.lit }); }); }
		walls(w, 3.5, 2.4, H); k.gable(w.sub([0, H, 0], PI / 2), 2.4, 1.5, 3.5, { rows: 5 });
		walls(g, 2.15, 3.0, H + 0.1); k.gable(g.sub([0, H + 0.1, 0]), 2.15, 1.95, 3.0, { rows: 6, end: 0.24 });
		f = g.sub([0, 0, 1.5]); f.disc(0.27, 0.08, { at: [0, 3.42, 0.03], col: C.line }).disc(0.2, 0.08, { at: [0, 3.42, 0.06], col: C.glass, glow: true }).box(0.035, 0.38, 0.03, { at: [0, 3.23, 0.1], col: C.wall }).box(0.38, 0.035, 0.03, { at: [0, 3.405, 0.1], col: C.wall });
		pane(f, 0, 1.78, 1.05, 0.78, { cols: 3, bar: 0.62 });
		bay = [[-0.82, 0], [-0.5, 0.46], [0.5, 0.46], [0.82, 0]]; f.lay(bay, 0.42, { col: C.brick }); f.lay(bay.map(function (q) { return [q[0] * 0.965, q[1] * 0.95]; }), 0.76, { at: [0, 0.4, 0], col: C.glass, glow: true });
		f.lay(bay.map(function (q) { return [q[0] * 1.06, q[1] * 1.08]; }), 0.08, { at: [0, 0.4, 0], col: C.wash });
		[[-0.82, 0.03], [-0.5, 0.46], [0, 0.46], [0.5, 0.46], [0.82, 0.03], [-0.66, 0.23], [0.66, 0.23]].forEach(function (q) { f.box(0.07, 0.7, 0.07, { at: [q[0] * 0.985, 0.46, q[1] * 0.985], col: C.wall }); });
		f.add(new T.CylinderGeometry(0.5, 0.99, 0.3, 4, 1, false).rotateY(PI / 4).scale(1.27, 1, 0.8), { at: [0, 1.31, 0.02], col: C.roof }); f.box(1.86, 0.06, 0.62, { at: [0, 1.13, 0.27], col: C.line });
		/* the front door: steps, two posts, a small gable, a lamp */
		d = w.sub([-0.42, 0, 1.2]); d.box(1.3, 0.1, 1.05, { at: [0, 0, 0.5], col: C.wash }).box(1.1, 0.1, 0.8, { at: [0, 0.1, 0.38], col: C.wall });
		d.box(0.76, 1.36, 0.06, { at: [0, 0.2, 0.03], col: C.wall }).box(0.54, 1.12, 0.08, { at: [0, 0.2, 0.05], col: C.roof }).box(0.4, 0.4, 0.05, { at: [0, 0.32, 0.08], col: C.roof2 }).box(0.4, 0.32, 0.05, { at: [0, 0.86, 0.08], col: C.glass, glow: true }).box(0.54, 0.1, 0.05, { at: [0, 1.36, 0.06], col: C.glass, glow: true }).ball(0.04, { at: [0.2, 0.76, 0.13], fine: 0, col: C.gold });
		[-0.5, 0.5].forEach(function (x) { d.box(0.1, 1.42, 0.1, { at: [x, 0.2, 0.68], col: C.wall }); }); k.gable(d.sub([0, 1.62, 0.36]), 1.12, 0.5, 0.78, { over: 0.13, end: 0.08, rows: 0, t: 0.1 });
		d.box(0.12, 0.18, 0.1, { at: [0.45, 1.05, 0.08], col: C.gold, glow: true });
		w = w.sub([0, 0, 1.2]); pane(w, 1.05, 0.5, 0.95, 0.72, { cols: 2, bar: 0.62 }); pane(w, 1.05, 1.68, 0.72, 0.56, { cols: 2 });
		dm = p.sub([1.55, H + 0.42, 0.3]); dm.box(0.78, 0.62, 0.8, { col: C.wall }); k.gable(dm.sub([0, 0.62, -0.06]), 0.78, 0.4, 0.92, { over: 0.1, end: 0.07, rows: 0, t: 0.09 }); pane(dm.sub([0, 0, 0.4]), 0, 0.13, 0.42, 0.4, { cols: 2, sill: 0 });
		ch = p.sub([2.02, 0, -0.62]); ch.box(0.5, 1.75, 0.54, { at: [0, 3.2, 0], col: C.brick }).box(0.64, 0.13, 0.68, { at: [0, 4.75, 0], col: C.roof2 }).box(0.55, 0.05, 0.59, { at: [0, 4.43, 0], col: C.roof2 }); k.pot(ch, -0.13, 4.87, 0); k.pot(ch, 0.13, 4.87, 0.04);
		if (k.S.night) { s = C.pale.clone().lerp(C.gold, 0.42).lerp(C.unlit, 0.22); p.lay([[-1.8, 2.06], [-0.8, 2.06], [-0.45, 2.7], [-2.15, 2.7]], 0.012, { at: [0, 0.03, 0], col: s, glow: true }).lay([[0.05, 1.98], [0.62, 1.98], [1.15, 2.6], [0.3, 2.6]], 0.012, { at: [0, 0.075, 0], col: s, glow: true }); }
		/* round the sides and the back, for when the island turns */
		s = p.sub([2.5, 0, -0.35], PI / 2); pane(s, -0.55, 0.5, 0.55, 0.7, { cols: 2, on: false }); pane(s, 0.5, 0.5, 0.55, 0.7, { cols: 2 }); pane(s, 0, 1.62, 0.6, 0.62, { cols: 2 });
		s = p.sub([-2.375, 0, 0.08], -PI / 2); pane(s, -0.8, 0.5, 0.6, 0.7, { cols: 2 }); pane(s, 0.7, 0.5, 0.6, 0.7, { cols: 2, on: false }); pane(s, -0.05, 1.62, 0.6, 0.62, { cols: 2 });
		s = p.sub([0.75, 0, -1.55], PI); pane(s, 0.9, 0.5, 0.8, 0.7, { cols: 2 }); pane(s, -0.9, 0.5, 0.8, 0.7, { cols: 2 }); pane(s, 0.9, 1.6, 0.6, 0.6, { cols: 2, on: false }); pane(s, -0.9, 1.6, 0.6, 0.6, { cols: 2 });
	}
	function gardenUK(p, k) {
		var C = k.C, T = k.T; p.lay([[0.0, 1.5], [0.72, 1.5], [0.86, 1.95], [1.1, 2.3], [0.4, 2.35], [0.1, 1.95]], 0.035, { at: [0, 0.03, 0], col: C.wash });
		[[-2.05, 2.1, 0.2], [-1.3, 2.28, 0.24], [-0.6, 2.06, 0.2], [1.35, 1.12, 0.22], [1.85, 1.16, 0.27], [2.35, 1.08, 0.2]].forEach(function (q) { k.bush(p, q[0], q[1], q[2]); });
		k.pickets(p, [1.35, 2.1], [2.75, 2.1]); k.pickets(p, [2.75, 2.1], [2.75, 0.5]);
		p.box(0.07, 0.62, 0.07, { at: [0.02, 0.02, 2.2], col: C.line }).box(0.24, 0.15, 0.36, { at: [0.02, 0.62, 2.2], col: C.roof }).add(new T.CylinderGeometry(0.12, 0.12, 0.36, 10, 1, false, 0, PI).rotateZ(PI / 2).rotateY(PI / 2), { at: [0.02, 0.77, 2.2], col: C.roof }).box(0.02, 0.2, 0.03, { at: [0.16, 0.7, 2.12], col: C.gold });
	}

	/* India: two floors with a flat roof, a tiled veranda along the front, a terrace behind a pierced parapet, a tank on top, marigolds over the door */
	function houseIN(p, k) {
		var C = k.C, pane = k.pane, i, g = p.sub([0, 0, -0.3]), u, v, s;
		p.box(5.0, 0.2, 2.95, { at: [0, 0, -0.3], col: C.wash }); p.box(3.62, 0.2, 1.15, { at: [-0.68, 0, 1.55], col: C.wash });
		g.box(4.6, 1.55, 2.6, { at: [0, 0.2, 0], col: C.wall }).box(4.66, 0.26, 2.66, { at: [0, 0.2, 0], col: C.brick }); g.box(4.9, 0.15, 2.9, { at: [0, 1.75, 0], col: C.roof });
		/* the upper floor stands back to the right; the rest of the roof is a terrace */
		u = p.sub([0.98, 1.9, -0.45]); u.box(2.5, 1.45, 2.2, { col: C.wall }).box(2.56, 0.1, 2.26, { col: C.shade }).box(2.86, 0.15, 2.56, { at: [0, 1.45, 0], col: C.roof }).box(2.6, 0.26, 0.12, { at: [0, 1.6, 1.1], col: C.wall }).box(2.6, 0.26, 0.12, { at: [0, 1.6, -1.1], col: C.wall }).box(0.12, 0.26, 2.3, { at: [-1.24, 1.6, 0], col: C.wall }).box(0.12, 0.26, 2.3, { at: [1.24, 1.6, 0], col: C.wall });
		k.tank(p.sub([1.5, 3.5, -0.75]), 0.46, 0.66); u.box(0.7, 0.06, 0.06, { at: [-0.75, 2.02, -0.5], col: C.line }).box(0.05, 0.46, 0.05, { at: [-0.75, 1.6, -0.5], col: C.line });
		function rail(q, L, n) { q.box(L, 0.08, 0.12, { at: [0, 0.4, 0], col: C.roof }); for (var j = 0; j < n; j++) q.box(0.1, 0.4, 0.08, { at: [-L / 2 + 0.06 + j * (L - 0.12) / (n - 1), 0, 0], col: C.wall }); }
		rail(p.sub([-1.32, 1.9, 1.02]), 2.05, 9); rail(p.sub([-2.28, 1.9, -0.3], PI / 2), 2.6, 9); rail(p.sub([-1.32, 1.9, -1.55]), 2.05, 4); rail(p.sub([1.0, 1.9, 1.02]), 2.5, 9);
		pane(p.sub([0, 0, 0.65]), 1.42, 2.36, 0.95, 0.68, { cols: 3, shade: C.roof }); s = p.sub([-0.27, 1.9, -0.45], -PI / 2); s.box(0.66, 1.1, 0.05, { at: [-0.35, 0.02, 0.02], col: C.line }).box(0.54, 1.0, 0.05, { at: [-0.35, 0.02, 0.05], col: C.roof }); pane(s, 0.5, 0.5, 0.5, 0.5, { cols: 2, shade: C.roof });
		/* the veranda: square posts and a roof of clay tiles that falls to the front */
		v = p.sub([-0.68, 0.2, 1.0]); [-1.66, -0.62, 0.62, 1.66].forEach(function (x) { v.box(0.15, 1.16, 0.15, { at: [x, 0, 0.98], col: C.wall }).box(0.25, 0.1, 0.25, { at: [x, 0, 0.98], col: C.brick }).box(0.25, 0.08, 0.25, { at: [x, 1.1, 0.98], col: C.shade }); });
		s = v.sub([0, 1.5, -0.02], [0.36, 0, 0]); s.box(3.8, 0.1, 1.42, { at: [0, 0, 0.66], col: C.roof }); for (i = 0; i < 13; i++) s.box(0.06, 0.06, 1.42, { at: [-1.8 + i * 0.3, 0.09, 0.66], col: C.roof2 }); s.box(3.86, 0.14, 0.06, { at: [0, -0.03, 1.38], col: C.line });
		/* the door, its step, a string of marigolds, a window to each side behind bars */
		v.box(0.86, 1.2, 0.06, { at: [0, 0, 0.03], col: C.line }).box(0.34, 1.08, 0.06, { at: [-0.185, 0, 0.06], col: C.roof }).box(0.34, 1.08, 0.06, { at: [0.185, 0, 0.06], col: C.roof }).ball(0.035, { at: [-0.05, 0.56, 0.1], fine: 0, col: C.gold }).ball(0.035, { at: [0.05, 0.56, 0.1], fine: 0, col: C.gold });
		for (i = 0; i < 7; i++) v.ball(0.07, { at: [-0.42 + i * 0.14, 1.16 - 0.1 * Math.sin(i / 6 * PI), 0.12], fine: 0, col: C.gold });
		pane(v, -1.14, 0.34, 0.62, 0.62, { cols: 4 }); pane(v, 1.14, 0.34, 0.62, 0.62, { cols: 4 }); v.ball(0.07, { at: [0.62, 0.98, 0.3], fine: 0, col: C.gold, glow: true });
		p.box(1.1, 0.1, 0.4, { at: [-0.68, 0, 2.3], col: C.wall }); pane(p.sub([0, 0, 1.0]), 1.72, 0.66, 0.72, 0.66, { cols: 3, shade: C.roof });
		if (k.S.night) p.lay([[-1.2, 2.55], [-0.16, 2.55], [0.1, 3.0], [-1.45, 3.0]], 0.012, { at: [0, 0.03, 0], col: C.pale.clone().lerp(C.gold, 0.42).lerp(C.unlit, 0.22), glow: true });
		s = p.sub([2.3, 0, -0.3], PI / 2); pane(s, -0.6, 0.66, 0.6, 0.66, { cols: 2, shade: C.roof }); pane(s, 0.6, 0.66, 0.6, 0.66, { cols: 2, on: false, shade: C.roof }); pane(p.sub([2.23, 0, -0.45], PI / 2), 0, 2.36, 0.7, 0.62, { cols: 2, shade: C.roof });
		s = p.sub([-2.3, 0, -0.3], -PI / 2); pane(s, 0, 0.66, 0.8, 0.66, { cols: 3, shade: C.roof }); s = p.sub([0, 0, -1.6], PI); pane(s, -1.2, 0.66, 0.7, 0.66, { cols: 2 }); pane(s, 1.1, 0.66, 0.7, 0.66, { cols: 2, on: false }); pane(p.sub([0, 0, -1.55], PI), -1.0, 2.36, 0.7, 0.6, { cols: 2 });
	}
	/* the low wall and its two gate pillars, and the tulsi plant on its little altar */
	function gardenIN(p, k) {
		var C = k.C, t = p.sub([-2.15, 0, 2.55]); [[1.35, 2.62]].forEach(function (q) { p.box(1.5, 0.4, 0.12, { at: [q[0] + 0.55, 0, q[1]], col: C.wall }).box(1.56, 0.06, 0.18, { at: [q[0] + 0.55, 0.4, q[1]], col: C.roof }); });
		[[0.45, 2.62], [2.65, 2.62]].forEach(function (q) { p.box(0.26, 0.72, 0.26, { at: [q[0] + (q[0] < 1 ? 0.55 : 0), 0, q[1]], col: C.wall }).box(0.34, 0.07, 0.34, { at: [q[0] + (q[0] < 1 ? 0.55 : 0), 0.72, q[1]], col: C.roof }).ball(0.11, { at: [q[0] + (q[0] < 1 ? 0.55 : 0), 0.89, q[1]], fine: 1, col: C.gold, glow: true }); });
		p.box(0.12, 0.4, 2.2, { at: [2.65, 0, 1.5], col: C.wall }).box(0.18, 0.06, 2.2, { at: [2.65, 0.4, 1.5], col: C.roof });
		t.box(0.46, 0.1, 0.46, { col: C.roof }).box(0.32, 0.36, 0.32, { at: [0, 0.1, 0], col: C.wall }).box(0.44, 0.08, 0.44, { at: [0, 0.46, 0], col: C.roof }).ball(0.19, { at: [0, 0.68, 0], col: C.roof, top: C.lit, fine: 1, rough: 0.05 });
		k.bush(p, 1.5, 1.35, 0.22); k.bush(p, 2.1, 1.3, 0.26);
	}

	/* ---- one flat in a block: its own floor in full colour and lit, every other quiet ---- */

	/* Britain: a mansion block with two stacks of bay windows, a slate roof and chimneys */
	function flatUK(p, k) {
		var C = k.C, F = 1.08, n = 5, own = 3, W = 4.0, D = 2.6, y0 = 0.3, H = y0 + n * F, i, s;
		p.box(W + 0.16, 0.34, D + 0.16, { col: C.still2 });
		for (i = 0; i < n; i++) {
			var mine = i === own, y = y0 + i * F, wall = mine ? C.roof : C.still, glass = mine ? C.warm : C.pane, trim = mine ? C.wall : C.still2, look = { glass: glass, still: !mine, col: trim, bars: mine ? C.line : C.still, silled: trim, cols: 2 }, side = mine ? look : Object.assign({}, look, { sill: 0 });
			p.box(W + (mine ? 0.16 : 0), F, D + (mine ? 0.16 : 0), { at: [0, y, 0], col: wall }); p.box(W + (mine || i === own + 1 ? 0.28 : 0.12), 0.1, D + (mine || i === own + 1 ? 0.28 : 0.12), { at: [0, y - 0.05, 0], col: mine || i === own + 1 ? C.wall : C.wash });
			[-1.12, 1.12].forEach(function (x) {
				var b = p.sub([x, y, D / 2 + (mine ? 0.08 : 0)]), bay = [[-0.66, 0], [-0.4, 0.42], [0.4, 0.42], [0.66, 0]]; b.lay(bay, 0.34, { col: wall }); b.lay(bay.map(function (q) { return [q[0] * 0.97, q[1] * 0.96]; }), 0.56, { at: [0, 0.34, 0], col: glass, glow: mine }); b.lay(bay, 0.18, { at: [0, 0.9, 0], col: wall });
				[[-0.64, 0.03], [-0.4, 0.42], [0, 0.42], [0.4, 0.42], [0.64, 0.03]].forEach(function (q) { b.box(0.06, 0.58, 0.06, { at: [q[0] * 0.985, 0.33, q[1] * 0.985], col: trim }); }); b.lay(bay.map(function (q) { return [q[0] * 1.07, q[1] * 1.1]; }), 0.06, { at: [0, 0.3, 0], col: trim });
			});
			if (i) k.pane(p.sub([0, 0, D / 2 + (mine ? 0.08 : 0)]), 0, y + 0.3, 0.52, 0.56, look);
			[-1, 1].forEach(function (q) { s = p.sub([q * (W / 2 + (mine ? 0.08 : 0)), 0, 0], q * PI / 2); k.pane(s, -0.6, y + 0.3, 0.5, 0.52, side); k.pane(s, 0.6, y + 0.3, 0.5, 0.52, side); }); s = p.sub([0, 0, -D / 2 - (mine ? 0.08 : 0)], PI); [-1.2, 0, 1.2].forEach(function (x) { k.pane(s, x, y + 0.3, 0.52, 0.52, side); });
		}
		balcony(p.sub([0, y0 + own * F, D / 2 + 0.08]), k, 0.92, 0.62);
		/* the way in */
		s = p.sub([0, 0, D / 2]); s.box(1.0, 0.12, 0.7, { at: [0, 0, 0.35], col: C.wash }).box(0.78, 0.12, 0.5, { at: [0, 0.12, 0.25], col: C.wall }).box(0.62, 0.98, 0.06, { at: [0, 0.24, 0.03], col: C.still2 }).box(0.44, 0.84, 0.05, { at: [0, 0.24, 0.06], col: C.pane }).box(0.98, 0.1, 0.5, { at: [0, 1.24, 0.25], col: C.still2 });
		/* a slate roof of four slopes, its dormers, a stack at each end */
		k.hip(p.sub([0, H, 0]), W + 0.3, 1.05, D + 0.3, 1.9, { col: C.slate, edge: C.brick, line: C.lit, rows: 4 }); [-1.12, 1.12].forEach(function (x) { var d = p.sub([x, H + 0.12, 0.95]); d.box(0.56, 0.5, 0.7, { col: C.still }); k.gable(d.sub([0, 0.5, 0]), 0.56, 0.3, 0.72, { over: 0.08, end: 0.05, rows: 0, t: 0.07, col: C.slate, wall: C.still, edge: C.brick }); k.face(d, 0.34, 0.34, { at: [0, 0.1, 0.36], col: C.pane }); });
		[-1.5, 1.5].forEach(function (x) { var c = p.sub([x, H + 0.2, -0.5]); c.box(0.62, 1.3, 0.42, { col: C.still }).box(0.74, 0.1, 0.54, { at: [0, 1.3, 0], col: C.still2 }); [-0.17, 0.17].forEach(function (q) { k.pot(c, q, 1.4, 0, C.lit); }); });
	}
	/* the family's own balcony: a slab, a rail, two pots in leaf, a door that stands open on the light */
	function balcony(f, k, w, deep) {
		var C = k.C, j, n = Math.round(w * 7); f.box(w + 0.1, 0.1, deep, { at: [0, -0.03, deep / 2], col: C.wall }); f.box(w, 0.07, 0.06, { at: [0, 0.44, deep - 0.04], col: C.line }); for (j = 0; j < n; j++) f.box(0.035, 0.38, 0.035, { at: [-w / 2 + 0.03 + j * (w - 0.06) / (n - 1), 0.07, deep - 0.04], col: C.line });
		[-1, 1].forEach(function (q) { f.box(0.06, 0.07, deep - 0.08, { at: [q * (w / 2 - 0.03), 0.44, deep / 2], col: C.line }); }); [-0.3, 0.32].forEach(function (x) { f.ball(0.15, { at: [x * w, 0.36, deep - 0.2], fine: 0, col: C.roof, top: C.lit }).box(0.16, 0.18, 0.16, { at: [x * w, 0.07, deep - 0.2], col: C.gold }); });
	}

	/* India: a taller block standing on pillars over its parking, a balcony and a sun slab on every floor, a tank and the lift house on a flat roof */
	function flatIN(p, k, o) {
		var C = k.C, F = 1.0, n = 6, own = 3, W = 3.7, D = 2.5, y0 = 1.0, H = y0 + n * F, i, s, m = o.flip ? -1 : 1, X = -0.86 * m, j;
		p.box(W + 0.5, 0.1, D + 0.9, { at: [0, 0, 0.15], col: C.wash }); [-1, -0.36, 0.36, 1].forEach(function (x) { [-1, 1].forEach(function (z) { p.box(0.26, y0 - 0.1, 0.26, { at: [x * (W / 2 - 0.16), 0.1, z * (D / 2 - 0.16)], col: C.still2 }); }); }); p.box(1.5, y0 - 0.1, 1.6, { at: [0.7 * m, 0.1, -0.1], col: C.still }).box(0.56, 0.74, 0.05, { at: [0.7 * m, 0.1, 0.72], col: C.pane });
		for (i = 0; i < n; i++) {
			var mine = i === own, y = y0 + i * F, wall = mine ? C.roof : C.still, glass = mine ? C.warm : C.pane, trim = mine ? C.wall : C.still2, e = mine ? 0.08 : 0, look = { glass: glass, still: !mine, col: trim, bars: mine ? C.line : C.still, sill: 0, cols: 2, shade: mine ? C.roof2 : C.still2 }, side = mine ? look : Object.assign({}, look, { shade: null });
			p.box(W + e * 2, F, D + e * 2, { at: [0, y, 0], col: wall }); p.box(W + (mine || i === own + 1 ? 0.28 : 0.12), 0.1, D + (mine || i === own + 1 ? 0.28 : 0.12), { at: [0, y - 0.05, 0], col: mine || i === own + 1 ? C.wall : C.wash });
			s = p.sub([X, y, D / 2 + e]); s.box(1.06, 0.76, 0.05, { at: [0, 0.06, 0.015], col: trim }); k.face(s, 0.94, 0.7, { at: [0, 0.06, 0.05], col: glass, glow: mine }); k.face(s, 0.05, 0.7, { at: [0, 0.06, 0.062], col: mine ? C.line : C.still });
			if (mine) balcony(s, k, 1.6, 0.78); else s.box(1.6, 0.09, 0.66, { at: [0, -0.03, 0.33], col: C.wash }).box(1.6, 0.38, 0.07, { at: [0, 0.05, 0.63], col: C.still2 }).box(0.07, 0.38, 0.6, { at: [-0.765, 0.05, 0.33], col: C.still2 }).box(0.07, 0.38, 0.6, { at: [0.765, 0.05, 0.33], col: C.still2 });
			s = p.sub([0, 0, D / 2 + e]); k.pane(s, 0.5 * m, y + 0.26, 0.46, 0.46, look); k.pane(s, 1.3 * m, y + 0.26, 0.46, 0.46, look);
			[-1, 1].forEach(function (q) { s = p.sub([q * (W / 2 + e), 0, 0], q * PI / 2); k.pane(s, -0.6, y + 0.26, 0.5, 0.46, side); k.pane(s, 0.6, y + 0.26, 0.5, 0.46, side); if (!mine) s.box(2.0, 0.07, 0.3, { at: [0, y + 0.8, 0.15], turn: [0.12, 0, 0], col: C.still2 }); }); s = p.sub([0, 0, -D / 2 - e], PI); [-1.15, 0, 1.15].forEach(function (x) { k.pane(s, x, y + 0.26, 0.5, 0.46, side); });
		}
		/* washing on the family's own line */
		s = p.sub([X, y0 + own * F, D / 2 + 0.5]); [[-0.5, 0.2, C.wall], [0.0, 0.26, C.gold], [0.46, 0.2, C.wall]].forEach(function (q) { s.box(q[1], 0.26, 0.02, { at: [q[0], 0.62, 0.1], col: q[2] }); }); s.box(1.6, 0.02, 0.02, { at: [0, 0.88, 0.1], col: C.line });
		/* the roof */
		p.box(W + 0.24, 0.14, D + 0.24, { at: [0, H, 0], col: C.slate }); [[0, D / 2, W + 0.1, 0], [0, -D / 2, W + 0.1, 0], [W / 2, 0, D, PI / 2], [-W / 2, 0, D, PI / 2]].forEach(function (q) { p.sub([q[0], H + 0.14, q[1]], q[3]).box(q[2], 0.26, 0.1, { col: C.still }).box(q[2] + 0.06, 0.06, 0.16, { at: [0, 0.26, 0], col: C.slate }); });
		p.box(1.3, 0.86, 1.2, { at: [0.85 * m, H + 0.14, -0.35], col: C.still }).box(1.5, 0.1, 1.4, { at: [0.85 * m, H + 1.0, -0.35], col: C.slate }); k.tank(p.sub([-0.95 * m, H + 0.14, -0.3]), 0.5, 0.72, C.brick, 8); for (j = 0; j < 2; j++) k.rod(p, [0.5 * m, H + 1.1, -0.35], [(0.3 + j * 0.4) * m, H + 1.55, -0.35], 0.035, C.lit);
	}

	/* ---- a long low villa: an arched porch under its own roof, clay tiles, palms and a pool ---- */
	function villa(p, k, o) {
		var C = k.C, T = k.T, S = k.S, pane = k.pane, a, s;
		p.lay([[-2.95, -1.85], [2.95, -1.85], [2.95, 2.15], [-2.95, 2.15]], 0.12, { col: C.wash });
		a = p.sub([0, 0.12, -0.55]); a.box(5.1, 1.4, 2.1, { col: C.wall }).box(5.16, 0.2, 2.16, { col: C.brick }); k.hip(a.sub([0, 1.4, 0]), 5.8, 1.0, 2.9, 3.0, { rows: 5 });
		/* the porch: three arches to the front, one to each side */
		function arches(w, h, list, r, foot) { var q = shape(T); q.moveTo(-w / 2, 0); list.forEach(function (x) { q.lineTo(x - r, 0); q.lineTo(x - r, foot); q.absarc(x, foot, r, PI, 0, true); q.lineTo(x + r, 0); }); q.lineTo(w / 2, 0); q.lineTo(w / 2, h); q.lineTo(-w / 2, h); q.closePath(); return q; }
		s = p.sub([0, 0.12, 0.5]); s.box(3.1, 0.1, 1.25, { at: [0, 0, 0.6], col: C.wall }).cut(arches(3.0, 1.5, [-0.94, 0, 0.94], 0.36, 0.78), 0.18, { at: [0, 0, 1.1], col: C.wall }); [-1, 1].forEach(function (q) { s.sub([q * 1.41, 0, 0.55], PI / 2).cut(arches(1.1, 1.5, [0], 0.34, 0.78), 0.18, { col: C.wall }); });
		k.hip(s.sub([0, 1.5, 0.35]), 3.4, 0.85, 1.9, 1.5, { rows: 4 }); s.box(0.7, 1.16, 0.06, { at: [0, 0.1, 0.03], col: C.line }).box(0.56, 1.06, 0.06, { at: [0, 0.1, 0.06], col: C.roof }); pane(s, -0.94, 0.2, 0.56, 0.9, { cols: 2, sill: 0 }); pane(s, 0.94, 0.2, 0.56, 0.9, { cols: 2, sill: 0 }); s.ball(0.09, { at: [0, 1.28, 0.6], fine: 0, col: C.gold, glow: true });
		s.box(1.0, 0.08, 0.34, { at: [0, -0.04, 1.36], col: C.wall }); [-1, 1].forEach(function (q) { pane(s, q * 2.05, 0.42, 0.56, 0.62, { cols: 2, bar: 0.6, shut: 1 }); }); if (S.night) p.lay([[-0.4, 2.0], [0.4, 2.0], [0.62, 2.2], [-0.62, 2.2]], 0.012, { at: [0, 0.12, 0], col: C.pale.clone().lerp(C.gold, 0.42).lerp(C.unlit, 0.22), glow: true });
		[-1, 1].forEach(function (q) { var l = p.sub([q * 2.55, 0.12, -0.55], q * PI / 2); pane(l, -0.5, 0.42, 0.56, 0.6, { cols: 2 }); pane(l, 0.5, 0.42, 0.56, 0.6, { cols: 2, on: false }); }); s = p.sub([0, 0.12, -1.6], PI); [-1.8, -0.6, 0.6, 1.8].forEach(function (x) { pane(s, x, 0.42, 0.56, 0.6, { cols: 2, on: x > 0 }); });
		/* the pool with its steps, flowers along the front */
		p.box(1.35, 0.1, 1.15, { at: [2.2, 0.12, 1.45], col: C.wall }).box(1.1, 0.05, 0.9, { at: [2.2, 0.19, 1.45], col: S.c('water'), top: S.c('water', 'pale'), glow: true }); [[-2.6, 0.85, 0.2], [-2.05, 0.9, 0.24], [-1.75, 1.75, 0.2]].forEach(function (q) { k.bush(p.sub([0, 0.1, 0]), q[0], q[1], q[2]); });
		if (o.country === 'UK') { p.box(0.44, 1.2, 0.44, { at: [1.9, 2.0, -0.75], col: C.brick }).box(0.56, 0.1, 0.56, { at: [1.9, 3.2, -0.75], col: C.roof2 }); k.pot(p, 1.9, 3.3, -0.75); [[-2.62, 1.5, 0.42], [1.1, -2.0, 0.5]].forEach(function (q) { [0, 1, 2].forEach(function (y) { p.drum(q[2] * (1 - y * 0.22), 0.04, q[2] * 2, { at: [q[0], 0.3 + y * q[2] * 1.25, q[1]], sides: 7, col: C.roof, top: C.lit }); }); }); }
		else { k.palm(p.sub([-2.5, 0.12, -1.6], 0.3), 3.6, 0.24); k.palm(p.sub([2.5, 0.12, -1.6], 0.4), 4.1, -0.34); }
	}

	/* ---- a plot: a cut piece of ground with its boundary stones, fenced, and a board that shows which piece it is ---- */
	function ground(p, k) {
		var C = k.C, X = 2.7, Z = 1.75, i, turf = C.pale.clone().lerp(C.lit, 0.4);
		p.box(X * 2, 0.26, Z * 2, { col: C.roof2, top: C.brick }); p.box(X * 2 + 0.05, 0.12, Z * 2 + 0.05, { at: [0, 0.24, 0], col: turf });
		[[-1.9, 1.0], [1.75, 0.35], [1.3, 1.15], [-1.7, -0.75], [0.25, 1.25], [-0.75, 0.55], [2.15, -0.85], [0.6, 0.1], [-2.15, 0.15], [-1.15, 1.3], [0.9, -1.2], [-0.5, -1.15]].forEach(function (q, j) { var u = 0.85 + (j % 4) * 0.16; [-1, 0, 1].forEach(function (s) { p.drum(0.06, 0, (s ? 0.26 : 0.36) * u, { at: [q[0] + s * 0.09, 0.35, q[1] + (s ? 0.03 : 0)], turn: [0, 0, -s * 0.42], sides: 3, col: j % 3 ? C.roof : C.brick, top: C.lit }); }); });
		[[-X, -Z], [X, -Z], [X, Z], [-X, Z]].forEach(function (q) { var s = p.sub([q[0] * 0.94, 0.3, q[1] * 0.91]); s.add(new k.T.CylinderGeometry(0.17, 0.22, 0.62, 4, 1).rotateY(PI / 4).translate(0, 0.31, 0), { col: C.white }).add(new k.T.CylinderGeometry(0.02, 0.17, 0.14, 4, 1).rotateY(PI / 4).translate(0, 0.69, 0), { col: C.roof }).box(0.28, 0.12, 0.28, { at: [0, 0.36, 0], col: C.roof }); });
		return { x: X, z: Z };
	}
	function plot(p, k) {
		var C = k.C, g = ground(p, k), b, i, x;
		/* a fence of posts and two rails, open at the front where you walk in */
		function fence(a, c, n) { for (i = 1; i < n; i++) { x = i / n; p.box(0.1, 0.56, 0.1, { at: [a[0] + (c[0] - a[0]) * x, 0.3, a[1] + (c[1] - a[1]) * x], col: C.line }); } [0.48, 0.72].forEach(function (y) { k.rod(p, [a[0], y, a[1]], [c[0], y, c[1]], 0.055, C.line); }); }
		var X = g.x * 0.94, Z = g.z * 0.91; fence([-X, -Z], [X, -Z], 7); fence([-X, -Z], [-X, Z], 5); fence([X, -Z], [X, Z], 5); fence([-X, Z], [-0.95, Z], 3); fence([0.95, Z], [X, Z], 3);
		/* the board: the street, the pieces along it, and this one in full colour */
		b = p.sub([-0.62, 0.3, -0.75], 0.1, 0.8); [-1.15, 1.15].forEach(function (x) { b.box(0.17, 3.1, 0.17, { at: [x, 0, -0.1], col: C.line }); }); b.box(3.1, 1.8, 0.12, { at: [0, 1.25, 0.02], col: C.roof }).box(2.84, 1.54, 0.05, { at: [0, 1.38, 0.08], col: C.white });
		b = b.sub([0, 1.38, 0.1]); function piece(c, col, t) { b.cut(c, t, { at: [0, 0, t / 2], col: col }); }
		piece([[-1.34, 0.08], [-0.66, 0.08], [-0.5, 0.78], [-1.34, 0.78]], C.pale, 0.03); piece([[0.72, 0.08], [1.34, 0.08], [1.34, 0.78], [0.88, 0.78]], C.pale, 0.03); piece([[-1.34, 0.94], [0.06, 0.94], [0.16, 1.46], [-1.34, 1.46]], C.pale, 0.03); piece([[0.3, 0.94], [1.34, 0.94], [1.34, 1.46], [0.4, 1.46]], C.pale, 0.03);
		piece([[-0.5, 0.08], [0.56, 0.08], [0.72, 0.78], [-0.34, 0.78]], C.roof, 0.07); b.add(pin(k.T, 0.27, 0.62), { at: [0.1, 0.42, 0.16], col: C.gold }).disc(0.1, 0.06, { at: [0.1, 1.04, 0.24], col: C.white, sides: 10 });
	}
	/* a map pin, flat: round above, a point below */
	function pin(T, r, h) { var a = Math.acos(r / h), l = Pic.arc(0, h, r, -a * 0.5 - 0.12, PI + a * 0.5 + 0.12, 10), s = new T.Shape([new T.Vector2(0, 0)].concat(l.map(function (q) { return new T.Vector2(q[0], q[1]); }))); return new T.ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: false }).translate(0, 0, -0.05); }
	/* the other way to say it: a pin in the map, standing on that piece of ground */
	function pinned(p, k) {
		ground(p, k); var C = k.C, T = k.T, q = p.sub([0, 0.36, 0]), r = 1.05, h = 2.3, a = Math.acos(r / h), y = h - r * Math.cos(a), x = r * Math.sin(a), prof = [[0, 0], [x, y]], i;
		for (i = 1; i <= 7; i++) { var t = PI - a - (PI - a) * i / 7; prof.push([Math.max(0.001, r * Math.sin(t)), h + r * Math.cos(t)]); } q.add(new T.LatheGeometry(prof.map(function (v) { return new T.Vector2(v[0], v[1]); }), 14), { col: C.roof });
		q.ball(0.47, { at: [0, h, r - 0.24], col: C.white }); q.drum(0.5, 0.5, 0.03, { col: C.line, sides: 12 }).drum(0.8, 0.8, 0.02, { col: C.lit, sides: 14 });
	}

	/* ---- not built yet: a bare frame in its scaffolding, and a crane at work ---- */
	function frame(p, k, o) {
		var C = k.C, rod = k.rod, F = 1.0, n = 5, W = 3.0, D = 2.3, i, j, q, m = o.flip ? -1 : 1, b = p.sub([-0.65 * m, 0, 0]), done = (o.full === undefined || o.full === null || o.hidden ? 0.5 : Math.max(0, Math.min(1, o.full))) * n, TOP = n * F;
		p.lay([[-2.6, -1.7], [2.8, -1.7], [2.8, 1.9], [-2.6, 1.9]].map(function (c) { return [c[0] * (m > 0 ? 1 : -1), c[1]]; }).sort(function (x, y) { return Math.atan2(x[1], x[0]) - Math.atan2(y[1], y[0]); }), 0.05, { col: C.pale });
		for (i = 0; i <= n; i++) b.box(W + 0.24, 0.15, D + 0.24, { at: [0, i * F, 0], col: i === n ? C.wash : C.wall });
		for (i = 0; i < n; i++) [-1, 0, 1].forEach(function (x) { [-1, 1].forEach(function (z) { b.box(0.2, F - 0.15, 0.2, { at: [x * (W / 2 - 0.1), i * F + 0.15, z * (D / 2 - 0.1)], col: C.lit }); }); });
		/* the walls have gone up as far as the loan has been drawn */
		for (i = 0; i < n; i++) { var part = Math.min(1, done - i), h = (F - 0.15) * part; if (part < 0.08) continue; b.box(W - 0.12, h, D - 0.2, { at: [0, i * F + 0.15, 0], col: C.brick }); if (part > 0.9) [-0.95, 0, 0.95].forEach(function (x) { b.box(0.5, 0.52, 0.05, { at: [x, i * F + 0.33, D / 2 - 0.1], col: C.unlit }).box(0.5, 0.52, 0.05, { at: [x, i * F + 0.33, -D / 2 + 0.1], col: C.unlit }); }); }
		for (i = 0; i < 6; i++) b.box(0.05, 0.46, 0.05, { at: [-W / 2 + 0.12 + i * (W - 0.24) / 5, TOP + 0.15, i % 2 ? D / 2 - 0.12 : -D / 2 + 0.2], col: C.line });
		/* the scaffolding: poles, boards, rails and braces on the front and the side that is seen */
		[[0, D / 2 + 0.36, 0, W / 2 + 0.2], [-m * (W / 2 + 0.36), 0, PI / 2, D / 2 + 0.2]].forEach(function (s, nth) {
			var f = b.sub([s[0], 0, s[1]], s[2] * -m), X = s[3]; for (i = 0; i < (nth ? 3 : 5); i++) f.box(0.07, TOP - 0.1, 0.07, { at: [-X + i * X / (nth ? 1 : 2), 0, 0], col: C.line });
			for (j = 1; j < n; j++) { f.box(X * 2 + 0.1, 0.07, 0.36, { at: [0, j * F - 0.16, nth ? 0 : -0.14], col: C.roof }).box(X * 2, 0.045, 0.045, { at: [0, j * F + 0.24, 0], col: C.line }); } for (j = 0; j < n - 1; j++) { q = j % 2 ? 1 : -1; rod(f, [-X * q, j * F, 0.03], [-X * q + X * q * (nth ? 1 : 0.5), (j + 1) * F - 0.16, 0.03], 0.045, C.line); if (!nth) rod(f, [X * q, j * F, 0.03], [X * q - X * q / 2, (j + 1) * F - 0.16, 0.03], 0.045, C.line); }
		});
		b.box(0.1, 0.1, 0.1, { at: [-1.7, 1.4 * F, D / 2 + 0.42], col: C.gold, glow: true }).box(0.1, 0.1, 0.1, { at: [1.7, 2.4 * F, D / 2 + 0.42], col: C.gold, glow: true });
		/* the crane: a braced mast, a long arm, a short one with its weight, a cab, a beam on the hook. o.t turns it from the street to its work */
		var Hc = 7.1, s = 0.24, c = p.sub([2.05 * m, 0, -0.75]), A = -3.9 * m, B = 1.35 * m, Y = Hc + 0.62, L = 9; c.box(1.0, 0.2, 1.0, { col: C.wash }); [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (v) { c.box(0.09, Hc, 0.09, { at: [v[0] * s, 0, v[1] * s], col: C.roof }); });
		for (i = 0; i < L; i++) { q = i % 2 ? 1 : -1; var y = i * Hc / L, z = y + Hc / L; rod(c, [-s * q, y, s], [s * q, z, s], 0.055, C.roof); rod(c, [s, y, -s * q], [s, z, s * q], 0.055, C.roof); rod(c, [-s, y, s * q], [-s, z, -s * q], 0.055, C.roof); }
		c = c.sub([0, 0, 0], (1 - at(o.t)) * 1.1 * m); c.box(0.66, 0.52, 0.66, { at: [0, Hc, 0], col: C.wall }).box(0.44, 0.28, 0.04, { at: [0, Hc + 0.16, 0.33], col: C.glass, glow: true }).box(0.76, 0.09, 0.76, { at: [0, Hc + 0.5, 0], col: C.roof }); rod(c, [0, Hc + 0.5, 0], [0, Hc + 1.5, 0], 0.13, C.roof); c.ball(0.1, { at: [0, Hc + 1.55, 0], fine: 0, col: C.gold, glow: true });
		rod(c, [0, Y, 0.14], [A, Y, 0.14], 0.085, C.roof); rod(c, [0, Y, -0.14], [A, Y, -0.14], 0.085, C.roof); rod(c, [0, Y + 0.34, 0], [A * 0.96, Y + 0.34, 0], 0.075, C.roof); for (i = 0; i < 8; i++) { rod(c, [A * i / 8, Y, 0.14], [A * (i + 0.5) / 8, Y + 0.34, 0], 0.05, C.roof); rod(c, [A * (i + 0.5) / 8, Y + 0.34, 0], [A * (i + 1) / 8, Y, 0.14], 0.05, C.roof); }
		c.box(Math.abs(B), 0.12, 0.34, { at: [B / 2, Y - 0.03, 0], col: C.roof }).box(0.6, 0.6, 0.54, { at: [B * 0.85, Y - 0.46, 0], col: C.line }); rod(c, [0, Hc + 1.5, 0], [A * 0.72, Y + 0.36, 0], 0.045, C.line); rod(c, [0, Hc + 1.5, 0], [B * 0.95, Y + 0.05, 0], 0.045, C.line);
		rod(c, [A * 0.66, Y, 0], [A * 0.66, Y - 0.7, 0], 0.04, C.line); rod(c, [A * 0.66, Y - 0.7, 0], [A * 0.66 - 0.5, Y - 1.0, 0], 0.035, C.line); rod(c, [A * 0.66, Y - 0.7, 0], [A * 0.66 + 0.5, Y - 1.0, 0], 0.035, C.line); c.box(1.3, 0.16, 0.2, { at: [A * 0.66, Y - 1.16, 0], col: C.lit });
		for (i = 0; i < 5; i++) p.box(0.36, 0.15, 0.22, { at: [(1.4 + (i % 3) * 0.38 + (i > 2 ? 0.18 : 0)) * m, 0.05 + (i > 2 ? 0.15 : 0), 1.5], col: i % 2 ? C.roof : C.brick });
	}
	function at(t) { t = t === undefined ? 1 : Math.max(0, Math.min(1, t)); return 1 - Math.pow(1 - t, 3); }

	/* ---- the lender's key: a post at the gate, a big key that hangs from its arm, and the lender's tag on it, marked with a bank. h is how long the key is ---- */
	function swing(t) { return t === undefined || t >= 1 ? 0 : 0.5 * Math.cos(t * PI * 3.5) * Math.pow(1 - t, 1.5); }
	function key(p, k, h, t) {
		var C = k.C, T = k.T, s = h / 2.4, q, g, ring = shape(T), hole = new T.Path(), gold = C.gold.clone(), dark = C.gold.clone().lerp(C.line, 0.35); if (k.S.night) { gold.r *= 1.6; gold.g *= 1.08; gold.b *= 0.55; } p = p.sub([0, 0, 0], 0, s);
		p.box(0.42, 0.14, 0.42, { at: [-0.62, 0, 0], col: C.wash }).box(0.2, 3.45, 0.2, { at: [-0.62, 0, 0], col: C.line }).box(0.34, 0.12, 0.34, { at: [-0.62, 3.45, 0], col: C.line }).ball(0.13, { at: [-0.62, 3.68, 0], col: C.gold, fine: 1 }); p.box(1.02, 0.14, 0.14, { at: [-0.18, 3.1, 0], col: C.line }); k.rod(p, [-0.62, 2.6, 0], [-0.1, 3.14, 0], 0.1, C.line);
		q = p.sub([0.12, 3.06, 0], [0, 0, swing(t)]); q.add(new T.TorusGeometry(0.13, 0.035, 5, 10), { at: [0, -0.1, 0], col: C.line });
		ring.absarc(0, 0, 0.52, 0, TAU, false); hole.absarc(0, 0, 0.25, 0, TAU, true); ring.holes.push(hole); q.cut(ring, 0.2, { at: [0, -0.68, 0], bevel: 0.035, col: gold });
		q.box(0.2, 1.42, 0.17, { at: [0, -2.52, 0], col: gold }).box(0.36, 0.13, 0.23, { at: [0, -1.34, 0], col: dark }).box(0.4, 0.2, 0.15, { at: [0.28, -2.48, 0], col: gold }).box(0.3, 0.2, 0.15, { at: [0.23, -2.1, 0], col: gold });
		/* the tag */
		g = q.sub([0.3, -0.98, 0.16], [0, 0, 0.3 - swing(t) * 0.6]); k.rod(q, [0.1, -0.84, 0.12], [0.3, -1.0, 0.18], 0.04, C.line); g.cut([[-0.16, 0], [0.16, 0], [0.4, -0.24], [0.4, -1.12], [-0.4, -1.12], [-0.4, -0.24]], 0.07, { col: C.roof }).cut([[-0.13, -0.05], [0.13, -0.05], [0.34, -0.27], [0.34, -1.06], [-0.34, -1.06], [-0.34, -0.27]], 0.08, { col: C.white });
		g.cut([[-0.25, -0.54], [0.25, -0.54], [0, -0.32]], 0.1, { col: C.line }).box(0.5, 0.08, 0.1, { at: [0, -0.96, 0], col: C.line }); [-0.17, 0, 0.17].forEach(function (x) { g.box(0.08, 0.26, 0.1, { at: [x, -0.86, 0], col: C.line }); }); g.disc(0.05, 0.1, { at: [0, -0.15, 0], col: C.line, sides: 8 });
	}

	/* ---- in a crowd: under 120 triangles each, still told apart ---- */
	function tiny(p, k, form, o) {
		var C = k.C, face = k.face, j; if (o.speck) { speck(p, k, form, o); return; }
		if (form === 'house' && o.country !== 'IN') { p.box(3.5, 2.6, 2.4, { at: [0.75, 0, -0.35], col: C.wall }); p.sub([0.75, 2.6, -0.35], PI / 2).cut([[-1.4, -0.15], [1.4, -0.15], [0, 1.6]], 3.8, { col: C.roof }); p.box(2.15, 2.7, 3, { at: [-1.3, 0, 0.08], col: C.wall }); p.sub([-1.3, 2.7, 0.08]).cut([[-1.3, -0.3], [-1.1, 0], [1.1, 0], [1.3, -0.3], [0, 2.1]], 3.3, { col: C.roof }); p.box(0.5, 1.6, 0.5, { at: [2.02, 3.3, -0.62], col: C.brick }); face(p, 1.2, 0.8, { at: [-1.3, 0.4, 1.62], col: C.glass, glow: true }); face(p, 1.05, 0.8, { at: [-1.3, 1.75, 1.62], col: C.glass, glow: true }); face(p, 0.6, 1.3, { at: [0.33, 0, 0.9], col: C.roof }); face(p, 0.95, 0.8, { at: [1.75, 0.55, 0.9], col: C.glass, glow: true }); }
		else if (form === 'house') { p.box(4.7, 1.75, 2.6, { at: [0, 0, -0.3], col: C.wall }).box(4.9, 0.18, 2.9, { at: [0, 1.75, -0.3], col: C.roof }).box(2.5, 1.45, 2.2, { at: [0.98, 1.93, -0.45], col: C.wall }).box(2.86, 0.3, 2.56, { at: [0.98, 3.35, -0.45], col: C.roof }).box(3.7, 0.12, 1.4, { at: [-0.68, 1.35, 1.6], turn: [0.36, 0, 0], col: C.roof }).drum(0.46, 0.4, 0.9, { at: [1.5, 3.6, -0.75], sides: 6, col: C.line }); face(p, 0.8, 1.2, { at: [-0.68, 0.1, 1.02], col: C.roof2 }); face(p, 0.95, 0.7, { at: [1.42, 2.3, 0.67], col: C.glass, glow: true }); face(p, 0.7, 0.66, { at: [1.72, 0.6, 1.02], col: C.glass, glow: true }); face(p, 0.6, 0.6, { at: [-1.8, 0.5, 1.02], col: C.glass, glow: true }); }
		else if (form === 'flat') { var IN = o.country === 'IN', H = IN ? 7 : 5.7, W = IN ? 3.7 : 4, y = IN ? 4 : 3.54; p.box(W, H, 2.6, { col: C.still }).box(W + 0.1, 1.05, 2.72, { at: [0, y, 0], col: C.roof }); if (IN) p.box(W + 0.24, 0.3, 2.8, { at: [0, H, 0], col: C.still2 }).box(1.3, 0.9, 1.2, { at: [0.85, H + 0.3, -0.35], col: C.still }).drum(0.5, 0.4, 0.95, { at: [-0.95, H + 0.3, -0.3], sides: 6, col: C.lit }); else k.hip(p.sub([0, H, 0]), W + 0.3, 1.05, 2.9, 1.9, { col: C.still2, edge: C.lit }); [-1, 1].forEach(function (x) { face(p, 1.1, 0.62, { at: [x * 0.95, y + 0.22, 1.38], col: C.warm, glow: true }); for (j = 0; j < 3; j++) face(p, 1.1, 0.5, { at: [x * 0.95, 0.4 + j * 1.05 + (IN ? 0.7 : 0), 1.32], col: C.pane }); }); }
		else if (form === 'villa') { p.box(5.1, 1.5, 2.1, { at: [0, 0, -0.55], col: C.wall }); k.hip(p.sub([0, 1.5, -0.55]), 5.8, 1.0, 2.9, 3.0); p.box(3.0, 1.5, 1.1, { at: [0, 0, 1.05], col: C.wall }); [-0.94, 0, 0.94].forEach(function (x) { face(p, 0.66, 1.1, { at: [x, 0, 1.62], col: C.glass, glow: true }); }); p.box(3.3, 0.3, 1.4, { at: [0, 1.5, 1.1], col: C.roof }).box(0.16, 3.4, 0.16, { at: [-2.6, 0, -1.55], col: C.line }); [0, 1, 2].forEach(function (j) { p.box(2.2, 0.06, 0.3, { at: [-2.6, 3.4 - j * 0.03, -1.55], turn: [0, j * PI / 3, 0], col: C.roof }); }); }
		else if (form === 'plot' && o.pin) { p.box(5.4, 0.36, 3.5, { col: C.roof2, top: C.pale }).drum(0.02, 1.0, 1.9, { at: [0, 0.36, 0], sides: 6, col: C.roof }).drum(1.0, 0.45, 0.8, { at: [0, 2.26, 0], sides: 6, col: C.roof }); face(p, 0.8, 0.8, { at: [0, 1.9, 0.96], col: C.white }); [[-1, -1], [1, 1]].forEach(function (q) { p.box(0.32, 0.7, 0.32, { at: [q[0] * 2.5, 0.3, q[1] * 1.55], col: C.white }); }); }
		else if (form === 'plot') { p.box(5.4, 0.36, 3.5, { col: C.roof2, top: C.pale }); [-1.54, 0.3].forEach(function (x) { p.box(0.18, 1.2, 0.18, { at: [x, 0.3, -0.8], col: C.line }); }); p.box(2.5, 1.44, 0.14, { at: [-0.62, 1.3, -0.75], col: C.roof }); face(p, 2.24, 1.2, { at: [-0.62, 1.42, -0.67], col: C.white }); face(p, 0.8, 0.56, { at: [-0.62, 1.5, -0.65], col: C.roof }); [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (q) { p.box(0.32, 0.7, 0.32, { at: [q[0] * 2.5, 0.3, q[1] * 1.55], col: C.white }); }); }
		else { for (j = 0; j < 4; j++) p.box(3.2, 0.2, 2.5, { at: [-0.65, 1.2 + j * 1.25, 0], col: C.wall }); p.box(2.9, 2.5, 2.2, { at: [-0.65, 0, 0], col: C.brick }); [-1, 1].forEach(function (x) { p.box(0.22, 5, 0.22, { at: [-0.65 + x * 1.45, 0, 1.2], col: C.line }); }); p.box(0.4, 8.2, 0.4, { at: [2.05, 0, -0.75], col: C.roof }).box(5.3, 0.3, 0.3, { at: [0.75, 7.6, -0.75], col: C.roof }); }
	}

	/* among hundreds: under 50 triangles, its outline and its one light */
	function speck(p, k, form, o) {
		var C = k.C, face = k.face, IN = o.country === 'IN', j;
		if (form === 'house' && !IN) { p.box(3.5, 2.6, 2.4, { at: [0.75, 0, -0.35], col: C.wall }); p.sub([0.75, 2.6, -0.35], PI / 2).cut([[-1.4, -0.15], [1.4, -0.15], [0, 1.6]], 3.8, { col: C.roof }); p.sub([-1.3, 0, 0.08]).cut([[-1.08, 0], [1.08, 0], [1.08, 2.7], [-1.08, 2.7]], 3, { col: C.wall }); p.sub([-1.3, 2.6, 0.08]).cut([[-1.35, -0.1], [1.35, -0.1], [0, 2.2]], 3.3, { col: C.roof }); face(p, 1.2, 1.1, { at: [-1.3, 0.8, 1.6], col: C.glass, glow: true }); face(p, 1.0, 0.9, { at: [1.6, 0.6, 0.88], col: C.glass, glow: true }); }
		else if (form === 'house') { p.box(4.7, 1.75, 2.6, { at: [0, 0, -0.3], col: C.wall }).box(4.9, 0.22, 2.9, { at: [0, 1.75, -0.3], col: C.roof }).box(2.5, 1.6, 2.2, { at: [0.98, 1.9, -0.45], col: C.wall }).box(0.9, 1.1, 0.9, { at: [1.5, 3.5, -0.75], col: C.line }); face(p, 1.1, 0.8, { at: [1.3, 2.25, 0.67], col: C.glass, glow: true }); }
		else if (form === 'flat') { var H = IN ? 7 : 5.9, y = IN ? 4 : 3.54; p.box(3.9, H, 2.6, { col: C.still }).box(4.1, 1.15, 2.8, { at: [0, y, 0], col: C.roof }); if (IN) p.box(1.1, 1.1, 1.1, { at: [-0.95, H, -0.3], col: C.lit }); else p.sub([0, H, 0], PI / 2).cut([[-1.45, 0], [1.45, 0], [0, 1.1]], 4.1, { col: C.slate }); face(p, 2.8, 0.62, { at: [0, y + 0.25, 1.42], col: C.warm, glow: true }); }
		else if (form === 'villa') { p.box(5.1, 1.5, 3.2, { at: [0, 0, 0], col: C.wall }); p.sub([0, 1.5, 0], PI / 2).cut([[-1.95, 0], [1.95, 0], [0, 1.3]], 5.6, { col: C.roof }); for (j = -1; j < 2; j++) face(p, 0.66, 1.1, { at: [j * 0.94, 0, 1.62], col: C.glass, glow: true }); }
		else if (form === 'plot' && o.pin) { p.box(5.4, 0.36, 3.5, { col: C.pale }).drum(0.02, 1.0, 2.6, { at: [0, 0.36, 0], sides: 5, col: C.roof }); face(p, 0.8, 0.8, { at: [0, 1.9, 0.9], col: C.white }); }
		else if (form === 'plot') { p.box(5.4, 0.36, 3.5, { col: C.pale }).box(0.34, 1.2, 0.18, { at: [-0.62, 0.3, -0.8], col: C.line }).box(2.5, 1.44, 0.14, { at: [-0.62, 1.3, -0.75], col: C.roof }); face(p, 2.1, 1.05, { at: [-0.62, 1.5, -0.67], col: C.white }); }
		else { p.box(3.2, 5.2, 2.5, { at: [-0.65, 0, 0], col: C.brick }).box(0.4, 8.2, 0.4, { at: [2.05, 0, -0.75], col: C.roof }).box(5.3, 0.34, 0.34, { at: [0.75, 7.6, -0.75], col: C.roof }); [1.2, 2.9, 4.6].forEach(function (y) { face(p, 3.2, 0.4, { at: [-0.65, y, 1.27], col: C.wall }); }); }
	}

	/* ---- each type: which home, how large, its garden ---- */
	var K = new Map([['houseUK', 0.37], ['houseIN', 0.38], ['flatUK', 0.26], ['flatIN', 0.235], ['villa', 0.345], ['plot', 0.36], ['building', 0.232]]);
	function formOf(type, o) { var f = o.form; if (type === 'house' || type === 'flat' || type === 'villa' || type === 'plot' || type === 'building') return type; if (type === 'home_loan_building') return 'building'; if (f === 'house' || f === 'flat' || f === 'villa' || f === 'plot' || f === 'building') return f; return type === 'home_loan' ? 'flat' : 'house'; }
	function countryOf(type, o) { return o.country || (type === 'home_loan' || type === 'home_loan_building' ? 'IN' : 'UK'); }
	function scale(form, land) { return K.get(form === 'house' || form === 'flat' ? form + land : form); }
	function garden(form, p, k, land) { if (form === 'house') (land === 'IN' ? gardenIN : gardenUK)(p, k); }
	function home(form, land, p, k, o) {
		switch (form) { case 'house': (land === 'IN' ? houseIN : houseUK)(p, k); break; case 'flat': if (land === 'IN') flatIN(p, k, o); else flatUK(p, k); break; case 'villa': villa(p, k, { country: o.country }); break; case 'plot': (o.pin ? pinned : plot)(p, k); break; default: frame(p, k, o); }
		if (!o.bare) garden(form, p, k, land);
	}
	window.Homes = { garden: function (type, p, C, o) { var f = formOf(type, o), l = countryOf(type, o); p = p.sub([0, 0, 0], 0, scale(f, l)); garden(f, p, Kit(p, C, o), l); }, has: function (type, o) { return formOf(type, o) === 'house'; } };

	function own(type, pin) { return function (p, C, o) { var f = formOf(type, o), l = countryOf(type, o); p = p.sub([0, 0, 0], 0, scale(f, l)); home(f, l, p, Kit(p, C, o), Object.assign({}, o, { pin: pin, flip: o.id !== undefined && o.die() > 0.5 })); }; }
	function few(type, pin) { return function (p, C, o) { var f = formOf(type, o), l = countryOf(type, o); p = p.sub([0, 0, 0], 0, scale(f, l)); tiny(p, Kit(p, C, o), f, { country: l, speck: o.speck, pin: pin }); }; }
	/* where the key's post stands beside each home, and how long its key is, in that home's own storeys */
	var GATE = new Map([['houseUK', [3.55, 1.5, 2.5]], ['houseIN', [3.5, 1.9, 2.5]], ['flatUK', [3.15, 1.3, 3.1]], ['flatIN', [3.0, 1.3, 3.3]], ['villa', [3.9, 1.5, 2.5]], ['plot', [3.55, 1.2, 2.4]], ['building', [3.5, 1.4, 3.4]]]);
	function owed(type, low) { return function (p, C, o) {
		var f = formOf(type, o), l = countryOf(type, o), k = Kit(p, C, o), g = GATE.get(f === 'house' || f === 'flat' ? f + l : f), q = p.sub([-g[0] * 0.16 * scale(f, l), 0, 0], 0, scale(f, l) * 0.94);
		if (low) { tiny(q, k, f, { country: l }); q.box(0.3, g[2], 0.2, { at: [g[0], 0.3, g[1]], col: k.C.gold }); return; } home(f, l, q, k, o); key(q.sub([g[0], 0, g[1]]), k, g[2], o.t); }; }

	/* ---- the flat twins: the same homes from the same side, drawn with the kit's pen. See(f, k, x, y) looks as the camera does (a little from the left, a little from above):
	   corners are the home's own [x, y, z] in storeys, k is how many units a storey is, x and y where its middle stands ---- */
	function See(f, k, x0, y0) {
		var v = {}, n = f.night, cs = 0.913, sn = 0.408, up = 0.2; function pt(q) { return (x0 + (q[0] * cs + q[2] * sn) * k).toFixed(1) + ' ' + (y0 - (q[1] * 0.98 - (q[2] * cs - q[0] * sn) * up) * k).toFixed(1); }
		/* moonlight is blue: what is cream or brick by day takes some of it */
		function moon(a, b, t, m) { var c = f.mix(a, b, t); return n ? f.mix(c, 'c2', m === undefined ? 0.34 : m) : c; }
		v.c = { wall: moon('cream', 'tone-pale', 0.06), side: moon('cream', 'tone-lit', 0.3, 0.42), roof: n ? f.mix('tone', 'ink', 0.22) : 'tone', roofS: f.mix('tone', 'tone-dark', n ? 0.55 : 0.34), line: 'tone-dark', brick: n ? f.mix(f.mix('tone-lit', 'tone', 0.25), 'ink', 0.3) : f.mix('tone-lit', 'tone', 0.25), brickS: f.mix(f.mix('tone-lit', 'tone', 0.4), 'ink', n ? 0.5 : 0.18), lit: n ? f.mix('tone-lit', 'ink', 0.25) : 'tone-lit', pale: moon('tone-pale', 'cream', 0.1), wash: moon('tone-wash', 'cream', 0.2), glass: 'glass', dim: n ? f.mix('ink', 'c2', 0.3) : f.mix('tone-pale', 'tone-lit', 0.35), warm: n ? 'glass' : f.mix('gold', 'white', 0.3), slate: n ? f.mix(f.mix('tone-lit', 'ink', 0.34), 'c2', 0.2) : f.mix('tone-pale', 'tone-lit', 0.55), slateS: n ? f.mix(f.mix('tone-lit', 'ink', 0.5), 'c2', 0.15) : f.mix('tone-pale', 'tone', 0.45), turf: n ? f.mix(f.mix('tone-pale', 'ink', 0.3), 'c2', 0.25) : f.mix('tone-pale', 'tone-lit', 0.4), dark: n ? f.mix('ink', 'c2', 0.3) : 'glass' };
		v.d = function (l, open) { return 'M' + l.map(pt).join('L') + (open ? '' : 'Z'); }; v.at = function (q) { return pt(q).split(' ').map(Number); };
		v.poly = function (fill, l, line, w) { f.path(fill, v.d(l), line, w); return v; }; v.many = function (fill, ls) { f.path(fill, ls.map(function (l) { return v.d(l); }).join('')); return v; }; v.rod = function (line, l, w) { f.line(line, v.d(l, true), w); return v; }; v.rods = function (line, ls, w) { f.line(line, ls.map(function (l) { return v.d(l, true); }).join(''), w); return v; };
		/* corners of a face to the front at depth z, to the left at x, and one that looks up */
		v.F = function (x, y, z, w, h) { return [[x - w / 2, y, z], [x + w / 2, y, z], [x + w / 2, y + h, z], [x - w / 2, y + h, z]]; }; v.L = function (x, y, z, d, h) { return [[x, y, z - d / 2], [x, y, z + d / 2], [x, y + h, z + d / 2], [x, y + h, z - d / 2]]; }; v.U = function (x, y, z, w, d) { return [[x - w / 2, y, z + d / 2], [x + w / 2, y, z + d / 2], [x + w / 2, y, z - d / 2], [x - w / 2, y, z - d / 2]]; };
		v.block = function (x, y, z, w, h, d, a, b, c) { if (c) v.poly(c, v.U(x, y + h, z, w, d)); v.poly(b, v.L(x - w / 2, y, z, d, h)); return v.poly(a, v.F(x, y, z + d / 2, w, h)); };
		/* a window on a front, with its frame, bars and sill; and one on the left side */
		v.pane = function (x, y, z, w, h, o) { o = o || {}; var C = v.c; if (o.frame !== 0) v.poly(o.frame || C.line, v.F(x, y - 0.06, z, w + 0.13, h + 0.12)); v.poly(o.glass || C.glass, v.F(x, y, z, w, h)); var l = [], i; for (i = 1; i < (o.cols || 1); i++) l.push([[x - w / 2 + w * i / o.cols, y, z], [x - w / 2 + w * i / o.cols, y + h, z]]); if (o.bar) l.push([[x - w / 2, y + h * o.bar, z], [x + w / 2, y + h * o.bar, z]]); if (l.length) v.rods(o.bars || C.wall, l, 0.7); if (o.sill !== 0) v.poly(o.sill || C.wash, v.F(x, y - 0.14, z, w + 0.26, 0.09)); return v; };
		v.paneL = function (x, y, z, d, h, o) { o = o || {}; v.poly(o.frame || v.c.line, v.L(x, y - 0.06, z, d + 0.13, h + 0.12)).poly(o.glass || v.c.glass, v.L(x, y, z, d, h)); return v.rods(o.bars || v.c.side, [[[x, y, z], [x, y + h, z]]], 0.6); };
		v.blob = function (fill, x, y, z, r, top) { var q = v.at([x, y, z]); r *= k; f.path(fill, 'M' + [[-1, 0.1], [-0.72, -0.62], [0, -0.92], [0.7, -0.66], [1, 0.05], [0.62, 0.72], [-0.6, 0.74]].map(function (c) { return (q[0] + c[0] * r * 1.1).toFixed(1) + ' ' + (q[1] + c[1] * r * 0.86).toFixed(1); }).join('L') + 'Z'); if (top) f.path(top, 'M' + [[-0.72, -0.62], [0, -0.92], [0.7, -0.66], [0.2, -0.2]].map(function (c) { return (q[0] + c[0] * r * 1.1).toFixed(1) + ' ' + (q[1] + c[1] * r * 0.86).toFixed(1); }).join('L') + 'Z'); return v; };
		return v;
	}

	var FLAT = {};
	FLAT.houseUK = function (f, k, x, y) {
		var v = See(f, k, x, y), C = v.c, i, l = [], H = 2.6;
		/* the chimney, then the wing with its roof over it, then the gable that stands forward */
		v.block(2.02, 3.2, -0.62, 0.5, 1.6, 0.54, C.brick, C.brickS).block(2.02, 4.75, -0.62, 0.64, 0.13, 0.68, C.roofS, C.line, C.roof).many(C.line, [v.F(1.88, 4.88, -0.62, 0.15, 0.24), v.F(2.16, 4.88, -0.62, 0.15, 0.24)]);
		v.poly(C.wall, v.F(0.75, 1.3, 0.85, 3.5, 1.5)).poly(C.brick, v.F(0.75, 0, 0.88, 3.56, 1.3)).poly(C.wash, v.F(0.75, 1.3, 0.9, 3.6, 0.09));
		v.poly(C.roof, [[-1.1, 2.3, 1.05], [2.72, 2.3, 1.05], [2.72, 4.25, -0.35], [-1.1, 4.25, -0.35]]); for (i = 1; i < 5; i++) l.push([[-0.4, 2.3 + i * 0.39, 1.05 - i * 0.28], [2.72, 2.3 + i * 0.39, 1.05 - i * 0.28]]); v.rods(C.roofS, l, 0.5).rod(C.line, [[-1.1, 4.27, -0.35], [2.74, 4.27, -0.35], [2.74, 2.26, 1.07]], 1.3);
		v.poly(C.side, v.L(1.16, 3.02, 0.35, 0.8, 0.6)).poly(C.wall, [[1.16, 3.0, 0.74], [1.94, 3.0, 0.74], [1.94, 3.6, 0.74], [1.55, 4.04, 0.74], [1.16, 3.6, 0.74]]).poly(C.roofS, [[1.0, 3.5, 0.82], [1.55, 4.13, 0.82], [1.55, 4.13, -0.2], [1.0, 3.5, 0.1]]).rod(C.line, [[1.02, 3.48, 0.82], [1.55, 4.1, 0.82], [2.08, 3.48, 0.82]], 1.3).pane(1.55, 3.12, 0.76, 0.42, 0.42, { cols: 2, sill: 0 });
		v.pane(1.8, 0.5, 0.92, 0.95, 0.72, { cols: 2, bar: 0.62 }).pane(1.8, 1.68, 0.88, 0.72, 0.56, { cols: 2 });
		v.poly(C.side, v.L(-2.375, 1.3, 0.08, 3.0, 1.4)).poly(C.brickS, v.L(-2.41, 0, 0.08, 3.06, 1.3)).paneL(-2.42, 0.5, -0.72, 0.6, 0.7).paneL(-2.42, 0.5, 0.78, 0.6, 0.7).paneL(-2.38, 1.62, 0.03, 0.6, 0.6);
		v.poly(C.wall, [[-2.375, 1.3, 1.58], [-0.225, 1.3, 1.58], [-0.225, 2.7, 1.58], [-1.3, 4.65, 1.58], [-2.375, 2.7, 1.58]]).poly(C.brick, v.F(-1.3, 0, 1.61, 2.22, 1.3)).poly(C.wash, v.F(-1.3, 1.3, 1.62, 2.28, 0.09));
		v.poly(C.roofS, [[-2.58, 2.34, 1.82], [-1.3, 4.72, 1.82], [-1.3, 4.72, -1.66], [-2.58, 2.34, -1.66]]); l = []; for (i = 1; i < 6; i++) l.push([[-2.58 + i * 0.213, 2.34 + i * 0.397, 1.82], [-2.58 + i * 0.213, 2.34 + i * 0.397, -1.66]]); v.rods(C.line, l, 0.35).rod(C.roof, [[-2.56, 2.36, 1.84], [-1.3, 4.72, 1.84], [-0.03, 2.36, 1.84]], 0.24 * k);
		var q = v.at([-1.3, 3.42, 1.6]); f.oval(C.line, q[0], q[1], 0.27 * k); f.oval(C.glass, q[0], q[1], 0.2 * k); v.rods(C.wall, [[[-1.5, 3.42, 1.6], [-1.1, 3.42, 1.6]], [[-1.3, 3.22, 1.6], [-1.3, 3.62, 1.6]]], 0.6).pane(-1.3, 1.78, 1.6, 1.05, 0.78, { cols: 3, bar: 0.62 });
		/* the bay */
		v.poly(C.brickS, [[-2.12, 0, 1.62], [-1.8, 0, 2.04], [-1.8, 0.42, 2.04], [-2.12, 0.42, 1.62]]).poly(C.brick, v.F(-1.3, 0, 2.04, 1.0, 0.42)).poly(C.glass, [[-2.1, 0.46, 1.62], [-1.8, 0.46, 2.04], [-0.8, 0.46, 2.04], [-0.5, 0.46, 1.62], [-0.5, 1.15, 1.62], [-0.8, 1.15, 2.04], [-1.8, 1.15, 2.04], [-2.1, 1.15, 1.62]]).rods(C.wall, [[-2.1, 1.62], [-1.8, 2.04], [-1.3, 2.04], [-0.8, 2.04], [-0.5, 1.62]].map(function (c) { return [[c[0], 0.44, c[1]], [c[0], 1.15, c[1]]]; }), 0.9).poly(C.roof, [[-2.28, 1.15, 1.58], [-1.88, 1.15, 2.22], [-0.72, 1.15, 2.22], [-0.3, 1.15, 1.58], [-0.72, 1.6, 1.6], [-1.88, 1.6, 1.6]]).rod(C.line, [[-2.26, 1.15, 1.6], [-1.88, 1.15, 2.22], [-0.72, 1.15, 2.22], [-0.32, 1.15, 1.6]], 0.8);
		/* the porch and its door, the path, the garden */
		v.poly(C.wash, v.U(0.33, 0.06, 1.75, 1.2, 1.7)).poly(C.roof, v.F(0.33, 0.2, 0.9, 0.54, 1.12)).poly(C.glass, v.F(0.33, 0.86, 0.91, 0.38, 0.34)).block(0.33, 0, 1.3, 1.1, 0.14, 0.8, C.wash, C.side, C.wall).rods(C.wall, [[[-0.17, 0.1, 1.53], [-0.17, 1.6, 1.53]], [[0.83, 0.1, 1.53], [0.83, 1.6, 1.53]]], 1.3).poly(C.wall, [[-0.23, 1.6, 1.6], [0.89, 1.6, 1.6], [0.33, 2.1, 1.6]]).poly(C.roofS, [[-0.36, 1.52, 1.66], [0.33, 2.18, 1.66], [0.33, 2.18, 0.86], [-0.36, 1.52, 0.86]]).rod(C.roof, [[-0.34, 1.52, 1.66], [0.33, 2.16, 1.66], [1.0, 1.52, 1.66]], 1.7);
		[[1.3, 1.15, 0.24], [1.85, 1.18, 0.28], [2.35, 1.1, 0.2], [-2.05, 2.2, 0.21], [-1.25, 2.36, 0.25]].forEach(function (b) { v.blob(C.roofS, b[0], b[2] * 0.6, b[1], b[2], C.lit); });
		for (l = [], i = 0; i < 6; i++) l.push([[1.3 + i * 0.28, 0, 2.1], [1.42 + i * 0.28, 0, 2.1], [1.42 + i * 0.28, 0.46, 2.1], [1.36 + i * 0.28, 0.58, 2.1], [1.3 + i * 0.28, 0.46, 2.1]]); v.poly(C.side, v.F(2.07, 0.2, 2.08, 1.6, 0.08)).many(C.wall, l).rod(C.line, [[0.02, 0, 2.2], [0.02, 0.66, 2.2]], 1.1).poly(C.roof, v.F(0.02, 0.62, 2.3, 0.26, 0.28));
	};
	FLAT.houseIN = function (f, k, x, y) {
		var v = See(f, k, x, y), C = v.c, i, l = [], q;
		function rail(a, c, n, yy) { var g = []; for (i = 0; i <= n; i++) g.push([[a[0] + (c[0] - a[0]) * i / n, yy, a[1] + (c[1] - a[1]) * i / n], [a[0] + (c[0] - a[0]) * i / n, yy + 0.4, a[1] + (c[1] - a[1]) * i / n]]); v.rods(C.wall, g, 1).rod(C.roof, [[a[0], yy + 0.44, a[1]], [c[0], yy + 0.44, c[1]]], 1.3); }
		v.block(0, 0, -0.3, 5.0, 0.2, 2.95, C.wash, C.side).block(0, 0.2, -0.3, 4.6, 1.55, 2.6, C.wall, C.side).paneL(-2.31, 0.66, -0.3, 0.8, 0.66).block(0, 1.75, -0.3, 4.9, 0.15, 2.9, C.roof, C.roofS, C.roof);
		rail([-2.28, -1.6], [0, -1.6], 7, 1.9); v.poly(C.roofS, v.U(-1.1, 1.91, -0.3, 2.3, 2.5));
		v.block(0.98, 1.9, -0.45, 2.5, 1.45, 2.2, C.wall, C.side).poly(C.line, v.L(-0.28, 1.92, -0.1, 0.66, 1.1)).poly(C.roof, v.L(-0.28, 1.92, -0.1, 0.5, 1.0)).paneL(-0.28, 2.4, -0.95, 0.5, 0.5).block(0.98, 3.35, -0.45, 2.86, 0.15, 2.56, C.roof, C.roofS, C.roof).block(0.98, 3.5, -0.45, 2.6, 0.26, 2.3, C.wall, C.side, C.roofS);
		q = v.at([1.5, 3.6, -0.75]); f.path(C.line, 'M' + (q[0] - 0.46 * k) + ' ' + q[1] + 'v' + (-0.8 * k) + 'l' + 0.28 * k + ' ' + (-0.22 * k) + 'h' + 0.36 * k + 'l' + 0.28 * k + ' ' + 0.22 * k + 'v' + 0.8 * k + 'Z'); f.line(C.side, 'M' + (q[0] - 0.47 * k) + ' ' + (q[1] - 0.3 * k) + 'h' + 0.94 * k + 'M' + (q[0] - 0.47 * k) + ' ' + (q[1] - 0.6 * k) + 'h' + 0.94 * k, 0.9); v.poly(C.wall, v.F(0.98, 3.5, 0.7, 2.6, 0.26));
		v.pane(1.42, 2.36, 0.67, 0.95, 0.68, { cols: 3 }).poly(C.roof, [[0.76, 3.12, 0.66], [2.08, 3.12, 0.66], [2.08, 3.06, 1.0], [0.76, 3.06, 1.0]]).rod(C.roof, [[0.78, 3.06, 1.0], [2.08, 3.06, 1.0]], 1); rail([-2.28, -1.55], [-2.28, 1.02], 8, 1.9); rail([-2.28, 1.02], [2.28, 1.02], 15, 1.9);
		/* behind the veranda, then its floor, posts and roof */
		v.pane(1.74, 0.66, 1.02, 0.72, 0.66, { cols: 3 }).rod(C.roof, [[1.24, 1.42, 1.3], [2.26, 1.42, 1.3]], 1.6).block(-0.68, 0, 1.55, 3.62, 0.2, 1.15, C.wash, C.side, C.pale).pane(-1.82, 0.54, 1.02, 0.62, 0.62, { cols: 3 }).pane(0.46, 0.54, 1.02, 0.62, 0.62, { cols: 3 }).poly(C.line, v.F(-0.68, 0.2, 1.02, 0.9, 1.22)).many(C.roof, [v.F(-0.88, 0.2, 1.03, 0.35, 1.1), v.F(-0.48, 0.2, 1.03, 0.35, 1.1)]);
		v.rods(C.wall, [-2.34, -1.3, -0.06, 0.98].map(function (c) { return [[c, 0.2, 1.98], [c, 1.4, 1.98]]; }), 1.7).poly(C.roof, [[-2.6, 1.3, 2.36], [1.24, 1.3, 2.36], [1.24, 1.78, 1.0], [-2.6, 1.78, 1.0]]); for (i = 1; i < 12; i++) l.push([[-2.6 + i * 0.32, 1.78, 1.0], [-2.6 + i * 0.32, 1.3, 2.36]]); v.rods(C.roofS, l, 0.8).rod(C.line, [[-2.6, 1.28, 2.36], [1.24, 1.28, 2.36]], 1.3); for (i = 0; i < 6; i++) { q = v.at([-1.06 + i * 0.152, 1.1 - 0.08 * Math.sin(i / 5 * PI), 1.99]); f.oval('gold', q[0], q[1], 0.75); }
		/* the gate pillar, the wall, the tulsi */
		v.block(-0.68, 0, 2.3, 1.1, 0.1, 0.4, C.wall, C.side, C.wash).blob(C.roofS, 1.5, 0.15, 1.4, 0.24, C.lit).blob(C.roofS, 2.1, 0.15, 1.4, 0.26, C.lit).poly(C.wall, v.F(1.85, 0, 2.62, 1.5, 0.4)).rod(C.roof, [[1.1, 0.43, 2.64], [2.6, 0.43, 2.64]], 1.1); [1.0, 2.65].forEach(function (c) { v.block(c, 0, 2.62, 0.26, 0.72, 0.26, C.wall, C.side).rod(C.roof, [[c - 0.19, 0.75, 2.74], [c + 0.19, 0.75, 2.74]], 1.2); q = v.at([c, 0.92, 2.7]); f.oval('gold', q[0], q[1], 1.3); });
		v.blob(C.roofS, -2.15, 0.72, 2.55, 0.22, C.lit).block(-2.15, 0, 2.55, 0.36, 0.46, 0.36, C.wall, C.side).rods(C.roof, [[[-2.38, 0.5, 2.75], [-1.92, 0.5, 2.75]], [[-2.4, 0.04, 2.75], [-1.9, 0.04, 2.75]]], 1.2);
	};
	/* a floor of somebody else's is drawn with all the others like it, in one stroke; the family's own floor stands proud and lit */
	FLAT.flatUK = function (f, k, x, y) {
		var v = See(f, k, x, y), C = v.c, F = 1.08, n = 5, own = 3, y0 = 0.3, H = y0 + n * F, W = 4, D = 2.6, i, P = [], R = [], T = [], S = [], B = [];
		v.block(0, 0, 0, W + 0.16, 0.34, D + 0.16, C.slate, C.slateS).block(0, 0.3, 0, W, H - 0.3, D, C.wall, C.side);
		for (i = 0; i < n; i++) { var b = y0 + i * F; if (i === own) continue; S.push(v.F(0, b - 0.05, D / 2 + 0.05, W + 0.1, 0.1)); [-0.6, 0.6].forEach(function (z) { R.push(v.L(-W / 2, b + 0.3, z, 0.5, 0.52)); }); if (i) P.push(v.F(0, b + 0.3, D / 2, 0.52, 0.56)); [-1.12, 1.12].forEach(function (c) { var z = D / 2; B.push([[c - 0.66, b, z], [c - 0.4, b, z + 0.42], [c - 0.4, b + F, z + 0.42], [c - 0.66, b + F, z]]); T.push(v.F(c, b, z + 0.42, 0.8, F)); P.push(v.F(c - 0.2, b + 0.34, z + 0.43, 0.34, 0.54), v.F(c + 0.2, b + 0.34, z + 0.43, 0.34, 0.54)); R.push([[c - 0.62, b + 0.34, z + 0.06], [c - 0.43, b + 0.34, z + 0.37], [c - 0.43, b + 0.88, z + 0.37], [c - 0.62, b + 0.88, z + 0.06]]); }); }
		v.many(C.wash, S).many(C.side, B).many(C.wall, T).many(C.dim, P.concat(R));
		v.block(0, 0, D / 2 + 0.3, 1.0, 0.2, 0.6, C.wash, C.side, C.wall).poly(C.slate, v.F(0, 0.2, D / 2 + 0.03, 0.62, 1.0)).poly(C.dim, v.F(0, 0.2, D / 2 + 0.04, 0.42, 0.84));
		mineUK(v, k, y0 + own * F, F, W, D);
		/* the roof */
		v.block(-1.5, H + 0.2, -0.5, 0.62, 1.3, 0.42, C.wall, C.side).block(1.5, H + 0.2, -0.5, 0.62, 1.3, 0.42, C.wall, C.side); [-1.5, 1.5].forEach(function (c) { v.poly(C.brick, v.F(c, H + 1.48, -0.24, 0.74, 0.12)).many(C.brick, [v.F(c - 0.17, H + 1.6, -0.3, 0.15, 0.22), v.F(c + 0.17, H + 1.6, -0.3, 0.15, 0.22)]); });
		v.poly(C.slateS, [[-2.15, H, 1.45], [-2.15, H, -1.45], [-0.95, H + 1.05, 0]]).poly(C.slate, [[-2.15, H, 1.45], [2.15, H, 1.45], [0.95, H + 1.05, 0], [-0.95, H + 1.05, 0]]).rods(C.lit, [[[-1.85, H + 0.26, 1.09], [1.85, H + 0.26, 1.09]], [[-1.55, H + 0.53, 0.72], [1.55, H + 0.53, 0.72]]], 0.5).rod(C.brick, [[-2.15, H, -1.45], [-2.15, H, 1.45], [2.15, H, 1.45]], 1.1).rod(C.brick, [[-0.95, H + 1.07, 0], [0.95, H + 1.07, 0]], 1);
		[-1.12, 1.12].forEach(function (c) { v.poly(C.wall, [[c - 0.28, H + 0.12, 1.3], [c + 0.28, H + 0.12, 1.3], [c + 0.28, H + 0.6, 1.3], [c, H + 0.9, 1.3], [c - 0.28, H + 0.6, 1.3]]).poly(C.slateS, [[c - 0.36, H + 0.54, 1.34], [c, H + 0.95, 1.34], [c, H + 0.95, 0.4], [c - 0.36, H + 0.54, 0.9]]).rod(C.brick, [[c - 0.36, H + 0.54, 1.34], [c, H + 0.94, 1.34], [c + 0.36, H + 0.54, 1.34]], 0.9).poly(C.dim, v.F(c, H + 0.22, 1.32, 0.32, 0.32)); });
	};
	function mineUK(v, k, b, F, W, D) {
		var C = v.c, z = D / 2 + 0.08, e = 0.08; v.poly(C.roofS, v.L(-W / 2 - e, b, 0, D + 0.16, F)).poly(C.roof, v.F(0, b, z, W + 0.16, F)); [-0.6, 0.6].forEach(function (q) { v.paneL(-W / 2 - e, b + 0.3, q, 0.5, 0.52, { frame: C.wall, glass: C.warm, bars: C.line }); });
		[-1.12, 1.12].forEach(function (c) { v.poly(C.roofS, [[c - 0.66, b, z], [c - 0.4, b, z + 0.42], [c - 0.4, b + F, z + 0.42], [c - 0.66, b + F, z]]).poly(C.roof, v.F(c, b, z + 0.42, 0.8, F)).poly(C.warm, [[c - 0.64, b + 0.34, z + 0.03], [c - 0.4, b + 0.34, z + 0.42], [c + 0.4, b + 0.34, z + 0.42], [c + 0.4, b + 0.9, z + 0.42], [c - 0.4, b + 0.9, z + 0.42], [c - 0.64, b + 0.9, z + 0.03]]).rods(C.wall, [-0.4, 0, 0.4].map(function (q) { return [[c + q, b + 0.32, z + 0.43], [c + q, b + 0.92, z + 0.43]]; }).concat([[[c - 0.66, b + 0.31, z], [c - 0.42, b + 0.31, z + 0.44], [c + 0.42, b + 0.31, z + 0.44]]]), 0.9); });
		v.pane(0, b + 0.26, z + 0.01, 0.52, 0.64, { frame: C.wall, glass: C.warm, cols: 2, bars: C.line, sill: 0 }); rails(v, 0, b, z, 0.92, 0.62); v.rods(C.wall, [[[-W / 2 - 0.14, b, -D / 2], [-W / 2 - 0.14, b, z + 0.06], [W / 2 + 0.14, b, z + 0.06]], [[-W / 2 - 0.14, b + F, -D / 2], [-W / 2 - 0.14, b + F, z + 0.06], [W / 2 + 0.14, b + F, z + 0.06]]], 1.1);
	}
	function rails(v, x, b, z, w, deep) {
		var C = v.c, i, l = [], n = Math.round(w * 6), a = z + deep; v.block(x, b - 0.03, z + deep / 2, w + 0.1, 0.1, deep, C.wash, C.side, C.wall); [-0.3, 0.32].forEach(function (q) { v.blob(C.roofS, x + q * w, b + 0.38, a - 0.2, 0.16, C.lit).poly('gold', v.F(x + q * w, b + 0.07, a - 0.12, 0.18, 0.18)); });
		for (i = 0; i <= n; i++) l.push([[x - w / 2 + w * i / n, b + 0.05, a], [x - w / 2 + w * i / n, b + 0.46, a]]); l.push([[x - w / 2, b + 0.48, z], [x - w / 2, b + 0.48, a], [x + w / 2, b + 0.48, a]], [[x - w / 2, b + 0.06, z + deep / 2], [x - w / 2, b + 0.46, z + deep / 2]]); v.rods(C.line, l, 0.8);
	}
	FLAT.flatIN = function (f, k, x, y) {
		var v = See(f, k, x, y), C = v.c, n = 6, own = 3, y0 = 1, H = 7, W = 3.7, D = 2.5, X = -0.86, i, P = [], S = [], B = [], BS = [], G = [], z = D / 2, q;
		v.block(0, 0, 0.15, W + 0.5, 0.1, D + 0.9, C.wash, C.side, C.pale); v.poly(C.slateS, v.F(0, 0.1, 0.2, W - 0.1, 0.95)).poly(C.wall, v.F(0.7, 0.1, 0.7, 1.5, 0.95)).poly(C.dim, v.F(0.7, 0.1, 0.72, 0.56, 0.74)); [-1, -0.36, 0.36, 1].forEach(function (c) { v.block(c * (W / 2 - 0.16), 0.1, z - 0.16, 0.26, 0.9, 0.26, C.slate, C.slateS); }); v.block(-W / 2 + 0.16, 0.1, -z + 0.16, 0.26, 0.9, 0.26, C.slate, C.slateS);
		v.block(0, y0, 0, W, n, D, C.wall, C.side);
		for (i = 0; i < n; i++) { var b = y0 + i; S.push(v.F(0, b - 0.05, z + 0.05, W + 0.1, 0.1)); if (i === own) continue; [0.5, 1.3].forEach(function (c) { P.push(v.F(c, b + 0.26, z, 0.46, 0.46)); G.push(v.F(c, b + 0.78, z + 0.2, 0.74, 0.08)); }); [-0.6, 0.6].forEach(function (c) { P.push(v.L(-W / 2, b + 0.26, c, 0.5, 0.46)); G.push(v.L(-W / 2 - 0.2, b + 0.78, c, 0.74, 0.08)); }); P.push(v.F(X, b + 0.06, z, 0.94, 0.78)); B.push(v.F(X, b - 0.03, z + 0.66, 1.6, 0.46)); BS.push(v.L(X - 0.8, b - 0.03, z + 0.33, 0.66, 0.46)); }
		v.many(C.wash, S).many(C.dim, P).many(C.slate, G).many(C.slateS, BS).many(C.slate, B);
		/* the family's own */
		b = y0 + own; z += 0.08; v.poly(C.roofS, v.L(-W / 2 - 0.08, b, 0, D + 0.16, 1)).poly(C.roof, v.F(0, b, z, W + 0.16, 1)); [-0.6, 0.6].forEach(function (c) { v.paneL(-W / 2 - 0.08, b + 0.26, c, 0.5, 0.46, { frame: C.wall, glass: C.warm, bars: C.line }); }); [0.5, 1.3].forEach(function (c) { v.pane(c, b + 0.26, z, 0.46, 0.46, { frame: C.wall, glass: C.warm, cols: 2, bars: C.line, sill: 0 }).poly(C.line, v.F(c, b + 0.8, z + 0.2, 0.8, 0.09)); });
		v.pane(X, b + 0.06, z, 0.94, 0.76, { frame: C.wall, glass: C.warm, cols: 2, bars: C.line, sill: 0 }); v.rods(C.wall, [[[-W / 2 - 0.14, b, -D / 2], [-W / 2 - 0.14, b, z + 0.06], [W / 2 + 0.14, b, z + 0.06]], [[-W / 2 - 0.14, b + 1, -D / 2], [-W / 2 - 0.14, b + 1, z + 0.06], [W / 2 + 0.14, b + 1, z + 0.06]]], 1.1); rails(v, X, b, z, 1.6, 0.78);
		/* the roof */
		v.block(0, H, 0, W + 0.24, 0.14, D + 0.24, C.slate, C.slateS, C.slate).block(0, H + 0.14, 0, W + 0.1, 0.3, D + 0.1, C.wall, C.side, C.slateS); v.block(0.85, H + 0.2, -0.35, 1.3, 0.86, 1.2, C.wall, C.side).block(0.85, H + 1.04, -0.35, 1.5, 0.12, 1.4, C.slate, C.slateS, C.slate);
		q = v.at([-0.95, H + 0.3, -0.3]); f.path(C.brick, 'M' + (q[0] - 0.5 * k) + ' ' + q[1] + 'v' + (-0.75 * k) + 'l' + 0.32 * k + ' ' + (-0.24 * k) + 'h' + 0.36 * k + 'l' + 0.32 * k + ' ' + 0.24 * k + 'v' + 0.75 * k + 'Z'); f.line(C.wall, 'M' + (q[0] - 0.5 * k) + ' ' + (q[1] - 0.26 * k) + 'h' + k + 'M' + (q[0] - 0.5 * k) + ' ' + (q[1] - 0.54 * k) + 'h' + k, 0.8); v.poly(C.wall, v.F(0, H + 0.14, D / 2 + 0.05, W + 0.1, 0.3)).rod(C.slate, [[-W / 2 - 0.05, H + 0.46, -D / 2], [-W / 2 - 0.05, H + 0.46, D / 2 + 0.05], [W / 2 + 0.05, H + 0.46, D / 2 + 0.05]], 1);
	};
	function palm(f, v, k, x, z, h, lean) {
		var C = v.c, a = v.at([x, 0.12, z]), b = v.at([x + lean, h, z]), i; f.line(C.roofS, 'M' + a[0] + ' ' + a[1] + 'Q' + (a[0] + (b[0] - a[0]) * 0.2) + ' ' + (a[1] + (b[1] - a[1]) * 0.6) + ' ' + b[0] + ' ' + b[1], 0.15 * k);
		[[-1.15, 0.3], [1.2, 0.34], [-0.95, -0.12], [1.0, -0.16], [-0.5, 0.62], [0.55, 0.66], [0.1, -0.3]].forEach(function (q, j) { f.path(j % 2 ? C.roof : C.lit, 'M' + b[0] + ' ' + b[1] + 'q' + q[0] * 0.45 * k + ' ' + (-0.5 * k) + ' ' + q[0] * k + ' ' + q[1] * k + 'q' + (-q[0] * 0.5 * k) + ' ' + (-q[1] - 0.16) * k + ' ' + (-q[0] * k) + ' ' + (-q[1] * k) + 'Z'); }); for (i = -1; i < 2; i += 2) f.oval(C.line, b[0] + i * 0.1 * k, b[1] + 0.1 * k, 0.1 * k);
	}
	FLAT.villa = function (f, k, x, y, o) {
		var v = See(f, k, x, y), C = v.c, l = [], h = 1.52, i, UK = o.country === 'UK'; if (UK) v.block(1.9, 2.0, -0.75, 0.44, 1.2, 0.44, C.brick, C.brickS).poly(C.roofS, v.F(1.9, 3.2, -0.5, 0.56, 0.12)).poly(C.line, v.F(1.9, 3.32, -0.5, 0.16, 0.22)); else { palm(f, v, k, -2.3, -1.55, 3.7, 0.24); palm(f, v, k, 2.5, -1.6, 4.2, -0.34); }
		v.block(0, 0, 0.15, 5.9, 0.12, 4.0, C.wash, C.side, C.pale).block(0, 0.12, -0.55, 5.1, 1.4, 2.1, C.wall, C.side).poly(C.brickS, v.L(-2.56, 0.12, -0.55, 2.1, 0.2)).poly(C.brick, v.F(0, 0.12, 0.51, 5.1, 0.2)).paneL(-2.56, 0.54, -1.05, 0.56, 0.6).paneL(-2.56, 0.54, -0.05, 0.56, 0.6);
		[-2.05, 2.05].forEach(function (c) { v.pane(c, 0.54, 0.52, 0.56, 0.62, { cols: 2, bar: 0.6 }).many(C.roof, [v.F(c - 0.43, 0.5, 0.53, 0.2, 0.7), v.F(c + 0.43, 0.5, 0.53, 0.2, 0.7)]); });
		function hip(cx, cz, yy, w, hh, d, r, n) { v.poly(C.roofS, [[cx - w / 2, yy, cz + d / 2], [cx - w / 2, yy, cz - d / 2], [cx - r / 2, yy + hh, cz]]).poly(C.roof, [[cx - w / 2, yy, cz + d / 2], [cx + w / 2, yy, cz + d / 2], [cx + r / 2, yy + hh, cz], [cx - r / 2, yy + hh, cz]]); for (l = [], i = 1; i < n; i++) { var t = i / n, X = w / 2 + (r - w) / 2 * t; l.push([[cx - X, yy + hh * t, cz + d / 2 * (1 - t)], [cx + X, yy + hh * t, cz + d / 2 * (1 - t)]]); } v.rods(C.roofS, l, 0.5).rod(C.line, [[cx - w / 2, yy, cz - d / 2], [cx - w / 2, yy, cz + d / 2], [cx + w / 2, yy, cz + d / 2]], 1.1).rods(C.line, [[[cx - w / 2, yy, cz + d / 2], [cx - r / 2, yy + hh, cz]], [[cx + w / 2, yy, cz + d / 2], [cx + r / 2, yy + hh, cz]]], 0.6).rod(C.line, [[cx - r / 2, yy + hh, cz], [cx + r / 2, yy + hh, cz]], 1.1); }
		hip(0, -0.55, h, 5.8, 1.05, 2.9, 3.0, 5);
		/* the porch: what is behind it first, then its arches cut out of one front */
		v.block(0, 0.12, 1.1, 3.0, 1.5, 1.2, C.wall, C.side).poly(C.dark, v.L(-1.51, 0.22, 1.05, 0.62, 0.95)); [-0.94, 0, 0.94].forEach(function (c) { var a = [[c - 0.36, 0.2, 1.71], [c + 0.36, 0.2, 1.71]], j; for (j = 0; j <= 8; j++) a.push([c + 0.36 * Math.cos(j / 8 * PI), 0.92 + 0.36 * Math.sin(j / 8 * PI), 1.71]); v.poly(c ? C.glass : C.roof, a).rod(C.side, a.slice(6).concat([a[0]]), 1.1); });
		hip(0, 0.85, 1.62, 3.4, 0.85, 1.9, 1.5, 4); v.block(0, 0.06, 1.86, 1.0, 0.1, 0.34, C.wall, C.side, C.wash).block(2.2, 0.12, 1.45, 1.35, 0.1, 1.15, C.wall, C.side, C.wall).poly(f.night ? 'water' : 'water-pale', v.U(2.2, 0.23, 1.45, 1.1, 0.9)); [[-2.0, 0.95, 0.24], [-1.7, 1.75, 0.2]].forEach(function (b) { v.blob(C.roofS, b[0], 0.28, b[1], b[2], C.lit); });
		if (UK) [[0.3, 0.62, 1.0], [0.85, 0.5, 0.95], [1.35, 0.38, 0.9]].forEach(function (c) { v.poly(C.roofS, [[-2.4 - c[1], c[0], 1.4], [-2.4 + c[1], c[0], 1.4], [-2.4, c[0] + c[2], 1.4]]).poly(C.lit, [[-2.4 - c[1] * 0.1, c[0], 1.4], [-2.4 + c[1], c[0], 1.4], [-2.4, c[0] + c[2], 1.4]]); });
	};
	function groundF(f, v, pins) {
		var C = v.c, X = 2.7, Z = 1.75, l = []; v.block(0, 0, 0, X * 2, 0.36, Z * 2, C.brick, C.brickS, C.turf).rod(C.pale, [[-X, 0.36, -Z], [-X, 0.36, Z], [X, 0.36, Z]], 1);
		[[-1.9, 1.0], [1.75, 0.35], [1.3, 1.15], [-1.7, -0.75], [0.25, 1.25], [2.15, -0.85], [-2.15, 0.15], [0.9, -1.2]].forEach(function (q) { l.push([[q[0] - 0.14, 0.62, q[1]], [q[0], 0.36, q[1]], [q[0], 0.74, q[1]]], [[q[0], 0.36, q[1]], [q[0] + 0.14, 0.62, q[1]]]); }); v.rods(C.roof, l, 0.8);
		return function (list) { list.forEach(function (q) { var x = q[0] * 2.54, z = q[1] * 1.59; v.block(x, 0.3, z, 0.34, 0.62, 0.34, C.wall, C.side).block(x, 0.62, z, 0.36, 0.13, 0.36, C.roof, C.roofS).poly(C.roof, [[x - 0.17, 0.92, z + 0.17], [x + 0.17, 0.92, z + 0.17], [x, 1.1, z]]); }); };
	}
	FLAT.plot = function (f, k, x, y) {
		var v = See(f, k, x, y), C = v.c, X = 2.54, Z = 1.59, stones = groundF(f, v); function posts(a, c, n) { var l = [], i; for (i = 1; i < n; i++) l.push([[a[0] + (c[0] - a[0]) * i / n, 0.34, a[1] + (c[1] - a[1]) * i / n], [a[0] + (c[0] - a[0]) * i / n, 0.9, a[1] + (c[1] - a[1]) * i / n]]); v.rods(C.line, l, 1.2).rods(C.line, [0.52, 0.76].map(function (h) { return [[a[0], h, a[1]], [c[0], h, c[1]]]; }), 0.8); }
		stones([[-1, -1], [1, -1]]); posts([-X, -Z], [X, -Z], 7); v.rods(C.line, [[[-1.54, 0.36, -0.85], [-1.54, 2.84, -0.85]], [[0.3, 0.36, -0.85], [0.3, 2.84, -0.85]]], 2).block(-0.62, 1.3, -0.75, 2.48, 1.44, 0.12, C.roof, C.roofS).poly(C.wash, v.F(-0.62, 1.405, -0.68, 2.27, 1.23));
		function at(l) { return l.map(function (q) { return [q[0] * 0.8 - 0.62, q[1] * 0.8 + 1.405, -0.67]; }); } v.many(C.pale, [at([[-1.34, 0.08], [-0.66, 0.08], [-0.5, 0.78], [-1.34, 0.78]]), at([[0.72, 0.08], [1.34, 0.08], [1.34, 0.78], [0.88, 0.78]]), at([[-1.34, 0.94], [0.06, 0.94], [0.16, 1.46], [-1.34, 1.46]]), at([[0.3, 0.94], [1.34, 0.94], [1.34, 1.46], [0.4, 1.46]])]).poly(C.roof, at([[-0.5, 0.08], [0.56, 0.08], [0.72, 0.78], [-0.34, 0.78]])); var q = v.at([-0.54, 1.72, -0.64]); pinF(f, q[0], q[1], 0.23 * k, 0.52 * k, 'gold');
		posts([-X, -Z], [-X, Z], 5); posts([X, -Z], [X, Z], 5); posts([-X, Z], [-0.95, Z], 3); posts([0.95, Z], [X, Z], 3); stones([[-1, 1], [1, 1]]);
	};
	function pinF(f, x, y, r, h, col) { var a = Math.acos(r / h), c = Math.sin(a) * r, d = h - Math.cos(a) * r; f.path(col, 'M' + x + ' ' + y + 'L' + (x - c) + ' ' + (y - d) + 'A' + r + ' ' + r + ' 0 1 1 ' + (x + c) + ' ' + (y - d) + 'Z'); f.oval('white', x, y - h, r * 0.42); }
	FLAT.pinned = function (f, k, x, y) { var v = See(f, k, x, y), C = v.c, stones = groundF(f, v), q = v.at([0, 0.38, 0]); stones([[-1, -1], [1, -1]]); f.oval(C.roofS, q[0], q[1], 0.8 * k, 0.24 * k); pinF(f, q[0], q[1], 1.05 * k, 2.3 * k, C.roof); f.path(C.lit, 'M' + (q[0] - 0.78 * k) + ' ' + (q[1] - 2.5 * k) + 'a' + 0.84 * k + ' ' + 0.84 * k + ' 0 0 1 ' + 0.62 * k + ' ' + (-0.62 * k), C.lit, 0); f.line(C.lit, 'M' + (q[0] - 0.8 * k) + ' ' + (q[1] - 2.45 * k) + 'a' + 0.84 * k + ' ' + 0.84 * k + ' 0 0 1 ' + 0.55 * k + ' ' + (-0.62 * k), 0.13 * k); stones([[-1, 1], [1, 1]]); };
	FLAT.building = function (f, k, x, y, o) {
		var v = See(f, k, x, y), C = v.c, n = 5, W = 3, D = 2.3, X = -0.65, i, l = [], done = (o.full === undefined || o.full === null || o.hidden ? 0.5 : Math.max(0, Math.min(1, o.full))) * n, c = 2.05, z = -0.75, Y = 7.72;
		v.poly(C.pale, v.U(0.1, 0.02, 0.1, 5.4, 3.6)).block(c, 0, z, 1.0, 0.2, 1.0, C.wash, C.side, C.wall);
		/* the crane stands behind the frame */
		v.rods(C.roofS, [[[c - 0.24, 0.2, z - 0.24], [c - 0.24, 7.1, z - 0.24]]], 1).rods(C.roof, [[[c - 0.24, 0.2, z + 0.24], [c - 0.24, 7.1, z + 0.24]], [[c + 0.24, 0.2, z + 0.24], [c + 0.24, 7.1, z + 0.24]]], 1.3); for (i = 0; i <= 9; i++) l.push([c + (i % 2 ? 0.24 : -0.24), 0.2 + i * 0.76, z + 0.24]); v.rod(C.roof, l, 0.8);
		for (i = n; i >= 0; i--) { /* from the ground up: each slab, then what stands on it */ var b = n - i, part = Math.min(1, done - b); v.block(X, b, 0, W + 0.24, 0.15, D + 0.24, C.wall, C.side, b === n ? C.wash : C.pale); if (b < n) { v.poly(C.brickS, v.F(X, b + 0.15, -D / 2 + 0.1, W, 0.85)); v.rods(C.lit, [-1, 0, 1].map(function (q) { return [[X + q * 1.4, b + 0.1, -1.05], [X + q * 1.4, b + 1, -1.05]]; }), 1.3); if (part > 0.08) v.block(X, b + 0.15, 0, W - 0.12, 0.85 * part, D - 0.2, C.brick, C.brickS, C.lit); else v.poly(C.slateS, v.F(X, b + 0.15, -1.1, W - 0.2, 0.85)); if (part > 0.9) v.many(C.dark, [-0.95, 0, 0.95].map(function (q) { return v.F(X + q, b + 0.33, D / 2 - 0.09, 0.5, 0.52); })); v.rods(C.lit, [-1, 0, 1].map(function (q) { return [[X + q * 1.4, b + 0.1, 1.05], [X + q * 1.4, b + 1, 1.05]]; }), 2); } }
		for (l = [], i = 0; i < 6; i++) l.push([[X - 1.38 + i * 0.55, n + 0.15, i % 2 ? 0.95 : -0.9], [X - 1.38 + i * 0.55, n + 0.62, i % 2 ? 0.95 : -0.9]]); v.rods(C.line, l, 0.8);
		for (l = [], i = 1; i < n; i++) l.push([[X - 1.86, i - 0.13, -1.2], [X - 1.86, i - 0.13, 1.5], [X + 1.75, i - 0.13, 1.5]]); v.rods(C.roof, l, 1.2); for (l = [], i = 0; i < 5; i++) l.push([[X - 1.7 + i * 0.85, 0, 1.52], [X - 1.7 + i * 0.85, n - 0.1, 1.52]]); [-1.2, 0, 1.3].forEach(function (q) { l.push([[X - 1.87, 0, q], [X - 1.87, n - 0.1, q]]); }); for (i = 0; i < n - 1; i++) { var s = i % 2 ? 1 : -1; l.push([[X + 1.7 * s, i, 1.52], [X + 0.85 * s, i + 0.87, 1.52]], [[X - 1.7 * s, i, 1.52], [X - 0.85 * s, i + 0.87, 1.52]]); } v.rods(C.line, l, 0.75);
		/* the cab, the arm, the load */
		v.block(c, 7.1, z, 0.66, 0.52, 0.66, C.wall, C.side).poly(C.glass, v.F(c, 7.26, z + 0.34, 0.44, 0.28)).rod(C.roof, [[c, 7.6, z], [c, 8.6, z]], 1.6).rods(C.line, [[[c, 8.6, z], [c - 2.8, Y + 0.36, z]], [[c, 8.6, z], [c + 1.28, Y, z]]], 0.7); for (l = [[c, Y, z]], i = 0; i < 8; i++) l.push([c - 3.9 * (i + 0.5) / 8, Y + 0.34, z], [c - 3.9 * (i + 1) / 8, Y, z]); v.rod(C.roof, l, 0.8).rods(C.roof, [[[c + 1.35, Y, z], [c - 3.9, Y, z]], [[c, Y + 0.34, z], [c - 3.7, Y + 0.34, z]]], 1.4).block(c + 1.15, Y - 0.5, z, 0.6, 0.6, 0.5, C.line, C.line);
		v.rods(C.line, [[[c - 2.57, Y, z], [c - 2.57, Y - 0.7, z], [c - 3.05, Y - 1, z]], [[c - 2.57, Y - 0.7, z], [c - 2.1, Y - 1, z]]], 0.7).poly(C.lit, v.F(c - 2.57, Y - 1.16, z, 1.3, 0.18)); var q = v.at([c, 8.65, z]); f.oval('gold', q[0], q[1], 1.1);
	};
	/* the lender's key at the gate, its foot at x, y; h units long */
	FLAT.key = function (f, x, y, h, post) {
		var u = h / 2.4, g = f.night ? f.mix('gold', 'ink', 0.12) : 'gold', dark = 'tone-dark', w = f.small ? 'white' : 'white'; f.group('translate(' + x + ' ' + y + ') scale(' + u + ')', function () {
			if (post) { f.rect(dark, -0.72, -3.5, 0.2, 3.5); f.rect(dark, -0.82, -3.6, 0.4, 0.14); f.oval('gold', -0.62, -3.72, 0.13); f.rect(dark, -0.66, -3.26, 1.0, 0.15); f.line(dark, 'M-0.62 -2.6L-0.1 -3.14', 0.1); f.line(dark, 'M0.12 -3.2v0.3', 0.08); }
			f.path(g, 'M0.12 -2.9a0.52 0.52 0 1 1 -0.001 0ZM0.12 -2.64a0.26 0.26 0 1 0 0.001 0Z'); f.rect(g, 0.02, -1.9, 0.2, 1.34); f.rect(f.mix('gold', 'tone-dark', 0.35), -0.07, -1.86, 0.38, 0.14); f.rect(g, 0.16, -0.78, 0.42, 0.22); f.rect(g, 0.16, -1.16, 0.32, 0.22);
			f.line(dark, 'M0.2 -2.0L0.44 -1.86', 0.05); f.group('translate(0.42 -2.02) rotate(-17)', function () { f.path('tone', 'M-0.18 0H0.18L0.44 0.26V1.22H-0.44V0.26Z'); f.path(w, 'M-0.15 0.06H0.15L0.37 0.29V1.15H-0.37V0.29Z'); bankF(f, 0, 1.06, 0.56, dark); f.oval(dark, 0, 0.17, 0.055); });
		});
	};
	/* a bank's sign: a pediment on three columns. Its foot in the middle at x, y */
	function bankF(f, x, y, w, col) { var h = w; f.path(col, 'M' + (x - w / 2) + ' ' + (y - h * 0.68) + 'L' + x + ' ' + (y - h * 1.06) + 'L' + (x + w / 2) + ' ' + (y - h * 0.68) + 'ZM' + (x - w / 2) + ' ' + y + 'h' + w + 'v' + (-h * 0.14) + 'h' + (-w) + 'Z' + [-0.34, 0, 0.34].map(function (c) { return 'M' + (x + c * w - w * 0.08) + ' ' + (y - h * 0.18) + 'h' + w * 0.16 + 'v' + (-h * 0.44) + 'h' + (-w * 0.16) + 'Z'; }).join('')); }

	/* ---- at 48 and 32 px: the same homes from the front, a few bold shapes. The box is 100 wide and high ---- */
	var SMALL = {};
	function paints(f) { var n = f.night; return { wall: n ? f.mix('cream', 'c2', 0.3) : f.mix('cream', 'tone-pale', 0.35), roof: 'tone', line: 'tone-dark', brick: f.mix('tone-lit', 'tone', 0.25), glass: n ? 'gold' : 'glass', quiet: n ? f.mix('tone-pale', 'c2', 0.4) : 'tone-pale', dim: n ? f.mix('ink', 'c2', 0.3) : f.mix('tone-lit', 'tone-pale', 0.25), warm: n ? 'gold' : f.mix('gold', 'white', 0.15), turf: n ? f.mix('tone-pale', 'c2', 0.3) : 'tone-pale' }; }
	SMALL.houseUK = function (f) { var C = paints(f); f.rect(C.brick, 20, -88, 13, 30); f.rect(C.line, 17, -91, 19, 7); f.rect(C.wall, -38, -52, 78, 30); f.rect(C.brick, -38, -28, 78, 28); f.path(C.roof, 'M-14 -76H36L47 -46H-14Z'); f.path(C.wall, 'M-38 -28V-54L-19 -84L0 -54V-28Z'); f.path(null, 'M-46 -47L-19 -88L8 -47', C.roof, 9); f.rect(C.glass, -28, -55, 18, 17, 1); f.rect(C.glass, -31, -23, 24, 16, 1); f.rect(C.roof, 5, -33, 14, 33, 1); f.rect(C.glass, 25, -25, 12, 15, 1); f.rect(C.glass, 25, -43, 10, 10, 1); };
	SMALL.houseIN = function (f) { var C = paints(f); f.path(C.line, 'M17 -76V-92L22 -97H34L39 -92V-76Z'); f.rect(C.wall, -4, -74, 44, 30); f.rect(C.roof, -9, -79, 54, 8); f.rect(C.glass, 11, -65, 20, 13, 1); f.rect(C.wall, -41, -42, 82, 42); f.path(null, 'M-41 -54H-4M-39 -54V-44M-27 -54V-44M-15 -54V-44', C.roof, 4); f.rect(C.roof, -46, -46, 92, 8); f.path(C.roof, 'M-40 -40H12L18 -24H-47Z'); f.rect(C.line, -47, -27, 65, 5); f.rect(C.roof, -21, -22, 15, 22); f.rect(C.glass, 24, -27, 13, 14, 1); f.path(null, 'M-41 -22V0M-28 -22V0M1 -22V0M14 -22V0', C.brick, 4.5); f.rect(C.brick, -47, -4, 92, 5); };
	function block(f, C, top, n, own, W) { var H = (top - 6) / n, i; for (i = 0; i < n; i++) { var y = -6 - (i + 1) * H; f.rect(i === own ? C.roof : C.quiet, -W / 2 - (i === own ? 4 : 0), y, W + (i === own ? 8 : 0), H + 0.4); [-1, 1].forEach(function (s) { f.rect(i === own ? C.warm : C.dim, s * W * 0.24 - W * 0.16, y + H * 0.24, W * 0.32, H * 0.5, 0.5); }); } f.rect(C.brick, -W / 2 - 3, -6, W + 6, 6); }
	SMALL.flatUK = function (f) { var C = paints(f); f.rect(C.quiet, -23, -98, 10, 20); f.rect(C.quiet, 13, -98, 10, 20); f.path(C.dim, 'M-30 -79L-17 -94H17L30 -79Z'); block(f, C, 80, 4, 2, 52); };
	SMALL.flatIN = function (f) { var C = paints(f); f.path(C.brick, 'M-20 -84V-95L-15 -99H-7L-2 -95V-84Z'); f.rect(C.quiet, 5, -95, 15, 12); f.rect(C.dim, -27, -87, 54, 6); block(f, C, 82, 5, 2, 46); };
	SMALL.villa = function (f, o) { var C = paints(f); if (o.country === 'UK') { f.rect(C.brick, 14, -72, 11, 24); f.rect(C.line, 11, -75, 17, 6); } else f.line(C.line, 'M36 -2Q42 -40 34 -74', 5); if (o.country !== 'UK') [[-24, 10], [20, 12], [-17, -12], [14, -14]].forEach(function (q) { f.path(C.roof, 'M34 -75q' + q[0] * 0.4 + ' -13 ' + q[0] + ' ' + q[1] + 'q' + (-q[0] * 0.5) + ' -4 ' + (-q[0]) + ' ' + (-q[1]) + 'Z'); }); f.rect(C.wall, -43, -34, 82, 32); f.path(C.roof, 'M-50 -31L-30 -56H22L44 -31Z'); [-27, -4, 19].forEach(function (x) { f.path(C.glass, 'M' + (x - 8) + ' -2V-16a8 8 0 0 1 16 0V-2Z'); }); f.rect(C.brick, -50, -4, 97, 5); };
	SMALL.plot = function (f) { var C = paints(f); f.path(C.turf, 'M-33 -42H33L49 -9H-49Z'); f.rect(C.brick, -49, -9.5, 98, 9.5); f.line(C.line, 'M-31 -42H31M-33 -50V-36M33 -50V-36', 4.5); f.line(C.line, 'M-15 -36V-58M15 -36V-58', 5); f.rect(C.roof, -27, -92, 54, 37, 2); f.rect('white', -21.5, -86.5, 43, 26); f.path(C.roof, 'M-13 -60.5H12L16 -73H-9Z'); pinF(f, 1, -66, 7.5, 15.5, 'gold'); f.line(C.line, 'M-45 -31V-8M45 -31V-8', 7); f.line(C.line, 'M-43 -22H-20M43 -22H20', 4.5); };
	SMALL.pinned = function (f) { var C = paints(f); f.path(C.turf, 'M-36 -26H36L49 -8H-49Z'); f.rect(C.brick, -49, -8.5, 98, 8.5); pinF(f, 0, -16, 25, 55, C.roof); f.line(C.line, 'M-42 -24V-8M42 -24V-8', 7); };
	SMALL.building = function (f, o) { var C = paints(f), i, done = (o.full === undefined || o.full === null || o.hidden ? 0.5 : o.full) * 3; f.rect(C.roof, 27, -84, 8, 84); f.rect(C.roof, -40, -90, 84, 7); f.line(C.line, 'M-22 -84V-73', 4); f.rect(C.line, 37, -84, 10, 11); f.path(null, 'M31 -100L-16 -88', C.roof, 4); for (i = 0; i < 3; i++) { var p = Math.max(0, Math.min(1, done - i)); f.rect(C.brick, -38, -4 - i * 20 - 16 * p, 52, 16 * p); } f.line(C.dim, 'M-36 0V-62M-12 0V-62M12 0V-62', 6); f.path(null, 'M-42 -2H18M-42 -22H18M-42 -42H18M-42 -62H18', C.line, 5); };
	SMALL.key = function (f, x, y, h) { var u = h / 50; f.group('translate(' + x + ' ' + y + ') scale(' + u + ')', function () { f.path('gold', 'M0 -50a13 13 0 1 1 -0.01 0ZM0 -43a6 6 0 1 0 0.01 0Z'); f.path('gold', 'M-3.5 -26H3.5V0H-3.5ZM3 -7H13V0H3ZM3 -17H10V-11H3Z'); }); };

	function twin(form, land, f, k, x, y, o) { switch (form + (form === 'house' || form === 'flat' ? land : '')) { case 'houseUK': FLAT.houseUK(f, k, x, y); break; case 'houseIN': FLAT.houseIN(f, k, x, y); break; case 'flatUK': FLAT.flatUK(f, k, x, y); break; case 'flatIN': FLAT.flatIN(f, k, x, y); break; case 'villa': FLAT.villa(f, k, x, y, o); break; case 'plot': if (o.pin) FLAT.pinned(f, k, x, y); else FLAT.plot(f, k, x, y); break; default: FLAT.building(f, k, x, y, o); } }
	function mark(form, land, f, o) { switch (form + (form === 'house' || form === 'flat' ? land : '')) { case 'houseUK': SMALL.houseUK(f); break; case 'houseIN': SMALL.houseIN(f); break; case 'flatUK': SMALL.flatUK(f); break; case 'flatIN': SMALL.flatIN(f); break; case 'villa': SMALL.villa(f, o); break; case 'plot': if (o.pin) SMALL.pinned(f); else SMALL.plot(f); break; default: SMALL.building(f, o); } }
	/* how many units a storey is on the page, and where the middle of the home stands */
	var SIT = new Map([['houseUK', [15.6, -1.5, -9]], ['houseIN', [14.4, -5, -9]], ['flatUK', [12.6, 0, -6.5]], ['flatIN', [11, 0, -7]], ['villa', [13.9, -0.5, -8.5]], ['plot', [14.8, 0, -8]], ['building', [10.6, 3, -7]]]);
	function see(type, pin) { return function (f, o) { var F = formOf(type, o), l = countryOf(type, o), s = SIT.get(F === 'house' || F === 'flat' ? F + l : F), q = Object.assign({}, o, { pin: pin }); if (f.small) mark(F, l, f, q); else twin(F, l, f, s[0], s[1], s[2], q); }; }
	function seeOwed(type) { return function (f, o) {
		var F = formOf(type, o), l = countryOf(type, o), s = SIT.get(F === 'house' || F === 'flat' ? F + l : F), tall = F === 'flat' || F === 'building', c = tall ? 0.94 : 0.78;
		if (f.small) { f.group('translate(' + (tall ? -15 : -12) + ' 0) scale(' + (tall ? 0.96 : 0.76) + ')', function () { mark(F, l, f, o); }); SMALL.key(f, tall ? 30 : 33, -1, tall ? 54 : 56); return; }
		f.group('translate(' + (tall ? -11 : -11.5) + ' ' + (tall ? 0 : -3) + ') scale(' + c + ')', function () { twin(F, l, f, s[0], s[1], s[2], o); }); FLAT.key(f, tall ? 33 : 35.5, -2, tall ? 38 : 34, true);
	}; }

	var SWING = { say: 'The key swings on its hook and comes to rest.', at: swing }, TURN = { say: 'The crane turns from the street to its work.', at: at };
	Things.add('house', 'a', { say: 'A family house: in Britain brick below and a pitched roof with its chimney, in India a flat roof with its water tank and a tiled veranda.', draw: own('house'), low: few('house'), flat: see('house') });
	Things.add('flat', 'a', { say: 'A block of flats where one flat is the family\u2019s: its own floor in full colour and lit, every other quiet.', draw: own('flat'), low: few('flat'), flat: see('flat') });
	Things.add('villa', 'a', { say: 'A long low villa with an arched porch, palms and a pool.', draw: own('villa'), low: few('villa'), flat: see('villa') });
	Things.add('plot', 'a', { say: 'A fenced piece of ground with its boundary stones, and a board that shows which piece it is.', draw: own('plot'), low: few('plot'), flat: see('plot') });
	Things.add('plot', 'b', { say: 'A map pin standing on a piece of ground with its boundary stones.', draw: own('plot', true), low: few('plot', true), flat: see('plot', true) });
	Things.add('building', 'a', { say: 'A home being built: a bare frame in its scaffolding, and a crane at work.', draw: own('building'), low: few('building'), flat: see('building'), move: TURN });
	Things.add('mortgage', 'a', { say: 'The home it bought, and the lender\u2019s tag on the big key at its gate.', draw: owed('mortgage'), low: owed('mortgage', true), flat: seeOwed('mortgage'), move: SWING });
	Things.add('home_loan', 'a', { say: 'The flat it bought, and the lender\u2019s tag on the big key at its gate.', draw: owed('home_loan'), low: owed('home_loan', true), flat: seeOwed('home_loan'), move: SWING });
	Things.add('home_loan_building', 'a', { say: 'The home it is building, in its scaffolding, and the lender\u2019s tag on the big key at its gate.', draw: owed('home_loan_building'), low: owed('home_loan_building', true), flat: seeOwed('home_loan_building'), move: SWING });
})();
