/* MA-497, option 3a: what has been put away to grow. Investments are a walled garden of clipped trees, one for each holding; Deposits are a hill of violet terraces with a
   lidded jar for each deposit, the soonest lowest and nearest. Contract: kit/blend.md, "Models". Everything true is in one plane, seen from the front:
   - a tree's crown covers an area true to its amount whatever its shape; its fresh green top is exactly the share of the crown's height that rose; bare twigs over it are what it fell by
   - a jar is filled to exactly how far its term has gone; a padlock while it cannot be opened; a flag when it pays within the month */
(function () {
	'use strict';
	var Models = window.Models = window.Models || {}, PI = Math.PI, TAU = PI * 2, OWN = 40;

	/* loose corners into a solid; every face is turned to look the way `out` says, so nothing is ever inside out */
	function Faces(T) {
		var F = { list: [] };
		F.tri = function (a, b, c, out) {
			var ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2], d = (uy * vz - uz * vy) * out[0] + (uz * vx - ux * vz) * out[1] + (ux * vy - uy * vx) * out[2];
			F.list.push(d < 0 ? [a, c, b] : [a, b, c]); return F;
		};
		F.quad = function (a, b, c, d, out) { F.tri(a, b, c, out); return F.tri(a, c, d, out); };
		F.done = function () {
			var p = new Float32Array(F.list.length * 9), i = 0; F.list.forEach(function (t) { t.forEach(function (v) { p[i++] = v[0]; p[i++] = v[1]; p[i++] = v[2]; }); });
			var g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.computeVertexNormals(); return g;
		};
		return F;
	}
	/* a long low thing (a bed, a wall, a kerb) between two lines of [x, z] corners, from y0 up to y1 */
	function strip(T, A, B, y0, y1) {
		var F = Faces(T), n = A.length, i; function p(q, y) { return [q[0], y, q[1]]; } function off(a, b) { return [a[0] - b[0], 0, a[1] - b[1]]; }
		for (i = 0; i < n - 1; i++) { F.quad(p(A[i], y1), p(A[i + 1], y1), p(B[i + 1], y1), p(B[i], y1), [0, 1, 0]); F.quad(p(A[i], y0), p(A[i + 1], y0), p(A[i + 1], y1), p(A[i], y1), off(A[i], B[i])); F.quad(p(B[i], y0), p(B[i + 1], y0), p(B[i + 1], y1), p(B[i], y1), off(B[i], A[i])); }
		F.quad(p(A[0], y0), p(B[0], y0), p(B[0], y1), p(A[0], y1), off(A[0], A[1])); F.quad(p(A[n - 1], y0), p(B[n - 1], y0), p(B[n - 1], y1), p(A[n - 1], y1), off(A[n - 1], A[n - 2]));
		return F.done();
	}
	/* a turned shape from [r, y] rings, foot to top. With `gem` every other ring is set half a step round, so it reads as cut, not as turned on a lathe */
	function turned(T, rings, sides, gem, wob, die, soft) {
		if (soft) {
			/* round shading: a corner's normal follows the outline, so a jar with few sides still looks thrown on a wheel */
			var pos = [], nor = [], tilt = rings.map(function (q, i) { var a = rings[Math.max(0, i - 1)], b = rings[Math.min(rings.length - 1, i + 1)], dr = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dr, dy) || 1; return [dy / l, -dr / l]; });
			function put(i, k) { var a = k / sides * TAU, s = Math.sin(a), c = Math.cos(a); pos.push(s * rings[i][0], rings[i][1], c * rings[i][0]); nor.push(s * tilt[i][0], tilt[i][1], c * tilt[i][0]); }
			for (var u = 0; u < rings.length - 1; u++) for (var v = 0; v < sides; v++) { if (rings[u][0]) { put(u, v); put(u, v + 1); put(u + 1, v + 1); } if (rings[u + 1][0]) { put(u, v); put(u + 1, v + 1); put(u + 1, v); } }
			var G = new T.BufferGeometry(); G.setAttribute('position', new T.BufferAttribute(new Float32Array(pos), 3)); G.setAttribute('normal', new T.BufferAttribute(new Float32Array(nor), 3)); return G;
		}
		var F = Faces(T), R = rings.map(function (q, i) { var o = []; for (var s = 0; s < sides; s++) { var a = (s + (gem && i % 2 ? 0.5 : 0)) / sides * TAU, d = q[0] * (1 + (wob && q[0] ? (die() - 0.5) * 2 * wob : 0)); o.push([Math.sin(a) * d, q[1], Math.cos(a) * d]); } return o; });
		R.forEach(function (lo, i) {
			var hi = R[i + 1]; if (!hi) return; var r0 = rings[i][0], r1 = rings[i + 1][0], up = r0 - r1;
			for (var s = 0; s < sides; s++) {
				var t = (s + 1) % sides, m = (s + 0.5) / sides * TAU, out = [Math.sin(m), up * 2, Math.cos(m)];
				if (gem && i % 2) { if (r0) F.tri(lo[s], lo[t], hi[t], out); if (r1) F.tri(lo[s], hi[t], hi[s], out); }
				else if (gem) { if (r0) F.tri(lo[s], lo[t], hi[s], out); if (r1) F.tri(lo[t], hi[t], hi[s], out); }
				else { if (r0) F.tri(lo[s], lo[t], hi[t], out); if (r1) F.tri(lo[s], hi[t], hi[s], out); }
			}
		});
		return F.done();
	}
	/* the outline [r, y] at a height, and the part of it between two heights */
	function wide(P, y) { for (var i = 1; i < P.length; i++) if (y <= P[i][1]) { var a = P[i - 1], b = P[i], f = (y - a[1]) / (b[1] - a[1] || 1); return a[0] + (b[0] - a[0]) * f; } return P[P.length - 1][0]; }
	function part(P, y0, y1) { return [[wide(P, y0), y0]].concat(P.filter(function (q) { return q[1] > y0 + 0.004 && q[1] < y1 - 0.004; }), [[wide(P, y1), y1]]); }
	function face(P) { return P.reduce(function (s, q, i) { return i ? s + (q[0] + P[i - 1][0]) * (q[1] - P[i - 1][1]) : 0; }, 0); }
	/* the island, or a plain slab of the same size while there is none */
	function ground(S, o) {
		if (Models.isle) { var g = Models.isle(S, o); if (!g.edge) { g.edge = function () { return o.r * 0.94; }; } return g; }
		var b = S.build(); b.drum(o.r * 0.35, o.r, o.r * 0.9, { at: [0, -o.r * 0.9, 0], sides: 22, col: S.c(o.tone, 'deep'), top: S.c(o.tone, 'pale') }); return { node: b.done('isle'), r: o.r, hooks: [[0, -o.r * 0.9, 0]], edge: function () { return o.r * 0.97; } };
	}
	function sorted(recs) { return (recs || []).slice().sort(function (a, b) { return (b.size || 0) - (a.size || 0); }); }
	/* the biggest number between two that still passes */
	function most(lo, hi, ok) { for (var i = 0; i < 20; i++) { var m = (lo + hi) / 2; if (ok(m)) lo = m; else hi = m; } return lo; }

	/* ------------------------------------------------------------------ investments ------------------------------------------------------------------ */

	/* the four clipped shapes, foot to top. Each is then scaled until its front covers the same area, so that shape never says anything about the amount */
	var CLIP = {
		round: [[0.27, 0], [0.43, 0.11], [0.5, 0.31], [0.5, 0.55], [0.41, 0.77], [0.24, 0.91], [0, 0.96]],
		oval: [[0.2, 0], [0.34, 0.12], [0.4, 0.38], [0.39, 0.7], [0.31, 1.02], [0.17, 1.26], [0, 1.36]],
		tiered: [[0.36, 0], [0.54, 0.1], [0.52, 0.25], [0.26, 0.37], [0.24, 0.43], [0.4, 0.5], [0.38, 0.63], [0.18, 0.74], [0.17, 0.79], [0.27, 0.86], [0.24, 0.98], [0, 1.08]],
		spread: [[0.22, 0], [0.5, 0.07], [0.66, 0.2], [0.62, 0.34], [0.42, 0.47], [0.2, 0.54], [0, 0.57]]
	}, STEM = { round: 0.3, oval: 0.24, tiered: 0.26, spread: 0.52 }, ORDER = ['oval', 'round', 'tiered', 'spread', 'round', 'oval', 'spread', 'tiered'];
	Object.keys(CLIP).forEach(function (k) { var f = Math.sqrt(0.76 / face(CLIP[k])); CLIP[k] = CLIP[k].map(function (q) { return [q[0] * f, q[1] * f]; }); CLIP[k].w = Math.max.apply(null, CLIP[k].map(function (q) { return q[0] * 2; })); CLIP[k].h = CLIP[k][CLIP[k].length - 1][1]; STEM[k] *= f; });

	/* one tree, its foot at `at`, its crown covering k * k * 0.76 from the front. Gives its height */
	function tree(S, b, t, k, at) {
		var T = S.T, r = t.rec, die = S.dice(r.id), P = CLIP[t.shape], h = P.h, stem = STEM[t.shape], small = k < t.r * 0.19, sides = t.low ? 5 : small ? 7 : k > t.r * 0.36 ? 12 : 9, bark = S.c('c4', 'dark'), dead = !(r.size > 0), known = r.up != null || r.down != null, up = Math.max(0, Math.min(1, r.up || 0)), down = Math.max(0, Math.min(1, r.down || 0)), turn = die() * TAU, top = stem + h;
		function put(g, o) { o.at = at; o.scale = k; o.turn = [0, turn, 0]; b.add(g, o); }
		if (small) P = P.filter(function (q, i) { return i % 2 === 0 || P.length > 9 || i === P.length - 1; });
		if (t.low) P = [P[0], [wide(CLIP[t.shape], h * 0.4), h * 0.4], [0, h]];
		if (small || t.low) { var even2 = Math.sqrt(0.76 / face(P)); P = P.map(function (q) { return [q[0] * even2, q[1] * even2]; }); h = P[P.length - 1][1]; top = stem + h; }
		var foot = [[0.085, 0], [0.055, stem * 0.45], [0.06, stem + 0.12]]; if (!t.low) put(turned(T, foot, small ? 4 : 6), { col: bark, top: S.c('c4', 'deep') });
		if (t.shape === 'spread' && !small && !t.low) [0.4, 2.5, 4.6].forEach(function (a) { limb(b, [0, stem * 0.52, 0], [Math.sin(a) * 0.3, stem + 0.1, Math.cos(a) * 0.3], 0.036, 0.024, bark); });
		function limb(b2, p, q, r0, r1, col) { var V = new T.Vector3(q[0] - p[0], q[1] - p[1], q[2] - p[2]), E = new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), V.clone().normalize())), c = Math.cos(turn), s = Math.sin(turn); b2.drum(r0, r1, V.length(), { sides: 4, scale: k, at: [at[0] + (p[0] * c + p[2] * s) * k, at[1] + p[1] * k, at[2] + (p[2] * c - p[0] * s) * k], turn: [E.x, E.y, E.z], col: col }); }
		function crown(y0, y1, col, lit, fat, rough) { var q = part(P, y0, y1).map(function (c) { return [c[0] * fat, c[1] + stem]; }); if (y0 > 0) q.unshift([wide(P, y0) * 0.9, y0 + stem]); if (y1 < h) q.push([0, y1 + stem]); put(turned(T, q, sides, true, t.low ? 0 : 0.03, die), { col: col, top: lit, rough: rough }); }
		if (!dead) {
			var cut = h * (1 - up), body = known ? S.c('c4', 'base').lerp(S.c('gold'), 0.1) : S.c('c4').lerp(S.c('gold'), 0.6), foil = known ? S.c('gold') : S.c('gold').lerp(S.c('cream'), 0.35);
			if (up < 1) crown(0, cut, known ? S.c('c4', 'base').lerp(S.c('c4', 'deep'), 0.6) : body, body.clone().lerp(foil, known ? 0.2 : 0.6), 1, known ? 0.07 : 0.02);
			if (up > 0) crown(cut, h, S.night ? S.c('c3').lerp(S.c('gold'), 0.1) : S.c('leaf').lerp(S.c('c3'), 0.4), S.night ? S.c('c3').lerp(S.c('gold'), 0.36) : S.c('leaf').lerp(S.c('gold'), 0.24), 1.035, 0.06);
		}
		/* what it fell by: bare wood in the shape the crown had, as high over what is left as the share that went */
		if (down > 0 || dead) {
			var lost = dead ? h : h * Math.min(1.2, down / Math.max(0.02, 1 - down)), y0 = dead ? stem : top, wood = S.c('c4', 'deep').lerp(S.c('c4', 'lit'), S.night ? 0.5 : 0.15), full = Math.max(lost, h * 0.2), i;
			limb(b, [0, y0 - 0.06, 0], [0, y0 + full, 0], 0.03, 0.012, wood);
			for (i = 0; i < (t.low ? 2 : 6); i++) { var a = i * 2.4, f = 0.1 + i * 0.11, l = wide(CLIP[t.shape], h * 0.55) * (dead ? 0.95 : 0.62) * (1 - f * 0.6); limb(b, [0, y0 + full * f, 0], [Math.sin(a) * l, y0 + full * Math.min(0.98, f + 0.38), Math.cos(a) * l], 0.022, 0.01, wood); }
			top = y0 + full;
		}
		return top * k;
	}

	Models.investments = function (S, o) {
		var T = S.T, r = o.r || 3, isle = ground(S, { tone: 'c4', r: r, seed: o.seed || 'orchard11' }), recs = sorted(o.recs), n = recs.length, out = new T.Group(), things = {}, b = S.build(), die = S.dice('garden'), aisle = 0.075 * r, rows = [], memo = {};
		out.name = 'investments'; out.add(isle.node);
		/* how far the ground goes to one side at a depth */
		function side(z, s) { var key = Math.round(z / r * 60) + '|' + s; if (memo[key] === undefined) { var x = 0; while (x < r * 1.3 && Math.hypot(x, z) < isle.edge(Math.atan2(z, s * x)) * 0.9) x += r * 0.02; memo[key] = x; } return memo[key]; }
		var back = -isle.edge(-PI / 2) * 0.82, front = isle.edge(PI / 2) * 0.64;
		function curve(z, x) { return z * (1 - 0.2 * (x / r) * (x / r)); }
		var list = recs.map(function (rec, i) { var shape = i ? ORDER[Math.floor((i - 1) / 2) % ORDER.length] : 'round'; return { rec: rec, i: i, shape: shape, s: Math.max(rec.size || 0, 0.055), low: n > OWN && i >= OWN - 8 }; }); list.forEach(function (t) { t.w = CLIP[t.shape].w * t.s; });

		/* rows from the back, the great ones first, each side of the path filled in turn. True if they all fit when the largest is D wide */
		function lay(D, keep) {
			var i = 0, z = back, was = 0, row = 0, cap = n > 14 ? [3, 5, 8] : n > 7 ? [3, 4, 6] : n > 3 ? [3, 4] : [3]; rows = [];
			while (i < n) {
				var deep = list[i].w * D, sum = [0, 0], got = [[], []], mid = null, L; z = row ? z + (was + deep) * 0.48 : z + deep * 0.36; if (z > front) return false;
				L = [side(z, -1), side(z, 1)]; if (row === 0) { mid = list[i++]; sum = [mid.w * D * 0.56, mid.w * D * 0.56]; } else sum = [aisle, aisle];
				for (; i < n && got[0].length + got[1].length + (mid ? 1 : 0) < (cap[row] || 99); i++) { var w = list[i].w * D * 1.1, s = L[0] - sum[0] >= L[1] - sum[1] ? 0 : 1; if (sum[s] + w > L[s]) s = 1 - s; if (sum[s] + w > L[s]) break; sum[s] += w; got[s].push(list[i]); }
				if (!mid && !got[0].length && !got[1].length) return false;
				rows.push({ z: z, deep: deep, L: L, got: got, mid: mid, sum: sum }); was = deep; row++;
			}
			return true;
		}
		var D = n ? most(0.05 * r, r * (n === 1 ? 0.88 : n < 7 ? 0.64 : 0.62), function (d) { return lay(d); }) : 0.5 * r; lay(D);
		/* what room is left over goes between the rows, and between the trees of a row */
		var last = rows[rows.length - 1], loose = last ? Math.max(0, front - last.z) : 0;
		rows.forEach(function (w, i) {
			w.z += rows.length > 1 ? loose * i / (rows.length - 1) * 0.92 : loose * 0.14;
			if (w.mid) { w.mid.x = 0; w.mid.z = w.z; }
			[0, 1].forEach(function (s) { /* the row before the great tree has its tall ones outside, so that it is framed and not hidden; the rows after it take turns */ if (i % 2) w.got[s].reverse(); var g = w.got[s], x = w.mid ? w.mid.w * D * 0.56 : aisle, shy = i && i % 2 === 0 && g.length ? Math.min(Math.max(0, w.L[s] * 0.98 - w.sum[s]) * 0.6, g[0].w * D * 0.55) : 0, gap = g.length ? Math.min((w.L[s] * 0.98 - w.sum[s] - shy) / g.length, D * (n < 8 ? 0.5 : 0.2)) : 0; /* every other row stands a little further out, so that its trees look through the gaps of the row before */ x += shy; g.forEach(function (t) { x += gap * 0.5 + t.w * D * 0.55; t.x = (s ? 1 : -1) * x; t.z = curve(w.z, x); x += gap * 0.5 + t.w * D * 0.55; }); w.sum[s] = x; });
		});

		/* each row stands in its own bed of turned earth; the pale ground between them is where you walk */
		var soil = S.c('c4', 'lit').lerp(S.c('c4', 'pale'), 0.35), kerb = S.c('c4', 'pale').lerp(S.c('c4', 'wash'), 0.5);
		rows.forEach(function (w, i) {
			var half = Math.max(0.03 * r, Math.min(0.085 * r, w.deep * 0.24));
			[0, 1].forEach(function (s) {
				if (!w.got[s].length && !w.mid) return; var x0 = w.mid ? 0 : aisle * 1.1, x1 = Math.min(w.sum[s] + 0.01 * r, w.L[s]), m = 7, A = [], B = [], q; if (w.mid && !w.got[s].length) x1 = w.mid.w * D * 0.4;
				for (q = 0; q <= m; q++) { var x = x0 + (x1 - x0) * q / m, e = half * (q === m ? 0.55 : 1), z = curve(w.z, x); A.push([(s ? 1 : -1) * x, z - e]); B.push([(s ? 1 : -1) * x, z + e]); }
				b.add(strip(T, A, B, -0.01 * r, 0.008 * r), { col: soil, rough: 0.025 });
			});
		});
		/* the path from the gate to the great tree: flagstones, no two the same */
		var gz = isle.edge(PI / 2) * 0.83, end = rows.length ? rows[0].z + (rows[0].mid ? rows[0].mid.w * D * 0.3 : 0) : back, z = gz + 0.03 * r, step; for (; z > end; z -= step) { step = r * (0.085 + die() * 0.03); b.box(aisle * (1.36 + die() * 0.3), 0.013 * r, step * 0.8, { at: [(die() - 0.5) * aisle * 0.22, 0, z - step / 2], turn: [0, (die() - 0.5) * 0.12, 0], col: kerb, rough: 0.03 }); }
		/* with few trees there is room for a low clipped hedge along the walk */
		if (n < 8 && gz - end > 0.4 * r) [-1, 1].forEach(function (s) { var h0 = gz - 0.2 * r, h1 = end + 0.09 * r, cutAt = rows.length > 1 ? rows[1].z : null, runs = cutAt === null ? [[h1, h0]] : [[h1, cutAt - 0.1 * r], [cutAt + 0.1 * r, h0]]; runs.forEach(function (q) { if (q[1] - q[0] < 0.12 * r) return; b.box(0.055 * r, 0.05 * r, q[1] - q[0], { at: [s * aisle * 1.35, 0, (q[0] + q[1]) / 2], col: S.c('c4', 'deep').lerp(S.c('c4'), 0.5), top: S.c('c4').lerp(S.c('gold'), 0.3) }); [q[0], q[1]].forEach(function (e2) { b.add(new T.IcosahedronGeometry(0.042 * r, 1), { at: [s * aisle * 1.35, 0.062 * r, e2], col: S.c('c4'), top: S.c('c4').lerp(S.c('gold'), 0.4) }); }); }); });
		/* the wall round the back, cream with a coping, and a finial at each end */
		var A = [], B = [], Ac = [], Bc = [], a, i, wh = 0.13 * r; for (i = 0; i <= 12; i++) { a = -PI / 2 - 1.36 + 2.72 * i / 12; var e = isle.edge(a), c = Math.cos(a), sn = Math.sin(a); A.push([c * e * 0.925, sn * e * 0.925]); B.push([c * e * 0.885, sn * e * 0.885]); Ac.push([c * e * 0.937, sn * e * 0.937]); Bc.push([c * e * 0.873, sn * e * 0.873]); }
		b.add(strip(T, A, B, -0.02 * r, wh), { col: S.c('cream').lerp(S.c('c4', 'pale'), 0.35), top: S.c('cream') }).add(strip(T, Ac, Bc, wh, wh + 0.022 * r), { col: S.c('c4', 'base') });
		[0, 12].forEach(function (q) { var m = [(A[q][0] + B[q][0]) / 2, (A[q][1] + B[q][1]) / 2]; b.box(0.062 * r, wh * 1.3, 0.062 * r, { at: [m[0], 0, m[1]], col: S.c('cream') }).drum(0.052 * r, 0, 0.055 * r, { at: [m[0], wh * 1.3, m[1]], sides: 4, turn: [0, PI / 4, 0], col: S.c('c4', 'base') }); });
		/* the gate: two posts and a small tiled roof you walk in under, a lamp in it */
		var gw = aisle * 1.08, gh = 0.15 * r, gd = 0.038 * r; [-1, 1].forEach(function (s) { [-1, 1].forEach(function (d) { b.box(0.024 * r, gh, 0.024 * r, { at: [s * gw, 0, gz + d * gd], col: S.c('cream') }); }); b.box(0.018 * r, 0.05 * r, gd * 2, { at: [s * gw, 0.03 * r, gz], col: S.c('c4', 'base') }).box(0.03 * r, 0.018 * r, gd * 2.5, { at: [s * gw, gh, gz], col: S.c('c4', 'deep') }); });
		b.roof(gw * 2.9, 0.104 * r, gd * 3.1, { at: [0, gh + 0.012 * r, gz], col: S.c('c4', 'base'), top: S.c('c4', 'base').lerp(S.c('gold'), 0.35) }).roof(gw * 1.9, 0.068 * r, gd * 3.2, { at: [0, gh + 0.012 * r, gz], col: S.c('cream') });
		b.box(0.026 * r, 0.036 * r, 0.026 * r, { at: [0, gh - 0.03 * r, gz + gd], col: S.c('gold'), glow: true });
		/* a bench by the gate, and two low lamps on the walk */
		var ba = PI * 0.635, bx = Math.cos(ba) * isle.edge(ba) * 0.83, bz = Math.sin(ba) * isle.edge(ba) * 0.83, oak = S.c('c4', 'base'), by = 0.05 * r; function plank(w, h, d, x, y, z0) { b.box(w, h, d, { at: [bx + x * Math.cos(0.3) + z0 * Math.sin(0.3), y, bz - x * Math.sin(0.3) + z0 * Math.cos(0.3)], turn: [0, 0.3, 0], col: oak, top: S.c('c4', 'lit') }); }
		plank(0.17 * r, 0.013 * r, 0.055 * r, 0, by, 0); plank(0.17 * r, 0.034 * r, 0.012 * r, 0, by + 0.028 * r, -0.03 * r); [-1, 1].forEach(function (s) { plank(0.014 * r, by, 0.05 * r, s * 0.07 * r, 0, 0); plank(0.012 * r, 0.05 * r, 0.012 * r, s * 0.07 * r, by, -0.03 * r); });
		[-1, 1].forEach(function (s) { var lx = s * 0.2 * r, lz = gz * 0.99; b.drum(0.008 * r, 0.006 * r, 0.085 * r, { at: [lx, 0, lz], sides: 4, col: S.c('ink') }).box(0.026 * r, 0.032 * r, 0.026 * r, { at: [lx, 0.085 * r, lz], col: S.c('gold'), glow: true }).drum(0.026 * r, 0, 0.018 * r, { at: [lx, 0.117 * r, lz], sides: 4, turn: [0, PI / 4, 0], col: S.c('ink') }); });
		/* a ladder against the great tree, for whoever picks */
		if (rows.length && list[0].w * D > 0.3 * r) (function () {
			var t = list[0], k = D * t.s, foot = [0.24 * k, 0, t.z + 0.86 * k], head = [0.2 * k, (STEM.round + CLIP.round.h * 0.42) * k, t.z + 0.47 * k], hgt = head[1], tip = Math.atan2(foot[2] - head[2], hgt), len = Math.hypot(hgt, foot[2] - head[2]), q, col = S.c('c4', 'lit').lerp(S.c('cream'), 0.35);
			[-1, 1].forEach(function (s) { b.box(0.022 * k, len, 0.022 * k, { at: [foot[0] + s * 0.06 * k, 0, foot[2]], turn: [-tip, 0, 0], col: col }); });
			for (q = 1; q < 6; q++) b.box(0.12 * k, 0.014 * k, 0.014 * k, { at: [foot[0], hgt * q / 6, foot[2] - (foot[2] - head[2]) * q / 6], col: col });
		})();
		out.add(b.done('garden'));

		var bed = S.build(), any = []; list.forEach(function (t) {
			var k = D * t.s, own = t.low ? bed : S.build(), h; t.r = r; h = tree(S, own, t, k, t.low ? [t.x, 0.008 * r, t.z] : [0, 0, 0]); things[t.rec.id] = { at: [t.x, 0.008 * r, t.z], h: h, r: t.w * D / 2, node: null };
			if (t.low) return any.push(t.rec.id); var g = own.done(t.rec.id); g.position.set(t.x, 0.008 * r, t.z); things[t.rec.id].node = g; out.add(g);
		});
		if (any.length) { var low = bed.done('bed'); out.add(low); any.forEach(function (id) { things[id].node = low; things[id].bed = true; }); }
		return { node: out, things: things, isle: isle, unit: D };
	};

	/* ------------------------------------------------------------------ deposits ------------------------------------------------------------------ */

	/* the stretches of time, the soonest first: what 2a's steps were. A stretch with nothing in it is not drawn */
	function stretches(recs, now) {
		var y0 = +now.slice(0, 4), bag = [[], [], [], [], [], []]; recs.forEach(function (r) { var y = r.when ? +String(r.when).slice(0, 4) : null; bag[y === null ? 5 : y <= y0 ? 0 : y === y0 + 1 ? 1 : y === y0 + 2 ? 2 : y <= y0 + 5 ? 3 : 4].push(r); });
		return bag.map(function (b, i) { var ys = b.filter(function (r) { return r.when; }).map(function (r) { return +String(r.when).slice(0, 4); }); return { id: ['now', 'next', 'second', 'soon', 'later', 'none'][i], recs: b, from: ys.length ? Math.min.apply(null, ys) : null, to: ys.length ? Math.max.apply(null, ys) : null }; }).filter(function (b) { return b.recs.length; });
	}
	/* within a month of the documents' day */
	function soon(when, now) { if (!when) return false; var d = (Date.UTC.apply(null, day(when)) - Date.UTC.apply(null, day(now))) / 864e5; return d >= 0 && d <= 31; }
	function day(s) { var p = String(s).slice(0, 10).split('-'); return [+p[0], +p[1] - 1, +p[2]]; }

	var JAR = [[0.24, 0], [0.4, 0.1], [0.5, 0.32], [0.49, 0.54], [0.38, 0.74], [0.29, 0.82]], NECK = 0.82;
	/* one jar, its foot at `at`, k across at its widest. The clay is dark as far up as its term has gone and pale above; one whose term is not known is plain */
	function jar(S, b, t, k, at) {
		var T = S.T, r = t.rec, die = S.dice(r.id), known = r.full != null, full = known ? Math.max(0, Math.min(1, r.full)) : 0, big2 = k / t.r, fine = big2 > (t.many ? 0.085 : 0.06), sides = t.low ? t.few : big2 > 0.1 ? 14 : fine ? 10 : t.many ? 6 : 7, P = t.low ? [JAR[0], [0.5, 0.42], JAR[5]] : fine ? JAR : [JAR[0], JAR[1], JAR[3], JAR[5]], cut = NECK * full, yaw = t.yaw || 0;
		function put(P2, o2) { o2.at = at; o2.scale = k; o2.turn = [0, yaw, 0]; o2.soft = !!P2.length; b.add(P2.length ? turned(T, P2, sides, false, 0, null, true) : P2, o2); }
		function spot(x, y, z) { return [at[0] + (x * Math.cos(yaw) + z * Math.sin(yaw)) * k, at[1] + y * k, at[2] + (z * Math.cos(yaw) - x * Math.sin(yaw)) * k]; }
		var white = new T.Color('#FFFFFF'), clay = S.c('c5', 'base'), glaze = clay.clone().lerp(white, known ? 0.62 : 0.22);
		if (full > 0.01) put(part(P, 0, cut), { col: S.c('c5', 'deep'), top: clay });
		if (full < 0.99) put(part(P, cut, NECK), { col: known ? glaze : clay.clone().lerp(white, 0.14), top: glaze.clone().lerp(white, known ? 0.3 : 0.16) });
		if (known && full > 0.03 && full < 0.97 && !t.low && (fine || !t.many)) { var w = wide(JAR, cut); put([[w * 0.99, cut - 0.022], [w + 0.02, cut], [w * 0.97, cut + 0.022]], { col: S.c('cream') }); }
		/* the lid: cloth tied over the mouth, with a knob to lift it by */
		var top = NECK + 0.24; if (t.low) put([[0.36, NECK - 0.02], [0, top - 0.04]], { col: S.c('cream') });
		else { put([[0.3, NECK - 0.03], [0.375, NECK - 0.02], [0.385, NECK + 0.05]].concat(fine ? [[0.24, NECK + 0.15]] : [], [[0, NECK + 0.18]]), { col: S.c('cream').lerp(clay, 0.12), top: S.c('cream') }); b.drum(0.055, 0.085, 0.085, { at: spot(0, NECK + 0.16, 0), scale: k, sides: fine ? 5 : 3, col: clay }); }
		if (r.lock && !t.low) {
			var on = cut > 0.46, ink = on ? S.c('cream') : S.c('c5', 'dark'), hole = on ? S.c('c5', 'dark') : S.c('cream'), z = 0.5, big = t.s < 0.3 ? 1.25 : 1;
			b.box(0.27 * big, 0.2 * big, 0.09, { at: spot(0, 0.28, z), scale: k, turn: [0, yaw, 0], col: ink }); if (fine || !t.many) b.box(0.045, 0.085, 0.02, { at: spot(0, 0.335, z + 0.05), scale: k, turn: [0, yaw, 0], col: hole });
			b.add(new T.TorusGeometry(0.085 * big, 0.026 * big, 3, fine ? 6 : 4, PI), { at: spot(0, 0.28 + 0.2 * big, z), scale: k, turn: [0, yaw, 0], col: ink });
		}
		if (t.flag) {
			b.add(new T.CylinderGeometry(0.014, 0.02, 0.6, t.many ? 3 : 4, 1, true).translate(0, 0.3, 0), { at: spot(0, top - 0.02, 0), scale: k, col: S.c('c5', 'dark') });
			var F = Faces(T), y1 = top + 0.57, y2 = top + 0.27, mid = (y1 + y2) / 2, q = 0.4; [[0, 0.014], [0, -0.014]].forEach(function (f) { var out = [0, 0, f[1]]; F.quad([0.012, y2, f[1]], [q * 0.55, mid - 0.125, f[1] + 0.03], [q * 0.55, mid + 0.155, f[1] + 0.03], [0.012, y1, f[1]], out); F.tri([q * 0.55, mid - 0.125, f[1] + 0.03], [q, mid + 0.02, f[1]], [q * 0.55, mid + 0.155, f[1] + 0.03], out); }); put(F.done(), { col: S.c('gold'), top: S.c('gold', S.night ? 'base' : 'lit'), glow: true }); top += 0.58;
		}
		return top * k;
	}

	Models.deposits = function (S, o) {
		var T = S.T, r = o.r || 3, now = o.now || '2026-12-02', isle = ground(S, { tone: 'c5', r: r, seed: o.seed || 'terrace0' }), recs = sorted(o.recs), out = new T.Group(), things = {}, b = S.build(), die = S.dice('hill'), w1 = die() * TAU, w2 = die() * TAU, i;
		out.name = 'deposits'; out.add(isle.node);
		var steps = stretches(recs, now), own = 0; recs.forEach(function (rec, q) { rec = { rec: rec, i: q, s: Math.max(rec.size || 0, 0.055), flag: soon(rec.when, now) }; rec.r = r; rec.many = recs.length > OWN; rec.few = recs.length > 80 ? 4 : 5; rec.low = recs.length > OWN && q >= (recs.length > 120 ? 11 : recs.length > 80 ? 20 : OWN - 14) && !(rec.flag && own++ < 4); steps.forEach(function (st) { st.jars = st.jars || []; if (st.recs.indexOf(rec.rec) >= 0) st.jars.push(rec); }); });
		var n = steps.length, N = Math.max(3, n + (n < 5 ? 1 : 0)), rise = r * (N > 5 ? 0.15 : 0.165), f0 = isle.edge(PI / 2) * 0.93, b0 = -isle.edge(-PI / 2) * 0.86, x0 = Math.min(isle.edge(0), isle.edge(PI)) * 0.93, stair = 0.08 * r, room = (f0 - b0) * 0.82, taper = N > 5 ? 0.074 : N > 4 ? 0.09 : 0.12, limit = 1;
		while (steps.length < N) steps.push({ jars: [], recs: [] });

		/* the jars of a step in lines, the biggest first, each line no wider than `wide2`; asked for a number of lines, the most even way to do it */
		function split(jars, J, wide2) { var out2 = [], sum = 1e9; jars.forEach(function (t) { var w = t.s * J * 1.05; if (sum + w > wide2) { out2.push([]); sum = 0; } out2[out2.length - 1].push(t); sum += w; }); return out2; }
		function even(jars, J, wide2) { var L = split(jars, J, wide2).length, lo = wide2 * 0.3, hi = wide2, q; if (L < 2) return split(jars, J, wide2); for (q = 0; q < 12; q++) { var m = (lo + hi) / 2; if (split(jars, J, m).length <= L) hi = m; else lo = m; } return split(jars, J, hi); }
		function roomAt(X, q) { return 2 * (X * 0.88 - (q < N - 1 ? stair * 1.12 : 0)); }
		/* how deep each step must be for its jars when the largest is J across; null if the hill has no room for that */
		function fold(J) {
			var sum = 0, ok = true, plan = steps.map(function (st, q) {
				var X = x0 * (1 - q * taper), big = st.jars.length ? st.jars[0].s * J : 0, roomy = roomAt(X, q) * (limit > 1 ? 0.92 : 0.99), lines = st.jars.length ? split(st.jars, J, roomy) : [], deep = 0; if (big > roomy / 2 || lines.length > limit) ok = false;
				lines.forEach(function (l) { deep += l[0].s * J * (lines.length > 1 ? 1.0 : 1.12); });
				deep = Math.max(deep, st.jars.length ? 0.15 * r : 0.1 * r); sum += deep; return { deep: deep };
			}); plan.sum = sum; return ok && sum <= room ? plan : null;
		}
		function biggest() { return most(0.03 * r, r * (recs.length < 3 ? 0.44 : 0.4), function (j) { return !!fold(j); }); }
		/* one line to a step while that leaves the jars a fair size; more lines only for a crowd */
		var J = biggest(); while (J < 0.145 * r && limit < 6) { limit++; J = Math.max(J, biggest()); } var plan = fold(J) || fold(0.03 * r) || fold(0.001 * r), spare = Math.max(0, room - plan.sum) / N, fz = f0;

		/* the outlines: each step is a bank of earth that follows the hill, its back nearly on the one before; the same slow wave runs through them all, like a rice field's */
		steps.forEach(function (st, q) { st.q = q; st.X = x0 * (1 - q * taper); st.front = fz; st.deep = plan[q].deep + spare; fz -= st.deep; st.y = q * rise; st.back = b0 + q * 0.035 * r; });
		var M = 34;
		function shape(st, grow, m) {
			var c = (st.front + st.back) / 2, Z = (st.front - st.back) / 2, pts = [], q; for (q = 0; q < m; q++) { var a2 = q / m * TAU, wave = 1 + 0.04 * Math.sin(3 * a2 + w1 + st.q * 0.45) + 0.028 * Math.sin(5 * a2 + w2 - st.q * 0.6), cs = Math.cos(a2), sn = Math.sin(a2), sq = Math.pow(Math.pow(Math.abs(cs), 2.35) + Math.pow(Math.abs(sn), 2.35), -1 / 2.35); pts.push([cs * sq * (st.X * wave + grow), c + sn * sq * (Z * (sn > 0 ? 1 + (wave - 1) * Math.min(1, Math.abs(cs) * 2) : wave) + grow)]); } return pts;
		}
		function skin(A2, y0, B2, y1) { var F = Faces(T), m = A2.length, q; for (q = 0; q < m; q++) { var p = A2[q], p2 = A2[(q + 1) % m], u = B2[q], u2 = B2[(q + 1) % m], a3 = (q + 0.5) / m * TAU, out2 = [Math.cos(a3), 0, Math.sin(a3)]; F.quad([p[0], y0, p[1]], [p2[0], y0, p2[1]], [u2[0], y1, u2[1]], [u[0], y1, u[1]], out2); } return F.done(); }
		function flat(A2, y) { var F = Faces(T), m = A2.length, cx = 0, cz = 0, q; A2.forEach(function (p) { cx += p[0] / m; cz += p[1] / m; }); for (q = 0; q < m; q++) F.tri([cx, y, cz], [A2[q][0], y, A2[q][1]], [A2[(q + 1) % m][0], y, A2[(q + 1) % m][1]], [0, 1, 0]); return F.done(); }
		/* how far to the front a step's edge comes at x: read off the outline itself */
		function edgeAt(st, x) { var P = st.poly || (st.poly = st.q ? shape(st, 0, M) : null), best = null, q; if (!P) { var g = 0; while (g < r * 1.4 && Math.hypot(x, g) < isle.edge(Math.atan2(g, x)) * 0.93) g += r * 0.02; return g; } for (q = 0; q < M; q++) { var a3 = P[q], b3 = P[(q + 1) % M]; if ((a3[0] - x) * (b3[0] - x) <= 0 && a3[0] !== b3[0]) { var z = a3[1] + (b3[1] - a3[1]) * (x - a3[0]) / (b3[0] - a3[0]); if (best === null || z > best) best = z; } } return best === null ? (st.front + st.back) / 2 : best; }
		var lip = 0.02 * r, white = new T.Color('#FFFFFF');
		steps.forEach(function (st, q) {
			if (!q) return; var y = st.y, foot = shape(st, 0.022 * r, M), brow = shape(st, 0, M), over = shape(st, 0.014 * r, M), inner = shape(st, -0.03 * r, M);
			b.add(skin(foot, y - rise - 0.004 * r, brow, y - lip), { col: S.c('c5', 'deep').lerp(S.c('c5', 'base'), 0.25), top: S.c('c5', 'base').lerp(S.c('c5', 'lit'), 0.35), rough: 0.05 });
			b.add(skin(over, y - lip, over, y), { col: S.c('c5').lerp(white, 0.55), rough: 0.02 }).add(flat(over, y), { col: S.c('c5').lerp(white, 0.68) }).add(flat(inner, y + 0.003 * r), { col: S.c('c5').lerp(white, q % 2 ? 0.36 : 0.44) });
		});

		/* the way up: cream steps through the middle of every bank, a lamp at the foot of each flight */
		steps.forEach(function (st, q) {
			var up = steps[q + 1]; if (!up) return; var z1 = edgeAt(up, 0) + 0.01 * r, k, F2 = 4, run = 0.034 * r;
			for (k = 0; k < F2; k++) b.box(stair * 1.5, rise * (F2 - k) / F2 * 0.995, run, { at: [0, st.y, z1 + run * (k + 0.4)], col: S.c('cream').lerp(S.c('c5', 'pale'), 0.5), top: S.c('cream') });
			[-1, 1].forEach(function (s) { b.box(0.022 * r, rise * 0.55, run * 4.6, { at: [s * stair * 0.86, st.y, z1 + run * 2], col: S.c('c5', 'lit'), top: S.c('c5', 'pale') }); });
			if (q % 2 === 0) [-1, 1].forEach(function (s) { var lx = s * stair * 0.9, lz = z1 + run * 4.7; b.box(0.03 * r, 0.075 * r, 0.03 * r, { at: [lx, st.y, lz], col: S.c('cream') }).box(0.024 * r, 0.03 * r, 0.024 * r, { at: [lx, st.y + 0.075 * r, lz], col: S.c('gold'), glow: true }).drum(0.03 * r, 0, 0.02 * r, { at: [lx, st.y + 0.105 * r, lz], sides: 4, turn: [0, PI / 4, 0], col: S.c('c5', 'deep') }); });
		});

		/* the pavilion: six posts, a wide roof with a lifted edge, a lamp inside */
		var head = steps[N - 1], px = 0, pz = head.jars.length ? head.back + 0.13 * r : (edgeAt(head, 0) + head.back) / 2 - 0.02 * r, py = head.y, u0 = r * (head.jars.length ? 0.105 : 0.13); b.drum(u0 * 1.25, u0 * 1.2, 0.02 * r, { at: [px, py, pz], sides: 6, turn: [0, PI / 6, 0], col: S.c('cream') });
		for (i = 0; i < 6; i++) { var pa = (i + 0.5) / 6 * TAU; b.drum(0.0115 * r, 0.0095 * r, u0 * 1.5, { at: [px + Math.sin(pa) * u0, py + 0.018 * r, pz + Math.cos(pa) * u0], sides: 5, col: S.c('cream') }); }
		b.add(turned(T, [[u0 * 0.9, u0 * 1.52], [u0 * 1.66, u0 * 1.44], [u0 * 1.6, u0 * 1.52], [u0 * 0.86, u0 * 1.86], [u0 * 0.3, u0 * 2.34], [0, u0 * 2.52]], 6), { at: [px, py + 0.018 * r, pz], turn: [0, PI / 6, 0], col: S.c('c5', 'deep'), top: S.c('c5', 'base') });
		b.add(new T.IcosahedronGeometry(u0 * 0.13, 0), { at: [px, py + u0 * 2.62, pz], col: S.c('gold'), glow: true }).drum(u0 * 0.2, u0 * 0.24, u0 * 0.42, { at: [px, py + 0.02 * r + u0 * 0.7, pz], sides: 6, col: S.c('gold'), glow: true });

		/* the jars. In a line the biggest go beside the way up and the rest away from it, a line of small ones in front of a line of big ones; of a few ways to stand, the one that hides the least */
		var bed = S.build(), any = [], stood = [];
		steps.forEach(function (st, q) {
			var inner = q < N - 1 ? stair * 1.12 : 0, sizes = even(st.jars, J, roomAt(st.X, q) * (limit > 1 ? 0.92 : 0.99)); var used = sizes.reduce(function (a2, l) { return a2 + (l[0] ? l[0].s * J : 0); }, 0), air = (st.deep - used) / (sizes.length + 1), back2 = st.deep - air;
			sizes.forEach(function (line, li) {
				if (!line.length) return; var d = line[0].s * J, mid = back2 - d / 2; back2 -= d + air; var X = st.X * 0.9, best = null, ways = line.length === 1 ? [0, 1] : [0, 1, 2, 3];
				if (q === N - 1 && line.length % 2 && line.length > 1) inner = 0;
				ways.forEach(function (way) {
					var L2 = [[], []], sum = [inner, inner], src = way > 1 ? line.slice().reverse() : line, cost = 0, set = []; src.forEach(function (t, j) { var s = line.length === 1 ? way : sum[0] === sum[1] ? (way + 0) % 2 : sum[0] < sum[1] ? 0 : 1; L2[s].push(t); sum[s] += t.s * J * 1.05; });
					[0, 1].forEach(function (s) { var g = L2[s], free = Math.max(0, X - sum[s]), gap = Math.min(free / (g.length || 1), J * (st.jars.length < 4 ? 0.3 : 0.16)), x = inner + (g.length < 3 ? gap * 0.4 : 0) + (li % 2 ? Math.min(free * 0.5, g[0] ? g[0].s * J * 0.5 : 0) : 0); g.forEach(function (t) { var w = t.s * J * 1.05 + gap; x += w / 2; var X1 = (s ? 1 : -1) * x, e1 = edgeAt(st, X1), e2 = q < N - 1 ? Math.max(edgeAt(steps[q + 1], X1), e1 - st.deep * 1.25) : e1 - st.deep; set.push({ t: t, x: X1, z: e1 - (e1 - e2) * mid / st.deep }); x += w / 2; }); if (sum[s] > X) cost += (sum[s] - X) * 9; });
					set.forEach(function (p) { p.y = st.y; stood.forEach(function (f) { var f1 = f.y * 0.94 - f.z * 0.35 + f.h * 0.94, foot = p.y * 0.94 - p.z * 0.35, hid = Math.max(0, f1 - foot), dx = (f.w + p.t.s * J) / 2 - Math.abs(f.x - p.x); if (hid > 0 && dx > 0 && f.z > p.z) cost += dx * Math.min(hid, p.t.s * J) * (0.5 + p.t.s); }); });
					cost += way > 1 ? 0.02 * J * J : 0; if (!best || cost < best.cost - 1e-6) best = { cost: cost, set: set };
				});
				best.set.forEach(function (p) { p.t.x = p.x; p.t.z = p.z; p.t.y = st.y + (q ? 0.003 * r : 0); p.t.yaw = p.x / r * 0.35; stood.push({ x: p.x, y: p.y, z: p.z, w: p.t.s * J, h: p.t.s * J * 1.05 }); });
			});
			st.jars.forEach(function (t) {
				var k = J * t.s, at = [t.x, t.y, t.z], to = t.low ? bed : S.build(), h = jar(S, to, t, k, t.low ? at : [0, 0, 0]); things[t.rec.id] = { at: at, h: h, r: k / 2, node: null, step: st.id };
				if (t.low) { any.push(t.rec.id); return; } var g = to.done(t.rec.id); g.position.set(at[0], at[1], at[2]); things[t.rec.id].node = g; out.add(g);
			});
		});
		if (any.length) { var low = bed.done('bed'); out.add(low); any.forEach(function (id) { things[id].node = low; things[id].bed = true; }); }
		/* young rice in the fields, only where no jar stands, and round trees by the pavilion and at the hill's foot */
		var blade = S.c('c5', 'base'), tuft = S.c('c5').lerp(white, 0.3); function clear(x, z, gap) { return stood.every(function (f) { return Math.abs(f.x - x) > f.w / 2 + gap || Math.abs(f.z - z) > f.w / 2 + gap; }); }
		steps.forEach(function (st, q) {
			if (!q || recs.length > 80) return; for (var side = -1; side < 2; side += 2) for (var line = 0; line < 2; line++) for (var j = 0; j < 7; j++) { var x = side * st.X * (0.3 + j * 0.095 + line * 0.045), e1 = edgeAt(st, x), e2 = q < N - 1 ? Math.max(edgeAt(steps[q + 1], x), e1 - st.deep * 1.25) : e1 - st.deep, z = e1 - (e1 - e2) * (line ? 0.72 : 0.36); if (e1 - e2 < 0.1 * r || Math.abs(x) > st.X * 0.88 || !clear(x, z, 0.035 * r)) continue; b.add(new T.ConeGeometry(0.011 * r, (0.045 + die() * 0.02) * r, 3, 1, true).translate(0, 0.022 * r, 0), { at: [x, st.y, z], turn: [(die() - 0.5) * 0.3, die() * 3, (die() - 0.5) * 0.3], col: blade, top: tuft }); }
		});
		function bush(x, y, z, k) { if (recs.length > 80 && y || !clear(x, z, k * 0.4)) return; b.drum(0.07 * k, 0.05 * k, 0.4 * k, { at: [x, y, z], sides: 4, col: S.c('c5', 'dark') }).add(turned(T, [[0.2, 0], [0.42, 0.16], [0.46, 0.42], [0.3, 0.78], [0, 0.96]], 8, true, 0.05, die), { at: [x, y + 0.3 * k, z], scale: k, turn: [0, die() * 3, 0], col: S.c('c5', 'base'), top: S.c('c5').lerp(white, 0.24), rough: 0.05 }); }
		[-1, 1].forEach(function (s) { bush(s * head.X * 0.52, head.y, pz + 0.02 * r, 0.17 * r); bush(s * head.X * 0.74, head.y, pz + 0.045 * r, 0.12 * r); var ga = PI / 2 - s * 1.02, ge = isle.edge(ga) * 0.84; bush(Math.cos(ga) * ge, 0, Math.sin(ga) * ge, 0.2 * r); ga = PI / 2 - s * 1.22; ge = isle.edge(ga) * 0.87; bush(Math.cos(ga) * ge, 0, Math.sin(ga) * ge, 0.14 * r); });
		out.add(b.done('hill'));
		return { node: out, things: things, isle: isle, unit: J, steps: steps.filter(function (st) { return st.recs.length; }).map(function (st) { return { id: st.id, from: st.from, to: st.to, ids: st.recs.map(function (x) { return x.id; }), at: [st.X * 0.8, st.y, edgeAt(st, st.X * 0.8)], y: st.y }; }) };
	};
})();
