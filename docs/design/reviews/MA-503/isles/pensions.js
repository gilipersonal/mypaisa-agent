/* MA-503, the pensions lane: one blue island of places to rest. Each pension is a garden of its own behind its gate, the two largest on stepped mounds at the back, the rest before it and beside it round a pool,
   with a path of stepping stones from the island's edge to every gate. Replaces kept.js's Models.pensions and keeps its contract ({ node, things, r, hooks, isle }); laid out on ten units across its
   half (F = 10) and scaled to the r it is given. What stands there is things/pensions.js's, drawn to its amount by the area of its front.
   The age on a gate is rec.age; without it, the number in rec.tags.when ('until 57') where the record carries its tags; without either the gate has its sun and no number */
(function () {
	'use strict';
	var Models = (window.Models = window.Models || {}), Things = window.Things, Pic = window.Pic, F = 10, PI = Math.PI, LEAST = 0.07, UP = 0.36;
	function mix(a, b, t) { return a + (b - a) * t; }
	function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
	/* the paler steps of blue keep their own hue, so that a blue garden is blue and not grey */
	var STEPS = { lit: [0.74, 0.2], pale: [0.72, 0.54], wash: [0.66, 0.74] };
	function tint(S, step) { var k = STEPS[step], c = S.c('c2'), h = {}; if (!k) return S.c('c2', step); c.getHSL(h, S.T.SRGBColorSpace); return c.setHSL(h.h, Math.max(h.s, 0.7) * k[0] / 0.72, mix(h.l, 1, k[1]), S.T.SRGBColorSpace); }
	function fresh(S, node) {
		var c = new S.T.Color(), h = {}, t = {}; S.c('c2').getHSL(t, S.T.SRGBColorSpace);
		node.traverse(function (o) { var a = o.isMesh && o.geometry.attributes.color, i; if (!a) return; for (i = 0; i < a.count; i++) { c.setRGB(a.getX(i), a.getY(i), a.getZ(i)).getHSL(h, S.T.SRGBColorSpace); if (h.l < 0.34) continue; c.setHSL(t.h, Math.max(h.s, 0.68), h.l, S.T.SRGBColorSpace); a.setXYZ(i, c.r, c.g, c.b); } a.needsUpdate = true; });
	}
	function kindOf(rec) { var t = window.TYPES && window.TYPES.get(rec.id); return { type: rec.type || (t && t.type) || 'workplace_pension', country: rec.country || (t && t.country) }; }
	function ageOf(rec) { var m = rec.age ? [0, rec.age] : /(\d{2})\b/.exec(String((rec.tags || {}).when || '')); return m ? +m[1] : undefined; }
	/* where many stand, a lamp is the one skin's colour, doubled, and not a mesh of its own for each thing */
	function builder(S, lean) { var b = S.build(), add = b.add; if (S.night && lean) b.add = function (g, o) { if (o && o.glow) o = Object.assign({}, o, { glow: false, col: (o.col || S.c('glass')).clone().multiplyScalar(1.9), top: o.top && o.top.clone().multiplyScalar(1.9) }); add(g, o); return b; }; return b; }

	/* A place for each, largest first: none on another, the small before the large, none of the large hidden from the front. All shrink together, on one scale, until all fit.
	   it: [{ s, base, g, wet }]; o: { from, edge(a), pool, gap, n } */
	function settle(it, o) {
		var n = it.length, big = o.from, tries = 0, cs = Math.cos(UP), sn = Math.sin(UP), spots = [], M = n > 40 ? 900 : 620, i, put; for (i = 0; i < M; i++) { var a = i * 2.39996 + 0.3, d = Math.sqrt((i + 0.5) / M); spots.push([Math.sin(a) * d * F * 1.2, Math.cos(a) * d * F * 1.2]); }
		function inside(x, z, m) { return Math.hypot(x, z) + m < o.edge(Math.atan2(x, z)); }
		function apart(x, z, w, d, q) { var dx = Math.abs(x - q.x) - w - q.w, dz = Math.abs(z - q.z) - d - q.d; return dx > 0 && dz > 0 ? Math.hypot(dx, dz) : Math.max(dx, dz); }
		/* how much of the gates is covered, seen from the front and a little round each side; and the side of its fence on which each gate is seen best */
		function covered(put, q, m) {
			var sum = 0; [-0.3, 0, 0.3].forEach(function (y) {
				var c = Math.cos(y), s = Math.sin(y), gx = q.x + m * 0.62 * q.k, gz = q.z + q.d, X = gx * c - gz * s, Z = gx * s + gz * c, half = 0.52 * q.k, most = 0;
				put.forEach(function (e) { if (e === q || e.z - e.d < q.z + q.d - 0.1) return; var ex = e.x * c - e.z * s, ez = e.x * s + (e.z - e.d * 0.4) * c, over = Math.min(X + half, ex + e.w) - Math.max(X - half, ex - e.w); if (over > 0) most = Math.max(most, Math.min(1, over / (2 * half)) * clamp((e.h * cs - (ez - Z) * sn) / (0.72 * q.k * cs), 0, 1)); });
				sum += most / 3;
			}); return sum;
		}
		var first = 0, found = null, least = 1e9, steps = o.n < 8 ? 14 : 0;
		while (tries++ < 70) {
			put = []; var bad = false;
			for (i = 0; i < n && !bad; i++) {
				var q = it[i], k = big * q.s * q.base, w = q.g.w * k / 2, d = q.g.d * k / 2, h = q.g.h * k, best = null, bc = 1e9, want = n === 1 ? -0.1 : mix(-0.44, 0.52, Math.pow(i / (n - 1), 0.75)), air = o.gap * (0.25 + 0.16 * w);
				spots.forEach(function (p) {
					var x = p[0], z = p[1], c, near = 9, j; if (!inside(x - w, z - d, 0.35) || !inside(x + w, z - d, 0.35) || !inside(x - w, z + d, 0.55) || !inside(x + w, z + d, 0.55)) return; if (o.pool && apart(x, z, w, d, o.pool) < 0.1) return;
					c = 0.9 * Math.pow(z / F - want, 2) + (i ? 0.05 * Math.pow(x / F, 2) : 1.1 * Math.pow(x / F + (n === 1 ? 0.12 : 0.26), 2));
					for (j = 0; j < put.length; j++) {
						var e = put[j], g = apart(x, z, w, d, e); if (g < air) return; near = Math.min(near, g); var both = Math.min(x + w, e.x + e.w) - Math.max(x - w, e.x - e.w); if (both <= 0) continue;
						/* what the nearer one covers of the farther; and the farther one's gate, with its age, is never behind it */
						if (z > e.z) { var gx = e.x + e.m * 0.62 * e.k, lean = 0.3 * (z - e.z - e.d), side = Math.min(x + w, gx + 0.5 * e.k + lean) - Math.max(x - w, gx - 0.5 * e.k - lean); if (side > 0) c += 2.6 * Math.min(1, side / (0.9 * e.k)) * clamp(1.15 - (z + d - e.z - e.d) * sn / (h * cs), 0, 1); }
						if (z > e.z) c += 2.4 * both / (2 * e.w) * clamp((h * cs - (z + d) * sn + (e.z + e.d) * sn) / (e.h * cs), 0, 1); else c += 2 * both / (2 * w) * clamp((e.h * cs - (e.z + e.d) * sn + (z + d) * sn) / (h * cs), 0, 1);
					}
					c += 0.5 * Math.exp(-near / 1.1); if (q.wet && o.pool) c -= 0.5 * Math.exp(-Math.hypot(x - o.pool.x, z - o.pool.z) / 4); if (c < bc) { bc = c; best = { x: x, z: z, w: w, d: d, h: h, k: k, m: q.o.look === 1 ? -1 : 1 }; }
				}); if (best) put.push(best); else bad = true;
			}
			if (!bad) {
				if (!steps) return put; if (!first) first = big;
				var score = 1.5 * (1 - big / first); put.forEach(function (q) { var l = covered(put, q, -1), r = covered(put, q, 1); q.m = l < r - 0.02 ? -1 : r < l - 0.02 ? 1 : q.m; q.hid = Math.min(l, r); score += q.hid * (0.4 + 0.6 * q.k / put[0].k); });
				if (score < least) { least = score; found = put; } if (big < first * 0.78 || score < 0.03) break;
			}
			big *= n > 40 ? 0.94 : 0.97;
		}
		return found || put;
	}
	/* a rowing boat, one unit long */
	function boat(S, b, at, turn, k) {
		var X = S.T, L = [[-0.5, 0.11, 0.15], [-0.05, 0.172, 0.12], [0.3, 0.11, 0.145], [0.52, 0.004, 0.19]], low = [], deck = [], i, s; function q(l, a, c, d, e) { l.push(a, c, d, a, d, e); }
		for (i = 0; i < 3; i++) { var A = L[i], B = L[i + 1]; for (s = -1; s < 2; s += 2) { var v = [[A[0] * 0.93, -0.02, s * A[1] * 0.6], [B[0] * 0.93, -0.02, s * B[1] * 0.6], [B[0], B[2], s * B[1]], [A[0], A[2], s * A[1]]]; if (s < 0) v.reverse(); q(low, v[0], v[1], v[2], v[3]); } q(deck, [A[0], A[2] * 0.9, A[1]], [B[0], B[2] * 0.9, B[1]], [B[0], B[2] * 0.9, -B[1]], [A[0], A[2] * 0.9, -A[1]]); }
		var t = L[0]; q(low, [t[0] * 0.93, -0.02, -t[1] * 0.6], [t[0] * 0.93, -0.02, t[1] * 0.6], [t[0], t[2], t[1]], [t[0], t[2], -t[1]]);
		[[low, S.c('c2')], [deck, S.c('sand', 'lit')]].forEach(function (e) { var g = new X.BufferGeometry(); g.setAttribute('position', new X.BufferAttribute(new Float32Array([].concat.apply([], e[0])), 3)); g.computeVertexNormals(); b.add(g, { at: at, turn: [0, turn, 0], scale: [k, k, k], col: e[1] }); });
	}

	Models.pensions = function (S, o) {
		var T = S.T, r = o.r || 5, u = r / F, recs = (o.recs || []).slice().sort(function (a, b) { return b.size - a.size; }), n = recs.length, isle = Models.isle(S, { tone: 'c2', r: r, seed: 'pensions' }), node = new T.Group(), things = {}, die = S.dice('garden'), C = Pic.Paint(S, 'c2'), b = S.build(), p = Pic.Place(S, b), rim = [], i, j;
		node.name = 'pensions'; fresh(S, isle.node); node.add(isle.node); for (i = 0; i < 180; i++) rim.push(isle.edge(PI / 2 - i / 90 * PI) * F / r);
		function edge(a) { a = ((a / (2 * PI)) % 1 + 1) % 1 * 180; var i = Math.floor(a), f = a - i; return mix(rim[i % 180], rim[(i + 1) % 180], f); }
		var few = n < 8, many = n > 40, own = many ? 10 : n, pool = n < 20 ? { x: 4.9, z: 5.5, w: 3.0, d: 2.35 } : null, seen = new Map();
		/* what each one is; of one type no two near each other look alike: another cloth, its gate on the other side */
		var it = recs.map(function (q) { var k = kindOf(q), c = seen.get(k.type) || 0, g = Things.size(S, k.type, {}); seen.set(k.type, c + 1); return { rec: q, type: k.type, wet: k.type === 'sipp', s: Math.max(LEAST, q.size), g: g, base: Math.sqrt(1 / g.face), o: { id: q.id, country: k.country, look: c % 3, age: ageOf(q), lock: q.lock === false ? false : true, hidden: !!o.hidden } }; });
		var put = settle(it, { from: n === 1 ? 7.4 : few ? 6.6 : many ? 3.4 : 4.6, edge: edge, pool: pool, gap: n === 1 ? 1 : few ? 1 : many ? 0.55 : 0.7, n: n });

		/* the ground: each garden on a soft lawn, the two largest on a mound with steps, as the lighthouses stood on their rock */
		var lawn = tint(S, 'wash'), cream = S.c('cream'), stones = [];
		function bed(x, z, w, d, y, h, col, top, seed) { var l = [], N = 18, i; for (i = 0; i < N; i++) { var a = (i + 0.5) / N * 2 * PI, c = Math.cos(a), s = Math.sin(a), k = Math.pow(Math.pow(Math.abs(c), 3) + Math.pow(Math.abs(s), 3), -1 / 3) * (1 + 0.025 * Math.sin(a * 3 + seed)), X = x + c * k * w, Z = z + s * k * d, e = edge(Math.atan2(X, Z)) * 0.955, f = Math.min(1, e / Math.hypot(X, Z)); l.push([X * f, Z * f]); } b.slab(l, h, { at: [0, y, 0], col: col, top: top }); }
		put.forEach(function (q, i) { q.y = 0; if (many || n > 12) return; var m = few ? 0.42 : 0.2; if (i < 2 && few) { var up = i ? 2 : 4, e; for (e = 0; e < up; e++) bed(q.x, q.z + 0.05 + 0.03 * (up - e), q.w + 0.38 + (up - 1 - e) * 0.22, q.d + 0.38 + (up - 1 - e) * 0.26, e * 0.32 - 0.01, 0.33, tint(S, e % 2 ? 'pale' : 'lit'), lawn, e + 1 + i); q.y = up * 0.32; } else { q.y = 0.07; bed(q.x, q.z + 0.05, q.w + m, q.d + m, 0, 0.07, tint(S, 'pale'), lawn, i + 2); } });
		/* the pool: a sandy edge, two blues, a boat at rest, rocks at its far side */
		function rocks(x, z, k, m) { for (var i = 0; i < m; i++) { var a = die() * 6.3, e = k * (1 - i / m * 0.6) * (0.8 + die() * 0.35); b.add(new T.DodecahedronGeometry(1), { at: [x + Math.sin(a) * k * (i ? 0.95 : 0), e * 0.22, z + Math.cos(a) * k * (i ? 0.7 : 0)], scale: [e, e * (0.55 + die() * 0.3), e * 0.85], turn: [die(), die() * 6, die()], col: tint(S, i % 2 ? 'base' : 'deep'), top: tint(S, i % 2 ? 'pale' : 'lit'), rough: 0.06 }); } }
		if (pool) {
			var wet = [], dry = [], N = 18; for (i = 0; i < N; i++) { var a = i / N * 2 * PI, k = 1 + 0.12 * Math.sin(a * 2 + 0.7) + 0.05 * Math.sin(a * 5), X = pool.x + Math.sin(a) * k * 2.6, Z = pool.z - Math.cos(a) * k * 2, e = edge(Math.atan2(X, Z)) * 0.9, f = Math.min(1, e / Math.hypot(X, Z)); wet.push([X * f, Z * f]); X = pool.x + Math.sin(a) * k * 3.05; Z = pool.z - Math.cos(a) * k * 2.45; e = edge(Math.atan2(X, Z)) * 0.95; f = Math.min(1, e / Math.hypot(X, Z)); dry.push([X * f, Z * f]); }
			b.slab(dry, 0.08, { col: S.c('sand', 'pale') }).slab(wet, 0.11, { col: S.c('water', 'lit') }).slab(wet.map(function (v) { return [mix(v[0], pool.x, 0.28), mix(v[1], pool.z, 0.28)]; }), 0.135, { col: S.c('water') }); boat(S, b, [pool.x + 0.3, 0.16, pool.z + 0.1], -0.5, 1.7); rocks(pool.x + 2.5, pool.z - 1.3, 0.5, 4); rocks(pool.x + 1.5, pool.z + 1.3, 0.3, 2);
		}
		/* stepping stones: one way in from the front, and a branch from it to every gate */
		function clash(x, z, m, but) { return put.some(function (q) { return q !== but && Math.abs(x - q.x) < q.w + m && Math.abs(z - q.z) < q.d + m; }) || (pool && Math.pow((x - pool.x) / (3.3 + m), 2) + Math.pow((z - pool.z) / (2.7 + m), 2) < 1); }
		function stone(x, z) { if (Math.hypot(x, z) > edge(Math.atan2(x, z)) * 0.93 || clash(x, z, 0.16) || stones.some(function (q) { return Math.hypot(q[0] - x, q[1] - z) < 0.72; })) return; stones.push([x, z]); b.drum(0.36, 0.32, 0.08, { at: [x, 0, z], scale: [1.2, 1, 0.86], sides: 7, turn: [0, stones.length, 0], col: cream }); }
		if (few && n) {
			var way = [n === 1 ? 0.6 : 0.9, edge(0.1) * 0.92], gates = put.map(function (q, i) { return [q.x + q.m * 0.62 * q.k, q.z + q.d + (i ? 0.65 : 1.05)]; });
			gates.forEach(function (g) { var L = Math.hypot(g[0] - way[0], g[1] - way[1]), c = [mix(g[0], way[0], 0.25), mix(g[1], way[1], 0.72)], N = Math.max(2, Math.round(L / 0.3)), i; for (i = 0; i <= N; i++) { var t = i / N, s = 1 - t; stone(s * s * g[0] + 2 * s * t * c[0] + t * t * way[0], s * s * g[1] + 2 * s * t * c[1] + t * t * way[1]); } });
			/* lanterns beside the way, lit at night */
			var lit = 0; stones.forEach(function (q, i) { if (i % 4 !== 1 || lit > 6) return; [0.75, -0.75].some(function (s) { var x = q[0] + s, z = q[1] + 0.1; if (clash(x, z, 0.3) || Math.hypot(x, z) > edge(Math.atan2(x, z)) * 0.9 || stones.some(function (v) { return Math.hypot(v[0] - x, v[1] - z) < 0.5; })) return false; lit++; p.sub([x, 0, z], 0.4).drum(0.15, 0.13, 0.08, { col: C.line, sides: 6 }).drum(0.1, 0.12, 0.3, { at: [0, 0.08, 0], col: C.gold, sides: 6, glow: true }).drum(0.17, 0.02, 0.15, { at: [0, 0.37, 0], col: C.line, sides: 6 }); return true; }); });
		}
		/* round bushes, rocks and flowers where nothing stands, never before a gate */
		function free(x, z, m) { return !clash(x, z, m) && stones.every(function (q) { return Math.hypot(q[0] - x, q[1] - z) > m + 0.35; }); }
		function bush(x, z, h, tall) { if (tall) p.drum(h * 0.055, h * 0.04, h * 0.5, { at: [x, 0, z], sides: 5, col: C.line }).ball(h * 0.33, { at: [x, h * 0.66, z], scale: [1, 0.95, 1], turn: [die(), die() * 6, 0], col: C.deep, top: tint(S, 'lit'), rough: 0.05 }); else p.ball(h * 0.3, { at: [x, h * 0.16, z], scale: [1.25, 0.85, 1], turn: [0, die() * 6, 0], col: C.deep, top: tint(S, 'lit'), rough: 0.05 }); }
		function before(x, z) { return few && put.some(function (q) { return z > q.z && z < q.z + q.d + 3 && Math.abs(x - q.x) < q.w + 0.3; }); }
		for (i = 0, j = 0; i < 70 && j < (few ? 10 : many ? 4 : 7); i++) { var an = i * 2.39996 + 0.8, far = edge(an) * (0.84 + die() * 0.06), x = Math.sin(an) * far, z = Math.cos(an) * far; if (!free(x, z, 0.55) || before(x, z)) continue; j++; if (j % 3 === 0) rocks(x, z, 0.36 + die() * 0.2, 3); else bush(x, z, 1.5 + die() * 0.7, z < 1 && j % 3 === 1); }
		if (few) for (i = 0, j = 0; i < 90 && j < 7; i++) { x = (die() * 2 - 1) * 8.4; z = (die() * 2 - 1) * 8.4; if (Math.hypot(x, z) > edge(Math.atan2(x, z)) * 0.84 || !free(x, z, 0.4)) continue; j++; for (var m = 0; m < 4; m++) b.add(new T.OctahedronGeometry(0.1), { at: [x + Math.sin(m * 1.9) * 0.24 * (m ? 1 : 0), 0.1 + (m % 2) * 0.06, z + Math.cos(m * 1.9) * 0.2 * (m ? 1 : 0)], col: j % 2 ? cream : C.gold }); }
		var scene = b.done('garden'); scene.scale.setScalar(u); node.add(scene);

		/* the pensions */
		var crowd = null; it.forEach(function (q, i) {
			var w = put[i]; if (!w) return; var mine = i >= own, det = mine ? 0 : n < 4 ? 2 : few ? (i < 3 ? 2 : 1) : n <= 12 ? 1 : n <= 40 ? (i < 9 ? 1 : 0) : i < 4 ? 1 : 0, to = mine ? crowd = crowd || builder(S, true) : builder(S, n > 5), k = w.k * u, turn = -clamp(w.x / F * 0.3, -0.2, 0.2) * (few ? 1 : 0.4), c = Math.cos(turn), s = Math.sin(turn), mx = -(q.g.x0 + q.g.x1) / 2 * k * w.m, mz = -(q.g.z0 + q.g.z1) / 2 * k, off = [c * mx + s * mz, 0, -s * mx + c * mz], at = [w.x * u, w.y * u, w.z * u];
			Things.pour(S, to, q.type, Object.assign({ det: det, side: w.m }, q.o), { at: mine ? [at[0] + off[0], at[1], at[2] + off[2]] : off, turn: turn, k: k, low: det === 0 });
			things[q.rec.id] = { at: at, h: w.h * u, r: w.w * u, node: null }; if (mine) { things[q.rec.id].bed = true; return; }
			var g = Things.done(S, to, q.rec.id); g.position.set(at[0], at[1], at[2]); node.add(g); things[q.rec.id].node = g;
		});
		if (crowd) { var one = Things.done(S, crowd, 'bed'); node.add(one); it.slice(own).forEach(function (q) { if (things[q.rec.id]) things[q.rec.id].node = one; }); }
		/* the headroom today's island has: the camera frames an island by its highest point, and it must stand exactly where it stands today. Nothing is drawn here */
		var room = new T.Object3D(); room.name = 'room'; room.geometry = new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(new Float32Array([0, (recs.length > 1 && recs.every(function (q) { return q.size === 1; }) ? 6.91 : 6.87) * r / 5, 0]), 3)); node.add(room);
		return { node: node, things: things, r: r, hooks: isle.hooks, isle: isle };
	};
})();
