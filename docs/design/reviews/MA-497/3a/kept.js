/* MA-497, option 3a: what is kept. Pensions, a blue headland with a lighthouse for each; Cash, a green lagoon with a boat for each account at its mooring.
   Everything is laid out on an island ten units across its half (F = 10) and scaled to the r it is given, so a small island is the same picture, only smaller */
(function () {
	'use strict';
	var Models = (window.Models = window.Models || {}), F = 10, PI = Math.PI, UP = 0.36;
	function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
	function mix(a, b, t) { return a + (b - a) * t; }
	/* a heap of triangles made into one shape */
	function heap(T) {
		var p = [], m = {
			t: function (a, b, c) { p.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]); return m; },
			q: function (a, b, c, d) { return m.t(a, b, c).t(a, c, d); },
			geo: function () { var g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(p), 3)); g.computeVertexNormals(); return g; }
		}; return m;
	}
	/* the paler steps of blue and green keep their own hue, so that a blue meadow is blue and not grey: the same token, only lighter */
	var STEPS = { lit: [0.74, 0.35], pale: [0.72, 0.62], wash: [0.66, 0.82] };
	function tint(S, tone, step) { var k = STEPS[step], c = S.c(tone), h = {}, f = tone === 'c3' ? 0.62 : 1; if (!k || (tone !== 'c2' && tone !== 'c3')) return S.c(tone, step); c.getHSL(h, S.T.SRGBColorSpace); return c.setHSL(h.h, Math.max(h.s, 0.7) * k[0] * f / 0.72, mix(h.l, 1, step === 'lit' ? 0.2 : step === 'pale' ? 0.54 : 0.74), S.T.SRGBColorSpace); }
	/* the island comes in the family's warm greys; its ground is brought to the same clear hue */
	function fresh(S, node, tone) {
		var c = new S.T.Color(), h = {}, t = {}; S.c(tone).getHSL(t, S.T.SRGBColorSpace);
		node.traverse(function (o) { var a = o.isMesh && o.geometry.attributes.color, i; if (!a) return; for (i = 0; i < a.count; i++) { c.setRGB(a.getX(i), a.getY(i), a.getZ(i)).getHSL(h, S.T.SRGBColorSpace); if (h.l < 0.34) continue; c.setHSL(t.h, Math.max(h.s, tone === 'c2' ? 0.68 : 0.36), h.l, S.T.SRGBColorSpace); a.setXYZ(i, c.r, c.g, c.b); } a.needsUpdate = true; });
	}
	/* how far the island's top goes in each direction, read from the island itself */
	function rim(isle, r) {
		if (isle.edge) return function (a) { return isle.edge(PI / 2 - a) * F / r; };
		var N = 72, far = [], i, k = F / r; for (i = 0; i < N; i++) far.push(0);
		isle.node.updateMatrixWorld(true);
		isle.node.traverse(function (o) {
			if (!o.isMesh || !o.geometry) return; var p = o.geometry.attributes.position, ix = o.geometry.index, n = ix ? ix.count : p.count, v = o.position.clone(), q = [], a, b, c, j, s;
			function get(z) { v.fromBufferAttribute(p, ix ? ix.getX(z) : z).applyMatrix4(o.matrixWorld); return [v.x * k, v.y * k, v.z * k]; }
			for (j = 0; j < n; j += 3) {
				q = [get(j), get(j + 1), get(j + 2)]; if (Math.max(Math.abs(q[0][1]), Math.abs(q[1][1]), Math.abs(q[2][1])) > 0.12) continue;
				for (s = 0; s < 3; s++) { a = q[s]; b = q[(s + 1) % 3]; for (c = 0; c < N; c++) { var g = c / N * 2 * PI, dx = Math.sin(g), dz = Math.cos(g), ex = b[0] - a[0], ez = b[2] - a[2], d = dx * ez - dz * ex; if (Math.abs(d) < 1e-6) continue; var t = (a[0] * ez - a[2] * ex) / d, w = (a[0] * dz - a[2] * dx) / d; if (t > far[c] && w >= -1e-6 && w <= 1 + 1e-6) far[c] = t; } }
			}
		});
		var ok = far.every(function (x) { return x > F * 0.4 && x < F * 1.8; });
		return function (a) { if (!ok) return F * 0.94; a = ((a / (2 * PI)) % 1 + 1) % 1 * N; var i = Math.floor(a), f = a - i; return mix(far[i % N], far[(i + 1) % N], f); };
	}
	/* a plain slab until land.js is there */
	function isleOf(S, tone, r, seed) {
		if (Models.isle) return Models.isle(S, { tone: tone, r: r, seed: seed, bare: tone === 'c3' });
		var b = S.build(), pts = [], i; for (i = 0; i < 18; i++) { var q = i / 18 * 2 * PI, w = r * (1 + 0.05 * Math.sin(q * 3 + 1)); pts.push([Math.sin(q) * w, -Math.cos(q) * w]); }
		b.slab(pts, r * 0.1, { at: [0, -r * 0.1, 0], col: tint(S, tone, 'lit'), top: tint(S, tone, 'wash') }); b.drum(r * 0.1, r * 0.92, r * 0.85, { at: [0, -r * 0.95, 0], sides: 11, col: S.c(tone, 'dark'), top: S.c(tone, 'base'), rough: 0.08 });
		return { node: b.done('isle'), r: r, hooks: [[0, -r * 0.95, 0], [-r * 0.5, -r * 0.5, 0], [r * 0.5, -r * 0.5, 0]] };
	}
	/* finds a place for each, largest first: none on another, the small before the large, none of the large hidden from the front. All shrink together, on one scale, until all fit.
	   it: [{ s (0..1), foot, wide, high }] at scale 1; o: { from (scale to try first), edge(angle), blocks [[x, z, r]], room (how much clear ground each asks for, more as they are more), squash (how thin a foot is across its heading), turn, slots, dice } */
	function settle(it, o) {
		var asked = it.reduce(function (a, q) { return a + Math.pow(q.foot * q.s * (1 + (o.room || 0.05)), 2) / (o.squash || 1); }, 0);
		var cs = Math.cos(UP), sn = Math.sin(UP), n = it.length, big = Math.min(o.from, Math.sqrt((n > 40 ? 0.42 : 0.6) * F * F / (asked || 1))), tries = 0, ch = Math.cos(o.turn || 0), sh = Math.sin(o.turn || 0), sq = o.squash || 1, spots = [], i;
		for (i = 0; i < 420; i++) { var a = i * 2.39996 + 0.3, d = Math.sqrt((i + 0.5) / 420); spots.push([Math.sin(a) * d, Math.cos(a) * d, a]); }
		function gap(x, z, q) { var dx = x - q.x, dz = z - q.z; return Math.hypot(dx * ch - dz * sh, (dx * sh + dz * ch) * sq); }
		while (tries++ < 60) {
			var put = [], bad = false;
			for (i = 0; i < n && !bad; i++) {
				var s = big * it[i].s, R = it[i].foot * s, W = it[i].wide * s, H = it[i].high * s, best = null, bc = 1e9, want = n < 3 ? -0.08 : mix(-0.42, 0.5, Math.pow(i / (n - 1), 0.8)), list = o.slots && o.slots[i] ? [[o.slots[i][0], o.slots[i][1], Math.atan2(o.slots[i][0], o.slots[i][1])]] : spots;
				list.forEach(function (p) {
					var e = o.edge(p[2]), x = p[0] * e, z = p[1] * e, c = 0, near = 1e9; if (Math.hypot(x, z) + R * 0.92 > e) return;
					if ((o.blocks || []).some(function (b) { return Math.hypot(x - b[0], z - b[1]) < b[2] + R * 0.8; })) return;
					for (var j = 0; j < put.length; j++) {
						var q = put[j], g = gap(x, z, q) - R - q.R; if (g < 0.12 + (o.room || 0.05) * (R + q.R)) return; near = Math.min(near, g);
						var both = Math.min(x + W, q.x + q.W) - Math.max(x - W, q.x - q.W); if (both <= 0) continue;
						if (z > q.z) c += 2.6 * both / (2 * q.W) * clamp((H * cs - z * sn + q.z * sn) / (q.H * cs), 0, 1); else c += 1.7 * both / (2 * W) * clamp((q.H * cs - q.z * sn + z * sn) / (H * cs), 0, 1);
					}
					c += 0.75 * Math.pow(z / F - want, 2) + 1.1 * Math.exp(-near / (0.9 + 0.35 * R)) + (i === 0 ? 0.9 * Math.pow(x / F + 0.14, 2) : 0.05 * Math.pow(x / F, 2)); if (c < bc) { bc = c; best = { x: x, z: z, R: R, W: W, H: H, s: s }; }
				});
				if (best) put.push(best); else bad = true;
			}
			if (!bad) return put; big *= n > 40 ? 0.9 : 0.94; if (tries > 12) o.slots = null;
		}
		return put;
	}
	/* no two alike: each record keeps a look of its own from its id, and one already worn by a near one is passed over */
	function looks(S, recs, n) { var worn = []; return recs.map(function (r, i) { var k = i ? Math.floor(S.dice(r.id)() * n) : 0, t = 0; while (worn.slice(-(n - 1)).indexOf(k) >= 0 && t++ < n) k = (k + 1) % n; worn.push(k); return k; }); }
	var LEAST = 0.07; /* below this a thing would be too small to see or press; it is the only size that is not the amount's */
	/* puts a thing where it stands, its own node free to be lifted */
	function stand(S, inner, x, z, y, k, turn) { var out = new S.T.Group(); inner.scale.setScalar(k); inner.rotation.y = turn || 0; out.add(inner); out.position.set(x, y || 0, z); return out; }
	function bead(S, b, r, o) { return b.add(new S.T.IcosahedronGeometry(r, 0), o); }
	function rocks(S, b, die, x, z, r, n, tone, step, on) { for (var i = 0; i < n; i++) { var a = die() * 6.3, k = r * (1 - i / n * 0.62) * (0.8 + die() * 0.35); b.add(new S.T.DodecahedronGeometry(1), { at: [x + Math.sin(a) * r * (i ? 0.95 : 0), (on || 0) + k * 0.22, z + Math.cos(a) * r * (i ? 0.7 : 0)], scale: [k, k * (0.55 + die() * 0.3), k * 0.85], turn: [die(), die() * 6, die()], col: tint(S, tone, i % 2 ? step : 'deep'), top: tint(S, tone, i % 2 ? 'pale' : 'lit'), rough: 0.06 }); } }
	function tree(S, b, x, z, h, tone, die, tall, on) {
		on = on || 0; var y = on + (tall ? h * 0.2 : h * 0.42); b.drum(h * 0.055, h * 0.04, h * 0.5, { at: [x, on, z], sides: 5, col: S.c(tone, 'dark') });
		if (tall) b.turned([[0.001, 0], [h * 0.17, h * 0.1], [h * 0.19, h * 0.3], [h * 0.11, h * 0.62], [0.001, h * 0.92]], { at: [x, y, z], sides: 7, turn: [0, die() * 6, 0], col: S.c(tone, 'deep'), top: tint(S, tone, 'lit'), rough: 0.05 });
		else b.ball(h * 0.33, { at: [x, y + h * 0.24, z], scale: [1, 0.92, 1], turn: [die(), die() * 6, die()], col: S.c(tone, 'deep'), top: tint(S, tone, 'lit'), rough: 0.05 });
	}

	/* ------------------------------------------------------------------ Pensions: a lighthouse for each, one storey-tall unit high (its tip is at y = 1) */
	var BODY = 0.7;
	function side(kind, y) { var t = clamp(y / BODY, 0, 1); return 0.93 * (kind.top + (kind.foot - kind.top) * Math.pow(1 - t, kind.curve)); }
	/* a band of paint round the tower, from y0(a) to y1(a), so that a ring, a spiral and a chequer are one shape */
	function band(T, kind, sides, a0, a1, y0, y1, rows, out) {
		var m = heap(T), n = Math.max(1, Math.round(sides * (a1 - a0) / (2 * PI))), i, j;
		function at(i, j) { var a = mix(a0, a1, i / n), lo = clamp(y0(a), 0, BODY), hi = clamp(y1(a), 0, BODY), y = mix(lo, hi, j / rows), r = side(kind, y) + (out || 0); return [Math.sin(a) * r, y, Math.cos(a) * r]; }
		for (i = 0; i < n; i++) for (j = 0; j < rows; j++) { var A = at(i, j), B = at(i + 1, j), C = at(i + 1, j + 1), D = at(i, j + 1); if (C[1] - B[1] < 1e-5 && D[1] - A[1] < 1e-5) continue; m.q(A, B, C, D); }
		return m.geo();
	}
	var TOWERS = [
		{ foot: 0.112, top: 0.07, curve: 1.35, sides: 16, paint: 'bands', n: 5, cap: 'dome', wide: 1 },
		{ foot: 0.104, top: 0.066, curve: 1.1, sides: 16, paint: 'spiral', n: 3, cap: 'cone', wide: 1 },
		{ foot: 0.118, top: 0.074, curve: 1, sides: 8, paint: 'crown', n: 3, cap: 'bell', wide: 1.05 },
		{ foot: 0.108, top: 0.068, curve: 1.2, sides: 16, paint: 'blue', n: 2, cap: 'dome', wide: 0.97 },
		{ foot: 0.116, top: 0.078, curve: 1.7, sides: 12, paint: 'halves', n: 4, cap: 'cone', wide: 1.04 },
		{ foot: 0.11, top: 0.066, curve: 1.4, sides: 16, paint: 'fine', n: 9, cap: 'bell', wide: 0.95 },
		{ foot: 0.12, top: 0.076, curve: 1, sides: 6, paint: 'belt', n: 3, cap: 'cone', wide: 1.05 }
	];
	function tower(S, look, rec, det) {
		var T = S.T, k = TOWERS[look], b = S.build(); var blue = S.c('c2'), blueUp = tint(S, 'c2', 'lit'), white = S.c('cream'), sides = det > 1 ? k.sides : det ? Math.min(k.sides, 10) : Math.min(k.sides, 7), i, shut = !!rec.lock;
		var rows = det > 1 ? 2 : 1, all = 2 * PI, a0 = k.sides < 12 ? PI / k.sides : 0, flat = function (y) { return function () { return y; }; };
		function ring(y0, y1, c, up) { b.add(band(T, k, sides, a0, a0 + all, flat(y0), flat(y1), rows), { col: c, top: up || c }); }
		if (det < 0) { [[0.1, 0.09, 0, 0.36, white], [0.09, 0.075, 0.36, 0.7, blue], [0.055, 0.055, 0.7, 0.82, shut ? S.c('c2', 'deep') : S.c('gold')], [0.09, 0.001, 0.8, 1, blue]].forEach(function (q) { b.turned([[q[0], q[2]], [q[1], q[3]]], { sides: 5, col: q[4] }); }); return b; }
		/* the paint */
		if (k.paint === 'bands' || k.paint === 'fine') for (i = 0; i < k.n; i++) ring(BODY * i / k.n, BODY * (i + 1) / k.n, i % 2 ? blue : white, i % 2 ? blueUp : white);
		if (k.paint === 'crown') { ring(0, BODY * 0.14, blue); ring(BODY * 0.14, BODY * 0.66, white); ring(BODY * 0.66, BODY, blue, blueUp); }
		if (k.paint === 'blue') { ring(0, BODY * 0.3, blue); ring(BODY * 0.3, BODY * 0.4, white); ring(BODY * 0.4, BODY * 0.76, blue, blueUp); ring(BODY * 0.76, BODY * 0.86, white); ring(BODY * 0.86, BODY, blueUp); }
		if (k.paint === 'belt') { ring(0, BODY * 0.38, white); ring(BODY * 0.38, BODY * 0.68, blue, blueUp); ring(BODY * 0.68, BODY, white); }
		if (k.paint === 'halves') for (i = 0; i < 6; i++) b.add(band(T, k, sides * 1.5, i / 6 * all + 0.5, (i + 1) / 6 * all + 0.5, flat(0), flat(BODY), rows + 1), { col: i % 2 ? blue : white, top: i % 2 ? blueUp : white });
		if (k.paint === 'spiral') { var pitch = BODY * 0.52; for (i = -2; i < 5; i++) b.add(band(T, k, sides * (det > 1 ? 1.4 : 1), 0, all, function (q) { return function (a) { return pitch * (q / 2 + a / all); }; }(i), function (q) { return function (a) { return pitch * ((q + 1) / 2 + a / all); }; }(i), rows), { col: (i + 4) % 2 ? blue : white, top: (i + 4) % 2 ? blueUp : white }); }
		/* the foot: a plinth, a door in its porch, two steps */
		b.drum(k.foot * 1.3, k.foot * 1.2, 0.026, { sides: sides, turn: [0, a0, 0], col: S.c('c2', 'deep'), top: S.c('c2') });
		if (det) {
			var fz = side(k, 0.05) * (sides < 9 ? Math.cos(PI / sides) : 1);
			b.box(0.07, 0.098, 0.036, { at: [0, 0.02, fz - 0.006], col: S.c('c2', 'deep') }).roof(0.09, 0.034, 0.046, { at: [0, 0.117, fz - 0.002], col: S.c('c2', 'dark') }).box(0.042, 0.076, 0.012, { at: [0, 0.022, fz + 0.008], col: S.night ? S.c('glass') : S.c('gold'), glow: det > 1 });
			b.box(0.096, 0.017, 0.05, { at: [0, 0, fz + 0.05], col: white }).box(0.082, 0.033, 0.03, { at: [0, 0, fz + 0.035], col: white });
			/* the windows climb as the stair does */
			[[0.33, 0.27], [-0.45, 0.4], [0.12, 0.53], [2.2, 0.36], [3.5, 0.5], [4.6, 0.3]].slice(0, det > 1 ? 6 : 3).forEach(function (w) { var a = sides < 9 ? Math.round((w[0] - a0) / (all / sides) - 0.5) * (all / sides) + a0 + PI / sides : w[0], r = side(k, w[1]) * (sides < 9 ? Math.cos(PI / sides) : 1); (det > 1 ? b.box(0.036, 0.056, 0.02, { at: [Math.sin(a) * (r - 0.004), w[1] - 0.007, Math.cos(a) * (r - 0.004)], turn: [0, a, 0], col: S.c('c2', 'dark') }) : b).box(0.023, 0.041, 0.02, { at: [Math.sin(a) * r, w[1], Math.cos(a) * r], turn: [0, a, 0], col: S.c('glass'), glow: det > 1 }); });
		}
		/* the gallery: a corbel, a deck, a white rail */
		var y = BODY, gr = k.top * 1.62; b.turned([[k.top * 0.98, y - 0.028], [gr * 0.94, y - 0.002], [gr, y], [gr, y + 0.014], [0.001, y + 0.014]], { sides: det > 1 ? 14 : det ? 10 : 7, col: S.c('c2', 'deep') });
		if (det > 1) { for (i = 0; i < 12; i++) { var a = i / 12 * all; b.box(0.006, 0.046, 0.006, { at: [Math.sin(a) * gr * 0.94, y + 0.014, Math.cos(a) * gr * 0.94], turn: [0, a, 0], col: white }); } [0.036, 0.06].forEach(function (h) { b.turned([[gr * 0.915, y + h - 0.004], [gr * 0.965, y + h - 0.004], [gr * 0.965, y + h + 0.004], [gr * 0.915, y + h + 0.004], [gr * 0.915, y + h - 0.004]], { sides: 14, col: white }); }); }
		else b.turned([[gr * 0.9, y + 0.012], [gr * 0.98, y + 0.012], [gr * 0.98, y + 0.05], [gr * 0.9, y + 0.05], [gr * 0.9, y + 0.012]], { sides: det ? 10 : 7, col: white });
		/* the lantern: open to the sky round its lens, or closed by its shutters */
		var lr = k.top * 0.84, ly = y + 0.014, lh = 0.108, m = det > 1 ? 8 : 6; if (det) b.drum(lr * 1.04, lr * 1.04, 0.022, { at: [0, ly, 0], sides: m, col: white });
		if (shut) {
			b.drum(lr, lr, lh, { at: [0, ly, 0], sides: m, turn: [0, PI / m, 0], col: tint(S, 'c2', 'lit'), top: tint(S, 'c2', 'lit') });
			if (det) [0.036, 0.054, 0.072, 0.09].slice(0, det > 1 ? 4 : 2).forEach(function (h) { b.turned([[lr * 1.0, h + 0.004], [lr * 1.07, h - 0.004], [lr * 1.0, h - 0.0045]].reverse(), { at: [0, ly, 0], sides: m, turn: [0, PI / m, 0], col: S.c('c2', 'deep') }); });
		} else {
			b.turned([[0.012, 0.02], [lr * 0.5, 0.034], [lr * 0.66, 0.062], [lr * 0.5, 0.09], [0.012, 0.104]], { at: [0, ly, 0], sides: det ? 8 : 5, col: S.c('gold'), top: S.c('gold', 'pale'), glow: true });
		}
		for (i = 0; i < m; i++) { a = (i + 0.5) / m * all; if (det || i % 2) b.box(det ? 0.0085 : 0.013, lh, 0.0085, { at: [Math.sin(a) * lr, ly, Math.cos(a) * lr], turn: [0, a, 0], col: shut ? white : S.c('c2', 'dark') }); }
		y = ly + lh; var h2 = 1 - y - 0.034, cr = lr * 1.28, capc = S.c('c2'), capt = tint(S, 'c2', 'lit');
		b.turned(!det ? [[cr * 1.06, 0], [cr * (k.cap === 'cone' ? 0.66 : 0.86), h2 * 0.42], [0.001, h2]] : k.cap === 'dome' ? [[cr, 0], [cr, 0.008], [cr * 0.94, h2 * 0.26], [cr * 0.72, h2 * 0.5], [cr * 0.3, h2 * 0.66], [cr * 0.24, h2 * 0.68], [cr * 0.22, h2 * 0.84], [cr * 0.1, h2], [0.001, h2]] : k.cap === 'cone' ? [[cr * 1.08, 0], [cr * 1.08, 0.008], [cr * 0.12, h2], [0.001, h2]] : [[cr * 1.12, 0], [cr * 1.1, 0.01], [cr * 0.72, h2 * 0.36], [cr * 0.56, h2 * 0.66], [cr * 0.12, h2], [0.001, h2]], { at: [0, y, 0], sides: det > 1 ? 12 : det ? 9 : 7, col: capc, top: capt });
		if (det) b.drum(cr * 1.08, cr * 1.08, 0.004, { at: [0, y - 0.003, 0], sides: det > 1 ? 12 : 9, col: S.c('c2', 'dark') });
		bead(S, b, 0.0125, { at: [0, y + h2 + 0.006, 0], col: S.c('gold') }); if (det) b.drum(0.0035, 0.002, 0.034, { at: [0, y + h2, 0], sides: 4, col: S.c('c2', 'dark') });
		return b;
	}
	/* the beam of the largest that is lit: a soft wedge that fades to nothing, and takes no part in picking or measuring */
	function beam(S, len) {
		var T = S.T, p = [], c = [], w = S.c('gold', 'lit'), N = 10, i; if (!S.beam) { S.beam = new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.NormalBlending }); }
		function put(v, a) { p.push(v[0], v[1], v[2]); c.push(w.r, w.g, w.b, a); }
		function at(i, t) { var a = i / N * 2 * PI, r = mix(0.03, 0.16, t) ; return [mix(0.03, len, t), Math.sin(a) * r, Math.cos(a) * r]; }
		for (i = 0; i < N; i++) for (var j = 0; j < 4; j++) { var t0 = j / 4, t1 = (j + 1) / 4, f = function (t) { return 0.17 * Math.pow(1 - t, 1.5); }, A = at(i, t0), B = at(i + 1, t0), C = at(i + 1, t1), D = at(i, t1); put(A, f(t0)); put(B, f(t0)); put(C, f(t1)); put(A, f(t0)); put(C, f(t1)); put(D, f(t1)); }
		var g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(p), 3)); g.setAttribute('color', new T.BufferAttribute(new Float32Array(c), 4)); g.boundingBox = new T.Box3(new T.Vector3(), new T.Vector3()); var m = new T.Mesh(g, S.beam); m.frustumCulled = false; m.raycast = function () {}; m.name = 'beam'; Object.defineProperty(m, 'material', { get: function () { return S.beam; }, set: function (v) { m.visible = S.skins.indexOf(v) >= 0; } }); return m; /* light has one skin; when a filter fades its tower, it goes out */
	}
	Models.pensions = function (S, o) {
		var T = S.T, r = o.r || 5, u = r / F, recs = o.recs || [], n = recs.length, isle = isleOf(S, 'c2', r, 'pensions'), node = new T.Group(), things = {}, reach = rim(isle, r), die = S.dice('headland'), own = n > 100 ? 16 : n > 40 ? 28 : n, worn = looks(S, recs, TOWERS.length);
		node.name = 'pensions'; fresh(S, isle.node, 'c2'); node.add(isle.node);
		var from = n === 1 ? 14.5 : n < 8 ? 13.4 : 12.4, few = n < 12, cove = few ? [4.7, 5.6, 2.5] : null, hut = n < 26 ? (n === 1 ? [4.3, -0.9, 1.5] : n < 8 ? [1.3, 0.7, 1.5] : [-6.6, 1.8, 1.2]) : null;
		var slots = n === 1 ? [[-0.12, -0.12]] : n < 8 ? [[-0.26, -0.14], [0.3, -0.5], [0.68, -0.1], [-0.72, 0.06], [-0.36, 0.62], [0.06, 0.64], [-0.62, -0.5]] : null;
		var blocks = []; if (cove) blocks.push(cove); if (hut) blocks.push(hut);
		var put = settle(recs.map(function (q) { var s = Math.max(LEAST, q.size); return { s: s, foot: 0.16, wide: 0.125, high: 1 }; }), { from: from, edge: function (a) { return reach(a) * 0.93; }, blocks: blocks, slots: slots, room: n < 20 ? 0.05 : Math.min(1.15, 0.05 + (n - 17) * 0.026) });
		/* the headland: two low shelves of rock under the largest, a path down to the water */
		var b = S.build(), L = put[0] || { x: 0, z: 0, R: 1.5 }, step = 0;
		function shelf(cx, cz, a, c, h, y, word) { var d = S.dice(word), pts = [], N = 13; for (var i = 0; i < N; i++) { var q = i / N * 2 * PI, k = 0.86 + d() * 0.28; pts.push([cx + Math.sin(q) * a * k, cz - Math.cos(q) * c * k]); } b.slab(pts, h, { at: [0, y, 0], col: tint(S, 'c2', 'lit'), top: tint(S, 'c2', 'wash'), rough: 0.03 }); }
		if (few) { shelf(L.x - 0.3, L.z + 0.1, L.R * 1.4 + 0.4, L.R * 1.62 + 0.6, 0.34, 0, 'shelf'); step = 0.34; }
		if (cove) {
			var cx = cove[0], cz = cove[1], wp = [], sp = [], i, N = 16; for (i = 0; i < N; i++) { var q = i / N * 2 * PI, k = 1 + 0.13 * Math.sin(q * 2 + 0.7) + 0.06 * Math.sin(q * 5); var X = Math.sin(q) * k, Z = -Math.cos(q) * k, lim = reach(Math.atan2(cx + X * 2.6, cz + Z * 2)) * 0.93, dd = Math.hypot(cx + X * 2.6, cz + Z * 2), f = Math.min(1, lim / dd); wp.push([(cx + X * 2.6) * f, (cz + Z * 2) * f]); sp.push([(cx + X * 3.05) * f, (cz + Z * 2.45) * f]); }
			b.slab(sp, 0.07, { col: S.c('sand', 'pale') }).slab(wp, 0.1, { col: S.c('water', 'lit') }).slab(wp.map(function (p) { return [mix(p[0], cx, 0.28), mix(p[1], cz, 0.28)]; }), 0.125, { col: S.c('water') });
			rocks(S, b, die, cx + 2.5, cz - 1.1, 0.62, 4, 'c2', 'base'); rocks(S, b, die, cx - 1.6, cz + 1.5, 0.42, 3, 'c2', 'base'); rocks(S, b, die, cx + 1.5, cz + 1.0, 0.3, 2, 'c2', 'base');
			/* the path from the largest's door, and the steps down to the water */
			var sx = L.x, sz = L.z + L.R * 1.8 + 1.2, ex = cx - 1.5, ez = cz - 1.7, P = 7; for (i = 0; i < P; i++) { var t = i / (P - 1), px = mix(sx, ex, t) + Math.sin(t * PI) * -0.5, pz = mix(sz, ez, t) + Math.sin(t * PI) * 0.9, busy = put.some(function (p) { return p !== L && Math.hypot(px - p.x, pz - p.z) < p.R + 0.4; }) || (hut && Math.hypot(px - hut[0], pz - hut[1]) < hut[2]); if (!busy) b.drum(0.36, 0.32, 0.07, { at: [px, i ? 0 : 0.02, pz], scale: [1.25, 1, 0.85], sides: 7, turn: [0, i, 0], col: S.c('cream') }); }
			for (i = 0; i < 4; i++) b.box(1.05, 0.36 - i * 0.075, 0.3, { at: [cx - 1.15 + i * 0.2, 0, cz - 1.75 + i * 0.27], turn: [0, 0.62, 0], col: S.c('cream') });
		}
		if (hut) cottage(S, b, hut[0], hut[1], hut[2] * 0.92, few && n > 1 && n < 8 ? 0.3 : n === 1 ? -0.2 : 0.5);
		/* rocks at the sea's edge and low wind-bent bushes, never before a door */
		var free = function (x, z, k) { return put.every(function (p) { return Math.hypot(x - p.x, z - p.z) > p.R + k && !(z > p.z && z - p.z < 3 && Math.abs(x - p.x) < p.R + 0.4); }) && blocks.every(function (p) { return Math.hypot(x - p[0], z - p[1]) > p[2] + k; }); }, j, g = 0;
		for (j = 0; j < 40 && g < (few ? 7 : 5); j++) { var an = die() * 2 * PI, d2 = reach(an) * (0.8 + die() * 0.09), x = Math.sin(an) * d2, z = Math.cos(an) * d2; if (!free(x, z, 0.7)) continue; g++; if (g % 3) rocks(S, b, die, x, z, 0.38 + die() * 0.3, 3, 'c2', 'base'); else tree(S, b, x, z, 1.5 + die() * 0.6, 'c2', die, false); }
		if (S.night) recs.forEach(function (q, i) { var p = put[i]; if (!p || i >= own || p.s < 3 || n > 12) return; var a = clamp(p.x / F * 0.5, -0.4, 0.4), d = p.s * 0.2, y = few && i === 0 ? step : 0; spill(S, b, p.x + Math.sin(a) * d, y, p.z + Math.cos(a) * d, p.s * 0.055, a); });
		if (S.night && hut) { var ha = n > 1 && n < 8 ? 0.3 : n === 1 ? -0.2 : 0.5, hk = hut[2] * 0.92; spill(S, b, hut[0] + (-0.08 * Math.cos(ha) + 0.5 * Math.sin(ha)) * hk, 0, hut[1] + (0.08 * Math.sin(ha) + 0.5 * Math.cos(ha)) * hk, hk * 0.3, ha); }
		if (cove) hull(T, 1).forEach(function (g, i) { b.add(g, { at: [cove[0] + 0.55, 0.14, cove[1] + 0.55], turn: [0, -0.5, 0], scale: [1.7, 1.9, 1.9], col: i === 1 ? S.c('cream') : i ? S.c('sand', 'lit') : S.c('c2') }); });
		var scene = b.done('headland'); scene.scale.setScalar(u); node.add(scene);
		/* the lighthouses */
		var bed = null, lamp = null;
		recs.forEach(function (q, i) {
			var p = put[i]; if (!p) return; var k = TOWERS[worn[i]], w = k.wide, y = few && i === 0 ? step : 0, det = i >= own ? -1 : n < 8 ? 2 : n < 20 && i < 9 ? 1 : 0, sc = [p.s * w * u, p.s / w * u], turn = clamp(p.x / F * 0.5, -0.4, 0.4);
			if (i >= own) { bed = bed || S.build(); var one = tower(S, worn[i], q, -1); one.done().children.forEach(function (m) { m.geometry.rotateY(turn).scale(sc[0], sc[1], sc[0]).translate(p.x * u, 0, p.z * u); (tower.low = tower.low || []).push(m.geometry); }); things[q.id] = { at: [p.x * u, 0, p.z * u], h: p.H / w * u, r: p.R * u, node: null, bed: true }; return; }
			var g = tower(S, worn[i], q, det).done(q.id), out = stand(S, g, p.x * u, p.z * u, y * u, 1, turn); g.scale.set(sc[0], sc[1], sc[0]); node.add(out); things[q.id] = { at: [p.x * u, y * u, p.z * u], h: p.H / w * u, r: p.R * u, node: out };
			if (S.night && !q.lock && !lamp) { lamp = beam(S, 7.5 / p.s); lamp.position.set(0, 0.776, 0); var hold = new T.Group(); hold.add(lamp); hold.scale.set(sc[1], sc[1], sc[1]); hold.rotation.y = p.x < 1 ? PI + 0.25 : -0.25; out.add(hold); }
		});
		if (bed) { var one = pour(S, tower.low); tower.low = null; node.add(one); recs.slice(own).forEach(function (q) { if (things[q.id]) things[q.id].node = one; }); }
		return { node: node, things: things, r: r, hooks: isle.hooks, isle: isle };
	};
	/* light falling out of an open door: a wedge of warm ground, w wide at the sill, going out along turn */
	function spill(S, b, x, y, z, w, turn) { b.add(new S.T.ShapeGeometry(new S.T.Shape([[-0.5, 0], [0.5, 0], [1.15, -2.3], [0.5, -2.7], [-0.5, -2.7], [-1.15, -2.3]].map(function (p) { return new S.T.Vector2(p[0] * w, p[1] * w); }))).rotateX(-PI / 2), { at: [x, y + 0.03, z], turn: [0, turn, 0], col: S.c('gold', 'lit').lerp(tint(S, 'c2', 'pale'), 0.42), glow: true }); }
	/* many shapes already in place poured into one mesh */
	function pour(S, list) {
		var T = S.T, n = 0, at = 0, geo = new T.BufferGeometry(); list.forEach(function (g) { n += g.attributes.position.count; });
		['position', 'normal', 'color'].forEach(function (k) { var a = new Float32Array(n * 3), i = 0; list.forEach(function (g) { a.set(g.attributes[k].array, i); i += g.attributes[k].array.length; }); geo.setAttribute(k, new T.BufferAttribute(a, 3)); }); list.forEach(function (g) { g.dispose(); });
		var m = new T.Mesh(geo, S.skins[0]), out = new T.Group(); m.castShadow = m.receiveShadow = true; out.name = 'bed'; out.add(m); return out;
	}
	/* the keeper's cottage, w about half its length */
	function cottage(S, b, x, z, w, turn) {
		var c = Math.cos(turn), s = Math.sin(turn); function at(a, y, d) { return [x + a * c + d * s, y, z - a * s + d * c]; } var t = [0, turn, 0], white = S.c('cream'), blue = S.c('c2'), k = w;
		b.box(k * 1.7, k * 0.72, k * 0.95, { at: at(0, 0, 0), turn: t, col: S.c('cream', 'lit'), top: white }); b.roof(k * 1.16, k * 0.62, k * 1.9, { at: at(0, k * 0.7, 0), turn: [0, turn + PI / 2, 0], col: blue, top: tint(S, 'c2', 'lit') });
		b.box(k * 0.24, k * 0.62, k * 0.24, { at: at(k * 0.5, k * 0.92, -k * 0.12), turn: t, col: white }).box(k * 0.3, k * 0.07, k * 0.3, { at: at(k * 0.5, k * 1.52, -k * 0.12), turn: t, col: S.c('c2', 'deep') });
		b.box(k * 0.3, k * 0.5, k * 0.06, { at: at(-k * 0.08, 0, k * 0.475), turn: t, col: S.night ? S.c('glass') : blue, glow: true }).box(k * 0.5, k * 0.06, k * 0.3, { at: at(-k * 0.08, k * 0.54, k * 0.58), turn: t, col: S.c('c2', 'deep') });
		[-0.55, 0.42].forEach(function (a) { b.box(k * 0.3, k * 0.3, k * 0.05, { at: at(k * a, k * 0.24, k * 0.46), turn: t, col: S.c('c2', 'deep') }).box(k * 0.22, k * 0.22, k * 0.05, { at: at(k * a, k * 0.28, k * 0.485), turn: t, col: S.c('glass'), glow: true }); });
		b.box(k * 0.05, k * 0.26, k * 0.26, { at: at(k * 0.845, k * 0.26, 0), turn: t, col: S.c('glass'), glow: true });
	}

	/* ------------------------------------------------------------------ Cash: a boat for each, one unit long, its masthead a little over one unit up */
	/* sails: each is [foot forward, foot aft, head] as [x, y] and how far its back edge curves out; four corners make a gaff or a lug sail */
	var BOATS = [
		{ hull: 'c3', rail: 'cream', main: [[-0.02, 0.17], [-0.42, 0.19], [-0.02, 1.02]], jib: [[0.03, 0.17], [0.47, 0.13], [0.03, 0.88]], cloth: 'cream', fore: 'cream', cabin: 1, flag: 1 },
		{ hull: 'cream', rail: 'c3', main: [[-0.02, 0.17], [-0.43, 0.19], [-0.02, 0.98]], jib: [[0.03, 0.17], [0.47, 0.13], [0.03, 0.8]], cloth: 'cream', fore: 'c3', flag: 0 },
		{ hull: 'deep', rail: 'cream', main: [[-0.02, 0.17], [-0.46, 0.2], [-0.3, 0.98], [-0.02, 0.7]], jib: [[0.03, 0.17], [0.48, 0.13], [0.03, 0.7]], cloth: 'wash', fore: 'cream', cabin: 1, mast: 0.86, flag: 0 },
		{ hull: 'c3', rail: 'pale', main: [[0.2, 0.17], [-0.42, 0.19], [0.2, 1.02]], cloth: 'cream', band: 'c3', x: 0.21, flag: 1 },
		{ hull: 'cream', rail: 'deep', main: [[-0.05, 0.17], [-0.44, 0.19], [-0.05, 0.94]], jib: [[0.0, 0.17], [0.47, 0.13], [0.0, 0.8]], cloth: 'c3', fore: 'cream', x: -0.04, flag: 0 },
		{ hull: 'lit', rail: 'cream', main: [[0.34, 0.2], [-0.4, 0.24], [-0.12, 1.02]], cloth: 'cream', x: 0.04, mast: 0.74, yard: 1, flag: 0 },
		{ hull: 'deep', rail: 'pale', main: [[0.1, 0.17], [-0.24, 0.19], [0.1, 1.0]], jib: [[0.15, 0.17], [0.48, 0.13], [0.15, 0.84]], aft: [[-0.3, 0.2], [-0.52, 0.22], [-0.3, 0.68]], cloth: 'cream', fore: 'pale', x: 0.12, flag: 1 },
		{ hull: 'c3', rail: 'cream', main: [[0.16, 0.18], [-0.36, 0.19], [-0.24, 0.96], [0.12, 0.82]], cloth: 'pale', band: 'cream', x: 0.06, mast: 0.92, flag: 0 }
	];
	function sail(T, k, belly, rows, cols, only) {
		var m = heap(T), four = k.length === 4, th = 0.011, i, j, a = k[0], b = k[1], c = k[2], d = four ? k[3] : k[2];
		function at(u, v) { var L = [mix(a[0], d[0], v), mix(a[1], d[1], v)], R = [mix(b[0], c[0], v), mix(b[1], c[1], v)], out = Math.sin(v * PI) * 0.05 * (R[0] < L[0] ? -1 : 1) * (Math.abs(b[0] - a[0]) > 0.3 ? 1 : 0.4); return [mix(L[0], R[0], u) + out * u, mix(L[1], R[1], u), belly * 4 * u * (1.05 - u) * (0.35 + 0.65 * Math.sin((0.15 + v * 0.7) * PI)) * Math.abs(R[0] - L[0] || 0.0001) * 2]; }
		var v0 = only ? only[0] : 0, v1 = only ? only[1] : 1;
		for (j = 0; j < rows; j++) for (i = 0; i < cols; i++) { var p = mix(v0, v1, j / rows), q = mix(v0, v1, (j + 1) / rows), A = at(i / cols, p), B = at((i + 1) / cols, p), C = at((i + 1) / cols, q), D = at(i / cols, q), f = function (z) { return [z[0], z[1], z[2] - th]; }, away = b[0] < a[0];
			if (away) { m.q(B, A, D, C).q(f(A), f(B), f(C), f(D)); } else { m.q(A, B, C, D).q(f(B), f(A), f(D), f(C)); } }
		return m.geo();
	}
	function hull(T, det) {
		var S6 = det > 0 ? [[-0.5, 0.105, 0.15], [-0.3, 0.155, 0.128], [-0.05, 0.172, 0.12], [0.2, 0.14, 0.134], [0.38, 0.075, 0.158], [0.52, 0.004, 0.19]] : [[-0.5, 0.11, 0.15], [-0.05, 0.172, 0.12], [0.3, 0.11, 0.145], [0.52, 0.004, 0.19]], low = heap(T), rail = heap(T), deck = heap(T), i, s;
		function p(k, w, y) { return function (sg) { return [k[0] * (y < 0.05 ? 0.93 : 1), y < 0.05 ? y : k[2] * y, sg * k[1] * w]; }; }
		for (i = 0; i < S6.length - 1; i++) { var A = S6[i], B = S6[i + 1]; for (s = -1; s < 2; s += 2) { var a0 = p(A, 0.66, -0.02)(s), a1 = p(A, 0.95, 0.72)(s), a2 = p(A, 1.04, 1)(s), b0 = p(B, 0.66, -0.02)(s), b1 = p(B, 0.95, 0.72)(s), b2 = p(B, 1.04, 1)(s); if (s > 0) { low.q(a0, b0, b1, a1); rail.q(a1, b1, b2, a2); } else { low.q(b0, a0, a1, b1); rail.q(b1, a1, a2, b2); } } var y = 0.95; deck.q([A[0], A[2] * y, A[1]], [B[0], B[2] * y, B[1]], [B[0], B[2] * y, -B[1]], [A[0], A[2] * y, -A[1]]); }
		var t = S6[0]; low.q([t[0] * 0.93, -0.02, -t[1] * 0.66], [t[0] * 0.93, -0.02, t[1] * 0.66], [t[0], t[2] * 0.72, t[1] * 0.95], [t[0], t[2] * 0.72, -t[1] * 0.95]); rail.q([t[0], t[2] * 0.72, -t[1] * 0.95], [t[0], t[2] * 0.72, t[1] * 0.95], [t[0], t[2], t[1] * 1.04], [t[0], t[2], -t[1] * 1.04]);
		return [low.geo(), rail.geo(), deck.geo()];
	}
	function boat(S, look, det, moor) {
		var T = S.T, k = BOATS[look], b = S.build(), H = hull(T, det), step = { deep: 1, lit: 1, pale: 1, wash: 1 }, X = k.x === undefined ? 0 : k.x, R = det > 2 ? 7 : det > 1 ? 4 : det > 0 ? 3 : 2, C = det > 2 ? 4 : det > 1 ? 3 : 2;
		function c(n) { return n === 'c3' ? S.c('c3') : step[n] ? tint(S, 'c3', n) : S.c(n); }
		var foot = k.hull === 'cream' ? S.c('cream') : c(k.hull); b.add(H[0], { col: foot.clone().lerp(S.c('c3', 'dark'), k.hull === 'cream' ? 0.16 : 0.3), top: foot }); b.add(H[1], { col: c(k.rail) }); b.add(H[2], { col: S.c('sand', 'lit') });
		if (det < 0) { b = S.build(); var e = heap(T), z = 0.15, B0 = [0.52, 0.17, 0], m1 = [-0.1, 0.13, z], m2 = [-0.1, 0.13, -z], s1 = [-0.5, 0.14, z * 0.7], s2 = [-0.5, 0.14, -z * 0.7], w1 = [-0.46, 0, 0.05], w2 = [-0.46, 0, -0.05], w3 = [0.4, 0, 0]; e.q(w1, w3, B0, m1).t(w1, m1, s1).q(w3, w2, m2, B0).t(w2, s2, m2).q(w2, w1, s1, s2); b.add(e.geo(), { col: foot }); e = heap(T); e.t(m1, B0, m2).q(s1, m1, m2, s2); b.add(e.geo(), { col: S.c('sand', 'lit') }); b.add(sail(T, k.main.length === 4 ? k.main : [[0.12, 0.16], [-0.4, 0.18], [0.02, 1]], 0.1, 1, 1), { col: c(k.cloth) }); return b; }
		/* the well she is steered from, and a cabin */
		b.box(0.2, 0.012, 0.15, { at: [-0.31, 0.126, 0], col: S.c('c3', 'dark') });
		if (k.cabin && det > 0) { b.box(0.24, 0.07, 0.17, { at: [0.09, 0.115, 0], col: S.c('cream') }).box(0.28, 0.014, 0.2, { at: [0.09, 0.183, 0], col: S.c('c3', 'deep') }); if (det > 1) [0.02, 0.15].forEach(function (x) { b.box(0.045, 0.028, 0.178, { at: [x, 0.138, 0], col: S.c('glass'), glow: true }); }); }
		var top = k.mast || 1.05; b.drum(0.012, 0.008, top - 0.1, { at: [X, 0.1, 0], sides: 5, col: S.c('c3', 'dark') });
		/* the sail and its boom swing out a little, so she has a shape from ahead as well as from the side */
		var out = 0.24, px = k.main[0][0], piv = function (z) { return [px - px * Math.cos(out) + z * Math.sin(out), 0, px * Math.sin(out) + z * Math.cos(out)]; }, tn = [0, out, 0];
		b.add(sail(T, k.main, 0.1, R, C), { at: piv(0), turn: tn, col: c(k.cloth), top: k.cloth === 'c3' ? tint(S, 'c3', 'lit') : c(k.cloth) });
		if (k.band && det > 0) { [-0.0035, 0.0035].forEach(function (z) { b.add(sail(T, k.main, 0.1, 1, C, [0.4, 0.56]), { at: piv(z), turn: tn, col: c(k.band) }); }); }
		if (k.jib) b.add(sail(T, k.jib, 0.085, R, det > 2 ? 3 : 2), { col: c(k.fore), top: k.fore === 'c3' ? tint(S, 'c3', 'lit') : c(k.fore) });
		if (k.aft) { b.add(sail(T, k.aft, 0.1, 2, 2), { col: c(k.cloth) }).drum(0.009, 0.006, 0.6, { at: [-0.29, 0.1, 0], sides: 4, col: S.c('c3', 'dark') }); }
		if (det > 0) { var A = k.main[0], B = k.main[1], w = Math.hypot(B[0] - A[0], B[1] - A[1]); b.add(new T.BoxGeometry(w + 0.03, 0.013, 0.016).rotateZ(Math.atan2(A[1] - B[1], A[0] - B[0])).translate((A[0] + B[0]) / 2, (A[1] + B[1]) / 2 - 0.014, 0), { at: piv(0), turn: tn, col: S.c('c3', 'dark') }); if (k.yard) { var h = k.main[2]; b.add(new T.BoxGeometry(Math.hypot(h[0] - A[0], h[1] - A[1]) + 0.1, 0.014, 0.014).rotateZ(Math.atan2(h[1] - A[1], h[0] - A[0])).translate((A[0] + h[0]) / 2, (A[1] + h[1]) / 2, 0), { at: piv(0), turn: tn, col: S.c('c3', 'dark') }); } }
		if (k.flag || det > 1) { var f = heap(T), y = top; f.t([X, y - 0.01, 0.004], [X - 0.15, y - 0.045, 0.004], [X, y - 0.08, 0.004]).t([X - 0.15, y - 0.045, 0.002], [X, y - 0.01, 0.002], [X, y - 0.08, 0.002]); b.drum(0.006, 0.004, 0.1, { at: [X, top - 0.1, 0], sides: 4, col: S.c('c3', 'dark') }); b.add(f.geo(), { col: tint(S, 'c3', k.flag ? 'base' : 'lit') }); }
		/* her line to the buoy she lies to, and the small lamp she carries at night */
		if (moor) { bead(S, b, 0.036, { at: [0.72, 0.016, 0.02], col: S.c('cream') }); var l = heap(T); l.q([0.5, 0.176, -0.004], [0.72, 0.03, 0.016], [0.72, 0.036, 0.024], [0.5, 0.183, 0.004]).q([0.72, 0.03, 0.016], [0.5, 0.176, -0.004], [0.5, 0.183, 0.004], [0.72, 0.036, 0.024]); b.add(l.geo(), { col: S.c('c3', 'dark') }); }
		if (S.night) bead(S, b, 0.021, { at: [X, top + 0.012, 0], col: S.c('glass').multiplyScalar(4) });
		return b;
	}
	Models.cash = function (S, o) {
		var T = S.T, r = o.r || 5, u = r / F, recs = o.recs || [], n = recs.length, isle = isleOf(S, 'c3', r, 'cash'), node = new T.Group(), things = {}, reach = rim(isle, r), die = S.dice('lagoon'), own = n > 40 ? 28 : n, worn = looks(S, recs, BOATS.length), N = 48, b = S.build(), i, j;
		node.name = 'cash'; fresh(S, isle.node, 'c3'); node.add(isle.node);
		var MOUTH = -0.5, GAPE = 0.17, WIND = -0.34; /* where the water leaves, how wide, and which way every boat lies: all one way, to the wind, which is what makes it a harbour */
		function shore(a) { return reach(a) * (0.835 + 0.02 * Math.sin(a * 3 + 1.2) + 0.012 * Math.sin(a * 7)); }
		function P(a, d, y) { return [Math.sin(a) * d, y, Math.cos(a) * d]; }
		/* still water, in three depths */
		var W = 0.1, tones = [S.c('water', 'pale'), S.c('water', 'lit'), S.c('water')], cut = [1.02, 0.9, 0.7, 0]; for (j = 0; j < 3; j++) { var w = heap(T); for (i = 0; i < N; i++) { var a0 = i / N * 2 * PI, a1 = (i + 1) / N * 2 * PI, k0 = shore(a0), k1 = shore(a1), g0 = 1 + 0.03 * Math.sin(a0 * 4 + j * 2), g1 = 1 + 0.03 * Math.sin(a1 * 4 + j * 2), f0 = j ? g0 : 1, f1 = j ? g1 : 1, h0 = 1 + 0.03 * Math.sin(a0 * 4 + j * 2 + 2), h1 = 1 + 0.03 * Math.sin(a1 * 4 + j * 2 + 2); if (cut[j + 1]) w.q(P(a0, k0 * cut[j] * f0, W), P(a1, k1 * cut[j] * f1, W), P(a1, k1 * cut[j + 1] * h1, W), P(a0, k0 * cut[j + 1] * h0, W)); else w.t(P(a0, k0 * cut[j] * f0, W), P(a1, k1 * cut[j] * f1, W), [0, W, 0]); } b.add(w.geo(), { col: tones[j] }); }
		/* the ring of land: a strip of sand, a soft bank, open where the water leaves */
		var from = MOUTH + GAPE, to = MOUTH + 2 * PI - GAPE, M = 44, sand = heap(T), bank = heap(T), over = heap(T), prev = null, d2 = S.dice('bank'), bumps = []; for (i = 0; i <= M; i++) bumps.push(0.8 + d2() * 0.4);
		for (i = 0; i <= M; i++) { var a = mix(from, to, i / M), end = Math.min(1, Math.min(i, M - i) / 3), s0 = shore(a), rr = reach(a), hh = 0.13 + 0.2 * end * bumps[i], back = 0.34 * end * Math.max(0, -Math.cos(a)), row = [P(a, s0 * 0.955, 0.06), P(a, s0 * 1.03, 0.16), P(a, mix(s0 * 1.03, rr, 0.3 + 0.1 * bumps[i]), hh + back), P(a, mix(s0, rr, 0.78), (hh + back) * 0.9), P(a, rr * 0.985, 0.0)]; if (prev) { sand.q(prev[0], prev[1], row[1], row[0]); bank.q(prev[1], prev[2], row[2], row[1]).q(prev[2], prev[3], row[3], row[2]); over.q(prev[3], prev[4], row[4], row[3]); } prev = row; }
		b.add(sand.geo(), { col: S.c('sand', 'pale') }); var grass = tint(S, 'c3', 'pale'), crest = grass.clone().lerp(tint(S, 'c3', 'wash'), 0.45); b.add(bank.geo(), { col: grass, rough: 0.035 }); b.add(over.geo(), { col: crest, rough: 0.03 });
		fall(S, b, MOUTH, shore(MOUTH), reach(MOUTH), W);
		/* the jetty from the right, with its lamp */
		var JA = 1.62, jr = shore(JA), len = n > 26 ? 2.6 : 3.7, white = S.c('cream'), q; for (q = 0; q < 9; q++) b.box(len / 9 * 0.86, 0.09, 0.86, { at: [Math.sin(JA) * (jr + 0.35) - (q + 0.5) * len / 9, 0.42, Math.cos(JA) * jr], col: white });
		var jx = Math.sin(JA) * (jr + 0.35) - len, jz = Math.cos(JA) * jr; b.box(1.0, 0.09, 1.7, { at: [jx - 0.35, 0.425, jz], col: white }); [[0.1, 0.36], [0.1, -0.36], [1.5, 0.36], [1.5, -0.36], [2.6, 0.36], [2.6, -0.36], [-0.75, 0.75], [-0.75, -0.75], [0.05, 0.75], [0.05, -0.75]].forEach(function (p) { if (p[0] < len) b.drum(0.075, 0.075, 0.62, { at: [jx + p[0], 0, jz + p[1]], sides: 6, col: S.c('c3', 'dark') }); });
		b.drum(0.045, 0.035, 1.5, { at: [jx - 0.7, 0.5, jz - 0.62], sides: 5, col: S.c('c3', 'dark') }).box(0.2, 0.24, 0.2, { at: [jx - 0.7, 2.0, jz - 0.62], col: S.c('gold'), glow: true }).drum(0.21, 0.03, 0.15, { at: [jx - 0.7, 2.23, jz - 0.62], sides: 6, col: S.c('c3', 'deep') });
		/* the boathouse, its doors on the water */
		var BA = 2.42, br = shore(BA), hx = Math.sin(BA) * (br + 0.1), hz = Math.cos(BA) * (br + 0.1), face = BA + PI, k = 1.12; boathouse(S, b, hx, hz, k, face);
		/* a channel buoy, and a line of floats before the fall so that no boat drifts over */
		var fa = MOUTH, fr = shore(fa) * 0.86; for (q = -3; q <= 3; q++) bead(S, b, 0.14, { at: [Math.sin(fa) * fr + Math.cos(fa) * q * 0.46, W + 0.04, Math.cos(fa) * fr - Math.sin(fa) * q * 0.46], col: q % 2 ? white : S.c('c3') });
		var bx = 1.5, bz = 6.9; b.drum(0.36, 0.36, 0.17, { at: [bx, W - 0.04, bz], sides: 9, col: S.c('c3', 'deep') }).drum(0.3, 0.22, 0.3, { at: [bx, W + 0.13, bz], sides: 9, col: S.c('c3') }).drum(0.22, 0.15, 0.26, { at: [bx, W + 0.43, bz], sides: 9, col: white }).drum(0.15, 0.09, 0.24, { at: [bx, W + 0.69, bz], sides: 9, col: S.c('c3') }).ball(0.1, { at: [bx, W + 1.02, bz], col: S.c('gold'), glow: true });
		/* trees at the back and rocks by the water */
		[[2.95, 2.3, 1], [3.2, 1.7, 0], [-2.55, 2.1, 0], [-2.3, 1.5, 0], [-1.72, 1.8, 1], [1.12, 1.35, 0], [2.02, 1.6, 0]].forEach(function (t) { var rr = mix(shore(t[0]), reach(t[0]), 0.55); tree(S, b, Math.sin(t[0]) * rr, Math.cos(t[0]) * rr, t[1], 'c3', die, t[2], 0.26 + 0.3 * Math.max(0, -Math.cos(t[0]))); });
		[[-0.2, 0.34], [-0.82, 0.42], [0.62, 0.34], [-1.4, 0.36]].forEach(function (t) { var rr = shore(t[0]) * 1.03; rocks(S, b, die, Math.sin(t[0]) * rr, Math.cos(t[0]) * rr, t[1], 3, 'c3', 'base', 0.14); });
		/* light lying on still water */
		[[-3.4, 5.1, 1.5], [3.6, 4.9, 1.1], [-5.2, -0.4, 1.0], [0.6, 3.4, 1.3], [3.9, -3.9, 1.2], [-2.4, -5.6, 1.6], [-0.6, 6.3, 0.8]].forEach(function (p) { b.box(p[2], 0.012, 0.055, { at: [p[0], W, p[1]], col: S.c('water', 'pale') }).box(p[2] * 0.5, 0.012, 0.05, { at: [p[0] + p[2] * 0.4, W, p[1] + 0.22], col: S.c('water', 'pale') }); });
		if (S.night) [[jx - 0.7, jz + 0.35, 1], [bx, bz + 0.42, 0.7], [hx - Math.sin(BA) * 2.3, hz - Math.cos(BA) * 2.3, 1.1]].forEach(function (p) { [0.5, 0.36, 0.42, 0.24, 0.16].forEach(function (w, i) { b.box(w * p[2], 0.012, 0.05, { at: [p[0] + (i % 2 ? 0.05 : -0.04), W + 0.004, p[1] + i * 0.17], col: S.c('gold').lerp(S.c('water'), 0.15 + i * 0.13), glow: true }); }); });
		var scene = b.done('lagoon'); scene.scale.setScalar(u); node.add(scene);
		/* the boats */
		var blocks = [[jx - 0.1, jz, 1.2], [jx + 1.6, jz, 0.8], [jx + len - 0.4, jz, 0.8], [hx - Math.sin(BA) * 1.4, hz - Math.cos(BA) * 1.4, 1.2], [Math.sin(fa) * fr * 1.02, Math.cos(fa) * fr * 1.02, 1.5], [bx, bz, 0.55]];
		var put = settle(recs.map(function (q) { return { s: Math.max(LEAST, q.size), foot: 0.56, wide: 0.5, high: 1.05 }; }), { from: n === 1 ? 7.4 : n < 8 ? 6.6 : 5.6, squash: 1.75, turn: WIND, edge: function (a) { return shore(a) * 0.95; }, blocks: blocks, slots: n === 1 ? [[-0.05, -0.05]] : null, room: n < 20 ? 0.07 : Math.min(0.42, 0.07 + (n - 17) * 0.009) });
		var low = [];
		recs.forEach(function (q, i) {
			var p = put[i]; if (!p) return; var turn = WIND + (S.dice(q.id + 'lies')() - 0.5) * 0.16, sc = p.s * u, at = [p.x * u, W * u, p.z * u]; things[q.id] = { at: at, h: 1.05 * sc, r: 0.5 * sc, node: null };
			if (i >= own) { boat(S, worn[i], -1).done().children.forEach(function (m) { m.geometry.rotateY(turn).scale(sc, sc, sc).translate(at[0], at[1], at[2]); low.push(m.geometry); }); things[q.id].bed = true; return; }
			var out = stand(S, boat(S, worn[i], n < 24 && p.s > 3 ? 3 : n < 24 && p.s > 1.4 ? 2 : p.s > 0.75 && (n < 24 || i < 10) ? 1 : 0, p.s > 1.1).done(q.id), at[0], at[2], at[1], sc, turn); node.add(out); things[q.id].node = out;
		});
		if (low.length) { var one = pour(S, low); node.add(one); recs.slice(own).forEach(function (q) { if (things[q.id]) things[q.id].node = one; }); }
		return { node: node, things: things, r: r, hooks: isle.hooks, isle: isle };
	};
	/* the water going over: one sheet in seven folds that bends over the lip, opens a little as it falls and is gone into a small cloud of its own mist */
	function fall(S, b, a, r0, r1, y0) {
		var T = S.T, dx = Math.sin(a), dz = Math.cos(a), n = 7, wide = 2.7, i, j, R = 10, L = 5.6, tip = [0.5, 0.78, 0.92, 1, 0.9, 0.8, 0.44], cols = ['pale', 'lit', 'wash', 'lit', 'pale', 'base', 'pale'], run = 0.24;
		function at(i, t, k) {
			var s = i / n - 0.5, out, y, q = Math.max(0, (t - run) / (1 - run)) * k, w = wide * (t < run ? mix(1.5, 1, t / run) : 1 - 0.2 * Math.sin(q * PI * 0.8) + 0.16 * q * q);
			if (t < run) { out = mix(r0 * 0.95, r1 + 0.02, t / run); y = y0 + 0.015; } else { out = r1 + 0.02 + 1.05 * Math.pow(q, 0.55); y = y0 + 0.015 - L * Math.pow(q, 1.7); }
			out += 0.3 * (1 - 4 * s * s) * Math.min(1, t * 3); return [dx * out + dz * s * w, y, dz * out - dx * s * w];
		}
		for (i = 0; i < n; i++) {
			var m = heap(T), K = 0.86 + 0.14 * tip[i], fold = i % 2 ? 0.09 : 0; for (j = 0; j < R; j++) {
				var t0 = j / R, t1 = (j + 1) / R, k = function (t) { return t > 0.8 ? Math.pow((t - 0.8) / 0.2, 1.6) * 0.42 : 0; }, f = function (p, d) { return [p[0] - dx * d, p[1], p[2] - dz * d]; }, A = f(at(i + k(t0), t0, K), fold), B = f(at(i + 1 - k(t0), t0, K), fold), C = f(at(i + 1 - k(t1), t1, K), fold), D = f(at(i + k(t1), t1, K), fold); m.q(D, C, B, A); if (t1 > run) m.q(f(A, 0.2), f(B, 0.2), f(C, 0.2), f(D, 0.2)).q(D, A, f(A, 0.2), f(D, 0.2)).q(B, C, f(C, 0.2), f(B, 0.2));
			} b.add(m.geo(), { col: tint2(S, 'wash'), top: tint2(S, cols[i]) });
		}
		/* the mist it ends in */
		[[-0.95, 0, 0.78], [0.05, 0.16, 1.08], [1.0, -0.02, 0.84], [1.78, -0.16, 0.5], [-1.68, -0.12, 0.46]].forEach(function (p) { var o = r1 + 1.05 + p[1] * 0.4; b.ball(p[2], { fine: p[2] > 0.6 ? 2 : 1, soft: true, at: [dx * o + dz * p[0], y0 - L * 0.97 + p[2] * 0.26 + p[1], dz * o - dx * p[0]], scale: [1, 0.72, 0.86], col: tint2(S, 'pale'), top: tint2(S, 'wash').lerp(S.c('water', 'wash'), 0.5) }); });
	}
	function tint2(S, k) { return k === 'base' ? S.c('water') : S.c('water').lerp(S.c('cream', 'wash'), { lit: 0.24, pale: 0.5, wash: 0.8 }[k]); }
	function boathouse(S, b, x, z, k, turn) {
		var c = Math.cos(turn), s = Math.sin(turn), t = [0, turn, 0], white = S.c('cream'); function at(a, y, d) { return [x + (a * c + d * s) * k, y * k, z + (-a * s + d * c) * k]; }
		b.box(k * 1.9, k * 1.05, k * 2.0, { at: at(0, 0.25, 0), turn: t, col: S.c('cream', 'lit'), top: white }).roof(k * 2.3, k * 0.95, k * 2.35, { at: at(0, 1.26, 0), turn: t, col: S.c('c3'), top: tint(S, 'c3', 'lit') }).box(k * 1.9, k * 0.3, k * 2, { at: at(0, 0, 0), turn: t, col: S.c('c3', 'deep') });
		b.box(k * 1.1, k * 0.95, k * 0.06, { at: at(0, 0.16, 1.0), turn: t, col: S.c('c3', 'dark') }).box(k * 1.3, k * 0.1, k * 0.1, { at: at(0, 1.1, 1.02), turn: t, col: S.c('c3') }).box(k * 0.09, k * 0.95, k * 0.1, { at: at(-0.6, 0.16, 1.02), turn: t, col: S.c('c3') }).box(k * 0.09, k * 0.95, k * 0.1, { at: at(0.6, 0.16, 1.02), turn: t, col: S.c('c3') });
		b.box(k * 0.26, k * 0.26, k * 0.06, { at: at(0, 1.45, 1.0), turn: t, col: S.c('glass'), glow: true }); [-0.5, 0.45].forEach(function (d) { b.box(k * 0.06, k * 0.36, k * 0.34, { at: at(0.945, 0.68, d), turn: t, col: S.c('glass'), glow: true }).box(k * 0.06, k * 0.36, k * 0.34, { at: at(-0.945, 0.68, d), turn: t, col: S.c('glass'), glow: true }); });
		b.box(k * 1.0, k * 0.07, k * 1.1, { at: at(0, 0.1, 1.5), turn: t, col: white });
	}
})();
