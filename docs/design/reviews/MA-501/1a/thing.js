/* MA-501, option 1a: the thing you own, on its own small island, live. Thing(o) draws MA-503's picture of that very type (the one he pressed on the Assets island) in one canvas with a clear
   background, in 3a's light. It draws only when something about it moves. Until the 3D file is there, where there is no 3D, and under #flat, the same thing stands cut from paper (Paper, below).

   var t = Thing({ host, size, type: 'house', tone: 'c1', ground: 'garden' | 'vault' | 'market' | 'street', facts: { country, full, up, n, lock, hidden }, wide, angle, pitch })
   t.node the box, to be moved by transform      t.ready(f)      t.hook { x, y } the rock's foot as shares of the box
   t.turn(a) t.hour(0..1)      t.grow(k) the thing's own size, 1 as it stands today      t.set({ full, t, ... }) what the record says now: the thing alone is built anew, its island stays
   t.size(px) t.zoom(k) how much larger it is shown, for the pixels it is drawn with: never more than twice the screen's own. When frames come late it draws fewer, then no shadows, and sharpens when it rests */
(function () {
	'use strict';
	var K = window.K, Things = window.Things, Pic = window.Pic, Models = window.Models, root = document.documentElement, NS = 'http://www.w3.org/2000/svg', T = null, got = null, URL3 = window.THREE_URL || '../../MA-497/kit/vendor/three.module.min.js', PI = Math.PI;
	function three() { return got || (got = import(URL3).then(function (m) { T = m; return m; })); }
	function sv(n, at, kids) { var e = document.createElementNS(NS, n); Object.keys(at || {}).forEach(function (k) { e.setAttribute(k, at[k]); }); (kids || []).forEach(function (k) { e.appendChild(k); }); return e; }
	function night() { return root.classList.contains('t-dark'); }

	/* ---------- the ground each of them stands on: p a place to build in, g the thing's width, depth and height there, R the island's half. Gives back how high the thing's foot is ---------- */
	function setts(p, col, kerb, w, d, z, y) { var c = Math.min(w, d) * 0.24, pts = [[-w, -d + c], [-w + c, -d], [w - c, -d], [w, -d + c], [w, d - c], [w - c, d], [-w + c, d], [-w, d - c]]; function at(k) { return pts.map(function (q) { return [q[0] * k, z + q[1] * k]; }); } p.lay(at(1), y * 0.6, { col: kerb }); p.lay(at(0.95), y, { col: col }); }
	function post(p, C, x, z, h, col) { p.drum(0.09, 0.07, 0.07, { at: [x, 0, z], col: C.line, sides: 8 }).drum(0.045, 0.04, h, { at: [x, 0, z], col: col, sides: 7 }).ball(0.085, { at: [x, h + 0.05, z], col: col, fine: 1 }); }
	function bench(p, C, x, z, turn) { var q = p.sub([x, 0, z], turn, 0.6); q.box(1.3, 0.08, 0.36, { at: [0, 0.3, 0], col: C.tone, top: C.lit }).box(1.3, 0.28, 0.06, { at: [0, 0.46, -0.18], turn: [-0.16, 0, 0], col: C.tone, top: C.lit }); [-0.5, 0.5].forEach(function (s) { q.box(0.09, 0.3, 0.34, { at: [s, 0, 0], col: C.line }); }); }
	function crate(p, C, x, z, y, k, turn, full) { var q = p.sub([x, y, z], turn, k); q.box(0.5, 0.3, 0.38, { col: C.wall, top: C.white }).box(0.53, 0.06, 0.41, { at: [0, 0.05, 0], col: C.pale }).box(0.53, 0.06, 0.41, { at: [0, 0.2, 0], col: C.pale }); if (full) [[-0.14, 0], [0.02, 0.06], [0.15, -0.04], [0, -0.1]].forEach(function (c, i) { q.ball(0.095, { at: [c[0], 0.33, c[1]], col: i % 2 ? C.gold : full, fine: 0 }); }); }
	var GROUND = new Map([
		['garden', function (p, C, S, die, g, R) {
			Pic.tree(p.sub([-R * 0.72, 0, -R * 0.34]), C, 2.7, die, 0.25); Pic.tree(p.sub([R * 0.74, 0, -R * 0.36]), C, 2.1, die, 0.5); [[-0.74, 0.3, 0.25], [-0.6, 0.47, 0.2], [0.78, 0.2, 0.26], [0.66, 0.42, 0.18]].forEach(function (q) { Pic.bush(p, C, q[0] * R, q[1] * R, q[2], die); }); return 0;
		}],
		['vault', function (p, C, S, die, g, R) {
			var stone = S.c('sand', 'pale'), kerb = C.wall; p.drum(R * 0.8, R * 0.79, 0.12, { col: kerb, sides: 26 }).drum(R * 0.755, R * 0.755, 0.15, { col: stone, sides: 26 }).drum(R * 0.56, R * 0.55, 0.32, { col: kerb.clone().lerp(stone, 0.5), top: kerb, sides: 22 }).drum(R * 0.52, R * 0.52, 0.345, { col: C.pale, sides: 22 });
			/* a rope on gold posts round the front, as in front of a strongroom */
			var q = p.sub([0, 0.14, 0]), a = [-1.25, -0.86, -0.46, 0.46, 0.86, 1.25].map(function (t) { return [Math.sin(t) * R * 0.68, Math.cos(t) * R * 0.68]; }); a.forEach(function (c) { post(q, C, c[0], c[1], 0.62, C.gold); }); [[0, 1], [1, 2], [3, 4], [4, 5]].forEach(function (k) { var b = a[k[0]], e = a[k[1]], m = [(b[0] + e[0]) / 2, (b[1] + e[1]) / 2]; q.bar([b[0], 0.58, b[1]], [m[0], 0.4, m[1]], 0.07, { col: C.tone }).bar([m[0], 0.4, m[1]], [e[0], 0.58, e[1]], 0.07, { col: C.tone }); });
			[[-0.72, -0.34, 0.34], [0.74, -0.3, 0.3], [-0.52, -0.62, 0.24], [0.5, -0.64, 0.26]].forEach(function (c) { Pic.bush(p, C, c[0] * R, c[1] * R, c[2], die); }); return 0.345;
		}],
		['market', function (p, C, S, die, g, R) {
			setts(p, S.c('sand', 'pale'), C.wall, R * 0.79, R * 0.6, R * 0.06, 0.1); var z = R * 0.5; Pic.lamp(p, C, -R * 0.7, R * 0.34, 1.35, 0); Pic.lamp(p, C, R * 0.7, R * 0.34, 1.35, PI); Pic.tree(p.sub([-R * 0.7, 0, -R * 0.42]), C, 1.9, die, 0.4); Pic.tree(p.sub([R * 0.72, 0, -R * 0.4]), C, 1.5, die, 0.55); bench(p, C, -R * 0.36, z + 0.1, 0.25); crate(p, C, R * 0.4, z, 0.1, 0.85, -0.3, C.paint); crate(p, C, R * 0.53, z + 0.06, 0.1, 0.8, 0.35, C.tone); crate(p, C, R * 0.46, z - 0.02, 0.36, 0.72, 0.1, C.paint); return 0.1;
		}],
		['street', function (p, C, S, die, g, R) {
			var z = R * 0.56; setts(p, S.c('sand', 'pale'), C.wall, R * 0.78, R * 0.6, R * 0.04, 0.12); p.lay([[-0.5, z], [0.5, z], [0.62, R * 0.88], [-0.62, R * 0.88]], 0.06, { col: S.c('sand', 'pale') }); Pic.lamp(p, C, -R * 0.7, R * 0.42, 1.5, 0); Pic.lamp(p, C, R * 0.7, R * 0.42, 1.5, PI); bench(p, C, R * 0.42, z + 0.12, -0.22); Pic.tree(p.sub([-R * 0.72, 0, -R * 0.3]), C, 2.1, die, 0.35); Pic.tree(p.sub([R * 0.74, 0, -R * 0.28]), C, 1.8, die, 0.5); [[-0.42, 0.62, 0.2], [-0.56, 0.58, 0.16]].forEach(function (q) { Pic.bush(p, C, q[0] * R, q[1] * R, q[2], die); }); return 0.12;
		}]
	]);

	/* the model: an island that stays, and the thing on it, which is built anew when the record says something else */
	function model(S, o, facts) {
		var R = 3, X = S.T, tone = o.tone, I = Models.isle(S, { tone: tone, r: R, seed: 'own ' + o.type, bare: true }), h = I.hooks[0], d = I.depth, node = new X.Group(), body = new X.Group(), b = S.build(), g = Things.size(S, o.type, { country: facts.country, variant: facts.variant, full: facts.full == null ? undefined : 0.5, lock: facts.lock, n: facts.n, up: facts.up }), k = Math.min(R * o.wide / (g.x1 - g.x0), R * (o.high || 1.6) / g.h);
		/* leaned so that its root is right under the middle: a chain hangs true while it turns */
		I.node.matrixAutoUpdate = false; I.node.matrix.set(1, h[0] / d, 0, 0, 0, 0.86, 0, 0, 0, h[2] / d, 1, 0, 0, 0, 0, 1); node.add(I.node);
		var foot = GROUND.get(o.ground)(Pic.Place(S, b), Pic.Paint(S, tone), S, S.dice('ground ' + o.type), { w: g.w * k, d: g.d * k, h: g.h * k }, R), base = b.done('ground'); node.add(base); node.add(body); body.position.set(0, foot, -R * 0.1);
		function put(f) { body.children.slice().forEach(function (c) { c.traverse(function (m) { if (m.geometry) m.geometry.dispose(); }); body.remove(c); }); var t = S.build(); Things.pour(S, t, o.type, f, { at: [-(g.x0 + g.x1) / 2 * k, 0, -(g.z0 + g.z1) / 2 * k], k: k }); body.add(Things.done(S, t, o.type)); }
		put(facts); return { node: node, body: body, put: put, hook: [0, -d * 0.86 + 0.05, 0] };
	}

	/* ---------- cut from paper: the same rock in flat facets in the kind's own colour, and MA-503's flat twin of the thing on it. 0,0 is the middle of the turf ---------- */
	function Paper(o, facts, grow) {
		var g = sv('g'), P = function (c, d) { g.appendChild(sv('path', { 'class': 'pp-' + c, d: d })); };
		P('i0', 'M-100 6 L-84 34 L-52 48 L-30 78 L-6 96 L12 88 L40 58 L74 40 L100 6Z'); P('i1', 'M-100 6 L-84 34 L-52 48 L-22 40 L-6 60 L22 38 L56 46 L74 40 L100 6Z'); P('i2', 'M-100 6 L-84 34 L-60 22 L-40 30 L-14 18 L-50 8Z M100 6 L74 40 L52 24 L30 32 L8 18 L60 8Z'); P('i1', 'M-6 60 L12 88 L-6 96 L-30 78Z');
		P('i3', 'M-102 0 L-78 -14 L-30 -22 L28 -22 L80 -14 L102 0 L96 10 L70 17 L52 13 L30 22 L6 17 L-20 23 L-48 14 L-74 17 L-96 10Z'); P('i4', 'M-94 -1 L-72 -12 L-28 -19 L26 -19 L74 -12 L94 -1 L66 9 L20 14 L-26 14 L-68 8Z');
		if (o.ground !== 'garden') { P('st', 'M-74 -3 L-52 -12 H52 L74 -3 L52 8 H-52Z'); P('sl', 'M-74 -3 L-52 8 H52 L74 -3 V0 L52 11 H-52 L-74 0Z'); } else P('st', 'M-8 2 H10 L18 14 H-12Z');
		function tree(x, y, s) { g.appendChild(sv('g', { transform: 'translate(' + x + ' ' + y + ') scale(' + s + ')' }, [['i0', 'M-2.500 0 L-2 -20 H2 L3 0Z'], ['i1', 'M-17 -26 L-13 -44 L0 -52 L13 -45 L18 -28 L8 -16 L-9 -16Z'], ['i2', 'M-17 -26 L-13 -44 L0 -52 L-2 -34Z'], ['i0', 'M18 -28 L8 -16 L-9 -16 L3 -26Z']].map(function (p) { return sv('path', { 'class': 'pp-' + p[0], d: p[1] }); }))); }
		tree(-84, -4, 0.9); tree(85, -5, 0.78); var t = Things.of(o.type, facts.variant), k = (o.flat || 1.3) * (grow == null ? 1 : grow), at = sv('g', { transform: 'translate(0 3) scale(' + k.toFixed(3) + ')' }); g.appendChild(at); if (t && t.flat) t.flat(window.Flat.pen(at, o.tone, night(), false), Object.assign({ size: 200 }, facts));
		return sv('svg', { viewBox: '-120 -140 240 240', 'class': 'pp', 'aria-hidden': 'true' }, [g]);
	}

	window.Thing = function (o) {
		var box = document.createElement('div'), flat = K.flat(), w = null, ang = o.angle || 0, hr = 0, big = 1, px = o.size, facts = Object.assign({}, o.facts), dirty = false, stale = false, told = [], isReady = false, t, gone = false, frame = null, ren = null, sheet = null, zoom = 1, level = 0, slow = 16, many = 0, was = 0, resting = 0, wide = 0;
		box.className = 'thing'; box.style.width = box.style.height = px + 'px'; o.host.appendChild(box);
		function up() { if (isReady) return; isReady = true; told.splice(0).forEach(function (f) { f(); }); }
		function paper() { var n = Paper(o, facts, big); if (sheet) sheet.replaceWith(n); else box.appendChild(n); sheet = n; if (!frame) { t.hook.x = 0.475; t.hook.y = 0.98; t.turf = 0.58; } }
		function giveUp() { flat = true; if (ren) { ren.domElement.remove(); frame = null; } paper(); up(); }
		function setup() {
			ren = new T.WebGLRenderer({ antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: 'high-performance' }); ren.setClearColor(0x000000, 0); ren.setPixelRatio(1); ren.shadowMap.enabled = true; ren.shadowMap.type = T.PCFShadowMap; ren.shadowMap.autoUpdate = false;
			var cv = ren.domElement; cv.setAttribute('aria-hidden', 'true'); cv.style.cssText = 'position:absolute;inset:0;display:block;width:100%;height:100%'; cv.addEventListener('webglcontextlost', function (e) { e.preventDefault(); if (!gone) giveUp(); }); make(); paint(0); box.appendChild(cv);
			if (sheet) { var old = sheet; sheet = null; if (K.reduced()) old.remove(); else { K.play(cv, [{ opacity: 0 }, { opacity: 1 }], 220); setTimeout(function () { old.remove(); }, 220); } } up(); if (o.onswap) o.onswap();
		}
		/* the pixels it is drawn with: twice the screen's at most; fewer while it moves and frames come late */
		function sized(sharp) { var n = Math.round(px * Math.min(2, window.devicePixelRatio || 1) * zoom * (sharp ? 1 : [1, 0.75, 0.5, 0.5][level])); n = Math.max(64, Math.min(1400, n)); if (n !== wide) { wide = n; ren.setSize(n, n, false); } }
		function free(node) { if (node) node.traverse(function (m) { if (m.geometry) m.geometry.dispose(); }); }
		function make() {
			if (w) { free(w.scene); w.S.free(); } w = { dark: night(), S: window.Stuff(T, night()), scene: new T.Scene(), turn: new T.Group() }; w.scene.add(w.turn); w.lit = w.S.light(w.scene, 6); w.out = model(w.S, o, facts); w.turn.add(w.out.node); stale = false; if (!frame) look(); var v = new T.Vector3(w.out.hook[0], w.out.hook[1], w.out.hook[2]); w.turn.rotation.y = ang; w.turn.updateMatrixWorld(true); w.turn.localToWorld(v); v.project(frame.cam); t.hook.x = (v.x + 1) / 2; t.hook.y = (1 - v.y) / 2; v.set(0, 0, 0); w.turn.localToWorld(v); v.project(frame.cam); t.turf = (1 - v.y) / 2;
		}
		/* the picture's frame: the thing as it stands today fills the box, whichever way it turns a little */
		function look() {
			var b = new T.Box3().setFromObject(w.out.node), mid = b.getCenter(new T.Vector3()), v = new T.Vector3(), L = o.lens || 18, cam = new T.PerspectiveCamera(L, 1, 0.5, 200), r = b.getSize(new T.Vector3()).length() / 2, d = r / Math.sin(L / 2 * PI / 180), p = o.pitch == null ? 0.3 : o.pitch, lo = [9, 9], hi = [-9, -9];
			cam.position.set(0, mid.y + Math.sin(p) * d, Math.cos(p) * d); cam.lookAt(0, mid.y, 0); cam.updateMatrixWorld(true);
			[-0.22, 0, 0.22].forEach(function (a) { w.turn.rotation.y = ang + a; w.turn.updateMatrixWorld(true); w.out.node.traverse(function (m) { var q = m.geometry && m.geometry.attributes.position, i; if (!q) return; for (i = 0; i < q.count; i += 3) { v.fromBufferAttribute(q, i).applyMatrix4(m.matrixWorld).project(cam); lo[0] = Math.min(lo[0], v.x); hi[0] = Math.max(hi[0], v.x); lo[1] = Math.min(lo[1], v.y); hi[1] = Math.max(hi[1], v.y); } }); });
			var s = Math.max(hi[0] - lo[0], hi[1] - lo[1]) / 2 * 1.03; cam.setViewOffset(1000, 1000, ((lo[0] + hi[0]) / 2 + 1 - s) * 500, (1 - (lo[1] + hi[1]) / 2 - s) * 500, s * 1000, s * 1000); frame = { cam: cam, mid: mid, r: r };
		}
		function paint(now, sharp) {
			if (w.dark !== night()) make(); if (stale) { stale = false; w.out.put(facts); } w.out.body.scale.setScalar(big); w.turn.rotation.y = ang; w.lit.set(hr, frame.mid); sized(sharp || !level); w.lit.sun.castShadow = sharp || level < 3; ren.shadowMap.needsUpdate = true; ren.render(w.scene, frame.cam); t.frames++;
			if (!now || sharp) return; var gap = now - was; was = now; if (gap < 250) { slow = slow * 0.8 + gap * 0.2; if (++many > 6 && slow > 25 && level < 3) { level++; many = 0; slow = 16; } } else many = 0; clearTimeout(resting); if (level) resting = setTimeout(function () { if (!gone && !flat && !dirty) paint(0, true); }, 160);
		}
		function draw(now) { dirty = false; if (gone) return; if (flat || !w) { if (stale || sheet) { stale = false; paper(); } return; } paint(now); }
		function ask() { if (dirty || gone) return; dirty = true; requestAnimationFrame(draw); }
		t = {
			node: box, hook: { x: 0.5, y: 0.96 }, turf: 0.5, frames: 0, ready: function (f) { if (isReady) f(); else told.push(f); },
			turn: function (a) { if (Math.abs(a - ang) > 0.002) { ang = a; if (w) ask(); } }, hour: function (h) { if (Math.abs(h - hr) > 0.004) { hr = h; if (w) ask(); } }, grow: function (k) { if (Math.abs(k - big) > 0.002) { big = k; ask(); } },
			set: function (f) { var k, was_ = false; for (k in f) if (facts[k] !== f[k]) { facts[k] = f[k]; was_ = true; } if (was_) { stale = true; ask(); } },
			size: function (n) { if (n === px) return; px = n; box.style.width = box.style.height = n + 'px'; if (w) ask(); }, zoom: function (k) { if (k !== zoom) { zoom = k; if (w) ask(); } }, draw: ask, get level() { return level; }, get flat() { return flat || !w; }
		};
		addEventListener('hashchange', function () { if (!gone) ask(); });
		if (flat) giveUp(); else {
			three().then(function () { if (!gone) try { setup(); } catch (e) { if (window.console) console.warn('Thing: 3D gave way, the paper one takes over', e); giveUp(); } }, giveUp);
			/* the page never waits for the 3D file: after a moment the paper one stands there, and gives its place up when the other comes */
			setTimeout(function () { if (!isReady) { paper(); up(); } }, 600);
		}
		return t;
	};
	window.Thing.paper = Paper;
})();
