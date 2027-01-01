/* MA-503, deposits: what is put away until a day. A safe, a sealed certificate, a strongbox, a calendar of coins, a certificate with a sheaf of wheat, a locked passbook, a family under an umbrella, bars under an umbrella.
   One sign runs through them all: a gold ring that closes as the term runs, starting at the top and going round with the clock. Where the term is not on record the ring stays empty.
   o.full the ring (on the calendar, its coins); o.lock a padlock; o.soon the gold flag; o.t (0..1) the thing's arrival, 1 or left out is at rest; o.plain the same thing with fewer corners, for an island with many */
(function () {
	'use strict';
	var PI = Math.PI, TAU = PI * 2, Pic = window.Pic, round = Pic.round, arc = Pic.arc, strip = Pic.strip;
	function known(o) { return o.full === undefined || o.full === null ? null : Math.max(0, Math.min(1, o.full)); }
	function rest(o) { var t = o.t === undefined ? 1 : Math.max(0, Math.min(1, o.t)); return 1 - Math.pow(1 - t, 3); }

	/* ---- small solids ---- */
	/* a flat sheet on a face: two corners of triangles instead of a solid. It looks to +z */
	function sheet(p, o, pts, q) { var T = o.S.T, s = pts.isShape ? pts : new T.Shape(pts.map(function (c) { return new T.Vector2(c[0], c[1]); })); return p.add(new T.ShapeGeometry(s, 4), q); }
	/* an outline with a hole in it: a wall with a doorway */
	function holed(T, pts, hole) { function v(c) { return new T.Vector2(c[0], c[1]); } var s = new T.Shape(pts.map(v)); if (hole) s.holes.push(new T.Path(hole.map(v))); s.isShape = true; return s; }
	/* a mark on a face: raised where it is seen near, a sheet in a crowd */
	function mark(p, o, pts, d, q) { return o.plain ? sheet(p, o, pts, Object.assign({}, q, { at: [q.at[0], q.at[1], q.at[2] + d / 2] })) : p.cut(pts, d, q); }
	function box4(w, h) { return [[-w / 2, 0], [w / 2, 0], [w / 2, h], [-w / 2, h]]; }
	function slice(r0, r1, full, n) { var a = PI / 2, z = PI / 2 - TAU * full; return arc(0, 0, r1, a, z, n).concat(arc(0, 0, r0, z, a, n)); }
	/* the ring: its track, and the gold that has closed so far */
	function ring(p, C, o, at, r0, r1, track, d) {
		var T = o.S.T, full = known(o), n = o.plain ? 14 : 28, m; p.add(new T.RingGeometry(r0, r1, n), { at: at, col: track }); if (!full) return; m = Math.max(1, Math.ceil(n * full));
		if (o.plain) p.add(new T.RingGeometry(r0, r1, m, 1, PI / 2 - TAU * full, TAU * full), { at: [at[0], at[1], at[2] + 0.016], col: (C.sun || C.gold), glow: true }); else p.cut(full === 1 ? slice(r0, r1, 0.9999, m) : slice(r0, r1, full, m), d || 0.05, { at: [at[0], at[1], at[2] + 0.012], col: (C.sun || C.gold), top: C.gold.clone().lerp(C.white, 0.25), glow: true });
	}
	/* one padlock for everything here: gold, with a dark hoop */
	function padlock(p, C, o, at, k) {
		var T = o.S.T, q = p.sub(at, 0, k), open = o.lock === false, body = C.gold, hole = C.line; if (o.plain) q.box(0.54, 0.44, 0.16, { col: body }); else q.cut(round(0.56, 0.46, 0.08, 2), 0.2, { bevel: 0.03, col: body });
		q.sub([-0.15, open ? 0.5 : 0.42, 0], open ? 1.1 : 0).add(new T.TorusGeometry(0.15, 0.05, o.plain ? 3 : 5, o.plain ? 4 : 8, PI), { at: [0.15, 0, 0], col: C.line });
		if (o.plain) sheet(q, o, [[-0.05, 0.1], [0.05, 0.1], [0.07, 0.3], [-0.07, 0.3]], { at: [0, 0, 0.09], col: hole }); else q.disc(0.065, 0.04, { at: [0, 0.27, 0.1], col: hole, sides: 9 }).cut([[-0.045, 0], [0.045, 0], [0.025, 0.16], [-0.025, 0.16]], 0.04, { at: [0, 0.1, 0.1], col: hole });
	}
	/* pays within the month */
	function flag(p, C, o, at, k) {
		var q = p.sub(at, 0, (k || 1) * (o.plain || o.low ? 1.45 : 1)), F = [[0, 0.3], [0.44, 0.45], [0, 0.6]]; q.drum(0.022, 0.018, 0.62, { col: C.line, sides: 4 }); if (!o.plain && !o.low) { q.cut([[0, 0.28], [0.26, 0.33], [0.5, 0.26], [0.42, 0.42], [0.5, 0.58], [0.26, 0.6], [0, 0.6]], 0.03, { col: (C.sun || C.gold), glow: true }); return; }
		sheet(q, o, F, { at: [0, 0, 0.02], col: (C.sun || C.gold), glow: true }); sheet(q, o, F.map(function (c) { return [-c[0], c[1]]; }).reverse(), { at: [0, 0, -0.02], turn: [0, PI, 0], col: (C.sun || C.gold), glow: true });
	}
	function rupee(p, o, at, k, d, col) {
		var q = p.sub(at, 0, k), s = { at: [0, 0, 0], col: col }; mark(q, o, [[-0.5, 0.66], [0.5, 0.66], [0.5, 0.82], [-0.5, 0.82]], d, s); mark(q, o, [[-0.5, 0.3], [0.5, 0.3], [0.5, 0.46], [-0.5, 0.46]], d * 0.98, s);
		mark(q, o, strip([[-0.5, -0.04], [-0.24, -0.04], [0.06, 0.06], [0.2, 0.38], [0.06, 0.7], [-0.24, 0.8]], -0.17).map(function (c) { return [c[0], c[1]]; }), d * 0.96, s); mark(q, o, [[-0.5, -0.06], [0.2, -0.78], [0.42, -0.78], [-0.24, -0.06]], d * 0.94, s);
	}
	function percent(p, o, at, k, d, col) {
		var q = p.sub(at, 0, k), T = o.S.T; mark(q, o, [[-0.46, -0.5], [-0.28, -0.5], [0.46, 0.5], [0.28, 0.5]], d, { at: [0, 0, 0], col: col });
		[[-0.34, 0.3], [0.34, -0.3]].forEach(function (c) { q.add(new T.RingGeometry(0.1, 0.23, o.plain ? 8 : 14), { at: [c[0], c[1], d / 2 + 0.004], col: col }); });
	}
	/* round wax or a pleated rosette with two tails, the ring round its face */
	function seal(p, C, o, at, k, col, pleats) {
		var q = p.sub(at, 0, k), n = o.plain ? 10 : 20, pts = [], i; [-1, 1].forEach(function (s) { mark(q, o, [[s * 0.06 - 0.13, 0], [s * 0.3 - 0.15, -0.78], [s * 0.3, -0.68], [s * 0.3 + 0.15, -0.78], [s * 0.06 + 0.13, 0]], 0.05, { at: [0, 0, -0.03], col: C.deep }); });
		for (i = 0; i < n * (pleats ? 2 : 1); i++) { var a = i / (n * (pleats ? 2 : 1)) * TAU, r = pleats ? (i % 2 ? 0.4 : 0.47) : 0.43 + (i % 3 ? 0.02 : -0.015); pts.push([Math.cos(a) * r, Math.sin(a) * r]); }
		if (o.plain) q.disc(0.45, 0.1, { at: [0, 0, 0.05], col: col, sides: 10 }); else q.cut(pts, 0.1, { at: [0, 0, 0.05], col: col });
		ring(q, C, o, [0, 0, 0.108], 0.22, 0.36, C.tone.clone().lerp(C.white, 0.42)); if (!o.plain) q.disc(0.15, 0.05, { at: [0, 0, 0.115], col: C.white, sides: 12 });
	}

	/* ---- the safe ---- */
	function safe(p, C, o) {
		var P = o.plain, w = 1.78, h = 1.72, d = 1.36, z = d / 2, b = p.sub([0, 0.15, 0]), T = o.S.T, open = 1 - rest(o), full = known(o), skin = { col: C.tone, top: C.tone.clone().lerp(C.lit, 0.32) };
		if (P) [-1, 1].forEach(function (s) { p.box(0.3, 0.16, d * 0.86, { at: [s * 0.6, 0, 0], col: C.line }); }); else [-1, 1].forEach(function (s) { [-1, 1].forEach(function (f) { p.drum(0.13, 0.18, 0.17, { at: [s * 0.6, 0, f * 0.42], col: C.line, sides: 8 }); }); });
		if (open > 0.001) {
			/* hollow while its door is open: a shelf, and what was put in */
			b.cut(holed(T, round(w, h, 0.16, 2), [[-0.7, 0.16], [-0.7, 1.56], [0.7, 1.56], [0.7, 0.16]]), d, skin).box(1.5, 1.5, 0.1, { at: [0, 0.12, -z + 0.06], col: C.line }).box(1.42, 0.06, 1.1, { at: [0, 0.84, 0], col: C.lit }); [[-0.42, 0.17, 4], [0, 0.17, 6], [0.42, 0.17, 3], [-0.22, 0.9, 3], [0.26, 0.9, 5]].forEach(function (q) { b.drum(0.18, 0.18, q[2] * 0.075, { at: [q[0], q[1], 0.28], col: C.gold, top: C.gold.clone().lerp(C.white, 0.3), sides: 10 }); });
		} else b.cut(round(w, h, 0.16, P ? 1 : 3), d, Object.assign({ bevel: P ? 0 : 0.05 }, skin));
		sheet(b, o, holed(T, round(1.52, 1.46, 0.1, P ? 1 : 2), open > 0.001 ? [[-0.7, 0.03], [-0.7, 1.43], [0.7, 1.43], [0.7, 0.03]] : null), { at: [0, 0.13, z + 0.006], col: C.line });
		/* the door, hung on the left */
		var D = b.sub([-0.69, 0.19, z + 0.02], -2.0 * open).sub([0.69, 0, 0]), M = D.sub([0.02, 0.67, 0.1]);
		if (P) D.box(1.38, 1.34, 0.14, { at: [0, 0, 0.02], col: C.wash, top: C.white }); else D.cut(round(1.38, 1.34, 0.08, 2), 0.16, { at: [0, 0, 0.02], bevel: 0.03, col: C.wash, top: C.white });
		[0.2, 0.9].forEach(function (y) { if (P) D.box(0.12, 0.26, 0.12, { at: [-0.7, y, 0.05], col: C.line }); else D.drum(0.075, 0.075, 0.27, { at: [-0.7, y, 0.05], col: C.line, sides: 8 }); });
		/* the dial: the gold runs round its edge, and the long arm points to where it has got to */
		M.disc(0.5, P ? 0.06 : 0.09, { col: C.deep, sides: P ? 12 : 24 }); ring(M, C, o, [0, 0, P ? 0.036 : 0.052], 0.34, 0.47, C.tone.clone().lerp(C.white, 0.34)); var W = M.sub([0, 0, 0.09], [0, 0, -TAU * (full || 0)]);
		[0, 1, 2].forEach(function (i) { var a = W.sub([0, 0, 0], [0, 0, i * TAU / 3]); if (P) a.box(i ? 0.075 : 0.1, i ? 0.24 : 0.33, 0.07, { col: C.white }); else a.cut([[-0.05, 0], [0.05, 0], [0.035, i ? 0.24 : 0.34], [-0.035, i ? 0.24 : 0.34]], 0.07, { col: C.white }).disc(i ? 0.065 : 0.05, 0.11, { at: [0, i ? 0.24 : 0.33, 0.01], col: C.white, sides: 8 }); });
		W.disc(0.11, 0.13, { col: C.gold, sides: P ? 6 : 12 });
		if (o.lock) padlock(D, C, o, [0.43, 0.06, 0.16], 0.78);
	}
	function safeLow(p, C, o) {
		p.box(1.78, 1.84, 1.3, { col: C.tone, top: C.tone.clone().lerp(C.lit, 0.3) }); sheet(p, o, box4(1.4, 1.4), { at: [0, 0.26, 0.66], col: C.wash }); var T = o.S.T, full = known(o); p.add(new T.CircleGeometry(0.5, 7), { at: [0, 0.96, 0.67], col: C.deep }); if (full) p.add(new T.CircleGeometry(0.44, Math.max(1, Math.round(6 * full)), PI / 2 - TAU * full, TAU * full), { at: [0, 0.96, 0.69], col: C.gold });
	}

	/* ---- the certificate: a sheet that still wants to roll up, a rate in its middle, and its wax ---- */
	function scroll(p, C, o) {
		var P = o.plain, T = o.S.T, w = 1.42, h = 1.62, q = p.sub([0, 0.16, 0.05], [-0.09, 0, 0]), t = rest(o), H = Math.max(0.1, h * t), ink = C.tone;
		q.add(new T.BoxGeometry(w, H, 0.045).translate(0, H / 2, 0), { col: C.white });
		/* the two rolls, their turns showing at the ends */
		[[0, 0.06], [H, -0.02]].forEach(function (y) { q.add(new T.CylinderGeometry(0.165, 0.165, w + 0.16, P ? 8 : 14).rotateZ(PI / 2), { at: [0, y[0], y[1]], col: C.wash.clone().lerp(C.lit, 0.3), top: C.white }); [-1, 1].forEach(function (s) { q.add(new T.CylinderGeometry(0.1, 0.1, w + 0.19, P ? 5 : 10, 1).rotateZ(PI / 2), { at: [0, y[0], y[1]], col: C.lit }); return s; }); });
		var leg = -0.12 - 0.5 * Math.min(1, H / h); p.bar([0, 0, leg], [0, H * 0.74, -0.1], 0.12, { col: C.deep, sides: P ? 3 : 6 }).box(0.7, 0.07, 0.12, { at: [0, 0, leg + 0.02], col: C.deep }); if (t < 0.9) return;
		/* the border */
		[[0, 0.26, w - 0.2, 0.045], [0, h - 0.3, w - 0.2, 0.045]].forEach(function (l) { sheet(q, o, box4(l[2], l[3]), { at: [l[0], l[1], 0.03], col: ink }); }); [-1, 1].forEach(function (s) { sheet(q, o, box4(0.045, h - 0.52), { at: [s * (w / 2 - 0.1), 0.26, 0.03], col: ink }); });
		percent(q, o, [-0.02, 1.0, 0.04], 0.62, 0.05, ink); (P ? [[0.58, 0.7]] : [[0.58, 0.8], [0.45, 0.55], [0.36, 0.55]]).forEach(function (l, i) { sheet(q, o, box4(l[1], P ? 0.06 : 0.045), { at: [i ? -0.24 : -0.1, l[0], 0.03], col: C.lit.clone().lerp(C.tone, 0.1) }); });
		seal(q, C, o, [0.42, 0.4, 0.06], 0.74, C.tone); if (o.lock) padlock(q, C, o, [-0.38, 0.3, 0.12], 0.6);
	}
	function scrollLow(p, C, o) { var T = o.S.T; p.box(1.42, 1.7, 0.12, { at: [0, 0.08, 0], col: C.white }); [0.14, 1.78].forEach(function (y) { p.add(new T.CylinderGeometry(0.17, 0.17, 1.6, 4, 1, true).rotateZ(PI / 2), { at: [0, y, 0.03], col: C.lit }); }); p.add(new T.CircleGeometry(0.34, 6), { at: [0.34, 0.56, 0.08], col: C.tone }); sheet(p, o, box4(0.8, 0.14), { at: [-0.05, 1.24, 0.08], col: C.tone }); }

	/* ---- the strongbox: a barrel lid, three bands, and a round clasp where the two halves meet ---- */
	function chest(p, C, o) {
		var P = o.plain, T = o.S.T, w = 1.94, d = 1.24, h = 0.84, open = 1 - rest(o), z = d / 2, n = P ? 5 : 10, band = C.wash, skin = C.tone, dark = C.line, lid, out;
		function barrel(r, y) { var l = [], i; for (i = 0; i <= n; i++) { var a = PI * i / n; l.push([Math.cos(a) * r, Math.sin(a) * y]); } return l; }
		p.box(w * 0.96, 0.1, d * 0.96, { col: dark }); p.cut([[-0.9, 0.08], [0.9, 0.08], [w / 2, h], [-w / 2, h]], d, { bevel: P ? 0 : 0.03, col: C.deep.clone().lerp(C.tone, 0.3), top: skin });
		if (!P) [0.34, 0.6].forEach(function (y) { p.box(1.86, 0.025, d + 0.01, { at: [0, y, 0], col: C.deep }); });
		if (open > 0.001) { p.box(w - 0.14, 0.03, d - 0.14, { at: [0, h, 0], col: dark }); [[-0.55, 0.1], [-0.15, -0.16], [0.22, 0.14], [0.6, -0.05]].forEach(function (q, i) { p.ball(0.26, { at: [q[0], h, q[1]], fine: 0, scale: [1.2, 0.8, 1], turn: [i, i, 0], col: C.gold, top: C.gold.clone().lerp(C.white, 0.3) }); }); }
		lid = p.sub([0, h + 0.03, -z], [-1.5 * open, 0, 0]).sub([0, 0, z]); out = lid.sub([0, 0, 0], PI / 2); out.cut(barrel(z + 0.03, 0.6), w + 0.04, { bevel: P ? 0 : 0.03, col: skin, top: C.tone.clone().lerp(C.lit, 0.45) });
		p.box(w + 0.05, 0.07, d + 0.05, { at: [0, h - 0.03, 0], col: dark });
		[-0.66, 0.66].forEach(function (x) { p.box(0.2, h - 0.1, d + 0.07, { at: [x, 0.06, 0], col: band, top: C.white }); lid.sub([x, 0, 0], PI / 2).cut(barrel(z + 0.075, 0.645), 0.2, { col: band, top: C.white }); });
		if (!P) [-1, 1].forEach(function (s) { p.add(new T.TorusGeometry(0.17, 0.04, 5, 9, PI), { at: [s * (w / 2 + 0.03), 0.62, 0], turn: [PI, PI / 2, 0], col: band }); [0.2, 0.52].forEach(function (y) { p.disc(0.035, 0.03, { at: [s * 0.66, y, z + 0.05], col: dark, sides: 6 }); }); });
		/* the clasp */
		var c = p.sub([0, h + 0.02, z + 0.1]); c.disc(0.37, 0.1, { col: C.white, sides: P ? 12 : 24 }); ring(c, C, o, [0, 0, 0.056], 0.22, 0.34, C.tone.clone().lerp(C.white, 0.5)); if (P) sheet(c, o, [[-0.06, -0.14], [0.06, -0.14], [0.08, 0.1], [-0.08, 0.1]], { at: [0, 0, 0.058], col: dark }); else c.disc(0.075, 0.03, { at: [0, 0.05, 0.06], col: dark, sides: 10 }).cut([[-0.065, -0.15], [0.065, -0.15], [0.03, 0.04], [-0.03, 0.04]], 0.03, { at: [0, 0, 0.06], col: dark });
		if (o.lock) padlock(p, C, o, [0, 0.02, z + 0.16], 0.78);
	}
	function chestLow(p, C, o) {
		p.box(1.94, 0.86, 1.2, { col: C.deep, top: C.tone }); p.sub([0, 0.86, 0], PI / 2).cut([[-0.62, 0], [0.62, 0], [0.34, 0.54], [-0.34, 0.54]], 1.98, { col: C.tone, top: C.tone.clone().lerp(C.lit, 0.45) }); [-0.66, 0.66].forEach(function (x) { sheet(p, o, box4(0.2, 0.86), { at: [x, 0, 0.625], col: C.wash }); }); p.add(new o.S.T.CircleGeometry(0.34, 6), { at: [0, 0.86, 0.66], col: known(o) ? C.gold : C.white });
	}

	/* ---- the calendar of coins: twelve places are the whole term, a coin in each that has been paid ---- */
	function month(p, C, o) {
		var P = o.plain, T = o.S.T, w = 1.86, h = 1.62, t = o.t === undefined ? 1 : o.t, full = known(o), q = p.sub([-0.08, 0.06, 0.36], [-0.2, 0, 0]), i, n = full === null ? 0 : Math.round(12 * full * t), lit = C.gold.clone().lerp(C.white, 0.34);
		/* its back leg and its foot */
		p.sub([-0.08, 0.06, -0.38], [0.24, 0, 0]).box(w - 0.1, h - 0.06, 0.05, { col: C.deep }); p.box(w + 0.06, 0.09, 0.94, { at: [-0.08, 0, 0], col: C.line });
		if (P) q.box(w, h, 0.06, { col: C.white }); else q.cut(round(w, h, 0.09, 2), 0.07, { col: C.white }); q.box(w, 0.38, 0.1, { at: [0, h - 0.38, 0.005], col: C.tone, top: C.tone.clone().lerp(C.lit, 0.3) }); sheet(q, o, box4(0.8, 0.1), { at: [0, h - 0.25, 0.062], col: C.white });
		(P ? [-0.6, -0.2, 0.2, 0.6] : [-0.7, -0.42, -0.14, 0.14, 0.42, 0.7]).forEach(function (x) { if (P) q.box(0.08, 0.26, 0.16, { at: [x, h - 0.13, 0], col: C.line }); else q.add(new T.TorusGeometry(0.11, 0.032, 4, 7), { at: [x, h, 0], turn: [0, PI / 2, 0], col: C.line }); });
		for (i = 0; i < 12; i++) {
			var x = -0.64 + (i % 4) * 0.427, y = 0.99 - Math.floor(i / 4) * 0.39; sheet(q, o, P ? box4(0.36, 0.33) : round(0.36, 0.33, 0.05, 1), { at: [x, y - 0.165, 0.04], col: C.tone.clone().lerp(C.white, 0.72) }); if (i >= n) continue;
			if (P) q.add(new T.CircleGeometry(0.15, 8), { at: [x, y, 0.06], col: (C.sun || C.gold), glow: true }); else q.add(new T.CylinderGeometry(0.15, 0.15, 0.06, 9, 1, true).rotateX(PI / 2), { at: [x, y, 0.06], col: (C.sun || C.gold), glow: true }).add(new T.CircleGeometry(0.15, 9), { at: [x, y, 0.09], col: (C.sun || C.gold), glow: true }).add(new T.CircleGeometry(0.1, 9), { at: [x, y, 0.096], col: lit });
		}
		/* this month's, by its foot */
		(P ? [[0.8, 0.64, 3]] : [[0.82, 0.62, 4], [0.42, 0.74, 2]]).forEach(function (s) { if (P) { for (i = 0; i < 3; i++) p.drum(0.25, 0.25, 0.12, { at: [s[0] + (i === 1 ? -0.035 : 0.01), i * 0.13, s[1]], col: C.gold.clone().lerp(C.line, 0.14), top: lit, sides: 8 }); return; } for (i = 0; i < s[2]; i++) p.drum(0.23, 0.23, 0.08, { at: [s[0] + (i % 2 ? 0.02 : -0.01), i * 0.095, s[1] + (i % 3) * 0.01], col: i % 2 ? C.gold : C.gold.clone().lerp(C.line, 0.12), top: lit, sides: 8 }); p.add(new T.CircleGeometry(0.14, 10).rotateX(-PI / 2), { at: [s[0], s[2] * 0.095 - 0.008, s[1]], col: C.gold }); });
		if (o.lock) padlock(q, C, o, [-0.64, -0.02, 0.14], 0.72);
	}
	function monthLow(p, C, o) { var q = p.sub([0, 0, 0.1], [-0.14, 0, 0]), n = known(o) === null ? 0 : Math.round(6 * o.full), i; q.box(1.86, 1.66, 0.3, { col: C.white }); sheet(q, o, box4(1.86, 0.42), { at: [0, 1.24, 0.16], col: C.tone }); for (i = 0; i < 6; i++) sheet(q, o, box4(0.4, 0.36), { at: [-0.56 + (i % 3) * 0.56, 0.72 - Math.floor(i / 3) * 0.5, 0.16], col: i < n ? C.gold : C.pale }); }

	/* ---- the grower's certificate: a framed sheet with the sign of the rupee, and a sheaf of ripe wheat tied before it ---- */
	var STALKS = [[-0.43, 1.34, -0.04], [-0.27, 1.58, 0.1], [-0.08, 1.74, -0.05], [0.11, 1.72, 0.08], [0.29, 1.55, -0.04], [0.45, 1.32, 0.06]], TIE = 0.62;
	function wheat(p, C, o, at, k) {
		var P = o.plain, T = o.S.T, q = p.sub(at, 0.12, k), ripe = C.gold.clone().lerp(C.white, 0.16), straw = o.S.c('sand').lerp(C.gold, 0.5), list = P ? STALKS.filter(function (v, i) { return i % 2 === 1 || i === 2; }) : STALKS;
		list.forEach(function (l) {
			q.bar([-l[0] * 0.72, 0, l[2] * 1.2], [l[0] * 0.14, TIE, l[2] * 0.3], 0.075, { col: straw, sides: 3 }).bar([l[0] * 0.14, TIE, l[2] * 0.3], [l[0], l[1] - 0.34, l[2]], 0.05, { col: straw, sides: 3 });
			/* an ear: its grains in pairs up a stalk that leans */
			var e = q.sub([l[0], l[1] - 0.36, l[2]], [0, 0, -l[0] * 0.75]); e.add(new T.OctahedronGeometry(0.1), { at: [0, 0.38, 0], scale: [0.72, 1.6, 0.72], col: C.gold, top: ripe }); for (var i = 0; i < (P ? 1 : 3); i++) [-1, 1].forEach(function (s) { e.add(new T.OctahedronGeometry(0.1), { at: [s * 0.07, P ? 0.14 : 0.04 + i * 0.12, 0], turn: [0, 0, -s * 0.5], scale: [0.66, P ? 2 : 1.25, 0.8], col: i % 2 ? C.gold : C.gold.clone().lerp(C.line, 0.1), top: ripe }); });
		});
		q.drum(0.2, 0.2, 0.15, { at: [0, TIE - 0.08, 0], col: C.tone, top: C.lit, sides: P ? 6 : 10 }); if (!P) [-1, 1].forEach(function (s) { sheet(q, o, [[0, 0], [s * 0.3, 0.14], [s * 0.3, -0.12]].sort(function () { return 0; }), { at: [0, TIE, 0.21], col: C.tone }); sheet(q, o, s > 0 ? [[0, 0], [0.18, -0.34], [0.3, -0.26]] : [[0, 0], [-0.3, -0.26], [-0.18, -0.34]], { at: [0, TIE, 0.205], col: C.deep }); });
	}
	function framed(p, C, o) {
		var P = o.plain, w = 1.72, h = 1.42, x = 0.4, q = p.sub([x, 0.1, 0.02], [-0.13, 0, 0]);
		p.box(1.5, 0.1, 0.5, { at: [x, 0, 0], col: C.line }).bar([x, 0, -0.52], [x, 1.0, -0.16], 0.1, { col: C.deep, sides: P ? 3 : 5 });
		if (P) q.box(w, h, 0.1, { col: C.tone, top: C.tone.clone().lerp(C.lit, 0.3) }); else { q.cut(round(w, h, 0.05, 1), 0.13, { bevel: 0.035, col: C.tone, top: C.tone.clone().lerp(C.lit, 0.3) }); q.box(w - 0.24, h - 0.24, 0.15, { at: [0, 0.12, 0], col: C.gold }); }
		sheet(q, o, box4(w - 0.3, h - 0.3), { at: [0, 0.15, P ? 0.056 : 0.08], col: C.white }); rupee(q, o, [0.14, 0.78, 0.09], 0.54, 0.05, C.tone); if (!P) [[0.3, 0.3], [0.22, 0.5]].forEach(function (l, i) { sheet(q, o, box4(l[1], 0.045), { at: [i ? -0.02 : -0.02, l[0] - i * 0.02, 0.084], col: C.lit }); });
		seal(q, C, o, [0.62, 0.3, 0.12], 0.66, C.deep, true); wheat(p, C, o, [-0.76, 0, 0.3], 1.1); if (o.lock) padlock(p, C, o, [0.2, 0, 0.5], 0.62);
	}
	function framedLow(p, C, o) { var T = o.S.T; p.box(1.72, 1.5, 0.14, { at: [0.26, 0, 0], col: C.tone }); sheet(p, o, box4(1.4, 1.1), { at: [0.26, 0.24, 0.08], col: C.white }); [1.14, 0.92].forEach(function (y) { sheet(p, o, box4(0.6, 0.11), { at: [0.42, y, 0.09], col: C.tone }); }); sheet(p, o, [[0.14, 0.78], [0.34, 0.78], [0.62, 0.42], [0.42, 0.42]], { at: [0, 0, 0.09], col: C.tone }); [[-0.3, 1.5], [0, 1.86], [0.3, 1.5]].forEach(function (l) { sheet(p, o, [[-l[0] * 0.8 - 0.05, 0], [-l[0] * 0.8 + 0.05, 0], [l[0] + 0.03, l[1] - 0.5], [l[0] - 0.03, l[1] - 0.5]], { at: [-0.62, 0, 0.36], col: C.gold.clone().lerp(C.line, 0.1) }); p.add(new T.OctahedronGeometry(0.16), { at: [l[0] - 0.62, l[1] - 0.28, 0.36], scale: [0.8, 2, 0.8], col: C.gold }); }); p.box(0.34, 0.14, 0.2, { at: [-0.62, 0.6, 0.36], col: C.deep }); }

	/* ---- the passbook: thick with years, strapped and locked ---- */
	function book(p, C, o) {
		var P = o.plain, w = 1.36, h = 1.84, d = 0.52, b = p.sub([0.04, 0, 0], 0.26), i, T = o.S.T, cover = { col: C.wash };
		b.box(w - 0.1, h - 0.14, d - 0.12, { at: [0.0, 0.07, 0], col: C.white });
		if (P) [-1, 1].forEach(function (s) { b.box(w, h, 0.07, Object.assign({ at: [0, 0, s * (d / 2 - 0.03)] }, cover)); }); else [-1, 1].forEach(function (s) { b.cut(round(w, h, 0.09, 2), 0.08, Object.assign({ at: [0, 0, s * (d / 2 - 0.03)], bevel: 0.015 }, cover)); });
		b.box(0.11, h, d + 0.02, { at: [-w / 2 + 0.01, 0, 0], col: C.deep, top: C.tone }); [0.24, 1.0, 1.52].forEach(function (y) { b.box(0.13, 0.07, d + 0.03, { at: [-w / 2 + 0.01, y, 0], col: C.gold }); });
		/* the edges of its pages */
		if (!P) { for (i = 0; i < 6; i++) b.box(0.012, h - 0.18, 0.016, { at: [w / 2 - 0.045, 0.09, -0.16 + i * 0.064], col: C.lit }); for (i = 0; i < 6; i++) b.box(w - 0.16, 0.012, 0.016, { at: [0, h - 0.075, -0.16 + i * 0.064], col: C.lit }); }
		var z = d / 2 + 0.012; /* half bound: a violet spine and violet corners on pale boards, so that it stands out from a violet wall */
		[0, 1].forEach(function (q) { sheet(b, o, q ? [[w / 2 - 0.02, h - 0.02], [w / 2 - 0.4, h - 0.02], [w / 2 - 0.02, h - 0.4]] : [[w / 2 - 0.02, 0.02], [w / 2 - 0.02, 0.4], [w / 2 - 0.4, 0.02]], { at: [0, 0, z + 0.008], col: C.tone }); }); sheet(b, o, box4(0.26, h), { at: [-w / 2 + 0.13, 0, z + 0.008], col: C.tone });
		rupee(b, o, [0.09, 1.25, z], 0.56, 0.06, C.tone);
		b.box(0.03, h, 0.03, { at: [-w / 2 + 0.275, 0, z], col: C.gold });
		/* the strap, and its lock with the ring on its face */
		b.box(w + 0.05, 0.19, d + 0.07, { at: [0, 0.38, 0], col: C.line }); var k = b.sub([0.24, 0.44, z + 0.12], 0, 0.92), open = o.lock === false;
		k.sub([-0.19, open ? 0.34 : 0.25, 0], open ? 1.1 : 0).add(new T.TorusGeometry(0.19, 0.055, P ? 3 : 6, P ? 5 : 10, PI), { at: [0.19, 0, 0], col: C.line }); k.disc(0.36, 0.15, { col: C.deep, sides: P ? 12 : 22 }); ring(k, C, o, [0, 0, 0.08], 0.21, 0.33, C.tone.clone().lerp(C.white, 0.5));
		if (P) sheet(k, o, [[-0.06, -0.14], [0.06, -0.14], [0.08, 0.1], [-0.08, 0.1]], { at: [0, 0, 0.082], col: C.white }); else k.disc(0.07, 0.03, { at: [0, 0.05, 0.085], col: C.white, sides: 10 }).cut([[-0.06, -0.14], [0.06, -0.14], [0.03, 0.04], [-0.03, 0.04]], 0.03, { at: [0, 0, 0.085], col: C.white });
	}
	function bookLow(p, C, o) { var b = p.sub([0, 0, 0], 0.26); b.box(1.28, 1.74, 0.34, { at: [0.04, 0.04, 0], col: C.white }); b.box(1.36, 1.84, 0.12, { at: [0, 0, 0.2], col: C.wash }); b.box(0.3, 1.84, 0.54, { at: [-0.55, 0, 0], col: C.tone }); [[1.4, 0.62], [1.14, 0.62]].forEach(function (l) { sheet(b, o, box4(l[1], 0.13), { at: [0.13, l[0], 0.27], col: C.tone }); }); b.add(new o.S.T.CircleGeometry(0.34, 6), { at: [0.2, 0.5, 0.28], col: known(o) === null ? C.wash : C.gold }); }

	/* ---- the umbrella: R wide, its rim at y = 0 of its place, its top at H. Its cloth hangs in scallops between the ribs; open 0..1 */
	function canopy(p, C, o, R, H, open, one, two) {
		var T = o.S.T, n = o.low ? 6 : 8, S = o.low ? [0, 1] : o.plain ? [0, 0.56, 1] : [0, 0.34, 0.68, 1], k = 0.16 + 0.84 * open, tall = H * (1 + 1.1 * (1 - open)), bags = [[], [], []], g;
		function at(s, a, hang) { var r = R * k * s * (hang ? 0.925 : 1); return [Math.sin(a) * r, tall * (Math.cos(1.25 * s) - 0.3153) / 0.6847 + (hang ? H * 0.16 : 0), Math.cos(a) * r]; }
		function tri(bag, a, b, c, out) { var e = T.Vector3, u = new e(b[0] - a[0], b[1] - a[1], b[2] - a[2]), v = new e(c[0] - a[0], c[1] - a[1], c[2] - a[2]), m = u.cross(v), y = m.x * (a[0] + b[0] + c[0]) + m.y * 2 + m.z * (a[2] + b[2] + c[2]); bag.push.apply(bag, (y > 0) === out ? a.concat(b, c) : a.concat(c, b)); }
		for (g = 0; g < n; g++) [0, 1].forEach(function (under) {
			var a = (g + 0) / n * TAU, b = (g + 1) / n * TAU, m = (a + b) / 2, bag = under ? bags[2] : bags[g % 2], i; function q(s, x, hang) { var v = at(s, x, hang); return under ? [v[0] * 0.97, v[1] - 0.02, v[2] * 0.97] : v; }
			for (i = 1; i < S.length; i++) { var last = i === S.length - 1 && !o.low; if (i === 1) { if (last) { tri(bag, q(0, 0), q(1, a), q(1, m, true), !under); tri(bag, q(0, 0), q(1, m, true), q(1, b), !under); } else tri(bag, q(0, 0), q(S[1], a), q(S[1], b), !under); continue; } var A = q(S[i - 1], a), B = q(S[i - 1], b), X = q(S[i], a), Y = q(S[i], b); if (last) { var M = q(1, m, true); tri(bag, A, X, M, !under); tri(bag, A, M, B, !under); tri(bag, B, M, Y, !under); } else { tri(bag, A, X, Y, !under); tri(bag, A, Y, B, !under); } }
		});
		bags.forEach(function (bag, i) { var geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(new Float32Array(bag), 3)); p.add(geo, { col: [one, two, C.line][i], top: [one.clone().lerp(C.lit, 0.35), two.clone().lerp(C.white, 0.6), C.deep][i] }); });
		if (!o.low) { p.drum(0.06, 0.02, 0.24, { at: [0, tall - 0.01, 0], col: C.line, sides: o.plain ? 3 : 7 }); if (!o.plain) for (g = 0; g < n; g++) { var e = at(1, g / n * TAU); p.add(new T.OctahedronGeometry(0.045), { at: e, col: C.gold }); } }
	}
	/* its stick, down to a hook that stands on the ground */
	function stick(p, C, o, top, foot, way) {
		var T = o.S.T, r = 0.17; p.bar([foot[0], foot[1] + r, foot[2]], top, o.plain ? 0.1 : 0.085, { col: C.line, sides: o.plain ? 3 : 7 }); p.add(new T.TorusGeometry(r, 0.05, o.plain ? 3 : 6, o.plain ? 5 : 10, PI), { at: [foot[0] + way * r, foot[1] + r + 0.03, foot[2]], turn: [0, 0, PI], col: C.gold });
	}
	/* a family of wooden pegs, with no faces: [x, z, how tall, how wide, which colour] */
	var KIN = [[-0.56, -0.02, 1.14, 0.29, 0], [0.08, -0.04, 1.04, 0.3, 1], [-0.25, 0.42, 0.68, 0.21, 2], [0.32, 0.4, 0.54, 0.19, 0]];
	function peg(p, C, o, l) {
		var P = o.plain || o.low, h = l[2], r = l[3], head = r * 0.7, H = h - head * 1.72, cloth = [C.tone, C.wash, C.gold][l[4]], skin = C.wall.clone().lerp(C.gold, o.S.night ? 0.72 : 0.34), q = p.sub([l[0], 0, l[1]]), n = o.low ? 5 : P ? 6 : 8, grown = h > 0.8;
		if (o.low) q.add(new o.S.T.CylinderGeometry(r * 0.4, r, H, n, 1, true).translate(0, H / 2, 0), { col: cloth }); else { q.drum(r, r * 0.42, H, { col: cloth, top: cloth.clone().lerp(C.white, 0.15), sides: n }); if (grown) q.drum(r * 0.5, r * 0.5, 0.06, { at: [0, H - 0.04, 0], col: l[4] === 1 ? C.tone : C.white, sides: n }); }
		q.ball(head, { at: [0, H + head * 0.78, 0], fine: P ? 0 : 1, col: skin });
	}
	/* one large umbrella over all of them: tilted into the weather, its stick beside them and its hook on the ground. How far the term has got is on the gold ring of the policy's own medal */
	function policy(p, C, o) {
		var open = rest(o), u = p.sub([0.06, 1.6, -0.04], [-0.06, 0, 0.16]); KIN.forEach(function (l) { peg(p, C, o, l); });
		canopy(u, C, o, 1.06, 0.66, open, C.tone, C.wash); stick(p, C, o, [-0.05, 2.2, -0.04], [0.68, 0, 0], 1);
		if (known(o) !== null) { var m = p.sub([0.86, 0.27, 0.4], [-0.1, 0, 0]); m.disc(0.27, 0.08, { col: C.white, sides: o.plain ? 12 : 20 }); ring(m, C, o, [0, 0, 0.045], 0.13, 0.25, C.tone.clone().lerp(C.white, 0.4), 0.04); }
		if (o.lock) padlock(p, C, o, [-0.72, 0, 0.44], 0.66);
	}
	function post(p, C, o) { p.add(new o.S.T.CylinderGeometry(0.05, 0.05, 1.7, 3, 1, true).translate(0, 0.85, 0), { at: [0, 0, -0.5], col: C.line }); }
	function policyLow(p, C, o) { post(p, C, o); canopy(p.sub([0, 1.5, 0]), C, o, 1.06, 0.7, 1, C.tone, C.wash); [[-0.44, 0, 1.16, 0.3, 0], [0.14, 0, 1.04, 0.3, 1], [-0.14, 0.4, 0.66, 0.24, 2]].forEach(function (l) { peg(p, C, o, l); }); }
	/* cover and investment in one: the umbrella upright, and under it four bars that climb */
	function linked(p, C, o) {
		var P = o.plain, open = rest(o), up = o.t === undefined ? 1 : open; canopy(p.sub([0, 1.52, 0]), C, o, 1.06, 0.6, open, C.tone, C.tone.clone().lerp(C.lit, 0.5)); stick(p, C, o, [0, 2.08, -0.3], [0, 0, -0.3], 1); p.box(1.66, 0.08, 0.86, { at: [0, 0, 0.02], col: C.line });
		[0.34, 0.58, 0.84, 1.12].forEach(function (h, i) { var x = -0.58 + i * 0.387, c = C.gold.clone().lerp(C.white, 0.5 - i * 0.165); h *= up; if (P) p.box(0.3, h, 0.42, { at: [x, 0.08, 0.16], col: c.clone().lerp(C.line, 0.12), top: c }); else p.cut(round(0.3, h, 0.04, 1), 0.42, { at: [x, 0.08, 0.16], bevel: 0.02, col: c.clone().lerp(C.line, 0.12), top: c }); });
		if (known(o) !== null) { var m = p.sub([-0.58, 0.66, 0.16]); m.disc(0.24, 0.07, { col: C.white, sides: P ? 12 : 20 }); ring(m, C, o, [0, 0, 0.04], 0.12, 0.22, C.tone.clone().lerp(C.white, 0.4), 0.04); }
		if (o.lock) padlock(p, C, o, [0.06, 0.05, 0.5], 0.76);
	}
	function linkedLow(p, C, o) { post(p, C, o); canopy(p.sub([0, 1.5, 0]), C, o, 1.06, 0.62, 1, C.tone, C.lit); [0.42, 0.8, 1.2].forEach(function (h, i) { p.box(0.4, h, 0.4, { at: [-0.5 + i * 0.5, 0, 0.1], col: C.gold }); }); }

	/* ---- flat: the same objects in the same pose ---- */
	function fring(f, o, x, y, r, w, track) { var full = known(o); f.oval(null, x, y, r, r, track || 'tone-pale', w); if (!full) return; if (full > 0.995) { f.oval(null, x, y, r, r, 'gold', w); return; } var a = TAU * full; f.path(null, 'M' + x + ' ' + (y - r) + 'A' + r + ' ' + r + ' 0 ' + (full > 0.5 ? 1 : 0) + ' 1 ' + (x + Math.sin(a) * r) + ' ' + (y - Math.cos(a) * r), 'gold', w).setAttribute('stroke-linecap', 'butt'); }
	function flock(f, o, x, y, k) { var body = 'gold', hole = 'tone-dark'; f.group('translate(' + x + ' ' + y + ') scale(' + k + ')', function () { f.line('tone-dark', o.lock === false ? 'M-7 -19v-6a7 7 0 0 1 14 0' : 'M-7 -17v-5a7 7 0 0 1 14 0v5', 5); f.rect(body, -13, -19, 26, 20, 4); f.oval(hole, 0, -11, 3.2); f.path(hole, 'M-1.8 -11h3.6l1.2 8h-6z'); }); }
	function frupee(f, x, y, k, col, w) { f.group('translate(' + x + ' ' + y + ') scale(' + k + ')', function () { f.line(col, 'M-6 -9H6M-6 -4H6M-3 -9C3.7 -9 3.7 1 -3 1H-6L2.6 9', w); }); }
	function fumbrella(f, x, y, R, H, a, b, tilt, small) {
		f.group('translate(' + x + ' ' + y + ') rotate(' + (tilt || 0) + ')', function () {
			var e = small ? [-R, -R * 0.38, R * 0.38, R] : [-R, -R * 0.62, -R * 0.2, R * 0.28, R * 0.7, R], i, n = e.length - 1; f.line('tone-dark', 'M0 ' + (-H) + 'v-5', small ? 4.5 : 3.4);
			for (i = 0; i < n; i++) { var p = e[i], q = e[i + 1], m = (p + q) / 2; f.path(i % 2 ? b : a, 'M0 ' + (-H) + 'C' + p * 0.62 + ' ' + (-H) + ' ' + p * 0.98 + ' ' + (-H * 0.5) + ' ' + p + ' 0Q' + m + ' ' + (-H * 0.24) + ' ' + q + ' 0C' + q * 0.98 + ' ' + (-H * 0.5) + ' ' + q * 0.62 + ' ' + (-H) + ' 0 ' + (-H) + 'Z'); }
		});
	}
	/* when it pays within the month there is a flag, and the thing makes room for it */
	function flying(x, y, go) { return function (f, o) { if (!o.soon) { go(f, o); return; } f.group('scale(.84)', function () { go(f, o); }); f.line('tone-dark', 'M' + x + ' ' + (y + 4) + 'V-100', f.small ? 4 : 2.4); f.path('gold', 'M' + x + ' -101L' + (x + (f.small ? 22 : 18)) + ' -94L' + x + ' -86Z'); }; }

	var flats = {
		safe: flying(0, -78, function (f, o) {
			var s = f.small, full = known(o) || 0; [-37, 21].forEach(function (x) { f.rect('tone-dark', x, -9, 16, 9, 2); });
			f.rect('tone-deep', -46, -93, 92, 87, 9); f.rect('tone', -46, -93, 92, 82, 9); if (!s) f.path('tone-lit', 'M-37 -93H37Q46 -93 46 -84L40 -87H-40L-46 -84Q-46 -93 -37 -93Z');
			f.rect('tone-dark', -37, -84, 74, 67, 6); f.rect('tone-wash', -34, -81, 68, 61, 4); if (!s) { f.path('tone-pale', 'M34 -81V-24Q34 -20 30 -20H-30Z'); f.path('tone-wash', 'M34 -81V-50L4 -20H-30Z'); [-74, -40].forEach(function (y) { f.rect('tone-dark', -41, y, 8, 14, 2); }); }
			f.oval('tone-deep', 0, -50.5, s ? 26 : 25); fring(f, o, 0, -50.5, s ? 20 : 20.5, s ? 9 : 6.5, 'tone-lit');
			f.group('translate(0 -50.5) rotate(' + full * 360 + ')', function () { if (s) { f.line('white', 'M0 0V-12', 7); f.oval('white', 0, 0, 6); } else { f.line('white', 'M0 0V-14M0 0L10 6M0 0L-10 6', 4.4); f.oval('gold', 0, 0, 4.6); } }); if (o.lock) flock(f, o, 24, -20, s ? 1.1 : 0.86);
		}),
		scroll: flying(0, -76, function (f, o) {
			var s = f.small; if (!s) f.path('tone-deep', 'M-20 -14H26V0H-20Z'); f.rect('white', -33, -88, 66, 78, 0, 'tone-lit', s ? 5 : 1.2); if (!s) f.path('cream', 'M33 -88V-10H-4Z');
			f.line('tone', s ? 'M0 0' : 'M-26.5 -76V-22M26.5 -76V-22M-26.5 -76H26.5M-26.5 -22H26.5', s ? 4 : 2); f.group('translate(-1 -57)', function () { f.line('tone', 'M-11 12L11 -12', s ? 6 : 4.6); [[-9.5, -7.5], [9.5, 7.5]].forEach(function (c) { f.oval(null, c[0], c[1], s ? 4.6 : 4.8, undefined, 'tone', s ? 4.4 : 3.8); }); }); if (!s) f.line('tone-lit', 'M-20 -36H2M-20 -30H-4', 2.2);
			[-88, -9].forEach(function (y) { f.rect('tone-lit', -40, y - 8, 80, 16, 8); f.rect('tone-wash', -36, y - 8, 72, s ? 16 : 12, 5); if (!s) { f.oval('tone', -37, y, 2.6, 4); f.oval('tone', 37, y, 2.6, 4); } });
			f.path('tone-dark', 'M10 -30L5 -6L12 -10L17 -4L21 -28Z'); f.path('tone-deep', 'M20 -30L19 -5L25 -9L31 -6L27 -30Z'); f.oval('tone', 18, -32, s ? 16 : 14.5); if (s) fring(f, o, 18, -32, 9.5, 6, 'tone-pale'); else { fring(f, o, 18, -32, 9, 4.6, 'tone-pale'); f.oval('white', 18, -32, 4); } if (o.lock) flock(f, o, -16, -17, 0.72);
		}),
		chest: flying(0, -66, function (f, o) {
			var s = f.small; f.rect('tone-dark', -45, -7, 90, 7, 2); f.path('tone-deep', 'M-45 -44H45L42 -4H-42Z'); if (!s) { f.path('tone', 'M-45 -44H45L44 -28H-44Z'); f.line('tone-dark', 'M-43.5 -27H43.5', 1.6); }
			f.path('tone', 'M-47 -44C-47 -68 -34 -80 -18 -80H18C34 -80 47 -68 47 -44Z'); if (!s) f.path('tone-lit', 'M-18 -80H18C27 -80 35 -76 40 -69H-40C-35 -76 -27 -80 -18 -80Z');
			[-1, 1].forEach(function (q) { f.path('tone-wash', 'M' + q * 25 + ' -80L' + q * (s ? 37 : 34) + ' -' + (s ? 73 : 75) + 'C' + q * 38 + ' -66 ' + q * 39 + ' -56 ' + q * (s ? 39 : 37) + ' -44L' + q * 35 + ' -2H' + q * 25 + 'L' + q * 26.5 + ' -44Z'); });
			f.rect('tone-dark', -48, -47.5, 96, 6, 2); f.oval('white', 0, -44, s ? 21 : 18.5); fring(f, o, 0, -44, s ? 14.5 : 13.2, s ? 8 : 5.6, 'tone-pale'); f.oval('tone-dark', 0, -46, s ? 4.6 : 3.8); f.path('tone-dark', s ? 'M-2.5 -46h5l1.5 9h-8z' : 'M-2 -46h4l1.6 8.4h-7.2z'); if (o.lock) flock(f, o, 0, -3, s ? 1 : 0.84);
		}),
		month: flying(-3, -78, function (f, o) {
			var s = f.small, full = known(o), cols = s ? 3 : 4, rows = s ? 2 : 3, n = full === null ? 0 : Math.round(cols * rows * full), i; f.rect('tone-dark', -47, -7, 86, 7, 2); f.path('tone-deep', 'M-43 -86H37L41 -5H-46Z'); f.rect('white', -45, -87, 82, 82, 5); f.path('tone', 'M-45 -66V-82Q-45 -87 -40 -87H32Q37 -87 37 -82V-66Z'); if (!s) { f.path('tone-lit', 'M-40 -87H32Q37 -87 37 -82L33 -84H-41L-45 -82Q-45 -87 -40 -87Z'); f.rect('white', -20, -76, 32, 4.4, 2); }
			(s ? [-27, -4, 19] : [-34, -19, -4, 11, 26]).forEach(function (x) { f.line('tone-dark', 'M' + x + ' -94V-80', s ? 7 : 4.2); });
			for (i = 0; i < cols * rows; i++) { var w = s ? 22 : 16.4, h = s ? 24 : 16.4, x = (s ? -41 : -41.2) + (i % cols) * (s ? 26 : 19.2), y = (s ? -60 : -61) + Math.floor(i / cols) * (s ? 28 : 18.4); f.rect('tone-wash', x, y, w, h, 3); if (i < n) { f.oval('gold', x + w / 2, y + h / 2, s ? 9.5 : 7); if (!s) f.oval(f.mix('gold', 'white', 0.4), x + w / 2, y + h / 2, 4.2); } }
			for (i = 0; i < (s ? 3 : 5); i++) { var t = s ? 8.4 : 4.6; f.rect(i % 2 ? f.mix('gold', 'white', 0.25) : f.mix('gold', 'ink', 0.16), (s ? 20 : 27) - (i % 2), -t * (i + 1), s ? 30 : 22, t, s ? 4 : 2); } if (!s) f.oval(f.mix('gold', 'white', 0.4), 37.5, -24, 10.5, 2.8); if (o.lock) flock(f, o, -30, -6, s ? 1 : 0.8);
		}),
		framed: flying(16, -67, function (f, o) {
			var s = f.small, i; f.rect('tone-dark', -24, -6, 66, 6, 2); f.rect('tone', -33, -80, 83, 75, 4); if (!s) { f.path('tone-lit', 'M-33 -80H50L45 -74H-28Z'); f.rect('gold', -28, -75, 73, 65, 1); } f.rect('white', s ? -26 : -25, s ? -72 : -72, s ? 68 : 67, s ? 59 : 59, 1); frupee(f, s ? 14 : 14, s ? -44 : -46, s ? 2.3 : 1.85, 'tone', s ? 4.2 : 3.2); if (!s) f.line('tone-lit', 'M4 -21H20M4 -16H14', 2.2);
			if (!s) { f.path('tone-dark', 'M29 -22L25 -2L31 -5L35 0L38 -20Z'); f.path('tone-deep', 'M36 -22L38 -2L43 -5L48 -1L44 -22Z'); var d = ''; for (i = 0; i < 24; i++) d += (i ? 'L' : 'M') + (37 + Math.cos(i * PI / 12) * (i % 2 ? 10.6 : 12.8)) + ' ' + (-22 + Math.sin(i * PI / 12) * (i % 2 ? 10.6 : 12.8)); f.path('tone-deep', d + 'Z'); fring(f, o, 37, -22, 7.2, 3.6, 'tone-pale'); f.oval('white', 37, -22, 3); } else if (known(o) !== null) { f.oval('tone-deep', 37, -16, 13); fring(f, o, 37, -16, 7.5, 5.5, 'tone-pale'); }
			/* the sheaf, tied, before it */
			var straw = f.mix('sand', 'gold', 0.55), ripe = f.mix('gold', 'white', 0.24), X = -28, tie = -33, ears = s ? [[-16, 74], [0, 90], [16, 76]] : [[-20, 70], [-12.5, 82], [-4, 91], [4.5, 94], [12, 86], [19, 74]];
			ears.forEach(function (e) { f.line(straw, 'M' + (X - e[0] * 0.66) + ' 0Q' + (X + e[0] * 0.05) + ' ' + (tie + 6) + ' ' + (X + e[0] * 0.14) + ' ' + tie + 'Q' + (X + e[0] * 0.5) + ' ' + (tie - 18) + ' ' + (X + e[0]) + ' -' + (e[1] - 14), s ? 5 : 2.6); });
			ears.forEach(function (e) { f.group('translate(' + (X + e[0]) + ' -' + (e[1] - 15) + ') rotate(' + e[0] * 1.3 + ')', function () { if (s) { f.path('gold', 'M0 6C-11 -4 -10 -18 0 -27C10 -18 11 -4 0 6Z'); f.line(f.mix('gold', 'tone-dark', 0.28), 'M0 2V-16', 3); return; } for (var j = 0; j < 3; j++) [-1, 1].forEach(function (q) { f.path(j % 2 ? ripe : 'gold', 'M0 ' + (3 - j * 6) + 'q' + q * 6.4 + ' -1.4 ' + q * 5.6 + ' -9q' + -q * 5 + ' 1 ' + -q * 5.6 + ' 9Z'); }); f.path('gold', 'M0 -14q-3.6 -4 0 -12q3.6 8 0 12Z'); }); });
			f.rect('tone-deep', X - (s ? 10 : 7.5), tie - 4, s ? 20 : 15, s ? 9 : 7, 2.5); if (!s) { f.path('tone', 'M' + X + ' ' + tie + 'l-12 -5v10zM' + X + ' ' + tie + 'l12 -5v10z'); f.path('tone-deep', 'M' + X + ' ' + tie + 'l-9 14l5 1zM' + X + ' ' + tie + 'l9 14l-5 1z'); }
			if (o.lock) flock(f, o, 8, 0, s ? 0.9 : 0.74);
		}),
		book: flying(4, -80, function (f, o) {
			/* its back to the left, its pages on top between the two covers */
			var s = f.small, w = s ? 62 : 64, x0 = -24; f.path('tone-deep', 'M-24 0L-42 -8V-97L-24 -88Z'); if (!s) [-78, -52, -14].forEach(function (y) { f.path('gold', 'M-24 ' + y + 'L-42 ' + (y - 6) + 'v-4L-24 ' + (y - 4) + 'Z'); });
			f.path('tone-deep', 'M-24 -87H40L24 -97H-42Z'); f.path('white', 'M-25 -89.5H35L25 -95.6H-36Z'); if (!s) f.line('tone-pale', 'M-28 -91.5H31M-32 -93.6H28', 1.1);
			f.path(s ? 'tone-pale' : 'tone-wash', 'M-24 -88H' + (x0 + w - 4) + 'Q' + (x0 + w) + ' -88 ' + (x0 + w) + ' -84V-4Q' + (x0 + w) + ' 0 ' + (x0 + w - 4) + ' 0H-24Z'); f.rect('tone', -24, -88, s ? 9 : 11, 88); if (!s) { f.rect('gold', -13, -88, 1.8, 88); f.path('tone', 'M40 -70V-84Q40 -88 36 -88H22ZM40 -18V-4Q40 0 36 0H22Z'); }
			frupee(f, s ? 11 : 12, s ? -60 : -61, s ? 2.1 : 1.95, 'tone', s ? 4.4 : 3.8); f.path('tone-dark', 'M-24 -16L-42 -23V-33L-24 -27H' + (x0 + w + 1) + 'V-16Z'); var x = 22, y = -21.5, r = s ? 17 : 15; f.line('tone-dark', o.lock === false ? 'M12 -39v-6a8.6 8.6 0 0 1 17.2 0' : 'M13.4 -32v-5a8.6 8.6 0 0 1 17.2 0v5', s ? 6.4 : 5); f.oval('tone-deep', x, y, r, r, 'tone-pale', s ? 0.01 : 0.8); fring(f, o, x, y, s ? 12 : 11.2, s ? 6.4 : 4.6, 'tone-pale'); f.oval('white', x, y - 2, s ? 4 : 3.2); f.path('white', 'M' + (x - 1.8) + ' ' + (y - 2) + 'h3.6l1.4 7.4h-6.4z');
		}),
		policy: flying(-5.5, -86, function (f, o) {
			var s = f.small; f.line('tone-dark', 'M4 -88L33 -11', s ? 5.5 : 3.6); f.line('gold', 'M33 -11Q34.5 -3 41 -3.4Q47 -4 46 -12', s ? 6 : 4.4);
			/* the family: pegs with no faces */
			(s ? [[-25, 54, 13, 'tone'], [3, 49, 13, 'tone-pale'], [-11, 32, 10, 'gold']] : [[-25, 53, 12, 'tone'], [1, 48, 12.5, 'tone-wash'], [-12, 31, 9, 'gold'], [12, 24, 8, 'tone']]).forEach(function (k) {
				var x = k[0], h = k[1], r = k[2], head = r * (s ? 0.74 : 0.68), H = h - head * 1.7; if (s) f.oval('tone-dark', x, -H - head * 0.7, head + 1.6); f.path(k[3], 'M' + (x - r) + ' -2Q' + (x - r) + ' 0 ' + (x - r + 2) + ' 0H' + (x + r - 2) + 'Q' + (x + r) + ' 0 ' + (x + r) + ' -2L' + (x + r * 0.44) + ' -' + H + 'H' + (x - r * 0.44) + 'Z', s ? 'tone-dark' : null, 1.6); if (!s) { f.path(f.mix(k[3], 'tone-dark', 0.16), 'M' + (x + r * 0.2) + ' 0H' + (x + r - 2) + 'Q' + (x + r) + ' 0 ' + (x + r) + ' -2L' + (x + r * 0.44) + ' -' + H + 'H' + (x + r * 0.1) + 'Z'); f.rect(k[3] === 'tone-wash' ? 'tone' : 'white', x - r * 0.46, -H - 1, r * 0.92, 3, 1); } f.oval(f.mix('cream', 'gold', 0.32), x, -H - head * 0.7, head);
			});
			if (known(o) !== null) { f.oval('white', s ? 24 : 26, -12, s ? 12 : 10.5); fring(f, o, s ? 24 : 26, -12, s ? 8 : 7.2, s ? 6 : 4.4, 'tone-pale'); } if (o.lock) flock(f, o, s ? -38 : -39, 0, s ? 0.9 : 0.74);
			fumbrella(f, -3, -59, 47, 35, 'tone', s ? 'tone-wash' : 'tone-wash', -7, s);
		}),
		linked: flying(0, -86, function (f, o) {
			var s = f.small, G = [f.mix('gold', 'white', 0.5), f.mix('gold', 'white', 0.34), f.mix('gold', 'white', 0.17), 'gold']; f.line('tone-dark', 'M0 -90V-4', s ? 5.5 : 3.6); f.rect('tone-dark', -42, -5, 84, 5, 2);
			(s ? [[-35, 20], [-11, 34], [13, 50]] : [[-37, 15], [-18, 27], [1, 40], [20, 54]]).forEach(function (b, i) { var w = s ? 21 : 16, c = G[s ? i + 1 : i]; f.rect(c, b[0], -5 - b[1], w, b[1], 2); if (!s) f.rect(f.mix(c, 'ink', 0.12), b[0] + w - 4.5, -5 - b[1], 4.5, b[1], 2); });
			if (known(o) !== null) { var my = s ? -36.5 : -30.5, mx = s ? -24.5 : -29; f.oval('white', mx, my, s ? 11.5 : 10.5); fring(f, o, mx, my, s ? 7 : 7, s ? 6 : 4.4, 'tone-pale'); } if (o.lock) flock(f, o, s ? 2 : 1, -2, s ? 0.96 : 0.8);
			fumbrella(f, 0, -64, 48, 30, 'tone', 'tone-lit', 0, s);
		})
	};

	/* ---- what each is ---- */
	/* the flag stands on top of whatever it is, in front and to its right */
	/* gold turns olive under the blue light of the night: warmed, but for the ring, the flag and the coins, which are lit by themselves */
	function topped(go, at, k) { return function (p, C, o) { if (o.S.night && !C.sun) { C.sun = C.gold.clone(); C.gold.r *= 1.6; C.gold.g *= 1.08; C.gold.b *= 0.55; } go(p, C, o); if (o.soon) flag(p, C, o, at, k); }; }
	function add(type, id, say, go, low, flat, at, move) { window.Things.add(type, id, { say: say, draw: topped(go, at, 1.15), low: topped(low, at, 1.3), flat: flat, move: { say: move, at: function (t) { return rest({ t: t }); } } }); }
	add('fixed_deposit', 'a', 'A safe, its dial turning to the day it opens.', safe, safeLow, flats.safe, [0, 1.84, 0], 'The door swings shut on what was put in, and the dial turns to where the term has got to.');
	add('fixed_deposit', 'b', 'A deposit certificate with its rate on it, unrolled and sealed in wax.', scroll, scrollLow, flats.scroll, [0, 1.88, -0.1], 'The certificate unrolls.');
	add('fixed_saver', 'a', 'A strongbox with a barrel lid, shut with a round clasp.', chest, chestLow, flats.chest, [0, 1.42, 0], 'The lid comes down on the coins.');
	add('mis', 'a', 'A calendar that is filling with coins, one payment after another.', month, monthLow, flats.month, [-0.08, 1.64, 0.02], 'The coins land in their places, the first first.');
	add('kvp', 'a', 'A framed certificate with a rupee sign on it, and a tied sheaf of ripe wheat before it.', framed, framedLow, flats.framed, [0.5, 1.5, -0.1], 'It is simply there.');
	add('ppf', 'a', 'A thick passbook with a rupee sign, strapped and locked.', book, bookLow, flats.book, [0.1, 1.84, 0], 'It is simply there.');
	add('life_policy', 'a', 'A family of wooden figures under one large umbrella.', policy, policyLow, flats.policy, [-0.06, 2.26, -0.04], 'The umbrella opens over the family.');
	add('ulip', 'a', 'An umbrella over a row of climbing bars: cover and investment in one.', linked, linkedLow, flats.linked, [0, 2.1, 0], 'The umbrella opens and the bars climb.');
})();
