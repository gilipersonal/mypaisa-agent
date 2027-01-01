/* MA-503, the cash lane: a savings account is a small bank branch (a) or a money box (b), cash is an open wallet with its notes, a rent deposit is a door key on its tag.
   Front +z, foot at y = 0. What a picture may say that is true: the sign on a branch, a note and a coin is the account's own currency (o.country: £ or ₹); a key that cannot be had back yet has a
   small padlock on its ring (o.lock). Nothing here says an amount: size does, outside.
   o.form for a branch: 'temple' (four columns), 'wing' (a bay more, with its cash machine) or 'corner' (its door under a dome); left out, the record's own die chooses, and with no record it is the temple.
   o.det: 2 all of it (left out: 2), 1 without the small parts, for a street of twenty. o.t, 0 to 1, is its moment of arriving: the branch puts its sign up, a coin drops, the notes slide in, the tag swings. */
(function () {
	'use strict';
	var PI = Math.PI, Pic = window.Pic, Things = window.Things;
	/* gold in the blue of the night is lifted so that it stays gold */
	function brass(C, o) { return o.S.night ? C.gold.clone().multiplyScalar(1.8) : C.gold.clone(); }
	/* the clear green (or violet) a leaf and a dome turn to in the sun, and the paper of a note: the kind's own colour in white */
	function sunny(C) { var h = C.tone.getHSL({}, 'srgb'); return C.tone.clone().setHSL(h.h, h.s * 0.9, h.l + (1 - h.l) * 0.2, 'srgb'); }
	function paper(C, k) { return C.white.clone().lerp(C.tone, k); }
	function clamp(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
	function out(t) { t = clamp(t); return 1 - Math.pow(1 - t, 3); }
	function when(o) { return o.t === undefined || o.t === null ? 1 : clamp(o.t); }
	/* a line of corners made t thick, half on each side */
	function stroke(pts, t) {
		var l = [], r = [], i, n = pts.length; for (i = 0; i < n; i++) { var a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], k = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, x = -(b[1] - a[1]) / k * t / 2, y = (b[0] - a[0]) / k * t / 2; l.push([pts[i][0] + x, pts[i][1] + y]); r.push([pts[i][0] - x, pts[i][1] - y]); }
		return l.concat(r.reverse());
	}
	/* the two signs, one unit high about 0, 0, as lines: the same for the solids and for the pen */
	var POUND = [[[0.27, 0.22], [0.22, 0.38], [0.06, 0.45], [-0.09, 0.38], [-0.14, 0.2], [-0.1, -0.06], [-0.14, -0.28], [-0.26, -0.4]], [[-0.31, -0.42], [0.31, -0.42]], [[-0.3, 0.0], [0.16, 0.0]]];
	var RUPEE = [[[-0.28, 0.43], [0.3, 0.43]], [[-0.28, 0.18], [0.3, 0.18]], [[-0.28, 0.43], [-0.04, 0.43], [0.11, 0.34], [0.15, 0.18], [0.08, 0.01], [-0.08, -0.06], [-0.3, -0.06]], [[-0.22, -0.02], [0.2, -0.48]]];
	function sign(o) { return o.country === 'IN' ? RUPEE : POUND; }
	/* flat, looking to +z: two triangles for each side it has */
	function face(p, T, pts, o) { return p.add(new T.ShapeGeometry(new T.Shape(pts.map(function (q) { return new T.Vector2(q[0], q[1]); }))), o); }
	function mark(p, T, o, k, thick, at, col, glow) { sign(o).forEach(function (l, i) { face(p, T, stroke(l, thick), { at: [at[0], at[1], at[2] + i * 0.002], scale: k, col: col, glow: glow }); }); }
	/* a coin that looks to +z, its middle at `at` */
	function coin(p, C, T, o, r, at, det) {
		var q = p.sub(at, 0), rim = C.gold.clone().lerp(C.line, 0.28); q.disc(r, r * 0.3, { col: rim, sides: det > 1 ? 16 : 10, glow: true }); if (det > 1) q.disc(r * 0.82, r * 0.38, { col: C.gold, sides: 16, glow: true });
		mark(q, T, o, r * 1.2, det > 1 ? 0.115 : 0.14, [0, 0, r * 0.2], C.line, true);
	}
	/* a banknote standing, its foot at 0: a border, a round picture with the sign */
	function note(p, C, T, o, w, h, sheet, at, turn) { var q = p.sub(at, [0, 0, turn]); q.box(w, h, 0.03, { col: sheet }); var a = w / 2 - 0.07, y = h - 0.07; face(q, T, [[-a, h * 0.3], [a, h * 0.3], [a, y], [-a, y]], { at: [0, 0, 0.018], col: C.tone.clone().lerp(C.lit, 0.3) }); a -= 0.04; y -= 0.04; face(q, T, [[-a, h * 0.3], [a, h * 0.3], [a, y], [-a, y]], { at: [0, 0, 0.02], col: sheet }); return q; }

	/* ------------------------------------------------------------------ a: a bank branch. Columns, a pediment with the coin of its money, steps, a door that is open */
	function column(p, C, T, x, z, y, h, r, det) {
		var q = p.sub([x, y, z], 0); if (det > 1) q.box(r * 2.9, 0.07, r * 2.9, { col: C.white }); q.add(new T.CylinderGeometry(r * 0.84, r, h, det > 1 ? 10 : 6, 1, true).translate(0, h / 2, 0), { col: C.white, top: C.white });
		q.box(r * 2.9, 0.09, r * 2.9, { at: [0, h - 0.09, 0], col: C.white });
	}
	function pane(p, C, x, y, w, h, z, det) { if (det > 1) p.box(w + 0.09, h + 0.09, 0.05, { at: [x, y - 0.045, z], col: C.wall }); p.box(w, h, 0.05, { at: [x, y, z + (det > 1 ? 0.02 : 0)], col: C.glass, glow: true }); if (det > 1) p.box(0.035, h, 0.03, { at: [x, y, z + 0.045], col: C.wall }).box(w, 0.035, 0.03, { at: [x, y + h * 0.58, z + 0.045], col: C.wall }); }
	/* the front with its columns, w wide: n columns, the door in the middle. Returns how high it is */
	function temple(p, C, T, o, w, n, det, deep) {
		var Y = 0.24, H = 1.02, r = w / n * 0.2, front = 0.56, top = Y + H, i, xs = [], a = w / 2 - r * 1.5 - 0.02, up = out(when(o) * 1.25);
		[0, 1, 2].slice(0, det > 1 ? 3 : 2).forEach(function (s) { var m = det > 1 ? 3 : 2, g = (m - s) * (0.3 / m), hh = Y / m; p.box(w + 0.04 + g * 0.5, hh, deep + 0.62 + g, { at: [0, s * hh, 0.06 + g / 2], col: s % 2 ? C.wall : C.shade }); });
		p.box(w - 0.1, H, deep, { at: [0, Y, -0.22], col: C.wall }); face(p, T, [[-w / 2 + 0.1, Y], [w / 2 - 0.1, Y], [w / 2 - 0.1, top], [-w / 2 + 0.1, top]], { at: [0, 0, deep / 2 - 0.215], col: C.deep });
		for (i = 0; i < n; i++) { xs.push(-a + i * 2 * a / (n - 1)); column(p, C, T, xs[i], front, Y, H, r, det); }
		/* between them: the door, and a tall window on each side */
		var z = deep / 2 - 0.21, bay = 2 * a / (n - 1); for (i = 0; i < n - 1; i++) { var x = (xs[i] + xs[i + 1]) / 2, mid = Math.abs(x) < 0.05; if (mid || n === 2) { p.box(bay * 0.62, 0.84, 0.05, { at: [x, Y, z], col: C.wall }).box(bay * 0.5, 0.6, 0.06, { at: [x, Y, z + 0.01], col: C.tone }).box(bay * 0.5, 0.14, 0.06, { at: [x, Y + 0.64, z + 0.01], col: C.glass, glow: true }); if (det > 1) p.box(0.02, 0.6, 0.07, { at: [x, Y, z + 0.01], col: C.line }).ball(0.025, { at: [x + 0.05, Y + 0.3, z + 0.06], fine: 0, col: C.gold }); } else pane(p, C, x, Y + 0.26, bay * 0.44, 0.54, z, det); }
		/* the beam they carry, the gable, the roof over all of it */
		var L = deep + 0.62, mz = 0.1, e = w * 0.325; p.box(w + 0.06, 0.1, L, { at: [0, top, mz], col: C.wall }).box(w + 0.14, 0.09, L + 0.08, { at: [0, top + 0.1, mz], col: C.white });
		top += 0.19; p.cut([[-w / 2, 0], [w / 2, 0], [0, e]], L - 0.1, { at: [0, top, mz - 0.02], col: C.wall });
		[-1, 1].forEach(function (s) { p.cut(stroke(s > 0 ? [[-0.04, e + 0.1], [w / 2 + 0.16, -0.02]] : [[-w / 2 - 0.16, -0.02], [0.04, e + 0.1]], 0.13), L + 0.14, { at: [0, top, mz], col: C.tone }); });
		if (det > 1) { var hx = w / 2 + 0.2, hy = e + 0.12, k = Math.atan2(hy, hx), nx = Math.sin(k) * 0.055, ny = Math.cos(k) * 0.055; [0.34, 0.66].forEach(function (f) { [-1, 1].forEach(function (s) { p.box(0.045, 0.035, L + 0.1, { at: [s * (hx * f - 0.04 + nx), top + e + 0.1 - hy * f + ny, mz], turn: [0, 0, -s * k], col: C.deep }); }); }); p.box(0.13, 0.07, L + 0.15, { at: [0, top + e + 0.13, mz], col: C.line }); }
		coin(p, C, T, o, w * 0.122, [0, top + w * 0.118 + (1 - up) * 0.9, mz + L / 2 - 0.03 + (1 - up) * 0.3], det); return top + e + 0.18;
	}
	var LOOKS = ['temple', 'wing', 'corner'];
	function look(o) { return LOOKS.indexOf(o.form) >= 0 ? o.form : o.id ? LOOKS[Math.floor(o.die() * 3)] : 'temple'; }
	function pot(p, C, x, z, k, det) { if (det < 2) return; p.drum(0.1 * k, 0.13 * k, 0.17 * k, { at: [x, 0, z], col: C.wall, sides: 7 }).ball(0.17 * k, { at: [x, 0.3 * k, z], fine: 1, col: C.deep, top: sunny(C), rough: 0.05 }); }

	function bank(p, C, o) {
		var T = o.S.T, det = o.det === undefined ? 2 : o.det, kind = look(o);
		if (kind === 'temple') { temple(p, C, T, o, 2, 4, det, 0.74); pot(p, C, -1.14, 0.86, 1, det); pot(p, C, 1.14, 0.86, 1, det); return; }
		if (kind === 'wing') {
			/* a bay more: a flat-roofed side with a window and the cash machine in its wall */
			temple(p.sub([-0.42, 0, 0], 0), C, T, o, 1.5, 4, det, 0.84); var q = p.sub([0.84, 0, -0.1], 0);
			q.box(1.0, 1.16, 1.1, { col: C.wall }).box(1.02, 0.14, 1.12, { col: C.shade }).box(1.12, 0.12, 1.24, { at: [0, 1.16, 0], col: C.tone }).box(0.94, 0.08, 1.04, { at: [0, 1.28, 0], col: C.deep });
			q.box(0.44, 0.62, 0.05, { at: [0.08, 0.3, 0.54], col: C.deep }).box(0.3, 0.2, 0.06, { at: [0.08, 0.62, 0.55], col: S(C, o), glow: true }); if (det > 1) q.box(0.3, 0.07, 0.14, { at: [0.08, 0.48, 0.56], col: C.white }).box(0.2, 0.035, 0.07, { at: [0.08, 0.38, 0.55], col: C.gold });
			q.cut([[-0.0, 0], [0.24, -0.13], [0.24, -0.08], [0.0, 0.07]], 0.62, { at: [0.08, 1.02, 0.55], turn: [0, -PI / 2, 0], col: C.tone }); pot(p, C, 1.24, 0.66, 0.9, det); return;
		}
		/* the corner: its door is in a round porch under a dome, its windows along the street, the gable and the coin over them */
		var Y = 0.16, H = 1.14; p.box(2.0, Y, 1.36, { at: [0.14, 0, -0.14], col: C.shade }).box(1.9, H, 1.16, { at: [0.14, Y, -0.2], col: C.wall });
		[0.02, 0.62].forEach(function (x) { pane(p, C, x + 0.14, Y + 0.3, 0.26, 0.58, 0.37, det); }); [-0.18, 0.46, 1.06].forEach(function (x) { p.box(0.13, H, 0.1, { at: [x, Y, 0.4], col: C.white }); });
		p.box(2.04, 0.11, 1.34, { at: [0.14, Y + H, -0.2], col: C.white }).box(1.84, 0.13, 1.14, { at: [0.14, Y + H + 0.11, -0.2], col: C.tone });
		var g = p.sub([0.46, Y + H + 0.11, 0.3], 0); g.cut([[-0.66, 0], [0.66, 0], [0.66, 0.12], [0, 0.56], [-0.66, 0.12]], 0.24, { col: C.wall }); [-1, 1].forEach(function (s) { g.cut(stroke(s > 0 ? [[-0.03, 0.62], [0.76, 0.1]] : [[-0.76, 0.1], [0.03, 0.62]], 0.1), 0.34, { col: C.tone }); }); coin(g, C, T, o, 0.19, [0, 0.25 + (1 - out(when(o) * 1.25)) * 0.9, 0.13], det);
		var d = p.sub([-0.66, 0, 0.3], 0), m = det > 1 ? 14 : 9; d.drum(0.6, 0.6, Y * 0.5, { col: C.shade, sides: m }).drum(0.54, 0.54, Y * 0.5, { at: [0, Y * 0.5, 0], col: C.wall, sides: m }).drum(0.33, 0.33, H, { at: [0, Y, 0], col: C.deep, sides: m }); d.box(0.34, 0.86, 0.08, { at: [0, Y, 0.3], col: C.wall }).box(0.26, 0.62, 0.1, { at: [0, Y, 0.305], col: C.tone }).box(0.26, 0.13, 0.1, { at: [0, Y + 0.66, 0.305], col: C.glass, glow: true });
		[-1.25, -0.52, 0.52, 1.25].forEach(function (a) { column(d, C, T, Math.sin(a) * 0.43, Math.cos(a) * 0.43, Y, H, 0.062, det); });
		d.drum(0.55, 0.55, 0.13, { at: [0, Y + H, 0], col: C.white, sides: m }).drum(0.44, 0.42, 0.2, { at: [0, Y + H + 0.13, 0], col: C.wall, sides: m }).add(new T.LatheGeometry([[0.5, 0], [0.5, 0.05], [0.44, 0.24], [0.27, 0.4], [0.08, 0.46], [0.001, 0.47]].map(function (q) { return new T.Vector2(q[0], q[1]); }), m), { at: [0, Y + H + 0.33, 0], col: C.tone, top: sunny(C) }).ball(0.08, { at: [0, Y + H + 0.86, 0], fine: 0, col: C.gold });
		pot(p, C, 1.16, 0.56, 0.9, det);
	}
	/* a screen that is lit */
	function S(C, o) { return o.S.night ? C.glass : C.lit; }
	function bankLow(p, C, o) {
		var T = o.S.T, kind = look(o), w = kind === 'temple' ? 2 : 1.5, x = kind === 'temple' ? 0 : -0.3, q = p.sub([x, 0, 0], 0), a = w / 2;
		if (o.det === 0) { /* the smallest of two hundred: a front, a roof, a coin */ q.box(w, 1.4, 1.3, { col: C.wall }); face(q, T, [[-a * 0.84, 0.16], [a * 0.84, 0.16], [a * 0.84, 1.2], [-a * 0.84, 1.2]], { at: [0, 0, 0.66], col: C.deep }); [-0.3, 0.3].forEach(function (f) { face(q, T, [[f * a - 0.11, 0.16], [f * a + 0.11, 0.16], [f * a + 0.11, 1.2], [f * a - 0.11, 1.2]], { at: [0, 0, 0.67], col: C.white }); }); q.cut([[-a - 0.14, 0], [a + 0.14, 0], [0, 0.72]], 1.5, { at: [0, 1.38, 0.06], col: C.tone }); face(q, T, [[-0.17, 1.44], [0.17, 1.44], [0, 1.8]], { at: [0, 0, 0.83], col: C.gold, glow: true }); return; }
		q.box(w + 0.1, 0.2, 1.6, { at: [0, 0, 0.1], col: C.shade }).box(w - 0.12, 1.06, 1.1, { at: [0, 0.2, -0.1], col: C.wall }); face(q, T, [[-a + 0.1, 0.2], [a - 0.1, 0.2], [a - 0.1, 1.26], [-a + 0.1, 1.26]], { at: [0, 0, 0.455], col: C.deep }); [-0.86, -0.3, 0.3, 0.86].forEach(function (f) { face(q, T, [[f * a - 0.09, 0.2], [f * a + 0.09, 0.2], [f * a + 0.09, 1.26], [f * a - 0.09, 1.26]], { at: [0, 0, 0.56], col: C.white }); });
		q.cut([[-a - 0.14, 0], [a + 0.14, 0], [0, 0.72]], 1.5, { at: [0, 1.38, 0.06], col: C.tone }).box(w + 0.06, 0.14, 1.5, { at: [0, 1.26, 0.06], col: C.white }); face(q, T, [[-a * 0.86, 0.06], [a * 0.86, 0.06], [0, 0.54]], { at: [0, 1.38, 0.82], col: C.wall }); q.add(new T.CircleGeometry(0.17, 7), { at: [0, 1.6, 0.83], col: C.gold, glow: true });
		face(q, T, [[-0.13, 0.2], [0.13, 0.2], [0.13, 0.86], [-0.13, 0.86]], { at: [0, 0, 0.46], col: C.glass, glow: true });
		if (kind === 'wing') p.box(0.8, 1.1, 1.0, { at: [0.84, 0, -0.1], col: C.wall }).box(0.9, 0.16, 1.1, { at: [0.84, 1.1, -0.1], col: C.tone }); else if (kind === 'corner') p.box(0.5, 1.3, 0.9, { at: [0.72, 0, 0], col: C.wall }).add(new T.ConeGeometry(0.42, 0.5, 6).translate(0, 0.25, 0), { at: [0.72, 1.3, 0], col: C.tone });
	}
	function bankFlat(f, o) {
		var s = f.small, wall = 'cream', shade = f.mix('cream', 'tone-lit', 0.5), cols = [-36.5, -12.5, 12.5, 36.5], wide = s ? 13 : 9.5;
		f.rect(f.mix('cream', 'tone-lit', 0.3), -50, -6.5, 100, 6.5, 1.5); f.rect(wall, -46, -13, 92, 7, 1);
		f.rect('tone-deep', -42, -63, 84, 50); if (!s) f.rect('tone-dark', -42, -63, 84, 6);
		/* the door, and a window on each side */
		f.rect(s ? 'glass' : wall, s ? -6.5 : -8, s ? -46 : -52, s ? 13 : 16, s ? 33 : 39); if (!s) { f.rect('tone', -6, -41, 12, 28); f.rect('glass', -6, -50, 12, 7); f.line('tone-dark', 'M0 -41V-13', 1.2); f.oval('gold', 2.8, -27, 1.3); [-24.5, 24.5].forEach(function (x) { f.rect(wall, x - 6.5, -50, 13, 28); f.rect('glass', x - 4.5, -48, 9, 24); f.line(wall, 'M' + x + ' -48V-24M' + (x - 4.5) + ' -38H' + (x + 4.5), 1.4); }); }
		cols.forEach(function (x) { f.rect('white', x - wide / 2, -63, wide, 50); f.rect(shade, x + wide * 0.16, -63, wide * 0.34, 50); if (!s) { f.rect('white', x - 7, -63, 14, 4, 0.8); f.rect('white', x - 7, -16.5, 14, 4, 0.8); } });
		/* the beam, the gable, the coin */
		f.rect(wall, -45, -69, 90, 7); f.rect(shade, -45, -64, 90, 2); f.path(wall, 'M-46 -69H46L0 -98Z'); f.path(shade, 'M0 -98L46 -69H8Z'); f.line('tone', 'M-47 -70.5L0 -98L47 -70.5', s ? 9 : 7.5); f.line('tone-deep', 'M4 -95.700L47 -70.5', s ? 9 : 7.5); f.rect('white', -49, -72.5, 98, s ? 6 : 4.5, 1);
		dot(f, o, 0, -81, s ? 9.5 : 8.6);
		if (!s) [-47, 47].forEach(function (x) { f.path(wall, 'M' + (x - 4) + ' -7H' + (x + 4) + 'L' + (x + 3) + ' 0H' + (x - 3) + 'Z'); f.oval('tone', x, -12, 5.4); f.oval('tone-lit', x - 1.4, -13.6, 2.8); });
	}
	/* a flat coin with its sign */
	function signPath(o, k, x, y) { return sign(o).map(function (l) { return l.map(function (q, i) { return (i ? 'L' : 'M') + (x + q[0] * k).toFixed(2) + ' ' + (y - q[1] * k).toFixed(2); }).join(''); }).join(''); }
	function dot(f, o, x, y, r, pale) { f.oval(f.mix('gold', 'tone-dark', 0.3), x, y, r); f.oval('gold', x - r * 0.05, y - r * 0.05, r * 0.84); f.line('tone-dark', signPath(o, r * 1.2, x, y), f.small ? Math.max(2.6, r * 0.3) : r * 0.2); }

	Things.add('savings_account', 'a', { say: 'A small bank branch: four columns, steps, and the coin of its money over the door.', draw: bank, low: bankLow, flat: bankFlat, move: { say: 'The coin drops into its place over the door.', at: function (t) { return { t: clamp(t) }; } } });

	/* ------------------------------------------------------------------ b: a money box. A china pig, side on, and the coin on its way in */
	function pig(p, C, o) {
		var T = o.S.T, det = o.det === undefined ? 2 : o.det, q = p.sub([0, 0, 0], 0.32), body = C.tone, pale = sunny(C), t = out(when(o));
		[[-0.5, 0.3], [-0.5, -0.3], [0.5, 0.3], [0.5, -0.3]].forEach(function (l) { q.drum(0.17, 0.2, 0.46, { at: [l[0], 0, l[1]], col: C.deep, top: body, sides: det > 1 ? 7 : 4 }); if (det > 1) q.drum(0.175, 0.17, 0.08, { at: [l[0], 0, l[1]], col: C.line, sides: 7 }); });
		q.ball(0.78, { at: [0.06, 0.92, 0], turn: [0, 0.2, 0], scale: [1.16, 0.9, 0.9], fine: det > 1 ? 2 : 1, col: C.deep, top: pale, rough: 0.025 });
		/* the head, its snout with two holes, two ears, one dark eye on each side */
		q.ball(0.47, { at: [-0.72, 1.0, 0], scale: [0.95, 0.95, 0.95], fine: 1, col: body, top: pale, rough: 0.02 }).add(new T.CylinderGeometry(0.2, 0.23, 0.26, det > 1 ? 9 : 6).rotateZ(PI / 2), { at: [-1.18, 0.92, 0], col: pale }); [-1, 1].forEach(function (s) { q.box(0.03, 0.1, 0.055, { at: [-1.305, 0.87, s * 0.075], col: C.line }).ball(0.05, { at: [-1.03, 1.14, s * 0.3], fine: 0, col: C.ink }); q.add(new T.ConeGeometry(0.2, 0.3, 4).scale(1, 1, 0.5), { at: [-0.7, 1.44, s * 0.27], turn: [s * 0.4, s * -0.4, 0.62], col: C.deep, top: body }); });
		/* the tail, one turn of it */
		[[0.93, 1.0], [1.04, 1.1], [1.13, 1.04], [1.1, 0.94], [1.02, 0.97], [1.07, 1.1], [1.2, 1.17]].forEach(function (v, i, l) { if (i && (det > 1 || i < 3)) q.bar([l[i - 1][0], l[i - 1][1], 0.02 * i], [v[0], v[1], 0.02 * i + 0.02], 0.07, { col: C.deep, sides: 4 }); });
		q.box(0.62, 0.05, 0.16, { at: [0.08, 1.585, 0], col: C.line }); coin(q, C, T, o, 0.33, [0.08, 1.78 + (1 - t) * 0.7, 0], det);
	}
	function pigLow(p, C, o) {
		var T = o.S.T, q = p.sub([0, 0, 0], 0.32); if (o.det === 0) { /* the smallest of two hundred: a body, a head, its legs, the coin */ q.add(new T.IcosahedronGeometry(0.84, 0), { at: [0.06, 0.94, 0], scale: [1.18, 0.92, 0.9], col: C.deep, top: sunny(C) }).add(new T.OctahedronGeometry(0.56, 0), { at: [-0.86, 1.02, 0], col: C.tone, top: sunny(C) }); [-0.5, 0.5].forEach(function (x) { q.box(0.3, 0.44, 0.9, { at: [x, 0, 0], col: C.deep }); }); q.add(new T.CircleGeometry(0.33, 5), { at: [0.08, 1.82, 0.02], col: C.gold, glow: true }); return; }
		q.add(new T.IcosahedronGeometry(0.8, 0), { at: [0.06, 0.92, 0], scale: [1.18, 0.92, 0.9], col: C.deep, top: sunny(C) }).add(new T.IcosahedronGeometry(0.48, 0), { at: [-0.74, 1.0, 0], col: C.tone, top: sunny(C) }); [[-0.5, 0.3], [0.5, 0.3], [-0.5, -0.3], [0.5, -0.3]].forEach(function (l) { q.box(0.3, 0.44, 0.28, { at: [l[0], 0, l[1]], col: C.deep }); });
		q.add(new T.CylinderGeometry(0.2, 0.23, 0.26, 5, 1, true).rotateZ(PI / 2), { at: [-1.18, 0.92, 0], col: C.lit }); q.add(new T.CircleGeometry(0.33, 8), { at: [0.08, 1.78, 0.02], col: C.gold, glow: true }); [-1, 1].forEach(function (s) { face(q, T, [[-0.84, 1.3], [-0.54, 1.3], [-0.78, 1.66]], { at: [0, 0, s * 0.24], col: C.deep }); });
	}
	function pigFlat(f, o) {
		var s = f.small, hi = f.mix('tone', 'tone-lit', 0.55); dot(f, o, 7, -83, s ? 16 : 15.5);
		f.line('tone-deep', s ? 'M43 -48Q50 -50 49 -58' : 'M42 -48C48 -46 51 -54 46.500 -55C42 -55.500 43 -47.500 48.500 -50C51 -52 50 -58 49 -61', s ? 5 : 3);
		[-15, 36].forEach(function (x) { f.path('tone-dark', 'M' + (x - 8) + ' -24H' + (x + 8) + 'L' + (x + 6.5) + ' -5Q' + x + ' -2.500 ' + (x - 6.5) + ' -5Z'); });
		[-26, 25].forEach(function (x) { f.path('tone-deep', 'M' + (x - 10) + ' -26H' + (x + 10) + 'L' + (x + 8) + ' -1.500Q' + x + ' 1 ' + (x - 8) + ' -1.500Z'); });
		f.oval('tone', 6, -43, 40, 30); f.path('tone-deep', 'M-27 -26A40 30 0 0 0 45 -36A50 30 0 0 1 -27 -26Z'); if (!s) f.path(hi, 'M-18 -67A40 30 0 0 1 34 -64A52 30 0 0 0 -18 -67Z');
		/* the far ear, the head, the near ear folded forward, the snout */
		f.path('tone-deep', 'M-40 -62Q-42 -74 -36 -79Q-29 -74 -25 -66Z'); f.oval('tone', -27, -48, 19, 18); if (!s) f.path(hi, 'M-44 -56A19 18 0 0 1 -17 -63.500A26 20 0 0 0 -44 -56Z'); f.path('tone-deep', 'M-29 -65Q-30 -77 -24 -82Q-13 -76 -11 -60Q-20 -58 -29 -65Z');
		f.rect(hi, -51, -52, 12, 17, 5); if (!s) f.line('tone-dark', 'M-47.500 -46V-42M-43.500 -46V-42', 2.2); f.oval('ink', -34, -53, s ? 3.6 : 2.5); f.rect('tone-dark', -11, -74, 36, s ? 5 : 4, 2);
	}
	Things.add('savings_account', 'b', { say: 'A china pig of a money box, with a coin going in.', draw: pig, low: pigLow, flat: pigFlat, move: { say: 'The coin drops into the slot.', at: function (t) { return { t: clamp(t) }; } } });

	/* ------------------------------------------------------------------ cash: a wallet standing open, its notes showing, a few coins by it */
	function wallet(p, C, o) {
		var T = o.S.T, det = o.det === undefined ? 2 : o.det, w = 1.9, h = 1.16, t = out(when(o)), q = p.sub([0, 0, 0], 0), W = w / 2;
		q.cut(Pic.round(w, h + 0.16, 0.15, 2), 0.12, { at: [0, 0, -0.26], bevel: det > 1 ? 0.03 : 0, col: C.deep, top: C.tone });
		[[-0.05, 1.5, -0.14, 0.075, paper(C, 0.42)], [0.07, 1.62, -0.07, -0.05, paper(C, 0.24)], [-0.06, 1.42, 0.0, 0.02, paper(C, 0.07)]].forEach(function (k, i) { var n = note(q, C, T, o, 1.6, k[1], k[4], [k[0], 0.06 - (1 - t) * (0.5 + i * 0.1), k[2]], k[3]), y = k[1] - 0.3; if (i === 2 || det > 1) { n.disc(0.17, 0.02, { at: [0, y, 0.02], col: C.tone, sides: 12 }); mark(n, T, o, 0.25, 0.15, [0, y, 0.034], C.white); [-0.56, 0.56].forEach(function (x) { n.box(0.16, 0.07, 0.01, { at: [x, y - 0.03, 0.02], col: C.tone.clone().lerp(C.lit, 0.3) }); }); } });
		/* the fold on the left, the front leaf swung open from it, a lip, a line of stitches, the strap and its stud */
		q.drum(0.21, 0.21, h, { at: [-W + 0.02, 0, -0.07], col: C.deep, sides: 8 }); var e = q.sub([-W, 0, 0.1], -0.1).sub([W, 0, 0], 0); e.cut(Pic.round(w, h, 0.15, 3), 0.14, { bevel: 0.03, col: C.tone, top: C.tone.clone().lerp(C.lit, 0.35) });
		if (det > 1) { var a = W - 0.1, y0 = 0.1, y1 = h - 0.1, l = 0.11, n, i; for (n = 9, i = 0; i < n; i++) { var x = -a + 0.08 + (i + 0.5) * (2 * a - 0.16) / n; e.box(l, 0.022, 0.012, { at: [x, y0, 0.07], col: C.pale }).box(l, 0.022, 0.012, { at: [x, y1, 0.07], col: C.pale }); } for (n = 5, i = 0; i < n; i++) e.box(0.022, l, 0.012, { at: [-a, y0 + 0.12 + i * (y1 - y0 - 0.24 - l) / (n - 1), 0.07], col: C.pale }); }
		e.cut([[W + 0.06, 0.42], [W + 0.06, 0.82], [W - 0.44, 0.82], [W - 0.58, 0.72], [W - 0.58, 0.52], [W - 0.44, 0.42]], 0.07, { at: [0, 0, 0.1], col: C.line }).box(0.06, 0.4, 0.4, { at: [W + 0.03, 0.42, -0.08], col: C.line }).disc(0.085, 0.06, { at: [W - 0.4, 0.62, 0.15], col: C.gold, sides: 10, glow: true });
		/* three coins: two lying, one leaning on the wallet */
		[[-0.62, 0, 0.44], [-0.57, 0.075, 0.46]].forEach(function (k) { q.drum(0.2, 0.2, 0.07, { at: [k[0], k[1], k[2]], col: C.gold.clone().lerp(C.line, 0.22), top: C.gold, sides: 12 }); }); coin(q.sub([-0.22, 0, 0.42], [-0.3, 0.1, 0]), C, T, o, 0.2, [0, 0.2, 0], det);
	}
	function walletLow(p, C, o) {
		var T = o.S.T; p.box(1.9, 1.3, 0.1, { at: [0, 0, -0.22], col: C.deep }).box(1.56, 1.66, 0.04, { at: [0.05, 0, -0.1], turn: [0, 0, -0.05], col: paper(C, 0.24) }).box(1.56, 1.46, 0.04, { at: [-0.06, 0, 0], turn: [0, 0, 0.03], col: paper(C, 0.07) }).box(1.9, 1.14, 0.2, { at: [0, 0, 0.14], col: C.tone }).box(0.56, 0.38, 0.06, { at: [0.72, 0.42, 0.27], col: C.line }); p.add(new T.CircleGeometry(0.16, 8), { at: [-0.06, 1.28, 0.04], col: C.tone }).add(new T.CircleGeometry(0.09, 6), { at: [0.56, 0.6, 0.31], col: C.gold }).add(new T.CylinderGeometry(0.2, 0.2, 0.14, 7).translate(0, 0.07, 0), { at: [-0.5, 0, 0.44], col: C.gold });
	}
	function walletFlat(f, o) {
		var s = f.small; f.rect('tone-deep', -47, -70, 94, 66, 8);
		function bill(turn, y, sheet, full) { f.group('rotate(' + turn + ')', function () { f.rect(sheet, -41, y, 82, 50, 2.5); if (!s) f.rect(null, -37, y + 4, 74, 50, 1.5, f.mix('tone', 'tone-lit', 0.3), 1.8); if (full) { f.oval('tone', 0, y + (s ? 17 : 18), s ? 11 : 10); f.line('white', signPath(o, s ? 15 : 13, 0, y + (s ? 17 : 18)), s ? 3.4 : 2.2); if (!s) [-27, 27].forEach(function (x) { f.rect(f.mix('tone', 'tone-lit', 0.3), x - 5, y + 16, 10, 4, 1); }); } }); }
		if (!s) bill(-5, -94, f.mix('white', 'tone', 0.42)); bill(4, -97, f.mix('white', 'tone', 0.24)); bill(-1.5, -89, f.mix('white', 'tone', 0.07), true);
		f.rect('tone', -48, -59, 96, 57, 8); f.path(f.mix('tone', 'tone-lit', 0.45), 'M-48 -51A8 8 0 0 1 -40 -59H40A8 8 0 0 1 48 -51V-49A8 8 0 0 0 40 -54H-40A8 8 0 0 0 -48 -49Z'); f.path('tone-deep', 'M-48 -12V-10A8 8 0 0 0 -40 -2H40A8 8 0 0 0 48 -10V-12A8 8 0 0 1 40 -7H-40A8 8 0 0 1 -48 -12Z');
		if (!s) { var l = f.line('tone-pale', 'M-42 -46V-14M-37 -49.500H44M-37 -11.500H44', 1.5); l.setAttribute('stroke-dasharray', '5 4'); }
		f.path('tone-dark', 'M46 -42Q50 -42 50 -38V-24Q50 -20 46 -20H26Q18 -20 18 -28V-34Q18 -42 26 -42Z'); f.oval('gold', 28, -31, s ? 5 : 4.2);
		if (!s) { f.oval(f.mix('gold', 'tone-dark', 0.3), -33, -4, 10, 4); f.oval('gold', -33, -6, 10, 3.6); dot(f, o, -15, -9.5, 9.5); }
	}
	Things.add('cash', 'a', { say: 'An open wallet with its notes showing and a few coins beside it.', draw: wallet, low: walletLow, flat: walletFlat, move: { say: 'The notes slide up out of the wallet.', at: function (t) { return { t: clamp(t) }; } } });

	/* ------------------------------------------------------------------ rent_deposit: a door key and its tag on one ring, standing as an A, and the coin that is held between them. The tag has a home on it */
	var LEAN = 0.4, TOP = 1.84;
	function ring(T, r, t, n) { return new T.TorusGeometry(r, t, 5, n); }
	function key(p, C, o) {
		var T = o.S.T, det = o.det === undefined ? 2 : o.det, gold = brass(C, o), dark = gold.clone().lerp(C.line, 0.34), t = when(o), swing = (1 - t) * Math.sin(t * 9) * 0.5, k = p.sub([0, TOP, 0.07], [0, 0, -LEAN]), g;
		/* the key: a round bow, a collar, a shaft, a bit with two teeth */
		k.add(ring(T, 0.3, 0.095, det > 1 ? 16 : 10), { at: [0, -0.24, 0], col: gold }).drum(0.14, 0.14, 0.09, { at: [0, -0.69, 0], col: dark, sides: 10 }).drum(0.082, 0.082, 1.24, { at: [0, -1.9, 0], col: gold, sides: 9 }).drum(0.115, 0.115, 0.06, { at: [0, -1.28, 0], col: dark, sides: 9 });
		k.cut([[0, -1.84], [-0.44, -1.84], [-0.44, -1.7], [-0.27, -1.7], [-0.27, -1.62], [-0.44, -1.62], [-0.44, -1.4], [0, -1.4]], 0.11, { bevel: 0.02, col: gold });
		/* the tag: a wooden fob with the home it is for */
		g = p.sub([0, TOP, -0.1], [0, 0, LEAN + 0.02 + swing]); var w = 0.43, s = new T.Shape([[-w, -1.94], [w, -1.94], [w, -0.62], [0.22, -0.16], [-0.22, -0.16], [-w, -0.62]].map(function (q) { return new T.Vector2(q[0], q[1]); })), hole = new T.Path(); hole.absarc(0, -0.38, 0.1, 0, PI * 2, true); s.holes.push(hole); s.isShape = true;
		g.cut(s, 0.14, { bevel: 0.03, col: C.deep, top: C.tone }); g.add(ring(T, 0.12, 0.03, 12), { at: [0, -0.38, 0.07], col: C.white });
		face(g, T, [[-0.25, -1.66], [0.25, -1.66], [0.25, -1.22], [0.33, -1.22], [0, -0.88], [-0.33, -1.22], [-0.25, -1.22]], { at: [0, 0, 0.075], col: C.white, glow: false }); face(g, T, [[-0.075, -1.66], [0.075, -1.66], [0.075, -1.36], [-0.075, -1.36]], { at: [0, 0, 0.08], col: o.S.night ? C.glass : C.tone, glow: true }); if (det > 1) g.box(0.5, 0.03, 0.01, { at: [0, -1.79, 0.072], col: C.lit });
		/* the ring that holds them, and the padlock while it cannot be had back */
		p.add(ring(T, 0.24, 0.036, 16), { at: [0.03, TOP - 0.13, 0], turn: [0.15, 0.62, 0], col: C.wash });
		/* the money that is held until the key goes back */
		coin(p, C, T, o, 0.39, [-0.12, 0.39, 0.22], det);
		if (o.lock) { var L = p.sub([-0.5, 0, 0.5], 0, 1.1); L.add(new T.TorusGeometry(0.1, 0.03, 5, 8, PI), { at: [-0.02, 0.28, 0], turn: [0, 0.5, 0], scale: [1, 1.35, 1], col: C.wash }).cut(Pic.round(0.34, 0.3, 0.06, 1), 0.16, { at: [0, 0, 0], bevel: 0.02, col: C.line }).disc(0.045, 0.02, { at: [0, 0.16, 0.085], col: C.gold, sides: 8 }); }
	}
	function keyLow(p, C, o) {
		var T = o.S.T, k = p.sub([0, TOP, 0.07], [0, 0, -LEAN]), g = p.sub([0, TOP, -0.1], [0, 0, LEAN + 0.02]), i, s = new T.Shape(), hole = new T.Path(), a; for (i = 0; i < 7; i++) { a = i / 7 * PI * 2; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * 0.4, Math.sin(a) * 0.4); } for (i = 7; i > 0; i--) { a = i / 7 * PI * 2; hole[i < 7 ? 'lineTo' : 'moveTo'](Math.cos(a) * 0.2, Math.sin(a) * 0.2); } s.holes.push(hole);
		k.add(new T.ShapeGeometry(s), { at: [0, -0.24, 0.05], col: C.gold }).add(new T.ShapeGeometry(s).rotateY(PI), { at: [0, -0.24, -0.05], col: C.gold }).box(0.17, 1.3, 0.12, { at: [0, -1.9, 0], col: C.gold }).box(0.4, 0.16, 0.1, { at: [-0.2, -1.84, 0], col: C.gold }).box(0.4, 0.16, 0.1, { at: [-0.2, -1.56, 0], col: C.gold });
		g.cut([[-0.43, -1.94], [0.43, -1.94], [0.43, -0.62], [0, -0.16], [-0.43, -0.62]], 0.14, { col: C.tone }); face(g, T, [[-0.25, -1.66], [0.25, -1.66], [0.25, -1.22], [0, -0.88], [-0.25, -1.22]], { at: [0, 0, 0.08], col: C.white }); p.add(new T.CircleGeometry(0.39, 8), { at: [-0.12, 0.39, 0.22], col: C.gold }).add(new T.CircleGeometry(0.18, 6), { at: [-0.12, 0.39, 0.23], col: C.line });
	}
	function keyFlat(f, o) {
		var s = f.small, r = LEAN * 180 / PI;
		f.group('translate(-1 -91.500) scale(0.930) rotate(' + -r + ')', function () { f.path('tone', 'M-21 100V34L-10 11H10L21 34V100Z'); f.path('tone-deep', 'M0 11H10L21 34V100H7Z'); f.oval('tone-wash', 0, 21, s ? 5 : 4.6); f.path('white', 'M-12.500 86V64H-17L0 46L17 64H12.500V86Z'); f.rect(f.night ? 'glass' : 'tone', -4.5, 71, 9, 15); if (!s) f.line('tone-lit', 'M-12 93H12', 2); });
		f.group('translate(-1 -91.500) scale(0.930) rotate(' + r + ')', function () { var k = s ? 1.25 : 1; f.oval(null, 0, 13, 15 , 15, 'gold', 9.5 * k); if (!s) f.line(f.mix('gold', 'white', 0.4), 'M-13.500 6A15 15 0 0 1 4 -2', 2.6); f.rect('gold', -4.2 * k, 30, 8.4 * k, 68, 2); f.path('gold', 'M0 94H-22V87H-14V83H-22V71H0Z'); if (!s) { f.rect(f.mix('gold', 'tone-dark', 0.34), 0.6, 38, 3.6, 58, 1); f.rect(f.mix('gold', 'tone-dark', 0.34), -7.5, 31, 15, 4.5, 1); f.rect(f.mix('gold', 'tone-dark', 0.34), -6, 62, 12, 3.4, 1); } });
		dot(f, o, s ? -4 : -7, s ? -22 : -20, s ? 21 : 18.5); if (!s) f.oval(null, 0, -84, 5.5, 10, 'tone-wash', 2.6); if (o.lock) { f.line(s ? 'tone-dark' : 'tone-wash', 'M-27 -14V-20A5 5.500 0 0 1 -17 -20V-14', s ? 4 : 3); f.rect('tone-dark', -32, -15, 20, 16, 3); f.oval('gold', -22, -7, 2.8); }
	}
	Things.add('rent_deposit', 'a', { say: 'A door key and its tag, the home on it, with a coin held between them.', draw: key, low: keyLow, flat: keyFlat, move: { say: 'The tag swings on its ring and comes to rest.', at: function (t) { return { t: clamp(t) }; } } });
})();
