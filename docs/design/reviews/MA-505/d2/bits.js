/* MA-505, option d2: the solids the island is built with, and the house on it. Copied from its twin, ../MA-501/1b/grow.js, so that the home seen as a debt is the very house seen as an asset.
   Bits.{solid, sew, wedge, Place, Paint, pane, gable, tree, bush, fence, MARK}    Bits.home(Q) -> { set(age) }, the house and its garden; how high it stands says nothing here */
(function () {
	'use strict';
	var PI = Math.PI, TAU = PI * 2, R = 5, HUB = 3.72, RING = 4.16, SINK = 0.6;
	function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
	function mix(a, b, t) { return a + (b - a) * t; }
	function soft(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }
	function out(t) { return 1 - Math.pow(1 - clamp(t, 0, 1), 4); }
	function num(s) { return typeof s === 'number' ? s : s === null || s === undefined ? null : +String(s).replace(/[^\d.]/g, ''); }
	function month(iso) { var p = String(iso).split('-'); return +p[0] * 12 + +p[1] - 1; }
	function figure(list, pos) { var i = clamp(Math.floor(pos), 0, list.length - 1), j = Math.min(list.length - 1, i + 1); return mix(list[i], list[j], clamp(pos - i, 0, 1)); }
	/* ---------- solids ---------- */
	function solid(T, tris) { var p = new Float32Array(tris.length * 9), i = 0; tris.forEach(function (t) { t.forEach(function (v) { p[i++] = v[0]; p[i++] = v[1]; p[i++] = v[2]; }); }); var g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.computeVertexNormals(); return g; }
	function sew(up, low) { var o = [], i = 0, j = 0, n = up.length, m = low.length; while (i < n || j < m) { var a = up[i % n], b = low[j % m]; if (i < n && (j >= m || (i + 1) / n <= (j + 1) / m)) { o.push([a, up[(i + 1) % n], b]); i++; } else { o.push([a, low[(j + 1) % m], b]); j++; } } return o; }
	/* a stone of a round path: from radius a to b, between two angles (0 is the front, a quarter turn is the right), h high */
	function wedge(T, a, b, p, q, h, y) {
		y = y || 0; function c(r, f, z) { return [Math.sin(f) * r, z, Math.cos(f) * r]; } var A = c(a, p, y + h), B = c(b, p, y + h), C = c(b, q, y + h), D = c(a, q, y + h), a0 = c(a, p, y), b0 = c(b, p, y), c0 = c(b, q, y), d0 = c(a, q, y);
		return solid(T, [[A, B, C], [A, C, D], [b0, c0, C], [b0, C, B], [a0, b0, B], [a0, B, A], [c0, d0, D], [c0, D, C], [d0, a0, A], [d0, A, D]]);
	}
	/* a place to build in, as in 3a/land.js: at, turned by ry, scaled by s; sub() is a place inside it */
	function Place(S, b, m) {
		var T = S.T, p = { m: m || new T.Matrix4(), S: S };
		function mat(at, turn, k) { k = k === undefined ? 1 : k; k = Array.isArray(k) ? k : [k, k, k]; turn = turn || [0, 0, 0]; at = at || [0, 0, 0]; return new T.Matrix4().compose(new T.Vector3(at[0], at[1], at[2]), new T.Quaternion().setFromEuler(new T.Euler(turn[0], turn[1], turn[2])), new T.Vector3(k[0], k[1], k[2])); }
		p.sub = function (at, ry, k) { return Place(S, b, p.m.clone().multiply(mat(at, [0, ry || 0, 0], k))); };
		p.add = function (geo, o) { o = o || {}; b.add(geo.clone().applyMatrix4(p.m.clone().multiply(mat(o.at, o.turn, o.scale))), { col: o.col, top: o.top, soft: o.soft, glow: o.glow, clear: o.clear, rough: o.rough }); return p; };
		p.box = function (w, h, d, o) { return p.add(new T.BoxGeometry(w, h, d).translate(0, h / 2, 0), o); };
		p.face = function (w, h, o) { return p.add(new T.PlaneGeometry(w, h).translate(0, h / 2, 0), o); };
		p.drum = function (r, r2, h, o) { return p.add(new T.CylinderGeometry(r2, r, h, (o && o.sides) || 8).translate(0, h / 2, 0), o); };
		p.ball = function (r, o) { return p.add(new T.IcosahedronGeometry(r, o && o.fine !== undefined ? o.fine : 1), o); };
		p.cut = function (pts, d, o) { var s = new T.Shape(pts.map(function (q) { return new T.Vector2(q[0], q[1]); })); return p.add(new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }), o); };
		p.lay = function (pts, h, o) { var s = new T.Shape(pts.map(function (q) { return new T.Vector2(q[0], -q[1]); })); return p.add(new T.ExtrudeGeometry(s, { depth: h, bevelEnabled: false }).rotateX(-PI / 2), o); };
		p.bar = function (a, c, t, o) { var A = new T.Vector3(a[0], a[1], a[2]), V = new T.Vector3(c[0], c[1], c[2]).sub(A), E = new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), V.clone().normalize())), l = V.length(); return (o && o.sides) ? p.drum(t / 2, t / 2, l, Object.assign({}, o, { at: a, turn: [E.x, E.y, E.z] })) : p.box(t, l, t, Object.assign({}, o, { at: a, turn: [E.x, E.y, E.z] })); };
		p.disc = function (r, d, o) { return p.add(new T.CylinderGeometry(r, r, d, (o && o.sides) || 16).rotateX(PI / 2), o); };
		return p;
	}
	function Paint(S, tone) {
		var c = { roof: S.c(tone), roof2: S.c(tone).lerp(S.c(tone, 'dark'), 0.3), line: S.c(tone, 'dark'), brick: S.c(tone, 'lit').lerp(S.c(tone), 0.25), lit: S.c(tone, 'lit'), pale: S.c(tone, 'pale'), wash: S.c(tone, 'wash'), wall: S.c('cream'), glass: S.c('glass'), unlit: new S.T.Color(S.night ? '#25345F' : '#22355A'), gold: S.c('gold'), ink: S.c('ink'), sand: S.c('sand'), stone: S.c('stone', 'pale') };
		c.shade = c.wall.clone().lerp(c.lit, 0.34); c.ground = c.pale.clone().lerp(c.lit, 0.16); return c;
	}
	/* a window on the wall behind it: x, y is the middle of its foot. A frame, a pane, bars, a sill, curtains */
	function pane(p, C, x, y, w, h, o) {
		o = o || {}; var f = 0.055, i, on = o.on === undefined || o.on, z = o.z || 0;
		p.box(w + f * 2, h + f * 2, 0.07, { at: [x, y - f, z + 0.015], col: o.col || C.line }); p.face(w, h, { at: [x, y, z + 0.052], col: on ? C.glass : C.unlit, glow: on });
		if (o.drape) [-1, 1].forEach(function (q) { p.add(new p.S.T.PlaneGeometry(w * 0.17, h), { at: [x + q * w * 0.41, y + h / 2, z + 0.056], col: on && p.S.night ? C.glass.clone().lerp(C.roof, 0.28) : C.wash, glow: on }); });
		for (i = 1; i < (o.cols || 1); i++) p.box(0.034, h, 0.02, { at: [x - w / 2 + w * i / o.cols, y, z + 0.06], col: C.wall });
		if (o.bar) p.box(w, 0.034, 0.02, { at: [x, y + h * o.bar - 0.017, z + 0.06], col: C.wall });
		if (o.sill !== 0) p.box(w + 0.22, 0.06, 0.17, { at: [x, y - f - 0.06, z + 0.06], col: C.wash });
		if (o.head) p.box(w + 0.18, 0.07, 0.1, { at: [x, y + h + f, z + 0.03], col: C.wash });
		if (o.shut) [-1, 1].forEach(function (q) { p.box(w * 0.36, h + 0.06, 0.045, { at: [x + q * (w * 0.68 + 0.06), y - 0.03, z + 0.03], col: C.roof }); [0.2, 0.36, 0.52, 0.68, 0.84].forEach(function (k) { p.box(w * 0.29, 0.02, 0.02, { at: [x + q * (w * 0.68 + 0.06), y - 0.03 + (h + 0.06) * k, z + 0.055], col: C.roof2 }); }); });
		if (o.grow) { p.box(w + 0.1, 0.1, 0.15, { at: [x, y - f - 0.03, z + 0.14], col: C.roof2 }); for (i = 0; i < 6; i++) p.ball(0.055 + (i % 3) * 0.012, { at: [x - w * 0.46 + w * 0.92 * i / 5, y + 0.05, z + 0.15], fine: 0, turn: [i, i * 2, 0], col: i % 2 ? C.gold : C.lit, top: i % 2 ? C.wash : C.pale }); }
	}
	/* a roof of two slopes, its ridge along z: gables in the wall's colour, then tiles in courses that overlap, a few of another shade, boards at the ends, a gutter, a ridge */
	function gable(p, C, w, h, d, o) {
		o = o || {}; var over = o.over === undefined ? 0.2 : o.over, end = o.end === undefined ? 0.16 : o.end, t = o.t || 0.1, k = h / (w / 2), X = w / 2 + over, y0 = -over * k, i, j, rows = o.rows === undefined ? 7 : o.rows, len = d + end * 2, up = t * Math.sqrt(1 + k * k), a = Math.atan(k), L = Math.hypot(X, h - y0), die = p.S.dice('tiles' + w + h);
		p.cut([[-w / 2, 0], [w / 2, 0], [0, h]], d, { at: [0, 0, -d / 2], col: o.wall || C.wall });
		p.cut([[-X, y0], [0, h], [X, y0], [X, y0 + up], [0, h + up], [-X, y0 + up]], len, { at: [0, 0, -len / 2], col: C.roof2 });
		[-1, 1].forEach(function (q) { p.cut([[-X - 0.02, y0 - 0.06], [0, h - 0.06], [X + 0.02, y0 - 0.06], [X + 0.02, y0 + up + 0.03], [0, h + up + 0.04], [-X - 0.02, y0 + up + 0.03]], 0.07, { at: [0, 0, q * len / 2 - 0.035], col: o.edge || C.wash }); });
		for (i = 0; i < rows; i++) [-1, 1].forEach(function (q) {
			var f = (i + 0.5) / rows, x = q * X * (1 - f), y = y0 + (h - y0) * f + up, tn = [0, 0, -q * (a - 0.035)], wide = L / rows * 1.14, n = Math.round(len / 0.3);
			p.box(wide, 0.045, len - 0.08, { at: [x, y - 0.012, 0], turn: tn, col: i % 2 ? C.roof : C.roof.clone().lerp(C.lit, 0.1) });
			for (j = 0; j < n; j++) if (die() < 0.2) p.box(wide * 0.98, 0.045, 0.26, { at: [x, y - 0.004, -len / 2 + 0.2 + (len - 0.4) * j / Math.max(1, n - 1)], turn: tn, col: die() < 0.5 ? C.roof2 : C.roof.clone().lerp(C.lit, 0.3) });
		});
		if (rows) { for (j = 0; j < Math.round(len / 0.3); j++) p.box(0.17, 0.09, 0.27, { at: [0, h + up - 0.03, -len / 2 + 0.17 + (len - 0.34) * j / (Math.round(len / 0.3) - 1)], turn: [0.04, 0, 0], col: j % 2 ? C.line : C.roof2 }); [-1, 1].forEach(function (q) { p.box(0.08, 0.07, len, { at: [q * (X + 0.03), y0 - 0.02, 0], col: C.wash }); }); }
	}
	/* a garden tree, one high: a trunk that forks and a crown of faceted clouds */
	function tree(p, C, die, tint, bits) {
		C = C.green || C;
		var a = C.roof2.clone().lerp(C.roof, tint), c = C.roof.clone().lerp(C.lit, 0.4 + tint * 0.5), i; p = p.sub([0, 0, 0], die() * 6, 1 / 3);
		p.drum(0.17, 0.1, 1.5, { col: C.line, sides: 7 }).bar([0, 0.95, 0], [0.5, 1.7, 0.1], 0.1, { col: C.line, sides: 5 }).bar([0, 0.8, 0], [-0.46, 1.6, -0.06], 0.09, { col: C.line, sides: 5 }).bar([0, 1.05, 0], [0.06, 1.7, 0.5], 0.08, { col: C.line, sides: 5 });
		[[0, 2.2, 0, 0.78], [0.66, 1.84, 0.14, 0.52], [-0.64, 1.78, 0.06, 0.56], [0.1, 1.76, -0.58, 0.52], [0.05, 1.74, 0.58, 0.48], [0.42, 2.34, -0.24, 0.46], [-0.4, 2.42, 0.2, 0.44]].forEach(function (q) { p.ball(q[3] * (0.94 + die() * 0.14), { at: [q[0], q[1], q[2]], turn: [die() * 3, die() * 3, 0], scale: [1, 0.88, 1], col: a, top: c, rough: 0.05 }); });
		for (i = 0; i < (bits || 0); i++) { var q = [[0.66, 1.84, 0.14, 0.52], [-0.64, 1.78, 0.06, 0.56], [0.05, 1.74, 0.58, 0.48], [0.1, 1.76, -0.58, 0.52]][i % 4], f = Math.atan2(q[0], q[2]) + (die() - 0.5) * 1.5, y = (die() - 0.62) * 0.9, r = Math.cos(y) * q[3] * 0.95; p.ball(0.07, { at: [q[0] + Math.sin(f) * r, q[1] + Math.sin(y) * q[3] * 0.84, q[2] + Math.cos(f) * r], fine: 0, col: C.gold }); }
	}
	function bush(p, C, w, die) { C = C.green || C; [[0, 0, 0, 1], [0.75, -0.02, 0.1, 0.72], [-0.7, -0.03, 0.05, 0.66], [0.1, -0.02, 0.6, 0.62]].forEach(function (q, i) { p.ball(w * q[3], { at: [q[0] * w, w * (0.55 * q[3]), q[2] * w], turn: [die() * 3, die() * 6, 0], scale: [1.05, 0.85, 1], fine: i || w < 0.2 ? 0 : 1, col: C.roof2, top: C.lit, rough: 0.05 }); }); }
	/* a picket fence along the plot's own round edge, from one angle to another */
	function fence(p, C, r, a, b, h) {
		var n = Math.max(2, Math.round(Math.abs(b - a) * r / 0.23)), i, k = h / 0.54; for (i = 0; i <= n; i++) { var f = mix(a, b, i / n), q = p.sub([Math.sin(f) * r, 0, Math.cos(f) * r], f); q.cut([[-0.05, 0], [0.05, 0], [0.05, 0.42 * k], [0, 0.54 * k], [-0.05, 0.42 * k]], 0.035, { col: C.wall }); if (i % 6 === 0 || i === n) q.box(0.09, 0.6 * k, 0.09, { at: [0, 0, -0.03], col: C.wash }).box(0.13, 0.04, 0.13, { at: [0, 0.6 * k, -0.03], col: C.roof }); }
		for (i = 0; i < n; i += 2) { var f0 = mix(a, b, i / n), f1 = mix(a, b, Math.min(n, i + 2) / n); [0.14, 0.33].forEach(function (y) { p.bar([Math.sin(f0) * (r - 0.03), y * k, Math.cos(f0) * (r - 0.03)], [Math.sin(f1) * (r - 0.03), y * k, Math.cos(f1) * (r - 0.03)], 0.04, { col: C.shade }); }); }
	}

	/* ---------- what stands at a day on the rim; each is about one high and faces out ---------- */
	var MARK = {};
	MARK.lamp = function (p, C) { p.drum(0.13, 0.09, 0.1, { col: C.line, sides: 8 }).drum(0.045, 0.032, 0.92, { at: [0, 0.08, 0], col: C.line, sides: 6 }).box(0.36, 0.03, 0.03, { at: [0, 0.86, 0], col: C.line }).drum(0.085, 0.12, 0.05, { at: [0, 0.98, 0], col: C.line, sides: 6 }).drum(0.085, 0.13, 0.24, { at: [0, 1.03, 0], col: C.gold, top: p.S.c('gold', 'pale'), sides: 6, glow: true }).drum(0.17, 0.02, 0.14, { at: [0, 1.27, 0], col: C.line, sides: 6 }).ball(0.03, { at: [0, 1.43, 0], fine: 0, col: C.gold }); [0, 1, 2, 3, 4, 5].forEach(function (i) { var a = (i + 0.5) / 6 * TAU; p.bar([Math.sin(a) * 0.088, 1.03, Math.cos(a) * 0.088], [Math.sin(a) * 0.132, 1.27, Math.cos(a) * 0.132], 0.016, { col: C.line }); }); return 1.45; };
	MARK.sign = function (p, C) { p.box(0.085, 1.26, 0.085, { at: [-0.27, 0, 0], col: C.wall }).box(0.13, 0.05, 0.13, { at: [-0.27, 1.26, 0], col: C.roof }).box(0.62, 0.06, 0.05, { at: [0.02, 1.1, 0], col: C.wall }).bar([-0.24, 0.93, 0], [-0.08, 1.11, 0], 0.035, { col: C.shade }); [-0.12, 0.26].forEach(function (x) { p.box(0.014, 0.07, 0.014, { at: [x, 1.04, 0], col: C.ink }); }); p.box(0.52, 0.44, 0.045, { at: [0.07, 0.6, 0], col: C.roof }).box(0.46, 0.38, 0.05, { at: [0.07, 0.63, 0], col: C.wash }).cut([[-0.15, 0], [0.15, 0], [0.15, 0.13], [0, 0.27], [-0.15, 0.13]], 0.06, { at: [0.07, 0.69, -0.03], col: C.roof }).box(0.07, 0.1, 0.064, { at: [0.07, 0.69, 0], col: C.wash }); return 1.32; };
	MARK.flag = function (p, C) { p.drum(0.1, 0.07, 0.07, { col: C.stone, sides: 8 }).drum(0.03, 0.022, 1.15, { col: C.wall, sides: 6 }).ball(0.045, { at: [0, 1.17, 0], fine: 0, col: C.gold }).cut([[0, 0], [0.46, -0.05], [0.36, -0.16], [0.46, -0.28], [0, -0.32]], 0.02, { at: [0.02, 1.12, -0.01], col: C.roof }); return 1.22; };
	MARK.gate = function (p, C) { [-1, 1].forEach(function (q) { p.box(0.13, 0.42, 0.13, { at: [q * 0.3, 0, 0], col: C.wash }).box(0.18, 0.05, 0.18, { at: [q * 0.3, 0.42, 0], col: C.roof }).ball(0.06, { at: [q * 0.3, 0.52, 0], fine: 0, col: C.gold }); }); p.box(0.6, 0.03, 0.2, { at: [0, 0, 0], col: C.lit }); return 0.58; };

	var KIND = {};
	KIND.home = (function () {
		var EAVES = 2.75, WING = { x: 0.75, z: -0.35, w: 3.5, d: 2.4, h: 1.5 }, GAB = { x: -1.3, z: 0.08, w: 2.15, d: 3, h: 1.95 }, K = 0.88, YAW = -0.42, AT = [0.1, 0.1, -0.5], cells = null;
		/* the plan in small squares, each with the roof's height over it: enough to weigh the house at any height */
		function plan() {
			if (cells) return cells; cells = { a: 0.05 * 0.05, h: [] }; for (var x = -2.375; x < 2.5; x += 0.05) for (var z = -1.55; z < 1.58; z += 0.05) { var X = x + 0.025, Z = z + 0.025, a = Math.abs(X - WING.x) < WING.w / 2 && Math.abs(Z - WING.z) < WING.d / 2 ? WING.h * (1 - Math.abs(Z - WING.z) / WING.d * 2) : -1, b = Math.abs(X - GAB.x) < GAB.w / 2 && Math.abs(Z - GAB.z) < GAB.d / 2 ? GAB.h * (1 - Math.abs(X - GAB.x) / GAB.w * 2) : -1, h = Math.max(a, b); if (h >= 0) cells.h.push(h); }
			cells.area = cells.h.length * cells.a; cells.roof = cells.h.reduce(function (s, h) { return s + h * cells.a; }, 0); return cells;
		}
		function below(y, eaves) { return plan().h.reduce(function (s, h) { return s + Math.min(y, eaves + h) * cells.a; }, 0); }
		function world(v) { var c = Math.cos(YAW), s = Math.sin(YAW); return [AT[0] + (v[0] * c + v[2] * s) * K, AT[1] + v[1] * K, AT[2] + (v[2] * c - v[0] * s) * K]; }
		return {
			plan: function (t) {
				var P = {}, n = held(t.stops, 'n'), now = n[t.now] || 1, per, owed = null, list = t.stops.map(function () { return null; }); plan(); per = (cells.area * EAVES + cells.roof) / now;
				t.parts.forEach(function (p) { if (role(p.id) === 'owed' && p.v) list = p.v; }); owed = list;
				P.eaves = function (v) { return Math.max(0.9, (v * per - cells.roof) / cells.area); };
				P.value = function (x, d) { var v = figure(n, x); if (d && d.w) v = mix(v, d.wn, d.w); return d && d.hid ? mix(v, now, d.hid) : v; };
				/* how high the brick stands: where the house below it is worth what is owed */
				P.brick = function (x, d) { var i = clamp(Math.floor(x), 0, t.stops.length - 1), j = Math.min(t.stops.length - 1, i + 1), f = x - i, a = owed[i], b = owed[j], v = mix(a || 0, b || 0, a === null && b !== null ? soft(f * 1.6 - 0.6) : f), E = P.eaves(P.value(x, d)), lo = 0, hi = E + 2, want = v * per * (1 - (d ? d.hid : 0)), k, m; if (want < 0.05) return 0; if (want <= cells.area * E) return want / cells.area; for (k = 0; k < 18; k++) { m = (lo + hi) / 2; if (below(m, E) < want) lo = m; else hi = m; } return lo; };
				P.low = Math.min.apply(null, n.filter(function (v) { return v; }).map(P.eaves)); P.high = Math.max(P.eaves(now * 1.35), Math.max.apply(null, n.map(P.eaves)));
				P.top = AT[1] + (Math.max.apply(null, n.map(P.eaves)) + 2.35) * K; P.bound = function () { return [[-1.2, P.top, 0], [1.2, P.top, 0], [0, -R * 1.2 * SINK, 0]]; };
				P.anchor = function (k, x) { var E = P.eaves(figure(n, x)), b = P.brick(x); if (k === 'owed') return b ? { at: world([0.5, b * 0.5, 0.9]), tip: world([2.25, b * 0.55, 0.87]), r: 2.3 } : null; if (k === 'rose') return { at: world([0.4, (P.low + E) / 2, 0.9]), tip: world([2.3, (P.low + E) / 2 + 0.05, 0.87]), r: 2.1 }; if (k === 'own' || k === 'in') return { at: world([0, E + 0.4, 0.6]), tip: world([0.6, E + 0.95, 0.2]), r: 2.5 }; if (k === 'whole') return { at: world([0, E * 0.6, 0]), tip: world([0.6, E + 0.95, 0.2]), r: 3.1 }; return null; };
				P.form = { WING: WING, GAB: GAB, K: K, world: world }; P.all = ['base', 'owed', 'rose', 'roof']; P.keys = function (k) { return { owed: ['owed'], own: ['rose', 'roof'], rose: ['rose'], in: ['base', 'owed', 'roof'], whole: ['base', 'owed', 'rose', 'roof'] }[k] || []; };
				return P;
			},
			build: function (Q) {
				var T = Q.T, S = Q.S, C = Q.C, G = Q.G, P = Q.plan, t = Q.tale, home = new T.Group(), B = Math.max(1.5, Math.min(P.low, 2.4)), over = new T.Plane(new T.Vector3(0, 1, 0), -(AT[1] + B * K)), under = new T.Plane(new T.Vector3(0, -1, 0), 0), b, p, w, g, f, i, riser, roof, die = S.dice('home');
				home.position.set(AT[0], AT[1], AT[2]); home.rotation.y = YAW; home.scale.setScalar(K); G.hub.add(home);
				var brick = S.c('c1', 'dark').lerp(S.c('c1'), S.night ? 0.12 : 0.3), mortar = S.c('c1', 'dark').lerp(S.c('ink'), S.night ? 0.3 : 0.12), wall2 = C.wall.clone().lerp(C.lit, 0.1);
				function put(name, key, planes) { var node = G.dress(b.done(name), key, planes); home.add(node); return node; }
				function open(m) { b = S.build(); p = Place(S, b, m); }
				/* the ground storey: it stands as it was on the first day */
				open(); w = p.sub([WING.x, 0, WING.z]); g = p.sub([GAB.x, 0, GAB.z]); w.box(WING.w, B, WING.d, { col: C.wall }); g.box(GAB.w, B, GAB.d, { col: C.wall });
				w.box(WING.w + 0.14, 0.16, WING.d + 0.14, { col: C.stone }).box(WING.w + 0.1, 0.07, WING.d + 0.1, { at: [0, B - 0.03, 0], col: C.wash }); g.box(GAB.w + 0.14, 0.16, GAB.d + 0.14, { col: C.stone }).box(GAB.w + 0.1, 0.07, GAB.d + 0.1, { at: [0, B - 0.03, 0], col: C.wash });
				f = g.sub([0, 0, 1.5]);
				/* the bay: a low wall, glass on three sides, its own small roof */
				var bay = [[-0.82, 0], [-0.5, 0.48], [0.5, 0.48], [0.82, 0]]; f.lay(bay, 0.42, { col: C.wall }).lay(bay.map(function (q) { return [q[0] * 0.94, q[1] * 0.94]; }), 0.82, { at: [0, 0.42, 0], col: C.glass, glow: true }).lay(bay.map(function (q) { return [q[0] * 1.09, q[1] * 1.12]; }), 0.07, { at: [0, 0.4, 0], col: C.wash }).lay(bay.map(function (q) { return [q[0] * 1.09, q[1] * 1.12]; }), 0.08, { at: [0, 1.2, 0], col: C.wash });
				[[-0.81, 0.03], [-0.5, 0.47], [-0.17, 0.47], [0.17, 0.47], [0.5, 0.47], [0.81, 0.03], [-0.655, 0.25], [0.655, 0.25]].forEach(function (q) { f.box(0.055, 0.76, 0.055, { at: [q[0] * 0.985, 0.46, q[1] * 0.985], col: C.wash }); }); f.box(0.98, 0.035, 0.03, { at: [0, 0.98, 0.465], col: C.wash });
				[[-0.2, C.roof], [0.16, C.gold], [-0.36, C.lit], [0.36, C.roof2]].forEach(function (q) { f.ball(0.06, { at: [q[0], 0.53, 0.4], fine: 0, col: q[1] }); });
				[[1.13, 0.61, 1.28, 0.1], [0.98, 0.5, 1.36, 0.1], [0.8, 0.37, 1.44, 0.12]].forEach(function (q, k) { f.lay([[-q[0] * 0.86, 0], [-q[0] * 0.56, q[1]], [q[0] * 0.56, q[1]], [q[0] * 0.86, 0]], q[3], { at: [0, q[2], 0], col: k % 2 ? C.roof : C.roof2 }); });
				/* the front door: steps, two posts, a small gable, a lamp, a mat, a pot each side */
				var d = w.sub([-0.42, 0, 1.2]); d.box(1.34, 0.1, 1.05, { at: [0, 0, 0.5], col: C.stone }).box(1.12, 0.1, 0.8, { at: [0, 0.1, 0.38], col: C.wash }).box(0.74, 1.4, 0.09, { at: [0, 0.2, 0.02], col: C.wash }).box(0.54, 1.12, 0.1, { at: [0, 0.2, 0.04], col: C.roof });
				[[-0.13, 0.3], [0.13, 0.3]].forEach(function (q) { d.box(0.17, 0.36, 0.03, { at: [q[0], q[1], 0.09], col: C.roof2 }); }); d.box(0.4, 0.36, 0.03, { at: [0, 0.82, 0.09], col: C.glass, glow: true }).box(0.03, 0.36, 0.02, { at: [0, 0.82, 0.11], col: C.wash }).box(0.54, 0.12, 0.05, { at: [0, 1.38, 0.05], col: C.glass, glow: true }).ball(0.035, { at: [0.2, 0.75, 0.12], fine: 0, col: C.gold }).box(0.44, 0.015, 0.24, { at: [0, 0.2, 0.32], col: C.line });
				[-0.52, 0.52].forEach(function (x) { d.box(0.09, 1.44, 0.09, { at: [x, 0.2, 0.7], col: C.wall }).box(0.13, 0.05, 0.13, { at: [x, 0.2, 0.7], col: C.wash }).box(0.13, 0.05, 0.13, { at: [x, 1.58, 0.7], col: C.wash }).drum(0.075, 0.1, 0.16, { at: [x * 0.78, 0.2, 0.2], col: C.roof2, sides: 7 }).ball(0.11, { at: [x * 0.78, 0.43, 0.2], fine: 0, col: C.roof, top: C.lit }); }); gable(d.sub([0, 1.63, 0.36]), C, 1.14, 0.46, 0.8, { over: 0.13, end: 0.08, rows: 3, t: 0.07 }); d.box(0.1, 0.17, 0.1, { at: [0.47, 1.08, 0.05], col: C.gold, glow: true }).box(0.13, 0.03, 0.13, { at: [0.47, 1.25, 0.05], col: C.line });
				/* windows that stand in the brick, when there is brick */
				var z = 0.035, wf = w.sub([0, 0, 1.2]), s1 = p.sub([2.5, 0, WING.z], PI / 2), s2 = p.sub([-2.375, 0, GAB.z], -PI / 2), s3 = p.sub([WING.x, 0, -1.55], PI), s4 = p.sub([GAB.x, 0, -1.42], PI); pane(wf, C, 1.02, 0.68, 0.98, 0.84, { cols: 3, bar: 0.66, z: z, shut: false, head: true, drape: true, grow: true });
				pane(s1, C, -0.58, 0.68, 0.56, 0.8, { cols: 2, bar: 0.6, z: z, head: true, on: false }); pane(s1, C, 0.52, 0.68, 0.56, 0.8, { cols: 2, bar: 0.6, z: z, head: true, drape: true }); pane(s2, C, -0.8, 0.68, 0.6, 0.8, { cols: 2, bar: 0.6, z: z, head: true, drape: true }); pane(s2, C, 0.72, 0.68, 0.6, 0.8, { cols: 2, bar: 0.6, z: z, head: true, on: false }); pane(s3, C, 0.4, 0.68, 0.8, 0.8, { cols: 2, bar: 0.6, z: z }); pane(s3, C, -1.1, 0.68, 0.7, 0.8, { cols: 2, bar: 0.6, z: z }); pane(s4, C, 0.2, 0.68, 0.7, 0.8, { cols: 2, bar: 0.6, z: z, on: false });
				/* a rain pipe, and a butt under it */
				w.bar([1.86, 0.5, 1.27], [1.86, B, 1.27], 0.06, { col: C.wash, sides: 6 }).drum(0.17, 0.19, 0.5, { at: [1.86, 0, 1.4], col: C.roof2, sides: 9 }).drum(0.2, 0.2, 0.03, { at: [1.86, 0.5, 1.4], col: C.line, sides: 9 }).drum(0.185, 0.185, 0.03, { at: [1.86, 0.16, 1.4], col: C.line, sides: 9 });
				if (S.night) { var warm = C.pale.clone().lerp(C.gold, 0.42).lerp(C.unlit, 0.22); p.lay([[-1.8, 2.1], [-0.8, 2.1], [-0.45, 2.85], [-2.15, 2.85]], 0.012, { at: [0, 0.012, 0], col: warm, glow: true }); } put('ground storey', 'base');
				/* the brick: a skin of courses round the whole house, cut off at its height */
				open(); var tall = P.high; [[WING, 1], [GAB, 2]].forEach(function (q) { var o = q[0], c = p.sub([o.x, 0, o.z]), k; c.box(o.w + 0.05, tall, o.d + 0.05, { col: brick }); for (k = 1; k < tall / 0.14; k++) c.box(o.w + 0.062, 0.018, o.d + 0.062, { at: [0, k * 0.14, 0], col: mortar }); [[0, o.d / 2 + 0.028, o.w, 0], [o.w / 2 + 0.028, 0, o.d, PI / 2], [-o.w / 2 - 0.028, 0, o.d, -PI / 2]].forEach(function (s) { var q2 = c.sub([s[0], 0, s[1]], s[3]); for (k = 0; k < 46; k++) { var row = Math.floor(die() * Math.min(20, tall / 0.14)), x = (die() - 0.5) * (s[2] - 0.3); q2.face(0.24, 0.118, { at: [x, row * 0.14 + 0.02, 0.004], col: brick.clone().lerp(die() < 0.5 ? mortar : C.lit, 0.16 + die() * 0.2) }); } }); });
				f = p.sub([GAB.x, 0, GAB.z + 1.5]); f.lay(bay.map(function (q) { return [q[0] * 1.03, q[1] * 1.05]; }), 0.4, { col: brick }); [0.14, 0.28].forEach(function (y) { f.lay(bay.map(function (q) { return [q[0] * 1.04, q[1] * 1.07]; }), 0.018, { at: [0, y, 0], col: mortar }); });
				var shell = put('brick', 'owed', [under]); open(); [WING, GAB].forEach(function (o) { p.sub([o.x, 0, o.z]).box(o.w + 0.13, 0.055, o.d + 0.13, { col: mortar.clone().lerp(C.lit, 0.25) }); }); var cap = put('brick cap', 'owed');
				/* what rises: an upper storey that comes up out of the walls, its windows with it, and the roof on top. Heights here are from the eaves down */
				open(); var deep = P.high - B + 0.2; p.box(0.01, 0.01, 0.01, { at: [0, -deep, 0], col: C.wall }); p.sub([WING.x, 0, WING.z]).box(WING.w, deep, WING.d, { at: [0, -deep, 0], col: C.wall }); p.sub([GAB.x, 0, GAB.z]).box(GAB.w, deep, GAB.d, { at: [0, -deep, 0], col: C.wall });
				for (i = 0; -0.62 - i * 0.78 > -deep; i++) { var y = -0.62 - i * 0.78, u = [wf, s1, s2, s3, s4].map(function (q) { return Place(S, b, q.m); }), v = { cols: 2, head: true, drape: true }; pane(Place(S, b, new T.Matrix4().makeTranslation(GAB.x, 0, GAB.z + 1.5)), C, 0, y, 1.08, 0.42, { cols: 3, head: true, drape: true }); pane(u[0], C, -0.42, y, 0.6, 0.42, v); pane(u[0], C, 1.02, y, 0.74, 0.42, v); pane(u[1], C, -0.55, y, 0.54, 0.42, v); pane(u[1], C, 0.52, y, 0.54, 0.42, Object.assign({}, v, { on: i > 0 })); pane(u[2], C, -0.8, y, 0.56, 0.42, Object.assign({}, v, { on: i > 0 })); pane(u[2], C, 0.72, y, 0.56, 0.42, v); pane(u[3], C, 0.4, y, 0.6, 0.42, v); pane(u[3], C, -1.1, y, 0.6, 0.42, v); pane(u[4], C, 0.2, y, 0.6, 0.42, v); }
				riser = put('upper storey', 'rose', [over]);
				open(); gable(p.sub([WING.x, 0, WING.z], PI / 2), C, WING.d, WING.h, WING.w, { rows: 8 }); gable(p.sub([GAB.x, 0, GAB.z]), C, GAB.w, GAB.h, GAB.d, { rows: 9, end: 0.24 });
				f = p.sub([GAB.x, 0, GAB.z + 1.5]); f.disc(0.29, 0.08, { at: [0, 0.78, 0.02], col: C.wash }).disc(0.2, 0.08, { at: [0, 0.78, 0.05], col: C.glass, glow: true }).box(0.03, 0.4, 0.03, { at: [0, 0.58, 0.1], col: C.wash }).box(0.4, 0.03, 0.03, { at: [0, 0.765, 0.1], col: C.wash }); f.drum(0.03, 0.012, 0.42, { at: [0, 2.08, 0.2], col: C.line, sides: 5 }).ball(0.05, { at: [0, 2.16, 0.2], fine: 0, col: C.gold });
				[[-0.62, 0.05], [0.62, 0.05]].forEach(function (q) { f.bar([q[0], q[1], 0.03], [0, 1.18, 0.03], 0.05, { col: wall2 }); });
				var dm = p.sub([1.55, 0.4, 0.3]); dm.box(0.8, 0.62, 0.8, { col: C.wall }); gable(dm.sub([0, 0.62, -0.06]), C, 0.8, 0.42, 0.94, { over: 0.1, end: 0.07, rows: 3, t: 0.07 }); pane(dm.sub([0, 0, 0.4]), C, 0, 0.13, 0.44, 0.4, { cols: 2, bar: 0.6, drape: true });
				var ch = p.sub([2.0, 0, -0.62]); ch.box(0.48, 1.72, 0.52, { at: [0, 0.4, 0], col: brick.clone().lerp(C.lit, 0.12) }).box(0.6, 0.07, 0.64, { at: [0, 1.76, 0], col: C.wash }).box(0.58, 0.1, 0.62, { at: [0, 2.06, 0], col: C.roof2 }); for (i = 0; i < 11; i++) ch.box(0.49, 0.018, 0.53, { at: [0, 0.6 + i * 0.13, 0], col: mortar }); [[-0.11, 0], [0.11, 0.04]].forEach(function (q) { ch.drum(0.085, 0.07, 0.24, { at: [q[0], 2.16, q[1]], col: C.roof, sides: 8 }).drum(0.09, 0.09, 0.03, { at: [q[0], 2.38, q[1]], col: C.roof2, sides: 8 }); }); roof = put('roof', 'roof');
				var grows = garden(Q, die);
				return {
					set: function (x, d) {
						var E = P.eaves(P.value(x, d)), h = P.brick(x, d), m = t.stops.map(function (s) { return s.m; }), age = (figure(m, x) - m[0]) / Math.max(1, m[t.now] - m[0]); riser.position.y = E; roof.position.y = E; riser.visible = E > B + 0.02;
						under.constant = AT[1] + h * K; shell.visible = cap.visible = h > 0.02; cap.position.y = h - 0.05; cap.visible = h > 0.02 && Math.abs(h - B) > 0.09 && h < E - 0.05; age = clamp(mix(age, 1, d.hid), 0, 1.15); grows.forEach(function (q) { q.scale.setScalar(q.userData.k * mix(q.userData.from, 1, Math.pow(age, 0.7))); });
					},
					which: function (key, at, x) { return key === 'rest' || key === 'body' ? null : Math.abs(x - t.now) > 0.4 || !P.brick(t.now) ? P.brick(x) && key === 'owed' ? 'owed' : 'whole' : key === 'owed' || at.y < AT[1] + P.brick(x) * K ? 'owed' : 'own'; }
				};
			}
		};
		/* what grows round it, each on its own foot, so that it can be young; a path of flags, a fence, a bench, a letter box, washing on a line */
		function garden(Q, die) {
			var T = Q.T, S = Q.S, C = Q.C, G = Q.G, b = S.build(), p = Place(S, b).sub([0, 0.1, 0]), i, list = [], door = world([0.33, 0, 1.95]), r = HUB - 0.24;
			function grow(name, at, k, from, make) { var c = S.build(); make(Place(S, c)); var node = G.dress(c.done(name), 'rest'); node.position.set(at[0], 0.1, at[1]); node.userData.k = k; node.userData.from = from; G.hub.add(node); list.push(node); }
			for (i = 0; i < 6; i++) { var f = i / 5, x = mix(door[0], 0, soft(f)) + (i % 2 ? 0.05 : -0.05), zz = mix(door[2], HUB - 0.28, f); p.add(new T.CylinderGeometry(0.27, 0.28, 0.05, 7), { at: [x, 0.02, zz], turn: [0, i * 1.7, 0], scale: [1.12, 1, 0.74], col: C.wash.clone().lerp(C.sand, (i % 3) * 0.16) }); }
			fence(p, C, r, 0.17, 1.55, 0.5); fence(p, C, r, -0.17, -1.5, 0.5); [-1, 1].forEach(function (q) { p.box(0.13, 0.74, 0.13, { at: [q * 0.36, 0, HUB - 0.32], col: C.wash }).box(0.18, 0.05, 0.18, { at: [q * 0.36, 0.74, HUB - 0.32], col: C.roof }); });
			/* the letter box, its flag up; a bench under the tree; a line of washing */
			p.box(0.07, 0.55, 0.07, { at: [0.66, 0, 3.05], col: C.line }).box(0.24, 0.14, 0.34, { at: [0.66, 0.55, 3.05], col: C.roof }).add(new T.CylinderGeometry(0.12, 0.12, 0.34, 10, 1, false, 0, PI).rotateZ(PI / 2).rotateY(PI / 2), { at: [0.66, 0.69, 3.05], col: C.roof }).box(0.02, 0.18, 0.03, { at: [0.8, 0.62, 2.98], col: C.gold });
			var q = p.sub([-2.35, 0, 1.75], 0.62); [0, 0.13, 0.26].forEach(function (y) { q.box(1.0, 0.045, 0.1, { at: [0, 0.3, -0.11 + y * 0.85], col: C.wall }); }); [0.44, 0.58].forEach(function (y) { q.box(1.0, 0.09, 0.04, { at: [0, y, -0.18], col: C.wall }); }); [-0.42, 0.42].forEach(function (x2) { q.box(0.06, 0.3, 0.3, { at: [x2, 0, 0], col: C.shade }).box(0.06, 0.7, 0.06, { at: [x2, 0, -0.2], col: C.shade }); });
			var l = p.sub([2.75, 0, -0.75], 0.5); [-0.62, 0.62].forEach(function (x3) { l.box(0.055, 1.2, 0.055, { at: [x3, 0, 0], col: C.line }).box(0.05, 0.05, 0.4, { at: [x3, 1.12, 0], col: C.line }); }); l.bar([-0.62, 1.15, 0.12], [0.62, 1.15, 0.12], 0.018, { col: C.line }); [[-0.4, 0.28, 0.5, C.wall], [-0.04, 0.32, 0.38, C.lit], [0.36, 0.26, 0.46, C.wash]].forEach(function (c) { l.box(c[1], c[2], 0.02, { at: [c[0], 1.14 - c[2], 0.12], col: c[3] }); });
			G.hub.add(G.dress(b.done('garden'), 'rest'));
			grow('apple tree', [-2.55, 0.05], 3.1, 0.34, function (a) { tree(a, C, die, 0.35, 13); }); grow('back tree', [2.15, -2.35], 3.5, 0.45, function (a) { tree(a, C, die, 0.7); }); grow('young tree', [2.75, 1.35], 1.75, 0.3, function (a) { tree(a, C, die, 0.9); }); grow('far tree', [-1.6, -2.7], 2.7, 0.45, function (a) { tree(a, C, die, 0.1); });
			[[-1.95, 1.12, 0.3], [-1.55, 1.52, 0.24], [2.15, 0.62, 0.3], [1.72, 1.2, 0.25], [1.15, 1.62, 0.22], [-2.9, -1.2, 0.34], [3.1, 0.1, 0.26]].forEach(function (z, j) { grow('bush ' + j, [z[0], z[1]], 1, 0.4, function (a) { bush(a, C, z[2], die); }); });
			return list;
		}
	})();
	/* the house as a debt sees it: one height for good, no brick in its walls; only the garden round it is as old as the payments are */
	function home(Q) {
		var age = 1, E = 2.75, plan = { low: E, high: E, value: function () { return 1; }, eaves: function () { return E; }, brick: function () { return 0; } }, t = { stops: [{ m: 0 }, { m: 1 }], now: 1 };
		var h = KIND.home.build({ T: Q.T, S: Q.S, C: Q.C, G: Q.G, plan: plan, tale: t }); return { set: function (a) { age = a; h.set(clamp(a, 0, 1), { hid: 0, w: 0 }); } };
	}
	window.Bits = { solid: solid, sew: sew, wedge: wedge, Place: Place, Paint: Paint, pane: pane, gable: gable, tree: tree, bush: bush, fence: fence, MARK: MARK, home: home, clamp: clamp, mix: mix, soft: soft, out: out };
})();
