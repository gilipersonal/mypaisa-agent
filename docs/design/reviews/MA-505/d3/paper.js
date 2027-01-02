/* MA-505, option d3, Cut open: cut paper. Every picture of the option is made of flat faces with one colour each, and drawn two ways from the same faces:
   in 3D with the sun's own shadows, and, where there is no 3D (#flat, or the file did not come), by a plain canvas that looks from the same place.
   Paper.Part(name, o)   one piece that moves as a whole: face(), box(), cut(), cone(), disc(), all in the piece's own place (set with in_()).
   p.guest = { solid(T, night), flat(night), wide, skew }   a piece that is one of MA-503's own pictures: its real solids in 3D, its flat twin on the plain canvas. Its faces are only what a finger can hit
   Paper.Stage(o)        the eye, the light, the mover and the picture. The eye looks straight, with no perspective, so a height is the same height anywhere in the picture.
     s.project(x, y, z) -> {x, y}   s.fit(pad, corners)   s.move(key, from, to, ms, go, ease, wait)   s.pick(event) -> a piece's name   s.on('frame', go)   s.ask()   s.free() */
(function () {
	'use strict';
	var HERE = document.currentScript.src, coming = null, THREE = null, PI = Math.PI;
	function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); } function mix(a, b, f) { return a + (b - a) * f; }
	function out(p) { return 1 - Math.pow(1 - p, 3); } function soft(p) { return p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2; } function plain(p) { return p; }

	/* ---------- a colour, mixed in light as 3D does ---------- */
	function Ink(x) { if (x !== undefined) this.set(x); }
	function toLight(v) { return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); } function toEye(v) { v = clamp(v, 0, 1); return Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055)); }
	Ink.prototype = {
		set: function (x) { if (typeof x !== 'string') return this.copy(x); this.r = toLight(parseInt(x.slice(1, 3), 16) / 255); this.g = toLight(parseInt(x.slice(3, 5), 16) / 255); this.b = toLight(parseInt(x.slice(5, 7), 16) / 255); return this; },
		copy: function (c) { this.r = c.r; this.g = c.g; this.b = c.b; return this; }, clone: function () { return new Ink(this); }, lerp: function (c, f) { this.r += (c.r - this.r) * f; this.g += (c.g - this.g) * f; this.b += (c.b - this.b) * f; return this; },
		to: function (c, f) { return this.clone().lerp(c, f); }, by: function (k) { var c = this.clone(); c.r *= k; c.g *= k; c.b *= k; return c; }, css: function (r, g, b) { return 'rgb(' + toEye(this.r * r) + ',' + toEye(this.g * g) + ',' + toEye(this.b * b) + ')'; }
	};
	function none() {}
	/* the app's own palette, as the islands use it: c(tone, step) and dice(word) */
	function inks(night) { return window.Stuff({ Color: Ink, MeshLambertMaterial: none, MeshBasicMaterial: none }, night); }

	/* ---------- the light: one sun from the upper left and in front, and the sky's own ---------- */
	var SUN = (function () { var v = [-0.5, 0.86, 0.62], n = Math.hypot(v[0], v[1], v[2]); return v.map(function (q) { return q / n; }); })();
	function lamp(night) { return night ? { sun: [0.62, 0.66, 0.84], up: [0.5, 0.54, 0.72], down: [0.3, 0.3, 0.46] } : { sun: [0.7, 0.665, 0.6], up: [0.5, 0.52, 0.57], down: [0.4, 0.33, 0.3] }; }

	/* ---------- a piece ---------- */
	function cross(a, b, c) { var ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2], n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx], l = Math.hypot(n[0], n[1], n[2]) || 1; return [n[0] / l, n[1] / l, n[2] / l]; }
	function normal(p) { var n = [0, 0, 0], i, a = p[0], best = 0; for (i = 1; i < p.length - 1; i++) { var b = p[i], c = p[i + 1], ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2], q = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx], l = Math.hypot(q[0], q[1], q[2]); if (l > best) { best = l; n = [q[0] / l, q[1] / l, q[2] / l]; } } return n; }
	function Part(name, o) {
		var p = Object.assign({ name: name || '', faces: [], at: [0, 0, 0], rot: [0, 0, 0], piv: [0, 0, 0], dim: 1, show: true, order: 0, sort: false, both: false, pick: false, no: 0, shade: true, grow: 1, guest: null }, o || {}), fr = null;
		/* where the next faces go: { at, turn (round the upright), k } */
		p.in_ = function (f) { fr = f || null; return p; };
		function put(v) { if (!fr) return v; var k = fr.k || 1, c = Math.cos(fr.turn || 0), s = Math.sin(fr.turn || 0), x = v[0] * k, y = v[1] * k, z = v[2] * k, a = fr.at || [0, 0, 0]; return [x * c + z * s + a[0], y + a[1], -x * s + z * c + a[2]]; }
		/* corners go round the way a clock does not, seen from outside */
		p.face = function (pts, ink, glow) { var q = pts.map(put), n = normal(q); if (n[0] || n[1] || n[2]) p.faces.push({ p: q, c: ink, n: n, g: !!glow }); return p; };
		p.clear = function () { p.faces.length = 0; p.no++; return p; }; p.fresh = function () { p.no++; return p; };
		p.box = function (x, y, z, w, h, d, ink, top, side) {
			var a = x - w / 2, b = x + w / 2, e = y + h, f = z + d / 2, g = z - d / 2, s = side || ink; p.face([[a, y, f], [b, y, f], [b, e, f], [a, e, f]], ink); p.face([[b, y, f], [b, y, g], [b, e, g], [b, e, f]], s); p.face([[b, y, g], [a, y, g], [a, e, g], [b, e, g]], ink); p.face([[a, y, g], [a, y, f], [a, e, f], [a, e, g]], s); p.face([[a, e, f], [b, e, f], [b, e, g], [a, e, g]], top || ink); return p;
		};
		/* an outline of [x, y] corners cut out of card: its front at z1, its back at z0 */
		p.cut = function (pts, z0, z1, ink, edge, back) { var n = pts.length, i; p.face(pts.map(function (q) { return [q[0], q[1], z1]; }), ink); p.face(pts.slice().reverse().map(function (q) { return [q[0], q[1], z0]; }), back || ink); for (i = 0; i < n; i++) { var a = pts[i], b = pts[(i + 1) % n]; p.face([[a[0], a[1], z0], [b[0], b[1], z0], [b[0], b[1], z1], [a[0], a[1], z1]], typeof edge === 'function' ? edge(i) : edge || ink); } return p; };
		p.cone = function (x, y, z, r, h, n, ink, lit, r2, spin) { var i, a, b, t = spin || 0.4; for (i = 0; i < n; i++) { a = t + i / n * PI * 2; b = t + (i + 1) / n * PI * 2; var A = [x + Math.sin(a) * r, y, z + Math.cos(a) * r], B = [x + Math.sin(b) * r, y, z + Math.cos(b) * r]; if (r2) p.face([A, B, [x + Math.sin(b) * r2, y + h, z + Math.cos(b) * r2], [x + Math.sin(a) * r2, y + h, z + Math.cos(a) * r2]], i % 2 ? ink : lit || ink); else p.face([A, B, [x, y + h, z]], i % 2 ? ink : lit || ink); } return p; };
		/* a round of card standing up, its face to the front: a wheel */
		p.disc = function (x, y, z0, z1, r, n, ink, edge) { var pts = [], i; for (i = 0; i < n; i++) { var a = i / n * PI * 2; pts.push([x + Math.cos(a) * r, y + Math.sin(a) * r]); } return p.cut(pts, z0, z1, ink, edge); };
		/* a pine of three skirts */
		p.pine = function (x, z, y, h, ink, lit, wood) { p.cone(x, y, z, h * 0.06, h * 0.2, 4, wood || ink, null, h * 0.06); [[0.16, 0.27, 0.42], [0.38, 0.215, 0.36], [0.6, 0.15, 0.4]].forEach(function (q, i) { p.cone(x, y + h * q[0], z, h * q[1], h * q[2], 6, ink, lit, 0, i * 0.5 + x); }); return p; };
		/* a round tree as the islands have them: a trunk and two cut balls. Few faces, so that an avenue of them costs little */
		p.ball = function (x, y, z, r, ink, lit, spin) { BALL.forEach(function (f, i) { p.face(f.map(function (k) { var v = ICO[k], c = Math.cos(spin || 0), s = Math.sin(spin || 0); return [x + (v[0] * c + v[2] * s) * r, y + v[1] * r * 0.94, z + (v[2] * c - v[0] * s) * r]; }), i % 3 ? ink : lit || ink); }); return p; };
		p.tree = function (x, z, h, ink, lit, wood, spin) { p.cone(x, 0, z, h * 0.06, h * 0.5, 5, wood, null, h * 0.045); p.ball(x, h * 0.66, z, h * 0.33, ink, lit, spin || 0); p.ball(x + h * 0.2 * Math.cos(spin || 0), h * 0.5, z + h * 0.1, h * 0.21, ink, lit, (spin || 0) + 1); return p; };
		return p;
	}
	/* a ball of twenty faces */
	var ICO = (function () { var t = (1 + Math.sqrt(5)) / 2, l = Math.hypot(1, t); return [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map(function (v) { return [v[0] / l, v[1] / l, v[2] / l]; }); })(), BALL = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];

	/* ---------- the stage ---------- */
	function Stage(o) {
		var s = { parts: [], yaw: o.yaw || -0.42, pitch: o.pitch || 0.33, real: false, k: 1, x: 0, y: 0 }, host = o.host, on = {}, raf = 0, tweens = {}, dead = false, night = !!o.night, size = { w: 0, h: 0 }, ren = null, scene, cam, root, T, canvas = null, pen = null, flat = false, made = [], lights = {}, say, sharp = Math.min(2, window.devicePixelRatio || 1), slow = 0, last = 0, calm = o.calm;
		s.ready = new Promise(function (ok) { say = ok; }); s.on = function (k, f) { (on[k] = on[k] || []).push(f); return s; }; function tell(k, x) { (on[k] || []).forEach(function (f) { f(x); }); }
		s.calm = function () { return !!(typeof calm === 'function' ? calm() : calm); };

		/* moving: one named move at a time; a new one takes over from where the last had got to */
		s.move = function (key, from, to, ms, go, ease, wait) { var was = tweens[key]; if (was) { delete tweens[key]; was.ok(); } if (!ms || s.calm()) { go(to); s.ask(); return Promise.resolve(); } return new Promise(function (ok) { tweens[key] = { from: from, to: to, ms: ms, t0: performance.now() + (wait || 0), go: go, ease: ease || out, ok: ok }; s.ask(); }); };
		s.halt = function (key) { var w = tweens[key]; if (w) { delete tweens[key]; w.ok(); } }; s.busy = function () { return Object.keys(tweens).length > 0; };
		s.ask = function () { if (!raf && !dead) raf = requestAnimationFrame(tick); };
		function tick(t) {
			raf = 0; if (dead) return; var some = false, over = []; Object.keys(tweens).forEach(function (k) { var w = tweens[k], p = clamp((t - w.t0) / w.ms, 0, 1); w.go(mix(w.from, w.to, w.ease(p))); if (p >= 1) { delete tweens[k]; over.push(w.ok); } else some = true; });
			/* frames that come late: fewer pixels first, then a coarser shadow */
			if (some && last && t - last < 400) { slow = slow * 0.9 + (t - last) * 0.1; if (slow > 27 && sharp > 1) { sharp = sharp > 1.5 ? 1.5 : 1; slow = 16; size.w = 0; } } last = some ? t : 0;
			draw(); over.forEach(function (f) { f(); }); if (some) s.ask(); else tell('still');
		}

		/* ---- the eye, written out here, so that a label knows its place before the first picture is drawn ---- */
		function eye() { return { ca: Math.cos(s.yaw), sa: Math.sin(s.yaw), cp: Math.cos(s.pitch), sp: Math.sin(s.pitch) }; }
		function see(x, y, z, e) { var X = x * e.ca + z * e.sa, Z = -x * e.sa + z * e.ca; return [s.x + X * s.k, s.y - (y * e.cp - Z * e.sp) * s.k, Z * e.cp + y * e.sp]; }
		s.project = function (x, y, z) { var q = see(x, y, z, eye()); return { x: q[0], y: q[1] }; };
		/* the place along x that is under a point of the screen, on the upright sheet z */
		s.along = function (px, z) { var e = eye(); return ((px - s.x) / s.k - z * e.sa) / e.ca; };
		s.extent = function (corners) { var e = eye(), a = [1e9, -1e9, 1e9, -1e9]; corners.forEach(function (c) { var X = c[0] * e.ca + c[2] * e.sa, Y = (-c[0] * e.sa + c[2] * e.ca) * e.sp - c[1] * e.cp; a = [Math.min(a[0], X), Math.max(a[1], X), Math.min(a[2], Y), Math.max(a[3], Y)]; }); return { w: a[1] - a[0], h: a[3] - a[2] }; };
		/* where a corner of a piece is on the screen just now */
		s.corner = function (p, v) { var w = placed(p, v); return s.project(w[0], w[1], w[2]); };
		/* make these corners fill the room that is left inside pad */
		s.fit = function (pad, corners, most) {
			measure(); var e = eye(), a = [1e9, -1e9, 1e9, -1e9], k0 = s.k; s.k = 1; var x0 = s.x, y0 = s.y; s.x = s.y = 0; corners.forEach(function (c) { var q = see(c[0], c[1], c[2], e); a[0] = Math.min(a[0], q[0]); a[1] = Math.max(a[1], q[0]); a[2] = Math.min(a[2], q[1]); a[3] = Math.max(a[3], q[1]); }); s.x = x0; s.y = y0; s.k = k0;
			var w = Math.max(40, size.w - pad.left - pad.right), h = Math.max(40, size.h - pad.top - pad.bottom), k = Math.min(w / (a[1] - a[0]), h / (a[3] - a[2]), most || 1e9); s.k = k; s.x = pad.left + w / 2 - k * (a[0] + a[1]) / 2; s.y = pad.top + h * (pad.low === undefined ? 0.5 : pad.low) - k * mix(a[2], a[3], pad.low === undefined ? 0.5 : pad.low); s.ask();
		};
		function measure() { var w = host.clientWidth, h = host.clientHeight; if (w === size.w && h === size.h) return; size = { w: w, h: h }; if (!w || !h) return; if (ren) { ren.setPixelRatio(sharp); ren.setSize(w, h, false); } else if (pen) { canvas.width = Math.round(w * sharp); canvas.height = Math.round(h * sharp); } }

		/* ---- the pieces ---- */
		s.add = function (p) { s.parts.push(p); return p; };
		s.sweep = function () { made.forEach(function (m) { if (m.guest) { m.guest.free(); root.remove(m.hold); return; } m.geo.dispose(); m.mat.dispose(); if (m.lamp) { m.lamp.geometry.dispose(); m.lamp.material.dispose(); } root.remove(m.hold); }); made = []; s.parts = []; };
		function rows() { return s.parts.slice().sort(function (a, b) { return a.order - b.order; }); }
		function spun(v, r) { var x = v[0], y = v[1], z = v[2], c, t; if (r[0]) { c = Math.cos(r[0]); t = Math.sin(r[0]); var y1 = y * c - z * t; z = y * t + z * c; y = y1; } if (r[1]) { c = Math.cos(r[1]); t = Math.sin(r[1]); var x1 = x * c + z * t; z = -x * t + z * c; x = x1; } if (r[2]) { c = Math.cos(r[2]); t = Math.sin(r[2]); var x2 = x * c - y * t; y = x * t + y * c; x = x2; } return [x, y, z]; }
		function placed(p, v) { var r = p.rot, a = p.at, q = p.piv, g = p.grow; if (g !== 1) v = [q[0] + (v[0] - q[0]) * g, q[1] + (v[1] - q[1]) * g, q[2] + (v[2] - q[2]) * g]; if (r[0] || r[1] || r[2]) { v = spun([v[0] - q[0], v[1] - q[1], v[2] - q[2]], r); return [v[0] + q[0] + a[0], v[1] + q[1] + a[1], v[2] + q[2] + a[2]]; } return [v[0] + a[0], v[1] + a[1], v[2] + a[2]]; }
		/* what is under the finger: the front piece first */
		s.pick = function (px, py, slack) {
			var e = eye(), list = rows().reverse(), i, hit = null; list.some(function (p) { if (!p.pick || !p.show) return false; return p.faces.some(function (f) { var q = f.p.map(function (v) { var w = placed(p, v); return see(w[0], w[1], w[2], e); }), inside = false, j, n = q.length; for (i = 0, j = n - 1; i < n; j = i++) { var a = q[i], b = q[j]; if ((a[1] > py) !== (b[1] > py) && px < (b[0] - a[0]) * (py - a[1]) / (b[1] - a[1]) + a[0]) inside = !inside; if (slack && Math.hypot(a[0] - px, a[1] - py) < slack) inside = true; } if (inside) hit = p.name; return inside; }); }); return hit;
		};

		/* ---- 3D ---- */
		function corners(p, glow) { var n = 0, i; p.faces.forEach(function (f) { if (f.g === glow) n += (f.p.length - 2) * 3; }); var P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 3), k = 0; p.faces.forEach(function (f) { if (f.g !== glow) return; for (i = 1; i < f.p.length - 1; i++) [f.p[0], f.p[i], f.p[i + 1]].forEach(function (v) { P[k] = v[0] - p.piv[0]; P[k + 1] = v[1] - p.piv[1]; P[k + 2] = v[2] - p.piv[2]; N[k] = f.n[0]; N[k + 1] = f.n[1]; N[k + 2] = f.n[2]; C[k] = f.c.r; C[k + 1] = f.c.g; C[k + 2] = f.c.b; k += 3; }); }); return { P: P, N: N, C: C }; }
		function pour(geo, a) { [['position', a.P], ['normal', a.N], ['color', a.C]].forEach(function (q) { var was = geo.getAttribute(q[0]); if (was && was.array.length === q[1].length) { was.array.set(q[1]); was.needsUpdate = true; } else geo.setAttribute(q[0], new T.BufferAttribute(q[1], 3)); }); }
		function mesh(p) {
			if (p.guest) { var w = { p: p, no: p.no, guest: p.guest.solid(T, night), hold: new T.Group() }; w.guest.node.position.set(-p.piv[0], -p.piv[1], -p.piv[2]); w.hold.add(w.guest.node); root.add(w.hold); return w; }
			var m = { p: p, no: p.no, geo: new T.BufferGeometry(), mat: new T.MeshLambertMaterial({ vertexColors: true, side: p.both ? T.DoubleSide : T.FrontSide }), hold: new T.Group() }; pour(m.geo, corners(p, false)); m.mesh = new T.Mesh(m.geo, m.mat); m.mesh.frustumCulled = false; m.mesh.castShadow = m.mesh.receiveShadow = p.shade; m.hold.add(m.mesh);
			if (p.faces.some(function (f) { return f.g; })) { m.lamp = new T.Mesh(new T.BufferGeometry(), new T.MeshBasicMaterial({ vertexColors: true })); pour(m.lamp.geometry, corners(p, true)); m.hold.add(m.lamp); } root.add(m.hold); return m;
		}
		function draw3() {
			s.parts.forEach(function (p) { if (!p.mesh || made.indexOf(p.mesh) < 0) { p.mesh = mesh(p); made.push(p.mesh); } var m = p.mesh; if (m.no !== p.no) { m.no = p.no; if (!m.guest) pour(m.geo, corners(p, false)); } m.hold.visible = p.show && p.grow > 0.01; m.hold.scale.setScalar(Math.max(0.01, p.grow)); m.hold.position.set(p.at[0] + p.piv[0], p.at[1] + p.piv[1], p.at[2] + p.piv[2]); m.hold.rotation.set(p.rot[0], p.rot[1], p.rot[2], 'ZYX'); if (m.guest) { m.guest.dim(p.dim); return; } m.mat.color.setScalar(p.dim); if (m.lamp) m.lamp.material.color.setScalar(Math.min(1, p.dim)); });
			root.rotation.y = s.yaw; var k = s.k, W = size.w, H = size.h; cam.left = -s.x / k; cam.right = (W - s.x) / k; cam.top = s.y / k; cam.bottom = (s.y - H) / k; cam.position.set(0, Math.sin(s.pitch) * 60, Math.cos(s.pitch) * 60); cam.lookAt(0, 0, 0); cam.updateProjectionMatrix();
			var mid = { x: (W / 2 - s.x) / k, y: (s.y - H / 2) / k }, r = Math.min(13, Math.max(W, H) / k * 0.56), c = lights.sun.shadow.camera; lights.sun.target.position.set(mid.x, mid.y, 0); lights.sun.position.set(mid.x + SUN[0] * 40, mid.y + SUN[1] * 40, SUN[2] * 40); lights.sun.target.updateMatrixWorld(); if (c.right !== r) { c.left = c.bottom = -r; c.right = c.top = r; c.near = 8; c.far = 80; c.updateProjectionMatrix(); }
			ren.shadowMap.needsUpdate = true; ren.render(scene, cam);
		}
		function shine() { var L = lamp(night); if (!lights.sun) { lights.sun = new T.DirectionalLight(0xffffff, PI); lights.sky = new T.HemisphereLight(0xffffff, 0xffffff, PI); var q = lights.sun; q.castShadow = true; q.shadow.mapSize.set(2048, 2048); q.shadow.radius = 4; q.shadow.normalBias = 0.025; q.shadow.bias = -0.0006; scene.add(q, q.target, lights.sky); } lights.sun.color.setRGB(L.sun[0], L.sun[1], L.sun[2]); lights.sky.color.setRGB(L.up[0], L.up[1], L.up[2]); lights.sky.groundColor.setRGB(L.down[0], L.down[1], L.down[2]); }

		/* ---- the plain canvas: the far pieces first, each face in the light it stands in ---- */
		function drawFlat() {
			var e = eye(), L = lamp(night), c = pen; c.setTransform(sharp, 0, 0, sharp, 0, 0); c.clearRect(0, 0, size.w, size.h); c.lineJoin = 'round';
			rows().forEach(function (p) {
				if (!p.show || p.grow <= 0.01) return; if (p.guest) { print(p, c); return; } var list = [], turned = p.rot[0] || p.rot[1] || p.rot[2];
				p.faces.forEach(function (f) {
					var q = [], area = 0, deep = 0, i, n = f.p.length; for (i = 0; i < n; i++) { var w = placed(p, f.p[i]), v = see(w[0], w[1], w[2], e); q.push(v); deep += v[2]; } for (i = 0; i < n; i++) { var a = q[i], b = q[(i + 1) % n]; area += a[0] * b[1] - b[0] * a[1]; } var away = area > 0; if (away && !p.both) return;
					var N = turned ? spun(f.n, p.rot) : f.n, nx = N[0] * e.ca + N[2] * e.sa, ny = N[1], nz = -N[0] * e.sa + N[2] * e.ca; if (away) { nx = -nx; ny = -ny; nz = -nz; } var d = Math.max(0, nx * SUN[0] + ny * SUN[1] + nz * SUN[2]), h = ny * 0.5 + 0.5; list.push({ q: q, z: deep / n, css: f.g ? f.c.css(1, 1, 1) : f.c.css((L.sun[0] * d + mix(L.down[0], L.up[0], h)) * p.dim, (L.sun[1] * d + mix(L.down[1], L.up[1], h)) * p.dim, (L.sun[2] * d + mix(L.down[2], L.up[2], h)) * p.dim) });
				});
				if (p.sort) list.sort(function (a, b) { return a.z - b.z; }); list.forEach(function (f) { c.beginPath(); f.q.forEach(function (v, i) { if (i) c.lineTo(v[0], v[1]); else c.moveTo(v[0], v[1]); }); c.closePath(); c.fillStyle = c.strokeStyle = f.css; c.lineWidth = 0.7; c.fill(); c.stroke(); });
			});
		}
		/* a guest's flat twin, printed once at the size it is needed, and once more in shade for when something else is out */
		function print(p, c) {
			var g = p.guest, px = g.wide * s.k * p.grow, n = Math.min(900, Math.ceil(px * sharp / 32) * 32); if (!px) return;
			if (!g.art || g.art.night !== night) { var v = g.flat(night), a = (g.art = { night: night, img: new Image(), n: 0 }); v.setAttribute('width', 900); v.setAttribute('height', 900); a.img.onload = function () { a.on = true; s.ask(); }; a.img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(v)); }
			var t = g.art; if (!t.on) return; if (t.n !== n) { t.n = n; t.lit = leafOf(t.img, n, 0); t.dark = leafOf(t.img, n, 1); }
			var f = placed(p, g.foot), q = s.project(f[0], f[1], f[2]); c.save(); c.translate(q.x, q.y); c.transform(g.thin || 1, g.skew || 0, 0, 1, 0, 0); if (p.rot[0]) c.scale(1, Math.cos(p.rot[0])); c.drawImage(t.lit, -px / 2, -px * 102 / 104, px, px); if (p.dim < 0.995) { c.globalAlpha = Math.min(1, (1 - p.dim) * 1.6); c.drawImage(t.dark, -px / 2, -px * 102 / 104, px, px); } c.restore();
		}
		function leafOf(img, n, shade) { var v = document.createElement('canvas'), x = v.getContext('2d'); v.width = v.height = n; x.drawImage(img, 0, 0, n, n); if (shade) { x.globalCompositeOperation = 'source-atop'; x.fillStyle = getComputedStyle(host).getPropertyValue('--mp-hero').trim() || 'black'; x.fillRect(0, 0, n, n); } return v; }
		function draw() { if (dead) return; measure(); if (!size.w || !size.h) return; tell('pose'); if (ren) draw3(); else if (pen) drawFlat(); else { tell('frame'); return; } tell('frame'); if (say) { s.real = !!ren; say(s.real); say = null; } }

		/* ---- beginning ---- */
		function dress() { canvas.setAttribute('aria-hidden', 'true'); canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:pan-y'; host.insertBefore(canvas, host.firstChild); size = { w: 0, h: 0 }; measure(); s.ask(); }
		function plainly(e) { if (dead || flat) return; flat = true; if (e && window.console) console.warn('Paper: no 3D here, the plain canvas draws it', e && e.message); if (canvas) canvas.remove(); ren = null; canvas = document.createElement('canvas'); pen = canvas.getContext('2d'); dress(); }
		function begin(m) {
			if (dead || flat) return; T = THREE = m; ren = new T.WebGLRenderer({ antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: 'high-performance' }); ren.setClearColor(0x000000, 0); ren.shadowMap.enabled = true; ren.shadowMap.type = T.PCFShadowMap; ren.shadowMap.autoUpdate = false; if (canvas) canvas.remove(); pen = null;
			canvas = ren.domElement; canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); plainly(); }); scene = new T.Scene(); root = new T.Group(); scene.add(root); cam = new T.OrthographicCamera(-1, 1, 1, -1, 1, 140); shine(); dress();
		}
		s.night = function (x) { night = !!x; if (ren) shine(); s.ask(); }; s.free = function () { dead = true; cancelAnimationFrame(raf); if (canvas) canvas.remove(); if (ren) { s.sweep(); ren.dispose(); ren.forceContextLoss(); } ren = null; if (watch) watch.disconnect(); };
		s.size = function () { measure(); return size; }; s.canvas = function () { return canvas; };
		var watch = window.ResizeObserver ? new ResizeObserver(function () { s.ask(); }) : null; if (watch) watch.observe(host);
		measure(); if (o.flat) plainly(); else if (THREE) begin(THREE); else { coming = coming || import(window.THREE_URL || new URL('../../MA-497/kit/vendor/three.module.min.js', HERE).href); coming.then(begin).catch(plainly); }
		return s;
	}
	/* the light shade of a kind: clear, not grey */
	var WHITE = new Ink('#FFFFFF'), MATE = { c1: 'gold', c2: 'water', c3: 'leaf', c4: 'gold', c5: 'c2' };
	function tint(S, t, f) { return S.c(t).to(S.c(MATE[t] || 'water'), 0.5).to(WHITE, f); }
	window.Paper = { tint: tint, Part: Part, Stage: Stage, inks: inks, Ink: Ink, clamp: clamp, mix: mix, out: out, soft: soft, plain: plain, cross: cross };
})();
