/* MA-505, option d2: what stands on the island. Each thing is MA-503's own picture of that very type (../MA-503/things), so the home is the house its twin shows as an asset, and the loan paper, the car and the
   card are the ones pressed on Debts; here is only what stands round it and how it tells the time.
   Stands.get(what)(Q) -> { set(x), faces() }    Q = { T, S, C, G, o, d, letters(go), face(name) }; Q.G.hub is the plot, which does not turn with the months */
(function () {
	'use strict';
	var B = window.Bits, PI = Math.PI, TAU = PI * 2, HUB = 3.72, FOOT = 0.1, clamp = B.clamp, mix = B.mix, soft = B.soft, all = (window.Stands = new Map());

	/* a picture's own maker draws into a pile that hands each solid on, by where it is, to the pile of its part: so the lender's tag can come off its key */
	function pile(S) { var b = S.build(); b.lit = S.build(); return b; }
	function apart(S, where) {
		var at = new S.T.Vector3(), heaps = new Map(), s; function heap(k) { if (!heaps.has(k)) heaps.set(k, pile(S)); return heaps.get(k); }
		function way(lit) { return { add: function (g, o) { g.computeBoundingBox(); g.boundingBox.getCenter(at); var h = heap(where(at)); (lit ? h.lit : h).add(g, o); return this; } }; } s = way(false); s.lit = way(true); s.heaps = heaps; return s;
	}
	function group(Q, at, turn, k, into) { var g = new Q.T.Group(); g.position.set(at[0], at[1], at[2]); g.rotation.y = turn || 0; g.scale.setScalar(k || 1); (into || Q.G.hub).add(g); return g; }
	/* one picture, whole, on the plot */
	function stand(Q, type, o, at, turn, k) { var b = pile(Q.S), g = group(Q, at, turn, k); window.Things.pour(Q.S, b, type, o, {}); g.add(Q.G.dress(window.Things.done(Q.S, b, type), 'thing')); return g; }
	function put(Q, b, name, part, into) { var n = Q.G.dress(b.done(name), part); (into || Q.G.hub).add(n); return n; }
	function flags(p, C, list) { list.forEach(function (q, i) { p.add(new p.S.T.CylinderGeometry(0.27, 0.28, 0.05, 7), { at: [q[0], 0.02, q[1]], turn: [0, i * 1.7, 0], scale: [1.12, 1, 0.74], col: C.wash.clone().lerp(C.sand, (i % 3) * 0.16) }); }); }
	function flowers(Q, b, die, n, r0, r1, cols) { var i; for (i = 0; i < n; i++) { var a = die() * TAU, r = mix(r0, r1, die()); b.add(new Q.T.IcosahedronGeometry(0.07 + die() * 0.035, 0), { at: [Math.sin(a) * r, 0.14 + die() * 0.06, Math.cos(a) * r], col: cols[i % cols.length] }); } }

	/* ---------- the home, where its twin stands it and as large, and by its gate the lender's key with the lender's tag. The garden is as old as the payments are; on the last day the tag comes off ---------- */
	var HOME = { at: [-0.42, FOOT, -0.32], yaw: 0.34, k: 2.34 }, KEY = { at: [2.68, FOOT, 0.92], yaw: 0.16, k: 2.1 };
	/* where the tag hangs, for the page without 3D */
	window.Stands.tag = [KEY.at[0] + 0.46, 1.36, KEY.at[2] + 0.1];
	all.set('home', function (Q) {
		var S = Q.S, C = Q.C, G = Q.G, k = HOME.k / 0.94, sort = apart(S, function (c) { return c.x < 0.73 ? 'home' : c.z > 0.576 ? 'tag' : 'key'; }), die = S.dice('home'), home = group(Q, HOME.at, HOME.yaw, k), key = group(Q, KEY.at, KEY.yaw, KEY.k), tag = group(Q, [0, 0, 0], 0, 1, key);
		window.Things.pour(S, sort, 'mortgage', { variant: 'a', country: 'UK', bare: true }, {});
		function part(name, into, x, z) { if (!sort.heaps.has(name)) return; var n = G.dress(window.Things.done(S, sort.heaps.get(name), name), name === 'home' ? 'thing' : 'key'); n.position.set(x, 0, z); into.add(n); }
		part('home', home, 0.2102, 0); part('key', key, -0.9, -0.52); part('tag', tag, -0.9, -0.52); var grows = garden(Q, die);
		return { set: function (x) { var a = Q.d.fr, e = soft(a * 1.5), old = clamp(Q.o.age(x), 0, 1); tag.visible = e < 0.99; tag.position.set(e * 0.3, -e * 1.0, e * 0.24); tag.scale.setScalar(Math.max(0.01, 1 - e * e)); grows.forEach(function (g) { g.scale.setScalar(g.userData.k * mix(g.userData.from, 1, Math.pow(old, 0.7))); }); } };
	});
	function garden(Q, die) {
		var T = Q.T, C = Q.C, S = Q.S, list = [], r = HUB - 0.24, b = S.build(), p = B.Place(S, b).sub([0, FOOT, 0]), c = Math.cos(HOME.yaw), s = Math.sin(HOME.yaw), door = [HOME.at[0] + (0.2 * c + 0.9 * s) * HOME.k, HOME.at[2] + (0.9 * c - 0.2 * s) * HOME.k], i, way = [];
		function grow(name, at, k, from, make) { var h = S.build(), n; make(B.Place(S, h)); n = put(Q, h, name, 'rest'); n.position.set(at[0], FOOT, at[1]); n.userData.k = k; n.userData.from = from; list.push(n); }
		for (i = 0; i < 5; i++) way.push([mix(door[0], 0, soft(i / 4)) + (i % 2 ? 0.05 : -0.05), mix(door[1] + 0.35, HUB - 0.28, i / 4)]); flags(p, C, way);
		B.fence(p, C, r, 0.17, 1.0, 0.46); B.fence(p, C, r, -0.17, -1.5, 0.46); [-1, 1].forEach(function (q) { p.box(0.13, 0.66, 0.13, { at: [q * 0.36, 0, HUB - 0.32], col: C.wash }).box(0.18, 0.05, 0.18, { at: [q * 0.36, 0.66, HUB - 0.32], col: C.roof }); });
		p.box(0.07, 0.5, 0.07, { at: [0.72, 0, 3.0], col: C.line }).box(0.22, 0.13, 0.32, { at: [0.72, 0.5, 3.0], col: C.roof }).add(new T.CylinderGeometry(0.11, 0.11, 0.32, 10, 1, false, 0, PI).rotateZ(PI / 2).rotateY(PI / 2), { at: [0.72, 0.63, 3.0], col: C.roof }).box(0.02, 0.18, 0.03, { at: [0.85, 0.57, 2.93], col: C.gold }); put(Q, b, 'garden', 'rest');
		grow('apple tree', [-2.95, -0.9], 2.9, 0.36, function (a) { B.tree(a, C, die, 0.35, 13); }); grow('back tree', [1.95, -2.55], 3.3, 0.45, function (a) { B.tree(a, C, die, 0.7); }); grow('far tree', [-1.3, -3.0], 2.6, 0.45, function (a) { B.tree(a, C, die, 0.1); });
		[[-1.75, 2.25, 0.28], [-1.3, 2.55, 0.22], [1.6, 2.3, 0.25], [-3.1, 0.75, 0.3], [-3.15, 0.1, 0.24], [3.1, -0.5, 0.3]].forEach(function (q, j) { grow('bush ' + j, [q[0], q[1]], 1, 0.4, function (a) { B.bush(a, C, q[2], die); }); });
		return list;
	}

	/* ---------- the loan paper, signed, and its pen: large, because it is all there is. From it a short path goes to each of the three empty places ---------- */
	all.set('letter', function (Q) {
		var S = Q.S, C = Q.C, b = S.build(), p = B.Place(S, b).sub([0, FOOT, 0]), die = S.dice('letter'), i; stand(Q, 'personal_loan', { variant: 'a', country: 'IN' }, [-0.15, FOOT, -0.75], Q.o.yaw, 2.3);
		Q.o.sockets.forEach(function (s) { var l = []; for (i = 0; i < 3; i++) { var r = 1.7 + i * 0.72, a = s.a * (0.72 + i * 0.12); l.push([Math.sin(a) * r, Math.cos(a) * r]); } flags(p, C, l); });
		B.tree(p.sub([-2.75, 0, -1.55], 0, 2.5), C, die, 0.4, 9); B.tree(p.sub([2.9, 0, -1.3], 0, 1.7), C, die, 0.8); [[-3.0, 0.1, 0.32], [-2.5, -0.35, 0.24], [3.05, 0.15, 0.3], [1.9, 0.9, 0.22], [-0.4, 2.0, 0.2]].forEach(function (q) { B.bush(p.sub([q[0], 0, q[1]]), C, q[2], die); });
		flowers(Q, b, die, 22, 2.5, 3.5, [S.c('cream'), S.c('gold'), C.pale]); put(Q, b, 'round it', 'plot'); return {};
	});

	/* ---------- the car on its drive, a street lamp, flowers; and on the grass the chain that held it ---------- */
	all.set('car', function (Q) {
		var T = Q.T, S = Q.S, C = Q.C, b = S.build(), p = B.Place(S, b).sub([0, FOOT, 0]), die = S.dice('car'), i, z; stand(Q, 'car_loan', { variant: 'a', country: 'UK' }, [0.05, FOOT + 0.05, -0.35], Q.o.yaw, 2.72);
		/* the drive: two rows of flags under the wheels, grass between them */
		[-0.98, 0.98].forEach(function (x) { for (i = 0; i < 9; i++) { var u = -2.9 + i * 0.725, c = Math.cos(Q.o.yaw || 0), s = Math.sin(Q.o.yaw || 0); z = x; p.sub([0.05 + u * c + z * s, 0, -0.35 - u * s + z * c], Q.o.yaw || 0).box(0.68, 0.05, 0.62, { col: C.wash.clone().lerp(S.c('sand'), 0.2 + (i % 3) * 0.14), rough: 0.02 }); } });
		B.tree(p.sub([1.5, 0, -2.75], 0, 3.6), C, die, 0.5, 11); B.tree(p.sub([-2.1, 0, -2.5], 0, 2.5), C, die, 0.85); [[2.95, 1.35, 0.32], [2.5, 1.85, 0.22], [-3.15, 0.95, 0.26], [3.3, -1.0, 0.28]].forEach(function (q) { B.bush(p.sub([q[0], 0, q[1]]), C, q[2], die); });
		var l = p.sub([-3.05, 0, -0.95]); l.drum(0.17, 0.13, 0.18, { col: C.line, sides: 8 }).drum(0.06, 0.05, 3.1, { at: [0, 0.16, 0], col: C.line, sides: 6 }).bar([0, 3.12, 0], [0.62, 3.34, 0.1], 0.07, { col: C.line }).drum(0.24, 0.07, 0.18, { at: [0.62, 3.2, 0.1], col: C.line, sides: 8 }).ball(0.13, { at: [0.62, 3.2, 0.1], col: C.gold, glow: true });
		flowers(Q, b, die, 34, 2.9, 3.6, [S.c('cream'), S.c('gold'), S.c('c1', 'lit')]); put(Q, b, 'round it', 'plot');
		/* two loose turns and a tail */
		b = S.build(); p = B.Place(S, b); var coil = group(Q, [-1.15, 0.12, 2.5], 0, 1.25), n = 26, iron = S.c('ink').lerp(S.c('stone', 'lit'), S.night ? 0.6 : 0.24), link = new T.TorusGeometry(0.13, 0.045, 5, 9).applyMatrix4(new T.Matrix4().makeScale(1.55, 1, 1));
		for (i = 0; i < n; i++) { var f = i * 0.56, r = 0.62 - i * 0.008; p.add(link, { at: [i < 20 ? Math.sin(f) * r : 0.62 + (i - 20) * 0.27, 0.06 + (i < 20 ? Math.floor(i / 11) * 0.1 : 0) + (i % 2) * 0.03, i < 20 ? Math.cos(f) * r * 0.8 : 0.34 + Math.sin(i) * 0.1], turn: [i % 2 ? PI / 2 : 0.5, i < 20 ? f : 0.2 * Math.cos(i), 0], col: iron, soft: true }); } put(Q, b, 'coil', 'coil', coil);
		return { coil: coil, set: function () { var e = soft((Q.d.fr - 0.45) / 0.5); coil.visible = e > 0.01; coil.scale.setScalar(Math.max(0.01, e * 1.25)); coil.position.y = 0.12 + (1 - e) * 1.2; } };
	});

	/* ---------- the card: a slab of paper with a printed face on each side, in a stone foot ---------- */
	all.set('card', function (Q) {
		var T = Q.T, S = Q.S, C = Q.C, o = Q.o, W = 7.3, H = 4.6, r = 0.36, s = new T.Shape(), x = -W / 2, y = -H / 2, b = S.build(), p, node = new T.Group(), sides = [], die = S.dice('card'), i;
		s.moveTo(x + r, y); s.lineTo(x + W - r, y); s.quadraticCurveTo(x + W, y, x + W, y + r); s.lineTo(x + W, y + H - r); s.quadraticCurveTo(x + W, y + H, x + W - r, y + H); s.lineTo(x + r, y + H); s.quadraticCurveTo(x, y + H, x, y + H - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
		b.add(new T.ExtrudeGeometry(s, { depth: 0.14, bevelEnabled: true, bevelSize: 0.035, bevelThickness: 0.035, bevelSegments: 1, curveSegments: 6 }).translate(0, 0, -0.07), { col: S.c('cream') }); put(Q, b, 'card', 'thing', node);
		var geo = new T.ShapeGeometry(s, 6), uv = geo.attributes.uv, po = geo.attributes.position; for (i = 0; i < uv.count; i++) uv.setXY(i, (po.getX(i) + W / 2) / W, (po.getY(i) + H / 2) / H);
		[false, true].forEach(function (back) { var cv = document.createElement('canvas'), t, m; cv.width = 1168; cv.height = 736; t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; m = new T.Mesh(geo, new T.MeshLambertMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: S.night ? 0.42 : 0.24 })); m.position.z = back ? -0.108 : 0.108; m.rotation.y = back ? PI : 0; m.userData.part = 'thing'; m.receiveShadow = true; node.add(m); sides.push({ cv: cv, t: t, back: back, m: m }); });
		/* a band of light that crosses the face as it is turned */
		var gc = document.createElement('canvas'), gx = gc.getContext('2d'), gr; gc.width = 512; gc.height = 64; gr = gx.createLinearGradient(0, 0, 512, 0); [[0, 0], [0.42, 0], [0.49, 0.5], [0.52, 0.1], [0.55, 0.34], [0.6, 0], [1, 0]].forEach(function (q) { gr.addColorStop(q[0], 'rgba(255,255,255,' + q[1] + ')'); }); gx.fillStyle = gr; gx.fillRect(0, 0, 512, 64); var gt = new T.CanvasTexture(gc), shine = []; gt.matrixAutoUpdate = true; gt.rotation = -0.5; gt.center.set(0.5, 0.5);
		[1, -1].forEach(function (q) { var m = new T.Mesh(geo, new T.MeshBasicMaterial({ map: gt, transparent: true, opacity: 0.5, depthWrite: false })); m.position.z = q * 0.116; m.rotation.y = q < 0 ? PI : 0; m.userData.part = 'thing'; node.add(m); shine.push(m); });
		node.position.set(0, 0.52 + H / 2, 0); node.rotation.x = -0.05; Q.G.hub.add(node);
		b = S.build(); p = B.Place(S, b); [[3.9, 0.3, 1.5, 0.1], [3.3, 0.34, 1.05, 0.38]].forEach(function (q, k) { p.box(q[0], q[1], q[2], { at: [0, q[3], 0], col: k ? C.wash : C.stone, rough: 0.02 }); }); [[-2.75, 1.5, 0.34], [-2.2, 2.0, 0.24], [2.7, 1.6, 0.32], [3.15, 0.9, 0.24], [-3.0, -1.1, 0.36], [2.8, -1.6, 0.36]].forEach(function (q) { B.bush(p.sub([q[0], 0.1, q[1]]), C, q[2], die); });
		flowers(Q, b, die, 34, 2.5, 3.55, [S.c('cream'), S.c('gold'), S.c('c2', 'lit')]); put(Q, b, 'stand', 'plot');
		function faces() { sides.forEach(function (q) { var c = q.cv.getContext('2d'); if (q.back) o.back(c, q.cv.width, q.cv.height); else o.front(c, q.cv.width, q.cv.height); q.t.needsUpdate = true; }); } faces(); Q.letters(faces); Q.G.own = sides.map(function (q) { return q.m; }).concat(shine);
		return { node: node, faces: faces, set: function () { gt.offset.x = Math.sin(Q.d.turn()) * 1.1 + 0.34; } };
	});
})();
