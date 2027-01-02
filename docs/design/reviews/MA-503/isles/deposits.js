/* MA-503: the deposits' island. MA-497's hill of violet terraces, its steps, lamps, pavilion and order unchanged (the soonest lowest and nearest); on it now stands the thing each record is
   (things/deposits.js) instead of one jar for all. Contract: kit/blend.md, "Models".
   - the area a thing's front covers is true to its amount, whatever its shape (Things.fit); how wide and deep it stands follows from its shape, and the hill is laid out by that
   - its gold ring is how far its term has gone, a padlock while it cannot be opened, a flag when it pays within the month; amounts hidden: all one size and in the order of their days; the ring is the term, never an amount, and goes only when the caller says hidden */
(function () {
	'use strict';
	var Models = window.Models = window.Models || {}, Things = window.Things, PI = Math.PI, TAU = PI * 2, OWN = 40;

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
	/* a turned shape from [r, y] rings, foot to top. With `gem` every other ring is set half a step round, so it reads as cut, not as turned on a lathe */
	function turned(T, rings, sides, gem, wob, die) {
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
	/* the island, or a plain slab of the same size while there is none */
	function ground(S, o) {
		if (Models.isle) { var g = Models.isle(S, o); if (!g.edge) { g.edge = function () { return o.r * 0.94; }; } return g; }
		var b = S.build(); b.drum(o.r * 0.35, o.r, o.r * 0.9, { at: [0, -o.r * 0.9, 0], sides: 22, col: S.c(o.tone, 'deep'), top: S.c(o.tone, 'pale') }); return { node: b.done('isle'), r: o.r, hooks: [[0, -o.r * 0.9, 0]], edge: function () { return o.r * 0.97; } };
	}
	function sorted(recs) { return (recs || []).slice().sort(function (a, b) { return (b.size || 0) - (a.size || 0); }); }
	/* amounts hidden: nothing in the order may tell them, so it is the days', then the names' */
	function byDay(a, b) { var x = (a.when || '9999') + a.id, y = (b.when || '9999') + b.id; return x < y ? -1 : x > y ? 1 : 0; }
	/* the biggest number between two that still passes */
	function most(lo, hi, ok) { for (var i = 0; i < 20; i++) { var m = (lo + hi) / 2; if (ok(m)) lo = m; else hi = m; } return lo; }

	/* the stretches of time, the soonest first: what 2a's steps were. A stretch with nothing in it is not drawn */
	function stretches(recs, now) {
		var y0 = +now.slice(0, 4), bag = [[], [], [], [], [], []]; recs.forEach(function (r) { var y = r.when ? +String(r.when).slice(0, 4) : null; bag[y === null ? 5 : y <= y0 ? 0 : y === y0 + 1 ? 1 : y === y0 + 2 ? 2 : y <= y0 + 5 ? 3 : 4].push(r); });
		return bag.map(function (b, i) { var ys = b.filter(function (r) { return r.when; }).map(function (r) { return +String(r.when).slice(0, 4); }); return { id: ['now', 'next', 'second', 'soon', 'later', 'none'][i], recs: b, from: ys.length ? Math.min.apply(null, ys) : null, to: ys.length ? Math.max.apply(null, ys) : null }; }).filter(function (b) { return b.recs.length; });
	}
	/* within a month of the documents' day */
	function soon(when, now) { if (!when) return false; var d = (Date.UTC.apply(null, day(when)) - Date.UTC.apply(null, day(now))) / 864e5; return d >= 0 && d <= 31; }
	function day(s) { var p = String(s).slice(0, 10).split('-'); return [+p[0], +p[1] - 1, +p[2]]; }

	/* what a record is: its own type, else the list's, else the commonest here; and never a type nobody has drawn */
	function typed(rec) { var k = window.TYPES && (window.TYPES.get(rec.id) || window.TYPES.get(String(rec.id).replace(/_\d+$/, ''))) || {}, type = rec.type || k.type; return { type: type && Things.of(type) ? type : 'fixed_deposit', country: rec.country || k.country, form: rec.form || k.form }; }
	/* an umbrella's rim may pass over its neighbour's roof: it needs less ground than it is wide */
	function needs(type) { return type === 'life_policy' || type === 'ulip' ? 0.84 : 1; }
	/* the area the front of the largest covers when the hill's measure is 1 across: what a jar's did */
	var FRONT = 0.8;

	Models.deposits = function (S, o) {
		/* amounts hidden: the page says so by giving every record one size */
		var given = o.recs || [], same = !!o.hidden || given.length > 1 && given.every(function (x) { return x.size === given[0].size; });
		var T = S.T, r = o.r || 3, now = o.now || '2026-12-02', isle = ground(S, { tone: 'c5', r: r, seed: o.seed || 'terrace0' }), recs = same ? given.slice().sort(byDay) : sorted(given), out = new T.Group(), things = {}, b = S.build(), die = S.dice('hill'), w1 = die() * TAU, w2 = die() * TAU, i;
		out.name = 'deposits'; out.add(isle.node);
		var steps = stretches(recs, now), own = 0;
		/* three ways to draw a thing: the largest in full, the rest with fewer corners, and past 40 the smallest in a few triangles each, in one bed. The island stays under 14,000 in all */
		var many = recs.length > OWN, near = many ? (recs.length > 120 ? 11 : recs.length > 80 ? 20 : 26) : recs.length > 34 ? 32 : recs.length, rich = recs.length < 9 ? 8 : Math.max(0, Math.floor((10300 - 290 * near - 35 * (recs.length - near)) / 800));
		recs.forEach(function (rec, q) {
			var y = typed(rec), t = { rec: rec, i: q, s: Math.max(rec.size || 0, 0.055), flag: soon(rec.when, now), type: y.type, look: { country: y.country, form: y.form } }, m; t.low = q >= near && !(t.flag && own++ < 4); t.bed = t.low && many; t.fine = q < rich;
			m = Things.size(S, t.type, t.look); t.k = Math.sqrt(FRONT / m.face) * t.s; t.w = m.w * t.k * needs(t.type); t.d = Math.min(m.d, m.w * 0.8) * t.k; t.h = m.h * t.k; if (t.low) t.k = Math.sqrt(FRONT / Things.size(S, t.type, Object.assign({ low: true }, t.look)).face) * t.s;
			steps.forEach(function (st) { st.jars = st.jars || []; if (st.recs.indexOf(rec) >= 0) st.jars.push(t); });
		});
		var n = steps.length, N = Math.max(3, n + (n < 5 ? 1 : 0)), rise = r * (N > 5 ? 0.15 : 0.165), f0 = isle.edge(PI / 2) * 0.93, b0 = -isle.edge(-PI / 2) * 0.86, x0 = Math.min(isle.edge(0), isle.edge(PI)) * 0.93, stair = 0.08 * r, room = (f0 - b0) * 0.82, taper = N > 5 ? 0.074 : N > 4 ? 0.09 : 0.12, limit = 1;
		while (steps.length < N) steps.push({ jars: [], recs: [] });

		function top(list, k) { return list.reduce(function (a, x) { return Math.max(a, x[k]); }, 0); }
		/* the things of a step in lines, the biggest first, each line no wider than `wide2`; asked for a number of lines, the most even way to do it */
		function split(jars, J, wide2) { var out2 = [], sum = 1e9; jars.forEach(function (t) { var w = t.w * J * 1.05; if (sum + w > wide2) { out2.push([]); sum = 0; } out2[out2.length - 1].push(t); sum += w; }); return out2; }
		function even(jars, J, wide2) { var L = split(jars, J, wide2).length, lo = wide2 * 0.3, hi = wide2, q; if (L < 2) return split(jars, J, wide2); for (q = 0; q < 12; q++) { var m = (lo + hi) / 2; if (split(jars, J, m).length <= L) hi = m; else lo = m; } return split(jars, J, hi); }
		function roomAt(X, q) { return 2 * (X * 0.88 - (q < N - 1 ? stair * 1.12 : 0)); }
		/* how deep each step must be for its things at the measure J; null if the hill has no room for that */
		function fold(J) {
			var sum = 0, ok = true, plan = steps.map(function (st, q) {
				var X = x0 * (1 - q * taper), big = top(st.jars, 'w') * J, roomy = roomAt(X, q) * (limit > 1 ? 0.92 : 0.99), lines = st.jars.length ? split(st.jars, J, roomy) : [], deep = 0; if (big > roomy / 2 || lines.length > limit) ok = false;
				lines.forEach(function (l) { deep += top(l, 'd') * J * (lines.length > 1 ? 1.06 : 1.16); });
				deep = Math.max(deep, st.jars.length ? 0.15 * r : 0.1 * r); sum += deep; return { deep: deep };
			}); plan.sum = sum; return ok && sum <= room ? plan : null;
		}
		function biggest() { return most(0.03 * r, r * (recs.length < 3 ? 0.44 : recs.length < 6 ? 0.4 : 0.34), function (j) { return !!fold(j); }); }
		/* one line to a step while that leaves the things a fair size; more lines only for a crowd */
		var J = biggest(); while (J < (same ? 0.1 : 0.145) * r && limit < 6) { limit++; J = Math.max(J, biggest()); } var plan = fold(J) || fold(0.03 * r) || fold(0.001 * r), spare = Math.max(0, room - plan.sum) / N, fz = f0;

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
		var lip = 0.02 * r, white = new T.Color(1, 1, 1);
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

		/* the things. In a line the biggest go beside the way up and the rest away from it, a line of small ones in front of a line of big ones; of a few ways to stand, the one that hides the least */
		var bed = S.build(), any = [], stood = [];
		function stand(force) {
			var total = 0, all = []; stood = []; steps.forEach(function (st, q) {
			var inner = q < N - 1 ? stair * 1.12 : 0, sizes = even(st.jars, J, roomAt(st.X, q) * (limit > 1 ? 0.92 : 0.99)); var used = sizes.reduce(function (a2, l) { return a2 + top(l, 'd') * J; }, 0), air = (st.deep - used) / (sizes.length + 1), back2 = st.deep - air;
			sizes.forEach(function (line, li) {
				if (!line.length) return; var d = top(line, 'd') * J, mid = back2 - d / 2; back2 -= d + air; var X = st.X * 0.9, best = null, ways = line.length === 1 ? [0, 1] : [0, 1, 2, 3];
				if (q === N - 1 && line.length % 2 && line.length > 1) inner = 0;
				/* few to a step: a side may also stand further out, clear of what stands before it */
				var outs = force[q] !== undefined ? [[force[q], force[q]]] : line.length < 5 ? [[0, 0], [0.5, 0], [0, 0.5], [0.5, 0.5], [1, 0], [0, 1], [1, 0.5], [0.5, 1], [1, 1]] : [[0, 0]], tries = []; ways.forEach(function (way) { outs.forEach(function (sh) { tries.push([way, sh]); }); });
				tries.forEach(function (one) {
					var way = one[0], sh = one[1], L2 = [[], []], sum = [inner, inner], src = way > 1 ? line.slice().reverse() : line, cost = 0, set = []; src.forEach(function (t, j) { var s = line.length === 1 ? way : sum[0] === sum[1] ? (way + 0) % 2 : sum[0] < sum[1] ? 0 : 1; L2[s].push(t); sum[s] += t.w * J * 1.05; });
					[0, 1].forEach(function (s) { var g = L2[s], free = Math.max(0, X - sum[s]), gap = Math.min(free / (g.length || 1), J * (st.jars.length < 4 ? 0.3 : 0.16)), x = inner + (g.length < 3 ? gap * 0.4 : 0) + (li % 2 ? Math.min(free * 0.5, g[0] ? g[0].w * J * 0.5 : 0) : 0), wide = gap * g.length; x += Math.max(0, free - wide) * sh[s] * 0.9; if (g.length) cost += sh[s] * 0.03 * J * J; g.forEach(function (t) { var w = t.w * J * 1.05 + gap; x += w / 2; var X1 = (s ? 1 : -1) * x, e1 = edgeAt(st, X1), e2 = q < N - 1 ? Math.max(edgeAt(steps[q + 1], X1), e1 - st.deep * 1.25) : e1 - st.deep; set.push({ t: t, x: X1, z: e1 - (e1 - e2) * mid / st.deep }); x += w / 2; }); if (sum[s] > X) cost += (sum[s] - X) * 9; });
					set.forEach(function (p) { p.y = st.y; stood.forEach(function (f) { var f1 = f.y * 0.95 - (f.z - f.d / 2) * 0.32 + f.h * 0.95, foot = p.y * 0.95 - p.z * 0.32, hid = Math.max(0, f1 - foot), dx = (f.w * 1.14 + p.t.w * J) / 2 - Math.abs(f.x * 1.06 - p.x); if (hid > 0 && dx > 0 && f.z > p.z) cost += dx * Math.min(hid, p.t.h * J) * (0.5 + p.t.s); }); });
					cost += way > 1 ? 0.02 * J * J : 0; if (!best || cost < best.cost - 1e-6) best = { cost: cost, set: set };
				});
				total += best.cost; best.set.forEach(function (p) { all.push(p); stood.push({ x: p.x, y: p.y, z: p.z, w: p.t.w * J, h: p.t.h * J, d: p.t.d * J }); });
			}); }); return { cost: total, all: all, stood: stood };
		}
		/* a step with one or two things on it may keep them by the way up, half way out or at the edge: whichever leaves the most in sight above */
		var loose = many ? [] : steps.reduce(function (a, st, q) { return st.jars.length && st.jars.length < 3 && q < N - 1 && a.length < 3 ? a.concat(q) : a; }, []), won = null;
		for (i = 0; i < Math.pow(3, loose.length); i++) { var force = {}, left = i; loose.forEach(function (q) { force[q] = left % 3 / 2; left = Math.floor(left / 3); }); var go = stand(force); if (!won || go.cost < won.cost - 1e-6) won = go; }
		stood = won.stood; won.all.forEach(function (p) { p.t.x = p.x; p.t.z = p.z; p.t.y = p.y + (p.y ? 0.003 * r : 0); p.t.yaw = p.x / r * 0.35; });
		steps.forEach(function (st) {
			st.jars.forEach(function (t) {
				var at = [t.x, t.y, t.z], to = t.bed ? bed : S.build(), got = Things.pour(S, to, t.type, Object.assign({ id: t.rec.id, full: o.hidden ? null : t.rec.full, lock: t.rec.lock, soon: t.flag, low: t.low, plain: !t.fine }, t.look), { at: t.bed ? at : [0, 0, 0], turn: t.yaw, k: t.k * J }); things[t.rec.id] = { at: at, h: got.h + (t.flag ? 0.95 * t.k * J : 0), r: t.w * J / 2, node: null, step: st.id };
				if (t.bed) { any.push(t.rec.id); return; } var g = Things.done(S, to, t.rec.id); g.position.set(at[0], at[1], at[2]); things[t.rec.id].node = g; out.add(g);
			});
		});
		if (any.length) { var low = Things.done(S, bed, 'bed'); out.add(low); any.forEach(function (id) { things[id].node = low; things[id].bed = true; }); }
		/* young rice in the fields, only where nothing stands, and round trees by the pavilion and at the hill's foot */
		var blade = S.c('c5', 'base'), tuft = S.c('c5').lerp(white, 0.3); function clear(x, z, gap) { return stood.every(function (f) { return Math.abs(f.x - x) > f.w / 2 + gap || Math.abs(f.z - z) > f.w / 2 + gap; }); }
		steps.forEach(function (st, q) {
			if (!q || recs.length > 80) return; for (var side = -1; side < 2; side += 2) for (var line = 0; line < 2; line++) for (var j = 0; j < 7; j++) { var x = side * st.X * (0.3 + j * 0.095 + line * 0.045), e1 = edgeAt(st, x), e2 = q < N - 1 ? Math.max(edgeAt(steps[q + 1], x), e1 - st.deep * 1.25) : e1 - st.deep, z = e1 - (e1 - e2) * (line ? 0.72 : 0.36); if (e1 - e2 < 0.1 * r || Math.abs(x) > st.X * 0.88 || !clear(x, z, 0.035 * r)) continue; b.add(new T.ConeGeometry(0.011 * r, (0.045 + die() * 0.02) * r, 3, 1, true).translate(0, 0.022 * r, 0), { at: [x, st.y, z], turn: [(die() - 0.5) * 0.3, die() * 3, (die() - 0.5) * 0.3], col: blade, top: tuft }); }
		});
		function bush(x, y, z, k) { if (recs.length > 80 && y || !clear(x, z, k * 0.4)) return; b.drum(0.07 * k, 0.05 * k, 0.4 * k, { at: [x, y, z], sides: 4, col: S.c('c5', 'dark') }).add(turned(T, [[0.2, 0], [0.42, 0.16], [0.46, 0.42], [0.3, 0.78], [0, 0.96]], 8, true, 0.05, die), { at: [x, y + 0.3 * k, z], scale: k, turn: [0, die() * 3, 0], col: S.c('c5', 'base'), top: S.c('c5').lerp(white, 0.24), rough: 0.05 }); }
		[-1, 1].forEach(function (s) { bush(s * head.X * 0.52, head.y, pz + 0.02 * r, 0.17 * r); bush(s * head.X * 0.74, head.y, pz + 0.045 * r, 0.12 * r); var ga = PI / 2 - s * 1.02, ge = isle.edge(ga) * 0.84; bush(Math.cos(ga) * ge, 0, Math.sin(ga) * ge, 0.2 * r); ga = PI / 2 - s * 1.22; ge = isle.edge(ga) * 0.87; bush(Math.cos(ga) * ge, 0, Math.sin(ga) * ge, 0.14 * r); });
		out.add(b.done('hill'));
		/* the headroom today's island has: the camera frames an island by its highest point, and it must stand exactly where it stands today. Nothing is drawn here */
		var room = new T.Object3D(); room.name = 'room'; room.geometry = new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(new Float32Array([0, 5.18 * r / 5, 0]), 3)); out.add(room);
		return { node: out, things: things, isle: isle, unit: J, steps: steps.filter(function (st) { return st.recs.length; }).map(function (st) { return { id: st.id, from: st.from, to: st.to, ids: st.recs.map(function (x) { return x.id; }), at: [st.X * 0.8, st.y, edgeAt(st, st.X * 0.8)], y: st.y }; }) };
	};
})();
