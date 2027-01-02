/* MA-503: the pictures, one for each type of record. A lane adds its own: Things.add(type, 'a', { say, draw, low, flat }).
   draw(p, C, o)  builds the thing in the place p (Pic.Place): its foot in the middle at y = 0, its front to +z, about 2 units wide or high, whichever is more. C is Pic.Paint(S, tone). Nothing is returned.
                  o.still: how the record stands, all of it optional: full (0..1 through its term), up, down (shares of it that rose or fell), lock, soon, built, country ('UK', 'IN'), form, n (holdings inside), o.S, o.die (the same scatter each time), o.hidden
   low(p, C, o)   the same thing in under 120 triangles, for a crowd; left out, draw is used
   flat(f, o)     the flat twin, drawn with kit/pen.js
   Things.draw(S, type, o) -> { node, w, h, d, face, y0 }   the thing alone, on nothing. face is the area its front covers, in square units: measured here, never typed in
   Things.pour(S, b, type, o, { at, turn, k, low }) -> the same sizes, poured into a builder that many things share; k scales it, its foot stands on `at`
   Things.fit(type, o, area) -> the k at which its front covers `area`: how a thing's size is true to its amount, whatever its shape */
(function () {
	'use strict';
	var all = new Map(), sizes = new Map(), shown = new Map(), Pic = window.Pic, N = 96;
	var TONE = new Map(); [['c1', 'house flat villa plot building'], ['c2', 'workplace_pension sipp nps mortgage'], ['c4', 'share mutual_fund oeic etf commodity investment_account car_loan'], ['c5', 'fixed_deposit fixed_saver mis kvp ppf life_policy ulip rent_deposit home_loan home_loan_building'], ['c3', 'savings_account cash personal_loan'], ['c1', 'bnpl'], ['navy', 'credit_card'], ['stone', 'other_loan']].forEach(function (q) { q[1].split(' ').forEach(function (t) { TONE.set(t, q[0]); }); });
	var T = (window.Things = {});
	T.add = function (type, id, maker) { if (!all.has(type)) all.set(type, new Map()); all.get(type).set(id, maker); return T; };
	T.types = function () { return Array.from(TONE.keys()); };
	T.variants = function (type) { return all.has(type) ? Array.from(all.get(type).keys()) : []; };
	T.tone = function (type) { return TONE.get(type) || 'stone'; };
	/* which of two pictures is on show; the page he picks from sets it */
	T.show = function (type, id) { shown.set(type, id); return T; };
	T.of = function (type, id) { var v = all.get(type); if (!v) return null; return v.get(id || shown.get(type)) || v.get('a') || v.values().next().value; };
	T.say = function (type, id) { var t = T.of(type, id); return t ? t.say : ''; };
	function key(type, o) { return [type, o.variant || shown.get(type) || 'a', o.country || '', o.form || '', o.built === false ? 'raw' : '', o.low ? 'low' : ''].join('|'); }
	function make(S, b, type, o, m) {
		var t = T.of(type, o.variant); if (!t) throw new Error('no picture yet for ' + type);
		var tone = o.tone || T.tone(type), C = Pic.Paint(S, tone === 'navy' ? (S.night ? '#40598C' : '#1C2E4D') : tone), p = Pic.Place(S, b, m), more = Object.assign({}, o, { S: S, die: S.dice(type + '|' + (o.id || '')) });
		(o.low && t.low ? t.low : t.draw)(p, C, more);
	}
	/* the sizes of a thing and the area of its front, from its own triangles seen from the front on a grid */
	function measure(S, type, o) {
		var k = key(type, o); if (sizes.has(k)) return sizes.get(k);
		var X = S.T, b = S.build(), g, box = new X.Box3(), v = new X.Vector3(), tri = []; b.lit = S.build();
		make(S, b, type, Object.assign({}, o, { up: o.up === undefined ? undefined : 0.3, full: o.full === undefined || o.full === null ? o.full : 0.5 }));
		[b.done('m'), b.lit.done('l')].forEach(function (group) { group.children.forEach(function (m) { var a = m.geometry.attributes.position, i; for (i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i); box.expandByPoint(v); tri.push(v.x, v.y); } m.geometry.dispose(); }); });
		var w = box.max.x - box.min.x || 1, h = box.max.y - box.min.y || 1, grid = new Uint8Array(N * N), n = 0, i, x, y;
		for (i = 0; i < tri.length; i += 6) {
			var ax = (tri[i] - box.min.x) / w * N, ay = (tri[i + 1] - box.min.y) / h * N, bx = (tri[i + 2] - box.min.x) / w * N, by = (tri[i + 3] - box.min.y) / h * N, cx = (tri[i + 4] - box.min.x) / w * N, cy = (tri[i + 5] - box.min.y) / h * N, area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax); if (Math.abs(area) < 0.01) continue;
			for (y = Math.max(0, Math.floor(Math.min(ay, by, cy))); y < Math.min(N, Math.ceil(Math.max(ay, by, cy))); y++) for (x = Math.max(0, Math.floor(Math.min(ax, bx, cx))); x < Math.min(N, Math.ceil(Math.max(ax, bx, cx))); x++) {
				if (grid[y * N + x]) continue; var px = x + 0.5, py = y + 0.5, s = ((bx - ax) * (py - ay) - (by - ay) * (px - ax)) / area, t = ((cx - bx) * (py - by) - (cy - by) * (px - bx)) / area, u = ((ax - cx) * (py - cy) - (ay - cy) * (px - cx)) / area; if (s >= 0 && t >= 0 && u >= 0) { grid[y * N + x] = 1; n++; }
			}
		}
		g = { w: w, h: box.max.y, d: box.max.z - box.min.z, y0: box.min.y, x0: box.min.x, x1: box.max.x, z0: box.min.z, z1: box.max.z, face: n / (N * N) * w * h, tris: tri.length / 6 }; sizes.set(k, g); return g;
	}
	T.size = function (S, type, o) { return measure(S, type, o || {}); };
	T.fit = function (S, type, o, area) { return Math.sqrt(area / measure(S, type, o || {}).face); };
	T.pour = function (S, b, type, o, at) {
		at = at || {}; o = Object.assign({}, o, at.low ? { low: true } : null); var X = S.T, k = at.k || 1, q = at.at || [0, 0, 0], m = new X.Matrix4().compose(new X.Vector3(q[0], q[1], q[2]), new X.Quaternion().setFromEuler(new X.Euler(0, at.turn || 0, 0)), new X.Vector3(k, k, k));
		if (!b.lit) b.lit = S.build(); make(S, b, type, o, m); var g = measure(S, type, o); return { w: g.w * k, h: g.h * k, d: g.d * k, face: g.face * k * k };
	};
	/* a builder's meshes, the part that is always lit (a screen, a sky in a door) with them */
	T.done = function (S, b, name) { var node = b.done(name), lit = b.lit && b.lit.done('lit'); if (lit && lit.children.length) { lit.traverse(function (m) { if (m.isMesh) { m.material = S.skins[1]; m.castShadow = m.receiveShadow = false; } }); node.add(lit); } return node; };
	T.draw = function (S, type, o) { o = o || {}; var b = S.build(); b.lit = S.build(); make(S, b, type, o); var g = measure(S, type, o); return Object.assign({ node: T.done(S, b, type) }, g); };
	/* the thing on a small island of its own, as a debt's are: for a record's page, a card, the gallery. r is how far across it is */
	T.isle = function (S, type, o) {
		o = o || {}; var R = o.r || 3, tone = o.tone || T.tone(type), real = tone === 'navy' ? (S.night ? '#40598C' : '#1C2E4D') : tone, I = window.Models.isle(S, { tone: real, r: R, seed: 'thing ' + type, bare: true }), node = new S.T.Group(), b = S.build(), g = measure(S, type, o), k = Math.min(R * 1.5 / g.w, R * 1.55 / g.h, R * 1.3 / g.d); b.lit = S.build();
		node.add(I.node); make(S, b, type, o, new S.T.Matrix4().compose(new S.T.Vector3(-(g.x0 + g.x1) / 2 * k, 0, -(g.z0 + g.z1) / 2 * k), new S.T.Quaternion(), new S.T.Vector3(k, k, k))); node.add(T.done(S, b, type));
		return { node: node, top: g.h * k, hook: I.hooks[0], r: R, k: k };
	};
})();
