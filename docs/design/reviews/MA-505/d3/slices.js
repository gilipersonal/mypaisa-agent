/* MA-505, option d3, Cut open: the mountain, cut like a cake. One way of drawing for every loan: slices side by side along the years, each as tall as what was owed in it.
   Slices({ host, tone, night, calm, flat, rows, high, unit, each, deep, panels, land, thing, extra })
     rows   [{ id, x0, x1, top: [left, right], off: [left, right], cost: [left, right], done, sure }]   x in slices, amounts as they are. top is what was owed; off, under it, is what was paid off the
            loan in the row; cost, on it, is the interest. done: paid, so it is a pale sheet folded flat on the ground. sure false: its interest is counted at a rate that is not known yet
     c.pose = { at, on, wide }   where the cut stands along the slices, how far out the slice under it is (0 to 1), and how many of its neighbours lean with it. Everything that moves follows these
   c.go(i, ms)  c.hold(at)  c.at(i) -> places on the screen  c.fold(f)  c.part(f)  c.rows(list)  c.night(x)  c.fit(pad) */
(function () {
	'use strict';
	var clamp = Paper.clamp, mix = Paper.mix, OUT = 1.75, ZF = 1.1, ZB = -1.1;
	function wave(x, seed) { /* a ridge line: steep up, slow down, never the same twice */ var i = Math.floor(x), f = x - i; function h(n) { var q = Math.sin(n * 127.1 + seed * 311.7) * 43758.5453; return q - Math.floor(q); } var k = 0.28 + 0.5 * h(i + 0.5), a = h(i) * 0.42, b = h(i + 1) * 0.42, top = 0.62 + 0.38 * h(i + 7.3); return f < k ? mix(a, top, f / k) : mix(top, b, (f - k) / (1 - k)); }

	window.Slices = function (o) {
		var s = Paper.Stage({ host: o.host, night: o.night, calm: o.calm, flat: o.flat, yaw: o.yaw, pitch: o.pitch }), c = { stage: s, rows: [], pose: { at: 0, on: 0, wide: 0 }, lift: 1, ready: s.ready }, S = Paper.inks(o.night), tone = o.tone, EACH = o.each || 0.52, GAP = o.gap === undefined ? 0.05 : o.gap, unit = 1, parts = [], gone = null, base = null, on = {}, st = { fold: 1, part: 1, fall: 1, crack: 0 }, N = o.panels || 4, pad = null, hidden = false;
		c.on = s.on; c.project = s.project; c.each = EACH; c.out = OUT; c.front = ZF;
		function X(u) { return u * EACH; } function H(v) { return v * unit; }

		/* ---------- colours: the loan is the kind's own colour, the lender's interest is coral, what was paid off this year is the pale of the kind, and all of it lies under snow ---------- */
		var P = {}; function dye() {
			S = Paper.inks(s.dark = !!o.night); var b = S.c(tone), cream = S.c('cream', 'wash'), d = S.night; P.off = Paper.tint(S, tone, d ? 0.3 : 0.34); P.beds = [S.c(tone, 'deep').to(S.c(tone, 'dark'), 0.3), S.c(tone, 'deep').to(b, 0.45), b, b.to(P.off, 0.1)]; P.base = b; P.pale = S.c(tone, 'lit'); P.deep = S.c(tone, 'deep').to(S.c(tone, 'dark'), d ? 0.1 : 0.45); P.dark = S.c(tone, 'dark'); P.cost = tone === 'c1' ? S.c('gold') : S.c('c1', d ? 'lit' : 'base'); P.cost2 = P.cost.to(cream, 0.5); P.line = cream; P.snow = d ? S.c('cream').to(S.c(tone, 'pale'), 0.25) : S.c('cream', 'wash').to(S.c(tone, 'wash'), 0.35); P.crag = S.c(tone, 'pale').to(cream, 0.2); P.pine = S.c(tone === 'c3' ? 'c3' : 'leaf', 'deep'); P.pine2 = S.c(tone === 'c3' ? 'c3' : 'leaf'); P.wood = S.c('c4', 'deep'); P.cream = cream;
		}
		function across(r, f) { return { top: H(mix(r.top[0], r.top[1], f)), off: H(mix(r.off[0], r.off[1], f)), cost: H(mix(r.cost[0], r.cost[1], f)) }; }

		/* ---------- a slice that stands: its cut face with every layer as thick as it is, snow on top with the mountain's own ridge behind, and its sides ---------- */
		function rough(u, row) { var q = Math.sin((Math.round(u * 4) * 91.7 + row * 47.3)) * 43758.5; return q - Math.floor(q) - 0.5; }
		/* the cut face: the same broken rock as an island's, in facets, darker the deeper it lies. Its corners are set by where they are, so two slices side by side fit */
		function crag(x, r, n) { var q = Math.sin(x * 53.13 + r * 97.7 + n * 31.3) * 43758.5453; return q - Math.floor(q) - 0.5; }
		function crust(p, a, b, cuts, r) {
			var M = cuts.length - 1, h0 = cuts[0].body, h1 = cuts[M].body, top = Math.max(h0, h1), R = Math.max(1, Math.round(top / 0.66)), C = o.faces || 2, grid = [], i, j, high = H(o.most), flat = r.flat ? 0 : 1;
			function body(f) { var v = f * M, k = Math.min(M - 1, Math.floor(v)); return mix(cuts[k].body, cuts[k + 1].body, v - k); }
			for (j = 0; j <= R; j++) { grid.push([]); for (i = 0; i <= C; i++) { var f = i / C, rim = i === 0 || i === C, x = mix(a, b, f), w = Math.round((rim ? mix(r.x0, r.x1, f) : mix(r.x0, r.x1, f)) * 12), inner = j > 0 && j < R; grid[j].push([x + (rim || !inner ? 0 : crag(w, j, 1) * (b - a) * 0.5), body(f) * clamp((j + (inner ? crag(w, j, 2) * 0.7 : 0)) / R, 0, 1), ZF + (inner ? crag(w, j, 3) * 0.16 * flat : 0)]); } }
			function ink(y, n) { var v = clamp(y / Math.max(0.01, high), 0, 1), e = crag(n, y * 3.1, 4); return P.deep.to(P.base, clamp(v * 1.5 + 0.1, 0, 1)).to(e > 0 ? P.pale : P.dark, Math.abs(e) * (e > 0 ? 0.2 : 0.34)); }
			for (j = 0; j < R; j++) for (i = 0; i < C; i++) { var A = grid[j][i], B = grid[j][i + 1], D = grid[j + 1][i + 1], E = grid[j + 1][i], n = Math.round(mix(r.x0, r.x1, i / C) * 12) + j * 7; if (crag(n, j, 5) > 0) { p.face([A, B, D], ink((A[1] + D[1]) / 2, n)); p.face([A, D, E], ink((A[1] + E[1]) / 2, n + 3)); } else { p.face([A, B, E], ink((A[1] + B[1]) / 2, n)); p.face([B, D, E], ink((D[1] + B[1]) / 2, n + 3)); } }
			return { left: grid.map(function (g) { return g[0]; }), right: grid.map(function (g) { return g[C]; }) };
		}
		function beds(u, h) { /* the far ranges painted into the cut, one behind the other; they stand for no amount */ return [0, h * (0.2 + 0.2 * wave(u * 0.42, 1)), h * (0.42 + 0.22 * wave(u * 0.55 + 3.3, 2)), h * (0.68 + 0.2 * wave(u * 0.7 + 8.1, 3)), h]; }
		function slab(p, r, i) {
			var M = o.fine || 3, a = X(r.x0) + GAP / 2, b = X(r.x1) - GAP / 2, k, j, TH = 0.035, cuts = []; for (k = 0; k <= M; k++) { var f = k / M, q = across(r, f), x = mix(a, b, f), u = mix(r.x0, r.x1, f); q.x = x; q.u = u; q.body = Math.max(0, q.top - q.off); q.beds = o.blank ? [0, q.body] : beds(u, q.body); q.all = q.top + q.cost; cuts.push(q); }
			function strip(y0, y1, ink, z) { for (k = 0; k < M; k++) { var l = cuts[k], n = cuts[k + 1], A = y0(l), B = y0(n), C = y1(n), D = y1(l); if (D - A < 0.0005 && C - B < 0.0005) continue; p.face([[l.x, A, z || ZF], [n.x, B, z || ZF], [n.x, C, z || ZF], [l.x, D, z || ZF]], typeof ink === 'function' ? ink(k) : ink); } }
			var edge = crust(p, a, b, cuts, r);
			strip(function (q) { return q.body; }, function (q) { return q.top; }, P.off); if (r.cost[0] > 0) strip(function (q) { return q.top; }, function (q) { return q.all; }, r.sure === false ? function (k) { return k % 2 ? P.cost2 : P.cost; } : P.cost);
			/* bright paper between the layers, where both are thick enough to need it */
			if (!o.blank) { strip(function (q) { return q.body - Math.min(TH, q.body) / 2; }, function (q) { return q.body + Math.min(TH, q.off) / 2; }, P.line, ZF + 0.006); if (r.cost[0] > 0) strip(function (q) { return q.top - Math.min(TH, q.off) / 2; }, function (q) { return q.top + Math.min(TH, q.cost) * 0.4; }, P.line, ZF + 0.006); }
			/* the snow: its front edge is the true height, its ridge behind is only the mountain's */
			var zs = [ZF, 0.42, -0.35, ZB], ys = cuts.map(function (q) { var k = clamp(q.all / 1.6, 0, 1); return [q.all, q.all + (0.04 + 0.16 * rough(q.u, 1)) * k, q.all + (0.1 + 0.62 * rough(q.u, 2)) * k, q.all * 0.9 + (0.1 + 0.9 * rough(q.u, 3)) * k].map(function (y) { return Math.max(0.01, y); }); });
			if (r.flat) ys = cuts.map(function (q) { return [q.all, q.all, q.all, q.all]; });
			for (j = 2; j >= 0; j--) for (k = 0; k < M; k++) { var l = cuts[k].x, n = cuts[k + 1].x, A = [l, ys[k][j], zs[j]], B = [n, ys[k + 1][j], zs[j]], C = [n, ys[k + 1][j + 1], zs[j + 1]], D = [l, ys[k][j + 1], zs[j + 1]], ink = !r.flat && (rough(cuts[k].u, j + 5) > 0.24) ? P.crag : P.snow; if ((k + i) % 2) { p.face([A, B, C], ink); p.face([A, C, D], P.snow); } else { p.face([A, B, D], P.snow); p.face([B, C, D], ink); } }
			/* its right side, with the same layers, and the rest of it, which is only seen by the sun */
			var e = cuts[M], y = ys[M], w = ys[0], g = cuts[0]; function flank(lo, hi, ink) { if (hi - lo > 0.0005) p.face([[b, lo, ZF], [b, lo, ZB], [b, Math.min(hi, y[3]), ZB], [b, Math.min(hi, y[2] + 9), ZB + 0.001], [b, hi, ZF]].filter(function (v, i) { return i !== 3; }), ink); }
			for (j = 0; j < edge.right.length - 1; j++) { var E0 = edge.right[j], E1 = edge.right[j + 1]; p.face([[b, E0[1], E0[2]], [b, E0[1], ZB], [b, Math.min(E1[1], y[3]), ZB], [b, E1[1], E1[2]]], o.inside ? P.cream : P.deep.to(P.base, clamp(E1[1] / H(o.most) * 1.2, 0, 1)).to(P.dark, 0.12 + 0.2 * (j % 2))); } flank(e.body, e.top, P.off); flank(e.top, e.all, P.cost); p.face([[b, e.all, ZF], [b, Math.min(e.all, y[3]), ZB], [b, y[3], ZB], [b, y[2], zs[2]], [b, y[1], zs[1]]], P.snow);
			p.face([[a, 0, ZB], [a, 0, ZF], [a, g.all, ZF], [a, w[1], zs[1]], [a, w[2], zs[2]], [a, w[3], ZB]], P.beds[1]); for (k = 0; k < M; k++) p.face([[cuts[k + 1].x, 0, ZB], [cuts[k].x, 0, ZB], [cuts[k].x, ys[k][3], ZB], [cuts[k + 1].x, ys[k + 1][3], ZB]], P.beds[1]);
			(r.pines || []).forEach(function (q) { var f = q[0], m = across(r, f); p.pine(mix(a, b, f), q[1], m.top + m.cost - 0.06, q[2], P.pine, P.pine2, P.wood); });
			if (r.flag) { var fx = mix(a, b, r.flag), top = across(r, r.flag), y0 = top.top + top.cost - 0.05; p.box(fx, y0, ZF - 0.16, 0.055, 1.02, 0.055, P.cream); p.cut([[fx, y0 + 0.62], [fx + 0.52, y0 + 0.8], [fx, y0 + 1]], ZF - 0.18, ZF - 0.13, S.c('gold')); }
		}

		/* ---------- a slice that is paid: one sheet of pale paper, folded over and over until it lies flat; q 1 is standing, 0 is folded ---------- */
		function sheet(p, r, q) {
			var a = X(r.x0) + GAP / 2, b = X(r.x1) - GAP / 2, l = across(r, 0), n = across(r, 1), hl = l.top + l.cost, hr = n.top + n.cost, T = Math.cos(mix(Math.PI / 2, 0, Math.pow(q, 0.8))), Q = Math.sin(mix(Math.PI / 2, 0, Math.pow(q, 0.8))), rows, pale = mix(o.laid === undefined ? 0.4 : o.laid, o.faded === undefined ? 0.24 : o.faded, q), i, k, one = (1 - q) * 0.055;
			function f(x) { return ((l[x] || 0) / (hl || 1) + (n[x] || 0) / (hr || 1)) / 2; } var fc = clamp(1 - f('cost'), 0, 1), fb = clamp(fc - f('off'), 0, 1); if (!hr) { fb = 0; }
			rows = [0, fb, fc, 1]; for (i = 1; i < N; i++) rows.push(i / N); rows = rows.sort(function (x, y) { return x - y; });
			function at(u, h) { var m = Math.min(N - 1, Math.floor(u * N + 1e-6)), v = u * N - m, z = (m % 2 ? 1 - v : v); return [u * h * T + m * one + 0.012, ZF - 0.02 - z * Q * h / N]; }
			p.faces.length = 0; for (k = 0; k < rows.length - 1; k++) { var u0 = rows[k], u1 = rows[k + 1], m = (u0 + u1) / 2; if (u1 - u0 < 1e-5) u1 = u0 + 1e-5; var A = at(u0, hl), B = at(u0, hr), pn = Math.min(N - 1, Math.floor(m * N)), up = [u1 * hl * T + pn * one + 0.012, 0], C; var v1 = u1 * N - pn, z1 = pn % 2 ? 1 - v1 : v1, v0 = u0 * N - pn, z0 = pn % 2 ? 1 - v0 : v0; A = [a, u0 * hl * T + pn * one + 0.012, ZF - 0.02 - z0 * Q * hl / N]; B = [b, u0 * hr * T + pn * one + 0.012, ZF - 0.02 - z0 * Q * hr / N]; C = [b, u1 * hr * T + pn * one + 0.012, ZF - 0.02 - z1 * Q * hr / N]; up = [a, u1 * hl * T + pn * one + 0.012, ZF - 0.02 - z1 * Q * hl / N]; var ink = (m < fb ? P.beds[2].to(P.beds[3], clamp(m * 1.4, 0, 1)) : m < fc ? P.off : P.cost).to(P.cream, pale); p.faces.push({ p: [A, B, C, up], c: ink, n: lean([A, B, C, up]), g: false }); }
			p.no++; p.q = q;
		}
		function lean(q) { var n = Paper.cross(q[0], q[1], q[2]); if (!n[0] && !n[1] && !n[2]) n = Paper.cross(q[0], q[2], q[3]); return n[0] || n[1] || n[2] ? n : [0, 0, 1]; }

		/* ---------- making it ---------- */
		function build() {
			dye(); s.sweep(); parts = []; var rows = c.rows, n = rows.length, x1 = X(rows[n - 1].x1), L = o.land || {}; base = s.add(Paper.Part('land', { order: 0 })); Cuts.land(base, S, Object.assign({ tone: tone, x0: -0.55, x1: x1 + (o.plot || 3.3), z0: -1.75, z1: 1.9 }, L));
			if (o.extra) o.extra({ s: s, S: S, P: P, X: X, H: H, end: x1, c: c });
			rows.forEach(function (r, i) { var p = s.add(Paper.Part(r.id, { order: 20 + i, pick: true, both: !!r.done })); p.row = r; if (r.done) sheet(p, r, 0); else slab(p, r, i); parts.push(p); });
			if (o.gone) { gone = s.add(Paper.Part('gone', { order: 200, pick: true })); var g = Object.assign({ cost: [0, 0], flat: true, pines: [] }, o.gone), was = P.beds, pale = P.cream, offs = P.off, dyes = [P.base, P.deep, P.dark, P.pale]; P.beds = P.beds.map(function (q) { return q.to(pale, 0.25); }); P.base = P.base.to(pale, 0.3); P.deep = dyes[0].to(pale, 0.12); P.dark = dyes[0]; P.pale = pale; P.off = P.off.to(pale, 0.15); /* its top is the kind's own colour, not snow, or it would be lost against a pale sky */ var snow = P.snow, crag = P.crag; P.snow = P.crag = was[2].to(pale, 0.3); slab(gone, g, 0); P.beds = was; P.off = offs; P.snow = snow; P.crag = crag; P.base = dyes[0]; P.deep = dyes[1]; P.dark = dyes[2]; P.pale = dyes[3]; gone.piv = [X(g.x0), 0, 0]; }
			if (o.thing) { var t = s.add(Paper.Part('thing', { order: 120, pick: true })), I = typeof o.thing === 'function' ? o.thing(x1, s.yaw, s.pitch) : o.thing; Cuts.guest(t, S, Object.assign({ tone: tone, at: [x1 + 1.75, 0, -0.12], k: 1 }, I)); c.thing = t; } place();
		}
		/* ---------- where everything stands now: all of it follows from the cut's own place ---------- */
		function near(i) { var w = mix(o.near || 0.62, o.wide || 1.7, c.pose.wide), d = Math.abs(i - c.pose.at); return d < 0.001 ? 1 : Math.exp(-d * d / (w * w)); }
		/* o.back: the finger goes back to a payment, and everything that was still owed then stands again, as it stood; what was paid by then stays flat */
		function was(i) { var q = c.pose, d = i - q.at, f = clamp((d + 1.1) / 1.1, 0, 1); return f * f * (3 - 2 * f) * clamp(q.on * 1.9 - Math.max(0, d) * 0.9 / c.rows.length, 0, 1); }
		function place() {
			var q = c.pose, n = parts.length, any = q.on, paid = c.rows.filter(function (r) { return r.done; }).length; parts.forEach(function (p, i) {
				var r = p.row, k = near(i) * q.on, crack = st.crack ? st.crack * Math.tanh((i - q.at) * 2.4) * (o.wedge || 0.24) : 0;
				if (r.done) { var up = Math.max(o.back ? was(i) : k, clamp(1 - st.fold * (1 + paid * 0.14) + i * 0.14, 0, 1)); up = Math.round(up * 500) / 500; if (p.q !== up) sheet(p, r, up); p.at[2] = k * (o.near1 === undefined ? 0.9 : o.near1); p.dim = 1 - 0.14 * any * (1 - k); }
				else { p.at[2] = k * OUT * c.lift; p.at[1] = k * 0.1 * c.lift + (o.rise ? 0 : 0); p.dim = (1 - 0.34 * any * (1 - k)) * (1 + 0.07 * k); } p.at[0] = crack + (st.part - 1) * (i - n / 2) * 0.1;
			});
			if (gone) { var f = st.fall, e = f * f; gone.show = true; gone.at = [0.1 * f + 0.34 * e, 0.16 * Math.sin(Math.PI * Math.min(1, f * 1.4)) * (1 - f) - 0.78 * e, 0.6 * f + 1.5 * e]; gone.rot = [0.5 * e, -0.5 * e, -0.3 * e]; gone.dim = 1 - 0.1 * any; } if (c.thing) c.thing.dim = 1 - 0.12 * any; if (base) base.dim = 1 - 0.1 * any; if (o.pose) o.pose(c, st);
		}
		s.on('pose', place);

		/* ---------- what the page may ask ---------- */
		c.index = function (id) { for (var i = 0; i < c.rows.length; i++) if (c.rows[i].id === id) return i; return -1; };
		/* the slice comes out. From one to another the cut runs along the mountain, and every slice it passes leans out and goes back */
		c.go = function (i, ms) { var q = c.pose; s.move('wide', q.wide, 0, ms, function (v) { q.wide = v; }); if (i == null || i < 0) return s.move('on', q.on, 0, ms, function (v) { q.on = v; }); if (q.on < 0.02) q.at = i; s.move('at', q.at, i, ms, function (v) { q.at = v; }, Paper.soft); return s.move('on', q.on, 1, ms, function (v) { q.on = v; }); };
		/* under the finger: on the same frame, with its neighbours */
		c.hold = function (at) { var q = c.pose; s.halt('at'); q.at = clamp(at, 0, c.rows.length - 1); if (q.on < 1) s.move('on', q.on, 1, 140, function (v) { q.on = v; }); if (q.wide < 1) s.move('wide', q.wide, 1, 160, function (v) { q.wide = v; }); s.ask(); };
		/* a mouse passes over: the slices lean out a little where it is */
		c.peek = function (at) { var q = c.pose; if (at == null) { if (q.on) s.move('on', q.on, 0, 220, function (v) { q.on = v; }); return; } s.halt('at'); q.at = at; if (q.wide < 1) s.move('wide', q.wide, 1, 160, function (v) { q.wide = v; }); if (q.on < 0.2) s.move('on', q.on, 0.2, 140, function (v) { q.on = v; }); s.ask(); };
		/* which slice is under this place of the screen: a true hit first, else by how far along it is */
		c.under = function (px, py) { var id = s.pick(px, py, 0); return id; };
		c.along = function (px) { var u = s.along(px, ZF) / EACH, i, R = c.rows; if (u <= R[0].x0) return 0; for (i = 0; i < R.length; i++) if (u < R[i].x1) return i + (u - R[i].x0) / (R[i].x1 - R[i].x0) - 0.5; return R.length - 1; };
		c.at = function (i, still) { var r = c.rows[i], p = parts[i], k = still ? 1 : p ? p.at[2] : 0, z = ZF + (still ? (r.done ? (o.near1 === undefined ? 0.9 : o.near1) : OUT * c.lift) : k), a = X(r.x0) + GAP / 2, b = X(r.x1) - GAP / 2, l = across(r, 0), e = across(r, 1), y = p && !still ? p.at[1] : 0, q = r.done && !still ? (p ? p.q : 0) : 1; function t(x, v) { return s.project(x, v * q + y, z); } return { foot: t((a + b) / 2, 0), left: { foot: t(a, 0), body: t(a, l.top - l.off), top: t(a, l.top), all: t(a, l.top + l.cost) }, right: { foot: t(b, 0), body: t(b, Math.max(0, e.top - e.off)), top: t(b, e.top), all: t(b, e.top + e.cost) } }; };
		c.spot = function (u, v, z) { return s.project(X(u), H(v), z === undefined ? ZF : z); };
		c.place = function (x, y, z) { return s.project(x, y, z); }; c.end = function () { return X(c.rows[c.rows.length - 1].x1); }; c.high = function () { return H(o.most); };
		c.lost = function (g) { Object.assign(o.gone, g); };
		c.goneAt = function () { return gone ? s.corner(gone, [X(o.gone.x0), 0, ZF]) : null; };
		c.set = function (k, v) { st[k] = v; s.ask(); }; c.get = function (k) { return st[k]; }; c.move = function (k, from, to, ms, ease, wait) { st[k] = from; return s.move(k, from, to, ms, function (v) { st[k] = v; }, ease, wait); };
		c.show = function (rows, most, room) { c.rows = rows; o.most = most; if (room) c.grow(room[0], room[1], room[2]); unit = (o.high || 6) / most; build(); if (pad) c.fit(pad); s.ask(); };
		c.corners = function () { var e = X(c.rows[c.rows.length - 1].x1) + (o.plot || 3.3), t = H(o.most), x = (o.land && o.land.x0) || -0.6, z = (o.land && o.land.z1) || 1.9, a = [[x, 0, z], [x, 0, -1.75], [e, 0, z], [e, 0, -1.75], [0.4, t, ZF], [0.4, t, ZB], [e * 0.5, -1.5, 0.4], [e - 0.8, -0.9, 1.4]]; return o.corners ? a.concat(o.corners) : a; };
		/* as tall as this room lets it be, between lo and hi: a phone has more height than a laptop */
		c.grow = function (p, lo, hi) { var z = s.size(), w = z.w - p.left - p.right, h = z.h - p.top - p.bottom, t; for (t = hi; t > lo; t -= 0.2) { o.high = t; unit = t / o.most; var e = s.extent(c.corners()); if (e.h * w / e.w <= h) break; } o.high = Math.max(lo, t); };
		c.fit = function (p) { pad = p; s.fit(p, c.corners()); }; c.dark = function (x) { o.night = !!x; s.night(x); build(); s.ask(); }; c.free = s.free; c.ask = s.ask; c.scale = function () { return s.k; }; c.angle = function (yaw, pitch) { s.yaw = yaw; s.pitch = pitch; };
		return c;
	};
})();
