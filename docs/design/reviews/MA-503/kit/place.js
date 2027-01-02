/* MA-503: how a thing is built, lifted unchanged from MA-496's 1d/things.js so that every picture is made of the same solids.
   Pic.Place(S, b, matrix) is a place to build in; Pic.Paint(S, tone) its colours; round, arc, strip outlines; tree, bush, lamp what stands round a thing. */
(function () {
	'use strict';
	var PI = Math.PI;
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
	window.Pic = { Place: Place, Paint: Paint, round: round, arc: arc, strip: strip, tree: tree, bush: bush, lamp: lamp };
})();
