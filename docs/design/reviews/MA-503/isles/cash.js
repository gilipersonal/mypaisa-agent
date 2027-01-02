/* MA-503, the cash lane: Cash is a small high street in green. An avenue runs up from the square to the largest account's own branch; the others stand along it, terrace behind terrace, each on its
   pavement, a little smaller the nearer they are, so none of the large is ever hidden. An account held as cash stands among them as a wallet. Replaces kept.js's Models.cash and keeps its contract
   ({ node, things, r, hooks, isle }); laid out on ten units across its half (F = 10) and scaled to the r it is given. What stands there is things/cash.js's, drawn to its amount by the area of its front */
(function () {
	'use strict';
	var Models = (window.Models = window.Models || {}), Things = window.Things, Pic = window.Pic, F = 10, PI = Math.PI, LEAST = 0.07, FORMS = ['temple', 'wing', 'corner'];
	function mix(a, b, t) { return a + (b - a) * t; }
	function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
	/* the paler steps of green keep their own hue, as the meadow does */
	var STEPS = { lit: [0.74, 0.2], pale: [0.72, 0.54], wash: [0.66, 0.74] };
	function tint(S, step) { var k = STEPS[step], c = S.c('c3'), h = {}; if (!k) return S.c('c3', step); c.getHSL(h, S.T.SRGBColorSpace); return c.setHSL(h.h, Math.max(h.s, 0.7) * k[0] * 0.62 / 0.72, mix(h.l, 1, k[1]), S.T.SRGBColorSpace); }
	function fresh(S, node) {
		var c = new S.T.Color(), h = {}, t = {}; S.c('c3').getHSL(t, S.T.SRGBColorSpace);
		node.traverse(function (o) { var a = o.isMesh && o.geometry.attributes.color, i; if (!a) return; for (i = 0; i < a.count; i++) { c.setRGB(a.getX(i), a.getY(i), a.getZ(i)).getHSL(h, S.T.SRGBColorSpace); if (h.l < 0.34) continue; c.setHSL(t.h, Math.max(h.s, 0.36), h.l, S.T.SRGBColorSpace); a.setXYZ(i, c.r, c.g, c.b); } a.needsUpdate = true; });
	}
	function kindOf(rec) { var t = window.TYPES && window.TYPES.get(rec.id); return { type: rec.type || (t && t.type) || 'savings_account', country: rec.country || (t && t.country) }; }
	/* many windows are lit at night without a second mesh for each thing: a lamp's colour, doubled, in the one skin all of it shares */
	function builder(S, lean) { var b = S.build(), add = b.add; if (S.night && lean) b.add = function (g, o) { if (o && o.glow) o = Object.assign({}, o, { glow: false, col: (o.col || S.c('glass')).clone().multiplyScalar(1.9), top: o.top && o.top.clone().multiplyScalar(1.9) }); add(g, o); return b; }; return b; }

	/* Places for all, largest first. Terraces are arcs about a point before the square: the back one holds the largest, in its middle; every next one is nearer, lower and holds the smaller, with the avenue left open.
	   it: [{ s, g (Things.size), base (its scale at size 1) }]; o: { from, edge(a), zc (the arcs' middle), last (how near the last may come), aisle, n } */
	function street(it, o) {
		var big = o.from, tries = 0, n = it.length, rows; function inside(x, z) { return Math.hypot(x, z) + 0.45 <= o.edge(Math.atan2(x, z)); }
		function lay(list, ro, aisle, gap) {
			/* from the avenue outwards, one to the right, one to the left; the back row has its largest in the middle */
			var half = aisle / 2, side = [half, half], ok = true, first = !aisle;
			list.forEach(function (q, i) {
				var w = q.w / 2, s, a; if (first && !i) { s = 0; side = [w, w]; a = 0; } else { s = side[0] <= side[1] ? 0 : 1; a = (side[s] + gap + w) / (ro + 0.2); side[s] += gap + q.w; a = s ? -a : a; }
				/* barely towards the square: a branch somebody goes near to is seen from outside the ring, and has to show its front there too */ var turn = -clamp(a * 0.28, -0.26, 0.26), c = Math.cos(a), x = Math.sin(a) * ro, z = o.zc - c * ro; q.a = a; q.turn = turn; /* x, z: the middle of its front */ q.x = x - Math.sin(turn) * q.d / 2; q.z = z - Math.cos(turn) * q.d / 2;
				[[-w, 0], [w, 0], [-w, -q.d], [w, -q.d]].forEach(function (k) { if (!inside(x + Math.cos(turn) * k[0] + Math.sin(turn) * k[1], z - Math.sin(turn) * k[0] + Math.cos(turn) * k[1])) ok = false; });
			}); return ok && Math.max(side[0], side[1]) < ro * 1.45;
		}
		while (tries++ < 90) {
			rows = []; var i = 0, ro = 0, ok = true; it.forEach(function (q) { q.k = big * q.s * q.base; q.w = q.g.w * q.k; q.d = q.g.d * q.k; q.h = q.g.h * q.k; });
			while (i < n && ok) {
				var d = it[i].d, gap = Math.max(0.16, 0.1 * it[i].w) * (n < 8 ? 1.7 : 1), walk = Math.max(0.5, d * (n < 8 ? 0.55 : 0.42)), list, m; ro = rows.length ? ro - walk - d : o.zc + o.edge(PI) - 0.9 - o.pull - d; if (o.zc - ro > o.last) { ok = false; break; }
				/* the back row comes forward until the largest three stand side by side on it */
				if (!rows.length && n > 1) for (m = 0; m < 14 && !lay(it.slice(0, Math.min(3, n)), ro, 0, gap); m++) ro -= 0.3;
				for (m = Math.min(n - i, o.most || 99); m > 0; m--) { list = it.slice(i, i + m); if (m > 1 && list.reduce(function (a, q) { return a + q.w; }, 0) > ro * 2.9) continue; if (lay(list, ro, rows.length ? o.aisle : 0, gap)) break; }
				if (!m) { /* no room for one here: the next arc is wider or nearer */ if (rows.length || o.zc - ro > 0) { ok = false; break; } ro -= 0.4; if (o.zc - ro > o.last) { ok = false; break; } for (m = 1, list = [it[i]]; ro > 1 && !lay(list, ro, 0, gap); ro -= 0.3) {} }
				rows.push({ ro: ro, list: list, d: d, k: it[i].k }); i += m;
			}
			if (ok) return rows; big *= 0.96;
		}
		return rows;
	}

	Models.cash = function (S, o) {
		var T = S.T, r = o.r || 5, u = r / F, recs = (o.recs || []).slice().sort(function (a, b) { return o.hidden ? (a.id < b.id ? -1 : 1) : b.size - a.size; }) /* hidden: by id, so that no place says which is the largest */, n = recs.length, isle = Models.isle(S, { tone: 'c3', r: r, seed: 'cash', bare: true }), node = new T.Group(), things = {}, die = S.dice('high street'), C = Pic.Paint(S, 'c3'), b = S.build(), p = Pic.Place(S, b), rim = [], i, j;
		node.name = 'cash'; fresh(S, isle.node); node.add(isle.node); for (i = 0; i < 180; i++) rim.push(isle.edge(PI / 2 - i / 90 * PI) * F / r);
		function edge(a) { a = ((a / (2 * PI)) % 1 + 1) % 1 * 180; var i = Math.floor(a), f = a - i; return mix(rim[i % 180], rim[(i + 1) % 180], f); }
		/* what each one is, and no two alike side by side */
		var many = n > 40, own = many ? 10 : n, was = ''; var it = recs.map(function (q, i) {
			var k = kindOf(q), f = i ? Math.floor(S.dice(q.id)() * 3) : 0, form = k.type === 'savings_account' ? FORMS[f] : ''; if (form && form === was) form = FORMS[(f + 1) % 3]; was = form || was;
			var w = { id: q.id, country: k.country, form: form, hidden: !!o.hidden, lock: q.lock }, g = Things.size(S, k.type, { country: k.country, form: form }); return { rec: q, type: k.type, o: w, s: Math.max(LEAST, q.size), g: g, base: Math.sqrt(4.1 / g.face) };
		});
		var few = n < 8, rows = street(it, { edge: edge, n: n, from: n === 1 ? 3.5 : few ? 3 : 2.3, pull: n === 1 ? 2.2 : few ? 0.5 : 0, zc: n === 1 ? 7 : few ? 4.6 : many ? 8 : 6, last: n === 1 ? 2.4 : few ? 3.4 : many ? 8 : 5.4, aisle: n === 1 ? 0 : few ? 3.4 : many ? 1.3 : 1.9, most: few ? 3 : 99 });

		/* the ground: the terraces, each a pavement with a kerb and one long step before it */
		var stone = S.c('sand', 'pale'), kerb = S.c('cream'), lawn = tint(S, 'pale').lerp(tint(S, 'wash'), 0.3), under = stone.clone().lerp(C.deep, 0.25), lastRow = rows[rows.length - 1], zc = n === 1 ? 7 : few ? 4.6 : many ? 8 : 6, level = [];
		for (j = rows.length - 1, i = 0; j >= 0; j--) { i += many ? 0.1 : clamp(rows[j].k * 0.2, 0.16, 0.4); level[j] = i; }
		/* what only its top is ever seen of: a sheet, with no sides under it */
		var step = many ? 0.15 : 0.1; function sheet(pts, y, col) { b.add(new T.ShapeGeometry(new T.Shape(pts.map(function (q) { return new T.Vector2(q[0], -q[1]); }))).rotateX(-PI / 2), { at: [0, y, 0], col: col }); }
		/* a band between two arcs, as far as the land goes */
		function band(r0, r1, back, y0, col) {
			function line(ro) { var l = [], s, a, x, z; for (s = -1; s < 2; s += 2) for (a = s < 0 ? step : 0; a < 1.5; a += step) { x = s * Math.sin(a) * ro; z = zc - Math.cos(a) * ro; if (Math.hypot(x, z) > edge(Math.atan2(x, z)) * back) break; if (s < 0) l.unshift([x, z]); else l.push([x, z]); } return l; }
			sheet(line(r0).concat(line(r1).reverse()), y0, col);
		}
		function terrace(ro, back, y0, h, col, top) {
			var l = [], a, x, z, q; for (a = 0; a < 1.5; a += step) { x = Math.sin(a) * ro; z = zc - Math.cos(a) * ro; if (Math.hypot(x, z) > edge(Math.atan2(x, z)) * back) break; l.push([x, z, a]); } var R = l, L = []; for (a = step; a < 1.5; a += step) { x = -Math.sin(a) * ro; z = zc - Math.cos(a) * ro; if (Math.hypot(x, z) > edge(Math.atan2(x, z)) * back) break; L.push([x, z]); }
			var out = L.reverse().concat(R).map(function (v) { return [v[0], v[1]]; }), e0 = Math.atan2(out[out.length - 1][0], out[out.length - 1][1]), e1 = Math.atan2(out[0][0], out[0][1]); if (e0 < 0) e0 += 2 * PI; if (e1 < 0) e1 += 2 * PI; for (q = 1; q < 14; q++) { a = mix(e0, e1, q / 14); x = edge(a) * back; out.push([Math.sin(a) * x, Math.cos(a) * x]); }
			if (h) b.slab(out, h, { at: [0, y0, 0], col: col, top: top }); else sheet(out, y0, col);
		}
		rows.forEach(function (w, j) {
			var y1 = level[j], y0 = j + 1 < rows.length ? level[j + 1] : 0, f = many ? 0.22 : clamp(w.k * 0.28, 0.3, 0.7); if (!many) terrace(w.ro - f - 0.34, 0.9, y0 - 0.01, (y1 - y0) / 2, under, kerb); terrace(w.ro - f, 0.9, y0 - 0.01, y1 - y0, under, kerb); terrace(w.ro - f + 0.16, 0.885, y1, 0, lawn); band(w.ro - f + 0.16, w.ro + Math.min(0.5, w.d * 0.3), 0.885, y1 + 0.015, stone); w.f = f;
		});
		/* the square before them, its rings of setts, and the avenue that runs from the island's edge up to the largest */
		var z0 = zc - lastRow.ro + lastRow.f + 0.3, zf = edge(0) * 0.97, half = Math.min(2.9, (zf - z0) * 0.44), zs = mix(z0, zf, 0.5) , lane = (n === 1 ? 2.2 : few ? 2.0 : many ? 0.95 : 1.6) / 2;
		p.lay([[-lane - 0.14, z0 - 0.4], [lane + 0.14, z0 - 0.4], [lane + 0.14, edge(0.1) * 0.955], [-lane - 0.14, edge(-0.1) * 0.955]], 0.05, { col: kerb }); p.lay([[-lane, z0 - 0.4], [lane, z0 - 0.4], [lane, edge(0.1) * 0.95], [-lane, edge(-0.1) * 0.95]], 0.075, { col: stone });
		if (half > 0.9) [[1, 0.06, kerb], [0.93, 0.09, stone], [0.62, 0.105, kerb], [0.55, 0.12, stone]].forEach(function (q) { b.drum(half * q[0], half * q[0], q[1], { at: [0, 0, zs], scale: [1.18, 1, 0.92], sides: 24, col: q[2] }); });
		/* up the avenue: a strip over each terrace, and a mat of setts at the largest's door */
		rows.slice(1).forEach(function (w, j) { var a = zc - w.ro + w.f, c = zc - rows[j].ro + rows[j].f + 0.4; p.box(lane * 2, 0.012, a - c, { at: [0, level[j + 1] + 0.008, (a + c) / 2], col: kerb.clone().lerp(stone, 0.35) }); });

		/* street lamps down both sides, round trees behind and beside, hedges and benches on the square */
		function clear(x, z, k) { return it.every(function (q) { return Math.hypot(x - q.x, z - q.z) > Math.max(q.w, q.d) * 0.5 + k; }); }
		/* nothing tall on the line from one of the larger to the place it is looked at from when it is gone near to (world.js, turnTo) */
		function before(x, z) { return it.slice(0, 9).some(function (q) { if (q.x === undefined) return false; var w = 0.9 * clamp(Math.atan2(q.x, q.z + 11.5), -0.95, 0.95), f = (x - q.x) * Math.sin(w) + (z - q.z) * Math.cos(w), side = Math.abs((x - q.x) * Math.cos(w) - (z - q.z) * Math.sin(w)); return f > 0 && f < 7 && side < q.w * 0.5 + 0.7; }); }
		function tree(x, z, h, y) { var q = p.sub([x, y || 0, z], die() * 6, h); q.drum(0.06, 0.04, 0.5, { col: C.line, sides: 5 }).ball(0.33, { at: [0, 0.68, 0], scale: [1, 1.02, 1], turn: [die(), 0, die()], col: C.deep, top: tint(S, 'lit'), rough: 0.05 }); }
		function lamp(x, z, h, y, way) { var q = p.sub([x, y, z], 0, h); q.drum(0.07, 0.05, 0.1, { col: C.line, sides: 6 }).drum(0.026, 0.02, 0.86, { col: C.line, sides: 5 }).box(0.34, 0.025, 0.025, { at: [0, 0.78, 0], col: C.line }); [-1, 1].forEach(function (s) { q.drum(0.035, 0.06, 0.1, { at: [s * 0.16, 0.66, 0], col: S.c('glass').lerp(S.c('gold'), S.night ? 0 : 1), glow: true, sides: 5 }).drum(0.075, 0.01, 0.05, { at: [s * 0.16, 0.76, 0], col: C.deep, sides: 5 }); }); }
		function bench(x, z, turn) { var q = p.sub([x, 0.08, z], turn, 0.62); q.box(1.3, 0.07, 0.34, { at: [0, 0.3, 0], col: C.tone }).box(1.3, 0.28, 0.06, { at: [0, 0.46, -0.17], turn: [-0.16, 0, 0], col: C.tone }); [-0.5, 0.5].forEach(function (s) { q.box(0.08, 0.3, 0.32, { at: [s, 0, 0], col: C.line }); }); }
		function bush(x, z, w, y) { b.ball(w, { at: [x, (y || 0) + w * 0.4, z], scale: [1.25, 0.8, 1], turn: [0, die() * 6, 0], fine: 1, col: C.deep, top: tint(S, 'lit'), rough: 0.05 }); }
		var back = rows.length ? level[0] : 0, tall = it.length ? it[0].h : 3;
		[2.62, 2.9, -2.84, -2.5, 3.14, 2.3, -2.2].forEach(function (a, i) { var e = edge(a) * 0.855, x = Math.sin(a) * e, z = Math.cos(a) * e; if (many && i > 3) return; if (clear(x, z, few ? 0.35 : 0.1) && !before(x, z)) tree(x, z, (few ? 0.5 : 0.62) * tall * (0.75 + die() * 0.35), back); });
		[1.15, -1.2, 0.86, -0.9, 1.5, -1.52, 1.8, -1.85].slice(0, many ? 2 : 8).forEach(function (a, i) { var e = edge(a) * (i % 2 ? 0.84 : 0.82), x = Math.sin(a) * e, z = Math.cos(a) * e; if (z < z0 - 0.3 && !clear(x, z, 0.5)) return; if (!clear(x, z, 0.5)) return; if (i % 4 < 2 && !before(x, z)) tree(x, z, 2.1 + die() * 0.9, z < z0 - 0.2 ? level[rows.length - 1] : 0); else bush(x, z, 0.42 + die() * 0.16, z < z0 - 0.2 ? level[rows.length - 1] : 0); });
		if (half > 0.9) { var hx = half * 1.18, lh = clamp(tall * 0.36, 1.5, 2.5); [-1, 1].forEach(function (s) { lamp(s * (lane + 0.4), zs - half * 0.72, lh, 0.06); lamp(s * (lane + 0.4), zs + half * 0.78, lh, 0.06); if (half > 1.3) bench(s * hx * 0.72, zs, s * -0.9); bush(s * (hx + 0.35), zs - 0.5, 0.4); bush(s * (hx + 0.2), zs + 0.45, 0.3); bush(s * (lane + 0.55), edge(s * 0.2) * 0.9, 0.3); }); }
		[0.42, -0.45, 0.66, -0.68].slice(0, many ? 2 : 4).forEach(function (a) { var e = edge(a) * 0.9; bush(Math.sin(a) * e, Math.cos(a) * e, 0.26 + die() * 0.1); });
		var scene = b.done('street'); scene.scale.setScalar(u); node.add(scene);

		/* what stands there */
		var bed = null; rows.forEach(function (w, j) { w.list.forEach(function (q) { q.y = level[j] + 0.01; }); });
		it.forEach(function (q, i) {
			if (q.x === undefined) return; var low = many, mine = i >= own, to = mine ? bed = bed || builder(S, true) : builder(S, n > 6), det = low ? (mine ? 0 : 1) : n < 4 ? 2 : n < 8 ? (i < 3 ? 2 : 1) : n < 26 ? (i < 1 ? 2 : 1) : 0, k = q.k * u, c = Math.cos(q.turn), s = Math.sin(q.turn), mx = -(q.g.x0 + q.g.x1) / 2 * k, mz = -(q.g.z0 + q.g.z1) / 2 * k, off = [c * mx + s * mz, 0, -s * mx + c * mz], at = [q.x * u, q.y * u, q.z * u];
			Things.pour(S, to, q.type, Object.assign({ det: det }, q.o), { at: mine ? [at[0] + off[0], at[1], at[2] + off[2]] : off, turn: q.turn, k: k, low: low || det === 0 });
			things[q.rec.id] = { at: at, h: q.h * u, r: q.w / 2 * u, node: null }; if (mine) { things[q.rec.id].bed = true; return; }
			var g = Things.done(S, to, q.rec.id); g.position.set(at[0], at[1], at[2]); node.add(g); things[q.rec.id].node = g;
		});
		if (bed) { var one = Things.done(S, bed, 'bed'); node.add(one); recs.slice(own).forEach(function (q) { if (things[q.id]) things[q.id].node = one; }); }
		/* the headroom today's island has: the camera frames an island by its highest point, and it must stand exactly where it stands today. Nothing is drawn here */
		var room = new T.Object3D(); room.name = 'room'; room.geometry = new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(new Float32Array([0, (recs.length > 1 && recs.every(function (q) { return q.size === 1; }) ? 2.2 : 2.99) * r / 5, 0]), 3)); node.add(room);
		return { node: node, things: things, r: r, hooks: isle.hooks, isle: isle };
	};
})();
