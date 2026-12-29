/* MA-497, option 3a: the ground everything stands on, the stones that are owed, their chains, and Property. Contract: kit/blend.md, "Models" */
(function () {
	'use strict';
	var Models = window.Models = window.Models || {}, PI = Math.PI, TAU = PI * 2;

	/* triangles from loose corners: [[a, b, c], ...] with each corner [x, y, z] */
	function solid(T, tris) {
		var p = new Float32Array(tris.length * 9), i = 0;
		tris.forEach(function (t) { t.forEach(function (v) { p[i++] = v[0]; p[i++] = v[1]; p[i++] = v[2]; }); });
		var g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.computeVertexNormals(); return g;
	}
	/* two rings of corners, the upper first, of any two lengths, both going round the same way: the skin between them */
	function sew(up, low) {
		var out = [], i = 0, j = 0, n = up.length, m = low.length;
		while (i < n || j < m) {
			var a = up[i % n], b = low[j % m], nextUp = i < n && (j >= m || (i + 1) / n <= (j + 1) / m);
			if (nextUp) { out.push([a, up[(i + 1) % n], b]); i++; } else { out.push([a, low[(j + 1) % m], b]); j++; }
		}
		return out;
	}
	function area(pts) { return Math.abs(pts.reduce(function (s, p, i) { var q = pts[(i + 1) % pts.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2); }

	/* An island. o = { tone, r, seed, bare }. Its top covers exactly PI * r * r, is flat at y = 0 and dips a little at the very edge.
	   Gives { node, r, spots(n), hooks, edge(a), inside(x, z, gap), under(x, z), depth }: spots are [x, 0, z] with .r, the room round each, the back first;
	   hooks are [x, y, z], the root first; edge(a) is how far the land goes at an angle (0 is +x, a quarter turn is +z, the front) */
	Models.isle = function (S, o) {
		var T = S.T, tone = o.tone || 'c1', r = o.r || 2, die = S.dice('isle ' + (o.seed === undefined ? tone : o.seed)), b = S.build(), i, k;
		function n(x) { return (die() - 0.5) * 2 * x; }

		/* the outline: a slow wave, a quicker one, and a nick here and there; then scaled so that its area is true */
		var N = 26, w2 = die() * TAU, w3 = die() * TAU, w5 = die() * TAU, plan = [];
		for (i = 0; i < N; i++) { var a = (i + n(0.22)) / N * TAU, d = 1 + 0.055 * Math.sin(2 * a + w2) + 0.045 * Math.sin(3 * a + w3) + 0.03 * Math.sin(5 * a + w5) + n(0.022); plan.push([Math.cos(a) * d, Math.sin(a) * d]); }
		k = r * Math.sqrt(PI / area(plan)); plan = plan.map(function (p) { return [p[0] * k, p[1] * k]; });
		function edge(at) { for (var j = 0; j < N; j++) { var p = plan[j], q = plan[(j + 1) % N], c = Math.cos(at), s = Math.sin(at), ex = q[0] - p[0], ez = q[1] - p[1], den = c * ez - s * ex; if (Math.abs(den) < 1e-9) continue; var t = (p[0] * ez - p[1] * ex) / den, u = (p[0] * s - p[1] * c) / den; if (t > 0 && u >= -1e-6 && u <= 1 + 1e-6) return t; } return r; }
		function ring(f, y, wob) { return plan.map(function (p) { return [p[0] * f, y * r + (wob ? n(wob) * r : 0), p[1] * f]; }); }

		/* the top: flat where things stand, turning down at the rim; a meadow of broad facets, no two quite the same shade */
		function shades(tris, cols, rough, more) { cols.forEach(function (c, j) { var mine = tris.filter(function (t, q) { t.pick = t.pick === undefined ? Math.floor(die() * cols.length) : t.pick; return t.pick === j; }); if (mine.length) b.add(solid(T, mine), Object.assign({ col: c, rough: rough }, more)); }); }
		var ground = S.c(tone, 'pale'), light = S.c(tone, 'wash'), turf = S.c(tone, 'lit'), rim = ring(1, -0.028, 0.004), flat = ring(0.94, 0), heart = [n(0.1) * r, 0, n(0.1) * r];
		function meadow(m, f) { var out = [], i; for (i = 0; i < m; i++) { var at = (i + n(0.3)) / m * TAU, l = edge(at) * f * (1 + n(0.1)); out.push([Math.cos(at) * l, 0, Math.sin(at) * l]); } return out; }
		var in1 = meadow(13, 0.7), in2 = meadow(7, 0.4), top = sew(flat, in1).concat(sew(in1, in2), in2.map(function (p, j) { return [p, in2[(j + 1) % 7], heart]; })).map(function (t) { return [t[0], t[2], t[1]]; });
		b.add(solid(T, sew(flat, rim)), { col: ground.clone().lerp(light, 0.6), rough: 0.012 });
		shades(top, [ground, ground.clone().lerp(turf, 0.16), ground.clone().lerp(light, 0.22)], 0.012);

		/* the lip: turf that hangs over the rock in tongues, a long one here and there, mostly short */
		var fringe = [], tuck = [], tongue = 0;
		plan.forEach(function (p, j) {
			var q = plan[(j + 1) % N], cut = 0.3 + die() * 0.4;
			tongue = tongue > 0.5 ? die() * 0.35 : die(); fringe.push([p[0] * 1.012, -(0.06 + tongue * tongue * 0.15) * r, p[1] * 1.012]);
			fringe.push([(p[0] + (q[0] - p[0]) * cut) * 1.006, -(0.045 + die() * 0.045) * r, (p[1] + (q[1] - p[1]) * cut) * 1.006]);
		});
		fringe.forEach(function (p) { tuck.push([p[0] * 0.9, p[1] + 0.035 * r, p[2] * 0.9]); });
		b.add(solid(T, sew(rim, fringe)), { col: turf.clone().lerp(S.c(tone), 0.12), top: ground, rough: 0.03 });
		b.add(solid(T, sew(fringe, tuck)), { col: S.c(tone, 'deep'), rough: 0.03 });

		/* the rock: broad planes, a seam of paler stone, a step, then drawn down to a root that is off the middle, with a spur or two of its own */
		var root = [n(0.2), n(0.12)], spurs = [], deep = 1 + die() * 0.18, s0 = die() * TAU, dip = die() * TAU;
		for (i = 0; i < 3; i++) spurs.push({ a: s0 + i * 2.1 + n(0.5), d: 0.44 + die() * 0.14, h: 0.14 + die() * 0.2, w: 0.2 + die() * 0.07 });
		var step = [[20, 0.93, 0.05], [15, 0.965, 0.2], [15, 0.9, 0.3], [15, 0.925, 0.335], [13, 0.74, 0.45], [10, 0.56, 0.62], [7, 0.33, 0.8], [5, 0.15, 0.95]], jig = [0, 0.05, 0.05, 0.05, 0.1, 0.12, 0.14, 0.1], wave = [];
		for (i = 0; i < 15; i++) wave.push([n(0.05), n(0.035), (i + n(0.28)) / 15 * TAU, Math.pow(die(), 1.8) * 0.085 - 0.006, n(0.05)]);
		var rings = step.map(function (q, j) {
			var out = [], m = q[0]; for (i = 0; i < m; i++) {
				var band = j > 0 && j < 4, at = band ? wave[i][2] : (i + 0.5 * (j % 2) + n(0.26)) / m * TAU, pull = Math.pow(q[2], 1.6), rad = q[1] * (1 + (band ? wave[i][j === 1 ? 4 : 0] : n(jig[j]))) * edge(at) / r, x = Math.cos(at) * rad + root[0] * pull, z = Math.sin(at) * rad + root[1] * pull, y = (j === 3 ? 0.31 + wave[i][3] : q[2]) * deep + (band ? wave[i][1] : j ? n(0.035) : 0) + (j ? 0.035 * Math.sin(at + dip) : 0);
				if (j > 3) spurs.forEach(function (s) { var dx = x - Math.cos(s.a) * s.d, dz = z - Math.sin(s.a) * s.d; y += s.h * Math.exp(-(dx * dx + dz * dz) / (s.w * s.w)); });
				out.push([x * r, -y * r, z * r]);
			} return out;
		});
		var tip = [root[0] * r * 1.2, -deep * 1.12 * r, root[1] * r * 1.2], last = rings[rings.length - 1], rock = [], base = S.c(tone), dark = S.c(tone, 'dark'), pale = base.clone().lerp(turf, 0.75);
		for (i = 0; i < rings.length; i++) {
			var skin = i < rings.length - 1 ? sew(rings[i], rings[i + 1]) : last.map(function (p, j) { return [p, last[(j + 1) % last.length], tip]; }), low = Math.max(0, i - 2) * 0.065; rock = rock.concat(skin);
			if (i === 2) b.add(solid(T, skin), { col: pale.clone().lerp(ground, 0.08), rough: 0.07 });
			else shades(skin, [base.clone().lerp(dark, low), base.clone().lerp(pale, 0.34).lerp(dark, low), base.clone().lerp(dark, 0.36 + low)], 0.05);
		}

		/* how low the rock comes under a point, for a chain, a root or a loose piece; null outside it */
		function under(x, z) {
			var low = null; rock.forEach(function (t) {
				var A = t[0], B = t[1], C = t[2], den = (B[2] - C[2]) * (A[0] - C[0]) + (C[0] - B[0]) * (A[2] - C[2]); if (Math.abs(den) < 1e-9) return;
				var u = ((B[2] - C[2]) * (x - C[0]) + (C[0] - B[0]) * (z - C[2])) / den, v = ((C[2] - A[2]) * (x - C[0]) + (A[0] - C[0]) * (z - C[2])) / den, q = 1 - u - v;
				if (u < -1e-6 || v < -1e-6 || q < -1e-6) return; var y = u * A[1] + v * B[1] + q * C[1]; if (low === null || y < low) low = y;
			}); return low;
		}

		/* roots: they leave the rock below the turf, curl out and hang */
		for (i = 0; i < 7; i++) {
			var ra = (i + 0.5 + n(0.3)) / 7 * TAU, e = edge(ra) * (0.86 + die() * 0.06), at = [Math.cos(ra) * e, -0.15 * r, Math.sin(ra) * e], len = (0.2 + die() * 0.26) * r, bend = n(0.09) * r, pts = [], q;
			for (q = 0; q <= 4; q++) { var f = q / 4, out = 1 + Math.sin(f * 2.2) * 0.075; pts.push(new T.Vector3(at[0] * out + Math.sin(f * 3) * bend * -Math.sin(ra), at[1] - len * f, at[2] * out + Math.sin(f * 3) * bend * Math.cos(ra))); }
			for (q = 0; q < 4; q++) { var P = pts[q], V = pts[q + 1].clone().sub(P), E = new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), V.clone().normalize())), t0 = 0.013 * r * (1 - q * 0.21); b.drum(t0, t0 * 0.78, V.length() * 1.04, { sides: 4, at: [P.x, P.y, P.z], turn: [E.x, E.y, E.z], col: S.c(tone, 'dark') }); }
		}
		/* loose pieces that never quite fell */
		for (i = 0; i < 5; i++) { var la = s0 + i * 1.35 + n(0.35), ld = (0.5 + die() * 0.42) * r, lx = Math.cos(la) * ld, lz = Math.sin(la) * ld, u = under(lx, lz), ls = (0.032 + die() * 0.04) * r; b.add(new T.IcosahedronGeometry(ls, 0), { at: [lx, (u === null ? -0.4 * r : u) - (0.13 + die() * 0.16) * r, lz], turn: [die() * 3, die() * 3, die() * 3], scale: [1.25, 0.95, 0.8], col: S.c(tone, i % 2 ? 'base' : 'deep'), rough: 0.08 }); }

		/* along the rim: tufts and a few pebbles, low enough to stand in front of anything */
		if (!o.bare) for (i = 0; i < 15; i++) {
			var ga = (i + n(0.4)) / 15 * TAU, ge = edge(ga) * (0.9 + die() * 0.055), gx = Math.cos(ga) * ge, gz = Math.sin(ga) * ge;
			if (i % 5 === 3) b.add(new T.IcosahedronGeometry((0.018 + die() * 0.014) * r, 0), { at: [gx, 0.004 * r, gz], turn: [die() * 3, die() * 3, 0], scale: [1.3, 0.8, 1], col: S.c(tone, 'lit') });
			else for (k = 0; k < 3; k++) b.drum(0.009 * r, 0, (0.04 + die() * 0.03) * r, { sides: 3, at: [gx + (k - 1) * 0.013 * r, -0.012 * r, gz + n(0.008) * r], turn: [n(0.25), die() * 3, (1 - k) * 0.38], col: S.c(tone, 'base'), top: S.c(tone, 'lit') });
		}

		/* where chains hang: the root, then the flanks, front pairs first */
		var hooks = [[tip[0], tip[1] + 0.05 * r, tip[2]]]; [[0.86, 0.3], [-0.86, 0.3], [0.62, 0.62], [-0.62, 0.62], [0.3, 0.8], [-0.3, 0.8], [0.8, -0.35], [-0.8, -0.35], [0.4, -0.78], [-0.4, -0.78]].forEach(function (p) { var h = Math.atan2(p[1], p[0]), l = Math.hypot(p[0], p[1]) * edge(h) * 0.88, x = Math.cos(h) * l, z = Math.sin(h) * l, y = under(x, z); hooks.push([x, (y === null ? -0.2 * r : y) + 0.025 * r, z]); });

		function inside(x, z, gap) { return Math.hypot(x, z) + (gap || 0) <= edge(Math.atan2(z, x)); }
		function spots(count) {
			var out = [], j; for (j = 0; j < count; j++) { var f = count === 1 ? 0 : Math.sqrt((j + 0.5) / count) * 0.84, h = j * 2.39996 + s0, l = f * edge(h); out.push([Math.cos(h) * l, 0, Math.sin(h) * l]); }
			out.forEach(function (p, x) { p.r = count === 1 ? r * 0.8 : r; out.forEach(function (q, y) { if (x !== y) p.r = Math.min(p.r, Math.hypot(p[0] - q[0], p[2] - q[2]) / 2); }); });
			return out.sort(function (p, q) { return p[2] + Math.abs(p[0]) * 0.3 - q[2] - Math.abs(q[0]) * 0.3; });
		}
		return { node: b.done('isle'), r: r, spots: spots, hooks: hooks, edge: edge, inside: inside, under: under, depth: -tip[1] };
	};

	/* What is owed: a rough block whose outline from above covers exactly w * w, half as high as it is wide, with an iron eye on top for its chain.
	   A Group; .h is its height and .eye where the chain's end goes */
	Models.stone = function (S, o) {
		var T = S.T, w = o.w || 1, h = w * 0.5, die = S.dice('stone ' + (o.seed || w.toFixed(3))), b = S.build();
		function n(x) { return (die() - 0.5) * 2 * x; }
		/* eight corners cut off; the plan at its widest is then scaled to w * w */
		function round(cut, f, y, wob) { var c = 0.5 - cut, p = [[0.5, -c], [0.5, c], [c, 0.5], [-c, 0.5], [-0.5, c], [-0.5, -c], [-c, -0.5], [c, -0.5]]; return p.map(function (q) { return [q[0] * f + n(wob), y + n(wob), q[1] * f + n(wob)]; }); }
		var belt = round(0.045, 1, 0.3, 0), k = w / Math.sqrt(area(belt.map(function (p) { return [p[0], p[2]]; }))), foot = round(0.05, 0.97, 0, 0), hip = round(0.06, 0.99, 0.13, 0.007), neck = round(0.05, 0.992, 0.455, 0.005), crown = round(0.07, 0.93, 0.5, 0);
		foot.forEach(function (p) { p[1] = 0; }); crown.forEach(function (p) { p[1] = 0.5; });
		var col = S.c('stone').lerp(S.c('ink'), S.night ? 0.3 : 0), top = col.clone().lerp(new T.Color(S.night ? '#C9D6F2' : '#AEBEDC'), S.night ? 0.3 : 0.42), mid = [n(0.1), 0.5, n(0.1)];
		b.add(solid(T, sew(hip, foot)), { col: col.clone().lerp(S.c('ink'), 0.2), scale: k, rough: 0.05 }).add(solid(T, sew(belt, hip)), { col: col, scale: k, rough: 0.07 }).add(solid(T, sew(neck, belt)), { col: col.clone().lerp(top, 0.25), scale: k, rough: 0.07 }).add(solid(T, sew(crown, neck)), { col: top, scale: k, rough: 0.06 });
		b.add(solid(T, crown.map(function (p, i) { return [mid, crown[(i + 1) % 8], p]; })), { col: top, scale: k, rough: 0.03 });
		/* chisel marks on the faces that are seen, and the eye */
		[[-0.3, 0.33, 0], [0.24, 0.2, 0.3], [0.02, 0.4, -0.2], [-0.12, 0.17, 0.2]].forEach(function (m, i) { b.add(new T.BoxGeometry(0.1 + die() * 0.05, 0.012, 0.012), { at: [m[0] * k, m[1] * k, 0.495 * k], turn: [0, 0, m[2]], scale: k, col: S.c('stone', 'dark') }); b.add(new T.BoxGeometry(0.012, 0.012, 0.1 + die() * 0.05), { at: [(i % 2 ? 0.495 : -0.495) * k, m[1] * k, m[0] * k], turn: [m[2], 0, 0], scale: k, col: S.c('stone', 'dark') }); });
		var iron = S.c('ink').lerp(S.c('stone', 'lit'), S.night ? 0.55 : 0.08);
		b.drum(0.075 * w, 0.06 * w, 0.03 * w, { at: [0, h, 0], sides: 8, col: iron }).add(new T.TorusGeometry(0.05 * w, 0.014 * w, 5, 12), { at: [0, h + 0.055 * w, 0], col: iron, soft: true });
		var g = b.done('stone'); g.node = g; g.h = h; g.w = w; g.eye = [0, h + 0.09 * w, 0]; return g;
	};

	/* A chain that hangs from its own y = 0 down, links * pitch long. A Group; .h is its length */
	Models.chain = function (S, o) {
		var T = S.T, links = Math.max(1, Math.round(o.links || 6)), p = o.pitch || 0.3, b = S.build(), i, iron = S.c('ink').lerp(S.c('stone', 'lit'), S.night ? 0.6 : 0.12);
		var link = new T.TorusGeometry(p * 0.34, p * 0.1, 5, 10).applyMatrix4(new T.Matrix4().makeScale(1, 1.62, 1));
		for (i = 0; i < links; i++) b.add(link, { at: [0, -(i + 0.5) * p, 0], turn: [0, i % 2 ? PI / 2 : 0, 0], col: iron, soft: true });
		var g = b.done('chain'); g.node = g; g.h = links * p; return g;
	};

	/* ---- Property ---- */

	/* a place to build in: at, turned by ry, scaled by s; sub() is a place inside it. Every solid is laid with its own at and turn, as S.build takes them */
	function Place(S, b, m) {
		var T = S.T, p = { m: m || new T.Matrix4() };
		function mat(at, turn, k) { k = k === undefined ? 1 : k; k = Array.isArray(k) ? k : [k, k, k]; turn = turn || [0, 0, 0]; at = at || [0, 0, 0]; return new T.Matrix4().compose(new T.Vector3(at[0], at[1], at[2]), new T.Quaternion().setFromEuler(new T.Euler(turn[0], turn[1], turn[2])), new T.Vector3(k[0], k[1], k[2])); }
		p.sub = function (at, ry, k) { return Place(S, b, p.m.clone().multiply(mat(at, [0, ry || 0, 0], k))); };
		p.add = function (geo, o) { o = o || {}; var g = geo.clone().applyMatrix4(p.m.clone().multiply(mat(o.at, o.turn, o.scale))); b.add(g, { col: o.col, top: o.top, soft: o.soft, glow: o.glow, clear: o.clear, rough: o.rough }); return p; };
		p.box = function (w, h, d, o) { return p.add(new T.BoxGeometry(w, h, d).translate(0, h / 2, 0), o); };
		/* one flat face on a wall, w by h from its foot, two triangles */
		p.face = function (w, h, o) { return p.add(new T.PlaneGeometry(w, h).translate(0, h / 2, 0), o); };
		p.drum = function (r, r2, h, o) { return p.add(new T.CylinderGeometry(r2, r, h, (o && o.sides) || 8).translate(0, h / 2, 0), o); };
		p.ball = function (r, o) { return p.add(new T.IcosahedronGeometry(r, o && o.fine !== undefined ? o.fine : 1), o); };
		/* a flat outline of [x, y] corners, d deep, its back at z = 0: gables, roofs seen end on, steps */
		p.cut = function (pts, d, o) { var s = new T.Shape(pts.map(function (q) { return new T.Vector2(q[0], q[1]); })); return p.add(new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }), o); };
		/* the same lying down: [x, z] corners, h thick from its foot */
		p.lay = function (pts, h, o) { var s = new T.Shape(pts.map(function (q) { return new T.Vector2(q[0], -q[1]); })); return p.add(new T.ExtrudeGeometry(s, { depth: h, bevelEnabled: false }).rotateX(-PI / 2), o); };
		/* a bar from one point to another */
		p.bar = function (a, c, t, o) { var A = new T.Vector3(a[0], a[1], a[2]), V = new T.Vector3(c[0], c[1], c[2]).sub(A), E = new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), V.clone().normalize())); return p.box(t, V.length(), t, Object.assign({}, o, { at: a, turn: [E.x, E.y, E.z] })); };
		return p;
	}

	/* the colours of a home, once for a whole island */
	function Paint(S, tone) {
		var c = { roof: S.c(tone), roof2: S.c(tone).lerp(S.c(tone, 'dark'), 0.3), line: S.c(tone, 'dark'), brick: S.c(tone, 'lit').lerp(S.c(tone), 0.25), lit: S.c(tone, 'lit'), pale: S.c(tone, 'pale'), wash: S.c(tone, 'wash'), wall: S.c('cream'), wall2: S.c('cream').lerp(S.c(tone, 'lit'), 0.24), glass: S.c('glass'), unlit: new S.T.Color(S.night ? '#25345F' : '#22355A'), gold: S.c('gold') };
		c.shade = c.wall.clone().lerp(c.lit, 0.42); return c;
	}

	/* a window on the wall behind it: x, y is the middle of its foot. A frame, a pane, bars, a sill */
	function pane(p, C, x, y, w, h, o) {
		o = o || {}; var f = o.frame === undefined ? 0.055 : o.frame, i, on = o.on === undefined || o.on;
		if (f) p.box(w + f * 2, h + f * 2, 0.05, { at: [x, y - f, 0.015], col: o.col || C.line });
		p.face(w, h, { at: [x, y, 0.05], col: on ? C.glass : C.unlit, glow: on });
		for (i = 1; i < (o.cols || 1); i++) p.face(0.04, h, { at: [x - w / 2 + w * i / o.cols, y, 0.062], col: C.wall });
		if (o.bar) p.face(w, 0.04, { at: [x, y + h * o.bar, 0.062], col: C.wall });
		if (o.sill !== 0) p.box(w + 0.24, 0.07, 0.17, { at: [x, y - 0.12, 0.05], col: C.wash });
		if (o.shut) [-1, 1].forEach(function (q) { p.box(w * 0.36, h + 0.06, 0.05, { at: [x + q * (w * 0.68 + 0.05), y - 0.03, 0.03], col: C.roof }); });
	}
	/* a roof of two slopes over a w by d block, its ridge along z: gables in the wall's colour, the slopes hanging over them, courses of tiles, a ridge */
	function gable(p, C, w, h, d, o) {
		o = o || {}; var over = o.over === undefined ? 0.2 : o.over, end = o.end === undefined ? 0.16 : o.end, t = o.t || 0.13, k = h / (w / 2), X = w / 2 + over, y0 = -over * k, i, rows = o.rows === undefined ? 4 : o.rows, len = d + end * 2, up = t * Math.sqrt(1 + k * k), a = Math.atan(k), L = Math.hypot(X, h - y0);
		p.cut([[-w / 2, 0], [w / 2, 0], [0, h]], d, { at: [0, 0, -d / 2], col: o.wall || C.wall });
		p.cut([[-X, y0], [0, h], [X, y0], [X, y0 + up], [0, h + up], [-X, y0 + up]], len, { at: [0, 0, -len / 2], col: o.col || C.roof });
		if (o.trim !== 0) [-1, 1].forEach(function (q) { p.cut([[-X - 0.02, y0 - 0.05], [0, h - 0.05], [X + 0.02, y0 - 0.05], [X + 0.02, y0 + up + 0.02], [0, h + up + 0.03], [-X - 0.02, y0 + up + 0.02]], 0.06, { at: [0, 0, q * len / 2 - 0.03], col: o.edge || C.line }); });
		for (i = 1; i < rows; i++) [-1, 1].forEach(function (q) { var f = i / rows; p.box(0.05, 0.035, len - 0.04, { at: [q * X * (1 - f), y0 + (h - y0) * f + up - 0.012, 0], turn: [0, 0, -q * a], col: C.roof2 }); });
		if (rows) p.box(0.16, 0.09, len + 0.04, { at: [0, h + up - 0.05, 0], col: C.line });
	}
	function pot(p, C, x, y, z) { p.drum(0.085, 0.07, 0.24, { at: [x, y, z], col: C.line, sides: 7 }); }

	/* a garden tree: a trunk that forks and a crown of a few faceted clouds, paler towards the sun */
	function tree(p, C, h, die, tint) {
		var k = h / 3; p = p.sub([0, 0, 0], die() * 6, k); var a = C.roof2.clone().lerp(C.roof, tint), c = tint < 0.5 ? C.roof.clone().lerp(C.lit, 0.45 + tint) : C.lit.clone().lerp(C.pale, tint * 0.4);
		p.drum(0.16, 0.09, 1.5, { col: C.line, sides: 6 }).bar([0, 0.95, 0], [0.42, 1.6, 0.1], 0.09, { col: C.line }).bar([0, 0.8, 0], [-0.4, 1.5, -0.06], 0.08, { col: C.line });
		[[0, 2.15, 0, 0.8], [0.62, 1.78, 0.12, 0.52], [-0.6, 1.72, 0.06, 0.56], [0.08, 1.7, -0.52, 0.5], [0.05, 1.68, 0.5, 0.46]].forEach(function (q, i) { p.ball(q[3] * (0.94 + die() * 0.14), { at: [q[0], q[1], q[2]], turn: [die() * 3, die() * 3, 0], scale: [1, 0.88, 1], col: a, top: c, rough: 0.04 }); if (i > 3) return; });
	}
	function bush(p, C, x, z, w, die) { p.ball(w, { at: [x, w * 0.45, z], turn: [0, die() * 6, 0], scale: [1.15, 0.8, 1], fine: w > 0.24 ? 1 : 0, col: C.roof, top: C.lit, rough: 0.05 }); }
	function pickets(p, C, a, c) {
		var L = Math.hypot(c[0] - a[0], c[1] - a[1]), n = Math.max(2, Math.round(L / 0.27)), q = p.sub([a[0], 0, a[1]], -Math.atan2(c[1] - a[1], c[0] - a[0])), i;
		for (i = 0; i <= n; i++) q.cut([[-0.055, 0], [0.055, 0], [0.055, 0.44], [0, 0.54], [-0.055, 0.44]], 0.04, { at: [i / n * L, 0.02, 0], col: C.wall });
		q.box(L, 0.05, 0.03, { at: [L / 2, 0.16, -0.02], col: C.shade }).box(L, 0.05, 0.03, { at: [L / 2, 0.34, -0.02], col: C.shade });
	}

	/* Each form is drawn once, in storeys, for a plot of 6.4 by 4.7: it returns its height. b's place is the middle of the plot, front to +z */
	var PLOT = [6.4, 4.7], FORM = {};

	FORM.house = function (p, C, S, die) {
		var H = 2.6, w;
		/* the long wing, its ridge from left to right */
		w = p.sub([0.75, 0, -0.35]); w.box(3.5, H, 2.4, { col: C.wall, top: C.wall }); w.box(3.58, 0.2, 2.48, { col: C.shade });
		gable(w.sub([0, H, 0], PI / 2), C, 2.4, 1.5, 3.5, { rows: 5 });
		/* the front gable, a little higher and a step forward */
		var g = p.sub([-1.3, 0, 0.08]); g.box(2.15, H + 0.1, 3.0, { col: C.wall }); g.box(2.23, 0.2, 3.08, { col: C.shade });
		gable(g.sub([0, H + 0.1, 0]), C, 2.15, 1.95, 3.0, { rows: 6, end: 0.24 });
		var f = g.sub([0, 0, 1.5]);
		f.add(new S.T.CylinderGeometry(0.26, 0.26, 0.08, 14).rotateX(PI / 2), { at: [0, 3.42, 0.02], col: C.line }).add(new S.T.CylinderGeometry(0.19, 0.19, 0.08, 14).rotateX(PI / 2), { at: [0, 3.42, 0.05], col: C.glass, glow: true }).box(0.03, 0.38, 0.03, { at: [0, 3.23, 0.09], col: C.wall }).box(0.38, 0.03, 0.03, { at: [0, 3.405, 0.09], col: C.wall });
		pane(f, C, 0, 1.78, 1.05, 0.78, { cols: 3, bar: 0.62 });
		/* the bay: a low wall, glass on three sides, its own small roof */
		var bay = [[-0.82, 0], [-0.5, 0.46], [0.5, 0.46], [0.82, 0]]; f.lay(bay, 0.4, { col: C.wall }); f.lay(bay.map(function (q) { return [q[0] * 0.965, q[1] * 0.95]; }), 0.76, { at: [0, 0.4, 0], col: C.glass, glow: true });
		f.lay(bay.map(function (q) { return [q[0] * 1.06, q[1] * 1.08]; }), 0.07, { at: [0, 0.4, 0], col: C.wash });
		[[-0.82, 0.02], [-0.5, 0.46], [0, 0.46], [0.5, 0.46], [0.82, 0.02], [-0.66, 0.23], [0.66, 0.23]].forEach(function (q) { f.box(0.07, 0.7, 0.07, { at: [q[0] * 0.985, 0.46, q[1] * 0.985], col: C.line }); });
		f.add(new S.T.CylinderGeometry(0.5, 0.99, 0.3, 4, 1, false).rotateY(PI / 4).scale(1.27, 1, 0.8), { at: [0, 1.31, 0.02], col: C.roof }); f.box(1.86, 0.06, 0.62, { at: [0, 1.13, 0.27], col: C.line });
		/* the front door: steps, two posts, a small gable, a lamp */
		var d = w.sub([-0.42, 0, 1.2]); d.box(1.3, 0.1, 1.05, { at: [0, 0, 0.5], col: C.wash }).box(1.1, 0.1, 0.8, { at: [0, 0.1, 0.38], col: C.wall }).box(1.5, 0.05, 1.3, { at: [0, 0, 0.62], col: C.pale });
		d.box(0.72, 1.32, 0.06, { at: [0, 0.2, 0], col: C.wash }).box(0.54, 1.12, 0.08, { at: [0, 0.2, 0.02], col: C.roof }).box(0.4, 0.4, 0.05, { at: [0, 0.32, 0.05], col: C.roof2 }).box(0.4, 0.32, 0.05, { at: [0, 0.86, 0.05], col: C.glass, glow: true }).box(0.54, 0.1, 0.05, { at: [0, 1.36, 0.03], col: C.glass, glow: true }).ball(0.035, { at: [0.2, 0.76, 0.1], fine: 0, col: C.gold });
		[-0.5, 0.5].forEach(function (x) { d.box(0.09, 1.42, 0.09, { at: [x, 0.2, 0.68], col: C.wall }); }); gable(d.sub([0, 1.62, 0.36]), C, 1.12, 0.5, 0.78, { over: 0.13, end: 0.08, rows: 0, t: 0.1 });
		d.box(0.11, 0.17, 0.1, { at: [0.45, 1.05, 0.04], col: C.gold, glow: true });
		/* the wing's windows, and one that looks out of the roof */
		w = w.sub([0, 0, 1.2]); pane(w, C, 1.05, 0.62, 0.95, 0.82, { cols: 2, bar: 0.62 }); pane(w, C, 1.05, 1.68, 0.72, 0.56, { cols: 2 });
		var dm = p.sub([1.55, H + 0.42, 0.3]); dm.box(0.78, 0.62, 0.8, { at: [0, 0, 0], col: C.wall }); gable(dm.sub([0, 0.62, -0.06]), C, 0.78, 0.4, 0.92, { over: 0.1, end: 0.07, rows: 0, t: 0.09 }); pane(dm.sub([0, 0, 0.4]), C, 0, 0.13, 0.42, 0.4, { cols: 2, sill: 0 });
		/* the chimney */
		var ch = p.sub([2.02, 0, -0.62]); ch.box(0.46, 1.75, 0.5, { at: [0, 3.2, 0], col: C.brick }).box(0.58, 0.12, 0.62, { at: [0, 4.75, 0], col: C.roof2 }).box(0.5, 0.05, 0.54, { at: [0, 4.43, 0], col: C.roof2 }); pot(ch, C, -0.11, 4.87, 0); pot(ch, C, 0.11, 4.87, 0.04);
		/* by night the bay and the open door throw their light on the grass */
		if (S.night) { var warm = C.pale.clone().lerp(C.gold, 0.42).lerp(C.unlit, 0.22); p.lay([[-1.8, 2.06], [-0.8, 2.06], [-0.45, 2.7], [-2.15, 2.7]], 0.012, { at: [0, 0.03, 0], col: warm, glow: true }).lay([[0.05, 1.98], [0.62, 1.98], [1.15, 2.6], [0.3, 2.6]], 0.012, { at: [0, 0.075, 0], col: warm, glow: true }); }
		/* round the back and the sides, for when the island turns */
		var s1 = p.sub([2.5, 0, -0.35], PI / 2); pane(s1, C, -0.55, 0.62, 0.55, 0.7, { cols: 2, on: false }); pane(s1, C, 0.5, 0.62, 0.55, 0.7, { cols: 2 }); pane(s1, C, 0, 1.62, 0.6, 0.62, { cols: 2 });
		var s2 = p.sub([-2.375, 0, 0.08], -PI / 2); pane(s2, C, -0.8, 0.62, 0.6, 0.72, { cols: 2 }); pane(s2, C, 0.7, 0.62, 0.6, 0.72, { cols: 2, on: false }); pane(s2, C, -0.05, 1.62, 0.6, 0.62, { cols: 2 });
		var s3 = p.sub([0.75, 0, -1.55], PI); pane(s3, C, 0.9, 0.62, 0.8, 0.72, { cols: 2 }); pane(s3, C, -0.9, 0.62, 0.8, 0.72, { cols: 2 }); pane(s3, C, 0.9, 1.6, 0.6, 0.6, { cols: 2, on: false }); pane(s3, C, -0.9, 1.6, 0.6, 0.6, { cols: 2 });
		return 5.1;
	};
	/* what grows round the family house: it stays on the ground when the house is lifted */
	FORM.house.garden = function (p, C, S, die) {
		p.lay([[0.0, 1.5], [0.72, 1.5], [0.86, 1.95], [1.25, 2.35], [0.4, 2.35], [0.1, 1.95]], 0.035, { at: [0, 0.03, 0], col: C.wash });
		[[-2.05, 2.1, 0.2], [-1.3, 2.28, 0.24], [-0.6, 2.06, 0.2], [1.35, 1.12, 0.22], [1.85, 1.16, 0.27], [2.35, 1.08, 0.2], [-2.75, 0.9, 0.26], [-2.8, 0.2, 0.22]].forEach(function (q) { bush(p, C, q[0], q[1], q[2], die); });
		pickets(p, C, [1.35, 2.22], [3.05, 2.22]); pickets(p, C, [3.05, 2.22], [3.05, 0.45]);
		/* the letter box, its flag up */
		p.box(0.07, 0.62, 0.07, { at: [0.02, 0.02, 2.2], col: C.line }).box(0.24, 0.15, 0.36, { at: [0.02, 0.62, 2.2], col: C.roof }).add(new S.T.CylinderGeometry(0.12, 0.12, 0.36, 10, 1, false, 0, PI).rotateZ(PI / 2).rotateY(PI / 2), { at: [0.02, 0.77, 2.2], turn: [0, 0, 0], col: C.roof }).box(0.02, 0.2, 0.03, { at: [0.16, 0.7, 2.12], col: C.gold });
		/* washing on a line */
		p.bar([-2.95, 0, -0.6], [-2.95, 1.15, -0.6], 0.05, { col: C.line }).bar([-2.95, 0, -2.1], [-2.95, 1.15, -2.1], 0.05, { col: C.line }).bar([-2.95, 1.08, -0.6], [-2.95, 1.08, -2.1], 0.02, { col: C.line });
		p.box(0.025, 0.5, 0.34, { at: [-2.95, 0.56, -0.95], col: C.wall }).box(0.025, 0.36, 0.3, { at: [-2.95, 0.7, -1.38], col: C.lit }).box(0.025, 0.46, 0.22, { at: [-2.95, 0.6, -1.76], col: C.wall });
	};

	FORM.flats = function (p, C, S, die) {
		var F = 1.02, n = 5 + Math.floor(die() * 2), W = 3.9, D = 2.7, H = n * F + 0.35, i, flip = die() > 0.5 ? 1 : -1;
		p.box(W, H, D, { col: C.wall }); p.box(W + 0.1, 0.34, D + 0.1, { col: C.brick }); p.box(1.5, H + 0.02, 0.1, { at: [-1.02 * flip, 0, D / 2], col: C.lit });
		/* the way in */
		var e = p.sub([1.0 * flip, 0, D / 2]); e.box(1.0, 0.95, 0.06, { at: [0, 0.05, 0.05], col: C.line }).box(0.38, 0.82, 0.05, { at: [-0.22, 0.07, 0.08], col: C.glass, glow: true }).box(0.38, 0.82, 0.05, { at: [0.22, 0.07, 0.08], col: C.glass, glow: true }).box(1.5, 0.1, 0.7, { at: [0, 1.04, 0.3], col: C.roof }).box(1.2, 0.09, 0.6, { at: [0, 0, 0.35], col: C.wash });
		for (i = 0; i < n; i++) {
			var y = 0.36 + i * F, f = p.sub([-1.02 * flip, y, D / 2]);
			/* a balcony a floor: a slab, a rail, a door behind, a plant on some */
			f.box(1.62, 0.09, 0.72, { at: [0, -0.02, 0.36], col: C.wash }); pane(f.sub([0, 0, 0.05]), C, 0, 0.09, 0.95, 0.72, { cols: 2, sill: 0, on: die() > 0.25 });
			f.box(1.6, 0.06, 0.05, { at: [0, 0.42, 0.69], col: C.line }); for (var j = 0; j < 9; j++) f.box(0.028, 0.36, 0.028, { at: [-0.77 + j * 0.1925, 0.07, 0.69], col: C.line }); [-1, 1].forEach(function (q) { f.box(0.05, 0.06, 0.66, { at: [q * 0.78, 0.42, 0.36], col: C.line }).box(0.028, 0.36, 0.028, { at: [q * 0.78, 0.07, 0.36], col: C.line }); });
			if (die() > 0.45) f.ball(0.13, { at: [(die() - 0.5) * 1.1, 0.2, 0.52], fine: 0, col: C.roof, top: C.lit });
			if (i) { pane(p.sub([0, 0, D / 2]), C, 0.62 * flip, y + 0.16, 0.42, 0.5, { bar: 0.55, on: die() > 0.35 }); pane(p.sub([0, 0, D / 2]), C, 1.42 * flip, y + 0.16, 0.42, 0.5, { bar: 0.55, on: die() > 0.35 }); }
			[[W / 2, PI / 2], [-W / 2, -PI / 2]].forEach(function (s) { [-0.7, 0.7].forEach(function (x) { pane(p.sub([s[0], 0, 0], s[1]), C, x, y + 0.16, 0.46, 0.5, { sill: 0, on: die() > 0.4 }); }); });
			[-1.3, 0, 1.3].forEach(function (x) { pane(p.sub([0, 0, -D / 2], PI), C, x, y + 0.16, 0.5, 0.5, { sill: 0, on: die() > 0.5 }); });
			if (i) p.box(W + 0.05, 0.05, D + 0.05, { at: [0, y - 0.06, 0], col: C.shade });
		}
		/* the roof: a parapet, the lift house, a tank on legs, washing */
		p.box(W + 0.22, 0.2, D + 0.22, { at: [0, H, 0], col: C.roof }); p.box(1.2, 0.62, 1.1, { at: [0.95 * flip, H + 0.2, -0.45], col: C.wall }).box(1.36, 0.1, 1.26, { at: [0.95 * flip, H + 0.82, -0.45], col: C.roof2 });
		var t = p.sub([-0.95 * flip, H + 0.2, -0.3]); [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (q) { t.box(0.07, 0.4, 0.07, { at: [q[0] * 0.3, 0, q[1] * 0.3], col: C.line }); }); t.drum(0.5, 0.5, 0.62, { at: [0, 0.4, 0], sides: 12, col: C.brick }).drum(0.55, 0.06, 0.24, { at: [0, 1.02, 0], sides: 12, col: C.roof }); return H + 1.46;
	};

	FORM.tower = function (p, C, S, die) {
		var F = 0.72, parts = [[2.1, 5], [1.72, 5], [1.3, 3]], y = 0.75, i, turn = die() > 0.5 ? 1 : -1;
		p.box(3.0, 0.12, 2.9, { col: C.wash }).box(2.5, 0.63, 2.4, { at: [0, 0.12, 0], col: C.lit });
		var e = p.sub([0, 0.12, 1.2]); [-0.8, -0.27, 0.27, 0.8].forEach(function (x) { e.box(0.36, 0.44, 0.06, { at: [x, 0.02, 0], col: C.glass, glow: true }); }); e.box(1.5, 0.08, 0.5, { at: [0, 0.5, 0.2], col: C.roof });
		parts.forEach(function (q, k) {
			var w = q[0], h = q[1] * F, off = [k * 0.13 * turn, -k * 0.13]; var m = p.sub([off[0], y, off[1]]); m.box(w, h, w, { col: C.wall });
			for (i = 0; i < q[1]; i++) [0, 1, 2, 3].forEach(function (s) { var a = s * PI / 2, f = m.sub([Math.sin(a) * w / 2, i * F, Math.cos(a) * w / 2], a); f.box(w + 0.06, 0.09, 0.05, { at: [0, 0, 0.01], col: C.shade }); [-1, 1].forEach(function (x) { var on = die() > 0.35; f.face(w * 0.36, F * 0.6, { at: [x * w * 0.235, F * 0.24, 0.02], col: on ? C.glass : C.unlit, glow: on }); }); });
			[[-1, 1], [1, 1], [1, -1], [-1, -1]].forEach(function (c) { m.box(0.15, h + 0.12, 0.15, { at: [c[0] * w / 2, 0, c[1] * w / 2], col: C.roof }); }); [0, PI / 2, PI, -PI / 2].forEach(function (a) { m.sub([0, 0, 0], a).box(0.1, h, 0.09, { at: [0, 0, w / 2], col: C.roof }); });
			m.box(w + 0.3, 0.14, w + 0.3, { at: [0, h, 0], col: k === 2 ? C.roof2 : C.wash }); y += h + 0.14;
			/* a garden where it steps in */
			if (k < 2) [[1, 1], [-1, 1], [0, 1]].forEach(function (c) { m.ball(0.13 + die() * 0.05, { at: [c[0] * w * 0.4, h + 0.2, c[1] * w * 0.5], fine: 0, col: C.roof, top: C.lit }); });
		});
		var t = p.sub([0.26 * turn, y, -0.26]); t.box(0.8, 0.36, 0.8, { col: C.wall }).drum(0.62, 0.05, 0.62, { at: [0, 0.36, 0], turn: [0, PI / 4, 0], sides: 4, col: C.roof }).drum(0.045, 0.012, 1.0, { at: [0, 0.9, 0], sides: 5, col: C.line }).ball(0.07, { at: [0, 1.9, 0], fine: 0, col: C.gold, glow: true }); return y + 1.95;
	};

	FORM.villa = function (p, C, S, die) {
		var T = S.T, m = die() > 0.5 ? 1 : -1;
		function hip(q, w, h, d, o) { q.add(new T.CylinderGeometry(0.28, Math.SQRT1_2, 1, 4, 1).rotateY(PI / 4).translate(0, 0.5, 0), { at: [0, 0.08, 0], scale: [w, h, d], col: C.roof }).box(w, 0.08, d, { col: C.line }); if (o) q.box(w * 0.4, 0.07, d * 0.4, { at: [0, h + 0.05, 0], col: C.line }); }
		p.lay([[-3, -2.1], [3, -2.1], [3, 2.1], [-3, 2.1]], 0.12, { col: C.wash });
		/* a long low house and a wing that comes forward beside the pool */
		var a = p.sub([0.5 * m, 0.12, -0.75]); a.box(4.3, 1.35, 2.0, { col: C.wall }); hip(a.sub([0, 1.35, 0.12]), 4.9, 0.85, 2.9, 1);
		var b = p.sub([1.75 * m, 0.12, 0.5]); b.box(1.8, 1.35, 2.2, { col: C.wall }); hip(b.sub([0, 1.35, 0.1]), 2.4, 0.75, 2.7, 1); pane(b.sub([0, 0, 1.1]), C, 0, 0.4, 0.95, 0.66, { cols: 3, bar: 0.6, shut: 1 });
		/* the veranda, its posts, and doors that open to it */
		var v = p.sub([-0.55 * m, 0.12, 0.25]); [-1.05, -0.35, 0.35, 1.05].forEach(function (x) { v.drum(0.1, 0.075, 1.35, { at: [x, 0, 0.36], sides: 8, col: C.wash }).box(0.22, 0.09, 0.22, { at: [x, 1.26, 0.36], col: C.wall }); }); pane(v, C, -0.7, 0.05, 0.62, 1.0, { cols: 2, sill: 0 }); pane(v, C, 0.3, 0.05, 0.9, 1.0, { cols: 3, sill: 0 });
		var l = p.sub([2.65 * m, 0.12, 0.3], m * PI / 2); pane(l, C, 0, 0.45, 0.6, 0.6, { cols: 2 }); pane(l, C, 1.0 * m, 0.45, 0.5, 0.6, { cols: 2, on: false }); [-0.9, 0.4, 1.6].forEach(function (x) { pane(p.sub([0, 0.12, -1.75], PI), C, x, 0.45, 0.6, 0.6, { cols: 2, on: x > 0 }); });
		/* the pool, a step, two long chairs, and a palm */
		p.lay([[-2.55, 1.02], [0.35, 1.02], [0.35, 1.92], [-2.55, 1.92]].map(function (q) { return [q[0] * m, q[1]]; }).sort(function (x, y) { return Math.atan2(x[1] - 1.47, x[0] + 1.1 * m) - Math.atan2(y[1] - 1.47, y[0] + 1.1 * m); }), 0.09, { at: [0, 0.12, 0], col: C.wall }).box(2.6, 0.04, 0.62, { at: [-1.1 * m, 0.19, 1.47], col: S.c('water'), top: S.c('water', 'pale'), glow: true });
		palm(p.sub([-2.6 * m, 0.12, 0.35]), C, S, 2.9, die); palm(p.sub([-2.35 * m, 0.12, -1.35]), C, S, 2.2, die); return 2.6;
	};
	function palm(p, C, S, h, die) {
		var lean = (die() - 0.5) * 0.5, i, a, x = 0, y = 0; for (i = 0; i < 4; i++) { var nx = lean * Math.pow((i + 1) / 4, 2), ny = h * (i + 1) / 4; p.bar([x, y, 0], [nx, ny, 0], 0.13 - i * 0.018, { col: i % 2 ? C.line : C.roof2 }); x = nx; y = ny; }
		for (i = 0; i < 8; i++) { a = i / 8 * TAU + die() * 0.3; var q = p.sub([x, y, 0], a), l = 0.95 + die() * 0.2; q.add(solid(S.T, [[[0, 0, 0], [l * 0.5, 0.2, 0.17], [l * 0.55, 0.3, 0]], [[0, 0, 0], [l * 0.55, 0.3, 0], [l * 0.5, 0.2, -0.17]], [[l * 0.55, 0.3, 0], [l * 0.5, 0.2, 0.17], [l, -0.12, 0]], [[l * 0.55, 0.3, 0], [l, -0.12, 0], [l * 0.5, 0.2, -0.17]], [[0, 0, 0], [l * 0.55, 0.22, 0], [l * 0.5, 0.2, 0.17]], [[0, 0, 0], [l * 0.5, 0.2, -0.17], [l * 0.55, 0.22, 0]], [[l * 0.55, 0.22, 0], [l, -0.12, 0], [l * 0.5, 0.2, 0.17]], [[l * 0.55, 0.22, 0], [l * 0.5, 0.2, -0.17], [l, -0.12, 0]]]), { col: i % 2 ? C.roof : C.lit }); }
	}

	/* not built yet: a bare frame, scaffolding, and a crane at work */
	FORM.frame = function (p, C, S, die) {
		var F = 1.1, n = 4, W = 3.0, D = 2.3, i, j, k, m = die() > 0.5 ? 1 : -1, b = p.sub([-0.45 * m, 0, -0.1]);
		p.lay([[-3, -2.1], [3, -2.1], [3, 2.1], [-3, 2.1]], 0.05, { col: C.pale });
		for (i = 0; i <= n; i++) b.box(W + 0.24, 0.14, D + 0.24, { at: [0, i * F, 0], col: i === n ? C.wash : C.wall });
		for (i = 0; i < n; i++) [-1, 0, 1].forEach(function (x) { [-1, 1].forEach(function (z) { b.box(0.17, F - 0.14, 0.17, { at: [x * (W / 2 - 0.1), i * F + 0.14, z * (D / 2 - 0.1)], col: C.lit }); }); });
		/* two floors have their walls, a third is begun */
		for (i = 0; i < 2; i++) { b.box(W - 0.12, F - 0.14, D - 0.2, { at: [0, i * F + 0.14, 0], col: C.brick }); [-0.95, 0, 0.95].forEach(function (x) { b.box(0.5, 0.56, 0.05, { at: [x, i * F + 0.34, D / 2 - 0.1], col: C.unlit }); b.box(0.5, 0.56, 0.05, { at: [x, i * F + 0.34, -D / 2 + 0.1], col: C.unlit }); }); }
		b.box(1.3, 0.5, 0.14, { at: [-0.7, 2 * F + 0.14, D / 2 - 0.1], col: C.brick }).box(0.5, 0.26, 0.14, { at: [0.2, 2 * F + 0.14, D / 2 - 0.1], col: C.brick });
		for (i = 0; i < 6; i++) b.box(0.035, 0.42, 0.035, { at: [-W / 2 + 0.12 + i * (W - 0.24) / 5, n * F + 0.14, i % 2 ? D / 2 - 0.12 : D / 2 - 0.3], col: C.line });
		/* scaffolding on the front and one side */
		var z = D / 2 + 0.36, X = W / 2 + 0.2; for (i = 0; i < 5; i++) b.box(0.05, n * F - 0.3, 0.05, { at: [-X + i * X / 2, 0, z], col: C.line }); for (j = 1; j < n; j++) { b.box(X * 2, 0.05, 0.32, { at: [0, j * F - 0.16, z - 0.14], col: C.roof }).box(X * 2, 0.035, 0.035, { at: [0, j * F + 0.24, z], col: C.line }); } for (j = 0; j < 3; j++) { k = j % 2 ? 1 : -1; b.bar([-X * k, j * F, z + 0.03], [-X * k + X * k / 2, (j + 1) * F - 0.16, z + 0.03], 0.035, { col: C.line }).bar([X * k, j * F, z + 0.03], [X * k - X * k / 2, (j + 1) * F - 0.16, z + 0.03], 0.035, { col: C.line }); }
		b.box(0.09, 0.09, 0.09, { at: [-X, 1.4 * F, z + 0.05], col: C.gold, glow: true }).box(0.09, 0.09, 0.09, { at: [X, 2.4 * F, z + 0.05], col: C.gold, glow: true });
		/* the crane: a braced mast, a long arm, a short one with its weight, a cab, a beam on the hook */
		var c = p.sub([2.15 * m, 0, -0.9]), Hc = 6.6, s = 0.2; c.box(0.9, 0.16, 0.9, { col: C.wash }); [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (q) { c.box(0.065, Hc, 0.065, { at: [q[0] * s, 0, q[1] * s], col: C.roof }); }); for (i = 0; i < 9; i++) { k = i % 2 ? 1 : -1; var y = i * Hc / 9; c.bar([-s * k, y, s], [s * k, y + Hc / 9, s], 0.04, { col: C.roof }).bar([s, y, -s * k], [s, y + Hc / 9, s * k], 0.04, { col: C.roof }).bar([-s, y, s * k], [-s, y + Hc / 9, -s * k], 0.04, { col: C.roof }); }
		c.box(0.62, 0.5, 0.62, { at: [0, Hc, 0], col: C.wall }).box(0.4, 0.26, 0.04, { at: [0, Hc + 0.16, 0.31], col: C.glass, glow: true }).box(0.7, 0.08, 0.7, { at: [0, Hc + 0.5, 0], col: C.roof }).bar([0, Hc + 0.5, 0], [0, Hc + 1.5, 0], 0.09, { col: C.roof }).ball(0.08, { at: [0, Hc + 1.55, 0], fine: 0, col: C.gold, glow: true });
		var A = -4.3 * m, B = 1.5 * m, Y = Hc + 0.62; c.bar([0, Y, 0.13], [A, Y, 0.13], 0.06, { col: C.roof }).bar([0, Y, -0.13], [A, Y, -0.13], 0.06, { col: C.roof }).bar([0, Y + 0.3, 0], [A * 0.96, Y + 0.3, 0], 0.05, { col: C.roof }); for (i = 0; i < 9; i++) c.bar([A * i / 9, Y, i % 2 ? 0.13 : -0.13], [A * (i + 0.5) / 9, Y + 0.3, 0], 0.035, { col: C.roof }).bar([A * (i + 0.5) / 9, Y + 0.3, 0], [A * (i + 1) / 9, Y, i % 2 ? -0.13 : 0.13], 0.035, { col: C.roof });
		c.box(Math.abs(B), 0.1, 0.3, { at: [B / 2, Y - 0.03, 0], col: C.roof }).box(0.55, 0.55, 0.5, { at: [B * 0.85, Y - 0.42, 0], col: C.line }).bar([0, Hc + 1.5, 0], [A * 0.72, Y + 0.32, 0], 0.03, { col: C.line }).bar([0, Hc + 1.5, 0], [B * 0.95, Y + 0.05, 0], 0.03, { col: C.line }).bar([A * 0.6, Y, 0], [A * 0.6, Y - 1.0, 0], 0.025, { col: C.line }).bar([A * 0.6, Y - 1.0, 0], [A * 0.6 - 0.5, Y - 1.3, 0], 0.02, { col: C.line }).bar([A * 0.6, Y - 1.0, 0], [A * 0.6 + 0.5, Y - 1.3, 0], 0.02, { col: C.line }).box(1.3, 0.12, 0.16, { at: [A * 0.6, Y - 1.42, 0], col: C.lit });
		/* bricks in a pile */
		for (i = 0; i < 6; i++) p.box(0.34, 0.14, 0.2, { at: [(1.5 + (i % 3) * 0.36 + (i > 2 ? 0.16 : 0)) * m, 0.05 + (i > 2 ? 0.14 : 0), 1.62], col: i % 2 ? C.roof : C.brick }); return Hc + 1.6;
	};

	/* the many: a cottage each, small and plain, all poured into one mesh. few draws less of it; raw is one not built yet */
	FORM.cottage = function (p, C, S, die, few, raw) {
		if (raw) { p.box(3.2, 0.9, 2.5, { col: C.brick }); [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (q) { p.box(0.2, 2.1, 0.2, { at: [q[0] * 1.5, 0, q[1] * 1.15], col: C.wash }); }); p.box(3.4, 0.14, 2.7, { at: [0, 2.0, 0], col: C.wall }); return 2.2; }
		var tall = die() > 0.7 ? 1.9 : 1.2, w = 3 + die() * 0.7, turn = few || die() > 0.35; p.box(w, tall, 2.5, { col: die() > 0.6 ? C.wall2 : C.wall }); var q = p.sub([0, tall, 0], turn ? PI / 2 : 0), gw = turn ? 2.5 : w, gd = turn ? w : 2.5;
		if (few) q.cut([[-gw / 2 - 0.2, 0], [gw / 2 + 0.2, 0], [0, 1.35]], gd + 0.3, { at: [0, 0, -gd / 2 - 0.15], col: die() > 0.5 ? C.roof : C.roof2 }); else { gable(q, C, gw, 1.35, gd, { rows: 0, trim: 0 }); p.box(0.36, 0.9, 0.36, { at: [w * 0.28, tall + 0.7, -0.3], col: C.brick }); }
		var f = p.sub([0, 0, 1.25]), P = new S.T.PlaneGeometry(1, 1).translate(0, 0.5, 0.04), on = die() > 0.4; f.add(P, { at: [-0.75, 0.4, 0], scale: [0.75, 0.55, 1], col: on ? C.glass : C.unlit, glow: on }).add(P, { at: [0.75, 0.4, 0], scale: [0.75, 0.55, 1], col: C.unlit }).add(P, { at: [0, 0, 0], scale: [0.55, 0.9, 1], col: C.roof }); return tall + 1.6;
	};

	/* Property. The largest is the family house; the rest take their form from their place in the list, and one not yet built is a frame with a crane.
	   Six tenths of the land is plots, shared out by amount: plot area = size * size * one constant, so a home's ground is true to what it is worth. bed: true marks a home that shares one mesh with others */
	Models.property = function (S, o) {
		var T = S.T, tone = o.tone || 'c1', recs = o.recs || [], r = o.r || 5, die = S.dice('property ' + (o.seed || 'home')), I = Models.isle(S, { tone: tone, r: r, seed: o.seed || 'home' }), C = Paint(S, tone), node = new T.Group(), things = {}, g = S.build(), ground = Place(S, g), sum = 0, many = recs.length > 40, FULL = many ? 4 : recs.length > 9 ? 5 : 9, bed = null, laid = [];
		node.name = 'property'; node.add(I.node); recs.forEach(function (q) { sum += q.size * q.size; });
		var share = recs.length > 9 ? 0.46 : recs.length > 1 ? 0.52 : 0.46, unit = Math.sqrt(share * PI * r * r / (sum || 1) / (PLOT[0] * PLOT[1])), ORDER = ['flats', 'tower', 'villa'], TALL = { house: 4.9, flats: 6.6, tower: 11.8, villa: 2.6, frame: 8.2, cottage: 2.8 };
		/* the first is a little left of the middle; each next one looks for the place where, seen from the front and from a little to either side, it hides least and is hidden least */
		var LOOK = [[0, 1], [-0.42, 0.6], [0.42, 0.6]].map(function (q) { return [Math.cos(q[0]), Math.sin(q[0]), q[1]]; });
		function place(w, d, h, first) {
			var best = null, i, j; if (first) { for (i = recs.length > 1 ? 1 : 0; i > 0; i -= 0.1) if (first === 'house' || [[-1, -1], [1, -1], [1, 1], [-1, 1]].every(function (c) { return I.inside(-0.25 * r * i + c[0] * w / 2, 0.1 * r * i + c[1] * d / 2, 0.06 * r); })) break; return { x: -0.25 * r * Math.max(0, i), z: 0.1 * r * Math.max(0, i) }; }
			for (i = 0; i < 17; i++) for (j = 0; j < 40; j++) {
				var a = (j + (i % 2) / 2) / 40 * TAU, l = (0.1 + i * 0.055) * r, x = Math.cos(a) * l, z = Math.sin(a) * l, bad = 0; [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (c) { if (!I.inside(x + c[0] * w / 2 * 0.95, z + c[1] * d / 2 * 0.95, 0.045 * r)) bad += 9; });
				if (bad > 20) continue;
				laid.forEach(function (q, nth) {
					var ox = (w + q.w) / 2 - Math.abs(x - q.x), oz = (d + q.d) / 2 - Math.abs(z - q.z); if (ox > 0 && oz > 0) bad += 3 + 30 * ox * oz / (w * d);
					LOOK.forEach(function (e) {
						var gap = (z - q.z) * e[0] + (x - q.x) * e[1], side = Math.min((w + q.w) / 2 - Math.abs((x - q.x) * e[0] - (z - q.z) * e[1]), w, q.w); if (side <= 0) return;
						if (gap > 0) bad += e[2] * 5 * side * Math.max(0, h - gap * 0.36) / (q.w * q.h) * Math.max(1, q.w / w * 0.5) * (nth ? 1 : 5); else { var gone = side * Math.max(0, Math.min(h, q.h + gap * 0.36)) / (w * h); bad += e[2] * 11 * gone * gone; }
					});
				});
				bad += 0.25 * l / r + 2.2 * z / r * h / r + die() * 0.02; if (!best || bad < best.bad) best = { x: x, z: z, bad: bad };
			} return best || { x: 0, z: 0 };
		}
		/* where each goes: once in turn, then the few are each tried again with the others in place, so that a later one can settle them better */
		var list = recs.map(function (rec, i) {
			var s = Math.max(rec.size, 0.02) * unit, full = i < FULL, form = rec.built === false && full ? 'frame' : i === 0 ? 'house' : full ? ORDER[(i - 1) % 3] : 'cottage', q = { w: PLOT[0] * s, d: PLOT[1] * s, h: TALL[form] * s, s: s, form: form, full: full }, at = place(q.w, q.d, q.h, i === 0 && form); q.x = at.x; q.z = at.z;
			laid.push(q); if (form === 'house') laid.push({ x: at.x + 0.45 * s, z: at.z + q.d / 2 + 0.5 * s, w: 1.7 * s, d: 1.2 * s, h: 0.9 * s, way: true }); return q;
		});
		if (recs.length < 13) [1, 2, 3].forEach(function () { list.forEach(function (q, i) { if (!i) return; var j = laid.indexOf(q); laid.splice(j, 1); var at = place(q.w, q.d, q.h); q.x = at.x; q.z = at.z; laid.splice(j, 0, q); }); });
		recs.forEach(function (rec, i) {
			var at = list[i], s = at.s, form = at.form, full = at.full, id = rec.id === undefined ? i : rec.id, mine = S.dice(form + id), turn = i ? (mine() - 0.5) * 0.16 : 0, b, tall;
			var M = new T.Matrix4().compose(new T.Vector3(at.x, 0, at.z), new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), turn), new T.Vector3(s, s, s)), yard = Place(S, g, M), X = PLOT[0] / 2, Z = PLOT[1] / 2, e = 0.45;
			if (full && form !== 'house') yard.lay([[-X + e, -Z], [X - e, -Z], [X, -Z + e], [X, Z - e], [X - e, Z], [-X + e, Z], [-X, Z - e], [-X, -Z + e]], 0.03, { col: C.pale.clone().lerp(C.lit, 0.42) });
			if (full || !many) {
				b = S.build(); tall = FORM[form](Place(S, b), C, S, mine, false, rec.built === false); var n = b.done(form); n.position.set(at.x, 0, at.z); n.rotation.y = turn; n.scale.setScalar(s); node.add(n);
				if (FORM[form].garden) FORM[form].garden(yard, C, S, mine); things[id] = { at: [at.x, 0, at.z], h: tall * s, r: (full ? 2.4 : 1.9) * s, node: n, form: form };
			} else { bed = bed || S.build(); things[id] = { at: [at.x, 0, at.z], h: FORM.cottage(Place(S, bed, M), C, S, mine, true, rec.built === false) * s, r: 1.9 * s, node: null, bed: true, form: form }; }
		});
		/* trees where there is room, the tallest first: behind and beside, and never in front of a home. Good places are tried before chance ones */
		var want = recs.length > 40 ? 2 : recs.length > 9 ? 3 : 6, tries = 0, GOOD = [[-0.73, -0.42, 0.82], [0.3, -0.7, 0.8], [0.1, -0.8, 0.66], [0.78, -0.3, 0.56], [-0.42, -0.72, 0.9], [0.62, -0.58, 0.62], [0.82, 0.16, 0.42], [0.7, 0.48, 0.34], [-0.8, 0.34, 0.36], [-0.62, 0.6, 0.28]];
		while (want && tries < 260) {
			var q0 = GOOD[tries++], a = PI + die() * PI + (die() - 0.5) * 1.5, l = (0.5 + die() * 0.38) * r, x = q0 ? q0[0] * r : Math.cos(a) * l, z = q0 ? q0[1] * r : Math.sin(a) * l, h = (q0 ? q0[2] : 0.32 + die() * 0.2) * r, w = h * 0.36;
			if (!I.inside(x, z, w * 0.4) || laid.some(function (q) { var dx = Math.abs(x - q.x), dz = z - q.z; return q.tree ? Math.hypot(dx, dz) < (w + q.w) * 0.8 : (dx < q.w * 0.4 + w * 0.7 && Math.abs(dz) < q.d * 0.4 + w * 0.7) || (dz > 0 && dx < q.w * 0.42 + w * 0.6 && !q.way) ; })) continue;
			tree(ground.sub([x, 0, z]), C, h, die, want % 2 ? die() * 0.45 : 0.55 + die() * 0.45); laid.push({ x: x, z: z, w: w, d: w, h: h, tree: true }); want--;
		}
		for (tries = 0; tries < 7; tries++) { var ba = die() * TAU, bl = I.edge(ba) * (0.8 + die() * 0.07), bx = Math.cos(ba) * bl, bz = Math.sin(ba) * bl, bw = (0.025 + die() * 0.03) * r; if (!laid.some(function (q) { return Math.abs(bx - q.x) < q.w / 2 + bw && Math.abs(bz - q.z) < q.d / 2 + bw; })) ground.sub([bx, 0, bz]).ball(bw, { at: [0, bw * 0.5, 0], scale: [1.15, 0.8, 1], col: C.roof, top: C.lit, rough: 0.05 }); }
		node.add(g.done('garden')); if (bed) { bed = bed.done('bed'); node.add(bed); Object.keys(things).forEach(function (k) { if (things[k].bed) things[k].node = bed; }); }
		return { node: node, things: things, isle: I, r: r, hooks: I.hooks };
	};
})();
