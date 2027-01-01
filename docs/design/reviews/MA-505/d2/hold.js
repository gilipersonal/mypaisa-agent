/* MA-505, option d2: the island that is held. What the loan bought stands on its rock; the rock is the loan. From the top down its courses turn from the lender's dark stone into the
   household's own green ground, and the line between them stands at a true height: the dark part is to the whole rock as what is left is to what was borrowed. The twin of ../MA-501/1b/grow.js.
   var g = Hold({ host, thing, tone, last, now, step, left, ... })
     thing 'home' | 'letter' | 'car' | 'card'    last, now places on the dial (a month each, 0 the day it was borrowed)    step how far one place turns the island, in radians
     left(p) -> 0..1, the dark share of the rock    courses how many courses the whole rock has    rise the place where the chain lets go, or null    pays(m) -> { off, int, ahead } in parts of a payment
     marks [{ at, what }]    age(p) 0..1, how old the garden is    hour(p) 0..1    whole: everything turns, not the ground alone, and it never ends (a card, a paper)    face { front(x, w, h), back(x, w, h) } for a card
     sockets [{ id, a, shape }]    date the words carved in the rock
   g.go(p, ms)    g.near(id | null, ms)    g.fit(pad, ms)    g.at(id) -> { x, y, front }    g.glow(id | null)    g.hide(on)    g.night(on)    g.arrive(ms)    g.on('move' | 'stop' | 'part' | 'frame', fn)    g.flat    g.free()
   It draws only when something moves, and gives up pixels, then shadows, when its frames come late. */
(function () {
	'use strict';
	var HERE = (document.currentScript && document.currentScript.src) || location.href, PI = Math.PI, TAU = PI * 2, B = window.Bits, clamp = B.clamp, mix = B.mix, soft = B.soft, out = B.out;
	var R = 5, HUB = 3.72, RING = 4.24, UP = 0.25, FAR = 36, Y0 = -0.34, POST = 0.52;

	window.Hold = function (o) {
		var on = {}, g = {}, dead = false, st = { pos: o.now, night: !!o.night, hidden: !!o.hidden, pad: { top: 0, right: 0, bottom: 0, left: 0 }, near: null, glow: null }, me;
		o = Object.assign({ depth: 4.2, courses: 12, top: 4.9, step: TAU / 12, marks: [], sockets: [], rise: null, hour: function () { return 0.12; }, age: function () { return 1; } }, o);
		function say(k, x) { (on[k] || []).forEach(function (f) { f(x); }); }
		var X = { o: o, host: o.host, st: st, say: say, calm: function () { return K.reduced(); } }, paper = !!(window.K && K.flat());
		X.prof = function (y) { var h = clamp((Y0 - y) / o.depth, 0, 1); return mix(4.66, o.foot || 2.7, Math.pow(h, 1.35)) + 0.12 * Math.sin(h * PI); };
		X.line = function (p) { return Y0 - o.depth * (1 - clamp(o.left ? o.left(p) : 1, 0, 1)); };
		me = paper && window.HoldFlat ? HoldFlat(X, Dial) : Solid(X, function () { var old = me; if (dead || !window.HoldFlat) return; me = HoldFlat(X, Dial); g.flat = true; old.free(); });
		Object.defineProperty(g, 'here', { get: function () { return me.d.x; } }); Object.defineProperty(g, 'to', { get: function () { return me.d.to; } }); Object.defineProperty(g, 'drawn', { get: function () { return me.drawn; } });
		g.go = function (p, ms) { return me.d.go(p, ms); }; g.near = function (id, ms) { st.near = id || null; return me.d.aim(ms === undefined ? 420 : ms); }; g.fit = function (p, ms) { st.pad = Object.assign({}, st.pad, p); return me.d.aim(ms || 0); };
		g.track = function (p) { me.d.track(p); };
		g.at = function (id) { return me.d.at(id); }; g.foot = function () { var d = me.d, a = d.put([0, 0, 0]); return { x: a.x, y: a.y, r: R * a.k }; }; g.glow = function (id) { if (st.glow === id) return Promise.resolve(); st.glow = id || null; return me.d.glow(); };
		g.hide = function (x) { st.hidden = !!x; if (me.faces) me.faces(); return me.d.hide(); }; g.night = function (x) { if (st.night === !!x) return; st.night = !!x; me.again(); }; g.arrive = function (ms) { return me.d.arrive(Math.min(900, ms === undefined ? 900 : ms)); };
		g.on = function (k, f) { (on[k] = on[k] || []).push(f); return g; }; g.flat = paper; g.free = function () { dead = true; me.free(); on = {}; }; g.faces = function () { if (me.faces) { me.faces(); me.d.wake(); } };
		g.freed = function () { return me.d.fr > 0.5; };
		return g;
	};

	/* ================= the dial: place, spring, finger, camera; it knows nothing of how the island is drawn ================= */
	function Dial(X, D) {
		var o = X.o, st = X.st, N = o.last, d = { x: st.pos, v: 0, to: st.pos, hid: st.hidden ? 1 : 0, fr: o.rise !== null && st.pos >= o.rise - 0.5 ? 1 : 0, lit: {}, sway: 0, sv: 0, tween: [] }, size = d.size = { w: 0, h: 0 }, raf = 0, last = 0, wait = [], memo = null, cam = null, freeing = null;
		function keep(p) { return o.whole ? p : clamp(p, 0, N); }
		/* ---- the camera: what it looks at, from which side and how high, how far off, how long its lens, and where on the host that point lies ---- */
		function clear() { var p = st.pad; return { x: p.left, y: p.top, w: Math.max(60, size.w - p.left - p.right), h: Math.max(60, size.h - p.top - p.bottom) }; }
		function put(v, P) { var x = v[0] - P.x, y = v[1] - P.y, z = v[2] - P.z, ca = Math.cos(P.a), sa = Math.sin(P.a), x1 = x * ca - z * sa, z1 = x * sa + z * ca, cu = Math.cos(P.u), su = Math.sin(P.u), k = P.f / Math.max(1, P.D - y * su - z1 * cu); return { x: P.cx + x1 * k, y: P.cy - (y * cu - z1 * su) * k, k: k, d: z1 }; }
		function rest() {
			var c = clear(), high = o.top + (o.rise === null ? 0 : 0.35), P = { x: 0, y: 0, z: 0, a: 0, u: o.up === undefined ? UP : o.up, D: FAR, f: 1, cx: 0, cy: 0 }, b = [1e9, -1e9, 1e9, -1e9], i, low = Y0 - o.depth - (o.rise === null ? 0.1 : 0.4), pts = [[-1, high, 0], [1, high, 0]], r1 = X.prof(Y0 - o.depth);
			for (i = 0; i < 24; i++) { var s = Math.sin(i / 24 * TAU), q = Math.cos(i / 24 * TAU); pts.push([s * R * 1.02, -0.1, q * R * 1.02], [s * r1, low, q * r1]); }
			pts.forEach(function (v) { var z = put(v, P); b = [Math.min(b[0], z.x), Math.max(b[1], z.x), Math.min(b[2], z.y), Math.max(b[3], z.y)]; }); var f = Math.min(c.w / (b[1] - b[0]), c.h / (b[3] - b[2])); P.f = f; P.cx = c.x + c.w / 2; P.cy = c.y + c.h / 2 - (b[2] + b[3]) / 2 * f; return P;
		}
		function near(id) { var c = clear(), a = d.anchor(id); if (!a) return rest(); return { x: a.at[0], y: a.at[1], z: a.at[2], a: a.yaw || 0, u: a.up === undefined ? 0.24 : a.up, D: 28, f: Math.min(c.w, c.h) * 0.47 / a.r * 28, cx: c.x + c.w / 2, cy: c.y + c.h / 2 }; }
		d.goal = function () { return st.near ? near(st.near) : rest(); };
		d.pose = function () { if (!cam) return memo || (memo = d.goal()); var e = cam.ease(cam.t), A = cam.from, Z = cam.to || (cam.to = d.goal()), P = {}; ['x', 'y', 'z', 'a', 'u', 'cx', 'cy'].forEach(function (k) { P[k] = mix(A[k], Z[k], e); }); P.D = mix(A.D, Z.D, e); P.f = Math.exp(mix(Math.log(A.f / A.D), Math.log(Z.f / Z.D), e)) * P.D; return P; };
		d.put = function (v) { return put(v, d.pose()); }; d.lens = function () { var P = d.pose(); return function (v) { return put(v, P); }; };
		d.rise = function () { var e = soft(d.fr); return 0.6 * e; }; d.spin = function () { return d.fr <= 0 || d.fr >= 1 ? 0 : TAU * soft(d.fr); };
		d.turn = function () { return -d.x * o.step; };
		/* where a part is now. A point on the rock's side is taken where the rock is seen at its edge, so that a plate stands clear of it */
		d.anchor = function (id) {
			var y = X.line(d.x), up = d.rise(), lo = Y0 - o.depth, a, s, r; function side(h, f) { r = X.prof(h); return [Math.sin(f) * r, h + up, Math.cos(f) * r]; }
			if (id === 'owed') return { at: side(mix(y, lo, 0.5), 0), tip: side(mix(y, lo, 0.45), o.side || 1.05), r: 3.3, up: 0.1 };
			if (id === 'own') return { at: side(mix(Y0, y, 0.5), 0), tip: side(mix(Y0, y, 0.55), o.side || 1.05), r: 3.1, up: 0.16 };
			if (id === 'pay') return { at: [0, 0.34 + up, RING], tip: [0, 0.9 + up, RING], r: 1.3, up: 0.3 };
			if (id === 'thing') return { at: [0, o.top * 0.44 + up, 0], tip: [0, o.top + up, 0], r: 3.4, up: 0.2 };
			if (id === 'turn') return { at: [0, 1, 0], tip: [-4.2, -0.75 + up, 1.2], r: 3 };
			if (id === 'coil') return { at: [-1, 0.3 + up, 2.75], tip: [-1.75, 0.3 + up, 2.85], r: 2 };
			if (id === 'chain') return { at: [0, lo - 0.5, 0], tip: [0.3, lo - 0.42, 0], r: 2.4, up: 0.05 };
			if (id === 'ring') return { at: [0, 0.3, RING], tip: [-4.5, 0.35 + up, 1.1], r: 2 };
			if (id === 'date') return { at: side(-1.5, o.dateAt || 0), tip: side(-1.5, 0.42), r: 2.3, up: 0.08, yaw: o.dateAt || 0 };
			s = o.sockets.filter(function (q) { return q.id === id; })[0]; if (s) { a = s.a + d.turn(); return { at: [Math.sin(s.a) * 4.0, 0.42, Math.cos(s.a) * 4.0], tip: [Math.sin(a) * 4.2, 0.12, Math.cos(a) * 4.2], r: 1.62, up: 0.34, yaw: s.a * 0.9, front: Math.cos(a) > 0.2 }; }
			return null;
		};
		d.at = function (id) { var a = size.w ? d.anchor(id) : null, q; if (!a) return { x: 0, y: 0, front: false }; q = d.put(a.tip || a.at); return { x: q.x, y: q.y, k: q.k, front: a.front !== false }; };
		/* ---- time ---- */
		function done() { var l = wait; wait = []; l.forEach(function (w) { w(true); }); }
		function promise() { return new Promise(function (r) { wait.push(r); d.wake(); }); }
		d.still = function () { return !d.spring && !cam && !d.hold && !d.tween.length && Math.abs(d.sway) < 0.0004 && Math.abs(d.sv) < 0.002; };
		d.wake = function () { if (!raf && d.seen !== false && !d.off && size.w && size.h) { last = last || performance.now(); raf = requestAnimationFrame(tick); } };
		function tick() {
			raf = 0; if (d.off) return; var t = performance.now(), gap = t - last, dt = clamp(gap / 1000, 0, 0.05), x0 = d.x; last = t;
			if (d.spring) { var s = d.spring; s.t += dt; var e = Math.exp(-s.z * s.om * s.t), c = Math.cos(s.w * s.t), n = Math.sin(s.w * s.t); d.x = s.to + e * (s.a * c + s.b * n); d.v = e * ((s.b * s.w - s.z * s.om * s.a) * c - (s.a * s.w + s.z * s.om * s.b) * n); if (Math.abs(d.x - s.to) < 0.004 / Math.max(0.3, o.step) && Math.abs(d.v) < 0.06) { d.x = s.to; d.v = 0; d.spring = null; X.say('stop', d.x); } }
			if (d.glide) { var q = d.glide; q.t = Math.min(1, q.t + dt * 1000 / q.ms); var was = d.x; d.x = mix(q.from, q.to, q.ease(q.t)); d.v = dt ? (d.x - was) / dt : 0; if (q.t >= 1) { d.x = q.to; d.v = 0; d.glide = d.spring = null; X.say('stop', d.x); } }
			if (cam) { cam.t = Math.min(1, cam.t + dt * 1000 / cam.ms); if (cam.t >= 1) { cam = null; memo = null; } } else if (st.near) memo = null;
			d.tween = d.tween.filter(function (w) { w.t = Math.min(1, w.t + dt * 1000 / w.ms); w.go(w.ease ? w.ease(w.t) : out(w.t)); return w.t < 1; });
			/* what stands still leans a little against the turn, and comes back */
			var v = clamp((d.hold ? d.hv || 0 : d.v) * o.step, -5, 5); d.sv += ((-v * 0.045 - d.sway) * 190 - d.sv * 24) * dt; d.sway = clamp(d.sway + d.sv * dt, -0.24, 0.24); if (!d.spring && !d.hold && !d.glide && Math.abs(d.sway) < 0.0004 && Math.abs(d.sv) < 0.002) d.sway = d.sv = 0;
			if (d.x !== x0) { st.pos = d.x; let_go(); X.say('move', d.x); } D.draw(gap); d.moved = true; if (!d.still() || d.glide) d.wake(); else { last = 0; done(); } X.say('frame');
		}
		/* the last payment: the chain lets go, and the island comes up free, turning once. Going back, it is caught again */
		function let_go(now) {
			if (o.rise === null) return; var want = d.x >= o.rise - 0.5 || (d.glide && d.glide.to >= o.rise && d.glide.t > 0.45) ? 1 : 0; if (freeing === want || (freeing === null && d.fr === want)) return; freeing = want; d.tween = d.tween.filter(function (w) { return !w.free; }); var f0 = d.fr; if (X.calm() || now) { d.fr = want; freeing = null; return; }
			d.tween.push({ free: true, t: 0, ms: want ? 560 : 320, ease: function (t) { return t; }, go: function (e) { d.fr = mix(f0, want, e); if (e >= 1) freeing = null; } });
		}
		d.jump = function (p) { p = keep(p); var was = d.x; d.spring = d.glide = null; d.v = 0; d.x = d.to = st.pos = p; memo = null; let_go(true); if (was !== p) X.say('move', p); X.say('stop', p); d.wake(); return Promise.resolve(true); };
		d.go = function (p, ms) {
			p = keep(p); if (ms === 0 || X.calm() || !size.w) return d.jump(p); d.to = p; d.glide = null; if (Math.abs(p - d.x) < 1e-4 && Math.abs(d.v) < 0.01) { d.spring = null; d.wake(); return Promise.resolve(true); }
			/* a long way is a glide with an end; a short one is a spring that takes up the finger's speed */
			if (Math.abs(p - d.x) * o.step > TAU * 1.05) { d.spring = { to: p, z: 1, om: 1, w: 1, a: 0, b: 0, t: 0 }; d.glide = { from: d.x, to: p, t: 0, ms: Math.min(880, ms || 760), ease: function (t) { return t < 0.18 ? t * t * 3.4 * 0.8 : 1 - Math.pow(1 - t, 3) * (1 - 0.18 * 0.18 * 2.72) / Math.pow(0.82, 3); } }; return promise(); }
			var T = ms || 460, z = 0.9, om = TAU / (T / 1000), w = om * Math.sqrt(1 - z * z), a = d.x - p; d.spring = { to: p, z: z, om: om, w: w, a: a, b: (d.v + z * om * a) / w, t: 0 }; return promise();
		};
		d.track = function (p) { d.spring = d.glide = null; d.v = 0; d.x = d.to = st.pos = keep(p); let_go(); X.say('move', d.x); d.wake(); };
		d.aim = function (ms) { var from = size.w && d.moved ? d.pose() : null; memo = null; if (X.calm() || !ms || !from) { cam = null; d.wake(); return Promise.resolve(true); } cam = { from: from, to: null, t: 0, ms: ms, ease: function (t) { return 1 - Math.pow(1 - t, 3.2); } }; return promise(); };
		function run(ms, go) { if (X.calm() || !size.w || !ms) { go(1); d.wake(); return Promise.resolve(true); } d.tween.push({ t: 0, ms: ms, go: go }); return promise(); }
		d.hide = function () { var a = d.hid, b = st.hidden ? 1 : 0; return a === b ? Promise.resolve(true) : run(320, function (e) { d.hid = mix(a, b, e); }); };
		d.glow = function () { var was = Object.assign({}, d.lit); return run(380, function (e) { o.sockets.forEach(function (s) { d.lit[s.id] = mix(was[s.id] || 0, st.glow === s.id ? 1 : 0, e); }); }); };
		d.arrive = function (ms) { if (X.calm() || !size.w || !ms) return d.jump(o.now); var end = o.now, from = o.from === undefined ? Math.max(0, end - 14) : o.from; d.spring = null; d.x = st.pos = from; d.v = 0; if (o.rise !== null) { d.fr = from >= o.rise - 0.5 ? 1 : 0; freeing = null; } d.to = end; d.spring = { to: end, z: 1, om: 1, w: 1, a: 0, b: 0, t: 0 }; d.glide = { from: from, to: end, t: 0, ms: ms, ease: function (t) { return 1 - Math.pow(1 - t, 3); } }; X.say('move', d.x); return promise(); };
		/* ---- the finger ---- */
		d.finger = function (node) {
			var h = null; node.style.touchAction = 'pan-y'; node.style.cursor = 'grab';
			function reach() { return RING * d.put([0, 0, RING]).k * o.step * (o.whole ? 0.62 : 1); }
			function down(e) { if (e.button || h) return; h = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: d.x, log: [[performance.now(), e.clientX]], on: false }; }
			function move(e) {
				if (!h || e.pointerId !== h.id) return; var dx = e.clientX - h.x, t = performance.now(); if (!h.on) { if (Math.abs(dx) < 7 || Math.abs(dx) < Math.abs(e.clientY - h.y)) return; h.on = true; h.x += dx > 0 ? 7 : -7; dx = e.clientX - h.x; h.x0 = d.x; d.hold = h; d.spring = d.glide = null; node.style.cursor = 'grabbing'; X.say('grab'); try { node.setPointerCapture(h.id); } catch (x) { /* it has already gone */ } }
				h.log.push([t, e.clientX]); if (h.log.length > 6) h.log.shift(); var x = h.x0 - dx / reach(), ends = !o.whole, over = ends ? (x < 0 ? x : x > N ? x - N : 0) : 0; if (over) x = x - over + over / (1 + Math.abs(over) * 1.2); d.hv = clamp((x - d.x) / 0.016, -60, 60); d.x = d.to = st.pos = x; let_go(); X.say('move', clamp(x, ends ? 0 : -1e9, ends ? N : 1e9)); d.wake();
			}
			function up(e) {
				if (!h || e.pointerId !== h.id) return; var q = h; h = null; d.hold = null; d.hv = 0; node.style.cursor = 'grab'; if (!q.on) { if (e.type === 'pointerup' && Math.hypot(e.clientX - q.x, e.clientY - q.y) < 8) press(e); return; }
				var a = q.log[0], b = q.log[q.log.length - 1], dt = performance.now() - a[0], v = dt > 12 && performance.now() - b[0] < 90 ? -(b[1] - a[1]) / dt * 1000 / reach() : 0, way;
				/* a push sends the wheel on: a small one to the next month, a hard one round a year or two */
				if (o.whole) { way = Math.abs(v) > 0.5 ? Math.sign(v) * 0.5 : 0; d.v = clamp(v, -8, 8); d.go(Math.round(d.x + way), 620); } else { way = v * 0.24 + Math.sign(v) * Math.max(0, Math.abs(v) - 9) * 0.5; d.v = clamp(v, -40, 40); d.go(Math.round(d.x + clamp(way, -24, 24)), 560); }
			}
			function press(e) { var b = node.getBoundingClientRect(), id = D.pick(e.clientX - b.left, e.clientY - b.top); if (id !== null && id !== undefined) X.say('part', id); }
			var l = [['pointerdown', down], ['pointermove', move], ['pointerup', up], ['pointercancel', up]]; l.forEach(function (q) { node.addEventListener(q[0], q[1]); }); return function () { l.forEach(function (q) { node.removeEventListener(q[0], q[1]); }); };
		};
		/* ---- the host ---- */
		function measure() { var w = X.host.clientWidth, h = X.host.clientHeight; if (w === size.w && h === size.h) return; size.w = w; size.h = h; memo = null; cam = null; if (D.sized) D.sized(); d.wake(); }
		var ro = window.ResizeObserver ? new ResizeObserver(measure) : null, io = window.IntersectionObserver ? new IntersectionObserver(function (l) { d.seen = l[l.length - 1].isIntersecting; if (d.seen) d.wake(); }) : null; if (ro) ro.observe(X.host); if (io) io.observe(X.host);
		function shown() { if (!document.hidden) { last = 0; d.wake(); } } document.addEventListener('visibilitychange', shown); measure();
		d.free = function () { d.off = true; cancelAnimationFrame(raf); if (ro) ro.disconnect(); if (io) io.disconnect(); document.removeEventListener('visibilitychange', shown); done(); }; return d;
	}
	Hold.Dial = Dial; Hold.POST = POST; Hold.RING = RING; Hold.Y0 = Y0; Hold.R = R;
	/* the month a stone of the wheel stands for while the island is at x: the nearest one that falls on it */
	Hold.month = function (i, x) { return i + 12 * Math.round((x - i) / 12); };

	/* ================= the solid one ================= */
	function Solid(X, lost) {
		var o = X.o, st = X.st, T = null, ren = null, G = null, S = null, w = { drawn: null }, unhand = null, late = 0, pr = 2, shade = true;
		var D = { draw: draw, pick: pick, sized: function () { if (ren) { pr = Math.min(window.devicePixelRatio || 1, pr); ren.setPixelRatio(pr); ren.setSize(d.size.w, d.size.h, false); } } }, d = w.d = Dial(X, D);
		import(window.THREE_URL || new URL('../../MA-497/kit/vendor/three.module.min.js', HERE).href).then(function (m) { T = m; if (d.off) return; try { start(); } catch (e) { if (window.console) console.warn('The island is drawn on paper: ' + e.message); lost(); } }, function () { if (!d.off) lost(); });
		function start() {
			ren = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' }); ren.setClearColor(0, 0); ren.shadowMap.enabled = true; ren.shadowMap.type = T.PCFShadowMap; ren.shadowMap.autoUpdate = false; ren.localClippingEnabled = true;
			var c = ren.domElement; c.setAttribute('aria-hidden', 'true'); c.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;opacity:0;transition:opacity 200ms linear'; if (X.calm()) c.style.transition = 'none';
			c.addEventListener('webglcontextlost', function (e) { e.preventDefault(); if (!d.off) lost(); }); X.host.insertBefore(c, X.host.firstChild); unhand = d.finger(c); D.sized(); build(); d.wake();
		}
		function build() {
			S = window.Stuff(T, st.night); var scene = new T.Scene(), C = B.Paint(S, o.tone), isle = new T.Group(), turn = new T.Group(), hub = new T.Group();
			C.green = Object.assign({}, C, { roof: S.c('leaf'), roof2: S.c('leaf', 'deep'), lit: S.c('leaf', 'lit').lerp(S.c('gold'), 0.16), pale: S.c('leaf', 'pale'), wash: S.c('leaf', 'wash') }); C.ground = S.c('leaf', 'pale').lerp(S.c('leaf', 'lit'), S.night ? 0.7 : 0.3);
			G = { scene: scene, cam: new T.PerspectiveCamera(20, 1, 1, 120), isle: isle, turn: turn, hub: hub, sets: {}, C: C, posts: [], marks: [], sock: {} }; G.light = S.light(scene, R * 1.5); scene.add(isle); isle.add(turn, hub);
			G.skin = function (key, planes) { var k = key + (planes ? '|' + planes.map(function (p) { return p.uuid || (p.uuid = Math.random().toString(36)); }).join() : ''); if (!G.sets[k]) G.sets[k] = { key: key, list: S.skins.map(function (m) { var c = m.clone(); if (planes) { c.clippingPlanes = planes; c.clipShadows = true; } return c; }) }; return G.sets[k].list; };
			G.dress = function (node, key, planes) { var l = G.skin(key, planes); node.traverse(function (m) { if (m.isMesh) { var at = S.skins.indexOf(m.material); if (at >= 0) m.material = l[at]; m.userData.part = m.userData.part || key; } }); return node; };
			turf(C); if (o.rough) boulder(C); else rock(C); if (o.pays) wheel(C); if (o.sockets.length) sockets(C); if (o.rise !== null || o.chained) chain(C); G.thing = THING[o.thing]({ T: T, S: S, C: C, G: G, o: o, d: d, X: X }) || {}; w.faces = G.thing.faces || null;
		}
		/* ---- the ground at the top: turf with a torn edge, and the plot the thing stands on, which does not turn with the months ---- */
		function turf(C) {
			var die = S.dice('turf ' + o.thing), n = 40, i, rim = [], inn = [], lip = [], low = [], a, r, b = S.build(), top = [], edge = [], under = [], g = C.green;
			for (i = 0; i < n; i++) { a = i / n * TAU; r = R * (0.965 + die() * 0.05); rim.push([Math.sin(a) * r, 0, Math.cos(a) * r]); inn.push([Math.sin(a) * 3.5, 0.02, Math.cos(a) * 3.5]); r *= 0.992; lip.push([Math.sin(a) * r, -0.2 - (i % 2 ? 0.3 : 0.1) * die() - 0.06, Math.cos(a) * r]); low.push([Math.sin(a) * 4.5, -0.3, Math.cos(a) * 4.5]); }
			function band(l, p, q) { for (i = 0; i < n; i++) { var j = (i + 1) % n; l.push([p[i], q[i], q[j]], [p[i], q[j], p[j]]); } } band(top, inn, rim); band(edge, rim, lip); band(under, lip, low);
			b.add(B.solid(T, top), { col: C.ground, rough: 0.03 }).add(B.solid(T, edge), { col: g.lit.clone().lerp(g.roof, 0.35), rough: 0.05 }).add(B.solid(T, under), { col: g.roof2, rough: 0.04 }); G.turn.add(G.dress(b.done('turf'), 'turf'));
			b = S.build(); var kerb = 48; b.add(new T.CylinderGeometry(HUB - 0.05, HUB - 0.05, 0.1, 40).translate(0, 0.05, 0), { col: C.ground.clone().lerp(g.lit, 0.35) }); for (i = 0; i < kerb; i++) b.add(B.wedge(T, HUB - 0.1, HUB + 0.06, (i + 0.05) / kerb * TAU, (i + 0.95) / kerb * TAU, 0.13 + (i % 3) * 0.008), { col: C.wash.clone().lerp(C.stone, (i % 4) * 0.09), rough: 0.02 }); G.hub.add(G.dress(b.done('plot'), 'plot'));
		}
		/* ---- the rock, in courses. It is built twice, in the lender's stone and in the household's ground, and a level cuts both: dark under it, green over it. The line itself is a bright band ---- */
		function wall(cols, word, grow) {
			var die = S.dice('rock ' + word), c = o.depth / o.courses, k, j, heaps = cols.map(function () { return []; }), b = S.build(), core = [], end = Y0 - o.depth, count = Math.ceil(o.courses - 0.001);
			function P(a, r, y) { return [Math.sin(a) * r, y, Math.cos(a) * r]; }
			function tri(l, a, q, e) { var ux = q[0] - a[0], uy = q[1] - a[1], uz = q[2] - a[2], vx = e[0] - a[0], vy = e[1] - a[1], vz = e[2] - a[2], nx = uy * vz - uz * vy, nz = ux * vy - uy * vx; l.push(nx * a[0] + nz * a[2] < 0 ? [a, e, q] : [a, q, e]); }
			for (k = 0; k < count; k++) {
				var yt = Y0 - k * c, yb = Math.max(end, yt - c), m = o.courses > 18 ? 11 : 13, a = die() * TAU, cuts = [], sum = 0, gy = Math.min(0.03, (yt - yb) * 0.12), rt = X.prof(yt), rb = X.prof(yb); for (j = 0; j < m; j++) { cuts.push(0.7 + die() * 0.7); sum += cuts[j]; }
				for (j = 0; j < m; j++) { var a1 = a + cuts[j] / sum * TAU, ga = 0.05 / rt, l = heaps[Math.floor(die() * heaps.length)], push = 0.04 + die() * 0.1, in0 = 0.13, mid = P((a + a1) / 2 + (die() - 0.5) * 0.1, (rt + rb) / 2 + 0.07 + push, mix(yt, yb, 0.35 + die() * 0.3)), q = [P(a + ga, rt + push * 0.4, yt - gy), P(a1 - ga, rt + push * 0.4, yt - gy), P(a1 - ga, rb + push * 0.4, yb + gy), P(a + ga, rb + push * 0.4, yb + gy)], e = [P(a, rt - in0, yt), P(a1, rt - in0, yt), P(a1, rb - in0, yb), P(a, rb - in0, yb)], z; for (z = 0; z < 4; z++) { var y = (z + 1) % 4; tri(l, q[z], q[y], mid); tri(l, e[z], e[y], q[y]); tri(l, e[z], q[y], q[z]); } a = a1; }
			}
			for (k = 0; k <= 12; k++) { var yy = Y0 - o.depth * k / 12; core.push(new T.Vector2(X.prof(yy) - 0.1, yy)); } core.push(new T.Vector2(0.01, end)); core.reverse();
			b.add(new T.LatheGeometry(core, 26), { col: grow ? S.c('leaf', 'dark') : S.c('ink') }); heaps.forEach(function (l, i) { if (l.length) b.add(B.solid(T, l), { col: cols[i], rough: 0.035 }); });
			if (grow) { /* what grows on ground that is one's own: ivy that hangs, and small flowers */
				var g = C0().green, n = 84, f, r, s, h; for (k = 0; k < n; k++) { h = Math.pow(die(), 0.9); f = die() * TAU; yy = Y0 - 0.1 - h * (o.depth - 0.3); r = X.prof(yy) + 0.1; s = 0.16 + die() * 0.2; b.add(new T.IcosahedronGeometry(s, 0), { at: P(f, r, yy), scale: [1, 1.25 + die() * 0.7, 1], turn: [0, f, 0], col: k % 3 ? g.roof : g.roof2, top: g.lit, rough: 0.06 }); if (k % 2) b.add(new T.IcosahedronGeometry(s * 0.66, 0), { at: P(f + 0.08, r, yy - s * 1.2), scale: [1, 1.5, 1], turn: [0, f, 0], col: g.roof2, top: g.roof, rough: 0.06 }); if (k % 3 === 0) b.add(new T.IcosahedronGeometry(0.075 + die() * 0.03, 0), { at: P(f - 0.05, r + s * 0.72, yy + s * 0.5), col: [S.c('cream'), S.c('gold'), S.c('c1', 'lit')][(k / 3) % 3] }); }
			}
			return b.done(word);
		}
		function C0() { return G.C; }
		/* words that are drawn wait for the page's letters, and are drawn again when they have come */
		function letters(go) { var now = G; if (document.fonts && document.fonts.load) Promise.all(['700 40px ' + face('--mp-font'), '800 40px ' + face('--mp-font-round'), '700 40px ' + face('--mp-font-round')].map(function (f) { return document.fonts.load(f, '\u00a31 Aug'); })).then(function () { if (G && G === now && !d.off) { go(); d.wake(); } }, function () { /* the system's own letters stay */ }); }
		function rock(C) {
			var s = S.night ? [S.c('stone', 'dark'), S.c('stone', 'dark').lerp(S.c('stone'), 0.16), S.c('stone', 'dark').lerp(S.c(o.tone), 0.2), S.c('stone', 'dark').lerp(S.c('ink'), 0.22)] : [S.c('stone', 'dark'), S.c('stone', 'deep'), S.c('stone', 'dark').lerp(S.c(o.tone, 'dark'), 0.5), S.c('stone', 'dark').lerp(S.c('ink'), 0.3)], g = C.green, e = S.c('sand');
			G.under = new T.Plane(new T.Vector3(0, -1, 0), 0); G.over = new T.Plane(new T.Vector3(0, 1, 0), 0);
			G.dark = G.dress(wall(s, 'owed'), 'owed', [G.under]); G.mine = G.dress(wall([g.roof.clone().lerp(g.lit, 0.3), g.roof.clone().lerp(e, 0.28), g.lit.clone().lerp(g.pale, 0.2), g.roof.clone().lerp(g.roof2, 0.3)], 'own', true), 'own', [G.over]); G.turn.add(G.dark, G.mine);
			var b = S.build(), n = 44, i; for (i = 0; i < n; i++) b.add(B.wedge(T, 0.94, 1, (i + 0.02) / n * TAU, (i + 0.98) / n * TAU, 0.11, -0.055), { col: S.c('gold', S.night ? 'base' : 'lit'), top: S.c('gold', 'pale'), glow: true }); G.level = G.dress(b.done('line'), 'line'); G.turn.add(G.level);
		}
		/* ---- a rock nobody has measured: no courses, no line; one smooth place cut into it, with the one day it was read ---- */
		function boulder(C) {
			var die = S.dice('boulder'), n = 15, rows = 7, v = [], k, i, l = [[], [], []], b = S.build(), s = S.night ? [S.c('stone', 'dark'), S.c('stone', 'dark').lerp(S.c('stone'), 0.2), S.c('stone', 'dark').lerp(S.c(o.tone), 0.24)] : [S.c('stone', 'dark'), S.c('stone', 'deep'), S.c('stone', 'dark').lerp(S.c(o.tone, 'dark'), 0.5)];
			for (k = 0; k < rows; k++) { var y = Y0 - o.depth * k / (rows - 1), row = []; for (i = 0; i < n; i++) { var a = (i + (k % 2) * 0.5 + (die() - 0.5) * 0.4) / n * TAU, r = (k === rows - 1 ? 1.5 : X.prof(y)) * (0.93 + die() * 0.13), h = k && k < rows - 1 ? (die() - 0.5) * 0.3 : k ? (die() - 0.5) * 0.6 : 0.06; row.push([Math.sin(a) * r, y + h, Math.cos(a) * r]); } v.push(row); }
			for (k = 0; k < rows - 1; k++) for (i = 0; i < n; i++) { var j = (i + 1) % n, p = v[k], q = v[k + 1], e = k % 2; l[Math.floor(die() * 3)].push(e ? [p[i], q[j], p[j]] : [p[i], q[i], p[j]]); l[Math.floor(die() * 3)].push(e ? [p[i], q[i], q[j]] : [p[j], q[i], q[j]]); }
			var bot = v[rows - 1], m = [0, Y0 - o.depth - 0.35, 0]; bot.forEach(function (p, z) { l[0].push([p, m, bot[(z + 1) % n]]); }); l.forEach(function (t, z) { b.add(B.solid(T, t), { col: s[z], rough: 0.04 }); });
			var yp = -1.62, rp = X.prof(yp) + 0.2, tilt = 0.2, b2 = S.build(), pg = new T.Group(), p2 = B.Place(S, b2).sub([0, yp, rp - 0.34], 0); pg.rotation.y = o.dateAt || 0; G.turn.add(pg); [[3.5, 1.5, 0.3, 0, s[0].clone().lerp(S.c('stone', 'pale'), S.night ? 0.2 : 0.3)], [3.16, 1.18, 0.34, 0, S.c('ink').lerp(S.c('stone', 'dark'), 0.35)]].forEach(function (q) { p2.add(new T.BoxGeometry(q[0], q[1], q[2]), { at: [0, 0, 0.1], turn: [tilt, 0, 0], col: q[4] }); });
			G.turn.add(G.dress(b.done('rock'), 'owed')); pg.add(G.dress(b2.done('plaque'), 'date'));
			var cv = document.createElement('canvas'), x = cv.getContext('2d'); cv.width = 632; cv.height = 236; 
			var tx = new T.CanvasTexture(cv), carve = function () { x.clearRect(0, 0, 632, 236); x.fillStyle = '#' + S.c('gold', S.night ? 'base' : 'lit').getHexString(T.SRGBColorSpace); x.font = '700 112px ' + face('--mp-font-round'); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(o.date, 316, 112, 590); x.fillRect(64, 190, 504, 9); tx.needsUpdate = true; }; carve(); letters(carve); tx.colorSpace = T.SRGBColorSpace; tx.anisotropy = 4; var pl = new T.Mesh(new T.PlaneGeometry(3.1, 1.158), new T.MeshBasicMaterial({ map: tx, transparent: true })); pl.position.set(0, yp - 0.014, rp - 0.34 + 0.1 + 0.185); pl.rotation.x = tilt; pl.userData.part = 'date'; pg.add(pl); G.own = [pl];
		}
		/* ---- the wheel of months: twelve paved fields, and on each the payment of its month. A post is as high as the payment; its green foot went off the loan, its gold head was interest ---- */
		function wheel(C) {
			var b = S.build(), i, g = C.green, step = TAU / 12; for (i = 0; i < 12; i++) [0, 1].forEach(function (r) { var a0 = (i - 0.5) * step + 0.03, a1 = (i + 0.5) * step - 0.03, m = (a0 + a1) / 2 + (r ? 0.06 : -0.05); [[a0, m - 0.012], [m + 0.012, a1]].forEach(function (q, z) { b.add(B.wedge(T, r ? 4.26 : HUB + 0.1, r ? 4.68 : 4.23, q[0], q[1], 0.05 + ((i + z + r) % 3) * 0.008), { col: C.wash.clone().lerp((i + z + r) % 2 ? S.c('sand') : C.pale, 0.34) }); }); }); G.turn.add(G.dress(b.done('path'), 'path'));
			for (i = 0; i < 12; i++) {
				var n = new T.Group(), p = { node: n, i: i }; n.position.set(Math.sin(i * step) * RING, 0.05, Math.cos(i * step) * RING); n.rotation.y = i * step; n.userData.slot = i;
				[['off', g.roof, g.lit, false], ['int', S.c('gold').lerp(S.c('sand'), 0.25), S.c('gold', 'pale'), false], ['offA', g.pale, g.wash, true], ['intA', S.c('gold', 'pale'), S.c('gold', 'wash'), true]].forEach(function (q) { var z = S.build(); z.box(0.5, 1, 0.36, { col: q[1], top: q[2], clear: q[3] }); p[q[0]] = G.dress(z.done(q[0]), 'pay'); n.add(p[q[0]]); });
				var f = S.build(); f.box(0.66, 0.05, 0.52, { col: C.stone }); n.add(G.dress(f.done('foot'), 'pay')); G.turn.add(n); G.posts.push(p);
			}
			b = S.build(); b.add(new T.TorusGeometry(0.5, 0.036, 5, 28).rotateX(PI / 2), { at: [0, 0.07, RING], col: C.gold, glow: true }); G.isle.add(G.ring = G.dress(b.done('ring'), 'path'));
			o.marks.forEach(function (m) { var b2 = S.build(), a = m.at * step, node; B.MARK[m.what](B.Place(S, b2), C, m); node = G.dress(b2.done(m.what), 'mark'); node.position.set(Math.sin(a + 0.2) * 4.5, 0.05, Math.cos(a + 0.2) * 4.5); node.rotation.y = a; G.turn.add(node); G.marks.push({ node: node, at: m.at }); });
		}
		function posts(x) {
			G.posts.forEach(function (p) {
				var m = Hold.month(p.i, x), q = o.pays(m), c = soft(1 - Math.abs(m - x)), h = d.hid; p.node.visible = !!q; if (!q) return; p.m = m; var a = mix(q.off, 0.5, h), b = mix(q.int, 0.5, h), was = q.ahead ? 'A' : '';
				['off', 'int', 'offA', 'intA'].forEach(function (k) { p[k].visible = (k.length > 3) === !!q.ahead; }); p['off' + was].position.y = 0.05; p['off' + was].scale.y = Math.max(0.001, a * POST); p['int' + was].position.y = 0.05 + a * POST; p['int' + was].scale.y = Math.max(0.001, b * POST); p.node.scale.set(mix(1, 1.2, c), 1, mix(1, 1.2, c));
			});
			G.marks.forEach(function (m) { m.node.visible = Math.abs(m.at - x) <= 6; });
		}
		/* ---- three empty places in the ground, each cut for what belongs in it: a square one for the payment, a round one for the rate, two small ones for the gate at the end. Touched, one fills with light,
		   and what would stand there is seen, as clear as glass, because it is not on record ---- */
		function sockets(C) {
			o.sockets.forEach(function (s) {
				var n = new T.Group(), b = S.build(), p = B.Place(S, b), ink = S.c('ink'), rim = C.wash.clone().lerp(C.stone, 0.2), z = { node: n, id: s.id }; n.position.set(Math.sin(s.a) * 4.14, 0, Math.cos(s.a) * 4.14); n.rotation.y = s.a;
				function square(x, w, dd) { [[w / 2, 0, 0.11, dd + 0.22], [-w / 2, 0, 0.11, dd + 0.22], [0, dd / 2, w, 0.11], [0, -dd / 2, w, 0.11]].forEach(function (q) { p.box(q[2], 0.15, q[3], { at: [x + q[0], 0, q[1]], col: rim, top: C.wash }); }); p.box(w, 0.06, dd, { at: [x, 0, 0], col: ink }); }
				if (s.shape === 'square') square(0, 0.86, 0.66); else if (s.shape === 'gate') { square(-0.4, 0.4, 0.44); square(0.4, 0.4, 0.44); } else { p.drum(0.48, 0.48, 0.06, { col: ink, sides: 16 }); var k; for (k = 0; k < 12; k++) b.add(B.wedge(T, 0.44, 0.6, (k + 0.05) / 12 * TAU, (k + 0.95) / 12 * TAU, 0.15), { col: rim, top: C.wash }); }
				n.add(G.dress(b.done(s.id), s.id));
				/* the light in it, and what is missing */
				var q = [], e = s.shape === 'gate' ? [[-0.4, 0.34, 0.38], [0.4, 0.34, 0.38]] : [[0, s.shape === 'square' ? 0.78 : 0.74, s.shape === 'square' ? 0.58 : 0.74]], m = new T.MeshBasicMaterial({ color: S.c('gold', S.night ? 'pale' : 'lit'), transparent: true, opacity: 0 }), beam = new T.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, depthWrite: false, side: T.DoubleSide, blending: S.night ? T.AdditiveBlending : T.NormalBlending });
				e.forEach(function (r) { var f = new T.Mesh(s.shape === 'round' ? new T.CircleGeometry(r[1] / 2, 20).rotateX(-PI / 2) : new T.PlaneGeometry(r[1], r[2]).rotateX(-PI / 2), m); f.position.set(r[0], 0.075, 0); n.add(f); q.push(f);
					var gg = s.shape === 'round' ? new T.CylinderGeometry(r[1] * 0.72, r[1] / 2, 1.5, 20, 1, true) : new T.CylinderGeometry(r[1] * 0.98, r[1] * 0.68, 1.5, 4, 1, true).rotateY(PI / 4).scale(1, 1, r[2] / r[1]), cc = [], pp = gg.attributes.position, i, hi = S.c('gold', S.night ? 'pale' : 'lit'); for (i = 0; i < pp.count; i++) { var t = pp.getY(i) > 0 ? 0 : 1; cc.push(hi.r, hi.g, hi.b, t * 0.95); } gg.setAttribute('color', new T.Float32BufferAttribute(cc, 4)); f = new T.Mesh(gg, beam); f.position.set(r[0], 0.83, 0); n.add(f); q.push(f); });
				b = S.build(); p = B.Place(S, { add: function (a, x) { x = Object.assign({}, x, { clear: true, glow: false }); b.add(a, x); } }); GHOST[s.id](p, C, S); z.ghost = G.dress(b.done('ghost ' + s.id), 'ghost ' + s.id); z.ghost.traverse(function (c) { if (c.isMesh) { c.castShadow = false; c.renderOrder = 3; } }); n.add(z.ghost); z.m = m; z.beam = beam; z.glow = q; G.turn.add(n); G.sock[s.id] = z;
			});
		}
		var GHOST = {
			payment: function (p, C, S2) { p.box(0.5, 0.46, 0.36, { at: [0, 0.1, 0], col: C.green.lit, top: C.green.pale }).box(0.5, 0.34, 0.36, { at: [0, 0.57, 0], col: S2.c('gold', 'lit'), top: S2.c('gold', 'pale') }); },
			rate: function (p, C, S2) { p.drum(0.07, 0.05, 0.62, { at: [0, 0.08, 0], col: C.lit, sides: 7 }).disc(0.4, 0.1, { at: [0, 1.02, 0], col: C.pale, sides: 18 }).disc(0.34, 0.12, { at: [0, 1.02, 0], col: C.wash, sides: 18 }).bar([-0.15, 0.84, 0.08], [0.15, 1.2, 0.08], 0.06, { col: C.roof2 }); [[-0.13, 1.13], [0.13, 0.91]].forEach(function (q) { p.disc(0.075, 0.05, { at: [q[0], q[1], 0.07], col: C.roof2, sides: 10 }); }); },
			ends: function (p, C, S2) { [-0.4, 0.4].forEach(function (x) { p.box(0.17, 0.95, 0.17, { at: [x, 0.08, 0], col: C.pale }).box(0.24, 0.06, 0.24, { at: [x, 1.03, 0], col: C.lit }).ball(0.09, { at: [x, 1.17, 0], fine: 0, col: S2.c('gold', 'lit') }); }); [0.24, 0.46, 0.68].forEach(function (y) { p.box(0.56, 0.06, 0.06, { at: [-0.18, y, 0.24], turn: [0, 0.9, 0], col: C.wash }); }); }
		};
		/* ---- the chain: it goes down to whoever lent the money. It carries no figure ---- */
		function chain(C) {
			var lo = Y0 - o.depth, b = S.build(), iron = S.c('ink').lerp(S.c('stone', 'lit'), S.night ? 0.55 : 0.2), n = G.chain = new T.Group(), c = Models.chain(S, { links: 9, pitch: 0.46 }); b.add(new T.CylinderGeometry((o.foot || 2.7) * 0.5, (o.foot || 2.7) * 0.42, 0.16, 14), { at: [0, -0.06, 0], col: iron }).add(new T.TorusGeometry(0.24, 0.075, 6, 14), { at: [0, -0.34, 0], col: iron, soft: true }); n.add(G.dress(b.done('clasp'), 'chain')); c.position.y = -0.5; n.add(G.dress(c, 'chain')); n.position.y = lo; G.scene.add(n);
		}
		/* ---- what the loan bought ---- */
		var THING = {
			home: function (Q) { var h = B.home(Q); return { set: function (x) { h.set(o.age(x)); } }; },
			letter: function (Q) { lift(Q, 'letter', 1.2, [0, 0.1, -0.15]); return {}; },
			car: function (Q) {
				lift(Q, 'car', 1.24, [0, 0.1, 0], function (x, y, z) { return (y > 0.95 && ((x > 0.75 && z < -1.12) || (x > 1.25 && y > 1.5 && y < 2.9))) || (y > 0.06 && y < 0.62 && (Math.hypot(x + 2.15, z - 0.75) < 0.46 || Math.hypot(x + 0.2, z - 2.34) < 0.5)); }); var b = S.build(), p = B.Place(S, b), iron = S.c('ink').lerp(S.c('stone', 'lit'), S.night ? 0.6 : 0.24), coil = new T.Group(), i, n = 26, link = new T.TorusGeometry(0.13, 0.042, 5, 9).applyMatrix4(new T.Matrix4().makeScale(1.55, 1, 1));
				/* the chain that held it, lying on the grass: two loose turns and a tail */
				for (i = 0; i < n; i++) { var f = i * 0.56, r = 0.62 - i * 0.008, x = i < 20 ? Math.sin(f) * r : 0.62 + (i - 20) * 0.27, z = i < 20 ? Math.cos(f) * r * 0.8 : 0.34 + Math.sin(i) * 0.1, a = i < 20 ? f : 0.2 * Math.cos(i); p.add(link, { at: [x, 0.06 + (i < 20 ? Math.floor(i / 11) * 0.1 : 0) + (i % 2) * 0.03, z], turn: [i % 2 ? PI / 2 : 0.5, a, 0], col: iron, soft: true }); }
				coil.add(G.dress(b.done('coil'), 'coil')); coil.position.set(-1.0, 0.12, 2.75); G.hub.add(coil); return { set: function () { var e = soft((d.fr - 0.45) / 0.5); coil.visible = e > 0.01; coil.scale.setScalar(Math.max(0.01, e)); coil.position.y = 0.12 + (1 - e) * 1.2; } };
			},
			card: function (Q) { return card(Q); }
		};
		/* what stands on the island in ../MA-496/1d/things.js, without that island; leaves are green here, whatever colour the loan wears */
		function lift(Q, what, k, at, leaf) { var m = Models.debt(S, { what: what, tone: o.tone }), n = new T.Group(), a = S.c('leaf', 'deep'), b = S.c('leaf', 'lit'), t = new T.Color(); if (leaf) m.node.traverse(function (c) { if (!c.geometry || !c.geometry.attributes.color) return; var p = c.geometry.attributes.position, q = c.geometry.attributes.color, i; for (i = 0; i < p.count; i++) if (leaf(p.getX(i), p.getY(i), p.getZ(i))) { t.copy(a).lerp(b, clamp((0.3 * q.getX(i) + 0.6 * q.getY(i) + 0.1 * q.getZ(i) - 0.06) * 2.6, 0, 1)); q.setXYZ(i, t.r, t.g, t.b); } }); m.node.children.slice(1).forEach(function (c) { n.add(c); }); m.node.traverse(function (c) { if (c.geometry) c.geometry.dispose(); }); n.scale.setScalar(k); n.position.set(at[0], at[1], at[2]); n.rotation.y = o.yaw || 0; G.hub.add(G.dress(n, 'thing')); }
		function card(Q) {
			var W = 7.3, H = 4.6, r = 0.36, s = new T.Shape(), x = -W / 2, y = -H / 2, C = Q.C, b = S.build(), p = B.Place(S, b), group = new T.Group(), all = [], die = S.dice('card'), i;
			s.moveTo(x + r, y); s.lineTo(x + W - r, y); s.quadraticCurveTo(x + W, y, x + W, y + r); s.lineTo(x + W, y + H - r); s.quadraticCurveTo(x + W, y + H, x + W - r, y + H); s.lineTo(x + r, y + H); s.quadraticCurveTo(x, y + H, x, y + H - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
			b.add(new T.ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: true, bevelSize: 0.035, bevelThickness: 0.035, bevelSegments: 1, curveSegments: 6 }).translate(0, 0, -0.05), { col: S.c('cream') }); group.add(G.dress(b.done('card'), 'thing'));
			var geo = new T.ShapeGeometry(s, 6), uv = geo.attributes.uv, po = geo.attributes.position; for (i = 0; i < uv.count; i++) uv.setXY(i, (po.getX(i) + W / 2) / W, (po.getY(i) + H / 2) / H);
			['front', 'back'].forEach(function (k, j) { var cv = document.createElement('canvas'); cv.width = 1168; cv.height = 736; var t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; var m = new T.Mesh(geo, new T.MeshLambertMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: S.night ? 0.4 : 0.22 })); m.position.z = j ? -0.088 : 0.088; m.rotation.y = j ? PI : 0; m.userData.part = 'thing'; m.receiveShadow = true; group.add(m); all.push({ cv: cv, t: t, k: k, m: m }); });
			/* a band of light that crosses the face as it is turned */
			var gc = document.createElement('canvas'), gx = gc.getContext('2d'), gr; gc.width = 512; gc.height = 64; gr = gx.createLinearGradient(0, 0, 512, 0); [[0, 0], [0.42, 0], [0.49, 0.5], [0.52, 0.1], [0.55, 0.34], [0.6, 0], [1, 0]].forEach(function (q) { gr.addColorStop(q[0], 'rgba(255,255,255,' + q[1] + ')'); }); gx.fillStyle = gr; gx.fillRect(0, 0, 512, 64); var gt = new T.CanvasTexture(gc), shine = []; gt.matrixAutoUpdate = true; gt.rotation = -0.5; gt.center.set(0.5, 0.5);
			[1, -1].forEach(function (q) { var m = new T.Mesh(geo, new T.MeshBasicMaterial({ map: gt, transparent: true, opacity: 0.55, depthWrite: false })); m.position.z = q * 0.096; m.rotation.y = q < 0 ? PI : 0; m.userData.part = 'thing'; group.add(m); shine.push(m); });
			Hold.cardGroup = group; group.position.set(0, 0.52 + H / 2, 0); group.rotation.x = -0.05; G.hub.add(group);
			b = S.build(); p = B.Place(S, b); [[3.9, 0.3, 1.5, 0.1], [3.3, 0.34, 1.05, 0.38]].forEach(function (q, k) { p.box(q[0], q[1], q[2], { at: [0, q[3], 0], col: k ? C.wash : C.stone, rough: 0.02 }); }); [[-2.55, 1.2, 0.34], [-2.1, 1.75, 0.24], [2.5, 1.3, 0.32], [2.95, 0.6, 0.24], [-2.9, -0.9, 0.36], [2.6, -1.4, 0.36]].forEach(function (q) { B.bush(p.sub([q[0], 0.1, q[1]]), C, q[2], die); });
			/* a mooring post, its rope loose: nothing is tied to it */
			var q2 = p.sub([1.6, 0.1, 2.35]); q2.drum(0.2, 0.17, 0.85, { col: S.c('sand'), sides: 9 }).drum(0.25, 0.25, 0.1, { at: [0, 0.85, 0], col: C.roof, sides: 9 }); [0.3, 0.4, 0.5].forEach(function (h) { q2.add(new T.TorusGeometry(0.22, 0.05, 5, 12).rotateX(PI / 2), { at: [0, h, 0], col: S.c('cream') }); }); for (i = 0; i < 9; i++) q2.ball(0.055, { at: [0.3 + i * 0.1, 0.06, 0.2 + Math.sin(i * 0.9) * 0.12], fine: 0, col: S.c('cream') });
			for (i = 0; i < 26; i++) { var a = die() * TAU, rr = 3.9 + die() * 0.8; b.add(new T.IcosahedronGeometry(0.07 + die() * 0.03, 0), { at: [Math.sin(a) * rr, 0.12 + die() * 0.05, Math.cos(a) * rr], col: [S.c('cream'), S.c('gold'), S.c('c2', 'lit')][i % 3] }); } G.hub.add(G.dress(b.done('stand'), 'plot'));
			function faces() { all.forEach(function (q) { o.face[q.k](q.cv.getContext('2d'), q.cv.width, q.cv.height, st.night); q.t.needsUpdate = true; }); } faces(); letters(faces); G.own = all.map(function (q) { return q.m; }).concat(shine);
			return { faces: faces, set: function (x) { var a = d.turn(); gt.offset.x = Math.sin(a) * 1.1 + 0.34; } };
		}
		/* ---- a frame ---- */
		function draw(gap) {
			if (!G) return; var P = d.pose(), W = d.size.w, H = d.size.h, c = G.cam, x = d.x, L = G.light, up = d.rise(), y = X.line(x), h = o.face ? 0 : d.hid;
			/* frames that come late cost pixels first, then shadows */
			if (w.drawn && w.drawn.frames > 20 && gap > 24 && gap < 200) { if (++late > 14) { late = 0; if (pr > 1) { pr = Math.max(1, pr - 0.35); ren.setPixelRatio(pr); ren.setSize(W, H, false); } else shade = false; } } else if (late) late -= 0.25;
			G.isle.position.y = up; G.turn.rotation.y = d.turn() + d.spin(); G.hub.rotation.y = (o.whole ? d.turn() : d.sway) + d.spin(); if (G.posts.length) { posts(x); G.ring.visible = !!o.pays(Math.round(x)); }
			if (G.level) { var f = clamp(o.left(x), 0, 1), line = h > 0.5 ? Y0 - o.depth * (d.fr > 0.5 && o.rise !== null ? 1 : 0) : y; G.under.constant = line + up; G.over.constant = -(line + up); G.dark.visible = line > Y0 - o.depth + 0.004; G.mine.visible = line < Y0 - 0.004; G.level.visible = h < 0.5 && f > 0.002 && f < 0.998; G.level.position.y = line; G.level.scale.set(X.prof(line) + 0.2, 1, X.prof(line) + 0.2); }
			if (G.chain) { var e = clamp(d.fr * 1.25, 0, 1); G.chain.visible = e < 0.99; G.chain.position.y = Y0 - o.depth + (d.fr > 0 ? 0 : up) - e * e * 11; G.chain.rotation.z = e * 0.3; G.chain.rotation.y = o.whole ? d.turn() : 0; }
			Object.keys(G.sock).forEach(function (k) { var z = G.sock[k], q = d.lit[k] || 0; z.m.opacity = mix(0.1, 1, q); z.beam.opacity = q * (S.night ? 0.55 : 0.66); z.glow.forEach(function (n) { if (n.material === z.beam) { n.visible = q > 0.01; n.scale.y = mix(0.3, 1, q); } }); z.ghost.visible = q > 0.02; z.ghost.scale.set(1, Math.max(0.01, soft(q)), 1); });
			if (G.thing.set) G.thing.set(x);
			L.set(clamp(o.hour(x), -0.3, 1), { x: 0, y: -0.6, z: 0 }); L.sun.shadow.normalBias = 0.022; L.sun.shadow.bias = -0.0004; L.sky.intensity *= 1.06;
			c.fov = 2 * Math.atan(H / 2 / P.f) * 180 / PI; c.aspect = W / H; c.near = Math.max(1, P.D - 15); c.far = P.D + 18; c.position.set(P.x + Math.sin(P.a) * Math.cos(P.u) * P.D, P.y + Math.sin(P.u) * P.D, P.z + Math.cos(P.a) * Math.cos(P.u) * P.D); c.rotation.set(-P.u, P.a, 0, 'YXZ'); c.setViewOffset(W, H, W / 2 - P.cx, H / 2 - P.cy, W, H); c.updateMatrixWorld(true);
			ren.shadowMap.needsUpdate = shade; if (!shade) L.sun.castShadow = false; ren.render(G.scene, c); w.drawn = { triangles: ren.info.render.triangles, calls: ren.info.render.calls, frames: (w.drawn ? w.drawn.frames : 0) + 1, solid: true, pr: pr }; if (ren.domElement.style.opacity !== '1') ren.domElement.style.opacity = '1';
		}
		function pick(x, y) {
			if (!G) return null; var v = new T.Vector2(x / d.size.w * 2 - 1, 1 - y / d.size.h * 2), ray = new T.Raycaster(), best = null, far = 34, hit, k; ray.setFromCamera(v, G.cam);
			/* a socket, and a month, are wider for a finger than they are drawn */
			Object.keys(G.sock).forEach(function (s) { var q = d.at(s), l = Math.hypot(q.x - x, q.y - y); if (q.front && l < far) { far = l; best = s; } }); if (best) return best;
			hit = ray.intersectObject(G.isle, true).filter(function (h) { for (var n = h.object; n; n = n.parent) if (!n.visible) return false; return !(h.object.material.clippingPlanes || []).some(function (p) { return p.distanceToPoint(h.point) < 0; }); })[0]; if (!hit) return null; k = hit.object.userData.part || '';
			if (k === 'pay') { for (var n = hit.object; n && n.userData.slot === undefined; n = n.parent); if (n) { var m = Hold.month(n.userData.slot, d.x); return Math.abs(m - Math.round(d.x)) < 1 ? 'pay' : { at: m }; } } return { thing: 'thing', owed: 'owed', own: 'own', chain: 'chain', date: 'date', coil: 'coil', plot: 'thing', turf: 'own', line: 'owed' }[k] || (o.thing === 'home' && /^(base|rose|roof|owed|rest|body)$/.test(k) ? 'thing' : null);
		}
		function scrap() { if (!G) return; G.scene.traverse(function (m) { if (m.isMesh) m.geometry.dispose(); }); (G.own || []).forEach(function (m) { if (m.material.map) m.material.map.dispose(); m.material.dispose(); }); Object.keys(G.sets).forEach(function (k) { G.sets[k].list.forEach(function (m) { m.dispose(); }); }); if (G.light.sun.shadow.map) G.light.sun.shadow.map.dispose(); S.free(); G = null; }
		w.free = function () { d.free(); if (unhand) unhand(); scrap(); if (ren) { ren.dispose(); ren.domElement.remove(); ren = null; } }; w.again = function () { if (!T || !ren) return; scrap(); build(); d.wake(); };
		/* for whoever makes the still pictures of d2/stills.js; no page calls it */
		w.parts = function () { return { G: G, ren: ren, T: T }; }; Hold.last = w; return w;
	}
	function face(v) { return getComputedStyle(document.documentElement).getPropertyValue(v).trim() || 'sans-serif'; }
	Hold.font = face;
})();
