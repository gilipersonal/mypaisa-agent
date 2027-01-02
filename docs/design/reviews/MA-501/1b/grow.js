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
	function kindOf(k) { return k === 'home' ? KIND.home : k === 'deposit' ? KIND.deposit : k === 'account' ? KIND.account : KIND.savings; }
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
	/* the four kinds are in 1b/kinds.js, drawn with the things of ../MA-503 */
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
		if (tale.kind === 'account') count(tale); var X = { host: host, tale: tale, st: st, say: say, calm: calm, g: g, plan: kindOf(tale.kind).plan(tale), rec: o.record || {} };
		if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
		me = paper && window.GrowFlat ? window.GrowFlat(X, KIT) : Solid(X, function () { var old = me; if (dead || !window.GrowFlat) return; me = window.GrowFlat(X, KIT); g.flat = true; old.free(); });
		Object.defineProperty(g, 'sun', { get: function () { return me.sun(); } }); Object.defineProperty(g, 'here', { get: function () { return me.pos(); } }); Object.defineProperty(g, 'id', { get: function () { return tale.stops[clamp(Math.round(me.to()), 0, N - 1)].id; } }); Object.defineProperty(g, 'drawn', { get: function () { return me.drawn; } });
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
		g.fall = function (ms) { return me.fall ? me.fall(ms) : Promise.resolve(); }; /* the coin of a page with one date comes down again */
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
		d.sun = function () { var x = d.x, n = tale.now; return !tale.turns ? d.hour === undefined ? 0.12 : d.hour : x <= n ? mix(-0.3, 0.12, n ? x / n : 1) : mix(0.12, tale.kind === 'deposit' ? 0.92 : 0.3, (x - n) / Math.max(1, N - 1 - n)); };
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
			d.tween = d.tween.filter(function (w) { w.t = Math.min(1, w.t + dt * 1000 / w.ms); w.go(out(w.t), w.t); return w.t < 1; });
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
		function run(ms, go) { if (X.calm() || !size.w || ms === 0) { go(1, 1); d.wake(); return Promise.resolve(true); } d.tween.push({ t: 0, ms: ms || 320, go: go }); return promise(); }
		d.run = run;
		d.change = function (ms) { var h0 = d.hid, w0 = d.w, n0 = d.wn, h1 = st.hidden ? 1 : 0, w1 = st.what === null ? 0 : 1; if (st.what !== null && !w0) n0 = st.what; if (st.what !== null && w0) { w0 = 1; } var n1 = st.what === null ? n0 : st.what; return run(ms === undefined ? 340 : ms, function (e) { d.hid = mix(h0, h1, e); d.w = mix(w0, w1, e); d.wn = n1 === null ? null : mix(n0, n1, e); }); };
		d.shine = function () { var was = Object.assign({}, d.dim), all = X.plan.all.concat(['body', 'rest']), to = {}; all.forEach(function (k) { to[k] = !st.lit || st.lit.indexOf(k) >= 0 ? 0 : k === 'rest' ? 0.6 : 1; }); return run(220, function (e) { all.forEach(function (k) { d.dim[k] = mix(was[k] || 0, to[k], e); }); }); };
		d.fall = function (ms) { if (X.calm() || !size.w) { d.drop = 1; d.wake(); return Promise.resolve(true); } return run(ms || 620, function (e, t) { d.drop = t; }); };
		d.arrive = function (ms) {
			if (!tale.turns && ms) d.fall(ms);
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
			function down(e) { if (e.button || h) return; h = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: d.x, log: [[performance.now(), e.clientX]], on: false, hour: d.hour === undefined ? 0.12 : d.hour }; }
			function move(e) {
				if (!h || e.pointerId !== h.id) return; var dx = e.clientX - h.x, t = performance.now(); if (!h.on) { if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(e.clientY - h.y)) return; h.on = true; h.x += dx > 0 ? 8 : -8; dx = e.clientX - h.x; h.x0 = d.x; d.hold = h; d.spring = null; node.style.cursor = 'grabbing'; try { node.setPointerCapture(h.id); } catch (x) { /* it has already gone */ } }
				h.log.push([t, e.clientX]); if (h.log.length > 6) h.log.shift(); var r = RING * d.put([0, 0, RING]).k; if (N < 2) { d.hour = clamp(h.hour + dx / Math.max(200, size.w) * 1.6, -0.35, 1); d.wake(); return; }
				var x = h.x0 - dx / r / tale.step, over = x < 0 ? x : x > N - 1 ? x - (N - 1) : 0; if (over) x = x - over + over / (1 + Math.abs(over) * 2.4); var was = d.x; d.x = x; d.hv = clamp((x - was) / 0.016, -14, 14); d.wake();
			}
			function up(e) {
				if (!h || e.pointerId !== h.id) return; var q = h; h = null; d.hold = null; d.hv = 0; node.style.cursor = 'grab'; if (!q.on) { if (e.type === 'pointerup' && Math.hypot(e.clientX - q.x, e.clientY - q.y) < 8) press(e); return; }
				if (N < 2) { var left = d.hour === undefined ? 0.12 : d.hour; run(760, function (e) { if (!d.hold) d.hour = mix(left, 0.12, e); }); return; } var a = q.log[0], b = q.log[q.log.length - 1], dt = performance.now() - a[0], v = dt > 12 && performance.now() - b[0] < 90 ? -(b[1] - a[1]) / dt * 1000 / (RING * d.put([0, 0, RING]).k) / tale.step : 0; d.v = clamp(v, -16, 16); d.go(clamp(Math.round(d.x + clamp(d.v * 0.14, -4, 4)), 0, N - 1), 460);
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
	/* what was pressed, in the page's own words for it: the whole and the door are no part of a sum */
	KIT.part = function (t, k, i) { if (k === 'gate' || k === 'whole') return k; var l = t.parts.filter(function (p) { return role(p.id) === k && (!p.v || p.v[i]); })[0]; return l ? l.id : null; };
	KIT.tall = function (t) { return t.stops.map(function (s, i) { return Math.max(TALL[markOf(s, i, t)], i === t.now ? 0.98 : 0); }); }; KIT.R = R; KIT.RING = RING; KIT.HUB = HUB; KIT.SINK = SINK; KIT.PATH = PATH;

	/* ---------- the solid one ---------- */
	function Solid(X, lost) {
		var T = null, ren = null, G = null, S = null, st = X.st, tale = X.tale, N = tale.stops.length, host = X.host, w = { drawn: null }, unhand = null, heights = KIT.tall(tale);
		var D = { draw: draw, tall: function (i) { return heights[i]; }, pick: pick, sized: sized }, d = KIT.Dial(X, D);
		import(window.THREE_URL || new URL('../../MA-497/kit/vendor/three.module.min.js', HERE).href).then(function (m) { T = m; if (d.off) return; start(); }, function () { if (!d.off) lost(); });
		/* at most two pixels for one; when its frames come late it gives up pixels first, then shadows, and never says so */
		var gift = { step: 0, run: 0, late: 0, at: 0 }, RATIO = [2, 1.5, 1.15, 1.15];
		function sized() { if (!ren) return; ren.setPixelRatio(Math.min(window.devicePixelRatio || 1, RATIO[gift.step])); ren.setSize(d.size.w, d.size.h, false); }
		function pace() {
			var t = performance.now(), gap = t - gift.at; gift.at = t; if (gap > 160 || d.still()) { gift.run = gift.late = 0; return; } gift.run++; if (gift.run < 6) return; gift.late = gift.late ? gift.late * 0.86 + gap * 0.14 : gap;
			if (gift.run > 16 && gift.late > 25 && gift.step < 3) { gift.step++; gift.run = gift.late = 0; if (gift.step === 3) G.light.sun.castShadow = false; else sized(); d.dirty = true; }
		}
		function start() {
			ren = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' }); ren.setClearColor(0, 0); ren.shadowMap.enabled = true; ren.shadowMap.type = T.PCFShadowMap; ren.shadowMap.autoUpdate = false; ren.localClippingEnabled = true;
			var c = ren.domElement; c.setAttribute('aria-hidden', 'true'); c.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;opacity:0;transition:opacity 200ms linear'; if (X.calm()) c.style.transition = 'none';
			c.addEventListener('webglcontextlost', function (e) { e.preventDefault(); if (!d.off) lost(); }); host.insertBefore(c, host.firstChild); unhand = d.finger(c); D.sized(); build(); d.wake();
		}
		function build() {
			S = window.Stuff(T, st.night); var scene = new T.Scene(), turn = new T.Group(), hub = new T.Group(), C = Paint(S, tale.tone), i; G = { scene: scene, cam: new T.PerspectiveCamera(20, 1, 1, 120), turn: turn, hub: hub, sets: {}, marks: [], C: C };
			G.light = S.light(scene, R * 1.5); if (gift.step === 3) G.light.sun.castShadow = false; scene.add(turn, hub);
			/* the parts wear skins of their own, so that one can be lit and the rest put back, and so that a wall can be cut at a height */
			G.skin = function (key, planes) { var k = key + (planes ? '|' + planes.map(function (p) { return p.uuid || (p.uuid = 'cut' + (build.cuts = (build.cuts || 0) + 1)); }).join() : ''); if (!G.sets[k]) G.sets[k] = { key: key, list: S.skins.map(function (m) { var c = m.clone(); if (planes) { c.clippingPlanes = planes; c.clipShadows = true; } return c; }) }; return G.sets[k].list; };
			G.dress = function (node, key, planes) { var l = G.skin(key, planes); node.traverse(function (m) { if (m.isMesh) { var at = S.skins.indexOf(m.material); if (at >= 0) m.material = l[at]; m.userData.part = m.userData.part || key; } }); return node; };
			var isle = window.Models && Models.isle ? Models.isle(S, { tone: tale.tone, r: R }) : null; if (isle) { isle.node.scale.y = SINK; turn.add(G.dress(isle.node, 'rest')); /* how far its ground goes, so that no turn of it leaves the frame */ var far = 0; isle.node.updateMatrixWorld(true); isle.node.traverse(function (m) { var q = m.isMesh && m.geometry.attributes.position, v = new T.Vector3(), z; if (!q) return; for (z = 0; z < q.count; z += 1) { v.fromBufferAttribute(q, z).applyMatrix4(m.matrixWorld); if (v.y > -0.7) far = Math.max(far, Math.hypot(v.x, v.z)); } }); d.widen(far); } G.isle = isle;
			ground(C); if (tale.turns) dial(C); G.thing = kindOf(tale.kind).build({ T: T, S: S, C: C, G: G, plan: X.plan, tale: tale, rec: X.rec }) || {};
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
				p.drum(0.4, 0.37, 0.05, { col: ahead ? C.wash : C.wash.clone().lerp(C.lit, 0.1), sides: 14 }); node = G.dress(b2.done('foot' + j), 'body'); b2 = S.build(); var pl = Place(S, ahead ? { add: function (q, x) { x.clear = true; x.glow = false; b2.add(q, x); } } : b2); new Map(Object.entries(MARK)).get(what)(pl, c, tale.count && tale.count[s.id] || s); if (j === tale.now) MARK.lamp(pl.sub([0.4, -0.03, -0.12], 0, 0.68), C); body.add(G.dress(b2.done(what), 'body')); body.position.y = 0.05; node.add(body); node.position.set(Math.sin(f) * RING, 0.05, Math.cos(f) * RING); node.rotation.y = f; node.userData.stop = j; G.turn.add(node); G.marks.push({ node: node, body: body, i: j });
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
			ren.shadowMap.needsUpdate = true; ren.info.autoReset = false; ren.info.reset(); ren.render(G.scene, c); pace(); w.drawn = { triangles: ren.info.render.triangles, calls: ren.info.render.calls, frames: (w.drawn ? w.drawn.frames : 0) + 1, solid: true }; if (ren.domElement.style.opacity !== '1') ren.domElement.style.opacity = '1';
		}
		function pick(x, y) { if (!G) return null; var v = new T.Vector2(x / d.size.w * 2 - 1, 1 - y / d.size.h * 2), ray = new T.Raycaster(); ray.setFromCamera(v, G.cam); var hit = ray.intersectObject(G.hub, true).filter(function (h) { return !(h.object.material.clippingPlanes || []).some(function (p) { return p.distanceToPoint(h.point) < 0; }); })[0]; if (!hit || !G.thing.which) return null; var k = G.thing.which(hit.object.userData.part, hit.point, d.x, d); return KIT.part(tale, k, Math.round(d.x)); }
		function free() { d.free(); if (unhand) unhand(); scrap(); if (ren) { ren.dispose(); ren.domElement.remove(); } }
		function scrap() { if (!G) return; G.scene.traverse(function (m) { if (m.isMesh) m.geometry.dispose(); }); Object.keys(G.sets).forEach(function (k) { G.sets[k].list.forEach(function (m) { m.dispose(); }); }); if (G.light.sun.shadow.map) G.light.sun.shadow.map.dispose(); S.free(); G = null; }
		w.go = d.go; w.aim = d.aim; w.at = d.at; w.foot = d.foot; w.change = d.change; w.shine = d.shine; w.arrive = d.arrive; w.fall = d.fall; w.sun = d.sun; w.free = free; w.pos = function () { return d.x; }; w.to = function () { return d.to; }; w.again = function () { if (!T || !ren) return; scrap(); build(); d.wake(); };
		return w;
	}
	KIT.solid = solid; KIT.sew = sew; KIT.Place = Place; KIT.Paint = Paint; KIT.KIND = KIND; KIT.bits = { MARK: MARK, tree: tree, bush: bush, fence: fence, wedge: wedge };
})();
