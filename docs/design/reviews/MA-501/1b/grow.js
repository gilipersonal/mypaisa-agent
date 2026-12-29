/* MA-501, option 1b: the island through time. The thing itself stands on a plot that keeps still; the island turns round it, and its rim is a dial of dates.
   var g = Grow({ host, record, story, night, calm })      fills the host; the ground is clear, so the page draws the sky
   g.stops [{ id, say, m, done }]    g.go(stop id | position between stops, ms) -> promise    g.here (where the dial is: a stop's number, 1.4 is between stops 1 and 2)    g.id (the nearest stop's id)    g.now (the number of the newest stop on record)
   g.turn(+1|-1)    g.parts [{ id, say, tone }]    g.near(part id | null, ms)    g.look(angle, ms)
   g.at(part id | stop id | a stop's number) -> { x, y, front, turn } px in the host; where a part and a stop share an id (the deposit's 'in') the word means the part and the number the stop; front is true while it can be read, turn runs from 1 at the front to -1 at the back
   g.foot() { x, y, r }    g.fit({ top, right, bottom, left }, ms)    g.night(on)    g.hide(on)    g.light(part ids | null)    g.arrive(ms) -> promise    g.free()    g.flat (true when it is drawn on paper: read this and not K.flat() in a loop, which makes a new drawing surface each time)
   g.on('move', { pos, from, to, t })    from and to are numbers of stops, t is 0..1 between them; 'stop' (id)    'part' (id)    'frame'
   and one more than was asked for: g.what(amount | null, ms) builds the thing at an amount that is not on record, for a What if.
   Every size is a figure in the record, from zero; what a size means is said over each kind below. Between two dates nothing is claimed: the thing only passes from one to the other. */
(function () {
	'use strict';
	var HERE = (document.currentScript && document.currentScript.src) || location.href, PI = Math.PI, TAU = PI * 2;
	var R = 5, HUB = 3.72, PATH = [3.9, 4.42], RING = 4.16, SINK = 0.6, UP = 0.32, FAR = 34;
	function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
	function mix(a, b, t) { return a + (b - a) * t; }
	function soft(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }
	function out(t) { return 1 - Math.pow(1 - clamp(t, 0, 1), 4); }
	function num(s) { return typeof s === 'number' ? s : s === null || s === undefined ? null : +String(s).replace(/[^\d.]/g, ''); }
	function month(iso) { var p = String(iso).split('-'); return +p[0] * 12 + +p[1] - 1; }

	/* ---------- the tale: the story the page has, or the same worked out here from the record alone ---------- */
	function tell(rec, story) {
		var t = { rec: rec, kind: rec.values ? 'home' : rec.quarters ? 'deposit' : rec.app && section(rec, 'curve') ? 'account' : 'savings' }, st = [], pt = [], here = null, i;
		t.tone = { home: 'c1', deposit: 'c5', account: 'c4', savings: 'c3' }[t.kind]; t.value = num(rec.value); t.flows = [];
		if (story && story.stops && story.stops.length) { st = story.stops; pt = story.parts || []; here = story.here; t.flows = story.flows || []; }
		else if (t.kind === 'home') { rec.values.forEach(function (v, j, l) { st.push({ id: j === l.length - 1 ? 'val' : j ? 'v' + j : 'bought', m: month(v.iso), x: when(v.iso), say: v.day, n: v.n, done: true, kind: j ? 'value' : 'bought' }); }); if (rec.loan) pt = [{ id: 'owed', say: 'Owed on it', v: st.map(function (s) { return s.id === 'val' ? num(rec.loan.left) : null; }) }, { id: 'own', say: 'Yours' }]; }
		else if (t.kind === 'deposit') { st.push({ id: 'in', m: month(rec.quarters[0].iso) - 3, say: 'Opened', n: rec.put_in_n, put: rec.put_in_n, done: true, kind: 'opened' }); pt = [{ id: 'in', say: 'Put in' }]; rec.quarters.forEach(function (q, j, l) { st.push({ id: j === l.length - 1 ? 'end' : 'q' + j, m: month(q.iso), say: q.day, n: q.n, done: !!q.done, kind: j === l.length - 1 ? 'end' : 'interest' }); pt.push({ id: 'i' + j, say: q.day }); }); }
		else if (t.kind === 'account') { var hist = (section(rec, 'ledger') || {}).payments; if (hist && hist.history) hist.history.years.forEach(function (y) { y.rows.forEach(function (w) { t.flows.push({ iso: w.edits.day.current, x: when(w.edits.day.current), n: +w.fig.amount, way: w.way }); }); }); t.flows.sort(function (a, c) { return a.iso < c.iso ? -1 : 1; }); pt = [{ id: 'in', say: 'Put in' }, { id: 'grew', say: 'Growth' }]; section(rec, 'curve').points.forEach(function (p, j, l) { st.push({ id: j === l.length - 1 ? 'val' : 'b' + j, iso: p.day, m: month(p.day), x: when(p.day), say: p.day, n: +p.balance.amount, put: +p.moneyIn.amount, done: true, kind: 'balance' }); }); }
		else st.push({ id: 'val', m: 24315, say: rec.as_of || 'On record', n: t.value, done: true, kind: 'balance' });
		if (!pt.length) pt = [{ id: 'whole', say: 'The balance' }]; t.stops = st; t.parts = pt; t.now = 0; for (i = 0; i < st.length; i++) if (here ? st[i].id === here : st[i].done !== false) t.now = i;
		/* the account's payments pave its path, and the first of them came before the first balance: they need a little more of the rim */
		t.lead = t.kind === 'account' ? 1.2 : 0; t.step = Math.min(50, 334 / Math.max(1, st.length + t.lead)) * PI / 180; t.turns = st.length > 1; return t;
	}
	function when(iso) { return month(iso) + (+(String(iso).split('-')[2] || 1) - 1) / 31; }
	/* the ids of parts and of facts are the page's; what each is on the thing */
	function role(id) { id = String(id); return { paid: 'in', val: 'whole', so: 'grew', had: 'grew', left: 'due', next: 'due', land: 'gate', end: 'gate', open: 'gate', mortgage: 'owed', loan: 'owed' }[id] || id; }
	function section(rec, kind) { var a = rec.app && (rec.app.sections || (rec.app.record && rec.app.record.sections)) || []; return a.filter(function (s) { return s.kind === kind; })[0]; }
	/* a figure at a place between two stops; a date with no figure of its own holds the last one before it */
	function figure(list, pos) { var i = clamp(Math.floor(pos), 0, list.length - 1), j = Math.min(list.length - 1, i + 1); return mix(list[i], list[j], clamp(pos - i, 0, 1)); }
	function held(stops, key) { var last = null, l = stops.map(function (s) { if (s[key] !== null && s[key] !== undefined) last = s[key]; return last; }); return l.map(function (x) { return x === null ? 0 : x; }); }

	/* ---------- solids ---------- */
	function solid(T, tris) { var p = new Float32Array(tris.length * 9), i = 0; tris.forEach(function (t) { t.forEach(function (v) { p[i++] = v[0]; p[i++] = v[1]; p[i++] = v[2]; }); }); var g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.computeVertexNormals(); return g; }
	function sew(up, low) { var o = [], i = 0, j = 0, n = up.length, m = low.length; while (i < n || j < m) { var a = up[i % n], b = low[j % m]; if (i < n && (j >= m || (i + 1) / n <= (j + 1) / m)) { o.push([a, up[(i + 1) % n], b]); i++; } else { o.push([a, low[(j + 1) % m], b]); j++; } } return o; }
	/* a stone of a round path: from radius a to b, between two angles (0 is the front, a quarter turn is the right), h high */
	function wedge(T, a, b, p, q, h, y) {
		y = y || 0; function c(r, f, z) { return [Math.sin(f) * r, z, Math.cos(f) * r]; } var A = c(a, p, y + h), B = c(b, p, y + h), C = c(b, q, y + h), D = c(a, q, y + h), a0 = c(a, p, y), b0 = c(b, p, y), c0 = c(b, q, y), d0 = c(a, q, y);
		return solid(T, [[A, B, C], [A, C, D], [b0, c0, C], [b0, C, B], [a0, b0, B], [a0, B, A], [c0, d0, D], [c0, D, C], [d0, a0, A], [d0, A, D]]);
	}
	/* a place to build in, as in 3a/land.js: at, turned by ry, scaled by s; sub() is a place inside it */
	function Place(S, b, m) {
		var T = S.T, p = { m: m || new T.Matrix4(), S: S };
		function mat(at, turn, k) { k = k === undefined ? 1 : k; k = Array.isArray(k) ? k : [k, k, k]; turn = turn || [0, 0, 0]; at = at || [0, 0, 0]; return new T.Matrix4().compose(new T.Vector3(at[0], at[1], at[2]), new T.Quaternion().setFromEuler(new T.Euler(turn[0], turn[1], turn[2])), new T.Vector3(k[0], k[1], k[2])); }
		p.sub = function (at, ry, k) { return Place(S, b, p.m.clone().multiply(mat(at, [0, ry || 0, 0], k))); };
		p.add = function (geo, o) { o = o || {}; b.add(geo.clone().applyMatrix4(p.m.clone().multiply(mat(o.at, o.turn, o.scale))), { col: o.col, top: o.top, soft: o.soft, glow: o.glow, clear: o.clear, rough: o.rough }); return p; };
		p.box = function (w, h, d, o) { return p.add(new T.BoxGeometry(w, h, d).translate(0, h / 2, 0), o); };
		p.face = function (w, h, o) { return p.add(new T.PlaneGeometry(w, h).translate(0, h / 2, 0), o); };
		p.drum = function (r, r2, h, o) { return p.add(new T.CylinderGeometry(r2, r, h, (o && o.sides) || 8).translate(0, h / 2, 0), o); };
		p.ball = function (r, o) { return p.add(new T.IcosahedronGeometry(r, o && o.fine !== undefined ? o.fine : 1), o); };
		p.cut = function (pts, d, o) { var s = new T.Shape(pts.map(function (q) { return new T.Vector2(q[0], q[1]); })); return p.add(new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }), o); };
		p.lay = function (pts, h, o) { var s = new T.Shape(pts.map(function (q) { return new T.Vector2(q[0], -q[1]); })); return p.add(new T.ExtrudeGeometry(s, { depth: h, bevelEnabled: false }).rotateX(-PI / 2), o); };
		p.bar = function (a, c, t, o) { var A = new T.Vector3(a[0], a[1], a[2]), V = new T.Vector3(c[0], c[1], c[2]).sub(A), E = new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), V.clone().normalize())), l = V.length(); return (o && o.sides) ? p.drum(t / 2, t / 2, l, Object.assign({}, o, { at: a, turn: [E.x, E.y, E.z] })) : p.box(t, l, t, Object.assign({}, o, { at: a, turn: [E.x, E.y, E.z] })); };
		p.disc = function (r, d, o) { return p.add(new T.CylinderGeometry(r, r, d, (o && o.sides) || 16).rotateX(PI / 2), o); };
		return p;
	}
	function Paint(S, tone) {
		var c = { roof: S.c(tone), roof2: S.c(tone).lerp(S.c(tone, 'dark'), 0.3), line: S.c(tone, 'dark'), brick: S.c(tone, 'lit').lerp(S.c(tone), 0.25), lit: S.c(tone, 'lit'), pale: S.c(tone, 'pale'), wash: S.c(tone, 'wash'), wall: S.c('cream'), glass: S.c('glass'), unlit: new S.T.Color(S.night ? '#25345F' : '#22355A'), gold: S.c('gold'), ink: S.c('ink'), sand: S.c('sand'), stone: S.c('stone', 'pale') };
		c.shade = c.wall.clone().lerp(c.lit, 0.34); c.ground = c.pale.clone().lerp(c.lit, 0.16); return c;
	}
	/* a window on the wall behind it: x, y is the middle of its foot. A frame, a pane, bars, a sill, curtains */
	function pane(p, C, x, y, w, h, o) {
		o = o || {}; var f = 0.055, i, on = o.on === undefined || o.on, z = o.z || 0;
		p.box(w + f * 2, h + f * 2, 0.07, { at: [x, y - f, z + 0.015], col: o.col || C.line }); p.face(w, h, { at: [x, y, z + 0.052], col: on ? C.glass : C.unlit, glow: on });
		if (o.drape) [-1, 1].forEach(function (q) { p.add(new p.S.T.PlaneGeometry(w * 0.17, h), { at: [x + q * w * 0.41, y + h / 2, z + 0.056], col: on && p.S.night ? C.glass.clone().lerp(C.roof, 0.28) : C.wash, glow: on }); });
		for (i = 1; i < (o.cols || 1); i++) p.box(0.034, h, 0.02, { at: [x - w / 2 + w * i / o.cols, y, z + 0.06], col: C.wall });
		if (o.bar) p.box(w, 0.034, 0.02, { at: [x, y + h * o.bar - 0.017, z + 0.06], col: C.wall });
		if (o.sill !== 0) p.box(w + 0.22, 0.06, 0.17, { at: [x, y - f - 0.06, z + 0.06], col: C.wash });
		if (o.head) p.box(w + 0.18, 0.07, 0.1, { at: [x, y + h + f, z + 0.03], col: C.wash });
		if (o.shut) [-1, 1].forEach(function (q) { p.box(w * 0.36, h + 0.06, 0.045, { at: [x + q * (w * 0.68 + 0.06), y - 0.03, z + 0.03], col: C.roof }); [0.2, 0.36, 0.52, 0.68, 0.84].forEach(function (k) { p.box(w * 0.29, 0.02, 0.02, { at: [x + q * (w * 0.68 + 0.06), y - 0.03 + (h + 0.06) * k, z + 0.055], col: C.roof2 }); }); });
		if (o.grow) { p.box(w + 0.1, 0.1, 0.15, { at: [x, y - f - 0.03, z + 0.14], col: C.roof2 }); for (i = 0; i < 6; i++) p.ball(0.055 + (i % 3) * 0.012, { at: [x - w * 0.46 + w * 0.92 * i / 5, y + 0.05, z + 0.15], fine: 0, turn: [i, i * 2, 0], col: i % 2 ? C.gold : C.lit, top: i % 2 ? C.wash : C.pale }); }
	}
	/* a roof of two slopes, its ridge along z: gables in the wall's colour, then tiles in courses that overlap, a few of another shade, boards at the ends, a gutter, a ridge */
	function gable(p, C, w, h, d, o) {
		o = o || {}; var over = o.over === undefined ? 0.2 : o.over, end = o.end === undefined ? 0.16 : o.end, t = o.t || 0.1, k = h / (w / 2), X = w / 2 + over, y0 = -over * k, i, j, rows = o.rows === undefined ? 7 : o.rows, len = d + end * 2, up = t * Math.sqrt(1 + k * k), a = Math.atan(k), L = Math.hypot(X, h - y0), die = p.S.dice('tiles' + w + h);
		p.cut([[-w / 2, 0], [w / 2, 0], [0, h]], d, { at: [0, 0, -d / 2], col: o.wall || C.wall });
		p.cut([[-X, y0], [0, h], [X, y0], [X, y0 + up], [0, h + up], [-X, y0 + up]], len, { at: [0, 0, -len / 2], col: C.roof2 });
		[-1, 1].forEach(function (q) { p.cut([[-X - 0.02, y0 - 0.06], [0, h - 0.06], [X + 0.02, y0 - 0.06], [X + 0.02, y0 + up + 0.03], [0, h + up + 0.04], [-X - 0.02, y0 + up + 0.03]], 0.07, { at: [0, 0, q * len / 2 - 0.035], col: o.edge || C.wash }); });
		for (i = 0; i < rows; i++) [-1, 1].forEach(function (q) {
			var f = (i + 0.5) / rows, x = q * X * (1 - f), y = y0 + (h - y0) * f + up, tn = [0, 0, -q * (a - 0.035)], wide = L / rows * 1.14, n = Math.round(len / 0.3);
			p.box(wide, 0.045, len - 0.08, { at: [x, y - 0.012, 0], turn: tn, col: i % 2 ? C.roof : C.roof.clone().lerp(C.lit, 0.1) });
			for (j = 0; j < n; j++) if (die() < 0.2) p.box(wide * 0.98, 0.045, 0.26, { at: [x, y - 0.004, -len / 2 + 0.2 + (len - 0.4) * j / Math.max(1, n - 1)], turn: tn, col: die() < 0.5 ? C.roof2 : C.roof.clone().lerp(C.lit, 0.3) });
		});
		if (rows) { for (j = 0; j < Math.round(len / 0.3); j++) p.box(0.17, 0.09, 0.27, { at: [0, h + up - 0.03, -len / 2 + 0.17 + (len - 0.34) * j / (Math.round(len / 0.3) - 1)], turn: [0.04, 0, 0], col: j % 2 ? C.line : C.roof2 }); [-1, 1].forEach(function (q) { p.box(0.08, 0.07, len, { at: [q * (X + 0.03), y0 - 0.02, 0], col: C.wash }); }); }
	}
	/* a garden tree, one high: a trunk that forks and a crown of faceted clouds */
	function tree(p, C, die, tint, bits) {
		var a = C.roof2.clone().lerp(C.roof, tint), c = C.roof.clone().lerp(C.lit, 0.4 + tint * 0.5), i; p = p.sub([0, 0, 0], die() * 6, 1 / 3);
		p.drum(0.17, 0.1, 1.5, { col: C.line, sides: 7 }).bar([0, 0.95, 0], [0.5, 1.7, 0.1], 0.1, { col: C.line, sides: 5 }).bar([0, 0.8, 0], [-0.46, 1.6, -0.06], 0.09, { col: C.line, sides: 5 }).bar([0, 1.05, 0], [0.06, 1.7, 0.5], 0.08, { col: C.line, sides: 5 });
		[[0, 2.2, 0, 0.78], [0.66, 1.84, 0.14, 0.52], [-0.64, 1.78, 0.06, 0.56], [0.1, 1.76, -0.58, 0.52], [0.05, 1.74, 0.58, 0.48], [0.42, 2.34, -0.24, 0.46], [-0.4, 2.42, 0.2, 0.44]].forEach(function (q) { p.ball(q[3] * (0.94 + die() * 0.14), { at: [q[0], q[1], q[2]], turn: [die() * 3, die() * 3, 0], scale: [1, 0.88, 1], col: a, top: c, rough: 0.05 }); });
		for (i = 0; i < (bits || 0); i++) { var q = [[0.66, 1.84, 0.14, 0.52], [-0.64, 1.78, 0.06, 0.56], [0.05, 1.74, 0.58, 0.48], [0.1, 1.76, -0.58, 0.52]][i % 4], f = Math.atan2(q[0], q[2]) + (die() - 0.5) * 1.5, y = (die() - 0.62) * 0.9, r = Math.cos(y) * q[3] * 0.95; p.ball(0.07, { at: [q[0] + Math.sin(f) * r, q[1] + Math.sin(y) * q[3] * 0.84, q[2] + Math.cos(f) * r], fine: 0, col: C.gold }); }
	}
	function bush(p, C, w, die) { [[0, 0, 0, 1], [0.75, -0.02, 0.1, 0.72], [-0.7, -0.03, 0.05, 0.66], [0.1, -0.02, 0.6, 0.62]].forEach(function (q, i) { p.ball(w * q[3], { at: [q[0] * w, w * (0.55 * q[3]), q[2] * w], turn: [die() * 3, die() * 6, 0], scale: [1.05, 0.85, 1], fine: i || w < 0.2 ? 0 : 1, col: C.roof2, top: C.lit, rough: 0.05 }); }); }
	/* a picket fence along the plot's own round edge, from one angle to another */
	function fence(p, C, r, a, b, h) {
		var n = Math.max(2, Math.round(Math.abs(b - a) * r / 0.23)), i, k = h / 0.54; for (i = 0; i <= n; i++) { var f = mix(a, b, i / n), q = p.sub([Math.sin(f) * r, 0, Math.cos(f) * r], f); q.cut([[-0.05, 0], [0.05, 0], [0.05, 0.42 * k], [0, 0.54 * k], [-0.05, 0.42 * k]], 0.035, { col: C.wall }); if (i % 6 === 0 || i === n) q.box(0.09, 0.6 * k, 0.09, { at: [0, 0, -0.03], col: C.wash }).box(0.13, 0.04, 0.13, { at: [0, 0.6 * k, -0.03], col: C.roof }); }
		for (i = 0; i < n; i += 2) { var f0 = mix(a, b, i / n), f1 = mix(a, b, Math.min(n, i + 2) / n); [0.14, 0.33].forEach(function (y) { p.bar([Math.sin(f0) * (r - 0.03), y * k, Math.cos(f0) * (r - 0.03)], [Math.sin(f1) * (r - 0.03), y * k, Math.cos(f1) * (r - 0.03)], 0.04, { col: C.shade }); }); }
	}

	/* ---------- what stands at a date on the rim; each is about one high and faces out ---------- */
	var MARK = {};
	/* today: a lamp */
	MARK.lamp = function (p, C) { p.drum(0.13, 0.09, 0.1, { col: C.line, sides: 8 }).drum(0.045, 0.032, 0.92, { at: [0, 0.08, 0], col: C.line, sides: 6 }).box(0.36, 0.03, 0.03, { at: [0, 0.86, 0], col: C.line }).drum(0.085, 0.12, 0.05, { at: [0, 0.98, 0], col: C.line, sides: 6 }).drum(0.085, 0.13, 0.24, { at: [0, 1.03, 0], col: C.gold, top: p.S.c('gold', 'pale'), sides: 6, glow: true }).drum(0.17, 0.02, 0.14, { at: [0, 1.27, 0], col: C.line, sides: 6 }).ball(0.03, { at: [0, 1.43, 0], fine: 0, col: C.gold }); [0, 1, 2, 3, 4, 5].forEach(function (i) { var a = (i + 0.5) / 6 * TAU; p.bar([Math.sin(a) * 0.088, 1.03, Math.cos(a) * 0.088], [Math.sin(a) * 0.132, 1.27, Math.cos(a) * 0.132], 0.016, { col: C.line }); }); return 1.45; };
	/* the day it was bought: the agent's board on its post */
	MARK.sign = function (p, C) { p.box(0.085, 1.26, 0.085, { at: [-0.27, 0, 0], col: C.wall }).box(0.13, 0.05, 0.13, { at: [-0.27, 1.26, 0], col: C.roof }).box(0.62, 0.06, 0.05, { at: [0.02, 1.1, 0], col: C.wall }).bar([-0.24, 0.93, 0], [-0.08, 1.11, 0], 0.035, { col: C.shade }); [-0.12, 0.26].forEach(function (x) { p.box(0.014, 0.07, 0.014, { at: [x, 1.04, 0], col: C.ink }); }); p.box(0.52, 0.44, 0.045, { at: [0.07, 0.6, 0], col: C.roof }).box(0.46, 0.38, 0.05, { at: [0.07, 0.63, 0], col: C.wash }).cut([[-0.15, 0], [0.15, 0], [0.15, 0.13], [0, 0.27], [-0.15, 0.13]], 0.06, { at: [0.07, 0.69, -0.03], col: C.roof }).box(0.07, 0.1, 0.064, { at: [0.07, 0.69, 0], col: C.wash }); return 1.32; };
	/* a valuation: the surveyor's striped rod with its pennant, his peg, and the level on three legs */
	MARK.stake = function (p, C) { var i; p = p.sub([-0.02, 0, 0], 0, 0.73); for (i = 0; i < 6; i++) p.drum(0.036, 0.036, 0.22, { at: [-0.22, i * 0.22, 0], col: i % 2 ? C.wall : C.roof, sides: 7 }); p.drum(0.036, 0, 0.07, { at: [-0.22, 1.32, 0], col: C.line, sides: 7 }).cut([[0, 0], [0.3, -0.1], [0, -0.2]], 0.02, { at: [-0.19, 1.29, -0.01], col: C.gold }); [[0, 0.17], [0.15, -0.1], [-0.15, -0.1]].forEach(function (q) { p.bar([0.2 + q[0], 0, q[1]], [0.2 + q[0] * 0.18, 0.66, q[1] * 0.18], 0.035, { col: C.line }); }); p.drum(0.07, 0.07, 0.05, { at: [0.2, 0.65, 0], col: C.ink, sides: 8 }).box(0.13, 0.12, 0.12, { at: [0.2, 0.7, 0], col: C.gold }).add(new p.S.T.CylinderGeometry(0.036, 0.045, 0.26, 8).rotateX(PI / 2), { at: [0.2, 0.77, 0.03], col: C.ink }); return 1.4; };
	/* a quarter's interest: a milestone */
	MARK.mile = function (p, C) { var a = [], i; for (i = 0; i <= 6; i++) a.push([Math.cos(i / 6 * PI) * 0.17, 0.4 + Math.sin(i / 6 * PI) * 0.15]); p.cut([[-0.17, 0], [0.17, 0]].concat(a), 0.13, { at: [0, 0, -0.065], col: C.wash }).box(0.42, 0.06, 0.24, { col: C.stone }); p.cut(a.concat([[-0.17, 0.33], [0.17, 0.33]]), 0.14, { at: [0, 0, -0.07], col: C.roof }).box(0.2, 0.035, 0.145, { at: [0, 0.2, 0], col: C.lit }).box(0.14, 0.035, 0.145, { at: [0, 0.13, 0], col: C.lit }); return 0.56; };
	/* the first day of a thing that is saved: a flag */
	MARK.flag = function (p, C) { p.drum(0.1, 0.07, 0.07, { col: C.stone, sides: 8 }).drum(0.03, 0.022, 1.15, { col: C.wall, sides: 6 }).ball(0.045, { at: [0, 1.17, 0], fine: 0, col: C.gold }).cut([[0, 0], [0.46, -0.05], [0.36, -0.16], [0.46, -0.28], [0, -0.32]], 0.02, { at: [0.02, 1.12, -0.01], col: C.roof }); return 1.22; };
	/* the last day: a gate that stands open */
	MARK.gate = function (p, C) { [-1, 1].forEach(function (q) { p.box(0.13, 0.42, 0.13, { at: [q * 0.3, 0, 0], col: C.wash }).box(0.18, 0.05, 0.18, { at: [q * 0.3, 0.42, 0], col: C.roof }).ball(0.06, { at: [q * 0.3, 0.52, 0], fine: 0, col: C.gold }); }); p.box(0.6, 0.03, 0.2, { at: [0, 0, 0], col: C.lit }); return 0.58; };
	/* a look at the figure still to come: a bare peg */
	MARK.peg = function (p, C) { p.cut([[-0.045, 0], [0.045, 0], [0.045, 0.62], [0, 0.7], [-0.045, 0.62]], 0.06, { col: C.wall }).box(0.3, 0.2, 0.04, { at: [0, 0.38, 0.03], col: C.wall }); return 0.72; };
	/* a year of payments: a board with one stud for each, six to a row */
	MARK.board = function (p, C, s) { var n = s.count || 0, i; p.box(0.06, 0.8, 0.06, { at: [-0.27, 0, 0], col: C.line }).box(0.06, 0.8, 0.06, { at: [0.27, 0, 0], col: C.line }).box(0.66, 0.42, 0.05, { at: [0, 0.34, 0], col: C.wall }).box(0.74, 0.05, 0.1, { at: [0, 0.78, 0], col: C.roof }); for (i = 0; i < n; i++) p.ball(0.036, { at: [-0.23 + (i % 6) * 0.092, 0.65 - Math.floor(i / 6) * 0.12, 0.03], fine: 0, col: i === s.took ? C.line : C.roof }); return 0.85; };
	/* a small stone for a balance that is only one of many */
	MARK.stud = function (p, C) { p.drum(0.17, 0.12, 0.16, { col: C.wash, sides: 7 }).drum(0.12, 0.09, 0.05, { at: [0, 0.16, 0], col: C.roof, sides: 7 }); return 0.22; };
	var TALL = { lamp: 1.45, sign: 1.32, stake: 1.02, mile: 0.56, flag: 1.22, gate: 0.58, peg: 0.72, board: 0.85, stud: 0.22 };
	function markOf(s, i, t) {
		if (s.kind === 'end' || s.kind === 'handover') return 'gate'; if (s.kind === 'bought') return 'sign'; if (s.kind === 'value') return 'stake'; if (s.kind === 'opened') return 'flag'; if (t.count && t.count[s.id] && t.count[s.id].count) return 'board'; if (s.kind === 'interest') return 'mile'; if (s.done === false) return 'peg'; return i ? t.stops.length > 8 ? 'stud' : 'mile' : 'flag';
	}

	var KIND = {};
	/* ---------- a home ----------
	   The house holds its value: everything inside its walls and under its roof, on one plan, is so many pounds a cube. When it was worth less its roof sat lower.
	   Brick, from the ground up, is what is still owed: the part of the house below the brick's top edge is that share of its value. It is laid only at a date whose debt is on record.
	   The trees are as old as the ownership is, and say nothing about money. */
	KIND.home = (function () {
		var EAVES = 2.75, WING = { x: 0.75, z: -0.35, w: 3.5, d: 2.4, h: 1.5 }, GAB = { x: -1.3, z: 0.08, w: 2.15, d: 3, h: 1.95 }, K = 0.88, YAW = -0.42, AT = [0.1, 0.1, -0.5], cells = null;
		/* the plan in small squares, each with the roof's height over it: enough to weigh the house at any height */
		function plan() {
			if (cells) return cells; cells = { a: 0.05 * 0.05, h: [] }; for (var x = -2.375; x < 2.5; x += 0.05) for (var z = -1.55; z < 1.58; z += 0.05) { var X = x + 0.025, Z = z + 0.025, a = Math.abs(X - WING.x) < WING.w / 2 && Math.abs(Z - WING.z) < WING.d / 2 ? WING.h * (1 - Math.abs(Z - WING.z) / WING.d * 2) : -1, b = Math.abs(X - GAB.x) < GAB.w / 2 && Math.abs(Z - GAB.z) < GAB.d / 2 ? GAB.h * (1 - Math.abs(X - GAB.x) / GAB.w * 2) : -1, h = Math.max(a, b); if (h >= 0) cells.h.push(h); }
			cells.area = cells.h.length * cells.a; cells.roof = cells.h.reduce(function (s, h) { return s + h * cells.a; }, 0); return cells;
		}
		function below(y, eaves) { return plan().h.reduce(function (s, h) { return s + Math.min(y, eaves + h) * cells.a; }, 0); }
		function world(v) { var c = Math.cos(YAW), s = Math.sin(YAW); return [AT[0] + (v[0] * c + v[2] * s) * K, AT[1] + v[1] * K, AT[2] + (v[2] * c - v[0] * s) * K]; }
		return {
			plan: function (t) {
				var P = {}, n = held(t.stops, 'n'), now = n[t.now] || 1, per, owed = null, list = t.stops.map(function () { return null; }); plan(); per = (cells.area * EAVES + cells.roof) / now;
				t.parts.forEach(function (p) { if (role(p.id) === 'owed' && p.v) list = p.v; }); owed = list;
				P.eaves = function (v) { return Math.max(0.9, (v * per - cells.roof) / cells.area); };
				P.value = function (x, d) { var v = figure(n, x); if (d && d.w) v = mix(v, d.wn, d.w); return d && d.hid ? mix(v, now, d.hid) : v; };
				/* how high the brick stands: where the house below it is worth what is owed */
				P.brick = function (x, d) { var i = clamp(Math.floor(x), 0, t.stops.length - 1), j = Math.min(t.stops.length - 1, i + 1), f = x - i, a = owed[i], b = owed[j], v = mix(a || 0, b || 0, a === null && b !== null ? soft(f * 1.6 - 0.6) : f), E = P.eaves(P.value(x, d)), lo = 0, hi = E + 2, want = v * per * (1 - (d ? d.hid : 0)), k, m; if (want < 0.05) return 0; if (want <= cells.area * E) return want / cells.area; for (k = 0; k < 18; k++) { m = (lo + hi) / 2; if (below(m, E) < want) lo = m; else hi = m; } return lo; };
				P.low = Math.min.apply(null, n.filter(function (v) { return v; }).map(P.eaves)); P.high = Math.max(P.eaves(now * 1.35), Math.max.apply(null, n.map(P.eaves)));
				P.top = AT[1] + (Math.max.apply(null, n.map(P.eaves)) + 2.35) * K; P.bound = function () { return [[-1.2, P.top, 0], [1.2, P.top, 0], [0, -R * 1.2 * SINK, 0]]; };
				P.anchor = function (k, x) { var E = P.eaves(figure(n, x)), b = P.brick(x); if (k === 'owed') return b ? { at: world([0.5, b * 0.5, 0.9]), tip: world([2.25, b * 0.55, 0.87]), r: 2.3 } : null; if (k === 'rose') return { at: world([0.4, (P.low + E) / 2, 0.9]), tip: world([2.3, (P.low + E) / 2 + 0.05, 0.87]), r: 2.1 }; if (k === 'own' || k === 'in') return { at: world([0, E + 0.4, 0.6]), tip: world([0.6, E + 0.95, 0.2]), r: 2.5 }; if (k === 'whole') return { at: world([0, E * 0.6, 0]), tip: world([0.6, E + 0.95, 0.2]), r: 3.1 }; return null; };
				P.form = { WING: WING, GAB: GAB, K: K, world: world }; P.all = ['base', 'owed', 'rose', 'roof']; P.keys = function (k) { return { owed: ['owed'], own: ['rose', 'roof'], rose: ['rose'], in: ['base', 'owed', 'roof'], whole: ['base', 'owed', 'rose', 'roof'] }[k] || []; };
				return P;
			},
			build: function (Q) {
				var T = Q.T, S = Q.S, C = Q.C, G = Q.G, P = Q.plan, t = Q.tale, home = new T.Group(), B = Math.max(1.5, Math.min(P.low, 2.4)), over = new T.Plane(new T.Vector3(0, 1, 0), -(AT[1] + B * K)), under = new T.Plane(new T.Vector3(0, -1, 0), 0), b, p, w, g, f, i, riser, roof, die = S.dice('home');
				home.position.set(AT[0], AT[1], AT[2]); home.rotation.y = YAW; home.scale.setScalar(K); G.hub.add(home);
				var brick = S.c('c1', 'dark').lerp(S.c('c1'), S.night ? 0.12 : 0.3), mortar = S.c('c1', 'dark').lerp(S.c('ink'), S.night ? 0.3 : 0.12), wall2 = C.wall.clone().lerp(C.lit, 0.1);
				function put(name, key, planes) { var node = G.dress(b.done(name), key, planes); home.add(node); return node; }
				function open(m) { b = S.build(); p = Place(S, b, m); }
				/* the ground storey: it stands as it was on the first day */
				open(); w = p.sub([WING.x, 0, WING.z]); g = p.sub([GAB.x, 0, GAB.z]); w.box(WING.w, B, WING.d, { col: C.wall }); g.box(GAB.w, B, GAB.d, { col: C.wall });
				w.box(WING.w + 0.14, 0.16, WING.d + 0.14, { col: C.stone }).box(WING.w + 0.1, 0.07, WING.d + 0.1, { at: [0, B - 0.03, 0], col: C.wash }); g.box(GAB.w + 0.14, 0.16, GAB.d + 0.14, { col: C.stone }).box(GAB.w + 0.1, 0.07, GAB.d + 0.1, { at: [0, B - 0.03, 0], col: C.wash });
				f = g.sub([0, 0, 1.5]);
				/* the bay: a low wall, glass on three sides, its own small roof */
				var bay = [[-0.82, 0], [-0.5, 0.48], [0.5, 0.48], [0.82, 0]]; f.lay(bay, 0.42, { col: C.wall }).lay(bay.map(function (q) { return [q[0] * 0.94, q[1] * 0.94]; }), 0.82, { at: [0, 0.42, 0], col: C.glass, glow: true }).lay(bay.map(function (q) { return [q[0] * 1.09, q[1] * 1.12]; }), 0.07, { at: [0, 0.4, 0], col: C.wash }).lay(bay.map(function (q) { return [q[0] * 1.09, q[1] * 1.12]; }), 0.08, { at: [0, 1.2, 0], col: C.wash });
				[[-0.81, 0.03], [-0.5, 0.47], [-0.17, 0.47], [0.17, 0.47], [0.5, 0.47], [0.81, 0.03], [-0.655, 0.25], [0.655, 0.25]].forEach(function (q) { f.box(0.055, 0.76, 0.055, { at: [q[0] * 0.985, 0.46, q[1] * 0.985], col: C.wash }); }); f.box(0.98, 0.035, 0.03, { at: [0, 0.98, 0.465], col: C.wash });
				[[-0.2, C.roof], [0.16, C.gold], [-0.36, C.lit], [0.36, C.roof2]].forEach(function (q) { f.ball(0.06, { at: [q[0], 0.53, 0.4], fine: 0, col: q[1] }); });
				[[1.13, 0.61, 1.28, 0.1], [0.98, 0.5, 1.36, 0.1], [0.8, 0.37, 1.44, 0.12]].forEach(function (q, k) { f.lay([[-q[0] * 0.86, 0], [-q[0] * 0.56, q[1]], [q[0] * 0.56, q[1]], [q[0] * 0.86, 0]], q[3], { at: [0, q[2], 0], col: k % 2 ? C.roof : C.roof2 }); });
				/* the front door: steps, two posts, a small gable, a lamp, a mat, a pot each side */
				var d = w.sub([-0.42, 0, 1.2]); d.box(1.34, 0.1, 1.05, { at: [0, 0, 0.5], col: C.stone }).box(1.12, 0.1, 0.8, { at: [0, 0.1, 0.38], col: C.wash }).box(0.74, 1.4, 0.09, { at: [0, 0.2, 0.02], col: C.wash }).box(0.54, 1.12, 0.1, { at: [0, 0.2, 0.04], col: C.roof });
				[[-0.13, 0.3], [0.13, 0.3]].forEach(function (q) { d.box(0.17, 0.36, 0.03, { at: [q[0], q[1], 0.09], col: C.roof2 }); }); d.box(0.4, 0.36, 0.03, { at: [0, 0.82, 0.09], col: C.glass, glow: true }).box(0.03, 0.36, 0.02, { at: [0, 0.82, 0.11], col: C.wash }).box(0.54, 0.12, 0.05, { at: [0, 1.38, 0.05], col: C.glass, glow: true }).ball(0.035, { at: [0.2, 0.75, 0.12], fine: 0, col: C.gold }).box(0.44, 0.015, 0.24, { at: [0, 0.2, 0.32], col: C.line });
				[-0.52, 0.52].forEach(function (x) { d.box(0.09, 1.44, 0.09, { at: [x, 0.2, 0.7], col: C.wall }).box(0.13, 0.05, 0.13, { at: [x, 0.2, 0.7], col: C.wash }).box(0.13, 0.05, 0.13, { at: [x, 1.58, 0.7], col: C.wash }).drum(0.075, 0.1, 0.16, { at: [x * 0.78, 0.2, 0.2], col: C.roof2, sides: 7 }).ball(0.11, { at: [x * 0.78, 0.43, 0.2], fine: 0, col: C.roof, top: C.lit }); }); gable(d.sub([0, 1.63, 0.36]), C, 1.14, 0.46, 0.8, { over: 0.13, end: 0.08, rows: 3, t: 0.07 }); d.box(0.1, 0.17, 0.1, { at: [0.47, 1.08, 0.05], col: C.gold, glow: true }).box(0.13, 0.03, 0.13, { at: [0.47, 1.25, 0.05], col: C.line });
				/* windows that stand in the brick, when there is brick */
				var z = 0.035, wf = w.sub([0, 0, 1.2]), s1 = p.sub([2.5, 0, WING.z], PI / 2), s2 = p.sub([-2.375, 0, GAB.z], -PI / 2), s3 = p.sub([WING.x, 0, -1.55], PI), s4 = p.sub([GAB.x, 0, -1.42], PI); pane(wf, C, 1.02, 0.68, 0.98, 0.84, { cols: 3, bar: 0.66, z: z, shut: false, head: true, drape: true, grow: true });
				pane(s1, C, -0.58, 0.68, 0.56, 0.8, { cols: 2, bar: 0.6, z: z, head: true, on: false }); pane(s1, C, 0.52, 0.68, 0.56, 0.8, { cols: 2, bar: 0.6, z: z, head: true, drape: true }); pane(s2, C, -0.8, 0.68, 0.6, 0.8, { cols: 2, bar: 0.6, z: z, head: true, drape: true }); pane(s2, C, 0.72, 0.68, 0.6, 0.8, { cols: 2, bar: 0.6, z: z, head: true, on: false }); pane(s3, C, 0.4, 0.68, 0.8, 0.8, { cols: 2, bar: 0.6, z: z }); pane(s3, C, -1.1, 0.68, 0.7, 0.8, { cols: 2, bar: 0.6, z: z }); pane(s4, C, 0.2, 0.68, 0.7, 0.8, { cols: 2, bar: 0.6, z: z, on: false });
				/* a rain pipe, and a butt under it */
				w.bar([1.86, 0.5, 1.27], [1.86, B, 1.27], 0.06, { col: C.wash, sides: 6 }).drum(0.17, 0.19, 0.5, { at: [1.86, 0, 1.4], col: C.roof2, sides: 9 }).drum(0.2, 0.2, 0.03, { at: [1.86, 0.5, 1.4], col: C.line, sides: 9 }).drum(0.185, 0.185, 0.03, { at: [1.86, 0.16, 1.4], col: C.line, sides: 9 });
				if (S.night) { var warm = C.pale.clone().lerp(C.gold, 0.42).lerp(C.unlit, 0.22); p.lay([[-1.8, 2.1], [-0.8, 2.1], [-0.45, 2.85], [-2.15, 2.85]], 0.012, { at: [0, 0.012, 0], col: warm, glow: true }); } put('ground storey', 'base');
				/* the brick: a skin of courses round the whole house, cut off at its height */
				open(); var tall = P.high; [[WING, 1], [GAB, 2]].forEach(function (q) { var o = q[0], c = p.sub([o.x, 0, o.z]), k; c.box(o.w + 0.05, tall, o.d + 0.05, { col: brick }); for (k = 1; k < tall / 0.14; k++) c.box(o.w + 0.062, 0.018, o.d + 0.062, { at: [0, k * 0.14, 0], col: mortar }); [[0, o.d / 2 + 0.028, o.w, 0], [o.w / 2 + 0.028, 0, o.d, PI / 2], [-o.w / 2 - 0.028, 0, o.d, -PI / 2]].forEach(function (s) { var q2 = c.sub([s[0], 0, s[1]], s[3]); for (k = 0; k < 46; k++) { var row = Math.floor(die() * Math.min(20, tall / 0.14)), x = (die() - 0.5) * (s[2] - 0.3); q2.face(0.24, 0.118, { at: [x, row * 0.14 + 0.02, 0.004], col: brick.clone().lerp(die() < 0.5 ? mortar : C.lit, 0.16 + die() * 0.2) }); } }); });
				f = p.sub([GAB.x, 0, GAB.z + 1.5]); f.lay(bay.map(function (q) { return [q[0] * 1.03, q[1] * 1.05]; }), 0.4, { col: brick }); [0.14, 0.28].forEach(function (y) { f.lay(bay.map(function (q) { return [q[0] * 1.04, q[1] * 1.07]; }), 0.018, { at: [0, y, 0], col: mortar }); });
				var shell = put('brick', 'owed', [under]); open(); [WING, GAB].forEach(function (o) { p.sub([o.x, 0, o.z]).box(o.w + 0.13, 0.055, o.d + 0.13, { col: mortar.clone().lerp(C.lit, 0.25) }); }); var cap = put('brick cap', 'owed');
				/* what rises: an upper storey that comes up out of the walls, its windows with it, and the roof on top. Heights here are from the eaves down */
				open(); var deep = P.high - B + 0.2; p.box(0.01, 0.01, 0.01, { at: [0, -deep, 0], col: C.wall }); p.sub([WING.x, 0, WING.z]).box(WING.w, deep, WING.d, { at: [0, -deep, 0], col: C.wall }); p.sub([GAB.x, 0, GAB.z]).box(GAB.w, deep, GAB.d, { at: [0, -deep, 0], col: C.wall });
				for (i = 0; -0.62 - i * 0.78 > -deep; i++) { var y = -0.62 - i * 0.78, u = [wf, s1, s2, s3, s4].map(function (q) { return Place(S, b, q.m); }), v = { cols: 2, head: true, drape: true }; pane(Place(S, b, new T.Matrix4().makeTranslation(GAB.x, 0, GAB.z + 1.5)), C, 0, y, 1.08, 0.42, { cols: 3, head: true, drape: true }); pane(u[0], C, -0.42, y, 0.6, 0.42, v); pane(u[0], C, 1.02, y, 0.74, 0.42, v); pane(u[1], C, -0.55, y, 0.54, 0.42, v); pane(u[1], C, 0.52, y, 0.54, 0.42, Object.assign({}, v, { on: i > 0 })); pane(u[2], C, -0.8, y, 0.56, 0.42, Object.assign({}, v, { on: i > 0 })); pane(u[2], C, 0.72, y, 0.56, 0.42, v); pane(u[3], C, 0.4, y, 0.6, 0.42, v); pane(u[3], C, -1.1, y, 0.6, 0.42, v); pane(u[4], C, 0.2, y, 0.6, 0.42, v); }
				riser = put('upper storey', 'rose', [over]);
				open(); gable(p.sub([WING.x, 0, WING.z], PI / 2), C, WING.d, WING.h, WING.w, { rows: 8 }); gable(p.sub([GAB.x, 0, GAB.z]), C, GAB.w, GAB.h, GAB.d, { rows: 9, end: 0.24 });
				f = p.sub([GAB.x, 0, GAB.z + 1.5]); f.disc(0.29, 0.08, { at: [0, 0.78, 0.02], col: C.wash }).disc(0.2, 0.08, { at: [0, 0.78, 0.05], col: C.glass, glow: true }).box(0.03, 0.4, 0.03, { at: [0, 0.58, 0.1], col: C.wash }).box(0.4, 0.03, 0.03, { at: [0, 0.765, 0.1], col: C.wash }); f.drum(0.03, 0.012, 0.42, { at: [0, 2.08, 0.2], col: C.line, sides: 5 }).ball(0.05, { at: [0, 2.16, 0.2], fine: 0, col: C.gold });
				[[-0.62, 0.05], [0.62, 0.05]].forEach(function (q) { f.bar([q[0], q[1], 0.03], [0, 1.18, 0.03], 0.05, { col: wall2 }); });
				var dm = p.sub([1.55, 0.4, 0.3]); dm.box(0.8, 0.62, 0.8, { col: C.wall }); gable(dm.sub([0, 0.62, -0.06]), C, 0.8, 0.42, 0.94, { over: 0.1, end: 0.07, rows: 3, t: 0.07 }); pane(dm.sub([0, 0, 0.4]), C, 0, 0.13, 0.44, 0.4, { cols: 2, bar: 0.6, drape: true });
				var ch = p.sub([2.0, 0, -0.62]); ch.box(0.48, 1.72, 0.52, { at: [0, 0.4, 0], col: brick.clone().lerp(C.lit, 0.12) }).box(0.6, 0.07, 0.64, { at: [0, 1.76, 0], col: C.wash }).box(0.58, 0.1, 0.62, { at: [0, 2.06, 0], col: C.roof2 }); for (i = 0; i < 11; i++) ch.box(0.49, 0.018, 0.53, { at: [0, 0.6 + i * 0.13, 0], col: mortar }); [[-0.11, 0], [0.11, 0.04]].forEach(function (q) { ch.drum(0.085, 0.07, 0.24, { at: [q[0], 2.16, q[1]], col: C.roof, sides: 8 }).drum(0.09, 0.09, 0.03, { at: [q[0], 2.38, q[1]], col: C.roof2, sides: 8 }); }); roof = put('roof', 'roof');
				var grows = garden(Q, die);
				return {
					set: function (x, d) {
						var E = P.eaves(P.value(x, d)), h = P.brick(x, d), m = t.stops.map(function (s) { return s.m; }), age = (figure(m, x) - m[0]) / Math.max(1, m[t.now] - m[0]); riser.position.y = E; roof.position.y = E; riser.visible = E > B + 0.02;
						under.constant = AT[1] + h * K; shell.visible = cap.visible = h > 0.02; cap.position.y = h - 0.05; cap.visible = h > 0.02 && Math.abs(h - B) > 0.09 && h < E - 0.05; age = clamp(mix(age, 1, d.hid), 0, 1.15); grows.forEach(function (q) { q.scale.setScalar(q.userData.k * mix(q.userData.from, 1, Math.pow(age, 0.7))); });
					},
					which: function (key, at, x) { return key === 'rest' || key === 'body' ? null : Math.abs(x - t.now) > 0.4 || !P.brick(t.now) ? P.brick(x) && key === 'owed' ? 'owed' : 'whole' : key === 'owed' || at.y < AT[1] + P.brick(x) * K ? 'owed' : 'own'; }
				};
			}
		};
		/* what grows round it, each on its own foot, so that it can be young; a path of flags, a fence, a bench, a letter box, washing on a line */
		function garden(Q, die) {
			var T = Q.T, S = Q.S, C = Q.C, G = Q.G, b = S.build(), p = Place(S, b).sub([0, 0.1, 0]), i, list = [], door = world([0.33, 0, 1.95]), r = HUB - 0.24;
			function grow(name, at, k, from, make) { var c = S.build(); make(Place(S, c)); var node = G.dress(c.done(name), 'rest'); node.position.set(at[0], 0.1, at[1]); node.userData.k = k; node.userData.from = from; G.hub.add(node); list.push(node); }
			for (i = 0; i < 6; i++) { var f = i / 5, x = mix(door[0], 0, soft(f)) + (i % 2 ? 0.05 : -0.05), zz = mix(door[2], HUB - 0.28, f); p.add(new T.CylinderGeometry(0.27, 0.28, 0.05, 7), { at: [x, 0.02, zz], turn: [0, i * 1.7, 0], scale: [1.12, 1, 0.74], col: C.wash.clone().lerp(C.sand, (i % 3) * 0.16) }); }
			fence(p, C, r, 0.17, 1.55, 0.5); fence(p, C, r, -0.17, -1.5, 0.5); [-1, 1].forEach(function (q) { p.box(0.13, 0.74, 0.13, { at: [q * 0.36, 0, HUB - 0.32], col: C.wash }).box(0.18, 0.05, 0.18, { at: [q * 0.36, 0.74, HUB - 0.32], col: C.roof }); });
			/* the letter box, its flag up; a bench under the tree; a line of washing */
			p.box(0.07, 0.55, 0.07, { at: [0.66, 0, 3.05], col: C.line }).box(0.24, 0.14, 0.34, { at: [0.66, 0.55, 3.05], col: C.roof }).add(new T.CylinderGeometry(0.12, 0.12, 0.34, 10, 1, false, 0, PI).rotateZ(PI / 2).rotateY(PI / 2), { at: [0.66, 0.69, 3.05], col: C.roof }).box(0.02, 0.18, 0.03, { at: [0.8, 0.62, 2.98], col: C.gold });
			var q = p.sub([-2.35, 0, 1.75], 0.62); [0, 0.13, 0.26].forEach(function (y) { q.box(1.0, 0.045, 0.1, { at: [0, 0.3, -0.11 + y * 0.85], col: C.wall }); }); [0.44, 0.58].forEach(function (y) { q.box(1.0, 0.09, 0.04, { at: [0, y, -0.18], col: C.wall }); }); [-0.42, 0.42].forEach(function (x2) { q.box(0.06, 0.3, 0.3, { at: [x2, 0, 0], col: C.shade }).box(0.06, 0.7, 0.06, { at: [x2, 0, -0.2], col: C.shade }); });
			var l = p.sub([2.75, 0, -0.75], 0.5); [-0.62, 0.62].forEach(function (x3) { l.box(0.055, 1.2, 0.055, { at: [x3, 0, 0], col: C.line }).box(0.05, 0.05, 0.4, { at: [x3, 1.12, 0], col: C.line }); }); l.bar([-0.62, 1.15, 0.12], [0.62, 1.15, 0.12], 0.018, { col: C.line }); [[-0.4, 0.28, 0.5, C.wall], [-0.04, 0.32, 0.38, C.lit], [0.36, 0.26, 0.46, C.wash]].forEach(function (c) { l.box(c[1], c[2], 0.02, { at: [c[0], 1.14 - c[2], 0.12], col: c[3] }); });
			G.hub.add(G.dress(b.done('garden'), 'rest'));
			grow('apple tree', [-2.55, 0.05], 3.1, 0.34, function (a) { tree(a, C, die, 0.35, 13); }); grow('back tree', [2.15, -2.35], 3.5, 0.45, function (a) { tree(a, C, die, 0.7); }); grow('young tree', [2.75, 1.35], 1.75, 0.3, function (a) { tree(a, C, die, 0.9); }); grow('far tree', [-1.6, -2.7], 2.7, 0.45, function (a) { tree(a, C, die, 0.1); });
			[[-1.95, 1.12, 0.3], [-1.55, 1.52, 0.24], [2.15, 0.62, 0.3], [1.72, 1.2, 0.25], [1.15, 1.62, 0.22], [-2.9, -1.2, 0.34], [3.1, 0.1, 0.26]].forEach(function (z, j) { grow('bush ' + j, [z[0], z[1]], 1, 0.4, function (a) { bush(a, C, z[2], die); }); });
			return list;
		}
	})();
	/* ---------- a deposit ----------
	   A strong tower. Its plain shaft is what was put in; each quarter's interest is one more course of stone on top, as high as its share of the whole: shaft and courses
	   stand on one scale, from the plinth. The courses still to come are outlines, up to the height it will be on its last day, when the lock comes off and the gate opens. */
	KIND.deposit = (function () {
		var H = 5.2, TR = 1.55, FOOT = 0.44, SIDES = 16;
		return {
			plan: function (t) {
				var P = {}, n = held(t.stops, 'n'), N = n.length, all = n[N - 1] || 1; P.y = function (v) { return FOOT + v / all * H; }; P.at = n.map(P.y); P.count = N - 1; P.all = ['shaft', 'gate', 'ghost']; n.forEach(function (_, i) { if (i < N - 1) P.all.push('c' + i); });
				P.form = { H: H, TR: TR, FOOT: FOOT }; P.top = FOOT + H + 0.82; P.sink = 0.86; P.bound = function () { return [[-1, P.top, 0], [1, P.top, 0], [0, -R * 1.14 * SINK * P.sink, 0]]; }; function done(x) { var l = [], i; for (i = 0; i < N - 1; i++) if (i < Math.round(x === undefined ? t.now : x)) l.push('c' + i); return l; }
				P.keys = function (k, x) { var i = /^i(\d+)$/.exec(k); if (i) return +i[1] < t.now ? ['c' + i[1]] : ['c' + i[1], 'ghost']; return { in: ['shaft', 'gate'], grew: done(x), due: ['ghost'], gate: ['gate'], whole: ['shaft', 'gate'].concat(done(x)) }[k] || []; };
				P.anchor = function (k, x) {
					var i = /^i(\d+)$/.exec(k), a = P.at[0], b = figure(P.at, x), r = TR * 0.94; function on(y, f) { return [Math.sin(f) * r, y, Math.cos(f) * r]; }
					if (i) return { at: [0, (P.at[+i[1]] + P.at[+i[1] + 1]) / 2, 0.6], tip: on((P.at[+i[1]] + P.at[+i[1] + 1]) / 2, 0.75), r: 1.5 }; if (k === 'in') return { at: [0, (FOOT + a) / 2, 0.4], tip: on(mix(FOOT, a, 0.62), 0.8), r: 2.7 }; if (k === 'grew') return { at: [0, (a + Math.max(b, a + 0.2)) / 2, 0.6], tip: on((a + b) / 2, 0.75), r: 1.6 };
					if (k === 'due') return { at: [0, (b + P.at[N - 1]) / 2, 0.6], tip: on((b + P.at[N - 1]) / 2, 0.75), r: 1.6 }; if (k === 'gate') return { at: [0, 1.25, TR], tip: [0.5, 1.5, TR + 0.45], r: 1.35 }; if (k === 'whole') return { at: [0, FOOT + H * 0.5, 0], tip: on(b, 0.75), r: 3.4 }; return null;
				};
				return P;
			},
			build: function (Q) {
				var T = Q.T, S = Q.S, C = Q.C, G = Q.G, P = Q.plan, t = Q.tale, hub = G.hub, b, p, i, k, die = S.dice('tower'), N = P.count, courses = [], ghosts = [], shaftH = P.at[0] - FOOT, stone = C.wash.clone().lerp(C.pale, 0.35), joint = C.pale.clone().lerp(C.lit, 0.55), iron = C.ink.clone().lerp(C.line, 0.35);
				function open() { b = S.build(); p = Place(S, b); } function put(name, key, into) { var node = G.dress(b.done(name), key); (into || hub).add(node); return node; }
				/* two round steps, and the shaft laid in even rows of ashlar */
				open(); p.drum(2.5, 2.46, 0.17, { at: [0, 0.1, 0], col: C.wash.clone().lerp(C.lit, 0.22), sides: 32 }).drum(2.12, 2.08, 0.17, { at: [0, FOOT - 0.17, 0], col: C.wash, sides: 32 }); p.drum(2.52, 2.52, 0.03, { at: [0, 0.255, 0], col: C.lit, sides: 32 }).drum(2.14, 2.14, 0.03, { at: [0, FOOT - 0.03, 0], col: C.pale, sides: 32 }); put('steps', 'rest');
				var shaft = new T.Group(); shaft.position.y = FOOT; hub.add(shaft); open(); var rows = 11, rh = shaftH / rows; p.drum(TR - 0.035, TR - 0.035, shaftH, { col: joint, sides: SIDES });
				for (k = 0; k < rows; k++) for (i = 0; i < SIDES; i++) { var a = (i + (k % 2) * 0.5) / SIDES * TAU; b.add(wedge(T, TR - 0.1, TR + (k ? 0 : 0.07), a + 0.006, a + TAU / SIDES - 0.006, rh - 0.022, k * rh + 0.011), { col: stone.clone().lerp(die() < 0.24 ? C.pale : C.wall, die() * 0.55), rough: 0.012 }); }
				/* slits that show a light inside */
				[[0.95, 0.42], [-0.95, 0.42], [0.42, 0.62], [-0.42, 0.62], [0.0, 0.8], [2.2, 0.55], [-2.2, 0.55], [3.1, 0.7], [1.55, 0.72], [-1.55, 0.72]].forEach(function (q) { var s = p.sub([Math.sin(q[0]) * (TR - 0.02), shaftH * q[1], Math.cos(q[0]) * (TR - 0.02)], q[0]); s.box(0.26, 0.56, 0.07, { at: [0, -0.06, 0.02], col: C.lit }).box(0.12, 0.42, 0.05, { at: [0, 0, 0.045], col: C.glass, glow: true }).box(0.34, 0.06, 0.12, { at: [0, -0.1, 0.04], col: C.pale }); }); shaft.add(put('shaft', 'shaft', shaft));
				/* the gatehouse: an arch, a warm room behind it, two leaves strapped with iron, and the lock */
				var gate = new T.Group(), arch = [], w = 0.52, spring = 0.92; gate.position.set(0, FOOT, TR - 0.12); hub.add(gate); for (i = 0; i <= 8; i++) arch.push([-Math.cos(i / 8 * PI) * w, spring + Math.sin(i / 8 * PI) * w]);
				open(); p.cut([[-0.88, 0], [-w, 0]].concat(arch, [[w, 0], [0.88, 0], [0.88, 1.72], [-0.88, 1.72]]), 0.5, { col: C.lit.clone().lerp(C.pale, 0.2) }); p.box(1.9, 0.12, 0.62, { at: [0, 1.68, 0.25], col: C.roof }); [-0.72, -0.24, 0.24, 0.72].forEach(function (x) { p.box(0.28, 0.2, 0.56, { at: [x, 1.8, 0.25], col: C.lit }).box(0.32, 0.05, 0.6, { at: [x, 1.98, 0.25], col: C.roof }); });
				for (i = 0; i < 9; i++) { a = (i + 0.5) / 9 * PI; p.add(new T.BoxGeometry(0.19, 0.17, 0.09), { at: [-Math.cos(a) * (w + 0.1), spring + Math.sin(a) * (w + 0.1), 0.5], turn: [0, 0, PI / 2 - a + PI / 2], col: i % 2 ? C.wash : C.pale }); } [0.1, 0.36, 0.62].forEach(function (y, j) { [-1, 1].forEach(function (s) { p.box(j % 2 ? 0.2 : 0.26, 0.22, 0.09, { at: [s * (w + 0.12), y, 0.5], col: j % 2 ? C.pale : C.wash }); }); });
				p.cut([[-w, 0]].concat(arch, [[w, 0]]), 0.02, { at: [0, 0, 0.12], col: S.night ? C.glass : C.gold.clone().lerp(C.wash, 0.45), glow: true }); [-1, 1].forEach(function (s) { p.box(0.04, 0.3, 0.04, { at: [s * 1.02, 0.95, 0.36], col: iron }).drum(0.07, 0.1, 0.2, { at: [s * 1.02, 1.22, 0.36], col: C.gold, sides: 6, glow: true }).drum(0.13, 0.02, 0.09, { at: [s * 1.02, 1.42, 0.36], col: iron, sides: 6 }); }); put('gatehouse', 'gate', gate);
				var leaves = [-1, 1].map(function (s) { var g = new T.Group(), half = [[0, 0], [0, spring]], j; for (j = 1; j <= 4; j++) half.push([(1 - Math.cos(j / 8 * PI)) * w, spring + Math.sin(j / 8 * PI) * w]); half.push([w - 0.012, 0]); half = half.map(function (q) { return [q[0] * -s, q[1]]; }); if (s < 0) half.reverse(); half.reverse(); open(); p.cut(half, 0.08, { col: C.roof }); for (j = 1; j < 4; j++) p.box(0.016, spring + 0.2 + 0.04 * j, 0.012, { at: [-s * w * j / 4, 0.02, 0.082], col: C.roof2 }); [0.18, 0.56, 0.94].forEach(function (y) { p.box(w * 0.86, 0.075, 0.03, { at: [-s * w * 0.45, y, 0.075], col: iron }); [0.14, 0.4, 0.68].forEach(function (f) { p.ball(0.028, { at: [-s * w * f, y + 0.037, 0.11], fine: 0, col: C.pale }); }); }); g.position.set(s * w, 0, 0.36); g.add(put('leaf', 'gate', g)); gate.add(g); return g; });
				var lock = new T.Group(); open(); p.box(0.34, 0.3, 0.13, { at: [0, 0, 0], col: C.gold }).box(0.38, 0.05, 0.15, { at: [0, -0.01, 0], col: C.gold.clone().lerp(iron, 0.3) }).box(0.38, 0.05, 0.15, { at: [0, 0.26, 0], col: C.gold.clone().lerp(iron, 0.3) }).add(new T.TorusGeometry(0.115, 0.032, 6, 12, PI), { at: [0, 0.38, 0], col: C.stone, soft: true }); [-0.115, 0.115].forEach(function (x) { p.drum(0.032, 0.032, 0.1, { at: [x, 0.29, 0], col: C.stone, sides: 6 }); }); p.disc(0.045, 0.02, { at: [0, 0.17, 0.07], col: iron, sides: 10 }).box(0.03, 0.1, 0.02, { at: [0, 0.07, 0.07], col: iron }); lock.add(put('lock', 'gate', lock)); lock.position.set(0, 0.56, 0.54); gate.add(lock);
				/* one course for each quarter's interest, two shades in turn, so that they can be counted; and the outline it had before it was laid */
				for (k = 0; k < N; k++) {
					var y0 = P.at[k], h = P.at[k + 1] - y0, tone = k % 2 ? C.roof : C.lit.clone().lerp(C.roof, 0.35); open(); p.drum(TR - 0.02, TR - 0.02, h, { col: tone.clone().lerp(C.line, 0.4), sides: SIDES }); for (i = 0; i < SIDES; i++) { a = (i + (k % 2) * 0.5) / SIDES * TAU; b.add(wedge(T, TR - 0.4, TR + 0.05, a + 0.007, a + TAU / SIDES - 0.007, h * 0.9, h * 0.05), { col: tone.clone().lerp(C.lit, die() * 0.18), rough: 0.015 }); }
					var c = put('course ' + (k + 1), 'c' + k); c.position.y = y0; courses.push(c); open(); for (i = 0; i < SIDES; i++) { a = i / SIDES * TAU; var a2 = (i + 1) / SIDES * TAU, rr = TR + 0.03; p.bar([Math.sin(a) * rr, h, Math.cos(a) * rr], [Math.sin(a2) * rr, h, Math.cos(a2) * rr], 0.024, { col: C.roof.clone().lerp(C.lit, S.night ? 0.7 : 0.12) }); if (i % 2 === k % 2) p.bar([Math.sin(a) * rr, 0, Math.cos(a) * rr], [Math.sin(a) * rr, h, Math.cos(a) * rr], 0.02, { col: C.lit }); } p.add(new T.CylinderGeometry(TR, TR, h, SIDES, 1, true).translate(0, h / 2, 0), { col: C.wash, clear: true });
					var g2 = put('to come ' + (k + 1), 'ghost'); g2.position.y = y0; ghosts.push(g2);
				}
				var film = G.skin('ghost')[2]; film.opacity = S.night ? 0.2 : 0.34; film.depthWrite = false; ghosts.forEach(function (g) { g.traverse(function (m) { m.castShadow = false; }); });
				/* a deck on what is built, with a flag for the last day; and a hoist that holds the next course's stone */
				open(); p.drum(TR - 0.12, TR - 0.12, 0.035, { col: C.sand, sides: SIDES }); [-0.8, -0.4, 0, 0.4, 0.8].forEach(function (x) { p.box(0.02, 0.012, 2.5 - x * x, { at: [x, 0.03, 0], col: C.line }); }); var deck = put('deck', 'body');
				open(); p.drum(0.045, 0.03, 1.5, { col: C.wall, sides: 7 }).ball(0.075, { at: [0, 1.53, 0], fine: 1, col: C.gold }).cut([[0, 0], [0.92, -0.1], [0.72, -0.28], [0.92, -0.5], [0, -0.56]], 0.025, { at: [0.03, 1.42, -0.012], col: C.roof }).box(0.62, 0.09, 0.026, { at: [0.05, 1.05, -0.012], col: C.wash }); var flag = put('flag', 'gate');
				open(); var mh = FOOT + H + 0.32, mx = -2.45, mz = -1.0; [[-0.14, -0.14], [0.14, -0.14], [0.14, 0.14], [-0.14, 0.14]].forEach(function (q) { p.bar([mx + q[0] * 1.5, 0.1, mz + q[1] * 1.5], [mx + q[0] * 0.8, mh, mz + q[1] * 0.8], 0.05, { col: C.line }); }); for (i = 0; i < 9; i++) { var yy = 0.3 + i * (mh - 0.5) / 9, dy = (mh - 0.5) / 9; p.bar([mx - 0.19, yy, mz + 0.19], [mx + 0.17, yy + dy, mz + 0.17], 0.03, { col: C.roof }).bar([mx + 0.19, yy, mz - 0.19], [mx + 0.17, yy + dy, mz + 0.17], 0.03, { col: C.roof }); }
				p.bar([mx - 1.0, mh - 0.02, mz - 0.42], [0.15, mh + 0.22, 0.06], 0.075, { col: C.roof }).bar([mx, mh, mz], [mx, mh + 0.3, mz], 0.06, { col: C.line }).bar([mx, mh + 0.3, mz], [0.1, mh + 0.25, 0.04], 0.022, { col: C.line }).bar([mx, mh + 0.3, mz], [mx - 1, mh + 0.02, mz - 0.42], 0.022, { col: C.line }).box(0.4, 0.34, 0.3, { at: [mx - 0.92, mh - 0.36, mz - 0.39], col: C.stone }).box(0.62, 0.12, 0.62, { at: [mx, 0.1, mz], col: C.stone }); var crane = put('hoist', 'body');
				open(); p.box(0.02, 1, 0.02, { at: [0, 0, 0], col: C.line }); var rope = put('rope', 'body'); open(); b.add(wedge(T, 0.35, 0.8, -0.42, 0.42, 0.17), { at: [0, -0.34, -0.55], col: C.lit }); p.bar([-0.2, -0.17, 0], [0, 0, 0], 0.018, { col: C.line }).bar([0.2, -0.17, 0], [0, 0, 0], 0.018, { col: C.line }); var block = put('next stone', 'body');
				/* round it: clipped shrubs, two lamps, a flagged way to the gate */
				open(); p = p.sub([0, 0.1, 0]); for (i = 0; i < 4; i++) p.box(0.92 - i * 0.02, 0.035, 0.24, { at: [(i % 2) * 0.05, 0, 2.62 + i * 0.27], col: i % 2 ? C.wash : C.pale }); [-1, 1].forEach(function (s) { MARK.lamp(p.sub([s * 0.98, 0, 3.0], 0, 0.95), C); [[2.75, 1.2, 0.34], [2.95, 0.2, 0.42], [2.2, 2.05, 0.28], [1.6, 2.75, 0.22]].forEach(function (q, j) { if (s < 0 && j === 1) return; p.drum(q[2] * 0.62, q[2] * 0.5, 0.12, { at: [s * q[0], 0, q[1]], col: C.line, sides: 8 }).ball(q[2], { at: [s * q[0], q[2] * 0.95 + 0.06, q[1]], turn: [0, j, 0], col: C.roof2, top: C.lit, rough: 0.05 }); if (j < 2) p.drum(q[2] * 0.6, 0.01, q[2] * 1.7, { at: [s * q[0], q[2] * 1.6, q[1]], col: C.roof2, top: C.lit, sides: 7, rough: 0.04 }); }); });
				[[1.2, -2.85, 1.9, 0.2], [2.45, -1.75, 2.5, 0.6], [-0.4, -3.1, 1.5, 0.5]].forEach(function (q) { tree(p.sub([q[0], 0, q[1]], 0, q[2]), C, die, q[3]); }); put('garden', 'rest');
				return {
					set: function (x, d) {
						var hid = d.hid, last = P.count, on = clamp(x - (last - 1), 0, 1), up = soft(on * 1.7 - 0.7), top = mix(figure(P.at, x), FOOT + H * 0.9, hid), i, e; shaft.scale.y = mix(1, H * 0.9 / shaftH, hid);
						for (i = 0; i < last; i++) { var f = clamp(x - i, 0, 1); e = soft(f * 1.25 - 0.25); courses[i].visible = f > 0.2 && hid < 0.5; courses[i].position.y = P.at[i] + (1 - e) * 0.75; ghosts[i].visible = f < 0.55 && hid < 0.5; }
						deck.position.y = top; flag.position.y = top; flag.scale.setScalar(Math.max(0.001, up * 0.72)); flag.visible = up > 0.01; crane.visible = up < 0.5; rope.visible = block.visible = up < 0.02 && hid < 0.5; var hang = Math.max(top + 0.62, FOOT + H * 0.93); hang = mix(hang, top + 0.32, soft(1 - Math.abs((x % 1) - 0.12) * 6) * (d.spring || d.hold ? 1 : 0)); block.position.set(0.12, hang, 0.05); rope.position.set(0.12, hang, 0.05); rope.scale.y = Math.max(0.05, FOOT + H + 0.52 - hang);
						leaves[0].rotation.y = -up * 1.95; leaves[1].rotation.y = up * 1.95; lock.visible = up < 0.35; lock.position.y = 0.56 - Math.min(0.3, up * 1.2); lock.rotation.z = up * 1.4;
					},
					which: function (key) { return key === 'shaft' ? 'in' : key === 'gate' ? 'in' : /^c\d+$/.test(key) ? 'i' + key.slice(1) : null; }
				};
			}
		};
	})();
	/* ---------- an account ----------
	   An orchard on its own ground. Ground and trees are on one scale, so many pounds a cube: the ground is the money put in, one bank of it for each year, the oldest lowest and widest; the crowns are what
	   it is worth, one tree for each holding, its crown as large as its amount. Green, from the top down, is the share that it has risen; gold is the share that was put in.
	   What was held on an earlier day is not on record, only what it came to: then the four crowns together make that day's balance, each scaled alike. */
	KIND.account = (function () {
		var BANK = [3.38, 3.08, 2.76, 2.42, 2.08, 1.76], SPOT = [[-0.3, -0.72, 1.12], [1.62, 0.42, 0.62], [-1.72, 0.78, 0.5], [0.12, 1.62, 0.34], [1.3, -1.5, 0.5], [-1.6, -1.2, 0.5]], Y0 = 0.1, SHAPE = ['round', 'oval', 'tiered', 'cone', 'oval', 'round'];
		var CUT = { round: [[0.24, 0], [0.62, 0.13], [0.88, 0.36], [0.98, 0.7], [0.94, 1.05], [0.76, 1.38], [0.45, 1.6], [0, 1.7]], oval: [[0.22, 0], [0.52, 0.16], [0.7, 0.5], [0.74, 0.95], [0.66, 1.4], [0.46, 1.78], [0.22, 2.0], [0, 2.08]], tiered: [[0.4, 0], [0.86, 0.12], [0.88, 0.42], [0.44, 0.6], [0.42, 0.7], [0.68, 0.8], [0.68, 1.06], [0.32, 1.22], [0.3, 1.32], [0.46, 1.4], [0.42, 1.62], [0, 1.78]], cone: [[0.3, 0], [0.66, 0.1], [0.68, 0.26], [0.5, 0.72], [0.32, 1.16], [0.14, 1.58], [0, 1.74]] };
		function vol(p, y) { var s = 0, i; for (i = 1; i < p.length; i++) { var a = p[i - 1], b = p[i], top = b[1], r = b[0]; if (a[1] >= y) break; if (top > y) { r = mix(a[0], b[0], (y - a[1]) / (b[1] - a[1])); top = y; } s += (top - a[1]) * (a[0] * a[0] + a[0] * r + r * r) / 3; } return s * PI * 0.955; }
		/* the height in a shape, foot to top, over which a share of it lies */
		function over(p, share) { var all = vol(p, 9), lo = 0, hi = p[p.length - 1][1], i, m; if (share <= 0) return hi + 0.05; for (i = 0; i < 18; i++) { m = (lo + hi) / 2; if (vol(p, m) > all * (1 - share)) hi = m; else lo = m; } return lo; }
		return {
			plan: function (t) {
				var P = {}, n = held(t.stops, 'n'), put = held(t.stops, 'put'), now = n[t.now] || 1, per = 24.6 / now, held4 = section(t.rec, 'inside'), rows = held4 && held4.rows ? held4.rows.map(function (r) { return +r.fig.amount; }) : [now], sum = rows.reduce(function (a, b) { return a + b; }, 0), years = {}, caps = [], i;
				if (t.flows.length) t.flows.forEach(function (f) { var y = String(f.iso).slice(0, 4); years[y] = (years[y] || 0) + (f.way === 'out' ? -f.n : f.n); }); else years.all = put[t.now]; caps = Object.keys(years).sort().map(function (y) { return Math.max(0, years[y]); });
				P.years = Object.keys(years).sort(); P.per = per; P.rows = rows.map(function (v) { return v / sum; }).slice(0, SPOT.length); P.all = ['ground', 'crowns', 'green']; P.high = caps.map(function (c, j) { return c * per / (PI * BANK[j] * BANK[j]); });
				P.put = function (x, d) { return mix(figure(put, x), put[t.now], d ? d.hid : 0); }; P.value = function (x, d) { var v = figure(n, x); if (d && d.w) v = mix(v, d.wn, d.w); return mix(v, now, d ? d.hid : 0); };
				P.banks = function (x, d) { var left = P.put(x, d), eq = d ? d.hid : 0, avg = P.high.reduce(function (a, b) { return a + b; }, 0) / P.high.length; return caps.map(function (c, j) { var a = clamp(left, 0, c); left -= a; return mix(c ? a / c * P.high[j] : 0, avg, eq); }); };
				P.size = function (j, x, d) { var v = P.value(x, d) * per * mix(P.rows[j], 1 / P.rows.length, d ? d.hid : 0); return Math.cbrt(v / vol(CUT[SHAPE[j]], 9)); };
				P.share = function (x, d) { var v = P.value(x, d); return clamp((v - P.put(x, d)) / v, 0, 1) * (d ? 1 - d.hid : 1); };
				P.form = { BANK: BANK, SPOT: SPOT, CUT: CUT, SHAPE: SHAPE, Y0: Y0, over: over }; P.top = 5.1; P.bound = function () { return [[-1.2, P.top, 0], [1.2, P.top, 0], [0, -R * 1.2 * SINK, 0]]; };
				P.keys = function (k) { return { in: ['ground'], grew: ['green'], whole: ['crowns', 'green'] }[k] || []; };
				P.anchor = function (k, x) { var g = P.banks(x).reduce(function (a, b) { return a + b; }, 0), s = P.size(0, x); if (k === 'in') return { at: [0, Y0 + g / 2, 1.2], tip: [Math.sin(0.72) * 3.0, Y0 + g * 0.62, Math.cos(0.72) * 3.0], r: 2.7, up: 0.3 }; if (k === 'grew') return { at: [0, Y0 + g + SPOT[0][2] + s * 1.15, 0], tip: [SPOT[0][0] - 0.34 * s, Y0 + g + SPOT[0][2] + s * 1.46, SPOT[0][1] + 0.4 * s], r: 2.4 }; if (k === 'whole') return { at: [0, 1.7, 0], tip: [0.4, Y0 + g + SPOT[0][2] + s * 0.7, 0.2], r: 3 }; return null; };
				return P;
			},
			build: function (Q) {
				var T = Q.T, S = Q.S, C = Q.C, G = Q.G, P = Q.plan, t = Q.tale, hub = G.hub, die = S.dice('orchard'), b, p, i, k, banks = [], trees = [];
				var leaf = S.night ? S.c('c3').lerp(C.gold, 0.12) : S.c('leaf').lerp(S.c('c3'), 0.35), leaf2 = S.night ? S.c('c3').lerp(C.gold, 0.4) : S.c('leaf').lerp(C.gold, 0.32), earth = C.roof.clone().lerp(C.sand, 0.45), turf = C.pale.clone().lerp(C.gold, 0.2);
				function open() { b = S.build(); p = Place(S, b); } function put(name, key, planes, into) { var node = G.dress(b.done(name), key, planes); (into || hub).add(node); return node; }
				/* the banks: dry stone to its own height, turf on top; each one comes up out of the one below as its year's money goes in */
				P.high.forEach(function (h, j) {
					var r = BANK[j], m = Math.round(r * 11), rows = Math.max(1, Math.round(h / 0.09)), rh = h / rows, q; open(); p.drum(r - 0.05, r - 0.05, h - 0.002, { col: earth.clone().lerp(C.line, 0.35), sides: 40 });
					for (q = 0; q < rows; q++) for (i = 0; i < m; i++) { var a = (i + (q % 2) * 0.5) / m * TAU; b.add(wedge(T, r - 0.14, r + (die() - 0.5) * 0.03, a + 0.006, a + TAU / m - 0.006, rh - 0.012, q * rh + 0.004), { col: earth.clone().lerp(die() < 0.5 ? C.wash : C.lit, 0.12 + die() * 0.34) }); }
					var rim = [], mid = []; for (i = 0; i < 36; i++) rim.push([Math.sin(i / 36 * TAU) * (r - 0.03), h, Math.cos(i / 36 * TAU) * (r - 0.03)]); for (i = 0; i < 12; i++) { var e = (i + die() * 0.6) / 12 * TAU; mid.push([Math.sin(e) * r * 0.55, h, Math.cos(e) * r * 0.55]); } var skin = sew(rim, mid).concat(mid.map(function (v, z) { return [v, mid[(z + 1) % 12], [0, h, 0]]; })); [0, 1, 2].forEach(function (z) { b.add(solid(T, skin.filter(function (_, y) { return y % 3 === z; })), { col: turf.clone().lerp(z === 1 ? C.wash : C.lit, z ? 0.2 : 0.04) }); });
					banks.push(put('bank ' + P.years[j], 'ground'));
				});
				/* the trees */
				P.rows.forEach(function (_, j) {
					var prof = CUT[SHAPE[j]], g = new T.Group(), crown = new T.Group(), gold = [new T.Plane(new T.Vector3(0, -1, 0), 0)], green = [new T.Plane(new T.Vector3(0, 1, 0), 0)], bark = C.line, stem = SPOT[j][2], sides = j === 0 ? 18 : 14; hub.add(g); g.position.set(SPOT[j][0], 0, SPOT[j][1]);
					open(); p.drum(0.17, 0.1, stem + 0.3, { col: bark, sides: 7 }).drum(0.27, 0.15, 0.12, { col: bark, sides: 7 }); if (j < 3) [0.3, 2.4, 4.5].forEach(function (a) { p.bar([0, stem * 0.55, 0], [Math.sin(a) * 0.42, stem + 0.24, Math.cos(a) * 0.42], 0.085, { col: bark, sides: 5 }); }); var trunk = put('trunk', 'crowns', null, g); trunk.scale.set(j ? 0.8 : 1.15, 1, j ? 0.8 : 1.15);
					function facets() { var rings = [], q, tris = []; for (q = 0; q < prof.length; q++) { var ring = [], y = prof[q][1], r = prof[q][0]; if (r) for (i = 0; i < sides; i++) { var a = (i + (q % 2) * 0.5) / sides * TAU, f = q && q < prof.length - 1 ? 1 + (die() - 0.5) * 0.07 : 1; ring.push([Math.sin(a) * r * f, y + (q ? (die() - 0.5) * 0.05 : 0), Math.cos(a) * r * f]); } rings.push(ring.length ? ring : [[0, y, 0]]); } tris = rings[0].map(function (v, z) { return [[0, 0.06, 0], rings[0][(z + 1) % sides], v]; }); for (q = 1; q < rings.length; q++) { var A = rings[q - 1], B = rings[q]; for (i = 0; i < sides; i++) { if (B.length === 1) tris.push([A[i], A[(i + 1) % sides], B[0]]); else if (q % 2) tris.push([A[i], A[(i + 1) % sides], B[i]], [A[(i + 1) % sides], B[(i + 1) % sides], B[i]]); else tris.push([A[i], B[(i + 1) % sides], B[i]], [A[i], A[(i + 1) % sides], B[(i + 1) % sides]]); } } return tris; }
					var tris = facets(), parts = [[], [], []]; tris.forEach(function (f, z) { parts[(z * 5 + (z >> 3)) % 3].push(f); }); var shade = C.roof.clone().lerp(C.gold, 0.3 + (j % 3) * 0.13);
					open(); parts.forEach(function (l, z) { b.add(solid(T, l), { col: shade.clone().lerp(C.line, 0.3 - z * 0.07), top: shade.clone().lerp(C.gold, 0.55 + z * 0.1), rough: 0.05 }); }); put('crown', 'crowns', gold, crown); open(); parts.forEach(function (l, z) { b.add(solid(T, l), { col: leaf.clone().lerp(C.ink, 0.1 - z * 0.03), top: leaf2.clone().lerp(C.wash, z * 0.06), rough: 0.05 }); }); put('risen', 'green', green, crown);
					g.add(crown); trees.push({ g: g, crown: crown, trunk: trunk, gold: gold[0], green: green[0], prof: prof, stem: stem });
				});
				/* a ladder in the great tree, a basket under it, a bench, a shed with its light on, a gate and steps up */
				var top = new T.Group(); hub.add(top); open(); [-1, 1].forEach(function (s) { p.bar([-0.05 + s * 0.17, 0, 0.62], [-0.08 + s * 0.13, 1.72, -0.02], 0.045, { col: C.wall }); }); for (i = 0; i < 7; i++) { var f = 0.12 + i * 0.13; p.bar([-0.24, 1.72 * f, 0.62 - 0.64 * f], [0.1, 1.72 * f, 0.62 - 0.64 * f], 0.035, { col: C.shade }); }
				[[0.62, 0.62], [-0.62, 0.92]].forEach(function (q, z) { p.drum(0.15, 0.2, 0.2, { at: [q[0], 0, q[1]], col: C.sand.clone().lerp(C.line, 0.3), sides: 9 }); for (i = 0; i < 7; i++) p.ball(0.062, { at: [q[0] + Math.sin(i * 2.2) * 0.1 * (i ? 1 : 0), 0.21 + (i % 3) * 0.02, q[1] + Math.cos(i * 2.2) * 0.1 * (i ? 1 : 0)], fine: 0, col: (i + z) % 3 ? C.gold : C.roof }); });
				var be = p.sub([-1.28, 0, 1.72], 0.45); [0, 0.11].forEach(function (z) { be.box(0.8, 0.04, 0.09, { at: [0, 0.25, z], col: C.wall }); }); be.box(0.8, 0.09, 0.035, { at: [0, 0.4, -0.08], col: C.wall }); [-0.33, 0.33].forEach(function (x) { be.box(0.05, 0.25, 0.22, { at: [x, 0, 0.05], col: C.shade }).box(0.05, 0.5, 0.05, { at: [x, 0, -0.08], col: C.shade }); }); put('orchard things', 'rest', null, top);
				open(); p = p.sub([0, 0.1, 0]); var sh = p.sub([2.62, 0, -1.95], -0.62, 0.62); sh.box(1.3, 1.05, 1.05, { col: C.wall }).box(1.36, 0.12, 1.11, { col: C.stone }); gable(sh.sub([0, 1.05, 0], PI / 2), C, 1.05, 0.5, 1.3, { rows: 4, over: 0.12, end: 0.1 }); sh.box(0.42, 0.8, 0.05, { at: [-0.3, 0.06, 0.53], col: C.roof }); pane(sh.sub([0, 0, 0.525]), C, 0.32, 0.42, 0.4, 0.38, { cols: 2, bar: 0.6 });
				for (i = 0; i < 24; i++) { var an = 0.34 + i / 23 * (TAU - 0.68); if (Math.abs(an - 2.22) < 0.34) continue; p.ball(0.17 + die() * 0.035, { at: [Math.sin(an) * 3.52, 0.1, Math.cos(an) * 3.52], turn: [die() * 3, die() * 6, 0], scale: [1.1, 0.9, 1], fine: 0, col: C.roof, top: C.lit, rough: 0.05 }); }
				[-1, 1].forEach(function (s) { p.box(0.12, 0.78, 0.12, { at: [s * 0.42, 0, 3.5], col: C.wash }).box(0.17, 0.05, 0.17, { at: [s * 0.42, 0.78, 3.5], col: C.roof }); MARK.lamp(p.sub([s * 0.42, 0.55, 3.5], 0, 0.42), C); }); put('hedge and shed', 'rest');
				/* the steps go up the banks, a step to each */
				var steps = P.high.map(function (h, j) { open(); p.box(0.66, Math.max(0.02, h), 0.34, { at: [0, 0, BANK[j] + 0.1], col: C.wash.clone().lerp(C.sand, j % 2 * 0.25) }); return put('step', 'rest'); });
				return {
					set: function (x, d) {
						var hs = P.banks(x, d), y = Y0, share = P.share(x, d); hs.forEach(function (h, j) { banks[j].position.y = y + h - P.high[j]; banks[j].visible = h > 0.003; steps[j].position.y = y + h - P.high[j]; steps[j].visible = h > 0.003; y += h; }); top.position.y = y;
						trees.forEach(function (q, j) { var k2 = P.size(j, x, d), up = mix(0.62, 1, clamp(k2 / P.size(j, t.now), 0, 1.1)), cy = y + q.stem * up; q.g.position.y = y; q.trunk.scale.y = up; q.crown.position.y = q.stem * up; q.crown.scale.setScalar(k2); var cut = cy + over(q.prof, share) * k2; q.gold.constant = cut; q.green.constant = -cut; });
					},
					which: function (key, at, x) { return key === 'ground' ? 'in' : key === 'green' || key === 'crowns' ? 'grew' : null; }
				};
			}
		};
	})();
	/* ---------- one figure ----------
	   Money that can be spent today, known on one day only: a pool that keeps still, one boat on it, one mark on its bank. No size here is an amount, for there is no second figure to stand it against.
	   Nothing turns with the finger but the light: the sun goes over, and the shadows and the boat's likeness in the water go with it. */
	KIND.savings = (function () {
		return {
			plan: function () { var P = {}; P.top = 4.5; P.all = ['pool']; P.bound = function () { return [[-1, P.top, 0], [1, P.top, 0], [0, -R * 1.2 * SINK, 0]]; }; P.keys = function (k) { return k === 'whole' ? ['pool'] : []; }; P.anchor = function (k) { return k === 'whole' ? { at: [0, 1.2, 0], tip: [0.35, 1.5, 0.3], r: 2.7 } : null; }; return P; },
			build: function (Q) {
				var T = Q.T, S = Q.S, C = Q.C, G = Q.G, die = S.dice('pool'), b, p, i, j, W = 0.12, N = 40, hub = G.hub, mirror = new T.Group();
				function hue(step) { var k = { lit: [0.74, 0.35, 0.2], pale: [0.72, 0.62, 0.54], wash: [0.66, 0.82, 0.74] }[step], c = S.c('c3'), h = {}; if (!k) return S.c('c3', step); c.getHSL(h, T.SRGBColorSpace); return c.setHSL(h.h, Math.max(h.s, 0.7) * k[0] * 0.62 / 0.72, mix(h.l, 1, k[2]), T.SRGBColorSpace); }
				/* the island's meadow keeps the clear green it has on Assets */
				if (G.isle) { var t = {}, h2 = {}, c2 = new T.Color(); S.c('c3').getHSL(t, T.SRGBColorSpace); G.isle.node.traverse(function (o) { var a = o.isMesh && o.geometry.attributes.color, z; if (!a) return; for (z = 0; z < a.count; z++) { c2.setRGB(a.getX(z), a.getY(z), a.getZ(z)).getHSL(h2, T.SRGBColorSpace); if (h2.l < 0.34) continue; c2.setHSL(t.h, Math.max(h2.s, 0.36), h2.l, T.SRGBColorSpace); a.setXYZ(z, c2.r, c2.g, c2.b); } a.needsUpdate = true; }); }
				C = Object.assign({}, C, { lit: hue('lit'), pale: hue('pale'), wash: hue('wash') }); C.ground = C.pale.clone();
				function open() { b = S.build(); p = Place(S, b); } function put(name, key, into) { var node = G.dress(b.done(name), key); (into || hub).add(node); return node; }
				function shore(a) { return 3.36 + 0.2 * Math.sin(a * 2 + 0.7) + 0.14 * Math.sin(a * 3 + 2) + 0.06 * Math.sin(a * 7); } function at(a, d, y) { return [Math.sin(a) * d, y, Math.cos(a) * d]; }
				function ring(f0, f1, y0, y1, w0, w1) { var tris = [], z; for (z = 0; z < N; z++) { var a = z / N * TAU, e = (z + 1) / N * TAU, A = at(a, shore(a) * f0 + (w0 || 0) * Math.sin(a * 4), y0), B = at(e, shore(e) * f0 + (w0 || 0) * Math.sin(e * 4), y0), D = at(a, shore(a) * f1 + (w1 || 0) * Math.sin(a * 4), y1), E = at(e, shore(e) * f1 + (w1 || 0) * Math.sin(e * 4), y1); tris.push([A, B, E], [A, E, D]); } return solid(T, tris); }
				/* the bank: sand to the water, then a low green lip with stones in it */
				open(); b.add(ring(1.06, 0.97, 0.24, 0.06), { col: S.c('sand', 'pale') }).add(ring(1.2, 1.06, 0.34, 0.24), { col: C.pale.clone().lerp(C.lit, 0.14), rough: 0.03 }).add(ring(1.3, 1.2, 0.2, 0.34), { col: C.wash.clone().lerp(C.pale, 0.35), rough: 0.03 }).add(ring(1.38, 1.3, 0.0, 0.2), { col: C.pale, rough: 0.03 });
				[[0.62, 0.3], [0.78, 0.18], [-0.95, 0.34], [-1.12, 0.2], [2.1, 0.3], [-2.5, 0.36], [-2.3, 0.22], [1.36, 0.2], [-0.42, 0.16]].forEach(function (q) { var v = at(q[0], shore(q[0]) * 1.07, 0.2); b.add(new T.DodecahedronGeometry(q[1], 0), { at: v, turn: [die() * 3, die() * 3, die() * 3], scale: [1.25, 0.72, 1], col: C.stone.clone().lerp(C.lit, die() * 0.3), top: C.wash, rough: 0.05 }); }); put('bank', 'rest');
				/* still water, in three depths. It is drawn after all else that is solid, and marks where it can be seen: the likeness is drawn there only */
				open(); b.add(ring(1.02, 0.86, W, W, 0, 0.05), { col: S.c('water', 'pale') }).add(ring(0.86, 0.62, W, W, 0.05, 0.09), { col: S.c('water', 'lit') }); var deep = [], z; for (z = 0; z < N; z++) { var a0 = z / N * TAU, a1 = (z + 1) / N * TAU; deep.push([at(a0, shore(a0) * 0.62 + 0.09 * Math.sin(a0 * 4), W), at(a1, shore(a1) * 0.62 + 0.09 * Math.sin(a1 * 4), W), [0, W, 0]]); } b.add(solid(T, deep), { col: S.c('water') }); var water = put('water', 'water');
				G.skin('water').forEach(function (m) { m.stencilWrite = true; m.stencilRef = 1; m.stencilFunc = T.AlwaysStencilFunc; m.stencilZPass = T.ReplaceStencilOp; }); water.traverse(function (m) { m.renderOrder = 5; });
				/* what stands in or over the water, and so is seen in it */
				function boat(q) {
					var HULL = [[-0.5, 0.1, 0.16], [-0.42, 0.14, 0.15], [-0.25, 0.17, 0.135], [-0.02, 0.18, 0.13], [0.18, 0.155, 0.138], [0.34, 0.1, 0.155], [0.45, 0.045, 0.175], [0.53, 0.004, 0.2]], low = [], band = [], deck = [], s, m; function v(k, w, y, g) { return [k[0] * (y < 0 ? 0.93 : 1), y < 0 ? y : k[2] * y, g * k[1] * w]; } function quad(l, A, B, D, E) { l.push([A, B, D], [A, D, E]); }
					for (m = 0; m < HULL.length - 1; m++) { var A = HULL[m], B = HULL[m + 1]; for (s = -1; s < 2; s += 2) { var l = [v(A, 0.6, -0.02, s), v(A, 0.92, 0.62, s), v(A, 1.0, 0.86, s), v(A, 1.05, 1, s)], r = [v(B, 0.6, -0.02, s), v(B, 0.92, 0.62, s), v(B, 1.0, 0.86, s), v(B, 1.05, 1, s)]; [0, 1, 2].forEach(function (f) { var o = f === 1 ? band : low; if (s > 0) quad(o, l[f], r[f], r[f + 1], l[f + 1]); else quad(o, r[f], l[f], l[f + 1], r[f + 1]); }); } quad(deck, [A[0], A[2] * 0.93, A[1]], [B[0], B[2] * 0.93, B[1]], [B[0], B[2] * 0.93, -B[1]], [A[0], A[2] * 0.93, -A[1]]); }
					var e = HULL[0]; quad(low, [e[0] * 0.93, -0.02, -e[1] * 0.6], [e[0] * 0.93, -0.02, e[1] * 0.6], [e[0], e[2], e[1] * 1.05], [e[0], e[2], -e[1] * 1.05]); q.add(solid(T, low), { col: S.c('c3', 'deep'), top: S.c('c3') }).add(solid(T, band), { col: S.c('cream') }).add(solid(T, deck), { col: S.c('sand', 'lit') });
					for (m = -5; m < 6; m++) q.box(0.86, 0.004, 0.004, { at: [0, 0.133, m * 0.026], col: C.line }); q.box(0.22, 0.012, 0.16, { at: [-0.3, 0.128, 0], col: S.c('c3', 'dark') }).box(0.2, 0.02, 0.04, { at: [-0.3, 0.138, 0.085], col: S.c('sand') }).box(0.2, 0.02, 0.04, { at: [-0.3, 0.138, -0.085], col: S.c('sand') });
					q.box(0.27, 0.075, 0.18, { at: [0.06, 0.115, 0], col: S.c('cream') }).box(0.31, 0.016, 0.21, { at: [0.06, 0.188, 0], col: S.c('c3') }).box(0.1, 0.012, 0.09, { at: [0.0, 0.204, 0], col: S.c('c3', 'deep') }); [-0.02, 0.06, 0.14].forEach(function (x) { q.box(0.045, 0.032, 0.188, { at: [x, 0.137, 0], col: C.glass, glow: true }); }); q.box(0.005, 0.045, 0.1, { at: [0.197, 0.133, 0], col: C.glass, glow: true });
					q.drum(0.013, 0.008, 0.98, { at: [-0.02, 0.12, 0], col: S.c('sand').lerp(C.line, 0.4), sides: 7 }).bar([-0.02, 1.07, 0], [0.52, 0.2, 0], 0.005, { col: C.ink }).bar([-0.02, 1.07, 0], [-0.49, 0.17, 0], 0.005, { col: C.ink }).bar([-0.02, 0.7, 0], [0, 0.13, 0.17], 0.004, { col: C.ink }).bar([-0.02, 0.7, 0], [0, 0.13, -0.17], 0.004, { col: C.ink });
					function cloth(f0, f1, hd, belly, col, tip, rows, cols) { var g = [], x, y; function c(u, w) { var L = [mix(f0[0], hd[0], w), mix(f0[1], hd[1], w)], K2 = [mix(f1[0], hd[0], w), mix(f1[1], hd[1], w)], o = Math.sin(w * PI) * 0.05 * (K2[0] < L[0] ? -1 : 1); return [mix(L[0], K2[0], u) + o * u, mix(L[1], K2[1], u), belly * 4 * u * (1.05 - u) * (0.3 + 0.7 * Math.sin((0.15 + w * 0.7) * PI)) * (1 - w * 0.8)]; } for (y = 0; y < rows; y++) for (x = 0; x < cols; x++) { var a = c(x / cols, y / rows), d = c((x + 1) / cols, y / rows), e2 = c((x + 1) / cols, (y + 1) / rows), f = c(x / cols, (y + 1) / rows); g.push([a, d, e2], [a, e2, f], [d, a, f], [d, f, e2]); } q.add(solid(T, g), { col: col, top: tip }); }
					cloth([-0.04, 0.24], [-0.46, 0.25], [-0.03, 1.05], 0.07, S.c('cream'), S.c('cream', 'pale'), 9, 5); cloth([0.02, 0.2], [0.49, 0.21], [0.0, 0.94], 0.05, S.c('cream').lerp(S.c('sand'), 0.18), S.c('cream', 'pale'), 8, 4); [0.32, 0.5, 0.68].forEach(function (f) { q.bar([-0.05, 0.24 + f * 0.78, 0.012], [-0.05 - 0.4 * (1 - f) , 0.25 + f * 0.78, 0.075 * (1 - f)], 0.004, { col: S.c('sand') }); });
					q.bar([-0.02, 0.23, 0], [-0.47, 0.24, 0.0], 0.014, { col: C.line }).cut([[0, 0], [-0.13, -0.03], [0, -0.065]], 0.004, { at: [-0.02, 1.17, 0], col: S.c('c3') }).drum(0.005, 0.004, 0.1, { at: [-0.02, 1.08, 0], col: C.ink, sides: 4 }).bar([-0.46, 0.16, 0], [-0.56, 0.24, 0], 0.01, { col: S.c('sand') }); if (S.night) q.ball(0.022, { at: [-0.02, 1.2, 0], fine: 1, col: C.glass, glow: true });
				}
				function afloat(q) { boat(q.sub([-0.35, W, -0.35], -0.36, 3.15)); q.ball(0.12, { at: [2.0, W + 0.05, 0.75], fine: 1, col: S.c('cream') }).box(0.03, 0.12, 0.03, { at: [2.0, W + 0.12, 0.75], col: C.line }).bar([1.28, W + 0.55, 0.28], [1.96, W + 0.12, 0.72], 0.014, { col: C.line }); }
				open(); afloat(p); put('boat', 'pool'); var flip = new T.Group(); open(); afloat(p); flip.add(put('likeness', 'likeness', flip)); mirror.add(flip); flip.scale.y = -1; flip.position.y = W * 2; hub.add(mirror); mirror.visible = false;
				/* a jetty from the left with its lamp, reeds, lilies, and a willow at the back */
				open(); p = p.sub([0, 0, 0]); var ja = -1.2, jr = shore(ja); var jt = p.sub(at(ja, jr + 0.3, 0), ja + PI); for (i = 0; i < 9; i++) jt.box(0.62, 0.06, 0.17, { at: [0, 0.34, i * 0.19], turn: [0, (die() - 0.5) * 0.04, 0], col: S.c('sand', i % 2 ? 'lit' : 'pale') }); [[-0.28, 0.35], [0.28, 0.35], [-0.28, 1.0], [0.28, 1.0], [-0.28, 1.6], [0.28, 1.6]].forEach(function (q) { jt.drum(0.045, 0.045, q[1] > 1.5 ? 0.62 : 0.42, { at: [q[0], 0, q[1]], col: C.line, sides: 6 }); }); MARK.lamp(jt.sub([0.28, 0.4, 0.3], 0, 0.72), C);
				[[0.98, 9, 0.7], [-0.62, 7, 0.6], [2.5, 10, 0.85], [-2.05, 8, 0.8]].forEach(function (q) { for (i = 0; i < q[1]; i++) { var a = q[0] + (die() - 0.5) * 0.26, v = at(a, shore(a) * (0.94 + die() * 0.08), W - 0.03), h = q[2] * (0.6 + die() * 0.5); p.drum(0.02, 0.008, h, { at: v, turn: [(die() - 0.5) * 0.2, 0, (die() - 0.5) * 0.24], col: S.c('c3', 'deep'), top: C.lit, sides: 4 }); if (i % 3 === 0) p.drum(0.032, 0.03, 0.15, { at: [v[0], h * 0.86, v[2]], col: S.c('sand').lerp(C.line, 0.55), sides: 5 }); } });
				[[1.5, 1.75, 0.2], [1.85, 1.6, 0.14], [1.62, 2.1, 0.13], [-2.3, -1.1, 0.19], [-2.55, -0.8, 0.13]].forEach(function (q, k) { p.add(new T.CylinderGeometry(q[2], q[2], 0.014, 9, 1, false, 0.4 + k, TAU - 0.55), { at: [q[0], W + 0.008, q[1]], col: S.c('c3'), top: C.lit }); if (k % 3 === 0) [0, 1, 2, 3, 4].forEach(function (z) { p.drum(0.03, 0.002, 0.1, { at: [q[0], W + 0.015, q[1]], turn: [Math.cos(z * 1.257) * 0.75, 0, Math.sin(z * 1.257) * 0.75], col: S.c('cream'), sides: 4 }); }); });
				[[2.75, 1.7, 0.7], [3.35, 1.15, 0.3], [-2.75, 1.35, 0.5], [1.75, 1.05, 0.1]].forEach(function (q) { var v = at(q[0], shore(q[0]) * 1.18, 0.24), cc = Object.assign({}, C, { roof: S.c('c3').lerp(C.lit, 0.15), roof2: S.c('c3', 'deep') }); tree(p.sub(v, 0, q[1]), cc, die, q[2]); });
				/* one mark on its bank: a board, with the one day it was read */
				var ma = 0.3, mb = p.sub(at(ma, shore(ma) * 1.1, 0.26), ma); mb.box(0.075, 0.95, 0.075, { at: [0, -0.05, 0], col: S.c('cream') }).box(0.5, 0.32, 0.05, { at: [0, 0.52, 0.03], col: S.c('c3') }).box(0.44, 0.26, 0.055, { at: [0, 0.55, 0.032], col: S.c('cream') }).box(0.28, 0.035, 0.06, { at: [0, 0.71, 0.033], col: S.c('c3', 'deep') }).box(0.2, 0.035, 0.06, { at: [0, 0.63, 0.033], col: C.lit }).box(0.13, 0.045, 0.13, { at: [0, 0.9, 0], col: S.c('c3') }).drum(0.2, 0.17, 0.06, { at: [0, -0.02, 0], col: C.stone, sides: 9 });
				/* the boathouse from Assets, its doors on the water; a gravel way round to the jetty; flowers and a bench */
				var ba = 2.3, bh = p.sub(at(ba, shore(ba) * 1.08, 0.16), ba + PI, 0.86), gc = Object.assign({}, C, { roof: S.c('c3'), roof2: S.c('c3', 'deep'), wall: S.c('cream') }); [-0.62, 0.62].forEach(function (x) { [0.1, 1.2].forEach(function (z) { bh.drum(0.07, 0.07, 0.5, { at: [x, -0.3, z], col: C.line, sides: 6 }); }); }); bh.box(1.62, 0.1, 1.9, { at: [0, 0.16, 0.3], col: S.c('sand', 'lit') }).box(1.4, 0.95, 1.25, { at: [0, 0.24, 0], col: S.c('cream'), top: S.c('cream') });
				gable(bh.sub([0, 1.19, 0]), gc, 1.4, 0.62, 1.25, { rows: 5, over: 0.14, end: 0.14 }); [-0.29, 0.29].forEach(function (x) { bh.box(0.5, 0.72, 0.05, { at: [x, 0.26, 0.635], col: S.c('c3') }); [0.4, 0.62, 0.84].forEach(function (y) { bh.box(0.46, 0.02, 0.06, { at: [x, y, 0.635], col: S.c('c3', 'deep') }); }); }); pane(bh.sub([-0.7, 0, 0.0], -PI / 2), gc, 0, 0.52, 0.42, 0.4, { cols: 2, bar: 0.6 }); pane(bh.sub([0.7, 0, 0.0], PI / 2), gc, 0, 0.52, 0.42, 0.4, { cols: 2, bar: 0.6 }); bh.disc(0.13, 0.05, { at: [0, 1.42, 0.63], col: C.glass, glow: true });
				for (i = 0; i < 26; i++) { var ga = -1.34 - i * 0.098; if (ga < -3.85) break; var gv = at(ga, shore(ga) * 1.235, 0.28); p.drum(0.13 + die() * 0.03, 0.12, 0.04, { at: gv, turn: [0, die() * 3, 0], col: S.c('sand', i % 2 ? 'pale' : 'lit'), sides: 7 }); }
				[[0.55, 5], [1.2, 6], [-0.45, 6], [1.72, 4], [-0.1, 4]].forEach(function (q) { for (i = 0; i < q[1]; i++) { var a = q[0] + (die() - 0.5) * 0.3, v = at(a, shore(a) * (1.16 + die() * 0.12), 0.27); p.drum(0.012, 0.01, 0.16, { at: v, col: S.c('c3', 'deep'), sides: 3 }).ball(0.05 + die() * 0.015, { at: [v[0], v[1] + 0.18, v[2]], fine: 0, col: i % 3 ? S.c('cream') : S.c('gold') }); } });
				var bn = p.sub(at(1.05, shore(1.05) * 1.22, 0.3), 1.05 + PI, 0.95); [0, 0.11].forEach(function (z) { bn.box(0.76, 0.035, 0.09, { at: [0, 0.24, z], col: S.c('cream') }); }); [0.34, 0.46].forEach(function (y) { bn.box(0.76, 0.08, 0.03, { at: [0, y, -0.08], col: S.c('cream') }); }); [-0.31, 0.31].forEach(function (x) { bn.box(0.05, 0.24, 0.22, { at: [x, 0, 0.05], col: C.line }).box(0.05, 0.54, 0.05, { at: [x, 0, -0.09], col: C.line }); });
				put('shore', 'rest'); var lik = G.skin('likeness'); lik.forEach(function (m) { m.transparent = true; m.opacity = S.night ? 0.34 : 0.4; m.stencilWrite = true; m.stencilRef = 1; m.stencilFunc = T.EqualStencilFunc; m.stencilZPass = T.KeepStencilOp; });
				return { set: function () {}, mirror: mirror, which: function (key) { return key === 'pool' ? 'whole' : null; } };
			}
		};
	})();

	/* the first balance of a new year carries the year's payments, one stud each */
	function count(t) { t.stops.forEach(function (s, i) { var y, l; if (!i || !s.iso || s.iso.slice(0, 4) === t.stops[i - 1].iso.slice(0, 4)) return; y = String(+s.iso.slice(0, 4) - 1); l = t.flows.filter(function (f) { return f.iso.slice(0, 4) === y; }); t.count = t.count || {}; t.count[s.id] = { count: l.length, took: l.map(function (f) { return f.way; }).indexOf('out') }; }); }

	/* ---------- the engine ---------- */
	window.Grow = function (o) {
		var host = o.host, tale = tell(o.record || {}, o.story), N = tale.stops.length, me = null, g = { stops: tale.stops, parts: tale.parts, now: tale.now }, on = {}, dead = false;
		function calm() { return typeof o.calm === 'function' ? !!o.calm() : !!o.calm || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); }
		var st = { pos: tale.now, night: !!o.night, hidden: !!o.hidden, pad: { top: 0, right: 0, bottom: 0, left: 0 }, look: 0, near: null, lit: null, what: null };
		function say(k, x) { (on[k] || []).forEach(function (f) { f(x); }); }
		var paper = !!o.flat || !!(window.K && K.flat && K.flat()); /* asked once: each asking makes a drawing surface, and a page may only have so many */
		function where(id) { if (typeof id === 'number') return clamp(id, 0, N - 1); for (var i = 0; i < N; i++) if (tale.stops[i].id === id) return i; return null; }
		if (tale.kind === 'account') count(tale); var X = { host: host, tale: tale, st: st, say: say, calm: calm, g: g, plan: KIND[tale.kind].plan(tale), rec: o.record || {} };
		if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
		me = paper && window.GrowFlat ? window.GrowFlat(X, KIT) : Solid(X, function () { var old = me; if (dead || !window.GrowFlat) return; me = window.GrowFlat(X, KIT); old.free(); });
		Object.defineProperty(g, 'here', { get: function () { return me.pos(); } }); Object.defineProperty(g, 'id', { get: function () { return tale.stops[clamp(Math.round(me.to()), 0, N - 1)].id; } }); Object.defineProperty(g, 'drawn', { get: function () { return me.drawn; } });
		g.go = function (id, ms) { var p = where(id); return p === null ? Promise.resolve() : me.go(p, ms); };
		g.turn = function (d) { return me.go(clamp(Math.round(me.to()) + (d < 0 ? -1 : 1), 0, N - 1)); };
		g.near = function (id, ms) { st.near = id || null; return me.aim(ms === undefined ? 420 : ms); };
		g.look = function (a, ms) { st.look = a || 0; return me.aim(ms === undefined ? 420 : ms); };
		g.fit = function (p, ms) { st.pad = Object.assign({ top: 0, right: 0, bottom: 0, left: 0 }, p || {}); return me.aim(ms || 0); };
		g.at = function (id) { return me.at(id); }; g.foot = function () { return me.foot(); };
		g.night = function (x) { if (st.night === !!x) return; st.night = !!x; me.again(); };
		g.hide = function (x, ms) { st.hidden = !!x; return me.change(ms); }; g.what = function (n, ms) { st.what = n === undefined ? null : n; return me.change(ms); };
		g.light = function (ids) { var l = []; [].concat(ids || []).join(' ').split(/\s+/).filter(Boolean).forEach(function (id) { l = l.concat(X.plan.keys(role(id), me.pos())); }); st.lit = l.length ? l : null; return me.shine(); };
		g.arrive = function (ms) { return me.arrive(ms === undefined ? 900 : Math.min(900, ms)); };
		g.on = function (k, f) { (on[k] = on[k] || []).push(f); return g; };
		g.flat = paper; g.free = function () { dead = true; me.free(); on = {}; };
		return g;
	};
	var KIT = window.GrowKit = { tell: tell, figure: figure, held: held, role: role, markOf: markOf, TALL: TALL, mix: mix, clamp: clamp, soft: soft, out: out, section: section, num: num };

	/* what both the solid and the flat one need: the dial, its spring, its finger, and the camera's sums, none of which know how it is drawn */
	KIT.Dial = function (X, D) {
		var st = X.st, tale = X.tale, N = tale.stops.length, d = { x: st.pos, v: 0, to: st.pos, spring: null, hold: null, cam: null, sway: 0, sv: 0 }, raf = 0, last = 0, wait = [], size = { w: 0, h: 0 }, memo = null;
		d.size = size; d.dirty = true; d.seen = true; d.hid = st.hidden ? 1 : 0; d.hw = d.hid; d.w = 0; d.ww = 0; d.wn = null; d.dim = {}; d.tween = [];
		/* the camera: what it looks at, from which side and how high, how far off, how long its lens, and where on the host that point lies */
		function clear() { var p = st.pad; return { x: p.left, y: p.top, w: Math.max(60, size.w - p.left - p.right), h: Math.max(60, size.h - p.top - p.bottom) }; }
		function put(v, P) { var x = v[0] - P.x, y = v[1] - P.y, z = v[2] - P.z, ca = Math.cos(P.a), sa = Math.sin(P.a), x1 = x * ca - z * sa, z1 = x * sa + z * ca, cu = Math.cos(P.u), su = Math.sin(P.u), k = P.f / Math.max(1, P.D - y * su - z1 * cu); return { x: P.cx + x1 * k, y: P.cy - (y * cu - z1 * su) * k, k: k, d: z1 }; }
		d.put = function (v) { return put(v, d.pose()); }; d.lens = function () { var P = d.pose(); return function (v) { return put(v, P); }; }; d.widen = function (r) { d.reach = clamp(r, R, R * 1.2); if (!d.cam) memo = null; };
		function rest() {
			var M = d.reach || R * 1.12;
			var c = clear(), P = { x: 0, y: 0, z: 0, a: st.look, u: UP, D: FAR, f: 1, cx: 0, cy: 0 }, b = [1e9, -1e9, 1e9, -1e9], i, pts = X.plan.bound(); 
			for (i = 0; i < 24; i++) pts.push([Math.sin(i / 24 * TAU) * M, -0.1, Math.cos(i / 24 * TAU) * M]); pts.forEach(function (v) { var q = put(v, P); b = [Math.min(b[0], q.x), Math.max(b[1], q.x), Math.min(b[2], q.y), Math.max(b[3], q.y)]; });
			var half = Math.max(-b[0], b[1]), f = Math.min(c.w / 2 / half, c.h / (b[3] - b[2])); P.f = f; P.cx = c.x + c.w / 2; P.cy = c.y + c.h / 2 - (b[2] + b[3]) / 2 * f; return P;
		}
		function near(id) { var c = clear(), a = X.plan.anchor(role(id), d.x) || null; if (!a) return rest(); return { x: a.at[0], y: a.at[1], z: a.at[2], a: st.look + (a.yaw || 0), u: a.up === undefined ? 0.24 : a.up, D: 26, f: Math.min(c.w, c.h) * 0.46 / a.r * 26, cx: c.x + c.w / 2, cy: c.y + c.h / 2 }; }
		d.goal = function () { return st.near ? near(st.near) : rest(); };
		d.pose = function () { if (!d.cam) return memo || (memo = d.goal()); var c = d.cam, e = c.ease(c.t), A = c.from, B = c.to || (c.to = d.goal()), P = {}; ['x', 'y', 'z', 'a', 'u', 'cx', 'cy'].forEach(function (k) { P[k] = mix(A[k], B[k], e); }); P.D = mix(A.D, B.D, e); P.f = Math.exp(mix(Math.log(A.f / A.D), Math.log(B.f / B.D), e)) * P.D; return P; };
		d.sun = function () { var x = d.x, n = tale.now; return !tale.turns ? d.hour || 0.12 : x <= n ? mix(-0.3, 0.12, n ? x / n : 1) : mix(0.12, tale.kind === 'deposit' ? 0.92 : 0.3, (x - n) / Math.max(1, N - 1 - n)); };
		d.angle = function (i) { return (i - d.x) * tale.step; };
		/* ---- time ---- */
		function done(ok) { var l = wait; wait = []; l.forEach(function (w) { w(ok); }); }
		function promise() { return new Promise(function (r) { wait.push(r); d.wake(); }); }
		d.still = function () { return !d.spring && !d.cam && !d.hold && !d.tween.length && Math.abs(d.sway) < 0.0004 && Math.abs(d.sv) < 0.002; };
		d.wake = function () { d.dirty = true; if (!raf && d.seen && !d.off && size.w && size.h) { last = last || performance.now(); raf = requestAnimationFrame(tick); } };
		function tick() {
			raf = 0; if (d.off) return; var t = performance.now(), dt = clamp((t - last) / 1000, 0, 0.05), x0 = d.x, k; last = t;
			if (d.spring) { var s = d.spring; s.t += dt; var e = Math.exp(-s.z * s.om * s.t), c = Math.cos(s.w * s.t), n = Math.sin(s.w * s.t); d.x = s.to + e * (s.a * c + s.b * n); d.v = e * ((s.b * s.w - s.z * s.om * s.a) * c - (s.a * s.w + s.z * s.om * s.b) * n); if (Math.abs(d.x - s.to) < 0.0015 && Math.abs(d.v) < 0.02) { d.x = s.to; d.v = 0; d.spring = null; X.say('stop', tale.stops[Math.round(d.x)].id); } }
			if (d.cam) { d.cam.t = Math.min(1, d.cam.t + dt * 1000 / d.cam.ms); if (d.cam.t >= 1) { d.cam = null; memo = null; } }
			d.tween = d.tween.filter(function (w) { w.t = Math.min(1, w.t + dt * 1000 / w.ms); w.go(out(w.t)); return w.t < 1; });
			/* the plot leans a little against the turn, and comes back */
			var v = d.hold ? d.hv || 0 : d.v; d.sv += ((-v * 0.055 - d.sway) * 190 - d.sv * 24) * dt; d.sway += d.sv * dt; d.sway = clamp(d.sway, -0.3, 0.3); if (d.spring === null && !d.hold && Math.abs(d.sway) < 0.0004 && Math.abs(d.sv) < 0.002) { d.sway = d.sv = 0; }
			if (d.x !== x0) { st.pos = d.x; tell2(); } d.dirty = false; D.draw(); d.moved = true;
			if (!d.still()) d.wake(); else { last = 0; done(true); }
			X.say('frame');
		}
		function tell2() { var i = clamp(Math.floor(d.x), 0, Math.max(0, N - 2)); var x = d.x; X.say('move', { pos: x, from: i, to: Math.min(N - 1, i + 1), t: clamp(x - i, 0, 1), valueOf: function () { return x; } }); }
		d.jump = function (p) { var was = d.x; d.spring = null; d.v = 0; d.x = st.pos = d.to = p; memo = null; if (was !== p) { tell2(); X.say('stop', tale.stops[Math.round(p)].id); } d.wake(); return Promise.resolve(true); };
		d.go = function (p, ms) {
			if (X.calm() || !size.w) return d.jump(p); d.to = p; if (Math.abs(p - d.x) < 1e-4 && !d.v) { d.wake(); return Promise.resolve(true); } var far = Math.abs(p - d.x), T = ms || clamp(330 + far * 60, 340, 700), z = 0.86, om = TAU / (T / 1000), w = om * Math.sqrt(1 - z * z), a = d.x - p; d.spring = { to: p, z: z, om: om, w: w, a: a, b: (d.v + z * om * a) / w, t: 0 }; return promise();
		};
		d.aim = function (ms) { var from = memo || size.w ? d.pose() : null; memo = null; if (X.calm() || !ms || !from || !d.moved) { d.cam = null; d.wake(); return Promise.resolve(true); } d.cam = { from: from, to: null, t: 0, ms: ms, ease: function (t) { return 1 - Math.pow(1 - t, 3.4); } }; return promise(); };
		function run(ms, go) { if (X.calm() || !size.w || ms === 0) { go(1); d.wake(); return Promise.resolve(true); } d.tween.push({ t: 0, ms: ms || 320, go: go }); return promise(); }
		d.run = run;
		d.change = function (ms) { var h0 = d.hid, w0 = d.w, n0 = d.wn, h1 = st.hidden ? 1 : 0, w1 = st.what === null ? 0 : 1; if (st.what !== null && !w0) n0 = st.what; if (st.what !== null && w0) { w0 = 1; } var n1 = st.what === null ? n0 : st.what; return run(ms === undefined ? 340 : ms, function (e) { d.hid = mix(h0, h1, e); d.w = mix(w0, w1, e); d.wn = n1 === null ? null : mix(n0, n1, e); }); };
		d.shine = function () { var was = Object.assign({}, d.dim), all = X.plan.all.concat(['body', 'rest']), to = {}; all.forEach(function (k) { to[k] = !st.lit || st.lit.indexOf(k) >= 0 ? 0 : k === 'rest' ? 0.6 : 1; }); return run(220, function (e) { all.forEach(function (k) { d.dim[k] = mix(was[k] || 0, to[k], e); }); }); };
		d.arrive = function (ms) {
			var from = Math.max(0, d.to - 2.2), P, a; if (X.calm() || !size.w || !ms) { d.arrived = true; return d.jump(d.to); }
			P = d.goal(); a = Object.assign({}, P, { f: P.f * 1.28, cx: size.w / 2, cy: mix(P.cy, size.h / 2 + (P.cy - (st.pad.top + (size.h - st.pad.top - st.pad.bottom) / 2)), 0.6) }); d.cam = { from: a, to: P, t: 0, ms: ms, ease: function (t) { return 1 - Math.pow(1 - t, 3.2); } }; memo = null; var end = d.to; if (N > 1) { d.x = from; d.v = 0; d.go(end, ms * 0.82); } return promise();
		};
		d.at = function (id) {
			var i = typeof id === 'number' ? id : -1, v, q, a; if (i < 0 && !tale.parts.some(function (p) { return p.id === id; })) tale.stops.forEach(function (s, j) { if (s.id === id) i = j; }); if (!size.w) return { x: 0, y: 0, front: false, turn: -1 };
			if (i >= 0) { a = d.angle(i) - d.pose().a; var c = d.close(i); v = [Math.sin(d.angle(i)) * RING, 0.06 + (D.tall(i) + 0.16) * mix(1, 1.22, c), Math.cos(d.angle(i)) * RING]; q = d.put(v); return { x: q.x, y: q.y, front: Math.cos(a) > 0.12, turn: Math.cos(a) }; }
			v = X.plan.anchor(role(id), d.x); if (!v) return { x: 0, y: 0, front: false, turn: -1 }; q = d.put(v.tip || v.at); return { x: q.x, y: q.y, front: true, turn: 1 };
		};
		d.close = function (i) { return N > 1 ? soft(1 - Math.abs(i - d.x)) : 1; };
		d.foot = function () { var a = d.put([0, 0, 0]); return { x: a.x, y: a.y, r: R * a.k }; };
		/* ---- the finger ---- */
		d.finger = function (node) {
			var h = null; node.style.touchAction = 'pan-y'; node.style.cursor = 'grab';
			function down(e) { if (e.button || h) return; h = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: d.x, log: [[performance.now(), e.clientX]], on: false, hour: d.hour || 0 }; }
			function move(e) {
				if (!h || e.pointerId !== h.id) return; var dx = e.clientX - h.x, t = performance.now(); if (!h.on) { if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(e.clientY - h.y)) return; h.on = true; h.x += dx > 0 ? 8 : -8; dx = e.clientX - h.x; h.x0 = d.x; d.hold = h; d.spring = null; node.style.cursor = 'grabbing'; try { node.setPointerCapture(h.id); } catch (x) { /* it has already gone */ } }
				h.log.push([t, e.clientX]); if (h.log.length > 6) h.log.shift(); var r = RING * d.put([0, 0, RING]).k; if (N < 2) { d.hour = clamp(h.hour + dx / Math.max(200, size.w) * 1.6, -0.35, 1); d.wake(); return; }
				var x = h.x0 - dx / r / tale.step, over = x < 0 ? x : x > N - 1 ? x - (N - 1) : 0; if (over) x = x - over + over / (1 + Math.abs(over) * 2.4); var was = d.x; d.x = x; d.hv = clamp((x - was) / 0.016, -14, 14); d.wake();
			}
			function up(e) {
				if (!h || e.pointerId !== h.id) return; var q = h; h = null; d.hold = null; d.hv = 0; node.style.cursor = 'grab'; if (!q.on) { if (e.type === 'pointerup' && Math.hypot(e.clientX - q.x, e.clientY - q.y) < 8) press(e); return; }
				if (N < 2) { d.wake(); return; } var a = q.log[0], b = q.log[q.log.length - 1], dt = performance.now() - a[0], v = dt > 12 && performance.now() - b[0] < 90 ? -(b[1] - a[1]) / dt * 1000 / (RING * d.put([0, 0, RING]).k) / tale.step : 0; d.v = clamp(v, -16, 16); d.go(clamp(Math.round(d.x + clamp(d.v * 0.14, -4, 4)), 0, N - 1), 460);
			}
			function press(e) {
				var b = node.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top, best = null, far = 30; if (N > 1) tale.stops.forEach(function (s, i) { var a = d.angle(i), c = Math.cos(a - d.pose().a); if (c < 0.05) return; var p = d.put([Math.sin(a) * RING, D.tall(i) * 0.5, Math.cos(a) * RING]), l = Math.hypot(p.x - x, p.y - y); if (l < far) { far = l; best = i; } });
				if (best !== null && best !== Math.round(d.to)) { d.go(best); return; } var id = D.pick(x, y); if (id) X.say('part', id);
			}
			node.addEventListener('pointerdown', down); node.addEventListener('pointermove', move); node.addEventListener('pointerup', up); node.addEventListener('pointercancel', up);
			return function () { node.removeEventListener('pointerdown', down); node.removeEventListener('pointermove', move); node.removeEventListener('pointerup', up); node.removeEventListener('pointercancel', up); };
		};
		/* ---- the host ---- */
		function measure() { var w = X.host.clientWidth, h = X.host.clientHeight; if (w === size.w && h === size.h) return; size.w = w; size.h = h; memo = null; d.cam = null; if (D.sized) D.sized(); d.wake(); }
		var ro = window.ResizeObserver ? new ResizeObserver(measure) : null, io = window.IntersectionObserver ? new IntersectionObserver(function (l) { d.seen = l[l.length - 1].isIntersecting; if (d.seen) d.wake(); }) : null; if (ro) ro.observe(X.host); if (io) io.observe(X.host);
		function shown() { if (!document.hidden) { last = 0; d.wake(); } } document.addEventListener('visibilitychange', shown); measure();
		d.free = function () { d.off = true; cancelAnimationFrame(raf); if (ro) ro.disconnect(); if (io) io.disconnect(); document.removeEventListener('visibilitychange', shown); done(false); };
		d.measure = measure; return d;
	};
	KIT.tall = function (t) { return t.stops.map(function (s, i) { return Math.max(TALL[markOf(s, i, t)], i === t.now ? 0.98 : 0); }); }; KIT.R = R; KIT.RING = RING; KIT.HUB = HUB; KIT.SINK = SINK; KIT.PATH = PATH;

	/* ---------- the solid one ---------- */
	function Solid(X, lost) {
		var T = null, ren = null, G = null, S = null, st = X.st, tale = X.tale, N = tale.stops.length, host = X.host, w = { drawn: null }, unhand = null, heights = KIT.tall(tale);
		var D = { draw: draw, tall: function (i) { return heights[i]; }, pick: pick, sized: function () { if (ren) { ren.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); ren.setSize(d.size.w, d.size.h, false); } } }, d = KIT.Dial(X, D);
		import(window.THREE_URL || new URL('../../MA-497/kit/vendor/three.module.min.js', HERE).href).then(function (m) { T = m; if (d.off) return; start(); }, function () { if (!d.off) lost(); });
		function start() {
			ren = new T.WebGLRenderer({ antialias: true, alpha: true, stencil: true, powerPreference: 'high-performance' }); ren.setClearColor(0, 0); ren.shadowMap.enabled = true; ren.shadowMap.type = T.PCFShadowMap; ren.shadowMap.autoUpdate = false; ren.localClippingEnabled = true;
			var c = ren.domElement; c.setAttribute('aria-hidden', 'true'); c.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;opacity:0;transition:opacity 200ms linear'; if (X.calm()) c.style.transition = 'none';
			c.addEventListener('webglcontextlost', function (e) { e.preventDefault(); if (!d.off) lost(); }); host.insertBefore(c, host.firstChild); unhand = d.finger(c); D.sized(); build(); d.wake();
		}
		function build() {
			S = window.Stuff(T, st.night); var scene = new T.Scene(), turn = new T.Group(), hub = new T.Group(), C = Paint(S, tale.tone), i; G = { scene: scene, cam: new T.PerspectiveCamera(20, 1, 1, 120), turn: turn, hub: hub, sets: {}, marks: [], C: C };
			G.light = S.light(scene, R * 1.5); scene.add(turn, hub);
			/* the parts wear skins of their own, so that one can be lit and the rest put back, and so that a wall can be cut at a height */
			G.skin = function (key, planes) { var k = key + (planes ? '|' + planes.map(function (p) { return p.uuid || (p.uuid = Math.random().toString(36)); }).join() : ''); if (!G.sets[k]) G.sets[k] = { key: key, list: S.skins.map(function (m) { var c = m.clone(); if (planes) { c.clippingPlanes = planes; c.clipShadows = true; } return c; }) }; return G.sets[k].list; };
			G.dress = function (node, key, planes) { var l = G.skin(key, planes); node.traverse(function (m) { if (m.isMesh) { var at = S.skins.indexOf(m.material); if (at >= 0) m.material = l[at]; m.userData.part = m.userData.part || key; } }); return node; };
			var isle = window.Models && Models.isle ? Models.isle(S, { tone: tale.tone, r: R }) : null; if (isle) { isle.node.scale.y = SINK * (X.plan.sink || 1); turn.add(G.dress(isle.node, 'rest')); /* how far its ground goes, so that no turn of it leaves the frame */ var far = 0; isle.node.updateMatrixWorld(true); isle.node.traverse(function (m) { var q = m.isMesh && m.geometry.attributes.position, v = new T.Vector3(), z; if (!q) return; for (z = 0; z < q.count; z += 1) { v.fromBufferAttribute(q, z).applyMatrix4(m.matrixWorld); if (v.y > -0.7) far = Math.max(far, Math.hypot(v.x, v.z)); } }); d.widen(far); } G.isle = isle;
			if (tale.kind !== 'savings') ground(C); if (tale.turns) dial(C); G.thing = KIND[tale.kind].build({ T: T, S: S, C: C, G: G, plan: X.plan, tale: tale, rec: X.rec }) || {};
			d.dirty = true;
		}
		/* the plot: a low round table of turf with a kerb, which does not turn, and a gold ring before it, which does not turn either: each date comes to rest in it */
		function ground(C) {
			var b = S.build(), die = S.dice('plot'), i, n = 30, rim = [], in1 = [], in2 = [], h = 0.1, kerb = 54; for (i = 0; i < n; i++) rim.push([Math.sin(i / n * TAU) * (HUB - 0.06), h, Math.cos(i / n * TAU) * (HUB - 0.06)]); for (i = 0; i < 15; i++) { var a = (i + die() * 0.5) / 15 * TAU; in1.push([Math.sin(a) * 2.6, h, Math.cos(a) * 2.6]); } for (i = 0; i < 8; i++) { var c = (i + die() * 0.5) / 8 * TAU; in2.push([Math.sin(c) * 1.4, h, Math.cos(c) * 1.4]); }
			var tris = sew(rim, in1).concat(sew(in1, in2), in2.map(function (p, j) { return [p, in2[(j + 1) % 8], [0, h, 0]]; })).map(function (t) { return [t[0], t[1], t[2]]; }), up = tris.map(function (t) { var u = (t[1][2] - t[0][2]) * (t[2][0] - t[0][0]) - (t[1][0] - t[0][0]) * (t[2][2] - t[0][2]); return u < 0 ? [t[0], t[2], t[1]] : t; });
			[0, 1, 2].forEach(function (k) { b.add(solid(T, up.filter(function (t, j) { return (j * 7 + (j >> 2)) % 3 === k; })), { col: C.ground.clone().lerp(k === 1 ? C.lit : C.wash, k === 0 ? 0 : 0.14), rough: 0.012 }); });
			for (i = 0; i < kerb; i++) b.add(wedge(T, HUB - 0.09, HUB + 0.05, (i + 0.04) / kerb * TAU, (i + 0.96) / kerb * TAU, 0.13 + (i % 3) * 0.008), { col: C.wash.clone().lerp(C.stone, (i % 4) * 0.09), rough: 0.02 });
			G.hub.add(G.dress(b.done('plot'), 'rest'));
			if (tale.turns) { b = S.build(); b.add(new T.TorusGeometry(0.475, 0.034, 5, 28).rotateX(PI / 2), { at: [0, 0.1, RING], col: C.gold }); G.scene.add(G.dress(b.done('ring'), 'body')); }
		}
		/* the path of dates: paved up to today, two bare lines of pegs after it, nothing before the first day or after the last */
		function dial(C) {
			var b = S.build(), i, k, a, step = tale.step, pc = Math.max(2, Math.round(step * RING / 0.42)), die = S.dice('path');
			/* an account's path is laid by its payments, one flag for each, from its own day to the next one's; the one that took money out is a bare dark gap */
			if (tale.kind === 'account' && tale.flows.length) { tale.flows.forEach(function (f, j, l) { var from = place(f.x), to = j < l.length - 1 ? place(l[j + 1].x) : tale.now, away = f.way === 'out'; [[PATH[0], 4.2], [4.215, PATH[1]]].forEach(function (q, row) { b.add(wedge(T, q[0], q[1], from * step + 0.008, Math.max(from * step + 0.03, to * step - 0.008), away ? 0.02 : 0.06 + die() * 0.01), { col: away ? C.line : C.wash.clone().lerp(j % 2 ? C.sand : C.pale, 0.3 + row * 0.12) }); }); }); }
			else for (i = 0; i < tale.now; i++) for (k = 0; k < pc; k++) { var m = 0.62; [0, 1].forEach(function (row) { var s = (row ? 0.5 : 0) / pc * step, p = i * step + k / pc * step + s, q = p + step / pc; b.add(wedge(T, row ? mix(PATH[0], PATH[1], m) + 0.015 : PATH[0], row ? PATH[1] : mix(PATH[0], PATH[1], m) - 0.015, p + 0.005, q - 0.005, 0.055 + die() * 0.012), { col: C.wash.clone().lerp(die() < 0.3 ? C.sand : C.pale, 0.2 + die() * 0.35) }); }); }
			for (i = tale.now; i < N - 1; i++) for (k = 1; k < pc; k++) { a = i * step + k / pc * step; b.add(wedge(T, 4.06, 4.26, a - 0.012, a + 0.012, 0.04), { col: C.wash, clear: true }); }
			G.turn.add(G.dress(b.done('path'), 'rest'));
			tale.stops.forEach(function (s, j) {
				var b2 = S.build(), what = markOf(s, j, tale), ahead = s.done === false, c = ahead ? pale(C) : C, p = Place(S, ahead ? { add: function (q, x) { x.clear = true; x.glow = false; b2.add(q, x); } } : b2), f = j * step, node, body = new T.Group();
				p.drum(0.4, 0.37, 0.05, { col: ahead ? C.wash : C.wash.clone().lerp(C.lit, 0.1), sides: 14 }); node = G.dress(b2.done('foot' + j), 'body'); b2 = S.build(); var pl = Place(S, ahead ? { add: function (q, x) { x.clear = true; x.glow = false; b2.add(q, x); } } : b2); MARK[what](pl, c, tale.count && tale.count[s.id] || s); if (j === tale.now) MARK.lamp(pl.sub([0.4, -0.03, -0.12], 0, 0.68), C); body.add(G.dress(b2.done(what), 'body')); body.position.y = 0.05; node.add(body); node.position.set(Math.sin(f) * RING, 0.05, Math.cos(f) * RING); node.rotation.y = f; node.userData.stop = j; G.turn.add(node); G.marks.push({ node: node, body: body, i: j });
			});
		}
		/* where a day falls on the dial, between the stops on either side of it */
		function place(x) { var s = tale.stops, i = 0; while (i < N - 2 && s[i + 1].x <= x) i++; return clamp(i + (x - s[i].x) / Math.max(0.01, s[i + 1].x - s[i].x), -tale.lead + 0.1, N - 1); }
		function pale(C) { var c = {}; Object.keys(C).forEach(function (k) { c[k] = C[k].clone().lerp(C.wash, 0.72); }); return c; }
		function draw() {
			if (!G) return; var P = d.pose(), W = d.size.w, H = d.size.h, c = G.cam, x = d.x, hour, L = G.light, r = R * 1.45;
			G.turn.rotation.y = -x * tale.step; G.hub.rotation.y = d.sway; G.marks.forEach(function (m) { var k = d.close(m.i); m.body.scale.setScalar(mix(tale.stops.length > 9 ? 0.82 : 1, 1.22, k)); m.node.position.y = 0.05 + 0.05 * k; });
			if (G.thing.set) G.thing.set(x, d);
			Object.keys(G.sets).forEach(function (k) { var s = G.sets[k], q = d.dim[s.key] || 0; s.list.forEach(function (m) { m.color.setScalar(1 - 0.62 * q); if (m.emissive) m.emissive.copy(st.night ? G.C.unlit : G.C.wash).multiplyScalar(q * (st.night ? 0.25 : 0.5)); }); });
			/* the sun goes over as the dates do: low in the first year, high today, long and warm on the last day */
			hour = d.sun(); L.set(hour, { x: 0, y: 1, z: 0 }); L.sun.shadow.normalBias = r * 0.003; L.sun.shadow.bias = -0.0004;
			c.fov = 2 * Math.atan(H / 2 / P.f) * 180 / PI; c.aspect = W / H; c.near = Math.max(1, P.D - 14); c.far = P.D + 16; c.position.set(P.x + Math.sin(P.a) * Math.cos(P.u) * P.D, P.y + Math.sin(P.u) * P.D, P.z + Math.cos(P.a) * Math.cos(P.u) * P.D); c.rotation.set(-P.u, P.a, 0, 'YXZ'); c.setViewOffset(W, H, W / 2 - P.cx, H / 2 - P.cy, W, H); c.updateMatrixWorld(true);
			ren.shadowMap.needsUpdate = true; ren.info.autoReset = false; ren.info.reset(); ren.autoClear = true; ren.render(G.scene, c); if (G.thing.mirror) { /* the likeness in still water: the boat again, upside down, only where the water is seen */ ren.autoClear = false; ren.clearDepth(); var see = G.scene.children.map(function (n) { return n.visible; }), kids = G.hub.children.map(function (n) { return n.visible; }); G.turn.visible = false; G.hub.children.forEach(function (n) { n.visible = n === G.thing.mirror; }); ren.shadowMap.needsUpdate = false; ren.render(G.scene, c); G.scene.children.forEach(function (n, i) { n.visible = see[i]; }); G.hub.children.forEach(function (n, i) { n.visible = kids[i]; }); } w.drawn = { triangles: ren.info.render.triangles, calls: ren.info.render.calls, frames: (w.drawn ? w.drawn.frames : 0) + 1, solid: true }; if (ren.domElement.style.opacity !== '1') ren.domElement.style.opacity = '1';
		}
		function pick(x, y) { if (!G) return null; var v = new T.Vector2(x / d.size.w * 2 - 1, 1 - y / d.size.h * 2), ray = new T.Raycaster(); ray.setFromCamera(v, G.cam); var hit = ray.intersectObject(G.hub, true).filter(function (h) { return !(h.object.material.clippingPlanes || []).some(function (p) { return p.distanceToPoint(h.point) < 0; }); })[0]; if (!hit || !G.thing.which) return null; var k = G.thing.which(hit.object.userData.part, hit.point, d.x), l = tale.parts.filter(function (p) { return role(p.id) === k && (!p.v || p.v[Math.round(d.x)]); })[0]; return l ? l.id : null; }
		function free() { d.free(); if (unhand) unhand(); scrap(); if (ren) { ren.dispose(); ren.domElement.remove(); } }
		function scrap() { if (!G) return; G.scene.traverse(function (m) { if (m.isMesh) m.geometry.dispose(); }); Object.keys(G.sets).forEach(function (k) { G.sets[k].list.forEach(function (m) { m.dispose(); }); }); if (G.light.sun.shadow.map) G.light.sun.shadow.map.dispose(); S.free(); G = null; }
		w.go = d.go; w.aim = d.aim; w.at = d.at; w.foot = d.foot; w.change = d.change; w.shine = d.shine; w.arrive = d.arrive; w.free = free; w.pos = function () { return d.x; }; w.to = function () { return d.to; }; w.again = function () { if (!T || !ren) return; scrap(); build(); d.wake(); };
		return w;
	}
	KIT.solid = solid; KIT.sew = sew; KIT.Place = Place; KIT.Paint = Paint; KIT.KIND = KIND;
})();
