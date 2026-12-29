/* MA-496, option 1d: what each loan bought, on its own small island. Models.debt(S, { what, tone }) -> { node, top, hook, low }.
   The ground is 3a's own (Models.isle, drawn a little shallower, its root brought under the middle so that a chain hangs true while it turns), the homes are 3a's own (Models.property);
   the car, the van, the door, the letter, the phone, the parcel and the raft are drawn here with the same solids. Front is +z, up is y, the island is 6 across, its top at y = 0. */
(function () {
	'use strict';
	var Models = window.Models = window.Models || {}, PI = Math.PI, TAU = PI * 2, R = 3, DEEP = 2.55;
	var TONES = { hero: '#1C2E4D', navy: '#1C2E4D', c0: '#1C2E4D' };

	/* a place to build in: at, turned, scaled; sub() is a place inside it. o.warp(v) bends a solid before it is laid;
	   o.always is lit by itself by day too (a sky seen through a door, a screen) */
	function Place(S, b, m) {
		var T = S.T, p = {}; m = m || new T.Matrix4();
		function mat(at, turn, k) { k = k === undefined ? 1 : k; k = Array.isArray(k) ? k : [k, k, k]; turn = turn || [0, 0, 0]; at = at || [0, 0, 0]; return new T.Matrix4().compose(new T.Vector3(at[0], at[1], at[2]), new T.Quaternion().setFromEuler(new T.Euler(turn[0], turn[1], turn[2])), new T.Vector3(k[0], k[1], k[2])); }
		p.sub = function (at, turn, k) { return Place(S, b, m.clone().multiply(mat(at, typeof turn === 'number' ? [0, turn, 0] : turn, k))); };
		p.add = function (geo, o) {
			o = o || {}; var g = geo, v = new T.Vector3(), a = g.attributes.position, i; if (o.warp) for (i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i); o.warp(v); a.setXYZ(i, v.x, v.y, v.z); }
			g.applyMatrix4(m.clone().multiply(mat(o.at, o.turn, o.scale))); (o.always && b.lit ? b.lit : b).add(g, { col: o.col, top: o.top, soft: o.soft, glow: o.glow, clear: o.clear, rough: o.rough }); return p;
		};
		p.box = function (w, h, d, o) { return p.add(new T.BoxGeometry(w, h, d).translate(0, h / 2, 0), o); };
		p.drum = function (r, r2, h, o) { return p.add(new T.CylinderGeometry(r2, r, h, (o && o.sides) || 8).translate(0, h / 2, 0), o); };
		/* the same lying along z, its middle at 0: wheels, seals, lamps, knobs */
		p.disc = function (r, d, o) { return p.add(new T.CylinderGeometry(r, (o && o.foot) || r, d, (o && o.sides) || 14).rotateX(PI / 2), o); };
		p.ball = function (r, o) { return p.add(new T.IcosahedronGeometry(r, o && o.fine !== undefined ? o.fine : 1), o); };
		/* an outline of [x, y] corners, d deep, its middle at z = 0; o.soft edge: bevel takes the corner off all round */
		p.cut = function (pts, d, o) { var e = (o && o.bevel) || 0, s = pts.isShape ? pts : new T.Shape(pts.map(function (q) { return new T.Vector2(q[0], q[1]); })); return p.add(new T.ExtrudeGeometry(s, { depth: d - e * 2, bevelEnabled: !!e, bevelSize: e, bevelThickness: e, bevelOffset: -e, bevelSegments: 1, curveSegments: 5 }).translate(0, 0, e - d / 2), o); };
		/* the same lying down: [x, z] corners, h thick from its foot */
		p.lay = function (pts, h, o) { var s = new T.Shape(pts.map(function (q) { return new T.Vector2(q[0], -q[1]); })); return p.add(new T.ExtrudeGeometry(s, { depth: h, bevelEnabled: false }).rotateX(-PI / 2), o); };
		p.bar = function (a, c, t, o) { var A = new T.Vector3(a[0], a[1], a[2]), V = new T.Vector3(c[0], c[1], c[2]).sub(A), E = new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), V.clone().normalize())); return p.drum(t / 2, t / 2, V.length(), Object.assign({ sides: 5 }, o, { at: a, turn: [E.x, E.y, E.z] })); };
		return p;
	}
	/* a box with round corners, its foot in the middle of y = 0 */
	function round(w, h, r, n) { var out = [], i, k; n = n || 4; [[w / 2 - r, r, -PI / 2], [w / 2 - r, h - r, 0], [-w / 2 + r, h - r, PI / 2], [-w / 2 + r, r, PI]].forEach(function (c) { for (i = 0; i <= n; i++) { k = c[2] + i / n * PI / 2; out.push([c[0] + Math.cos(k) * r, c[1] + Math.sin(k) * r]); } }); return out; }
	function arc(x, y, r, a, z, n) { var out = [], i; for (i = 0; i <= n; i++) { var k = a + (z - a) * i / n; out.push([x + Math.cos(k) * r, y + Math.sin(k) * r]); } return out; }
	/* a strip of a given thickness that lies on a line of corners: a windscreen, a roof, a flap */
	function strip(pts, t) { var up = pts.map(function (p, i) { var a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [p[0] - (b[1] - a[1]) / l * t, p[1] + (b[0] - a[0]) / l * t]; }); return pts.concat(up.reverse()); }

	function Paint(S, tone) {
		var c = { tone: S.c(tone), deep: S.c(tone).lerp(S.c(tone, 'dark'), 0.45), line: S.c(tone, 'dark'), lit: S.c(tone, 'lit'), pale: S.c(tone, 'pale'), wash: S.c(tone, 'wash'), wall: S.c('cream'), glass: S.c('glass'), ink: S.c('ink'), gold: S.c('gold'), coral: S.c('c1') };
		c.cab = S.night ? c.glass.clone().lerp(new S.T.Color('#C9783A'), 0.3) : c.glass; c.shade = c.wall.clone().lerp(c.lit, 0.4); c.white = new S.T.Color(S.night ? '#EFE7E4' : '#FFFAF3'); c.tyre = new S.T.Color(S.night ? '#141B33' : '#22283A');
		/* amber paint is brighter than the amber a figure is written in; every other kind's own colour is bright enough */
		c.paint = /c4|8A5300/i.test(tone) ? c.tone.clone().lerp(c.gold, S.night ? 0.8 : 0.62) : c.tone.clone();
		/* another morning: what the door opens on, and what the phone shows */
		c.sky = new S.T.Color(S.night ? '#6E93F2' : '#7FA3F0'); c.dawn = new S.T.Color(S.night ? '#FFD9B8' : '#FFE3CC'); return c;
	}

	/* ---- what grows and stands round a thing ---- */
	function tree(p, C, h, die, tint) {
		p = p.sub([0, 0, 0], die() * 6, h / 3); var a = C.deep.clone().lerp(C.tone, tint), c = C.tone.clone().lerp(C.lit, 0.5 + tint * 0.5);
		p.drum(0.17, 0.09, 1.6, { col: C.line, sides: 5 });
		[[0, 2.12, 0, 0.86], [0.6, 1.72, 0.14, 0.56], [-0.56, 1.66, 0.02, 0.6]].forEach(function (q) { p.ball(q[3], { at: [q[0], q[1], q[2]], turn: [die() * 3, die() * 3, 0], scale: [1, 0.9, 1], col: a, top: c, rough: 0.04 }); });
	}
	function bush(p, C, x, z, w, die) { p.ball(w, { at: [x, w * 0.42, z], turn: [0, die() * 6, 0], scale: [1.2, 0.82, 1], fine: w > 0.27 ? 1 : 0, col: C.tone, top: C.lit, rough: 0.05 }); }
	function lamp(p, C, x, z, h, way) {
		var q = p.sub([x, 0, z], way || 0); q.drum(0.13, 0.09, 0.22, { col: C.line, sides: 6 }).drum(0.05, 0.04, h, { col: C.line, sides: 5 }).bar([0, h - 0.04, 0], [0.5, h + 0.12, 0], 0.07, { col: C.line }).drum(0.21, 0.07, 0.17, { at: [0.5, h, 0], col: C.line, sides: 7 }).ball(0.12, { at: [0.5, h - 0.02, 0], fine: 0, col: C.gold, glow: true });
	}
	/* a strip of ground from edge to edge, z0 to z1 */
	function across(I, z0, z1, gap) { var l = [], r = [], i, x; for (i = 0; i <= 6; i++) { var z = z0 + (z1 - z0) * i / 6; for (x = R * 1.2; x > 0 && !I.inside(x, z, gap); x -= 0.03) {} r.push([x, z]); for (x = R * 1.2; x > 0 && !I.inside(-x, z, gap); x -= 0.03) {} l.push([-x, z]); } return l.concat(r.reverse()); }
	function road(p, C, I) {
		p.lay(across(I, -1.2, 1.62, 0.1), 0.035, { col: C.wash }); p.lay(across(I, -1.08, 1.5, 0.12), 0.045, { col: C.lit.clone().lerp(C.tone, 0.18) });
		[-2.1, -1.4, -0.7, 0, 0.7, 1.4, 2.1].forEach(function (x) { if (I.inside(x, 1.26, 0.5)) p.box(0.4, 0.012, 0.07, { at: [x, 0.045, 1.26], col: C.white }); });
	}
	function cloud(p, C, k, o) { p = p.sub(o.at, o.turn || 0, k); [[0, 0, 0, 0.42], [0.46, -0.06, 0.03, 0.31], [-0.45, -0.08, 0, 0.3]].forEach(function (q) { p.ball(q[3], { at: [q[0], q[1], q[2]], scale: [1.1, 0.86, 0.5], col: o.always ? C.sky.clone().lerp(C.white, 0.72) : C.white, top: C.white, glow: o.glow, always: o.always }); }); }

	/* ---- the things ---- */
	var THING = {};

	function wheels(p, C, xs, w, r) { xs.forEach(function (x) { [-1, 1].forEach(function (s) { var q = p.sub([x, r, s * w]); q.disc(r, 0.32, { col: C.tyre, sides: 16 }).disc(r * 0.62, 0.05, { at: [0, 0, s * 0.165], col: C.white, sides: 12 }).disc(r * 0.24, 0.05, { at: [0, 0, s * 0.2], col: C.paint, sides: 8 }); }); }); }
	/* the ring of a wheel arch, right through the body */
	function arch(p, C, x, y, r, d) { p.cut(arc(x, y, r + 0.075, 0.12, PI - 0.12, 8).concat(arc(x, y, r - 0.02, PI - 0.12, 0.12, 8)), d, { col: C.line }); }
	function headlight(p, C, x, y, z) { p.add(new p.T.CylinderGeometry(0.17, 0.2, 0.12, 10).rotateZ(-PI / 2), { at: [x, y, z], col: C.gold.clone().lerp(C.white, 0.45), glow: true }); }

	/* a small round car: a roof that is one long curve, a short nose, big eyes */
	THING.car = function (p, C, S, die, I) {
		road(p, C, I); p.T = S.T; var W = 2.02, r = 0.5, xs = [-1.36, 1.42], body, c = p.sub([-0.02, 0.04, 0.02]); c.T = S.T;
		function lean(v) { v.z *= 1 - 0.22 * Math.max(0, v.y - 1.2); }
		body = [[-2.12, 0.42]].concat(arc(xs[0], 0.46, 0.6, PI, 0, 7), arc(xs[1], 0.46, 0.6, PI, 0, 7), [[2.22, 0.42], [2.34, 0.62], [2.32, 0.98], [2.14, 1.2], [1.78, 1.33], [1.02, 1.44], [-2.02, 1.44], [-2.24, 1.2], [-2.3, 0.74]]);
		c.cut(body, W, { bevel: 0.09, col: C.paint, warp: lean });
		c.cut([[-2.06, 1.36], [-1.96, 1.72], [-1.68, 2.08], [-1.18, 2.32], [-0.5, 2.4], [0.02, 2.33], [0.44, 2.14], [1.2, 1.36]], W * 0.96, { bevel: 0.08, col: C.paint, top: C.paint.clone().lerp(C.white, 0.14), warp: lean });
		/* the windows go right through, so both sides match */
		[[[-1.8, 1.48], [-1.74, 1.7], [-1.5, 1.98], [-1.1, 2.17], [-0.62, 2.22], [-0.62, 1.48]], [[-0.46, 1.48], [-0.46, 2.22], [-0.06, 2.17], [0.3, 1.99], [0.8, 1.48]]].forEach(function (w) { c.cut(w, W * 0.96 + 0.035, { col: C.cab, glow: true, warp: lean }); });
		c.cut(strip([[1.13, 1.46], [0.43, 2.17]].reverse(), 0.03), W * 0.78, { col: C.cab, glow: true, warp: lean }); c.cut(strip([[-2.02, 1.56], [-1.8, 1.92], [-1.62, 2.08]], 0.03), W * 0.72, { col: C.cab, glow: true, warp: lean });
		/* a pale waist and sills, the doors' lines, handles */
		c.cut([[-2.24, 1.04], [2.3, 1.0], [2.3, 1.07], [-2.24, 1.11]], W + 0.03, { col: C.white }); c.box(1.5, 0.12, W + 0.02, { at: [0.03, 0.42, 0], col: C.line });
		c.box(0.03, 0.9, W + 0.012, { at: [-0.54, 0.54, 0], col: C.deep }).box(0.03, 0.78, W + 0.012, { at: [0.82, 0.62, 0], turn: [0, 0, 0.05], col: C.deep }).box(0.24, 0.05, W + 0.07, { at: [-0.3, 1.2, 0], col: C.white });
		arch(c, C, xs[0], 0.46, 0.6, W + 0.06); arch(c, C, xs[1], 0.46, 0.6, W + 0.06); wheels(c, C, xs, W / 2 - 0.13, r);
		[-1, 1].forEach(function (s) { headlight(c, C, 2.27, 0.92, s * 0.66); c.box(0.06, 0.24, 0.2, { at: [-2.28, 0.84, s * 0.74], col: C.coral, glow: true }).box(0.16, 0.13, 0.17, { at: [0.72, 1.5, s * (W / 2 + 0.05)], col: C.paint }); });
		c.box(0.16, 0.16, W * 0.94, { at: [2.33, 0.44, 0], col: C.white }).box(0.16, 0.16, W * 0.94, { at: [-2.28, 0.44, 0], col: C.white }).box(0.05, 0.16, 0.6, { at: [2.36, 0.72, 0], col: C.line });
		lamp(p, C, -2.12, -1.62, 3.05, -0.35); tree(p.sub([1.75, 0, -1.72]), C, 2.5, die, 0.4); bush(p, C, 0.75, -2.15, 0.34, die); bush(p, C, -0.4, 2.3, 0.22, die); bush(p, C, 0.05, 2.38, 0.17, die);
	};

	/* the second one: tall, square, two colours, packed for somewhere */
	THING.van = function (p, C, S, die, I) {
		road(p, C, I); var W = 2.06, r = 0.5, xs = [-1.42, 1.5], c = p.sub([-0.05, 0.04, 0.02]); c.T = S.T;
		function lean(v) { v.z *= 1 - 0.1 * Math.max(0, v.y - 1.3); }
		c.cut([[-2.34, 0.44]].concat(arc(xs[0], 0.46, 0.6, PI, 0, 7), arc(xs[1], 0.46, 0.6, PI, 0, 7), [[2.36, 0.44], [2.44, 0.66], [2.42, 1.2], [2.3, 1.38], [-2.38, 1.42], [-2.42, 0.7]]), W, { bevel: 0.07, col: C.paint });
		c.cut([[-2.36, 1.38], [-2.3, 2.42], [-2.16, 2.54], [0.72, 2.54], [0.96, 2.44], [1.5, 1.52], [2.24, 1.42], [2.34, 1.34]], W * 0.97, { bevel: 0.07, col: C.wall, warp: lean });
		[[[-2.12, 1.6], [-2.1, 2.3], [-1.28, 2.3], [-1.28, 1.6]], [[-1.12, 1.6], [-1.12, 2.3], [-0.24, 2.3], [-0.24, 1.6]], [[-0.08, 1.6], [-0.08, 2.3], [0.78, 2.3], [1.16, 1.6]]].forEach(function (w) { c.cut(w, W * 0.97 + 0.035, { col: C.cab, glow: true, warp: lean }); });
		c.cut(strip([[0.98, 2.36], [1.4, 1.64]], 0.03), W * 0.82, { col: C.cab, glow: true, warp: lean });
		c.box(4.72, 0.07, W + 0.035, { at: [0.0, 1.36, 0], col: C.line }).box(1.62, 0.13, W + 0.02, { at: [0.04, 0.42, 0], col: C.line }); [-1.2, -0.16, 1.08].forEach(function (x) { c.box(0.03, 0.86, W + 0.012, { at: [x, 0.54, 0], col: C.deep }); }); [-0.96, 0.08].forEach(function (x) { c.box(0.24, 0.05, W + 0.07, { at: [x, 1.18, 0], col: C.white }); });
		arch(c, C, xs[0], 0.46, 0.6, W + 0.06); arch(c, C, xs[1], 0.46, 0.6, W + 0.06); wheels(c, C, xs, W / 2 - 0.13, r);
		[-1, 1].forEach(function (s) { headlight(c, C, 2.43, 1.0, s * 0.7); c.box(0.06, 0.36, 0.16, { at: [-2.42, 0.86, s * 0.86], col: C.coral, glow: true }).box(0.16, 0.2, 0.17, { at: [1.24, 1.62, s * (W / 2 + 0.05)], col: C.paint }); });
		c.box(0.16, 0.18, W * 0.96, { at: [2.44, 0.46, 0], col: C.white }).box(0.16, 0.18, W * 0.96, { at: [-2.42, 0.46, 0], col: C.white }).box(0.05, 0.22, 0.86, { at: [2.44, 0.89, 0], col: C.line });
		/* on the roof: a rack, two cases, a rolled rug */
		[-0.78, 0.78].forEach(function (z) { c.bar([-2.1, 2.66, z], [0.5, 2.66, z], 0.07, { col: C.line }); }); [-1.9, -0.7, 0.3].forEach(function (x) { c.box(0.06, 0.12, 1.62, { at: [x, 2.53, 0], col: C.line }); });
		c.cut(round(1.5, 0.62, 0.12, 2), 1.3, { at: [-1.2, 2.67, 0], bevel: 0.05, col: C.deep }).box(0.1, 0.64, 1.34, { at: [-1.6, 2.67, 0], col: C.wall }).box(0.1, 0.64, 1.34, { at: [-0.8, 2.67, 0], col: C.wall }).cut(round(0.86, 0.4, 0.1, 2), 1.1, { at: [0.08, 2.67, 0], bevel: 0.05, col: C.paint });
		c.bar([-1.95, 3.45, -0.05], [-0.5, 3.45, -0.05], 0.34, { col: C.lit, sides: 8 });
		/* a post that points the way */
		var q = p.sub([2.25, 0, -1.5], -0.3); q.drum(0.06, 0.05, 2.3, { col: C.line, sides: 5 }).cut([[-0.55, 0], [0.4, 0], [0.66, 0.2], [0.4, 0.4], [-0.55, 0.4]], 0.1, { at: [0.05, 1.72, 0.06], col: C.white }).box(0.62, 0.07, 0.03, { at: [-0.02, 1.89, 0.12], col: C.tone });
		tree(p.sub([-1.9, 0, -1.72]), C, 2.7, die, 0.2); bush(p, C, -0.95, -2.2, 0.36, die); bush(p, C, 0.5, 2.36, 0.22, die); bush(p, C, 0.9, 2.3, 0.16, die);
	};

	/* a front door with no house: it opens on another morning */
	THING.door = function (p, C, S, die) {
		var w = 1.8, h = 2.72, f = 0.27, Y = 0.28, d = p.sub([-0.05, 0, -0.72]);
		d.box(3.5, 0.15, 2.7, { at: [0, 0, 0.82], col: C.wash }).box(2.9, 0.13, 2.05, { at: [0, 0.15, 0.66], col: C.white });
		/* posts, their feet and heads, a lintel, a low gable with a lamp in it */
		[-1, 1].forEach(function (s) { var x = s * (w + f) / 2; d.box(f, h, 0.44, { at: [x, Y, 0], col: C.wall }).box(f + 0.12, 0.26, 0.56, { at: [x, Y, 0], col: C.white }).box(f + 0.12, 0.14, 0.56, { at: [x, Y + h - 0.14, 0], col: C.white }); });
		d.box(w + f * 2 + 0.24, 0.28, 0.54, { at: [0, Y + h, 0], col: C.wall }).box(w + f * 2 + 0.5, 0.11, 0.74, { at: [0, Y + h + 0.28, 0], col: C.tone });
		d.cut([[-1.32, 0], [1.32, 0], [0, 0.6]], 0.5, { at: [0, Y + h + 0.39, 0], col: C.wall }); [-1, 1].forEach(function (s) { d.cut(strip(s > 0 ? [[0, 0.62], [1.46, -0.05]] : [[-1.46, -0.05], [0, 0.62]], 0.15), 0.74, { at: [0, Y + h + 0.39, 0], col: C.tone }); }); d.disc(0.16, 0.56, { at: [0, Y + h + 0.61, 0], col: C.gold, sides: 10, glow: true });
		/* the way through: a sky, a sun coming up, two hills, a cloud that has started to come out */
		d.box(w, h, 0.05, { at: [0, Y, -0.08], col: C.dawn, top: C.sky, glow: true, always: true }).disc(0.34, 0.07, { at: [-0.3, Y + 0.98, -0.08], col: C.gold.clone().lerp(C.white, 0.35), glow: true, always: true }).cut([[-0.9, 0], [0.9, 0], [0.9, 0.98], [0.42, 0.72], [-0.12, 1.02], [-0.5, 0.7], [-0.9, 0.86]], 0.08, { at: [0, Y, -0.08], col: C.lit, glow: true, always: true }).cut([[-0.9, 0], [0.9, 0], [0.9, 0.46], [0.3, 0.6], [-0.3, 0.4], [-0.9, 0.56]], 0.11, { at: [0, Y, -0.08], col: C.tone, glow: true, always: true }); cloud(d, C, 0.74, { at: [-0.46, Y + 2.02, 0.06], glow: true, always: true });
		/* the leaf, hung on the right and open to the sun: four panels, a slot, a knob, small panes at the top */
		var l = d.sub([w / 2, Y, 0.14], 1.2).sub([-w / 2, 0, 0]); l.cut(round(w, h, 0.02, 1), 0.14, { bevel: 0.02, col: C.tone });
		[-1, 1].forEach(function (s) { var e = l.sub([0, 0, s * 0.075], s < 0 ? PI : 0); [-0.4, 0.4].forEach(function (x) { e.box(0.6, 0.86, 0.05, { at: [x, 0.22, 0], col: C.lit }).box(0.47, 0.73, 0.07, { at: [x, 0.285, 0], col: C.tone }).box(0.6, 0.82, 0.05, { at: [x, 1.32, 0], col: C.lit }).box(0.47, 0.69, 0.07, { at: [x, 1.385, 0], col: C.tone }).box(0.6, 0.29, 0.05, { at: [x, 2.27, 0], col: C.glass, glow: true }); }); e.box(0.42, 0.1, 0.07, { at: [0, 1.15, 0], col: C.gold }).ball(0.1, { at: [-0.74 * s, 1.2, 0.1], fine: 1, col: C.gold }); });
		/* the mat, two clipped trees in pots, a path */
		d.box(1.2, 0.05, 0.62, { at: [-0.32, 0.28, 0.86], turn: [0, 0.05, 0], col: C.line }).box(1.0, 0.065, 0.09, { at: [-0.32, 0.28, 0.76], turn: [0, 0.05, 0], col: C.lit }).box(1.0, 0.065, 0.09, { at: [-0.32, 0.28, 0.97], turn: [0, 0.05, 0], col: C.lit });
		[[-2.2, 0.3], [2.25, 0.1]].forEach(function (q, i) { var t = p.sub([q[0], 0, q[1]], die() * 3, i ? 0.94 : 1); t.drum(0.27, 0.38, 0.5, { col: C.wall, sides: 8 }).drum(0.42, 0.42, 0.1, { at: [0, 0.48, 0], col: C.white, sides: 8 }).drum(0.055, 0.045, 1.4, { at: [0, 0.5, 0], col: C.line, sides: 5 }).ball(0.5, { at: [0, 1.12, 0], col: C.deep, top: C.tone.clone().lerp(C.lit, 0.55), rough: 0.05 }).ball(0.33, { at: [0, 1.84, 0], col: C.deep, top: C.tone.clone().lerp(C.lit, 0.8), rough: 0.05 }); });
		p.lay([[-0.78, 1.46], [0.5, 1.46], [0.75, 2.05], [0.55, 2.68], [-0.6, 2.7], [-0.6, 2.05]], 0.05, { col: C.wash }); bush(p, C, -1.75, 1.45, 0.26, die); bush(p, C, 1.8, 1.3, 0.28, die); bush(p, C, 1.42, 1.82, 0.17, die); bush(p, C, 0.9, -2.1, 0.34, die);
	};

	/* a signed letter as big as a house, half out of its envelope, and the pen that signed it */
	THING.letter = function (p, C, S, die) {
		var w = 3.7, h = 2.2, e = p.sub([-0.22, 0.02, -0.25], [-0.09, 0, 0]), i;
		e.cut([[-w / 2, 0], [w / 2, 0], [w / 2, h], [0, h + 1.35], [-w / 2, h]], 0.1, { at: [0, 0, -0.3], col: C.deep });
		/* the sheet: a head, seven lines, a name with a flourish */
		var s = e.sub([0, 0.75, 0], [0, 0, 0.0]); s.cut([[-1.5, 0], [1.5, 0], [1.5, 2.72], [1.06, 3.16], [-1.5, 3.16]], 0.1, { col: C.white }); s.cut([[1.06, 2.72], [1.5, 2.72], [1.06, 3.16]], 0.13, { col: C.shade }); s.box(1.05, 0.16, 0.13, { at: [-0.74, 2.72, 0], col: C.tone }); [2.42, 2.2, 1.98].forEach(function (y, j) { var l = [2.4, 2.25, 1.5][j]; s.box(l, 0.065, 0.13, { at: [-1.27 + l / 2, y, 0], col: C.lit.clone().lerp(C.pale, 0.3) }); });
		[[-0.1, 1.5], [0.1, 1.82], [0.2, 1.52], [0.42, 1.74], [0.52, 1.55], [0.76, 1.68], [1.2, 1.58]].forEach(function (q, j, l) { if (j) s.bar([l[j - 1][0], l[j - 1][1], 0.06], [q[0], q[1], 0.06], 0.055, { col: C.tone, sides: 4 }); });
		/* the pocket: three flaps folded over each other, and the wax that holds them */
		e.cut([[-w / 2, 0], [w / 2, 0], [w / 2, h], [0, h * 0.44], [-w / 2, h]], 0.12, { at: [0, 0, 0.26], col: C.tone }); [-1, 1].forEach(function (q) { e.cut([[q * w / 2, 0], [q * w / 2, h], [q * 0.05, h * 0.46]], 0.1, { at: [0, 0, 0.36], col: C.tone }); });
		e.cut([[-w / 2, 0], [w / 2, 0], [0.16, h * 0.56], [-0.16, h * 0.56]], 0.1, { at: [0, 0, 0.44], col: C.tone.clone().lerp(C.lit, 0.55) }); [-1, 1].forEach(function (q) { e.bar([q * w / 2, 0.03, 0.5], [q * 0.16, h * 0.56, 0.5], 0.055, { col: C.deep }).bar([q * w / 2, h, 0.4], [q * 0.2, h * 0.52, 0.42], 0.05, { col: C.deep }); });
		[-1, 1].forEach(function (q) { e.box(0.16, 0.62, 0.05, { at: [q * 0.12, h * 0.56 - 0.72, 0.52], turn: [0, 0, q * 0.26], col: C.coral }); });
		e.disc(0.41, 0.15, { at: [0, h * 0.54, 0.56], col: C.coral, sides: 11, rough: 0.08 }).disc(0.29, 0.06, { at: [0, h * 0.54, 0.65], col: C.coral.clone().lerp(C.white, 0.2), sides: 11 }); e.disc(0.1, 0.05, { at: [0, h * 0.54 + 0.05, 0.69], col: C.coral, sides: 8 }).cut([[-0.05, 0], [0.05, 0], [0.09, -0.16], [-0.09, -0.16]], 0.05, { at: [0, h * 0.54 + 0.02, 0.69], col: C.coral });
		/* the pen, planted like a mast */
		var n = p.sub([2.32, 0, 0.15], [0.08, 0, -0.16]); n.drum(0.02, 0.17, 0.62, { at: [0, -0.05, 0], col: C.gold, sides: 6 }).drum(0.19, 0.19, 0.14, { at: [0, 0.56, 0], col: C.white, sides: 9 }).drum(0.19, 0.23, 1.35, { at: [0, 0.7, 0], col: C.line, sides: 9 }).drum(0.25, 0.25, 0.1, { at: [0, 2.05, 0], col: C.gold, sides: 9 }).drum(0.25, 0.2, 1.3, { at: [0, 2.15, 0], col: C.tone, sides: 9 }).drum(0.2, 0.09, 0.14, { at: [0, 3.45, 0], col: C.gold, sides: 9 }).box(0.07, 1.0, 0.07, { at: [0.0, 2.4, 0.25], col: C.gold });
		bush(p, C, -2.35, 0.5, 0.34, die); bush(p, C, -2.05, 1.05, 0.22, die); bush(p, C, 1.55, 1.75, 0.26, die); bush(p, C, 0.6, -1.7, 0.4, die); tree(p.sub([-1.95, 0, -1.55]), C, 2.1, die, 0.4);
	};

	/* a phone that stands like a house; its screen is a window on another evening */
	THING.phone = function (p, C, S, die) {
		var w = 2.25, h = 4.15, f = p.sub([-0.1, 0.16, -0.25], [-0.05, 0, 0]), i; p.lay([[-1.6, -0.95], [1.4, -0.95], [1.65, -0.6], [1.65, 0.55], [1.4, 0.85], [-1.6, 0.85], [-1.85, 0.55], [-1.85, -0.6]], 0.17, { col: C.wash });
		f.cut(round(w, h, 0.36, 4), 0.44, { bevel: 0.05, col: C.tone }); f.cut(round(w - 0.14, h - 0.14, 0.3, 4), 0.06, { at: [0, 0.07, 0.215], col: C.ink });
		var s = f.sub([0, 0.17, 0.25]), sw = w - 0.34, sh = h - 0.34; s.cut(round(sw, sh, 0.22, 3), 0.03, { col: C.dawn, top: C.sky, glow: true, always: true });
		s.disc(0.37, 0.04, { at: [0.28, 1.72, 0.02], col: C.gold.clone().lerp(C.white, 0.35), sides: 16, glow: true, always: true });
		var X = sw / 2; s.cut([[-X, 0.3], [X, 0.3], [X, 1.55], [0.5, 1.28], [0.05, 1.52], [-0.45, 1.84], [-X, 1.5]], 0.04, { at: [0, 0, 0.04], col: C.lit, glow: true, always: true }).cut([[-X, 0.2], [-X + 0.2, 0], [X - 0.2, 0], [X, 0.2], [X, 1.12], [0.52, 1.2], [-0.05, 0.86], [-0.55, 0.78], [-X, 0.94]], 0.05, { at: [0, 0, 0.06], col: C.tone, glow: true, always: true });
		s.box(0.3, 0.26, 0.07, { at: [0.5, 1.12, 0.08], col: C.white, glow: true, always: true }).cut([[-0.22, 0], [0.22, 0], [0, 0.2]], 0.09, { at: [0.5, 1.38, 0.08], col: C.line, glow: true, always: true }); cloud(s, C, 0.66, { at: [-0.32, 2.72, 0.06], glow: true, always: true });
		s.cut(round(0.66, 0.17, 0.08, 3), 0.05, { at: [0, sh - 0.3, 0.03], col: C.ink }).cut(round(0.72, 0.065, 0.03, 1), 0.04, { at: [0, 0.12, 0.1], col: C.white, glow: true, always: true });
		/* keys on its sides, the lenses behind */
		f.box(0.07, 0.62, 0.15, { at: [w / 2 + 0.02, 2.6, 0], col: C.deep }).box(0.07, 0.36, 0.15, { at: [-w / 2 - 0.02, 3.0, 0], col: C.deep }).box(0.07, 0.36, 0.15, { at: [-w / 2 - 0.02, 2.5, 0], col: C.deep });
		var k = f.sub([0.52, 2.95, -0.24], PI); k.cut(round(0.86, 0.86, 0.2, 3), 0.1, { col: C.deep }); [[-0.2, 0.62], [0.2, 0.24]].forEach(function (q) { k.disc(0.17, 0.1, { at: [q[0], q[1], 0.07], col: C.ink, sides: 10 }).disc(0.08, 0.02, { at: [q[0], q[1], 0.13], col: C.sky, sides: 8 }); }); k.disc(0.07, 0.04, { at: [0.2, 0.62, 0.06], col: C.gold, sides: 7 });
		tree(p.sub([2.0, 0, -0.75]), C, 2.35, die, 0.45); bush(p, C, -2.3, 0.05, 0.36, die); bush(p, C, -2.02, 0.75, 0.22, die); bush(p, C, 1.98, 0.95, 0.26, die); bush(p, C, 1.55, 1.5, 0.17, die);
		p.lay([[-0.62, 0.8], [0.42, 0.8], [0.62, 1.6], [0.5, 2.6], [-0.55, 2.62], [-0.75, 1.6]], 0.05, { col: C.wash });
	};

	/* anything else: a parcel, corded */
	THING.parcel = function (p, C, S, die) {
		var a = p.sub([-0.25, 0, -0.2], 0.12), k = C.wash.clone().lerp(C.lit, 0.35); 
		a.cut(round(3.0, 2.2, 0.05, 1), 2.4, { bevel: 0.04, col: k }).box(0.44, 2.23, 2.44, { at: [0, -0.01, 0], col: C.tone }).box(3.04, 2.22, 0.3, { at: [0, -0.005, 0], col: C.tone }).box(1.0, 0.62, 0.04, { at: [0.86, 0.32, 1.21], col: C.white }).box(0.66, 0.07, 0.05, { at: [0.8, 0.7, 1.22], col: C.deep }).box(0.5, 0.07, 0.05, { at: [0.72, 0.5, 1.22], col: C.lit });
		var b = p.sub([-0.55, 2.22, -0.3], -0.3); b.cut(round(1.8, 1.05, 0.04, 1), 1.5, { bevel: 0.03, col: C.tone }).box(0.22, 1.08, 1.53, { at: [0, -0.01, 0], col: C.white }).box(1.83, 1.07, 0.22, { at: [0, 0, 0], col: C.white });
		[-1, 1].forEach(function (s) { b.add(new S.T.TorusGeometry(0.24, 0.075, 5, 10), { at: [s * 0.24, 1.24, 0], turn: [0, 0.4, s * 0.5], scale: [1.15, 0.8, 1], col: C.white }); }); b.ball(0.11, { at: [0, 1.16, 0], fine: 0, col: C.white });
		tree(p.sub([1.95, 0, -1.2]), C, 2.4, die, 0.4); bush(p, C, -2.3, 0.6, 0.34, die); bush(p, C, 1.9, 1.0, 0.28, die); bush(p, C, 1.5, 1.55, 0.18, die);
	};

	/* the credit card: a sail on a raft, tied to its post. No name on it, no number */
	THING.raft = function (p, C, S, die) {
		var wood = S.night ? new S.T.Color('#A98F78') : S.c('sand').lerp(S.c('c4'), 0.36), wet = wood.clone().lerp(C.ink, S.night ? 0.25 : 0.35), i, x, navy = C.tone, two = C.tone.clone().lerp(new S.T.Color('#5F86D8'), 0.34);
		for (i = 0; i < 6; i++) { x = 2.55 + (die() - 0.5) * 0.4; p.add(new S.T.CylinderGeometry(0.27, 0.27, x * 2, 8).rotateZ(PI / 2), { at: [(die() - 0.5) * 0.12, -0.27, -1.3 + i * 0.52], col: wet, top: wood.clone().lerp(C.white, i % 2 ? 0.08 : 0.22) }); [-1, 1].forEach(function (s) { p.add(new S.T.CylinderGeometry(0.19, 0.19, 0.03, 8).rotateZ(PI / 2), { at: [s * x + (s > 0 ? 0.03 : -0.03), -0.27, -1.3 + i * 0.52], col: C.wall }); }); }
		[-1.75, 1.75].forEach(function (q) { p.box(0.3, 0.13, 3.3, { at: [q, -0.02, 0], col: wood }); [-1.04, -0.52, 0, 0.52, 1.04].forEach(function (z) { p.box(0.36, 0.05, 0.12, { at: [q, 0.1, z], col: C.white }); }); });
		/* the card */
		var c = p.sub([0.14, 0.2, -0.1], [-0.12, 0, 0.055]), w = 4.3, h = 2.71; c.cut(round(w, h, 0.24, 4), 0.13, { bevel: 0.02, col: navy });
		[-1, 1].forEach(function (s) {
			var f = c.sub([0, 0, s * 0.07], s < 0 ? PI : 0), L = w / 2 - 0.02;
			f.cut([[-L, 1.16], [-1.5, 1.42], [-0.7, 1.3], [0.2, 0.98], [1.1, 1.12], [L, 1.5], [L, 0.4], [-L, 0.4]], 0.02, { col: two }); f.cut(arc(-L + 0.22, 0.24, 0.22, PI, PI * 1.5, 4).concat(arc(L - 0.22, 0.24, 0.22, -PI / 2, 0, 4), [[L, 0.86], [1.3, 0.62], [0.4, 0.5], [-0.5, 0.74], [-1.3, 0.86], [-L, 0.68]]), 0.03, { at: [0, 0, 0.012], col: C.coral });
			if (s < 0) { f.box(w - 0.04, 0.46, 0.03, { at: [0, 1.86, 0], col: C.ink }); return; }
			/* a chip, and the sign that it only needs to be near */
			f.cut(round(0.66, 0.5, 0.09, 2), 0.05, { at: [-1.38, 1.62, 0.02], col: C.gold }); f.box(0.66, 0.025, 0.06, { at: [-1.38, 1.78, 0.02], col: C.line }).box(0.66, 0.025, 0.06, { at: [-1.38, 1.94, 0.02], col: C.line }).box(0.025, 0.5, 0.06, { at: [-1.38, 1.62, 0.02], col: C.line });
			[0.16, 0.3, 0.44].forEach(function (r) { f.cut(arc(-0.86, 1.87, r, -0.8, 0.8, 5).concat(arc(-0.86, 1.87, r - 0.055, 0.8, -0.8, 5)), 0.03, { col: C.white }); });
		});
		/* two feet that hold it up, the post with its lantern, and its rope */
		[-1.35, 1.55].forEach(function (q) { p.box(0.3, 0.34, 0.6, { at: [q, 0.05, 0], col: wood }).bar([q, 0.1, -0.95], [q, 1.5, -0.4], 0.1, { col: wet }); });
		var m = p.sub([-2.28, -0.55, 0.72], [0.03, 0, 0.05]); m.drum(0.2, 0.18, 2.3, { col: wet, top: wood, sides: 8 }).drum(0.15, 0.15, 0.26, { at: [0, 2.3, 0], col: C.gold.clone().lerp(C.white, 0.3), sides: 8, glow: true }).drum(0.27, 0.06, 0.2, { at: [0, 2.56, 0], col: C.coral, sides: 8 }); [1.62, 1.74, 1.86].forEach(function (y) { m.add(new S.T.TorusGeometry(0.2, 0.055, 4, 9).rotateX(PI / 2), { at: [0, y, 0], col: C.white }); });
		[[-2.2, 1.18, 0.86], [-1.9, 0.62, 1.05], [-1.55, 0.3, 1.0], [-1.2, 0.16, 0.8]].forEach(function (q, j, l) { if (j) p.bar(l[j - 1], q, 0.07, { col: C.white }); });
	};

	/* ---- the homes are 3a's own: the thing itself is taken off the land it was drawn on ---- */
	var HOME = { house: { nth: 0, s: 0.77, at: [-0.1, 0, -0.35] }, flats: { nth: 1, s: 0.63, at: [-0.25, 0, -0.3], id: 'a' }, tower: { nth: 2, s: [0.7, 0.348, 0.7], at: [0.05, 0, -0.25] }, frame: { nth: 0, s: [0.6, 0.52, 0.6], at: [0.15, 0, -0.25], raw: true } };
	function home(S, what, tone) {
		var h = HOME[what], recs = []; for (var i = 0; i <= h.nth; i++) recs.push({ id: (h.id || what) + i, size: 1, built: !h.raw });
		var out = Models.property(S, { recs: recs, r: R, tone: tone, seed: what }), n = out.things[(h.id || what) + h.nth].node; out.node.remove(n); out.node.traverse(function (m) { if (m.geometry) m.geometry.dispose(); });
		n.position.set(h.at[0], h.at[1], h.at[2]); n.rotation.y = 0; if (Array.isArray(h.s)) n.scale.set(h.s[0], h.s[1], h.s[2]); else n.scale.setScalar(h.s); return n;
	}
	var GARDEN = {
		house: function (p, C, S, die) {
			tree(p.sub([-2.12, 0, -0.95]), C, 2.7, die, 0.25); tree(p.sub([2.05, 0, -1.05]), C, 2.1, die, 0.5);
			p.lay([[-0.02, 0.78], [0.5, 0.78], [0.62, 1.2], [1.05, 1.75], [0.95, 2.5], [0.3, 2.66], [0.32, 1.9], [0.02, 1.25]], 0.05, { col: C.wash }); [[-1.75, 1.18, 0.21], [-1.25, 1.36, 0.25], [-0.72, 1.24, 0.19], [1.35, 0.72, 0.22], [-2.25, 0.55, 0.26]].forEach(function (q) { bush(p, C, q[0], q[1], q[2], die); });
			for (var i = 0; i < 6; i++) p.cut([[-0.055, 0], [0.055, 0], [0.055, 0.42], [0, 0.52], [-0.055, 0.42]], 0.05, { at: [1.42 + i * 0.24, 0, 1.62 - i * 0.05], col: C.white }); p.bar([1.4, 0.3, 1.6], [2.66, 0.3, 1.34], 0.045, { col: C.white });
			p.box(0.08, 0.5, 0.08, { at: [-0.12, 0, 2.05], col: C.line }).box(0.24, 0.24, 0.36, { at: [-0.12, 0.5, 2.05], col: C.tone });
		},
		flats: function (p, C, S, die) { tree(p.sub([-2.05, 0, -0.35]), C, 2.3, die, 0.25); bush(p, C, 1.6, 0.3, 0.34, die); bush(p, C, -1.75, 1.0, 0.24, die); p.lay([[-0.62, 0.6], [0.12, 0.6], [0.3, 1.6], [0.2, 2.6], [-0.5, 2.65], [-0.5, 1.6]], 0.05, { col: C.wash }); },
		tower: function (p, C, S, die) { tree(p.sub([-1.95, 0, 0.1]), C, 2.0, die, 0.3); tree(p.sub([1.95, 0, -0.55]), C, 2.5, die, 0.45); bush(p, C, -1.45, 1.35, 0.26, die); bush(p, C, 1.7, 1.15, 0.28, die); p.lay([[-0.4, 0.7], [0.5, 0.7], [0.55, 2.62], [-0.45, 2.62]], 0.05, { col: C.wash }); },
		frame: function (p, C, S, die) { bush(p, C, -2.2, 0.9, 0.24, die); tree(p.sub([-2.05, 0, -0.75]), C, 1.9, die, 0.3); }
	};

	/* the rock under it: 3a's own, a little shallower, leaned so that its root is right under the middle */
	function ground(S, tone, seed) {
		var I = Models.isle(S, { tone: tone, r: R, seed: seed, bare: true }), t = I.hooks[0], k = DEEP / I.depth, d = I.depth, m = I.node; m.matrixAutoUpdate = false;
		m.matrix.set(1, t[0] / d, 0, 0, 0, k, 0, 0, 0, t[2] / d, 1, 0, 0, 0, 0, 1); m.traverse(function (x) { x.castShadow = x.castShadow; }); return I;
	}

	/* o = { what, tone }. Gives node, top (the height of the thing), hook ([x, y, z] under the island where its chain is fixed), low (the lowest point) */
	Models.debt = function (S, o) {
		o = o || {}; var T = S.T, lit, what = THING[o.what] || HOME[o.what] ? o.what : 'parcel', tone = String(o.tone || 'c1').replace('k-', ''), node = new T.Group(), b = S.build(), die = S.dice('debt ' + what), I = null, C, box; tone = TONES[tone] || tone; if (S.night && tone === TONES.hero) tone = '#40598C'; C = Paint(S, tone); b.lit = S.build();
		node.name = what; if (what !== 'raft') { I = ground(S, tone, 'debt ' + what); node.add(I.node); }
		if (HOME[what]) { node.add(home(S, what, tone)); GARDEN[what](Place(S, b), C, S, die); } else THING[what](Place(S, b), C, S, die, I);
		node.add(b.done(what)); lit = b.lit.done('lit'); if (lit.children.length) { lit.traverse(function (m) { if (m.isMesh) { m.material = S.skins[1]; m.castShadow = m.receiveShadow = false; } }); node.add(lit); } node.updateMatrixWorld(true); box = new T.Box3().setFromObject(node);
		return { node: node, top: box.max.y, low: box.min.y, hook: I ? [0, -DEEP + 0.04, 0] : [0, -0.5, 0], what: what };
	};
	Models.debt.all = ['house', 'flats', 'frame', 'tower', 'car', 'van', 'door', 'letter', 'phone', 'raft', 'parcel'];
})();
