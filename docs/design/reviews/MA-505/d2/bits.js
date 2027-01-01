/* MA-505, option d2: the solids the island is built with, copied from its twin, ../MA-501/1b/grow.js.    Bits.{solid, sew, wedge, Place, Paint, tree, bush, fence, mark(what)}
   What stands on the island is in d2/things.js */
(function () {
	'use strict';
	var PI = Math.PI, TAU = PI * 2, HUB = 3.72;
	function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
	function mix(a, b, t) { return a + (b - a) * t; }
	function soft(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }
	function out(t) { return 1 - Math.pow(1 - clamp(t, 0, 1), 4); }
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
	MARK.sign = function (p, C) { p.box(0.085, 1.26, 0.085, { at: [-0.27, 0, 0], col: C.wall }).box(0.13, 0.05, 0.13, { at: [-0.27, 1.26, 0], col: C.roof }).box(0.62, 0.06, 0.05, { at: [0.02, 1.1, 0], col: C.wall }).bar([-0.24, 0.93, 0], [-0.08, 1.11, 0], 0.035, { col: C.shade }); [-0.12, 0.26].forEach(function (x) { p.box(0.014, 0.07, 0.014, { at: [x, 1.04, 0], col: C.ink }); }); p.box(0.52, 0.44, 0.045, { at: [0.07, 0.6, 0], col: C.roof }).box(0.46, 0.38, 0.05, { at: [0.07, 0.63, 0], col: C.wash }).cut([[-0.15, 0], [0.15, 0], [0.15, 0.13], [0, 0.27], [-0.15, 0.13]], 0.06, { at: [0.07, 0.69, -0.03], col: C.roof }).box(0.07, 0.1, 0.064, { at: [0.07, 0.69, 0], col: C.wash }); return 1.32; };
	MARK.flag = function (p, C) { p.drum(0.1, 0.07, 0.07, { col: C.stone, sides: 8 }).drum(0.03, 0.022, 1.15, { col: C.wall, sides: 6 }).ball(0.045, { at: [0, 1.17, 0], fine: 0, col: C.gold }).cut([[0, 0], [0.46, -0.05], [0.36, -0.16], [0.46, -0.28], [0, -0.32]], 0.02, { at: [0.02, 1.12, -0.01], col: C.roof }); return 1.22; };
	MARK.gate = function (p, C) { [-1, 1].forEach(function (q) { p.box(0.13, 0.42, 0.13, { at: [q * 0.3, 0, 0], col: C.wash }).box(0.18, 0.05, 0.18, { at: [q * 0.3, 0.42, 0], col: C.roof }).ball(0.06, { at: [q * 0.3, 0.52, 0], fine: 0, col: C.gold }); }); p.box(0.6, 0.03, 0.2, { at: [0, 0, 0], col: C.lit }); return 0.58; };

	/* a mark by its name; a name nobody drew is a plain sign */
	function mark(what) { switch (what) { case 'flag': return MARK.flag; case 'gate': return MARK.gate; default: return MARK.sign; } }
	window.Bits = { solid: solid, sew: sew, wedge: wedge, Place: Place, Paint: Paint, tree: tree, bush: bush, fence: fence, mark: mark, clamp: clamp, mix: mix, soft: soft, out: out };
})();
