/* MA-505, option d1: the thing the debt bought, on its own island, live. It draws ../MA-503's pictures (the same ones as on the Debts islands) in one canvas with a clear background, in 3a's light, and only when
   something about it moves. Until the 3D file is there, where there is no 3D, and under #flat, the same thing stands cut from paper (Paper, below): the page never waits. From ../MA-501/1a/thing.js.

   var t = Thing({ host, size, what: 'house' | 'car' | 'letter' | 'raft', tone, country, full, angle, pitch, onswap })
   t.node the box, to be moved by transform      t.ready(f)      t.hook { x, y } the rock's foot as shares of the box      t.turf where its ground is      t.turn(a) t.hour(0..1) t.again() after a change of light
   t.size(px) t.zoom(k) how much larger it is shown, for the pixels it is drawn with: never more than twice the screen's own. When frames come late it draws fewer, then no shadows, and sharpens when it rests */
(function () {
	'use strict';
	var K = window.K, Things = window.Things, Models = window.Models, root = document.documentElement, NS = 'http://www.w3.org/2000/svg', T = null, got = null, URL3 = window.THREE_URL || '../../MA-497/kit/vendor/three.module.min.js', PI = Math.PI;
	var TYPE = new Map([['house', 'mortgage'], ['car', 'car_loan'], ['letter', 'personal_loan'], ['raft', 'credit_card']]), BIG = new Map([['house', 1.42], ['car', 1.5], ['letter', 1.24]]);
	function three() { return got || (got = import(URL3).then(function (m) { T = m; return m; })); }
	function sv(n, at, kids) { var e = document.createElementNS(NS, n); Object.keys(at || {}).forEach(function (k) { e.setAttribute(k, at[k]); }); (kids || []).forEach(function (k) { e.appendChild(k); }); return e; }
	function night() { return root.classList.contains('t-dark'); }

	/* ---------- cut from paper: the same rock in flat facets in the kind's own colour, and MA-503's flat twin of the thing on it. 0,0 is the middle of the turf ---------- */
	function Paper(o) {
		var g = sv('g'), P = function (c, d) { g.appendChild(sv('path', { 'class': 'pp-' + c, d: d })); }, tone = o.tone === 'hero' ? 'navy' : o.tone, say = { country: o.country, full: o.full, size: 200, tone: tone }, t = Things.of(TYPE.get(o.what)), at;
		if (o.what === 'raft') { at = sv('g', { transform: 'translate(0 42) scale(2.16)' }); g.appendChild(at); raft(window.Flat.pen(at, tone, night(), false)); return sheet(g); }
		P('i0', 'M-100 6 L-84 34 L-52 48 L-30 78 L-6 96 L12 88 L40 58 L74 40 L100 6Z'); P('i1', 'M-100 6 L-84 34 L-52 48 L-22 40 L-6 60 L22 38 L56 46 L74 40 L100 6Z'); P('i2', 'M-100 6 L-84 34 L-60 22 L-40 30 L-14 18 L-50 8Z M100 6 L74 40 L52 24 L30 32 L8 18 L60 8Z'); P('i1', 'M-6 60 L12 88 L-6 96 L-30 78Z');
		P('i3', 'M-102 0 L-78 -14 L-30 -22 L28 -22 L80 -14 L102 0 L96 10 L70 17 L52 13 L30 22 L6 17 L-20 23 L-48 14 L-74 17 L-96 10Z');
		if (o.what === 'car') { P('i2', 'M-99 -2 L-70 -11 H70 L99 -2 L72 9 L20 13 H-22 L-72 9Z'); g.appendChild(sv('path', { 'class': 'pp-line', d: 'M-82 6 Q0 14 82 6', 'stroke-dasharray': '9 7' })); } else { P('i4', 'M-94 -1 L-72 -12 L-28 -19 L26 -19 L74 -12 L94 -1 L66 9 L20 14 L-26 14 L-68 8Z'); P('i3', 'M-12 2 H14 L26 15 H-20Z'); }
		function tree(x, y, s) { g.appendChild(sv('g', { transform: 'translate(' + x + ' ' + y + ') scale(' + s + ')' }, [['i0', 'M-2.500 0 L-2 -20 H2 L3 0Z'], ['i1', 'M-17 -26 L-13 -44 L0 -52 L13 -45 L18 -28 L8 -16 L-9 -16Z'], ['i2', 'M-17 -26 L-13 -44 L0 -52 L-2 -34Z'], ['i0', 'M18 -28 L8 -16 L-9 -16 L3 -26Z']].map(function (p) { return sv('path', { 'class': 'pp-' + p[0], d: p[1] }); }))); }
		tree(-84, -4, 1.05); if (o.what !== 'house') tree(86, -5, 0.8); at = sv('g', { transform: 'translate(' + (o.what === 'car' ? '0 3' : o.what === 'letter' ? '2 7' : '4 5') + ') scale(' + BIG.get(o.what) + ')' }); g.appendChild(at); if (t && t.flat) t.flat(window.Flat.pen(at, tone, night(), false), say); return sheet(g);
	}
	function sheet(g) { return sv('svg', { viewBox: '-120 -140 240 240', 'class': 'pp', 'aria-hidden': 'true' }, [g]); }
	/* the raft the card stands on, flat: the same corners as the solid one in ../MA-503/isles/debts.js */
	function raft(f) {
		var wood = f.night ? f.mix('cream', 'c4', 0.5) : f.mix('sand', 'c4', 0.3), wet = f.mix(wood, 'ink', f.night ? 0.35 : 0.3), lit = f.mix(wood, 'white', f.night ? 0.2 : 0.3), card = Things.card, i;
		card.eye(f, -0.26, 0.2, function (p) {
			for (i = 0; i < 6; i++) { var z = -1.3 + i * 0.52, x = 2.5 - (i * 7 % 3) * 0.08; p.line(i % 2 ? wood : f.mix(wood, wet, 0.4), [[-x, -0.27, z], [x, -0.27, z]], 12.4); p.line(lit, [[-x + 0.1, -0.12, z], [x - 0.1, -0.12, z]], 2.4); }
			[-1.75, 1.75].forEach(function (q) { p.line(wet, [[q, 0.05, -1.5], [q, 0.05, 1.5]], 6); }); [-1.35, 1.55].forEach(function (q) { p.box(wet, q, 0.05, 0.3, 0.3, -0.25, 0.2, wet); }); card.flat(p.sub([0.14, 0.2, -0.1], [-0.12, 0, 0.055]), f); [-1.35, 1.55].forEach(function (q) { p.box(wood, q, 0.02, 0.34, 0.36, 0.3, 0.2, wet, lit); });
			var m = p.sub([-2.28, -0.55, 0.72], [0, 0, 0.05]); m.rod(wet, wood, 0, 2.3, 0.2, 0.18).rod(f.mix('gold', 'white', 0.3), null, 2.28, 2.58, 0.15, 0.15).rod('c1', null, 2.56, 2.8, 0.29, 0.08); [1.62, 1.76, 1.9].forEach(function (y) { m.line('white', [[-0.2, y, 0.1], [0.2, y, 0.1]], 2); }); p.line('white', [[-2.2, 1.18, 0.86], [-1.9, 0.62, 1.05], [-1.55, 0.3, 1.0], [-1.2, 0.16, 0.8]], 1.8);
		});
	}

	window.Thing = function (o) {
		var box = document.createElement('div'), flat = K.flat(), w = null, ang = o.angle || 0, hr = 0, px = o.size, dirty = false, told = [], isReady = false, t, gone = false, frame = null, ren = null, paperNow = null, live = false, zoom = 1, level = 0, slow = 16, many = 0, was = 0, resting = 0, wide = 0;
		box.className = 'thing'; box.style.width = box.style.height = px + 'px'; o.host.appendChild(box);
		function up() { if (isReady) return; isReady = true; told.splice(0).forEach(function (f) { f(); }); }
		function paper() { var n = Paper(o); if (paperNow) paperNow.replaceWith(n); else box.appendChild(n); paperNow = n; if (!frame) { t.hook.x = o.what === 'raft' ? 0.5 : 0.475; t.hook.y = o.what === 'raft' ? 0.86 : 0.98; t.turf = o.what === 'raft' ? 0.69 : 0.585; } }
		function giveUp() { flat = true; if (ren) { ren.domElement.remove(); frame = null; } paper(); up(); if (live && o.onswap) o.onswap(); }
		function setup() {
			ren = new T.WebGLRenderer({ antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: 'high-performance' }); ren.setClearColor(0x000000, 0); ren.setPixelRatio(1); ren.shadowMap.enabled = true; ren.shadowMap.type = T.PCFShadowMap; ren.shadowMap.autoUpdate = false;
			var cv = ren.domElement; cv.setAttribute('aria-hidden', 'true'); cv.style.cssText = 'position:absolute;inset:0;display:block;width:100%;height:100%'; cv.addEventListener('webglcontextlost', function (e) { e.preventDefault(); if (!gone) giveUp(); }); make(); paint(0); box.appendChild(cv);
			if (paperNow) { var old = paperNow; paperNow = null; if (K.reduced()) old.remove(); else { K.play(cv, [{ opacity: 0 }, { opacity: 1 }], 220); setTimeout(function () { old.remove(); }, 220); } } up(); if (o.onswap) o.onswap();
		}
		/* the pixels it is drawn with: twice the screen's at most; fewer while it moves and frames come late */
		function sized(sharp) { var n = Math.round(px * Math.min(2, window.devicePixelRatio || 1) * zoom * (sharp ? 1 : [1, 0.75, 0.5, 0.5][level])); n = Math.max(64, Math.min(1400, n)); if (n !== wide) { wide = n; ren.setSize(n, n, false); } }
		function free(node) { if (node) node.traverse(function (m) { if (m.geometry) m.geometry.dispose(); }); }
		function make() {
			if (w) { free(w.scene); w.S.free(); } w = { dark: night(), S: window.Stuff(T, night()), scene: new T.Scene(), turn: new T.Group() }; w.scene.add(w.turn); w.lit = w.S.light(w.scene, 6); w.out = Models.debt(w.S, { what: o.what, tone: o.tone, country: o.country, full: o.full }); w.turn.add(w.out.node); if (!frame) look();
			var h = w.out.hook || [0, w.out.low, 0], v = new T.Vector3(h[0], h[1], h[2]); w.turn.rotation.y = ang; w.turn.updateMatrixWorld(true); w.turn.localToWorld(v); v.project(frame.cam); t.hook.x = (v.x + 1) / 2; t.hook.y = (1 - v.y) / 2; v.set(0, 0, 0); w.turn.localToWorld(v); v.project(frame.cam); t.turf = (1 - v.y) / 2;
		}
		/* the picture's frame: the thing fills the box, whichever way it turns a little */
		function look() {
			var b = new T.Box3().setFromObject(w.out.node), mid = b.getCenter(new T.Vector3()), v = new T.Vector3(), L = o.lens || 18, cam = new T.PerspectiveCamera(L, 1, 0.5, 200), r = b.getSize(new T.Vector3()).length() / 2, d = r / Math.sin(L / 2 * PI / 180), p = o.pitch == null ? 0.3 : o.pitch, lo = [9, 9], hi = [-9, -9];
			cam.position.set(0, mid.y + Math.sin(p) * d, Math.cos(p) * d); cam.lookAt(0, mid.y, 0); cam.updateMatrixWorld(true);
			[-0.22, 0, 0.22].forEach(function (a) { w.turn.rotation.y = ang + a; w.turn.updateMatrixWorld(true); w.out.node.traverse(function (m) { var q = m.geometry && m.geometry.attributes.position, i; if (!q || m.userData.loose) return; for (i = 0; i < q.count; i += 3) { v.fromBufferAttribute(q, i).applyMatrix4(m.matrixWorld).project(cam); lo[0] = Math.min(lo[0], v.x); hi[0] = Math.max(hi[0], v.x); lo[1] = Math.min(lo[1], v.y); hi[1] = Math.max(hi[1], v.y); } }); });
			var s = Math.max(hi[0] - lo[0], hi[1] - lo[1]) / 2 * 1.03; cam.setViewOffset(1000, 1000, ((lo[0] + hi[0]) / 2 + 1 - s) * 500, (1 - (lo[1] + hi[1]) / 2 - s) * 500, s * 1000, s * 1000); frame = { cam: cam, mid: mid, r: r };
		}
		function paint(now, sharp) {
			if (w.dark !== night()) make(); w.turn.rotation.y = ang; if (w.out.tick) w.out.tick(hr); w.lit.set(hr, frame.mid); sized(sharp || !level); if (w.lit.sun) w.lit.sun.castShadow = !!sharp || level < 3; ren.shadowMap.needsUpdate = true; ren.render(w.scene, frame.cam); t.frames++;
			if (!now || sharp) return; var gap = now - was; was = now; if (gap < 250) { slow = slow * 0.8 + gap * 0.2; if (++many > 6 && slow > 25 && level < 3) { level++; many = 0; slow = 16; } } else many = 0; clearTimeout(resting); if (level) resting = setTimeout(function () { if (!gone && !flat && !dirty) paint(0, true); }, 160);
		}
		function draw(now) { dirty = false; if (gone) return; if (flat || !w) { if (paperNow) paper(); return; } paint(now); }
		function ask() { if (dirty || gone) return; dirty = true; requestAnimationFrame(draw); }
		t = {
			node: box, hook: { x: 0.5, y: 0.96 }, turf: 0.5, frames: 0, ready: function (f) { if (isReady) f(); else told.push(f); }, turn: function (a) { if (Math.abs(a - ang) > 0.002) { ang = a; if (w && !flat) ask(); } }, hour: function (h) { if (Math.abs(h - hr) > 0.004) { hr = h; if (w && !flat) ask(); } },
			again: ask, size: function (n) { if (n === px) return; px = n; box.style.width = box.style.height = n + 'px'; if (w) ask(); }, zoom: function (k) { if (k !== zoom) { zoom = k; if (w) ask(); } }, off: function () { gone = true; clearTimeout(resting); if (w) { free(w.scene); w.S.free(); w = null; } if (ren) { ren.dispose(); ren = null; } }, get level() { return level; }, get flat() { return flat || !w; }
		};
		addEventListener('hashchange', function () { if (!gone) ask(); });
		if (flat) giveUp(); else {
			three().then(function () { if (!gone) try { setup(); } catch (e) { if (window.console) console.warn('Thing: 3D gave way, the paper one takes over', e); giveUp(); } }, giveUp);
			/* after a moment the paper one stands there, and gives its place up when the other comes */
			setTimeout(function () { if (!isReady) { paper(); up(); } }, 600);
		}
		live = true; return t;
	};
	window.Thing.paper = Paper;
})();
