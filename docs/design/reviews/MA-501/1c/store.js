/* MA-501, option 1c, Cut open: what a thing keeps its money in, when that is not the ground under a home. A deposit is its own safe, cut down one side with its door swung open;
   a bank branch and a market hall stand on a strongroom or a store, cut the same way. Used by 1c/cut.js alone.
   Store.shape(what) -> where the knife went and how large it is: x0 x1 z0 f (the room inside), wall, foot, roof, HI (the room's height, where it is fixed), A B C (the two cut faces' corners)
   Store.ground Store.shell Store.pile Store.due Store.paving Store.front    each makes one part of it, out of the same solids and colours as everything else
   Every height that stands for money is its amount, from the floor up, on one scale. A safe's ceiling is what the deposit comes to on its last day, so the room left in it is what is still to come. */
(function () {
	'use strict';
	var PI = Math.PI, TAU = PI * 2, SAFE = 3.1;
	function mix(a, b, f) { return a + (b - a) * f; }
	function corners(z) { z.A = [z.x0, z.f]; z.B = [z.x1, z.f]; z.C = [z.x1, z.z0]; z.zb = z.z0 - z.back; z.fold = function () { return 0; }; return z; }
	function shape(what) {
		if (what === 'safe') return corners({ what: what, k: SAFE, x0: -0.7 * SAFE, x1: 0.7 * SAFE, z0: -0.56 * SAFE, f: 0.66 * SAFE, wall: 0.19 * SAFE, back: 0.36, foot: 0.31 * SAFE, slab: 0.16 * SAFE, roof: 0.16 * SAFE, HI: 1.4 * SAFE, W: 8.9, cx: -1.2, W2: 7.5, cx2: -0.8, low: 2.05, OUT: [0, 0.8], GAP: 0, high: 0.75 });
		return corners({ what: what, x0: -2.5, x1: 2.75, z0: -1.85, f: 1.6, wall: 0.45, back: 0.34, foot: 0.3, slab: 0.3, roof: 0, HI: what === 'vault' ? 2.5 : 3.7, W: 7.3, cx: 0, W2: 7.3, cx2: -0.2, low: 1.5, OUT: [0.1, 1.5], GAP: 0.5, high: 4 });
	}
	/* the room's own outline seen from above, back first, as the land's is: what the line of today's height runs along */
	function ring(z) { return [[z.x0, z.f], [z.x0, z.z0], [z.x1, z.z0], [z.x1, z.f]].map(function (p) { return { x: p[0], z: p[1], in: true }; }); }
	function skinned(node, skin, name) { node.traverse(function (m) { if (name) m.name = name; if (m.isMesh && skin) m.material = skin; }); return node; }

	/* the ground it stands on: a paved floor on a short piece of rock, hung in the sky like every island of his */
	function ground(S, P, z, die, kit) {
		var g = new S.T.Group(), h = kit.Heap(S.T), N = 32, i, j, one = new S.T.Color(), ax = (z.x1 - z.x0) / 2 + z.wall + 0.5, az = (z.f - z.zb) / 2 + 0.5, mx = (z.x0 + z.x1) / 2 + (z.what === 'safe' ? 0 : -0.16), mz = (z.f + z.zb) / 2, y0 = -z.foot;
		var flag = P.mix(S.c('stone', 'pale'), P.turf, 0.55), flag2 = P.mix(flag, P.turfLit, 0.5), lip = P.mix(P.turf, P.turfLit, 0.3), dark = P.rockDark, rings = [[1, 0], [1.015, -0.13], [0.985, -0.2], [0.9, -0.48], [0.64, -0.86], [0.34, -1.12]].map(function (q, r) {
			var o = []; for (i = 0; i < N; i++) { var a = i / N * TAU + 0.05, c = Math.cos(a), s = Math.sin(a), k = Math.pow(Math.pow(Math.abs(c), 5) + Math.pow(Math.abs(s), 5), -0.2) * q[0] * (r > 2 ? 1 + (die() - 0.5) * 0.12 : 1); o.push([mx + c * k * ax, y0 + q[1] + (r > 2 ? (die() - 0.5) * 0.16 : 0), mz + s * k * az]); } return o;
		});
		for (j = 0; j < rings.length - 1; j++) for (i = 0; i < N; i++) { var n = (i + 1) % N, c1 = one.copy(j < 1 ? lip : j < 2 ? dark : P.mix(P.rock, dark, 0.15 + j * 0.13)).multiplyScalar(0.92 + die() * 0.14).clone(), c2 = one.copy(j < 1 ? lip : j < 2 ? dark : P.mix(P.rock, dark, 0.2 + j * 0.13)).multiplyScalar(0.92 + die() * 0.14).clone(); h.t(rings[j][i], rings[j][n], rings[j + 1][i], c1).t(rings[j + 1][i], rings[j][n], rings[j + 1][n], c2); }
		var last = rings[rings.length - 1]; for (i = 0; i < N; i++) { h.t(last[i], last[(i + 1) % N], [mx + 0.2, y0 - 1.34, mz + 0.1], dark); h.t(rings[0][i], [mx, y0, mz], rings[0][(i + 1) % N], i % 2 ? flag : flag2); }
		g.add(h.mesh(S.skins[0]));
		var b = S.build(); for (i = 0; i < 5; i++) { var x = mx + mix(-0.9, 0.9, i / 4) * ax; b.box(0.03, 0.012, az * 1.5, { at: [x, y0, mz], col: P.mix(flag, dark, 0.28) }); } for (i = 0; i < 4; i++) b.box(ax * 1.78, 0.012, 0.03, { at: [mx, y0, mz + mix(-0.72, 0.72, i / 3) * az], col: P.mix(flag, dark, 0.28) }); g.add(b.done('floor')); return g;
	}

	/* a wall of blocks between two corners, `deep` thick */
	function blocks(b, S, P, tone, x, zz, w, d, h, die, way) {
		var rows = Math.max(1, Math.round(h / 0.46)), rh = h / rows, n = Math.max(1, Math.round((way === 'x' ? w : d) / 0.95)), i, j, stone = P.mix(S.c('sand'), S.c(tone, 'pale'), 0.4), tint = [stone, P.mix(stone, S.c('cream'), 0.28), P.mix(stone, S.c('stone'), 0.16)];
		b.box(w - 0.05, h, d - 0.05, { at: [x, 0, zz], col: P.mix(stone, S.c(tone, 'dark'), 0.62) });
		for (j = 0; j < rows; j++) for (i = 0; i < n + (j % 2 ? 1 : 0); i++) { var L = way === 'x' ? w : d, a = Math.max(0, (i - (j % 2 ? 0.5 : 0)) / n), z = Math.min(1, (i + (j % 2 ? 0.5 : 1)) / n), len = L * (z - a) - 0.035, mid = -L / 2 + L * (a + z) / 2, c = tint[Math.floor(die() * 3)]; b.box(way === 'x' ? len : w, rh - 0.035, way === 'x' ? d : len, { at: [x + (way === 'x' ? mid : 0), j * rh + 0.017, zz + (way === 'x' ? 0 : mid)], col: c, top: P.mix(c, S.c('cream'), 0.12) }); }
	}

	/* ---- the shell: what is left of it once the knife has been through ---- */
	function shell(S, P, tone, z, H, die) {
		var T = S.T, g = new T.Group(), b = S.build(), C = window.Pic.Paint(S, tone), p = window.Pic.Place(S, b), ox = z.wall - z.x0, w = z.x1 - z.x0, d = z.f - z.zb, mz = (z.f + z.zb) / 2, out = { node: g };
		if (z.what === 'safe') {
			var r = 0.46, arc = window.Pic.arc, steel = C.tone.clone(), body = { col: steel, top: steel.clone().lerp(C.lit, 0.32), bevel: 0.05 }, low = -z.slab, top = H + z.roof, fill = P.mix(S.c('stone', 'pale'), S.c('cream'), S.night ? 0.05 : 0.4), lining = S.night ? P.mix(C.deep, C.lit, 0.3) : P.mix(C.wash, C.lit, 0.16);
			p.cut([[z.x1, low]].concat(arc(-ox + r, low + r, r, -PI / 2, -PI, 4), arc(-ox + r, top - r, r, PI, PI / 2, 4), [[z.x1, top], [z.x1, H], [z.x0, H], [z.x0, 0], [z.x1, 0]]), d, Object.assign({ at: [0, 0, mz] }, body));
			b.box(w + 0.3, H + 0.4, z.back, { at: [(z.x0 + z.x1) / 2 - 0.15, -0.2, z.zb + z.back / 2], col: steel });
			/* inside it is pale, so that the room that is left can be seen from across the room */
			b.box(w, H, 0.04, { at: [(z.x0 + z.x1) / 2, 0, z.z0 + 0.02], col: lining, top: P.mix(lining, C.tone, 0.12) }).box(0.04, H, d - z.back, { at: [z.x0 + 0.02, 0, (z.f + z.z0) / 2], col: P.mix(lining, C.tone, 0.16) });
			/* the face of the cut: a skin of steel, and what a safe is filled with */
			b.box(0.03, z.slab * 0.46, d - 0.2, { at: [z.x1 + 0.006, low + z.slab * 0.27, mz], col: fill }).box(0.03, z.roof * 0.46, d - 0.2, { at: [z.x1 + 0.006, H + z.roof * 0.27, mz], col: fill }).box(0.03, H + 0.5, z.back * 0.46, { at: [z.x1 + 0.006, -0.25, z.zb + z.back / 2], col: fill });
			[-1, 1].forEach(function (s) { [-1, 1].forEach(function (f) { b.drum(0.4, 0.55, 0.15 * z.k, { at: [s * 0.6 * z.k, -z.foot, mz + f * 0.42 * z.k * 0.9], col: C.line, sides: 10 }); }); });
			g.add(b.done('shell')); g.children[0].traverse(function (m) { m.castShadow = false; }); out.top = function (k) { g.scale.y = k; };
			return out;
		}
		blocks(b, S, P, tone, z.x0 - z.wall / 2, mz, z.wall, d, H, die, 'z'); blocks(b, S, P, tone, (z.x0 + z.x1) / 2, z.zb + z.back / 2, w, z.back, H, die, 'x'); var tall = b.done('walls'); tall.traverse(function (m) { m.castShadow = false; }); g.add(tall);
		var b2 = S.build(), slab = P.mix(S.c('stone', 'lit'), S.c(tone, 'pale'), 0.45); b2.box(w + z.wall + 0.06, z.slab, d + 0.06, { at: [(z.x0 - z.wall + z.x1) / 2, -z.slab, mz], col: P.mix(slab, S.c(tone, 'dark'), 0.35), top: slab }); g.add(b2.done('floor')); out.top = function (k) { tall.scale.y = Math.max(0.001, k); }; return out;
	}

	/* ---- the safe's door: MA-503's own, dial, gold ring, hinges and all; and on its inside the time lock, whose gold is the part of the term that is over ---- */
	function door(S, tone, z, full, lock) {
		var T = S.T, k = z.k, C = window.Pic.Paint(S, tone), bin = S.build(), b = S.build(), made = window.Things.of('fixed_deposit', 'a'), hang = new T.Group(); bin.lit = S.build(); b.lit = S.build();
		function tap(pl) { var sub = pl.sub; pl.sub = function (at, turn, n) { return at && Math.abs(at[0] + 0.69) < 0.01 && at[2] > 0.5 ? window.Pic.Place(S, b) : tap(sub(at, turn, n)); }; return pl; }
		made.draw(tap(window.Pic.Place(S, bin)), C, { S: S, die: S.dice('door'), full: full, t: 1, lock: !!lock }); bin.done('').traverse(function (m) { if (m.geometry) m.geometry.dispose(); });
		var q = window.Pic.Place(S, b).sub([0.69, 0, 0]), back = -0.1, i; q.box(1.14, 1.1, 0.05, { at: [0, 0.12, back], col: C.tone, top: C.lit });
		for (i = 0; i < 3; i++) q.add(new T.CylinderGeometry(0.06, 0.06, 0.2, 8).rotateZ(PI / 2), { at: [0.66, 0.24 + i * 0.43, back + 0.04], col: C.gold, top: C.white }); [0.24, 0.67, 1.1].forEach(function (y) { q.box(1.2, 0.05, 0.05, { at: [0.02, y - 0.02, back - 0.03], col: C.line }); });
		q.add(new T.CylinderGeometry(0.43, 0.43, 0.08, 28).rotateX(PI / 2), { at: [0, 0.67, back - 0.05], col: C.deep }); q.add(new T.RingGeometry(0.25, 0.39, 40).rotateY(PI), { at: [0, 0.67, back - 0.096], col: C.tone.clone().lerp(C.white, 0.34) });
		if (full > 0) q.add(new T.RingGeometry(0.25, 0.39, 40, 1, PI / 2 - TAU * full, TAU * full).rotateY(PI), { at: [0, 0.67, back - 0.102], col: C.gold }); q.add(new T.CylinderGeometry(0.08, 0.08, 0.06, 12).rotateX(PI / 2), { at: [0, 0.67, back - 0.1], col: C.white });
		hang.add(window.Things.done(S, b, 'door')); hang.scale.setScalar(k); hang.position.set(-0.69 * k, 0.03 * k, 0.7 * k); hang.traverse(function (m) { m.castShadow = false; }); return hang;
	}

	/* ---- what the knife took away: put back, the thing is whole again ---- */
	function front(S, P, tone, z, H, skin, die, cap) {
		var T = S.T, g = new T.Group(), b = S.build(), C = window.Pic.Paint(S, tone), p = window.Pic.Place(S, b), d = z.f - z.zb, mz = (z.f + z.zb) / 2, w = z.x1 - z.x0;
		if (z.what === 'safe') { var r = 0.46, ox = z.x1 + z.wall, low = -z.slab, top = H + z.roof, arc = window.Pic.arc; p.cut([[z.x1, low]].concat(arc(ox - r, low + r, r, -PI / 2, 0, 4), arc(ox - r, top - r, r, 0, PI / 2, 4), [[z.x1, top]]), d, { at: [0, 0, mz], bevel: 0.05, col: C.tone, top: C.tone.clone().lerp(C.lit, 0.32) }); b.box(w + 0.02, H + 0.02, 0.05, { at: [(z.x0 + z.x1) / 2, -0.01, z.f + 0.02], col: C.line }); }
		else { blocks(b, S, P, tone, (z.x0 - z.wall + z.x1 + 0.3) / 2, z.f + 0.14, w + z.wall + 0.3, 0.28, H + cap - 0.02, die, 'x'); blocks(b, S, P, tone, z.x1 + 0.15, mz, 0.3, d, H + cap - 0.02, die, 'z'); }
		g.add(skinned(b.done('front'), skin)); return g;
	}

	/* ---- a layer: bundles of notes in a safe or a strongroom, crates in a store. A bundle is only how money looks; what counts is how high the pile is ----
	   cuts: the finer layers inside it, [[y0, y1]], so that three quarters laid together still show as three */
	function pile(S, z, l, look, die, cuts, coarse) {
		var b = S.build(), w = z.x1 - z.x0, d = z.f - z.z0, mx = (z.x0 + z.x1) / 2, mz = (z.f + z.z0) / 2, t = l.t, crate = z.what === 'store', wide = crate ? 1.05 : 0.9, band = S.c('cream').lerp(look.rim[0], S.night ? 0.45 : 0.2), pale = z.what === 'safe' ? 0.16 : 0.05, n = Math.round(w / wide), m = Math.round(d / wide), i, j;
		function one(x, zz, y, bw, bh, bd, side) {
			var c = look.face[Math.floor(die() * look.face.length)].clone().lerp(S.c('cream'), pale), k = 0.95 + die() * 0.1, c1 = c.clone().multiplyScalar(k), c2 = c.clone().lerp(look.top[0], 0.34).multiplyScalar(k); b.box(bw, bh, bd, { at: [x, y, zz], col: c1, top: c2 }); if (coarse || bh < 0.16 || !crate && (side ? bd : bw) < wide * 0.62) return;
			if (crate) { var e = 0.07; if (side) [-1, 1].forEach(function (s) { b.box(0.02, bh, e, { at: [x + bw / 2, y, zz + s * (bd / 2 - e / 2)], col: band }); }); else [-1, 1].forEach(function (s) { b.box(e, bh, 0.02, { at: [x + s * (bw / 2 - e / 2), y, zz + bd / 2], col: band }); }); if (side) b.box(0.02, e, bd, { at: [x + bw / 2, y + bh * 0.46, zz], col: band }); else b.box(bw, e, 0.02, { at: [x, y + bh * 0.46, zz + bd / 2], col: band }); return; }
			if (side) b.box(0.03, bh + 0.008, 0.17, { at: [x + bw / 2, y, zz], col: band }); else b.box(0.17, bh + 0.012, bd + 0.02, { at: [x, y, zz + 0.006], col: band });
		}
		(cuts && cuts.length ? cuts : [[0, t]]).forEach(function (q, at) {
			var h = q[1] - q[0], rows, rh, gap = 0.03; if (h <= 0) return; if (h < 0.17) { var inset = at % 2 ? 0.045 : 0, c = look.face[0].clone().lerp(at % 2 ? look.top[0] : look.face[look.face.length - 1], at % 2 ? 0.5 : 0.25); b.box(w - inset, h * 0.94, d - inset, { at: [mx - inset / 2, q[0], mz - inset / 2], col: c, top: c.clone().lerp(look.top[0], 0.4) }); return; }
			rows = Math.max(1, Math.round(h / (crate ? 0.66 : 0.5))); rh = h / rows; b.box(w - 0.12, h - 0.03, d - 0.12, { at: [mx, q[0], mz], col: look.face[look.face.length - 1].clone().multiplyScalar(0.55) });
			for (j = 0; j < rows; j++) {
				var y = q[0] + j * rh, edge = [z.x0], deep = [z.f], s = crate ? 0.05 : 0.16; var half = !crate && j % 2 ? 0.5 : 0, N = n + (half ? 1 : 0), M = m + (half ? 1 : 0); s *= 0.3; for (i = 1; i < N; i++) edge.push(z.x0 + w * (i - half + (die() - 0.5) * s) / n); edge.push(z.x1); for (i = 1; i < M; i++) deep.push(z.f - d * (i - half + (die() - 0.5) * s) / m); deep.push(z.z0);
				for (i = 0; i < N; i++) one((edge[i] + edge[i + 1]) / 2, z.f - 0.3, y, edge[i + 1] - edge[i] - gap, rh - gap, 0.6); for (i = 1; i < M; i++) one(z.x1 - 0.3, (deep[i] + deep[i + 1]) / 2, y, 0.6, rh - gap, deep[i] - deep[i + 1] - gap, true); one(z.x1 - 0.012, (deep[0] + deep[1]) / 2, y, 0.03, rh - gap, deep[0] - deep[1] - gap, true);
				if (j === rows - 1) for (i = 0; i < N; i++) for (var v = 1; v < M; v++) b.box(edge[i + 1] - edge[i] - gap, 0.08, deep[v] - deep[v + 1] - gap, { at: [(edge[i] + edge[i + 1]) / 2, y + rh - gap - 0.08, (deep[v] + deep[v + 1]) / 2], col: look.top[(i + v) % look.top.length], rough: 0.03 });
			}
		});
		/* a bright edge along its top, so that where one amount ends and the next begins is seen at any brightness */
		if (t > 0.05) { var e = Math.min(0.045, t * 0.3); b.box(w + 0.02, e, 0.03, { at: [mx, t - e, z.f + 0.012], col: band }).box(0.03, e, d, { at: [z.x1 + 0.012, t - e, mz], col: band }); } return b.done(l.id);
	}

	/* ---- what is still to come: empty room, and a line on the wall for where each payment will bring it to ---- */
	function due(S, P, z, l, last, kit) {
		var T = S.T, g = new T.Group(), b = S.build(), w = z.x1 - z.x0, d = z.f - z.z0, mx = (z.x0 + z.x1) / 2, mz = (z.f + z.z0) / 2, line = S.night ? P.mix(P.rise[1], S.c('cream'), 0.25) : P.mix(P.rise[0], S.c('ink'), 0.12), see = P.mix(P.rise[1], S.c('cream'), 0.2), e = 0.045, h = kit.Heap(T), y = l.t;
		b.box(w, e, 0.03, { at: [mx, y - e, z.z0 + 0.06], col: line }).box(0.03, e, d, { at: [z.x0 + 0.06, y - e, mz], col: line }); if (!last) b.box(w, 0.028, 0.028, { at: [mx, y - 0.028, z.f - 0.02], col: line }).box(0.028, 0.028, d, { at: [z.x1 - 0.02, y - 0.028, mz], col: line });
		var n = b.done('marks'); n.traverse(function (m) { if (m.isMesh) { m.castShadow = false; if (S.night) m.material = S.skins[1]; } }); g.add(n);
		h.t([z.x0, y, z.f], [z.x1, y, z.f], [z.x0, 0, z.f], see).t([z.x0, 0, z.f], [z.x1, y, z.f], [z.x1, 0, z.f], see).t([z.x1, y, z.f], [z.x1, y, z.z0], [z.x1, 0, z.f], see).t([z.x1, 0, z.f], [z.x1, y, z.z0], [z.x1, 0, z.z0], see);
		var skin = new T.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: S.night ? 0.1 : 0.16, depthWrite: false, side: T.DoubleSide }); skin.mine = true; var f = h.mesh(skin); f.castShadow = f.receiveShadow = false; f.name = l.id; g.add(f); return { node: g, pane: skin, body: f };
	}

	/* ---- the pavement over a store, and what stands about on it ---- */
	function paving(S, P, tone, z, cap, die) {
		var b = S.build(), lo = z.x0 - z.wall - 0.1, hi = z.x1 + 0.08, w = hi - lo, back = z.zb - 0.1, d = z.f + 0.08 - back, i, j, flag = P.mix(S.c('stone', 'pale'), S.c('cream', 'wash'), 0.45), C = window.Pic.Paint(S, tone), p = window.Pic.Place(S, b);
		b.box(w, cap - 0.05, d, { at: [(lo + hi) / 2, 0, back + d / 2], col: P.mix(S.c(tone, 'deep'), S.c('ink'), 0.1), top: S.c(tone) });
		for (i = 0; i < 7; i++) for (j = 0; j < 5; j++) b.box(w / 7 - 0.03, 0.05, d / 5 - 0.03, { at: [lo + w * (i + 0.5) / 7, cap - 0.05, back + d * (j + 0.5) / 5], col: P.mix(flag, S.c(tone, 'pale'), 0.2 + die() * 0.3) });
		if (z.what === 'vault') { window.Pic.lamp(p.sub([0, cap, 0]), C, lo + 0.32, z.f - 0.5, 1.75, 0.5); window.Pic.lamp(p.sub([0, cap, 0]), C, hi - 0.32, z.f - 0.5, 1.75, PI - 0.5); }
		else { [[lo + 0.5, z.f - 0.38, 0.5, 0], [lo + 1.0, z.f - 0.3, 0.42, 0.3], [lo + 0.62, z.f - 0.36, 0.4, 0.2, 0.5], [hi - 0.45, z.f - 0.42, 0.46, -0.2]].forEach(function (q) { b.box(q[2], q[2], q[2], { at: [q[0], cap + (q[4] || 0), q[1]], turn: [0, q[3], 0], col: S.c('c4', 'lit'), top: S.c('gold', 'lit') }).box(q[2] + 0.02, 0.06, q[2] + 0.02, { at: [q[0], cap + (q[4] || 0) + q[2] * 0.42, q[1]], turn: [0, q[3], 0], col: S.c('c4', 'deep') }); }); window.Pic.lamp(p.sub([0, cap, 0]), C, hi - 0.28, z.zb + 1.1, 1.9, PI); }
		return b.done('paving');
	}
	window.Store = { shape: shape, ring: ring, ground: ground, shell: shell, door: door, front: front, pile: pile, due: due, paving: paving, skinned: skinned };
})();
