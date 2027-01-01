/* MA-505, option d3, Cut open: the things that stand on the land, made of the same cut paper as the slices, so both ways of drawing show the same thing.
   Cuts.land(p, S, o)   the piece of land under everything      Cuts.house / car / loan / bank (p, S, o)   what the money was for
   All are built where o.at says, o.k times as big, and turned o.turn. */
(function () {
	'use strict';
	var Cuts = (window.Cuts = {}), mix = Paper.mix, PI = Math.PI;

	/* the land: a long tray of ground with a clean rim, and the rock it was lifted out with, hanging under it */
	Cuts.land = function (p, S, o) {
		var die = S.dice('land ' + (o.word || o.tone)), x0 = o.x0, x1 = o.x1, z0 = o.z0, z1 = o.z1, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, t = o.tone, ring = [], n, i, w = x1 - x0, step = o.step || 1.15, count = Math.max(3, Math.round(w / step)), deep = o.deep || 1.5;
		var turf = S.night ? S.c(t, 'pale') : Paper.tint(S, t, 0.6), rim = S.night ? S.c(t, 'wash') : Paper.tint(S, t, 0.8), rock = [S.c(t, 'base'), S.c(t, 'deep'), S.c(t, 'base').to(S.c(t, 'deep'), 0.5), S.c(t, 'lit').to(S.c(t), 0.6)], dark = [S.c(t, 'dark'), S.c(t, 'deep'), S.c(t, 'dark').to(S.c(t), 0.3)];
		function at(x, z, j) { ring.push([x + (die() - 0.5) * j, z + (die() - 0.5) * j]); }
		/* round the way a clock does not, seen from above: the front edge from left to right, and back behind */
		for (i = 0; i <= count; i++) at(mix(x0 + 0.5, x1 - 0.5, i / count), z1, i && i < count ? 0.12 : 0); at(x1 - 0.12, z1 - 0.5, 0); at(x1, cz, 0.1); at(x1 - 0.14, z0 + 0.45, 0); for (i = count; i >= 0; i--) at(mix(x0 + 0.5, x1 - 0.5, i / count), z0, 0.1); at(x0 + 0.1, z0 + 0.5, 0); at(x0, cz, 0.1); at(x0 + 0.12, z1 - 0.5, 0); n = ring.length;
		p.face(ring.map(function (q) { return [q[0], 0, q[1]]; }), turf);
		function level(y, kx, kz, j, sink) { return ring.map(function (q) { var far = Math.abs(q[0] - cx) / (w / 2); return [cx + (q[0] - cx) * kx + (die() - 0.5) * j, y - (1 - far * far) * sink + (die() - 0.5) * j, cz + (q[1] - cz) * kz + (die() - 0.5) * j]; }); }
		var a = ring.map(function (q) { return [q[0], 0, q[1]]; }), b = ring.map(function (q) { return [q[0], -0.2, q[1]]; }), c = level(-0.46, 0.985, 0.9, 0.16, 0.16), d = level(-deep * 0.56, 0.9, 0.62, 0.3, deep * 0.16), e = level(-deep * 0.84, 0.72, 0.2, 0.34, deep * 0.3);
		for (i = 0; i < n; i++) { var k = (i + 1) % n; p.face([b[i], b[k], a[k], a[i]], rim); }
		[[b, c, rock], [c, d, rock], [d, e, dark]].forEach(function (q) { for (i = 0; i < n; i++) { var k = (i + 1) % n, up = q[0], lo = q[1], h = q[2], u = h[Math.floor(die() * h.length)], v = h[Math.floor(die() * h.length)]; if (i % 2) { p.face([lo[i], lo[k], up[k]], u); p.face([lo[i], up[k], up[i]], v); } else { p.face([lo[i], lo[k], up[i]], u); p.face([lo[k], up[k], up[i]], v); } } });
		p.sort = true; return p;
	};
	Cuts.stone = function (p, S, x, z, r, t) { var c = S.c('stone', 'pale').to(S.c(t, 'pale'), 0.5); p.cone(x, 0, z, r, r * 0.7, 5, c, c.to(S.c('cream'), 0.4), r * 0.45, x); p.face([0, 1, 2, 3, 4].map(function (i) { var a = x + i / 5 * PI * 2; return [x + Math.sin(a) * r * 0.45, r * 0.7, z + Math.cos(a) * r * 0.45]; }), c.to(S.c('cream'), 0.5)); return p; };

	/* a home: two floors under a steep roof, its door to the front, a bay, a chimney, a path and a hedge */
	Cuts.house = function (p, S, o) {
		p.in_(o); var t = o.tone, wall = S.c('cream'), side = S.c('cream').to(S.c('sand'), 0.42), roof = S.c(t), roof2 = S.c(t, 'deep'), trim = S.c('cream', 'wash'), glass = S.c('glass'), door = S.c(o.door || 'c1'), wood = S.c('c4', 'deep'), leaf = S.c('leaf'), leaf2 = S.c('leaf', 'lit'), w = 2.3, d = 1.7, h = 1.5, f = d / 2, night = S.night;
		function win(x, y, ww, hh, z) { p.face([[x - ww / 2 - 0.05, y - 0.05, z + 0.012], [x + ww / 2 + 0.05, y - 0.05, z + 0.012], [x + ww / 2 + 0.05, y + hh + 0.05, z + 0.012], [x - ww / 2 - 0.05, y + hh + 0.05, z + 0.012]], trim); [[-1, 0], [0, 1]].forEach(function (q) { var a = x + q[0] * ww / 2 + 0.015, b = x + q[1] * ww / 2 - 0.015; p.face([[a, y, z + 0.026], [b, y, z + 0.026], [b, y + hh, z + 0.026], [a, y + hh, z + 0.026]], glass, night); }); }
		function sidewin(y, z, ww, hh) { var x = w / 2; p.face([[x + 0.012, y - 0.05, z + ww / 2 + 0.05], [x + 0.012, y - 0.05, z - ww / 2 - 0.05], [x + 0.012, y + hh + 0.05, z - ww / 2 - 0.05], [x + 0.012, y + hh + 0.05, z + ww / 2 + 0.05]], trim); p.face([[x + 0.026, y, z + ww / 2], [x + 0.026, y, z - ww / 2], [x + 0.026, y + hh, z - ww / 2], [x + 0.026, y + hh, z + ww / 2]], glass, night); }
		p.box(0, 0, 0, w + 0.1, 0.12, d + 0.1, S.c('stone', 'pale')); p.face([[-w / 2, 0.12, f], [w / 2, 0.12, f], [w / 2, h, f], [-w / 2, h, f]], wall); p.face([[w / 2, 0.12, f], [w / 2, 0.12, -f], [w / 2, h, -f], [w / 2, h + 1.02, 0], [w / 2, h, f]], side); p.face([[w / 2, 0.12, -f], [-w / 2, 0.12, -f], [-w / 2, h, -f], [w / 2, h, -f]], side); p.face([[-w / 2, 0.12, -f], [-w / 2, 0.12, f], [-w / 2, h, f], [-w / 2, h + 1.02, 0], [-w / 2, h, -f]], side);
		/* the roof: two sheets of card a little wider than the walls, with a bright edge */
		var e = 0.2, ry = h + 1.08, oy = h - 0.2, oz = f + 0.18, x0 = -w / 2 - e, x1 = w / 2 + e, q = 0.085; p.face([[x0, oy, oz], [x1, oy, oz], [x1, ry, 0], [x0, ry, 0]], roof); p.face([[x1, h, -f], [x0, h, -f], [x0, ry, 0], [x1, ry, 0]], roof2); p.face([[x0, oy - q, oz], [x1, oy - q, oz], [x1, oy, oz], [x0, oy, oz]], trim); p.face([[x1, oy - q, oz], [x1, ry - q, 0], [x1, ry, 0], [x1, oy, oz]], trim); p.face([[x1, ry - q, 0], [x1, h - q, -f], [x1, h, -f], [x1, ry, 0]], trim); [0.27, 0.54, 0.79].forEach(function (v) { var y = mix(oy, ry, v), z = mix(oz, 0, v); p.face([[x0, y, z + 0.012], [x1, y, z + 0.012], [x1, y + 0.035, z + 0.004], [x0, y + 0.035, z + 0.004]], roof2); });
		p.box(-0.62, h + 0.5, -0.1, 0.34, 0.92, 0.34, S.c('c1', 'deep'), S.c('c1'), S.c('c1', 'dark')); p.box(-0.62, h + 1.42, -0.1, 0.42, 0.09, 0.42, trim);
		/* a dormer */
		p.box(0.52, h + 0.2, 0.55, 0.62, 0.5, 0.5, wall, wall, side); win(0.52, h + 0.28, 0.36, 0.32, 0.8); p.face([[0.13, h + 0.68, 0.88], [0.91, h + 0.68, 0.88], [0.52, h + 0.98, 0.88]], trim); p.face([[0.91, h + 0.68, 0.88], [0.91, h + 0.68, 0.16], [0.52, h + 0.98, 0.1], [0.52, h + 0.98, 0.88]], roof2); p.face([[0.13, h + 0.68, 0.16], [0.13, h + 0.68, 0.88], [0.52, h + 0.98, 0.88], [0.52, h + 0.98, 0.1]], roof);
		win(-0.68, 0.42, 0.56, 0.52, f); win(0.72, 0.42, 0.56, 0.52, f); sidewin(0.44, 0.1, 0.5, 0.52); sidewin(1.42, 0, 0.36, 0.42);
		p.face([[-0.16, 0.12, f + 0.015], [0.3, 0.12, f + 0.015], [0.3, 0.98, f + 0.015], [-0.16, 0.98, f + 0.015]], trim); p.face([[-0.11, 0.12, f + 0.03], [0.25, 0.12, f + 0.03], [0.25, 0.92, f + 0.03], [-0.11, 0.92, f + 0.03]], door); p.box(0.07, 1.02, f + 0.14, 0.72, 0.07, 0.34, roof, roof, roof2); p.box(0.07, 0, f + 0.16, 0.56, 0.1, 0.3, S.c('stone', 'pale'));
		if (o.plain) return p.in_();
		p.face([[-0.14, 0.012, f + 0.3], [0.28, 0.012, f + 0.3], [0.44, 0.012, f + (o.path || 1.05)], [-0.22, 0.012, f + (o.path || 1.05)]], S.c('sand').to(S.c('cream'), 0.35)); p.box(-0.82, 0, f + 0.34, 0.98, 0.2, 0.2, leaf, leaf2); p.box(0.92, 0, f + 0.34, 0.86, 0.2, 0.2, leaf, leaf2); return p.in_();
	};

	/* a family hatchback, seen from its side: its sides are one piece of card each, the glass and the wheels are laid on */
	Cuts.car = function (p, S, o) {
		p.in_(o); var t = o.tone, body = S.c(t, 'lit'), low = S.c(t), dark = S.c(t, 'deep'), glass = S.c('glass').to(S.c('water'), S.night ? 0 : 0.25), trim = S.c('cream', 'wash'), black = S.c('ink'), w = 0.78;
		var sill = [[-1.72, 0.34], [1.74, 0.34], [1.82, 0.52], [1.8, 0.8], [1.5, 0.98], [0.84, 1.06], [-1.44, 1.08], [-1.78, 0.98], [-1.82, 0.56]], cab = [[-1.4, 1.07], [0.86, 1.06], [0.28, 1.6], [-0.06, 1.68], [-0.86, 1.68], [-1.2, 1.6]];
		function lid(i) { return i === 3 || i === 4 || i === 5 ? body : i < 1 ? black : low; } p.cut(sill, -w, w, body, lid, low); p.cut(cab, -w + 0.1, w - 0.1, body, function (i) { return i === 1 || i === 5 ? glass : body; }, low);
		[[[-1.22, 1.13], [-0.5, 1.13], [-0.5, 1.58], [-0.86, 1.58], [-1.08, 1.52]], [[-0.42, 1.13], [0.66, 1.13], [0.24, 1.5], [-0.04, 1.58], [-0.42, 1.58]]].forEach(function (q) { p.face(q.map(function (c) { return [c[0], c[1], w - 0.088]; }), glass, false); });
		p.face([[-1.8, 0.62, w + 0.01], [1.81, 0.62, w + 0.01], [1.81, 0.68, w + 0.01], [-1.8, 0.68, w + 0.01]], dark); p.face([[-0.46, 0.4, w + 0.014], [-0.44, 0.4, w + 0.014], [-0.44, 1.06, w + 0.014], [-0.46, 1.06, w + 0.014]], dark); [-0.72, 0.3].forEach(function (x) { p.face([[x, 0.86, w + 0.014], [x + 0.2, 0.86, w + 0.014], [x + 0.2, 0.91, w + 0.014], [x, 0.91, w + 0.014]], trim); });
		/* its nose: two lamps, a grille and a number plate */
		[[0.3, 0.68], [-0.68, -0.3]].forEach(function (q) { p.face([[1.815, 0.62, q[1]], [1.815, 0.62, q[0]], [1.808, 0.8, q[0]], [1.808, 0.8, q[1]]], S.c('gold', 'pale'), true); }); p.face([[1.83, 0.46, 0.34], [1.83, 0.46, -0.34], [1.826, 0.58, -0.34], [1.826, 0.58, 0.34]], trim);
		[-1.08, 1.12].forEach(function (x) { p.disc(x, 0.33, w - 0.22, w + 0.035, 0.345, 14, black, S.c('ink').to(S.c('stone'), 0.2)); p.disc(x, 0.33, w + 0.03, w + 0.05, 0.19, 8, S.c('stone', 'pale')); p.disc(x, 0.33, -w - 0.02, -w + 0.2, 0.345, 10, black); }); return p.in_();
	};

	/* a loan to a person: one sheet with its lines, signed, held by a pen */
	Cuts.loan = function (p, S, o) {
		p.in_(o); var t = o.tone, page = S.c('cream', 'wash'), edge = S.c(t, 'pale'), line = S.c('stone', 'pale'), i, lean = 0.2; function on(x, y, z) { return [x, 0.14 + y * Math.cos(lean) + z * Math.sin(lean), -y * Math.sin(lean) + z * Math.cos(lean)]; }
		function slip(x0, y0, x1, y1, z, c) { p.face([on(x0, y0, z), on(x1, y0, z), on(x1, y1, z), on(x0, y1, z)], c); } p.face([on(-0.92, 0, 0.06), on(0.92, 0, 0.06), on(0.92, 2.5, 0.06), on(-0.92, 2.5, 0.06)], page); p.face([on(0.92, 0, 0.06), on(0.92, 0, -0.03), on(0.92, 2.5, -0.03), on(0.92, 2.5, 0.06)], edge); p.face([on(0.92, 0, -0.03), on(-0.92, 0, -0.03), on(-0.92, 2.5, -0.03), on(0.92, 2.5, -0.03)], edge); p.face([on(-0.92, 2.5, 0.06), on(0.92, 2.5, 0.06), on(0.92, 2.5, -0.03), on(-0.92, 2.5, -0.03)], page);
		slip(-0.92, 2.14, 0.92, 2.5, 0.066, S.c(t)); for (i = 0; i < 4; i++) slip(-0.68, 1.78 - i * 0.26, i === 3 ? 0.1 : 0.68, 1.87 - i * 0.26, 0.07, line); slip(-0.68, 0.34, 0.5, 0.37, 0.07, S.c('stone'));
		/* the name, in ink */
		var w = [[-0.6, 0.42], [-0.5, 0.72], [-0.4, 0.44], [-0.28, 0.64], [-0.2, 0.44], [-0.06, 0.6], [0.04, 0.45], [0.36, 0.55]]; w.slice(1).forEach(function (b, k) { var a = w[k], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy), nx = -dy / l * 0.032, ny = dx / l * 0.032; p.face([on(a[0] - nx, a[1] - ny, 0.075), on(b[0] - nx, b[1] - ny, 0.075), on(b[0] + nx, b[1] + ny, 0.075), on(a[0] + nx, a[1] + ny, 0.075)], S.c('c2', S.night ? 'lit' : 'deep')); });
		p.box(0, 0, 0.02, 2.1, 0.14, 0.62, S.c(t), S.c(t, 'pale'), S.c(t, 'deep'));
		/* the pen, standing in the foot beside it */
		var px = 0.72, pz = 0.34; p.cone(px, 0.14, pz, 0.075, 1.1, 6, S.c('c1'), S.c('c1', 'lit'), 0.075); p.cone(px, 1.24, pz, 0.075, 0.2, 6, S.c('gold'), null, 0.03); return p.in_();
	};
})();
