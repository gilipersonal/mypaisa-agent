/* MA-505, option d3, Cut open: the land, and what stands on it.
   Cuts.land(p, S, o)   the piece of land under everything      Cuts.guest(p, S, o)   what the money was for: MA-503's own picture of it */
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

	/* what the money was for: one of MA-503's own pictures, standing on this land. In 3D its real solids are poured here, under the same sun; on the plain canvas it is its flat twin.
	   o.type, o.facts, o.at, o.k times as big; o.face: how it is turned to whoever looks, whatever the angle of the land; o.box: what a finger can hit; o.wide: how wide its twin's sheet is, for k 1; o.more(S, b): what stands round it */
	Cuts.guest = function (p, S, o) {
		var k = o.k || 1, at = o.at, b = o.box || [2, 2, 1.2], turn = o.turn || 0, air = S.c('cream'); p.in_({ at: at, turn: turn }).box(0, 0, 0, b[0] * k, b[1] * k, b[2] * k, air).in_();
		p.guest = {
			foot: [at[0] + (o.nudge || 0), at[1], at[2]], wide: (o.wide || 2.35) * k, skew: o.skew, thin: o.thin,
			flat: function (night) { return window.Flat.draw(o.type, Object.assign({ tone: o.tone, night: night, size: 900, small: false }, o.facts)); },
			solid: function (T, night) {
				var X = window.Stuff(T, night), heap = X.build(), node; window.Things.pour(X, heap, o.type, Object.assign({}, o.facts, { tone: o.tone }), { at: at, turn: turn, k: k }); if (o.more) o.more(X, heap); node = window.Things.done(X, heap, o.type);
				return { node: node, dim: function (f) { X.skins.forEach(function (m) { m.color.setScalar(Math.min(1.06, f)); }); }, free: function () { node.traverse(function (m) { if (m.isMesh) m.geometry.dispose(); }); X.free(); } };
			}
		}; return p;
	};
})();
