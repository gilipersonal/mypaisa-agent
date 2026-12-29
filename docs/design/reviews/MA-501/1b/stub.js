/* MA-501, option 1b: stands in for 1b/grow.js (the island that grows) until it is there, and steps aside by itself once it is. Plain on purpose.
   A place on the dial is a stop's number, from 0; between two stops it is a fraction. */
(function () {
	'use strict';
	var HERE = (document.currentScript && document.currentScript.src) || location.href;

	/* a file still being written has the engine, and not yet every thing in it: each kind of record steps aside on its own */
	var real = window.Grow; function has(r) { var k = window.GrowKit && GrowKit.KIND; return !!real && (!k || !!k[r.values ? 'home' : r.quarters ? 'deposit' : r.app ? 'account' : 'savings']); }
	window.Grow = function (o) { return has(o.record || {}) ? real(o) : fake(o); };
	var fake = function (o) {
		var host = o.host, S = o.story, on = {}, t = Math.max(0, S.stops.findIndex(function (s) { return s.id === S.here; })), pad = { top: 0, right: 0, bottom: 0, left: 0 }, g = { stub: true, stops: S.stops, parts: S.parts || [] }, raf = 0, T = null, ren = null, scene, cam, thing, light, box, look = 0, dead = false, R = 3.2, trip = 0;
		var KIND = { property: 'property', deposits: 'deposits', investments: 'investments', cash: 'cash', pensions: 'pensions' }[{ c1: 'property', c2: 'pensions', c3: 'cash', c4: 'investments', c5: 'deposits' }[S.tone]];
		function say(k, x) { (on[k] || []).forEach(function (f) { f(x); }); }
		Object.defineProperty(g, 'here', { get: function () { return t; } });
		function draw() { if (!ren || dead) return; cancelAnimationFrame(raf); raf = requestAnimationFrame(function () { thing.rotation.y = 0.35 - t * 0.5 + look; light.set(0.1, { x: 0, y: 1, z: 0 }); ren.render(scene, cam); say('frame'); }); }
		function size() {
			var W = host.clientWidth, H = host.clientHeight; if (!ren || !W || !H) return; ren.setSize(W, H, false); ren.domElement.style.width = W + 'px'; ren.domElement.style.height = H + 'px'; cam.aspect = W / H; cam.clearViewOffset();
			var w = W - pad.left - pad.right, h = H - pad.top - pad.bottom, d = 21, half = Math.max(5.9 * H / h / 2, 7.4 * H / w / 2); cam.fov = 2 * Math.atan(half / d) * 180 / Math.PI; cam.position.set(0, 1 + d * 0.3, d * 0.954); cam.lookAt(0, 1, 0);
			cam.setViewOffset(W, H, W / 2 - (pad.left + w / 2), H / 2 - (pad.top + h / 2), W, H); cam.updateProjectionMatrix(); draw();
		}
		function start(m) {
			T = m; if (dead) return; ren = new T.WebGLRenderer({ antialias: true, alpha: true }); ren.setPixelRatio(Math.min(2, devicePixelRatio || 1)); ren.shadowMap.enabled = true; ren.shadowMap.type = T.PCFShadowMap; ren.domElement.style.cssText = 'position:absolute;inset:0;display:block'; host.appendChild(ren.domElement); cam = new T.PerspectiveCamera(20, 1, 1, 80); build(); size();
		}
		function build() { var St = window.Stuff(T, g.dark), made = window.Models[KIND](St, { recs: [{ id: 'a', size: 1, when: '' }], r: R, tone: S.tone, seed: 'one' }); scene = new T.Scene(); thing = new T.Group(); thing.add(made.node || made); box = new T.Box3().setFromObject(thing); thing.position.y = -(box.max.y + box.min.y) / 2 + 1; scene.add(thing); light = St.light(scene, R * 1.4); }
		function run(to, ms) { var a = t, my = ++trip, t0 = performance.now(); if (!ms || o.calm) { t = to; say('move', t); draw(); say('stop', S.stops[Math.round(t)].id); return Promise.resolve(); } return new Promise(function (ok) { (function f(q) { if (my !== trip) return ok(); var p = Math.min(1, Math.max(0, (q - t0) / ms)); t = a + (to - a) * (1 - Math.pow(1 - p, 3)); say('move', t); draw(); if (p < 1) requestAnimationFrame(f); else { say('stop', S.stops[Math.round(t)].id); ok(); } })(t0); }); }
		g.go = function (x, ms) { var i = typeof x === 'number' ? x : S.stops.findIndex(function (s) { return s.id === x; }); return run(Math.max(0, Math.min(S.stops.length - 1, i)), ms == null ? 340 : ms); };
		g.turn = function (d) { return g.go(Math.max(0, Math.min(S.stops.length - 1, Math.round(t) + d)), 340); };
		g.near = function () { return Promise.resolve(); }; g.look = function (a) { look = a; draw(); return Promise.resolve(); };
		g.at = function (id) { var i = g.parts.findIndex(function (p) { return p.id === id; }), w = host.clientWidth - pad.left - pad.right, h = host.clientHeight - pad.top - pad.bottom; return i < 0 ? null : { x: pad.left + w * 0.5, y: pad.top + h * (0.6 - 0.24 * i), front: true }; };
		g.foot = function () { var w = host.clientWidth - pad.left - pad.right; return { x: pad.left + w / 2, y: host.clientHeight - pad.bottom, r: Math.min(w * 0.4, 240) }; };
		g.fit = function (p) { pad = Object.assign({}, pad, p); size(); }; g.night = function (x) { g.dark = !!x; if (ren) { build(); size(); } }; g.hide = g.light = function () { draw(); }; g.arrive = function () { return Promise.resolve(); };
		g.free = function () { dead = true; cancelAnimationFrame(raf); if (ren) { ren.dispose(); ren.domElement.remove(); } }; g.on = function (k, f) { (on[k] = on[k] || []).push(f); };
		var d0 = null; host.style.touchAction = 'pan-y';
		host.addEventListener('pointerdown', function (e) { d0 = { x: e.clientX, t: t, far: false }; trip++; }); addEventListener('pointermove', function (e) { if (!d0 || dead) return; var dx = e.clientX - d0.x; if (!d0.far && Math.abs(dx) < 7) return; d0.far = true; t = Math.max(-0.15, Math.min(S.stops.length - 0.85, d0.t - dx / 130)); say('move', t); draw(); });
		addEventListener('pointerup', function () { if (!d0) return; var f = d0.far; d0 = null; if (f) run(Math.max(0, Math.min(S.stops.length - 1, Math.round(t))), 300); });
		g.dark = !!o.night; if (!K.flat()) import(new URL('../../MA-497/kit/vendor/three.module.min.js', HERE).href).then(start, function () {});
		new ResizeObserver(size).observe(host); return g;
	};
})();
