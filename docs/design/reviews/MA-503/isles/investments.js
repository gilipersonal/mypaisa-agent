/* MA-503, the Investments island: a small financial quarter inside its old wall. Replaces MA-497 3a's Models.investments and keeps its whole contract (head of 3a/grown.js, "Models" in MA-497/kit/blend.md):
   Models.investments(S, { recs, r, tone, seed }) -> { node, things, isle, unit }. The arrangement is the garden's: the largest at the back at the end of the walk, each row before it lower, sides filled in turn.
   What stood in beds of earth now stands on pavements; the ground between is street. Each record is drawn by things/investments.js at the size its amount gives it: the area its front covers, whatever its shape. */
(function () {
	'use strict';
	var Models = window.Models = window.Models || {}, Things = window.Things, Pic = window.Pic, PI = Math.PI, OWN = 40, FACE = 0.76;
	var HERE = ['share', 'mutual_fund', 'oeic', 'etf', 'commodity', 'investment_account'], FORMS = ['', 'step', 'round', 'wedge', 'twin'];

	/* a long low thing (a pavement, a wall, a street) between two lines of [x, z] corners, from y0 up to y1 */
	function strip(T, A, B, y0, y1) {
		var list = [], n = A.length, i; function p(q, y) { return [q[0], y, q[1]]; } function off(a, b) { return [a[0] - b[0], 0, a[1] - b[1]]; }
		function tri(a, b, c, out) { var ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2], d = (uy * vz - uz * vy) * out[0] + (uz * vx - ux * vz) * out[1] + (ux * vy - uy * vx) * out[2]; list.push(d < 0 ? [a, c, b] : [a, b, c]); } function quad(a, b, c, d, out) { tri(a, b, c, out); tri(a, c, d, out); }
		for (i = 0; i < n - 1; i++) { quad(p(A[i], y1), p(A[i + 1], y1), p(B[i + 1], y1), p(B[i], y1), [0, 1, 0]); quad(p(A[i], y0), p(A[i + 1], y0), p(A[i + 1], y1), p(A[i], y1), off(A[i], B[i])); quad(p(B[i], y0), p(B[i + 1], y0), p(B[i + 1], y1), p(B[i], y1), off(B[i], A[i])); }
		quad(p(A[0], y0), p(B[0], y0), p(B[0], y1), p(A[0], y1), off(A[0], A[1])); quad(p(A[n - 1], y0), p(B[n - 1], y0), p(B[n - 1], y1), p(A[n - 1], y1), off(A[n - 1], A[n - 2]));
		var q = new Float32Array(list.length * 9), j = 0; list.forEach(function (t) { t.forEach(function (v) { q[j++] = v[0]; q[j++] = v[1]; q[j++] = v[2]; }); }); var g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(q, 3)); g.computeVertexNormals(); return g;
	}
	/* the biggest number between two that still passes */
	function most(lo, hi, ok) { for (var i = 0; i < 20; i++) { var m = (lo + hi) / 2; if (ok(m)) lo = m; else hi = m; } return lo; }
	/* what a record is: its own type, or the one the round knows it by; a fund by its name, else the commonest, a share */
	function what(rec) { var k = (window.TYPES && window.TYPES.get(rec.id)) || {}, t = rec.type || k.type; return { type: HERE.indexOf(t) >= 0 ? t : /fund/i.test(rec.name || '') ? 'mutual_fund' : 'share', country: rec.country || k.country, form: rec.form || k.form || (rec.id === 'silver' || /silver/i.test(rec.name || '') ? 'silver' : undefined) }; }

	Models.investments = function (S, o) {
		var T = S.T, r = o.r || 3, isle = Models.isle(S, { tone: 'c4', r: r, seed: o.seed || 'orchard11' }), recs = (o.recs || []).slice().sort(function (a, b) { return (b.size || 0) - (a.size || 0); }), n = recs.length, out = new T.Group(), things = {}, b = S.build(), die = S.dice('garden'), aisle = 0.075 * r, rows = [], memo = {}, shares = 0;
		/* amounts hidden: every record the same size and none with a gain. The quarter is then drawn in its own colours, claiming nothing */
		var veil = !!o.hidden || (n > 1 && recs.every(function (q) { return q.size === 1 && (q.up === null || q.up === undefined) && (q.down === null || q.down === undefined); }));
		out.name = 'investments'; out.add(isle.node);
		/* how far the ground goes to one side at a depth */
		function side(z, s) { var key = Math.round(z / r * 60) + '|' + s; if (memo[key] === undefined) { var x = 0; while (x < r * 1.3 && Math.hypot(x, z) < isle.edge(Math.atan2(z, s * x)) * 0.9) x += r * 0.02; memo[key] = x; } return memo[key]; }
		var back = -isle.edge(-PI / 2) * 0.8, front = isle.edge(PI / 2) * 0.62;
		function curve(z, x) { return z * (1 - 0.2 * (x / r) * (x / r)); }
		var list = recs.map(function (rec, i) {
			var k = what(rec), f = k.type === 'share' ? (FORMS[shares++ % FORMS.length] + (i < 5 ? '' : ' bare')).trim() : k.form, s = Math.max(rec.size || 0, 0.055), ask = { form: f, country: k.country }, g = Things.size(S, k.type, ask), one = Math.sqrt(FACE / g.face) * s;
			return { rec: rec, i: i, type: k.type, form: f, country: k.country, s: s, one: one, w: g.w * one, d: Math.max(g.d * one * 0.9, g.w * one * 0.5), h: g.h * one, mid: -(g.x0 + g.x1) / 2 * one, low: n > OWN && i >= OWN - 8 };
		});

		/* rows from the back, the great ones first, each side of the walk filled in turn. True if they all fit when the unit is D */
		function lay(D) {
			var i = 0, z = back, was = 0, row = 0, cap = n > 14 ? [3, 5, 7] : n > 7 ? [3, 4, 6] : n > 3 ? [3, 4] : [3]; rows = [];
			while (i < n) {
				var deep = list[i].d * D, j, sum = [0, 0], got = [[], []], mid = null, L; for (j = i; j < Math.min(n, i + (cap[row] || 9)); j++) deep = Math.max(deep, list[j].d * D); z = row ? z + (was + deep) * 0.5 + 0.03 * r : z + deep * 0.5; if (z + deep * 0.3 > front) return false;
				L = [side(z, -1), side(z, 1)]; if (row === 0) { mid = list[i++]; sum = [mid.w * D * 0.54, mid.w * D * 0.54]; } else sum = [aisle, aisle];
				for (; i < n && got[0].length + got[1].length + (mid ? 1 : 0) < (cap[row] || 99); i++) { var w = list[i].w * D * 1.1, s = L[0] - sum[0] >= L[1] - sum[1] ? 0 : 1; if (sum[s] + w > L[s]) s = 1 - s; if (sum[s] + w > L[s]) break; sum[s] += w; got[s].push(list[i]); }
				if (!mid && !got[0].length && !got[1].length) return false;
				rows.push({ z: z, deep: deep, L: L, got: got, mid: mid, sum: sum }); was = deep; row++;
			}
			return true;
		}
		var D = n ? most(0.03 * r, r * (n === 1 ? 0.92 : n < 7 ? 0.68 : 0.66), function (d) { return lay(d); }) : 0.5 * r; lay(D);
		/* what room is left over goes between the rows, and between the buildings of a row */
		var last = rows[rows.length - 1], loose = last ? Math.max(0, front - last.z - last.deep * 0.3) : 0;
		rows.forEach(function (w, i) {
			w.z += rows.length > 1 ? loose * i / (rows.length - 1) * 0.92 : loose * 0.2;
			if (w.mid) { w.mid.x = 0; w.mid.z = w.z; }
			[0, 1].forEach(function (s) { if (i % 2) w.got[s].reverse(); var g = w.got[s], x = w.mid ? w.mid.w * D * 0.54 : aisle, shy = i && i % 2 === 0 && g.length ? Math.min(Math.max(0, w.L[s] * 0.98 - w.sum[s]) * 0.6, g[0].w * D * 0.55) : 0, gap = g.length ? Math.min((w.L[s] * 0.98 - w.sum[s] - shy) / g.length, D * (n < 8 ? 0.5 : 0.2)) : 0; /* every other row stands a little further out, so that its buildings look through the gaps of the row before */ x += shy; g.forEach(function (t) { x += gap * 0.5 + t.w * D * 0.55; t.x = (s ? 1 : -1) * x; t.z = curve(w.z, x); x += gap * 0.5 + t.w * D * 0.55; }); w.sum[s] = x; });
		});

		/* each row stands on its own pavement; between two rows runs a street with a broken line down it */
		var C = Pic.Paint(S, o.tone && o.tone !== 'c4' ? o.tone : 'c4'), stone = S.c('c4', 'wash'), street = S.c('c4', 'base').lerp(S.c('c4', 'lit'), 0.62), kerb = S.c('c4', 'pale').lerp(S.c('c4', 'wash'), 0.5), up = 0.014 * r;
		function band(z, x1, e, s, x0, y0, y1, col) { var m = 7, A = [], B = [], q; for (q = 0; q <= m; q++) { var x = x0 + (x1 - x0) * q / m, h = e * (q === m ? 0.7 : 1), zz = curve(z, x); A.push([(s ? 1 : -1) * x, zz - h]); B.push([(s ? 1 : -1) * x, zz + h]); } b.add(strip(T, A, B, y0, y1), { col: col, rough: 0.015 }); }
		rows.forEach(function (w, i) {
			var half = Math.max(0.035 * r, w.deep * 0.5);
			[0, 1].forEach(function (s) { if (!w.got[s].length && !w.mid) return; var x1 = Math.min(w.sum[s] + 0.01 * r, w.L[s]); if (w.mid && !w.got[s].length) x1 = w.mid.w * D * 0.56; band(w.z, x1, half, s, w.mid ? 0 : aisle * 1.1, -0.01 * r, up, stone); });
			var next = rows[i + 1]; if (!next || n > 60) return; var a = w.z + half, c = next.z - Math.max(0.035 * r, next.deep * 0.5), z = (a + c) / 2, e = (c - a) / 2 - 0.006 * r; if (e < 0.008 * r) return; e = Math.min(e, 0.045 * r);
			[0, 1].forEach(function (s) { var x1 = Math.min(side(z, s ? 1 : -1), Math.max(w.sum[s], next.sum[s])) * 0.99, x; band(z, x1, e, s, aisle * 1.1, -0.01 * r, 0.004 * r, street); for (x = aisle * 1.7; x < x1 - 0.05 * r; x += 0.1 * r) b.box(0.045 * r, 0.002 * r, 0.007 * r, { at: [(s ? 1 : -1) * x, 0.004 * r, curve(z, x)], col: C.white }); });
		});
		/* the walk from the gate to the greatest: flagstones, no two the same */
		var gz = isle.edge(PI / 2) * 0.83, end = rows.length ? rows[0].z + rows[0].deep * 0.5 : back, z = gz + 0.03 * r, step; for (; z > end; z -= step) { step = r * (0.085 + die() * 0.03); b.box(aisle * (1.36 + die() * 0.3), 0.013 * r, step * 0.8, { at: [(die() - 0.5) * aisle * 0.22, 0, z - step / 2], turn: [0, (die() - 0.5) * 0.12, 0], col: kerb, rough: 0.03 }); }
		function lamp(x, z1) { b.drum(0.008 * r, 0.006 * r, 0.085 * r, { at: [x, 0, z1], sides: 4, col: S.c('ink') }).box(0.026 * r, 0.032 * r, 0.026 * r, { at: [x, 0.085 * r, z1], col: S.c('gold'), glow: true }).drum(0.026 * r, 0, 0.018 * r, { at: [x, 0.117 * r, z1], sides: 4, turn: [0, PI / 4, 0], col: S.c('ink') }); }
		/* with few records there is room for a square: lamps in a curve before the greatest, a ring of paler stone at its middle */
		if (n && n < 4) { var sq = end + (gz - end) * 0.42, R = Math.min(0.2 * r, (gz - end) * 0.3); b.drum(R, R, 0.008 * r, { at: [0, 0, sq], sides: 18, col: stone }).drum(R * 0.62, R * 0.62, 0.011 * r, { at: [0, 0, sq], sides: 18, col: street }).drum(R * 0.5, R * 0.5, 0.014 * r, { at: [0, 0, sq], sides: 18, col: stone }); [-1, 1].forEach(function (s) { lamp(s * 0.4 * r, sq - 0.04 * r); lamp(s * 0.62 * r, sq - 0.14 * r); }); }
		/* the old wall round the back, cream with a coping, and a finial at each end */
		var A = [], B = [], Ac = [], Bc = [], a, i, wh = 0.13 * r; for (i = 0; i <= 12; i++) { a = -PI / 2 - 1.36 + 2.72 * i / 12; var e = isle.edge(a), c = Math.cos(a), sn = Math.sin(a); A.push([c * e * 0.925, sn * e * 0.925]); B.push([c * e * 0.885, sn * e * 0.885]); Ac.push([c * e * 0.937, sn * e * 0.937]); Bc.push([c * e * 0.873, sn * e * 0.873]); }
		b.add(strip(T, A, B, -0.02 * r, wh), { col: S.c('cream').lerp(S.c('c4', 'pale'), 0.35), top: S.c('cream') }).add(strip(T, Ac, Bc, wh, wh + 0.022 * r), { col: S.c('c4', 'base') });
		[0, 12].forEach(function (q) { var m = [(A[q][0] + B[q][0]) / 2, (A[q][1] + B[q][1]) / 2]; b.box(0.062 * r, wh * 1.3, 0.062 * r, { at: [m[0], 0, m[1]], col: S.c('cream') }).drum(0.052 * r, 0, 0.055 * r, { at: [m[0], wh * 1.3, m[1]], sides: 4, turn: [0, PI / 4, 0], col: S.c('c4', 'base') }); });
		/* the gate: two posts and a small tiled roof you walk in under, a lamp in it */
		var gw = aisle * 1.08, gh = 0.15 * r, gd = 0.038 * r; [-1, 1].forEach(function (s) { [-1, 1].forEach(function (d) { b.box(0.024 * r, gh, 0.024 * r, { at: [s * gw, 0, gz + d * gd], col: S.c('cream') }); }); b.box(0.018 * r, 0.05 * r, gd * 2, { at: [s * gw, 0.03 * r, gz], col: S.c('c4', 'base') }).box(0.03 * r, 0.018 * r, gd * 2.5, { at: [s * gw, gh, gz], col: S.c('c4', 'deep') }); });
		b.roof(gw * 2.9, 0.104 * r, gd * 3.1, { at: [0, gh + 0.012 * r, gz], col: S.c('c4', 'base'), top: S.c('c4', 'base').lerp(S.c('gold'), 0.35) }).roof(gw * 1.9, 0.068 * r, gd * 3.2, { at: [0, gh + 0.012 * r, gz], col: S.c('cream') });
		b.box(0.026 * r, 0.036 * r, 0.026 * r, { at: [0, gh - 0.03 * r, gz + gd], col: S.c('gold'), glow: true });
		/* a bench by the gate, two low lamps on the walk, and the clock the quarter keeps time by */
		var ba = PI * 0.635, bx = Math.cos(ba) * isle.edge(ba) * 0.83, bz = Math.sin(ba) * isle.edge(ba) * 0.83, oak = S.c('c4', 'base'), by = 0.05 * r; function plank(w, h, d, x, y, z0) { b.box(w, h, d, { at: [bx + x * Math.cos(0.3) + z0 * Math.sin(0.3), y, bz - x * Math.sin(0.3) + z0 * Math.cos(0.3)], turn: [0, 0.3, 0], col: oak, top: S.c('c4', 'lit') }); }
		plank(0.17 * r, 0.013 * r, 0.055 * r, 0, by, 0); plank(0.17 * r, 0.034 * r, 0.012 * r, 0, by + 0.028 * r, -0.03 * r); [-1, 1].forEach(function (s) { plank(0.014 * r, by, 0.05 * r, s * 0.07 * r, 0, 0); plank(0.012 * r, 0.05 * r, 0.012 * r, s * 0.07 * r, by, -0.03 * r); });
		[-1, 1].forEach(function (s) { lamp(s * 0.2 * r, gz * 0.99); });
		var ca = PI * 0.33, K = Pic.Place(S, b).sub([Math.cos(ca) * isle.edge(ca) * 0.84, 0, Math.sin(ca) * isle.edge(ca) * 0.84], -0.2, r), dark = S.c('ink'); K.drum(0.022, 0.016, 0.03, { col: dark, sides: 6 }).drum(0.008, 0.007, 0.15, { at: [0, 0.03, 0], col: dark, sides: 5 }).disc(0.04, 0.026, { at: [0, 0.212, 0], col: dark, sides: 12 }).disc(0.033, 0.03, { at: [0, 0.212, 0], col: C.white, sides: 12, glow: true }).box(0.005, 0.022, 0.034, { at: [0, 0.212, 0], col: dark }).box(0.005, 0.016, 0.034, { at: [0, 0.212, 0], turn: [0, 0, -2.0], col: dark });
		out.add(b.done('quarter'));

		/* the windows of the smallest are painted, not lit, so that a dark night costs no more meshes than it must */
		function quiet(w) { var q = { add: function (g, m) { w.add(g, Object.assign({}, m, { glow: false })); return q; } }; q.lit = q; return q; }
		/* who is drawn in full: the greatest; and with amounts hidden, when all are one size, the ones in front */
		function near(t) { return veil && n > 14 ? n - 1 - t.i : t.i; }
		var bed = S.build(), any = []; list.forEach(function (t) {
			var rec = t.rec, k = D * t.one, own = t.low ? bed : S.build(), dull = !t.low && near(t) >= 20, gone = !veil && !(rec.size > 0), ask = { id: rec.id, form: t.form, country: t.country, up: rec.up, down: rec.down, n: rec.n, hidden: veil, gone: gone, mid: near(t) >= 4 || k * 2 < 0.2 * r, tiny: n > 80 && t.i >= 70 }, turn = -t.x / r * 0.16, off = t.mid * D, at = [t.x + off, up, t.z];
			if (!own.lit) own.lit = own; Things.pour(S, dull ? quiet(own) : own, t.type, ask, { at: t.low ? at : [off, 0, 0], turn: turn, k: k, low: t.low || near(t) >= 14 || k * 2 < 0.1 * r });
			things[rec.id] = { at: [t.x, up, t.z], h: t.h * D * (1 + (veil ? 0 : Math.min(1.2, rec.down || 0) * (gone ? 0 : 0.8))), r: t.w * D / 2, node: null, type: t.type };
			if (t.low) return any.push(rec.id); var g = own.done(rec.id); g.position.set(t.x, up, t.z); things[rec.id].node = g; out.add(g);
		});
		if (any.length) { var low = bed.done('bed'); out.add(low); any.forEach(function (id) { things[id].node = low; things[id].bed = true; }); }
		/* the headroom today's island has: the camera frames an island by its highest point, and it must stand exactly where it stands today. Nothing is drawn here */
		var room = new T.Object3D(); room.name = 'room'; room.geometry = new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(new Float32Array([0, (recs.length > 1 && recs.every(function (q) { return q.size === 1; }) ? 2.2 : 3.65) * r / 5, 0]), 3)); out.add(room);
		return { node: out, things: things, isle: isle, unit: D };
	};
})();
