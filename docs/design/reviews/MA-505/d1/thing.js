/* MA-501, option 1a: the thing you own, on its own island, live. Thing(o) draws one of ../MA-497/3a's models (or 1d's house) in one canvas with a clear background, in 3a's light.
   It draws only when something about it moves; where there is no 3D (or under #flat) the same thing is cut from paper (Paper, below).

   var t = Thing({ host, size, make(S, still) -> a model of Models.*, flat: 'house' | 'jar' | 'tree' | 'boat', tone, angle, pitch, room })
   t.turn(a) t.hour(0..1) t.again() builds the model anew (make is asked again; the picture's frame stays the first one's) t.size(px) t.hook { x, y } the rock's foot as shares of the box
   t.node the box, to be moved by transform t.ready(f) t.night(on)      make may give .tick(hour) for what changes without building again */
(function () {
	'use strict';
	var K = window.K, root = document.documentElement, NS = 'http://www.w3.org/2000/svg', T = null, got = null, URL3 = window.THREE_URL || '../../MA-497/kit/vendor/three.module.min.js';
	function three() { return got || (got = import(URL3).then(function (m) { T = m; return m; })); }
	function sv(n, at, kids) { var e = document.createElementNS(NS, n); Object.keys(at || {}).forEach(function (k) { e.setAttribute(k, at[k]); }); (kids || []).forEach(function (k) { e.appendChild(k); }); return e; }

	/* ---------- cut from paper: the same thing in flat facets, for a screen without 3D. 0,0 is the middle of the turf; q: i0 deep to i4 pale, as fills in the kind's own colour ---------- */
	function Paper(what, more) {
		var g = sv('g'), P = function (c, d) { var n = sv('path', { 'class': 'pp-' + c, d: d }); g.appendChild(n); return n; }, tree = function (x, y, s) { var t = sv('g', { transform: 'translate(' + x + ' ' + y + ') scale(' + s + ')' }); [['i0', 'M-2.500 0 L-2 -20 H2 L3 0Z'], ['i1', 'M-17 -26 L-13 -44 L0 -52 L13 -45 L18 -28 L8 -16 L-9 -16Z'], ['i2', 'M-17 -26 L-13 -44 L0 -52 L-2 -34Z'], ['i0', 'M18 -28 L8 -16 L-9 -16 L3 -26Z']].forEach(function (p) { t.appendChild(sv('path', { 'class': 'pp-' + p[0], d: p[1] })); }); g.appendChild(t); };
		/* the rock: three bands of facets and a torn foot */
		P('i0', 'M-100 6 L-84 34 L-52 48 L-30 78 L-6 96 L12 88 L40 58 L74 40 L100 6Z'); P('i1', 'M-100 6 L-84 34 L-52 48 L-22 40 L-6 60 L22 38 L56 46 L74 40 L100 6Z'); P('i2', 'M-100 6 L-84 34 L-60 22 L-40 30 L-14 18 L-50 8Z M100 6 L74 40 L52 24 L30 32 L8 18 L60 8Z'); P('i1', 'M-6 60 L12 88 L-6 96 L-30 78Z');
		P('i3', 'M-102 0 L-78 -14 L-30 -22 L28 -22 L80 -14 L102 0 L96 10 L70 17 L52 13 L30 22 L6 17 L-20 23 L-48 14 L-74 17 L-96 10Z'); P('i4', 'M-94 -1 L-72 -12 L-28 -19 L26 -19 L74 -12 L94 -1 L66 9 L20 14 L-26 14 L-68 8Z');
		if (what === 'house') { tree(-74, -4, 0.95); tree(80, -6, 0.8); P('i3', 'M4 -8 V-52 H62 V-8Z'); P('i2', 'M62 -8 V-52 L74 -58 V-14Z'); P('i1', 'M-2 -50 L16 -84 H72 L64 -50Z'); P('i0', 'M64 -50 L72 -84 L80 -56Z'); P('i4', 'M-50 -2 V-50 L-24 -84 L4 -50 V-2Z'); P('i0', 'M-24 -94 L-58 -50 L-52 -46 L-24 -82 L6 -46 L11 -50Z'); P('i1', 'M-24 -94 L-10 -98 L24 -52 L11 -50Z'); P('i1', 'M46 -98 h10 v18 h-10Z'); P('w', 'M-40 -44 h15 v15 h-15Z M-20 -44 h11 v15 h-11Z M14 -44 h13 v13 h-13Z M40 -44 h13 v13 h-13Z M40 -26 h13 v12 h-13Z M-42 -20 h28 v14 h-28Z'); P('i1', 'M10 -30 h13 v24 h-13Z'); P('i0', 'M5 -30 L16 -39 L28 -30Z M-46 -22 H-10 L-14 -27 H-42Z'); P('i4', 'M12 -5 h12 l10 12 h-20Z'); }
		if (what === 'jar') {
			P('i1', 'M-8 -12 L6 -34 H76 L88 -12Z'); P('i3', 'M0 -33 L10 -40 H72 L82 -33 L72 -29 H8Z'); P('i2', 'M20 -39 L28 -54 H66 L74 -39Z'); P('i4', 'M22 -53 L30 -58 H64 L72 -53 L64 -50 H28Z'); P('i4', 'M38 -57 V-74 H41 V-57Z M53 -57 V-74 H56 V-57Z'); P('i1', 'M30 -72 L47 -87 L64 -72 L58 -69 H36Z'); P('i0', 'M47 -87 L64 -72 L58 -69 L50 -69Z'); tree(86, -6, 0.62);
			var f = more == null ? 0 : more, full = 70 * f, id = 'ppj' + Math.round(f * 1e4), body = 'M-54 10 C-82 -4 -86 -36 -58 -60 H-6 C22 -36 18 -4 -10 10Z'; P('i4', body); P('i3', 'M-10 10 C18 -4 22 -36 -6 -60 H-18 C6 -36 2 -4 -22 10Z'); if (f > 0) { g.appendChild(sv('clipPath', { id: id }, [sv('rect', { x: -90, y: (10 - full).toFixed(1), width: 120, height: 90 })])); P('i1', body).setAttribute('clip-path', 'url(#' + id + ')'); P('line', 'M-76 ' + (10 - full).toFixed(1) + ' H12').setAttribute('clip-path', 'url(#' + id + ')'); }
			P('i4', 'M-64 -58 L-58 -72 H-6 L0 -58 L-14 -53 H-50Z'); P('i3', 'M-6 -72 L0 -58 L-14 -53 L-18 -72Z'); P('i0', 'M-38 -72 L-36 -80 H-28 L-26 -72Z'); }
		if (what === 'tree') { P('i2', 'M-72 -10 L-60 -24 L-20 -31 L34 -30 L64 -20 L70 -12 L62 -12 L32 -23 L-18 -24 L-56 -17 L-64 -9Z'); P('i0', 'M-5 2 L-4 -34 H5 L7 2Z'); var s = more ? more.size : 1, u = more ? more.up : 0, t = sv('g', { transform: 'translate(0 -30) scale(' + s.toFixed(3) + ')' }), crown = 'M-24 0 L-40 -22 L-38 -48 L-20 -66 L8 -70 L32 -58 L42 -34 L34 -10 L20 0Z', cid = 'ppt' + Math.round(u * 1e4) + Math.round(s * 1e3); g.appendChild(sv('clipPath', { id: cid }, [sv('rect', { x: -60, y: -72, width: 120, height: 70 * u })])); g.appendChild(t); [['i1', crown], ['i2', 'M-40 -22 L-38 -48 L-20 -66 L-8 -40 L-24 0Z'], ['i0', 'M42 -34 L34 -10 L20 0 L-24 0 L10 -18Z']].forEach(function (p) { t.appendChild(sv('path', { 'class': 'pp-' + p[0], d: p[1] })); }); if (u > 0) t.appendChild(sv('path', { 'class': 'pp-up', d: crown, 'clip-path': 'url(#' + cid + ')' })); P('i3', 'M34 4 h22 v3 h-22Z M36 7 h3 v5 h-3Z M51 7 h3 v5 h-3Z'); }
		if (what === 'boat') { P('sea', 'M-78 -1 L-58 -10 L-22 -15 L24 -15 L60 -10 L78 -1 L54 7 L16 11 L-22 11 L-56 6Z'); P('i1', 'M-30 -6 H34 L26 5 H-22Z'); P('i4', 'M-32 -9 H36 L34 -5 H-30Z'); P('i0', 'M1 -9 V-88 H4 V-9Z'); P('i4', 'M7 -84 C26 -58 34 -36 34 -15 H7Z'); P('i3', 'M-2 -78 C-14 -56 -24 -36 -28 -15 H-2Z'); P('i1', 'M4 -88 L20 -83 L4 -78Z'); tree(-70, -8, 0.5); tree(70, -8, 0.56); tree(54, -14, 0.4); P('i1', 'M-18 11 L-14 60 L-2 66 L6 60 L4 12Z'); P('sea', 'M-14 11 L-11 62 L2 62 L1 12Z'); }
		if (what === 'letter') { P('i3', 'M-62 2 V-44 L0 -4 L62 -44 V2Z'); P('i4', 'M-46 -30 V-96 H40 L48 -88 V-30 L0 0Z'); P('i2', 'M40 -96 V-88 H48Z'); P('w', 'M-34 -84 h48 v4 h-48Z M-34 -73 h66 v4 h-66Z M-34 -62 h60 v4 h-60Z'); P('h', 'M10 -48 q6 -10 10 0 t10 -2 t8 1 v4 q-6 3 -10 -1 t-10 2 t-8 -1Z'); P('i1', 'M-62 -44 L0 -2 L-62 8Z M62 -44 L0 -2 L62 8Z'); P('i2', 'M-62 8 L0 -16 L62 8 L54 11 H-54Z'); P('i1', 'M70 6 L82 -58 L88 -57 L77 7 L72 13Z'); P('i0', 'M82 -58 L83 -66 L89 -65 L88 -57Z'); tree(-82, -3, 0.6); }
		if (what === 'car') { tree(-82, -4, 0.7); tree(84, -6, 0.58); P('i0', 'M-62 2 V-18 L-58 -28 H64 L70 -16 V2Z'); P('i1', 'M-62 -18 L-52 -32 L-32 -34 H46 L66 -28 L70 -14 L60 -10 H-58Z'); P('i2', 'M-52 -32 L-32 -34 H46 L66 -28 L40 -26 H-40Z'); P('i1', 'M-36 -33 L-18 -60 H28 L48 -33Z'); P('i3', 'M-18 -60 H28 L33 -56 H-14Z'); P('d', 'M-28 -35 L-14 -55 H2 V-35Z M7 -35 V-55 H25 L39 -35Z'); P('i4', 'M-24 -38 L-12 -54 H-6 L-18 -38Z'); P('g', 'M-61 -20 l7 -2 v7 h-7Z'); P('h', 'M63 -22 l6 4 v5 h-6Z'); [-36, 42].forEach(function (x) { [['d', 15], ['i4', 7.5], ['i0', 3]].forEach(function (q) { g.appendChild(sv('circle', { cx: x, cy: 2, r: q[1], 'class': 'pp-' + q[0] })); }); }); }
		if (what === 'raft') { while (g.firstChild) g.firstChild.remove(); [-54, -18, 18].forEach(function (x, i) { P(i % 2 ? 'i2' : 'i3', 'M' + (x - 30) + ' 8 L' + (x - 16) + ' -12 H' + (x + 20) + ' L' + (x + 8) + ' 8Z'); }); P('i1', 'M-86 8 H30 V18 L20 24 H-78Z'); P('i3', 'M54 -12 L40 8 H66 L82 -12Z'); P('i1', 'M30 8 H66 L82 -10 V4 L66 24 H24Z'); P('i0', 'M-8 -8 V-102 H-2 V-8Z'); P('w', 'M4 -96 C28 -92 50 -90 76 -94 V-36 C50 -32 28 -34 4 -38Z'); P('h', 'M76 -50 C62 -58 48 -50 46 -35 C58 -33 68 -34 76 -36Z'); P('g', 'M14 -78 h16 v12 h-16Z'); P('i4', 'M14 -50 h22 v4 h-22Z'); }
		return sv('svg', { viewBox: '-112 -104 224 208', 'class': 'pp', 'aria-hidden': 'true' }, [g]);
	}

	window.Thing = function (o) {
		var box = document.createElement('div'), flat = K.flat(), w = null, ang = o.angle || 0, hr = 0, px = o.size, dirty = false, told = [], isReady = false, t, gone = false, frame = null, ren = null;
		box.className = 'thing'; box.style.width = box.style.height = px + 'px'; o.host.appendChild(box);
		function night() { return root.classList.contains('t-dark'); }
		function up() { isReady = true; told.splice(0).forEach(function (f) { f(); }); }
		function paper() { flat = true; while (box.firstChild) box.firstChild.remove(); box.appendChild(Paper(o.flat, o.more ? o.more() : null)); t.hook.x = 0.48; t.hook.y = 0.95; t.turf = 0.5; if (!isReady) up(); }
		function setup() {
			ren = new T.WebGLRenderer({ antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: 'high-performance' }); ren.setClearColor(0x000000, 0); ren.shadowMap.enabled = true; ren.shadowMap.type = T.PCFShadowMap; ren.shadowMap.autoUpdate = false;
			var cv = ren.domElement; cv.setAttribute('aria-hidden', 'true'); cv.style.cssText = 'display:block;width:100%;height:100%'; cv.addEventListener('webglcontextlost', function (e) { e.preventDefault(); if (!gone) paper(); }); box.appendChild(cv); sized(); model(); draw(); up();
		}
		function sized() { var n = Math.min(1500, Math.round(px * Math.min(2, window.devicePixelRatio || 1) * 1.5)); ren.setPixelRatio(1); ren.setSize(n, n, false); }
		function free(node) { if (node) node.traverse(function (m) { if (m.geometry) m.geometry.dispose(); }); }
		function model() {
			var was = w; if (!was || was.dark !== night()) { if (was) { free(was.scene); was.S.free(); } w = { dark: night(), S: window.Stuff(T, night()), scene: new T.Scene(), turn: new T.Group() }; w.scene.add(w.turn); w.lit = w.S.light(w.scene, 6); } else { free(w.out.node); w.turn.remove(w.out.node); }
			w.out = o.make(w.S, T); w.turn.add(w.out.node); if (!frame) look(); hook();
		}
		/* the picture's frame: the thing as it stands today fills the box, whichever way it turns a little */
		function look() {
			var b = new T.Box3().setFromObject(w.out.node), mid = b.getCenter(new T.Vector3()), v = new T.Vector3(), cam = new T.PerspectiveCamera(o.lens || 18, 1, 0.5, 200), r = b.getSize(new T.Vector3()).length() / 2, d = r / Math.sin((o.lens || 18) / 2 * Math.PI / 180), p = o.pitch == null ? 0.3 : o.pitch, lo = [9, 9], hi = [-9, -9];
			cam.position.set(0, mid.y + Math.sin(p) * d, Math.cos(p) * d); cam.lookAt(0, mid.y, 0); cam.updateMatrixWorld(true);
			[-0.22, 0, 0.22].forEach(function (a) { w.turn.rotation.y = ang + a; w.turn.updateMatrixWorld(true); w.out.node.traverse(function (m) { var q = m.geometry && m.geometry.attributes.position; if (!q || m.userData.loose) return; for (var i = 0; i < q.count; i += 3) { v.fromBufferAttribute(q, i).applyMatrix4(m.matrixWorld).project(cam); lo[0] = Math.min(lo[0], v.x); hi[0] = Math.max(hi[0], v.x); lo[1] = Math.min(lo[1], v.y); hi[1] = Math.max(hi[1], v.y); } }); });
			var s = Math.max(hi[0] - lo[0], hi[1] - lo[1]) / 2 * 1.03; cam.setViewOffset(1000, 1000, ((lo[0] + hi[0]) / 2 + 1 - s) * 500, (1 - (lo[1] + hi[1]) / 2 - s) * 500, s * 1000, s * 1000); frame = { cam: cam, mid: mid, r: r };
		}
		function hook() { var h = (w.out.hooks || (w.out.isle && w.out.isle.hooks) || (w.out.low != null ? [[0, w.out.low, 0]] : [[0, -2.5, 0]]))[0], v = new T.Vector3(h[0], h[1], h[2]); w.turn.rotation.y = ang; w.turn.updateMatrixWorld(true); w.turn.localToWorld(v); v.project(frame.cam); t.hook.x = (v.x + 1) / 2; t.hook.y = (1 - v.y) / 2; v.set(0, 0, 0); w.turn.localToWorld(v); v.project(frame.cam); t.turf = (1 - v.y) / 2; }
		function draw() { dirty = false; if (gone || flat || !w) return; w.turn.rotation.y = ang; if (w.out.tick) w.out.tick(hr); w.lit.set(hr, frame.mid); ren.shadowMap.needsUpdate = true; ren.render(w.scene, frame.cam); t.frames++; }
		function ask() { if (dirty || flat || !w) return; dirty = true; requestAnimationFrame(draw); }
		t = {
			node: box, hook: { x: 0.5, y: 0.96 }, turf: 0.5, frames: 0, ready: function (f) { if (isReady) f(); else told.push(f); },
			turn: function (a) { if (Math.abs(a - ang) > 0.002) { ang = a; ask(); } }, hour: function (h) { if (Math.abs(h - hr) > 0.004) { hr = h; ask(); } },
			again: function () { if (flat) return paper(); if (w) { model(); ask(); } }, size: function (n) { if (n === px) return; px = n; box.style.width = box.style.height = n + 'px'; if (ren) { sized(); ask(); } }, draw: ask, get out() { return w && w.out; }
		};
		addEventListener('hashchange', function () { if (!gone && w && !flat && w.dark !== night()) { model(); draw(); } });
		if (flat) paper(); else three().then(function () { if (!gone) try { setup(); } catch (e) { if (window.console) console.warn('Thing: 3D gave way, the paper one takes over', e); paper(); } }, paper);
		return t;
	};
	window.Thing.paper = Paper;
})();
