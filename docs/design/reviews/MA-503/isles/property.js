/* MA-503: Property with homes that are what they are. Replaces Models.property of MA-497's 3a/land.js and keeps its contract: (S, { recs, r, tone, seed }) -> { node, things, isle, r, hooks },
   the same way of finding each home its place, the trees, the bushes. What changed: a home's form and country come from its record (rec.type, else window.TYPES, else a house), and its size is the
   area its front covers, true to its amount whatever its form (Things.fit). The garden and the ground stay when a home is lifted. Past 40 the small ones are poured into one bed. */
(function () {
	'use strict';
	var Models = window.Models, Things = window.Things, Pic = window.Pic, PI = Math.PI, TAU = PI * 2, FORMS = ['house', 'flat', 'villa', 'plot', 'building'];
	function facts(rec) {
		var k = (window.TYPES && window.TYPES.get(String(rec.id))) || {}, type = rec.type || k.type, pic = rec.pic || {}, full = rec.full;
		if (FORMS.indexOf(type) < 0) type = FORMS.indexOf(rec.form) >= 0 ? rec.form : 'house'; if (rec.built === false) type = 'building';
		/* a home being built: its walls are as far up as its loan has been drawn */
		if (type === 'building' && (full === undefined || full === null) && pic.kind === 'floors' && typeof pic.share === 'number') full = pic.share;
		return { type: type, o: { country: rec.country || k.country || 'UK', full: full === undefined ? null : full } };
	}
	function tree(p, C, h, die, tint) {
		var a = C.tone.clone().lerp(C.line, 0.3).lerp(C.tone, tint), c = tint < 0.5 ? C.tone.clone().lerp(C.lit, 0.45 + tint) : C.lit.clone().lerp(C.pale, tint * 0.4); p = p.sub([0, 0, 0], die() * 6, h / 3);
		p.drum(0.16, 0.09, 1.5, { col: C.line, sides: 6 }).bar([0, 0.95, 0], [0.42, 1.6, 0.1], 0.09, { col: C.line }).bar([0, 0.8, 0], [-0.4, 1.5, -0.06], 0.08, { col: C.line });
		[[0, 2.15, 0, 0.8], [0.62, 1.78, 0.12, 0.52], [-0.6, 1.72, 0.06, 0.56], [0.08, 1.7, -0.52, 0.5], [0.05, 1.68, 0.5, 0.46]].forEach(function (q) { p.ball(q[3] * (0.94 + die() * 0.14), { at: [q[0], q[1], q[2]], turn: [die() * 3, die() * 3, 0], scale: [1, 0.88, 1], col: a, top: c, rough: 0.04 }); });
	}

	Models.property = function (S, o) {
		var T = S.T, tone = o.tone || 'c1', recs = o.recs || [], r = o.r || 5, die = S.dice('property ' + (o.seed || 'home')), I = Models.isle(S, { tone: tone, r: r, seed: o.seed || 'home' }), C = Pic.Paint(S, tone), node = new T.Group(), things = {}, g = S.build(), land = Pic.Place(S, g), many = recs.length > 40, FULL = many ? 1 : recs.length > 9 ? 4 : 9, bed = null, laid = [], want = 0, tall = 0, unit;
		node.name = 'property'; node.add(I.node);
		/* what each is, and how large with its front covering one square: then one scale for all, so that together they take their share of the land and none stands too tall */
		var list = recs.map(function (rec, i) {
			var q = facts(rec), m = Things.size(S, q.type, q.o), a = Math.max(rec.size, 0.02); q.full = i < FULL; q.k1 = a * Things.fit(S, q.type, q.o, 1); q.m = m; want += q.k1 * q.k1 * (m.w * 1.12) * (m.d * 1.15); tall = Math.max(tall, q.k1 * m.h, q.k1 * m.w * 0.92); return q;
		});
		unit = Math.min(Math.sqrt((recs.length > 9 ? 0.36 : recs.length > 1 ? 0.46 : 0.4) * PI * r * r / (want || 1)), 1.28 * r / (tall || 1));
		list.forEach(function (q) { q.k = q.k1 * unit; q.w = q.m.w * q.k * 1.08; q.d = q.m.d * q.k * 1.1; q.h = q.m.h * q.k; q.cx = (q.m.x0 + q.m.x1) / 2 * q.k; q.cz = (q.m.z0 + q.m.z1) / 2 * q.k; });
		/* the first is a little left of the middle; each next one looks for the place where, seen from the front and from a little to either side, it hides least and is hidden least */
		var LOOK = [[0, 1], [-0.42, 0.6], [0.42, 0.6]].map(function (q) { return [Math.cos(q[0]), Math.sin(q[0]), q[1]]; });
		function place(w, d, h, first, loose) {
			var best = null, i, j; if (first) { for (i = recs.length > 1 ? 1 : 0; i > 0; i -= 0.1) if ([[-1, -1], [1, -1], [1, 1], [-1, 1]].every(function (c) { return I.inside(-0.28 * r * i + c[0] * w / 2 * 0.86, -0.06 * r * i + c[1] * d / 2 * 0.9, 0.05 * r); })) break; return { x: -0.28 * r * Math.max(0, i), z: -0.06 * r * Math.max(0, i) }; }
			for (i = 0; i < 17; i++) for (j = 0; j < 40; j++) {
				var a = (j + (i % 2) / 2) / 40 * TAU, l = (0.1 + i * 0.055) * r, x = Math.cos(a) * l, z = Math.sin(a) * l, bad = 0; [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (c) { if (!I.inside(x + c[0] * w / 2 * 0.95, z + c[1] * d / 2 * 0.95, 0.045 * r)) bad += 14; });
				/* at most one corner over the rim; more only when there is no other place */
				if (bad > (loose ? 45 : 15)) continue;
				laid.forEach(function (q, nth) {
					var ox = (w + q.w) / 2 - Math.abs(x - q.x), oz = (d + q.d) / 2 - Math.abs(z - q.z); if (ox > 0 && oz > 0) bad += 3 + 30 * ox * oz / (w * d);
					LOOK.forEach(function (e) {
						var gap = (z - q.z) * e[0] + (x - q.x) * e[1], side = Math.min((w + q.w) / 2 - Math.abs((x - q.x) * e[0] - (z - q.z) * e[1]), w, q.w); if (side <= 0) return;
						if (gap > 0) bad += e[2] * 5 * side * Math.max(0, h - gap * 0.36) / (q.w * q.h) * Math.max(1, q.w / w * 0.5) * (nth ? 1 : 5); else { var gone = side * Math.max(0, Math.min(h, q.h + gap * 0.36)) / (w * h); bad += e[2] * 80 * gone * gone; }
					});
				});
				bad += 0.25 * l / r + 2.2 * z / r * h / r + die() * 0.02; if (!best || bad < best.bad) best = { x: x, z: z, bad: bad };
			} return best || (loose ? { x: 0, z: 0 } : place(w, d, h, false, true));
		}
		/* where each goes: once in turn, then the few are each tried again with the others in place, so that a later one can settle them better */
		list.forEach(function (q, i) { var at = place(q.w, q.d, q.h, i === 0); q.x = at.x; q.z = at.z; laid.push(q); if (!i) laid.push({ x: at.x, z: at.z + q.d / 2 + 0.3 * q.w / 2, w: q.w * 0.66, d: q.w * 0.3, h: 0.16 * q.h, way: true }); });
		if (recs.length < 41) [1, 2, 3].forEach(function () { list.forEach(function (q, i) { if (!i) return; var j = laid.indexOf(q); laid.splice(j, 1); var at = place(q.w, q.d, q.h); q.x = at.x; q.z = at.z; laid.splice(j, 0, q); }); });
		recs.forEach(function (rec, i) {
			var q = list[i], id = rec.id === undefined ? i : rec.id, mine = S.dice(q.type + id), turn = i ? (mine() - 0.5) * 0.16 : 0, x = q.x - q.cx, z = q.z - q.cz, b, n, yard, e, X, Z, more = Object.assign({ tone: tone, id: String(id), hidden: o.hidden, speck: recs.length > 100 }, q.o), M = new T.Matrix4().compose(new T.Vector3(x, 0, z), new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), turn), new T.Vector3(1, 1, 1));
			yard = Pic.Place(S, g, M); X = q.w / 2; Z = q.d / 2; e = Math.min(X, Z) * 0.22;
			if (q.full && (q.type === 'flat' || q.type === 'building')) yard.sub([q.cx, 0, q.cz]).lay([[-X + e, -Z], [X - e, -Z], [X, -Z + e], [X, Z - e], [X - e, Z], [-X + e, Z], [-X, Z - e], [-X, -Z + e]], 0.02 * r / 5, { col: C.pale.clone().lerp(C.lit, 0.42) });
			if (many && !q.full) { bed = bed || S.build(); Things.pour(S, bed, q.type, more, { at: [x, 0, z], turn: turn, k: q.k, low: true }); things[id] = { at: [q.x, 0, q.z], h: q.h, r: q.w / 2, node: null, bed: true, form: q.type }; return; }
			b = S.build(); Things.pour(S, b, q.type, Object.assign(more, { bare: true }), { k: q.k, low: !q.full }); n = Things.done(S, b, q.type); n.position.set(x, 0, z); n.rotation.y = turn; node.add(n);
			if (q.full) window.Homes.garden(q.type, yard.sub([0, 0, 0], 0, q.k), C, Object.assign({}, more, { S: S, die: mine })); things[id] = { at: [q.x, 0, q.z], h: q.h, r: q.w / 2, node: n, form: q.type };
		});
		/* trees where there is room, the tallest first: behind and beside, and never in front of a home. Good places are tried before chance ones */
		var left = recs.length > 100 ? 0 : recs.length > 40 ? 2 : recs.length > 9 ? 3 : 6, tries = 0, GOOD = [[-0.73, -0.42, 0.82], [0.3, -0.7, 0.8], [0.1, -0.8, 0.66], [0.78, -0.3, 0.56], [-0.42, -0.72, 0.9], [0.62, -0.58, 0.62], [0.82, 0.16, 0.42], [0.7, 0.48, 0.34], [-0.8, 0.34, 0.36], [-0.62, 0.6, 0.28]];
		while (left && tries < 260) {
			var q0 = GOOD[tries++], a = PI + die() * PI + (die() - 0.5) * 1.5, l = (0.5 + die() * 0.38) * r, x = q0 ? q0[0] * r : Math.cos(a) * l, z = q0 ? q0[1] * r : Math.sin(a) * l, h = (q0 ? q0[2] : 0.32 + die() * 0.2) * r, w = h * 0.36;
			if (!I.inside(x, z, w * 0.4) || laid.some(function (q) { var dx = Math.abs(x - q.x), dz = z - q.z; return q.tree ? Math.hypot(dx, dz) < (w + q.w) * 0.8 : (dx < q.w * 0.4 + w * 0.7 && Math.abs(dz) < q.d * 0.4 + w * 0.7) || (dz > 0 && dx < q.w * 0.42 + w * 0.6); })) continue;
			tree(land.sub([x, 0, z]), C, h, die, left % 2 ? die() * 0.45 : 0.55 + die() * 0.45); laid.push({ x: x, z: z, w: w, d: w, h: h, tree: true }); left--;
		}
		for (tries = 0; tries < 7; tries++) { var ba = die() * TAU, bl = I.edge(ba) * (0.8 + die() * 0.07), bx = Math.cos(ba) * bl, bz = Math.sin(ba) * bl, bw = (0.025 + die() * 0.03) * r; if (!laid.some(function (q) { return Math.abs(bx - q.x) < q.w / 2 + bw && Math.abs(bz - q.z) < q.d / 2 + bw; })) land.sub([bx, 0, bz]).ball(bw, { at: [0, bw * 0.5, 0], scale: [1.15, 0.8, 1], col: C.tone, top: C.lit, rough: 0.05 }); }
		node.add(g.done('garden')); if (bed) { bed = Things.done(S, bed, 'bed'); node.add(bed); Object.keys(things).forEach(function (k) { if (things[k].bed) things[k].node = bed; }); }
		/* the headroom today's island has: the camera frames an island by its highest point, and it must stand exactly where it stands today. Nothing is drawn here */
		var room = new T.Object3D(); room.name = 'room'; room.geometry = new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(new Float32Array([0, (recs.length > 1 && recs.every(function (q) { return q.size === 1; }) ? 6.51 : 4.98) * r / 5, 0]), 3)); node.add(room);
		return { node: node, things: things, isle: I, r: r, hooks: I.hooks };
	};
})();
