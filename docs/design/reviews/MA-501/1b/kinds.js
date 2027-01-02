/* MA-501, option 1b: what stands on the island at each of its dates. The thing is MA-503's own picture of that very type (../MA-503/things), so it is the one he pressed on Assets; here is only how it
   tells the time. Each kind is { plan(tale) -> the sums, build(Q) -> the solids }; the flat twin (1b/flat.js) stands on the same plan, so a figure is as large there as here.
   What a size means is said over each kind. Nothing is claimed between two dates on record: the thing only passes from one to the other. */
(function () {
	'use strict';
	var KIT = window.GrowKit; if (!KIT || !KIT.bits || !window.Things) return;
	var KIND = KIT.KIND, B = KIT.bits, PI = Math.PI, TAU = PI * 2, R = KIT.R, HUB = KIT.HUB, SINK = KIT.SINK, mix = KIT.mix, clamp = KIT.clamp, soft = KIT.soft, figure = KIT.figure, held = KIT.held, Place = KIT.Place, FOOT = 0.1;
	function most(l) { return Math.max.apply(null, l) || 1; }
	function bounds(top, half) { return function () { return [[-half, top, 0], [half, top, 0], [0, -R * 1.2 * SINK, 0]]; }; }
	/* a place in the thing's own measure, put on the island */
	function setting(at, yaw) { var c = Math.cos(yaw), s = Math.sin(yaw); return function (v, k) { return [at[0] + (v[0] * c + v[2] * s) * k, at[1] + v[1] * k, at[2] + (v[2] * c - v[0] * s) * k]; }; }

	/* ---------- MA-503's thing, taken apart: its own maker draws into a pile that hands each solid on, by where it is, to the pile of its part, so that a door can turn and a coin can fall ---------- */
	function pile(S) { var b = S.build(); b.lit = S.build(); return b; }
	function apart(S, where) {
		var T = S.T, heaps = new Map(), at = new T.Vector3();
		function heap(k) { if (!heaps.has(k)) heaps.set(k, pile(S)); return heaps.get(k); }
		function way(lit) { return { add: function (g, o) { g.computeBoundingBox(); g.boundingBox.getCenter(at); var h = heap(where(at)); (lit ? h.lit : h).add(g, o); return this; } }; }
		var s = way(false); s.lit = way(true); s.heaps = heaps; return s;
	}
	/* what every kind builds with */
	function Yard(Q) {
		var S = Q.S, G = Q.G, y = { b: null, p: null };
		y.open = function (at, ry, k) { y.b = pile(S); y.p = Place(S, y.b); if (at) y.p = y.p.sub(at, ry, k); return y.p; };
		y.put = function (name, key, into, planes) { var n = G.dress(window.Things.done(S, y.b, name), key, planes); (into || G.hub).add(n); return n; };
		y.heap = function (heap, name, key, into) { var n = G.dress(window.Things.done(S, heap, name), key); into.add(n); return n; };
		y.thing = function (type, o, key, into, planes) { var b = pile(S), n; window.Things.pour(S, b, type, o, {}); n = G.dress(window.Things.done(S, b, type), key, planes); into.add(n); return n; };
		y.group = function (at, ry, k, into) { var g = new S.T.Group(); g.position.set(at[0], at[1], at[2]); g.rotation.y = ry || 0; g.scale.setScalar(k || 1); (into || G.hub).add(g); return g; };
		return y;
	}
	/* a small tree in a tub, a bench, a crate, a brass post with its rope */
	function tub(p, C, h, die) { p.drum(0.2, 0.26, 0.34, { col: C.wall, sides: 8 }).drum(0.28, 0.28, 0.06, { at: [0, 0.34, 0], col: C.roof, sides: 8 }).drum(0.045, 0.035, h * 0.5, { at: [0, 0.36, 0], col: C.line, sides: 5 }); p.ball(h * 0.3, { at: [0, 0.36 + h * 0.66, 0], turn: [die() * 3, die() * 3, 0], col: C.roof2, top: C.lit, rough: 0.05 }).ball(h * 0.2, { at: [0.05, 0.36 + h * 0.98, 0.02], turn: [die() * 3, die() * 3, 0], fine: 0, col: C.roof, top: C.lit, rough: 0.05 }); }
	function bench(p, C) { [-0.13, 0, 0.13].forEach(function (z) { p.box(1.05, 0.045, 0.1, { at: [0, 0.32, z], col: C.wall }); }); [0.48, 0.63].forEach(function (y) { p.box(1.05, 0.1, 0.04, { at: [0, y, -0.2], col: C.wall }); }); [-0.42, 0.42].forEach(function (x) { p.box(0.06, 0.32, 0.34, { at: [x, 0, 0], col: C.line }).box(0.06, 0.74, 0.06, { at: [x, 0, -0.2], col: C.line }); }); }
	function crate(p, C, col) { p.box(0.5, 0.3, 0.36, { col: C.sand }); [0.02, 0.15].forEach(function (y) { p.box(0.54, 0.09, 0.4, { at: [0, y, 0], col: C.wall }); }); [[-0.15, -0.08], [0, -0.09], [0.15, -0.08], [-0.15, 0.08], [0, 0.07], [0.15, 0.08]].forEach(function (q, i) { p.ball(0.088, { at: [q[0], 0.33, q[1]], fine: 1, col: col, top: i % 2 ? C.pale : C.wash }); }); }
	function rope(p, C, list) {
		list.forEach(function (q) { p.drum(0.13, 0.13, 0.05, { at: [q[0], 0, q[1]], col: C.line, sides: 10 }).drum(0.035, 0.035, 0.62, { at: [q[0], 0.04, q[1]], col: C.gold, sides: 6 }).ball(0.07, { at: [q[0], 0.7, q[1]], col: C.gold }); });
		list.slice(1).forEach(function (q, i) { var a = list[i], n = 6, k; for (k = 0; k < n; k++) { var f = k / n, g = (k + 1) / n, h = function (t) { return [mix(a[0], q[0], t), 0.6 - Math.sin(t * PI) * 0.17, mix(a[1], q[1], t)]; }; p.bar(h(f), h(g), 0.05, { col: C.roof, sides: 5 }); } });
	}
	/* flagstones laid in rings */
	function paving(S, b, r0, r1, rows, y, cols) { var T = S.T, die = S.dice('flags'), i, k; for (k = 0; k < rows; k++) { var a = mix(r0, r1, k / rows), z = mix(r0, r1, (k + 1) / rows) - 0.025, n = Math.max(6, Math.round(a * 6.2)), o = die(); for (i = 0; i < n; i++) b.add(B.wedge(T, a, z, (i + o) / n * TAU + 0.012 / Math.max(0.5, a), (i + 1 + o) / n * TAU - 0.012 / Math.max(0.5, a), 0.03, y), { col: cols[Math.floor(die() * cols.length)], rough: 0.01 }); } }

	/* ---------- a home ----------
	   The family house. The ground its front covers is as large as its value, at every date. The measuring pole beside it is as high as it is, and has a notch where its roof stood at each date on record.
	   The part of the pole, and of the house, under the gold line is the share of its value that is still owed; over it is theirs. The line is there only at a date whose debt is on record.
	   The trees are as old as the ownership, and say nothing about money. */
	KIND.home = {
		plan: function (t) {
			var P = {}, n = held(t.stops, 'n'), now = n[t.now] || 1, AT = [-0.42, FOOT, -0.32], YAW = 0.34, K = 2.34, H = 1.89, POLE = [2.72, FOOT, 0.72], owed = t.stops.map(function () { return null; }), place = setting(AT, YAW);
			t.parts.forEach(function (p) { if (KIT.role(p.id) === 'owed' && p.v) owed = p.v; });
			P.value = function (x, d) { var v = figure(n, x); if (d && d.w) v = mix(v, d.wn, d.w); return d && d.hid ? mix(v, now, d.hid) : v; };
			P.k = function (x, d) { return K * Math.sqrt(P.value(x, d) / now); }; P.high = function (x, d) { return H * P.k(x, d); };
			/* the share that is owed, from the ground up: it is not there between a date with a debt on record and one without, but comes up as the dial arrives */
			P.share = function (x, d) { var i = clamp(Math.floor(x), 0, n.length - 1), j = Math.min(n.length - 1, i + 1), f = x - i, a = owed[i], b = owed[j], v = mix(a || 0, b || 0, a === null && b !== null ? soft(f * 1.8 - 0.8) : f); return clamp(v / P.value(x, d), 0, 1) * (1 - (d ? d.hid : 0)); };
			P.level = function (x, d) { return FOOT + P.high(x, d) * P.share(x, d); }; P.notch = n.map(function (v, i) { return H * K * Math.sqrt(v / now); });
			P.form = { AT: AT, YAW: YAW, K: K, H: H, W: 1.96, POLE: POLE, place: place, type: 'house', o: { variant: 'a', country: 'UK', bare: true } };
			P.top = FOOT + H * K * Math.sqrt(most(n) / now) + 0.16; P.bound = bounds(P.top, 2.9); P.all = ['owed', 'own', 'pole'];
			P.keys = function (k) { return { owed: ['owed'], own: ['own'], rose: ['owed', 'own', 'pole'], in: ['owed', 'own'], whole: ['owed', 'own', 'pole'] }[k] || []; };
			P.anchor = function (k, x) {
				var h = P.high(x), s = P.share(x), l = FOOT + h * s; if (k === 'owed') return s ? { at: [0.35, FOOT + h * s * 0.5, 0.6], tip: [POLE[0] + 0.1, FOOT + h * s * 0.5, POLE[2]], r: 2.5 } : null;
				if (k === 'own') return { at: [0.35, s ? (l + FOOT + h) / 2 : FOOT + h * 0.5, 0.6], tip: [POLE[0] + 0.1, s ? (l + FOOT + h) / 2 : FOOT + h * 0.6, POLE[2]], r: s ? 2.5 : 3.1 }; return k === 'whole' || k === 'rose' || k === 'in' ? { at: [0, FOOT + h * 0.5, 0], tip: [POLE[0] + 0.1, FOOT + h * 0.9, POLE[2]], r: 3.2 } : null;
			};
			return P;
		},
		build: function (Q) {
			var T = Q.T, S = Q.S, C = Q.C, P = Q.plan, F = P.form, y = Yard(Q), home = y.group(F.AT, F.YAW, F.K), under = new T.Plane(new T.Vector3(0, -1, 0), 99), over = new T.Plane(new T.Vector3(0, 1, 0), 99), p, i, die = S.dice('home'), L0 = F.H * F.K * P.share(Q.tale.now), H0 = F.H * F.K;
			/* the same house twice, one cut off at the line and one begun there: they meet without a seam, and either can be lit alone */
			var low = y.thing('house', F.o, 'owed', home, [under]), high = y.thing('house', F.o, 'own', home, [over]);
			/* the gold line: a cord laid round the walls, at the height of what is owed */
			var cord = y.group([0, 0, 0], 0, 1, home), w = 1.02, z0 = -0.72, z1 = 0.78; y.open(); p = y.p; [[[-w, z1], [w, z1]], [[w, z1], [w, z0]], [[w, z0], [-w, z0]], [[-w, z0], [-w, z1]]].forEach(function (q) { p.bar([q[0][0], 0, q[0][1]], [q[1][0], 0, q[1][1]], 0.026, { col: C.gold, glow: true, sides: 6 }).ball(0.022, { at: [q[0][0], 0, q[0][1]], col: C.gold, glow: true, fine: 1 }); }); y.put('cord', 'body', cord);
			/* the pole: plain wood with a notch for each date; then a sleeve for what is owed, in stripes, and one for what is theirs */
			var pole = y.group(F.POLE, 0, 1), sleeve = function (key, h, go) { var g = y.group([0, 0, 0], 0, 1, pole); y.open(); go(y.p, h); y.put(key, key, g); return g; }; y.open(); p = y.p; p.drum(0.3, 0.26, 0.1, { col: C.stone, sides: 12 }).drum(0.055, 0.055, 1, { col: C.wall, sides: 8 }); var stem = y.put('pole', 'pole', pole);
			var so = sleeve('owed', L0 || 1, function (q, h) { var m = Math.max(4, Math.round(h / 0.24)); for (i = 0; i < m; i++) q.drum(0.115, 0.115, h / m, { at: [0, i * h / m, 0], col: i % 2 ? C.wash : C.line, sides: 10 }); }), sy = sleeve('own', H0 - L0, function (q, h) { q.drum(0.115, 0.115, h, { col: C.roof, top: C.roof.clone().lerp(C.lit, 0.4), sides: 10 }); });
			y.open(); y.p.drum(0.16, 0.16, 0.05, { col: C.gold, sides: 12, glow: true }).ball(0.1, { at: [0, 0.11, 0], col: C.gold, glow: true }); var cap = y.put('cap', 'pole', pole); y.open(); y.p.drum(0.17, 0.17, 0.06, { at: [0, -0.03, 0], col: C.gold, sides: 12, glow: true }); var ring = y.put('line', 'body', pole);
			y.open(); P.notch.forEach(function (h, j) { if (P.notch.indexOf(h) === j) y.p.box(0.3, 0.05, 0.05, { at: [-0.19, h - 0.025, 0.02], col: C.ink }); }); var notch = y.put('notches', 'pole', pole);
			/* the garden is as old as the ownership */
			var grows = garden(Q, y, die, F.place([0.2, 0, 0.9], F.K));
			return {
				set: function (x, d) {
					var k = P.k(x, d), h = P.high(x, d), s = P.share(x, d), l = h * s, m = Q.tale.stops.map(function (q) { return q.m; }), age = (figure(m, x) - m[0]) / Math.max(1, m[Q.tale.now] - m[0]), on = s > 0.004; home.scale.setScalar(k);
					under.constant = FOOT + l; over.constant = on ? -(FOOT + l) : 99; low.visible = on; cord.visible = ring.visible = so.visible = sy.visible = on; cord.position.y = l / k; ring.position.y = l; so.scale.y = Math.max(0.001, l / (L0 || 1)); sy.position.y = l; sy.scale.y = Math.max(0.001, (h - l) / (H0 - L0 || 1)); stem.children.forEach(function (c) { c.scale.y = 1; }); stem.scale.y = h; cap.position.y = h; notch.visible = d.hid < 0.5;
					age = clamp(mix(age, 1, d.hid), 0, 1.15); grows.forEach(function (q) { q.scale.setScalar(q.userData.k * mix(q.userData.from, 1, Math.pow(age, 0.7))); });
				},
				which: function (key, at, x, d) { if (key !== 'owed' && key !== 'own' && key !== 'pole') return null; if (P.share(x, d) < 0.004) return 'whole'; return at.y < P.level(x, d) ? 'owed' : 'own'; }
			};
		}
	};
	/* each thing that grows on its own foot, so that it can be young; a way of flags to the gate, a fence, a bench, a letter box */
	function garden(Q, y, die, door) {
		var T = Q.T, C = Q.C, G = Q.G, S = Q.S, list = [], r = HUB - 0.24, i, p = y.open([0, FOOT, 0]);
		function grow(name, at, k, from, make) { var node; make(y.open()); node = y.put(name, 'rest'); node.position.set(at[0], FOOT, at[1]); node.userData.k = k; node.userData.from = from; list.push(node); }
		for (i = 0; i < 5; i++) { var f = i / 4, x = mix(door[0], 0, soft(f)) + (i % 2 ? 0.05 : -0.05), zz = mix(door[2] + 0.35, HUB - 0.28, f); p.add(new T.CylinderGeometry(0.27, 0.28, 0.05, 7), { at: [x, 0.02, zz], turn: [0, i * 1.7, 0], scale: [1.12, 1, 0.74], col: C.wash.clone().lerp(C.sand, (i % 3) * 0.16) }); }
		B.fence(p, C, r, 0.17, 1.12, 0.46); B.fence(p, C, r, -0.17, -1.5, 0.46); [-1, 1].forEach(function (q) { p.box(0.13, 0.66, 0.13, { at: [q * 0.36, 0, HUB - 0.32], col: C.wash }).box(0.18, 0.05, 0.18, { at: [q * 0.36, 0.66, HUB - 0.32], col: C.roof }); });
		p.box(0.07, 0.5, 0.07, { at: [0.72, 0, 3.0], col: C.line }).box(0.22, 0.13, 0.32, { at: [0.72, 0.5, 3.0], col: C.roof }).add(new T.CylinderGeometry(0.11, 0.11, 0.32, 10, 1, false, 0, PI).rotateZ(PI / 2).rotateY(PI / 2), { at: [0.72, 0.63, 3.0], col: C.roof }).box(0.02, 0.18, 0.03, { at: [0.85, 0.57, 2.93], col: C.gold });
		bench(p.sub([-2.5, 0, 1.9], 0.7, 0.92), C); y.put('garden', 'rest');
		grow('apple tree', [-2.95, -0.9], 2.9, 0.36, function (a) { B.tree(a, C, die, 0.35, 13); }); grow('back tree', [1.95, -2.55], 3.3, 0.45, function (a) { B.tree(a, C, die, 0.7); }); grow('young tree', [3.0, -0.75], 1.7, 0.3, function (a) { B.tree(a, C, die, 0.9); }); grow('far tree', [-1.3, -3.0], 2.6, 0.45, function (a) { B.tree(a, C, die, 0.1); });
		[[-1.75, 2.25, 0.28], [-1.3, 2.55, 0.22], [1.55, 2.25, 0.27], [2.05, 1.95, 0.23], [-3.1, 0.75, 0.3], [-3.15, 0.1, 0.24]].forEach(function (q, j) { grow('bush ' + j, [q[0], q[1]], 1, 0.4, function (a) { B.bush(a, C, q[2], die); }); });
		return list;
	}

	/* ---------- a deposit ----------
	   A safe, and beside it what it holds. The gold ring on its dial closes as the term runs: it has gone as far round as the days have. The ten pale coins are what was put in; each quarter's interest is one
	   gold coin more, as thick as its share of the whole, on the same scale. Coins still to come are outlines. On the last day the ring is whole, and the door opens. */
	KIND.deposit = {
		plan: function (t) {
			var P = {}, n = held(t.stops, 'n'), N = n.length, all = n[N - 1] || 1, H = 4.3, FT = FOOT + 0.24, SAFE = [-1.02, FOOT + 0.12, -0.42], K = 1.94, YAW = 0.2, HEAP = [1.92, 0, 0.66], r = 0.66, place = setting(SAFE, YAW), day = t.stops.map(function (s) { return s.x === undefined ? s.m : s.x; });
			P.y = function (v) { return FT + v / all * H; }; P.at = n.map(P.y); P.count = N - 1; P.all = ['safe', 'paid', 'ghost']; n.forEach(function (_, i) { if (i < N - 1) P.all.push('c' + i); });
			P.full = function (x) { return clamp((figure(day, x) - day[0]) / (day[N - 1] - day[0] || 1), 0, 1); }; P.open = function (x) { return soft(clamp(x - (N - 2), 0, 1) * 1.55 - 0.55); };
			P.form = { H: H, FT: FT, SAFE: SAFE, K: K, YAW: YAW, HEAP: HEAP, r: r, place: place, type: 'fixed_deposit', HS: 1.87, W: 1.78, coins: 10 }; P.top = FT + H + 0.1; P.bound = bounds(P.top, 2.9);
			function done(x) { var l = [], i; for (i = 0; i < N - 1; i++) if (i < Math.round(x === undefined ? t.now : x)) l.push('c' + i); return l; }
			P.keys = function (k, x) { var i = /^i(\d+)$/.exec(k); if (i) return +i[1] < Math.round(x === undefined ? t.now : x) ? ['c' + i[1]] : ['c' + i[1], 'ghost']; return { in: ['paid'], grew: done(x), due: ['ghost'], gate: ['safe'], whole: ['paid', 'safe'].concat(done(x)) }[k] || []; };
			P.anchor = function (k, x) {
				var i = /^i(\d+)$/.exec(k), a = P.at[0], b = figure(P.at, x); function on(y) { return [HEAP[0] + r * 0.96, y, HEAP[2] + 0.1]; }
				if (i) { i = +i[1]; return { at: [HEAP[0], (P.at[i] + P.at[i + 1]) / 2, HEAP[2]], tip: on((P.at[i] + P.at[i + 1]) / 2), r: 1.25 }; } if (k === 'in') return { at: [HEAP[0], (FT + a) / 2, HEAP[2]], tip: on(mix(FT, a, 0.5)), r: 2.5 }; if (k === 'grew') return { at: [HEAP[0], (a + Math.max(b, a + 0.2)) / 2, HEAP[2]], tip: on((a + b) / 2), r: 1.4 };
				if (k === 'due') return { at: [HEAP[0], (b + P.at[N - 1]) / 2, HEAP[2]], tip: on((b + P.at[N - 1]) / 2), r: 1.5 }; if (k === 'gate') return { at: place([0, 0.95, 0.7], K), tip: place([-0.8, 1.2, 0.7], K), r: 2.2 }; if (k === 'whole') return { at: [0.5, FT + H * 0.45, 0], tip: on(b), r: 3.4 }; return null;
			};
			return P;
		},
		build: function (Q) {
			var T = Q.T, S = Q.S, C = Q.C, P = Q.plan, F = P.form, y = Yard(Q), N = P.count, p, i, k, die = S.dice('vault'), safe = y.group(F.SAFE, F.YAW, F.K), pin = [-0.69, 0.34, 0.7], eye = [0.02, 1.01, 0.89];
			/* the floor they stand on: two round steps, flagged */
			y.open(); p = y.p; p.drum(3.34, 3.3, 0.06, { at: [0, FOOT, 0], col: C.wash.clone().lerp(C.lit, 0.24), sides: 48 }); paving(S, y.b, 0.5, 3.2, 5, FOOT + 0.06, [C.wash, C.wash.clone().lerp(C.pale, 0.5), C.wash.clone().lerp(C.sand, 0.3)]); p.drum(0.5, 0.5, 0.09, { at: [0, FOOT, 0], col: C.wash, sides: 16 });
			p.drum(0.98, 0.94, 0.07, { at: [F.HEAP[0], FOOT + 0.08, F.HEAP[2]], col: C.stone, sides: 28 }).drum(0.88, 0.86, 0.09, { at: [F.HEAP[0], FOOT + 0.15, F.HEAP[2]], col: C.line, sides: 28 });
			rope(p.sub([0, FOOT + 0.08, 0]), C, [[-3.08, -0.4], [-2.85, -1.35], [-2.2, -2.2], [-1.3, -2.8], [-0.2, -3.05]]); rope(p.sub([0, FOOT + 0.08, 0]), C, [[3.1, -0.55], [2.75, -1.5], [2.05, -2.35], [1.1, -2.9]]); y.put('floor', 'rest');
			/* the safe, its door on its hinge, the arms of its dial on their pin */
			var sort = apart(S, function (c) { if (c.z < 0.7) return 'body'; return c.z > 0.88 && Math.hypot(c.x - eye[0], c.y - eye[1]) < 0.42 ? 'arms' : 'door'; }); window.Things.pour(S, sort, 'fixed_deposit', { variant: 'a', t: 0.85 }, {});
			var heaps = sort.heaps, door = y.group(pin, 0, 1, safe), leaf = y.group(pin.map(function (v) { return -v; }), 0, 1, door), hand = y.group(eye, 0, 1, leaf), arms = y.group(eye.map(function (v) { return -v; }), 0, 1, hand);
			/* behind the door it is warm */
			heaps.get('body').lit.add(new T.PlaneGeometry(1.36, 1.36), { at: [0, 0.99, -0.55], col: C.gold.clone().lerp(C.sand, 0.35) }); y.heap(heaps.get('body'), 'safe', 'safe', safe); if (heaps.has('door')) y.heap(heaps.get('door'), 'door', 'safe', leaf); if (heaps.has('arms')) y.heap(heaps.get('arms'), 'arms', 'safe', arms);
			/* the ring of gold, in thin slices from the top, round with the clock: as many are drawn as days have gone */
			var M = 144, tris = []; function c(r, a, z) { return [eye[0] + Math.sin(a) * r, eye[1] + Math.cos(a) * r, z]; }
			for (i = 0; i < M; i++) { var a0 = i / M * TAU, a1 = (i + 1) / M * TAU, z0 = 0.853, z1 = 0.895, A = c(0.335, a0, z1), E = c(0.475, a0, z1), D = c(0.475, a1, z1), J = c(0.335, a1, z1), e0 = c(0.475, a0, z0), e1 = c(0.475, a1, z0), j0 = c(0.335, a0, z0), j1 = c(0.335, a1, z0); tris.push([A, J, D], [A, D, E], [E, D, e1], [E, e1, e0], [J, A, j0], [J, j0, j1]); }
			y.open(); y.b.add(KIT.solid(T, tris), { col: C.gold, glow: true }); var ring = y.put('ring', 'safe', leaf), per = 18;
			/* what was put in: ten pale coins; then one of gold for each quarter, and the outline it has before it is there */
			var heap = y.group([F.HEAP[0], 0, F.HEAP[2]], 0, 1), base = y.group([0, F.FT, 0], 0, 1, heap), bh = P.at[0] - F.FT, one = bh / F.coins, pale = C.pale.clone().lerp(C.wash, 0.35), rim = C.lit.clone().lerp(C.roof, 0.2);
			function coin(q, r, h, col, edge, o) { var e = Math.min(0.03, h * 0.28); q.add(new T.LatheGeometry([[0.001, 0], [r - e, 0], [r, e], [r, h - e], [r - e, h], [0.001, h]].map(function (v) { return new T.Vector2(v[0], v[1]); }), 30), Object.assign({ col: edge, top: col }, o)); }
			y.open(); for (i = 0; i < F.coins; i++) { var off = [(die() - 0.5) * 0.05, i * one, (die() - 0.5) * 0.05]; coin(y.p.sub(off, die() * 6), F.r, one * 0.985, pale, i % 2 ? rim : rim.clone().lerp(pale, 0.3)); } y.put('put in', 'paid', base);
			var gold = C.gold.clone().lerp(S.c('cream'), 0.16), deep = C.gold.clone().lerp(S.c('c4'), S.night ? 0.3 : 0.42), coins = [], ghosts = [];
			for (k = 0; k < N; k++) {
				var h = P.at[k + 1] - P.at[k], j = (die() - 0.5) * 0.04; y.open(); coin(y.p.sub([j, 0, -j], 0), F.r, h * 0.97, gold, k % 2 ? deep : deep.clone().lerp(gold, 0.45)); if (k === N - 1) rupee(y.p.sub([0, h * 0.97, 0], 0, 0.42), deep); coins.push(y.put('coin ' + (k + 1), 'c' + k, heap));
				y.open(); p = y.p; for (i = 0; i < 24; i++) { var q0 = i / 24 * TAU, q1 = (i + 1) / 24 * TAU, rr = F.r + 0.015; p.bar([Math.sin(q0) * rr, h, Math.cos(q0) * rr], [Math.sin(q1) * rr, h, Math.cos(q1) * rr], 0.022, { col: S.night ? C.gold : C.roof, sides: 4 }); } p.add(new T.CylinderGeometry(F.r, F.r, h, 24, 1, true).translate(0, h / 2, 0), { col: C.wash, clear: true }); var g = y.put('to come ' + (k + 1), 'ghost', heap); g.position.y = P.at[k]; ghosts.push(g);
			}
			function rupee(q, col) { function bar(a, e, w) { q.box(Math.hypot(e[0] - a[0], e[1] - a[1]) + w * 0.4, 0.03, w, { at: [(a[0] + e[0]) / 2, 0, (a[1] + e[1]) / 2], turn: [0, -Math.atan2(e[1] - a[1], e[0] - a[0]), 0], col: col }); } bar([-0.5, -0.78], [0.5, -0.78], 0.17); bar([-0.5, -0.4], [0.5, -0.4], 0.17); [[-0.3, -0.78], [0.06, -0.72], [0.22, -0.4], [0.06, -0.08], [-0.45, 0]].forEach(function (v, n2, l) { if (n2) bar(l[n2 - 1], v, 0.17); }); bar([-0.4, 0.02], [0.3, 0.8], 0.17); }
			var mark = y.group([0, 0, 0], 0, 1, heap); y.open([0, 0, 0], 0, 0.42); rupee(y.p, rim.clone().lerp(C.line, 0.4)); var mPale = y.put('sign', 'paid', mark); y.open([0, 0, 0], 0, 0.42); rupee(y.p, deep); var mGold = y.put('sign of gold', 'body', mark);
			var film = Q.G.skin('ghost')[2]; film.opacity = S.night ? 0.16 : 0.3; film.depthWrite = false; ghosts.forEach(function (q) { q.traverse(function (m) { m.castShadow = false; }); });
			return {
				set: function (x, d) {
					var hid = d.hid, open = P.open(x), i, top = P.at[0], full = P.full(x), bare = hid > 0.5; door.rotation.y = -open * 1.86; hand.rotation.z = -TAU * full - open * 1.1; ring.children.forEach(function (m) { m.geometry.setDrawRange(0, Math.round(full * M) * per); }); ring.visible = full > 0.004; base.scale.y = mix(1, F.H * 0.9 / bh, hid);
					for (i = 0; i < N; i++) { var f = clamp(x - i, 0, 1), e = clamp((f - 0.12) / 0.8, 0, 1), fall = 1 - e * e; coins[i].visible = f > 0.12 && !bare; coins[i].position.y = P.at[i] + fall * 2.1; ghosts[i].visible = f < 0.9 && !bare; if (f > 0.9) top = P.at[i + 1]; }
					mark.position.y = bare ? F.FT + bh * base.scale.y : top; mGold.visible = !bare && top > P.at[0]; mPale.visible = !mGold.visible;
				},
				which: function (key) { return key === 'paid' ? 'in' : key === 'safe' ? 'gate' : /^c\d+$/.test(key) ? 'i' + key.slice(1) : null; }
			};
		}
	};

	/* ---------- an account ----------
	   Its market hall. The ground its front covers is as large as the balance, at each of the balances on record. From the ridge down, the green is the share of it that is gain; where it was worth less than had
	   gone in there is no green. It has a stall for each holding of today. The stones of the rim are the payments in, and a dark gap the one that came out. */
	KIND.account = {
		plan: function (t) {
			var P = {}, n = held(t.stops, 'n'), put = held(t.stops, 'put'), now = n[t.now] || 1, inside = KIT.section(t.rec, 'inside'), AT = [-0.3, FOOT + 0.05, -0.35], YAW = 0.26, K = 1.9, H = 1.62, place = setting(AT, YAW);
			P.holds = inside && inside.rows ? inside.rows.length : 0; P.all = ['gold', 'green'];
			P.value = function (x, d) { var v = figure(n, x); if (d && d.w) v = mix(v, d.wn, d.w); return mix(v, now, d ? d.hid : 0); }; P.put = function (x) { return figure(put, x); };
			P.k = function (x, d) { return K * Math.sqrt(P.value(x, d) / most(n)); }; P.share = function (x, d) { var v = P.value(x, d); return clamp((v - P.put(x)) / v, 0, 1) * (d ? 1 - d.hid : 1); }; P.level = function (x, d) { return AT[1] + H * (1 - P.share(x, d)) * P.k(x, d); };
			P.form = { AT: AT, YAW: YAW, K: K, H: H, HS: 2.26, W: 2.8, place: place, type: 'investment_account' }; P.top = AT[1] + 2.2 * K; P.bound = bounds(P.top, 1.6);
			P.keys = function (k) { return { in: ['gold'], grew: ['green'], whole: ['gold', 'green'] }[k] || []; };
			/* where the roof is at a height, on its right */
			function edge(y, k) { var a = clamp((y - 0.86) / 0.76, 0, 0.99); return place([(y < 0.86 ? 1.25 : 1.19 * Math.sqrt(1 - a * a)) + 0.2, y, 0.66], k); }
			P.anchor = function (k, x) { var s = P.k(x), g = P.share(x), m = H * (1 - g / 2); if (k === 'in') return { at: place([0, H * (1 - g) * 0.5, 0.5], s), tip: edge(H * (1 - g) * 0.36, s), r: Math.max(1.3, 1.5 * s) }; if (k === 'grew') return { at: place([0, m, 0.3], s), tip: edge(m, s), r: Math.max(1, 1.15 * s) }; if (k === 'whole') return { at: place([0, 1, 0], s), tip: edge(1.1, s), r: 3 }; return null; };
			return P;
		},
		build: function (Q) {
			var T = Q.T, S = Q.S, C = Q.C, P = Q.plan, F = P.form, y = Yard(Q), die = S.dice('square'), hall = y.group(F.AT, F.YAW, F.K), under = new T.Plane(new T.Vector3(0, -1, 0), 99), over = new T.Plane(new T.Vector3(0, 1, 0), 99), p, o = { n: P.holds || undefined };
			/* MA-503's second picture of an account, the market hall: it can grow, and it has a stall for each holding. The hall twice, as it is and all in green: one cut off at the level and one begun there */
			y.thing('investment_account', Object.assign({ variant: 'b', up: 0 }, o), 'gold', hall, [under]); var green = y.thing('investment_account', Object.assign({ variant: 'b', up: 1 }, o), 'green', hall, [over]);
			/* the square it stands on */
			y.open(); p = y.p; p.drum(3.36, 3.32, 0.05, { at: [0, FOOT, 0], col: C.wash.clone().lerp(C.sand, 0.5), sides: 48 }); paving(S, y.b, 0.2, 3.26, 6, FOOT + 0.025, [C.wash, C.wash.clone().lerp(C.sand, 0.45), C.wall, C.wash.clone().lerp(C.pale, 0.6)]);
			[[-3.0, 1.35], [3.05, 1.15], [-2.7, -1.75], [2.6, -2.0], [0.2, -3.1]].forEach(function (q, j) { tub(p.sub([q[0], FOOT + 0.05, q[1]], 0, j > 1 ? 1.25 : 1), C, 1.15, die); });
			[-1, 1].forEach(function (s) { B.MARK.lamp(p.sub([s * 1.5, FOOT + 0.05, 2.92], 0, 1.15), C); });
			/* a handcart of fruit, crates, a board with today's fare, a bench */
			var c = p.sub([2.25, FOOT + 0.05, 2.15], -0.5, 0.92); c.box(1.0, 0.26, 0.6, { at: [0, 0.34, 0], col: C.roof }).box(1.08, 0.06, 0.68, { at: [0, 0.58, 0], col: C.wall }); [-0.34, 0.34].forEach(function (z) { c.add(new T.TorusGeometry(0.25, 0.045, 6, 14), { at: [-0.22, 0.27, z + (z > 0 ? 0.03 : -0.03)], col: C.line }).box(0.44, 0.04, 0.04, { at: [-0.22, 0.25, z], col: C.line }).box(0.04, 0.44, 0.04, { at: [-0.22, 0.05, z], col: C.line }); c.bar([0.45, 0.5, z * 0.8], [1.0, 0.66, z * 0.8], 0.05, { col: C.wall }); }); for (var i = 0; i < 15; i++) c.ball(0.105, { at: [-0.4 + (i % 5) * 0.2, 0.68 + (i > 9 ? 0.09 : 0), -0.18 + Math.floor(i / 5) % 3 * 0.18], fine: 1, col: i % 3 ? C.gold : S.c('leaf'), top: C.wall });
			crate(p.sub([-2.3, FOOT + 0.05, 2.15], 0.5), C, C.gold); crate(p.sub([-1.85, FOOT + 0.05, 2.55], 0.35), C, S.c('leaf')); crate(p.sub([-2.28, FOOT + 0.35, 2.17], 0.62, 0.9), C, S.c('leaf', 'lit')); bench(p.sub([-2.95, FOOT + 0.05, 0.35], 1.25, 0.9), C); y.put('square', 'rest');
			return {
				set: function (x, d) { var s = P.share(x, d), l = P.level(x, d), on = s > 0.0005; hall.scale.setScalar(P.k(x, d)); under.constant = on ? l : 99; over.constant = -l; green.visible = on; },
				which: function (key, at, x, d) { return key === 'green' ? 'grew' : key === 'gold' ? 'in' : null; }
			};
		}
	};

	/* ---------- one figure ----------
	   Money that can be spent today, known on one day only: the branch of its bank, with the coin of its money over the door. No size here is an amount, for there is no second figure to stand it against.
	   The coin comes down into its place as the page opens, and again when the bank is pressed. Nothing turns with the finger but the light: the sun goes over, and the shadows go with it. */
	KIND.savings = {
		plan: function () {
			var P = {}, AT = [0, FOOT + 0.06, -0.5], YAW = 0.24, K = 1.98, place = setting(AT, YAW); P.form = { AT: AT, YAW: YAW, K: K, HS: 2.3, W: 2.62, place: place, type: 'savings_account', o: { variant: 'a', country: 'IN', form: 'temple' } }; P.top = AT[1] + 2.3 * K; P.all = ['bank']; P.bound = bounds(P.top, 1.2);
			P.keys = function (k) { return k === 'whole' ? ['bank'] : []; }; P.anchor = function (k) { return k === 'whole' ? { at: place([0, 1.1, 0], K), tip: place([0.9, 1.7, 0.6], K), r: 3 } : null; }; return P;
		},
		build: function (Q) {
			var S = Q.S, C = Q.C, P = Q.plan, F = P.form, y = Yard(Q), die = S.dice('forecourt'), bank = y.group(F.AT, F.YAW, F.K), p, i;
			var sort = apart(S, function (c) { return c.z > 0.62 && Math.abs(c.x) < 0.3 && c.y > 1.5 && c.y < 1.9 ? 'coin' : 'bank'; }); window.Things.pour(S, sort, 'savings_account', F.o, {}); y.heap(sort.heaps.get('bank'), 'bank', 'bank', bank); var coin = sort.heaps.has('coin') ? y.heap(sort.heaps.get('coin'), 'coin', 'bank', bank) : null;
			/* the forecourt: flags, a way to the steps, lamps, clipped trees in tubs, a bench, a post box */
			y.open(); p = y.p; p.drum(3.36, 3.32, 0.05, { at: [0, FOOT, 0], col: C.wash.clone().lerp(C.pale, 0.5), sides: 48 }); paving(S, y.b, 0.3, 3.26, 5, FOOT + 0.025, [C.wash, C.wash.clone().lerp(C.sand, 0.4), C.wall, C.wash.clone().lerp(C.pale, 0.7)]);
			[-1, 1].forEach(function (s) { B.MARK.lamp(p.sub([s * 1.28, FOOT + 0.05, 2.72], 0, 1.25), C); tub(p.sub([s * 3.02, FOOT + 0.05, 0.75], 0, 1.25), C, 1.3, die); tub(p.sub([s * 2.55, FOOT + 0.05, -2.05], 0, 1.5), C, 1.4, die); }); bench(p.sub([-2.45, FOOT + 0.05, 2.05], 0.75), C);
			var b = p.sub([2.35, FOOT + 0.05, 2.0], -0.6); b.drum(0.27, 0.27, 0.08, { col: C.line, sides: 14 }).drum(0.22, 0.22, 0.82, { at: [0, 0.08, 0], col: S.c('c1'), sides: 14 }).drum(0.26, 0.26, 0.07, { at: [0, 0.9, 0], col: S.c('c1', 'deep'), sides: 14 }).add(new S.T.SphereGeometry(0.235, 14, 6, 0, TAU, 0, PI / 2), { at: [0, 0.96, 0], scale: [1, 0.62, 1], col: S.c('c1'), soft: true }).box(0.24, 0.05, 0.06, { at: [0, 0.74, 0.205], col: C.ink }).box(0.2, 0.15, 0.04, { at: [0, 0.5, 0.21], col: C.wall });
			for (i = 0; i < 20; i++) { var a = i / 20 * TAU + 0.16; if (Math.cos(a) > 0.86) continue; B.bush(p.sub([Math.sin(a) * 3.52, FOOT, Math.cos(a) * 3.52]), C, 0.17, die); } y.put('forecourt', 'rest');
			return { set: function (x, d) { if (!coin) return; var e = d.drop === undefined ? 1 : d.drop, f = clamp(e / 0.62, 0, 1), hop = e > 0.62 ? Math.sin((e - 0.62) / 0.38 * PI) * 0.09 : 0; coin.position.y = (1 - f * f) * 1.35 + hop; coin.position.z = (1 - f) * 0.3; }, which: function (key) { return key === 'bank' ? 'whole' : null; } };
		}
	};
})();
