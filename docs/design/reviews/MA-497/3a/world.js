/* MA-497, option 3a: the world. Five islands on a ring that turns under the finger, one sun over them, stones on chains below, and one long lens looking on.
   World(o) keeps the contract in kit/blend.md, "World(o)". It is drawn only when something has moved; if anything in 3D fails, WorldFlat takes over where it stood.

   Beyond the contract, all of it optional:
   o.stones[].links   how many links its chain has (else every chain has three, and says nothing)
   o.sun === false    no sun or moon in the sky (a page that draws its own). Or a function (t) -> { x, y } in px of the host: where the page's own sun stands at t; its disc is
                      left to the page, and its glow, and the rays of the last day, come from there
   o.arrive === false no arrival
   w.arc(t)           where the sun stands at t, 0..1, in px of the host, so that a slider can lie along its way     w.sun() where it is now
   w.at(id)           also gives box {l, t, r, b}, low {x, y} (the foot of the thing, or the tip of an island's rock) and size (half its width in px)
   w.arrive()         plays the arrival again      w.night(on)   the other light, in place
   w.order(kind)      the ids of its things in the order a swipe meets them, from left to right
   w.on('thing', f)   the thing in front has changed, at level 2 ('front' is said too)
   An element in the host that must keep its own drags wears data-still; a slider, a field and a select always do. */
(function () {
	'use strict';
	var TAU = Math.PI * 2, LENS = 20, HALF = Math.tan(LENS / 2 * Math.PI / 180), U = 5, HERE = (document.currentScript && document.currentScript.src) || location.href, THREE = null;
	function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
	function mix(a, b, t) { return a + (b - a) * t; }
	function soft(x) { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }
	function geo(a, b, t) { return Math.exp(mix(Math.log(Math.max(a, 1e-5)), Math.log(Math.max(b, 1e-5)), t)); }
	function wrap(a) { a = (a + Math.PI) % TAU; return (a < 0 ? a + TAU : a) - Math.PI; }
	/* a move that leaves gently and lands gently, a little sooner than it left */
	function glide(t) { return t < 0.42 ? 0.5 * Math.pow(t / 0.42, 2.4) * 0.84 : 1 - 0.58 * Math.pow((1 - t) / 0.58, 3); }
	function out(t) { return 1 - Math.pow(1 - t, 3); }
	function fall(t) { return t * t; }

	/* ---- colours, mixed from the app's tokens ---- */
	function hex(h) { return [1, 3, 5].map(function (i) { return parseInt(h.slice(i, i + 2), 16) / 255; }); }
	function blend(a, b, t) { return [0, 1, 2].map(function (i) { return a[i] + (b[i] - a[i]) * t; }); }
	var C1 = hex('#C2381F'), C2 = hex('#2453C9'), C4 = hex('#8A5300'), C5 = hex('#6B3FB8'), CORAL = hex('#FF6B4F'), CREAM = hex('#FCEED6'), GOLD = hex('#F6BC4F'), WHITE = [1, 1, 1], INK = hex('#13213A'), INK2 = hex('#1C2E4D'), BLACK = hex('#0A0F18');
	/* the sky from its top to the horizon, the three folds of land, the sun, its glow, the cloud's face, belly and back. Four hours by day, three by night */
	var HOURS = {
		day: [
			{ t: 0, sky: [blend(WHITE, C2, 0.47), blend(WHITE, C2, 0.33), blend(blend(WHITE, C5, 0.17), CORAL, 0.1), blend(CREAM, CORAL, 0.26)], land: [blend(blend(WHITE, C5, 0.2), CORAL, 0.16), blend(WHITE, C4, 0.24), blend(WHITE, C4, 0.33)], sun: blend(CREAM, GOLD, 0.3), glow: WHITE, cloud: [WHITE, blend(WHITE, C5, 0.13), blend(WHITE, C2, 0.17)] },
			{ t: 0.4, sky: [blend(WHITE, C2, 0.5), blend(WHITE, C2, 0.34), blend(WHITE, C2, 0.16), blend(CREAM, WHITE, 0.4)], land: [blend(WHITE, C2, 0.2), blend(WHITE, C4, 0.22), blend(WHITE, C4, 0.31)], sun: blend(CREAM, WHITE, 0.4), glow: WHITE, cloud: [WHITE, blend(WHITE, C2, 0.13), blend(WHITE, C2, 0.2)] },
			{ t: 0.8, sky: [blend(WHITE, C2, 0.46), blend(blend(WHITE, C2, 0.28), CORAL, 0.08), blend(CREAM, CORAL, 0.2), blend(CREAM, GOLD, 0.36)], land: [blend(blend(WHITE, C5, 0.24), GOLD, 0.26), blend(blend(WHITE, C4, 0.26), GOLD, 0.18), blend(blend(WHITE, C4, 0.36), GOLD, 0.16)], sun: blend(CREAM, GOLD, 0.6), glow: CREAM, cloud: [blend(WHITE, CREAM, 0.6), blend(CREAM, CORAL, 0.2), blend(CREAM, C5, 0.18)] },
			{ t: 1, sky: [blend(blend(WHITE, C5, 0.42), C2, 0.22), blend(blend(WHITE, C5, 0.26), CORAL, 0.3), blend(CREAM, CORAL, 0.5), blend(CREAM, GOLD, 0.66)], land: [blend(blend(CREAM, C5, 0.32), CORAL, 0.34), blend(blend(WHITE, C4, 0.38), CORAL, 0.2), blend(blend(WHITE, C4, 0.46), GOLD, 0.22)], sun: blend(CREAM, WHITE, 0.45), glow: blend(CREAM, GOLD, 0.35), cloud: [blend(CREAM, CORAL, 0.07), blend(CREAM, CORAL, 0.4), blend(blend(CREAM, CORAL, 0.35), C5, 0.24)] }
		],
		dark: [
			{ t: 0, sky: [blend(BLACK, INK, 0.75), blend(INK, C2, 0.13), blend(INK2, C5, 0.26), blend(INK2, C5, 0.46)], land: [blend(INK2, C5, 0.27), blend(INK, C2, 0.13), blend(BLACK, INK, 0.7)], sun: blend(CREAM, WHITE, 0.4), glow: blend(WHITE, C2, 0.45), cloud: [blend(INK2, C2, 0.32), blend(INK2, C2, 0.14), blend(INK2, C5, 0.18)] },
			{ t: 0.7, sky: [blend(BLACK, INK, 0.75), blend(INK, C2, 0.17), blend(INK2, C5, 0.32), blend(INK2, C5, 0.56)], land: [blend(INK2, C5, 0.3), blend(INK, C2, 0.15), blend(BLACK, INK, 0.75)], sun: blend(CREAM, WHITE, 0.2), glow: blend(WHITE, C5, 0.4), cloud: [blend(INK2, C2, 0.36), blend(INK2, C5, 0.18), blend(INK2, C5, 0.26)] },
			{ t: 1, sky: [blend(BLACK, INK, 0.8), blend(INK, C5, 0.32), blend(blend(INK2, C5, 0.5), CORAL, 0.16), blend(blend(INK2, C5, 0.4), CORAL, 0.46)], land: [blend(blend(INK2, C5, 0.4), CORAL, 0.16), blend(INK, C5, 0.2), blend(BLACK, INK, 0.8)], sun: blend(CREAM, GOLD, 0.35), glow: blend(GOLD, CORAL, 0.4), cloud: [blend(blend(INK2, C5, 0.42), CORAL, 0.2), blend(INK2, C5, 0.36), blend(INK2, C5, 0.26)] }
		]
	};
	function hourOf(list, t) {
		var i = 0; while (i < list.length - 2 && t > list[i + 1].t) i++;
		var a = list[i], b = list[i + 1], f = soft((t - a.t) / (b.t - a.t)), all = function (k) { return a[k].map(function (c, j) { return blend(c, b[k][j], f); }); };
		return { sky: all('sky'), land: all('land'), cloud: all('cloud'), sun: blend(a.sun, b.sun, f), glow: blend(a.glow, b.glow, f) };
	}

	/* ---- the sky: one sheet behind everything. A long gradient, the sun or the moon cut from paper, stars, and three folds of land, each sliding at its own depth ---- */
	var SKY_V = 'varying vec2 vP; uniform vec2 uRes; void main() { vP = vec2(position.x * 0.5 + 0.5, 0.5 - position.y * 0.5) * uRes; gl_Position = vec4(position.xy, 1.0, 1.0); }';
	var SKY_F = [
		'precision highp float; varying vec2 vP; uniform vec2 uRes; uniform vec3 uSky[4]; uniform vec3 uLand[3]; uniform vec3 uSunC; uniform vec3 uGlow; uniform vec4 uSun; uniform vec3 uY; uniform vec3 uX; uniform float uNight; uniform float uPx; uniform float uUnit; uniform float uDawn; uniform float uStar; uniform float uDisc;',
		'float h1(float n) { return fract(sin(n * 91.345 + 4.1) * 4375.85); } float h2(vec2 q) { return fract(sin(dot(q, vec2(12.9898, 78.233))) * 43758.5453); }',
		/* a far hill has straight sides, one lit and one in shade; a near one is a long soft dune */
		'vec2 hills(float x, float s) { float i = floor(x), f = fract(x), a = h1(i + s), b = h1(i + 1.0 + s); return vec2(mix(a, b, f), b - a); }',
		'float dune(float x) { return 0.5 + 0.27 * sin(x) + 0.16 * sin(x * 2.13 + 1.3) + 0.07 * sin(x * 4.7 + 0.4); }',
		'float edge(float d) { return smoothstep(-0.7, 0.7, d / uPx); }',
		'void main() { vec2 p = vP; float hz = max(uY.x + uUnit * 0.2, uRes.y * 0.5), t = clamp(p.y / hz, 0.0, 1.0);',
		'vec3 c = t < 0.38 ? mix(uSky[0], uSky[1], smoothstep(0.0, 1.0, t / 0.38)) : t < 0.72 ? mix(uSky[1], uSky[2], smoothstep(0.0, 1.0, (t - 0.38) / 0.34)) : mix(uSky[2], uSky[3], smoothstep(0.0, 1.0, (t - 0.72) / 0.28));',
		/* a few stars, never where the horizon glows */
		'if (uNight > 0.5 && uStar > 0.01) { vec2 g = p / 74.0, k = floor(g); float r = h2(k); if (r > 0.6) { vec2 o = 0.2 + 0.6 * vec2(h2(k + 3.1), h2(k + 7.7)); float d = length((g - k - o) * 74.0), z = 0.7 + 0.9 * h2(k + 1.7); c = mix(c, vec3(1.0), (1.0 - smoothstep(z - 0.4, z + 0.5, d)) * (0.35 + 0.5 * h2(k + 5.3)) * uStar * (1.0 - smoothstep(0.45, 0.85, t))); } }',
		'vec2 q = p - uSun.xy; float d = length(q), R = uSun.z;',
		'if (uSun.w > 0.0) { float far = max(uRes.x, uRes.y);',
		/* the last day: broad paper rays, then the rings of its glow, then the sun */
		'if (uDawn > 0.001) { float a = atan(q.y, q.x) * 12.0 / 3.14159265, w = abs(fract(a) - 0.5) - 0.25; float e = max(d, 1.0) * 3.14159265 / 12.0; c = mix(c, uGlow, edge(w * e) * edge(d - R * 2.5) * uDawn * (uNight > 0.5 ? 0.13 : 0.3) * (1.0 - smoothstep(R, far * 1.05, d))); }',
		'float k = (uNight > 0.5 ? 0.09 : 0.2) + 0.12 * uDawn; c = mix(c, uGlow, k * exp(-d * d / (R * R * 26.0)) * uSun.w); c = mix(c, uGlow, edge(R * 2.5 - d) * k * uSun.w); c = mix(c, uGlow, edge(R * 1.68 - d) * k * 1.35 * uSun.w);',
		'float disc = edge(R - d); if (uNight > 0.5) disc *= 1.0 - edge(R * 0.94 - length(q - vec2(R * 0.52, -R * 0.24))) * (1.0 - 0.0 * uDawn); c = mix(c, uSunC, disc * uDisc); }',
		'float u = uUnit; vec2 h = hills(p.x / (u * 1.05) + uX.x, 3.0); float y = uY.x - h.x * u * 0.6; vec3 far0 = mix(uLand[0], uSky[3], 0.5);',
		'float lee = 1.0 - smoothstep(-0.012, 0.012, hills((p.x - (p.y - y) * 0.62) / (u * 1.05) + uX.x, 3.0).y); vec3 f = mix(far0, mix(uSky[3], uLand[0], lee), mix(0.2, 0.62, lee)); f = mix(f, uSky[3], smoothstep(0.0, u * 0.62, p.y - y) * 0.97); c = mix(c, f, edge(p.y - y));',
		'y = uY.y - dune(p.x / (u * 1.25) + uX.y) * u * 0.42; f = mix(uLand[1], uSky[3], 0.34 * (1.0 - smoothstep(0.0, u * 0.7, p.y - y))); c = mix(c, f, edge(p.y - y));',
		'y = uY.z - dune(p.x / (u * 2.1) + uX.z + 2.0) * u * 0.3; f = mix(mix(uLand[2], uLand[1], 0.62), uLand[2], smoothstep(0.0, u * 1.5, p.y - y)); c = mix(c, f, edge(p.y - y));',
		/* the grain of the paper; it also keeps the long gradient from showing its steps */
		'c += (h2(floor(p / uPx)) - 0.5) * (uNight > 0.5 ? 0.013 : 0.016); gl_FragColor = vec4(c, 1.0); }'
	].join('\n');
	/* 2a's own clouds: a heaped head on a flat foot, and the shade under it */
	var HEAD = ['M4 40 Q-4 26 14 24 Q14 8 34 10 Q44 -6 64 4 Q84 -4 92 14 Q112 12 112 28 Q126 30 120 40', 'M2 30 Q0 16 18 17 Q22 2 42 7 Q58 -2 68 10 Q88 6 90 20 Q104 20 100 30', 'M2 22 Q2 10 18 12 Q28 0 44 7 Q60 2 64 13 Q78 12 76 22'];
	var BELLY = ['M4 40 Q0 32 8 28 Q20 34 34 29 Q50 36 66 28 Q86 35 100 28 Q114 32 120 40', 'M2 30 Q1 23 9 21 Q22 27 38 21 Q56 28 70 21 Q86 27 101 26 L100 30', 'M2 22 Q3 16 12 17 Q28 21 42 16 Q58 21 76 18 L76 22'], WIDE = [122, 104, 80], TALL = [40, 30, 22];
	/* where the clouds hang: which one, how wide, how high in the sky (0 the top, 1 the horizon), where it starts, how far off it is (0 far, 1 near) */
	var CLOUDS = [[1, 0.6, 0.29, 0.86, 0.1], [2, 0.46, 0.43, 0.3, 0.06], [2, 0.5, 0.62, 0.68, 0.12], [0, 1, 0.33, 0.05, 0.4], [1, 0.86, 0.56, 0.94, 0.46], [0, 1.5, 0.82, 0.42, 0.85], [0, 1.25, 0.71, 0.0, 0.72]];

	/* ---- plain solids that stand in for a model that is not there, or that failed ---- */
	var STAND = {
		isle: function (S, o) { var b = S.build(), r = o.r, die = S.dice('stand' + o.tone), pts = [], i; for (i = 0; i < 18; i++) { var a = i / 18 * TAU, k = r * (0.98 + 0.09 * (die() - 0.5)); pts.push([Math.cos(a) * k, Math.sin(a) * k]); } b.slab(pts, 0.3, { at: [0, -0.3, 0], col: S.c(o.tone, 'lit'), top: S.c(o.tone, 'pale') }); b.drum(r * 0.12, r * 0.95, r * 0.8, { at: [0, -r * 0.8 - 0.28, 0], sides: 9, col: S.c(o.tone, 'dark'), top: S.c(o.tone), rough: 0.05 }); return { node: b.done('isle'), r: r, hooks: [[0, -r * 0.85, 0], [r * 0.6, -r * 0.4, r * 0.3], [-r * 0.6, -r * 0.4, r * 0.3], [r * 0.2, -r * 0.5, r * 0.6]] }; },
		stone: function (S, o) { return S.build().box(o.w, o.w * 0.5, o.w, { col: S.c('stone', 'deep'), top: S.c('stone'), rough: 0.03 }).done('stone'); },
		chain: function (S, o) { var b = S.build(), i; for (i = 0; i < o.links; i++) b.drum(o.pitch * 0.2, o.pitch * 0.2, o.pitch * 0.86, { at: [0, -(i + 1) * o.pitch, 0], sides: 6, col: S.c('ink') }); return b.done('chain'); },
		kind: function (S, o) {
			var g = new S.T.Group(), I = STAND.isle(S, o), things = {}, n = o.recs.length; g.add(I.node);
			o.recs.forEach(function (q, i) { var a = i * 2.4, d = n < 2 ? 0 : Math.sqrt((i + 0.4) / n) * o.r * 0.78, s = Math.max(0.12, q.size) * o.r * Math.min(0.5, 1.1 / Math.sqrt(n)), b = S.build(); if (i < 40) { b.box(s, s, s * 0.8, { col: S.c('cream') }); b.roof(s * 1.2, s * 0.6, s, { at: [0, s, 0], col: S.c(o.tone) }); } var m = b.done(q.id), at = [Math.sin(a) * d, 0, -Math.cos(a) * d]; m.position.set(at[0], 0, at[2]); g.add(m); things[q.id] = { at: at, h: s * 1.6, r: s * 0.6, node: m }; });
			return { node: g, things: things, hooks: I.hooks };
		}
	};

	window.World = function (o) {
		var w = {}, host = o.host, ears = {}, flat = null, dead = false, T = null, S = null, ren = null, G = null, size = { w: 0, h: 0 }, raf = 0, seen = true, dirty = false, moved = false, told = false;
		var kinds = (o.kinds || []).filter(function (k) { return k.total > 0; }), stones = o.stones || [], N = kinds.length, idx = {}, night = !!o.night, hidden = !!o.hidden;
		var me = { level: 0, thing: null }, front = 0, lead = 0, leap = null, pad = { top: 0, right: 0, bottom: 0, left: 0 };
		/* everything that moves is a number in p; tw moves it there. turn (which island is in front, in steps round the ring) and step (which thing) belong to the hand and its spring */
		var p = { e1: 0, e2: 0, hour: 0, hid: hidden ? 1 : 0, above: 0, dim: 0, was: 0, rise: 1, pt: 0, pr: 0, pb: 0, pl: 0 }, tw = {}, turn = { x: 0, v: 0, to: 0, s: null }, step = { x: 0, v: 0, to: 0, s: null }, swing = { q: 0, v: 0 }, last = 0, wasV = 0;
		kinds.forEach(function (k, i) { idx[k.id] = i; p['l' + i] = 0; p['s' + i] = 1; }); stones.forEach(function (s) { p['a:' + s.id] = s.amount; p['d:' + s.id] = s.amount > 0 ? 0 : 1; });
		function calm() { return !!o.calm || !!(window.K && window.K.reduced && window.K.reduced()); }
		function say(k, v) { (ears[k] || []).slice().forEach(function (f) { f(v); }); }

		/* ---- one scale for land and stone, from zero ---- */
		var most = Math.max.apply(null, [1].concat(kinds.map(function (k) { return k.total; }), stones.map(function (s) { return s.amount * 0.8; }))), PER = Math.PI * U * U / most;
		function land(i, h) { return mix(Math.sqrt(kinds[i].total * PER / Math.PI), U * 0.62, h == null ? p.hid : h); }
		function block(a) { return a <= 0 ? 0 : mix(Math.sqrt(a * PER), U * 0.27, p.hid); }

		/* ---- the ring: islands stand further apart where they are larger, so the gaps look even. closed is false for one or two, which cannot go round ---- */
		var closed = N > 2, GAP = [], SLOPE = [], RING = [0], reach = 1;
		function lay() {
			var i, g = [], sum = 0; for (i = 0; i < N; i++) { g[i] = land(i) + land((i + 1) % N); reach = i ? Math.max(reach, g[i]) : g[i]; } g = g.map(function (x) { return x + 0.55 * reach; }); g.forEach(function (x) { sum += x; });
			for (i = 0; i < N; i++) { GAP[i] = closed ? TAU * mix(1 / N, g[i] / sum, 0.32) : 1.25; RING[i] = i ? RING[i - 1] + GAP[i - 1] : 0; }
			for (i = 0; i < N; i++) { var a = GAP[(i + N - 1) % N], b = GAP[i]; SLOPE[i] = 2 * a * b / (a + b); }
			if (N === 1) reach = land(0) * 1.6;
		}
		function angle(t) {
			if (!closed) return t * 1.25; var c = Math.floor(t / N), u = t - c * N, i = Math.min(N - 1, Math.floor(u)), f = u - i, g = GAP[i], a = SLOPE[i], b = SLOPE[(i + 1) % N];
			return c * TAU + RING[i] + ((g * (3 - 2 * f) + b * (f - 1)) * f + a * (1 - f) * (1 - f)) * f;
		}
		function nearest(t) { return closed ? ((Math.round(t) % N) + N) % N : clamp(Math.round(t), 0, Math.max(0, N - 1)); }

		/* ---- where each island stands: on the ring, close to, or seen from straight above ---- */
		var clear = { w: 1, h: 1, q: 1 }, RX = 8, RZ = 8, X1 = 8, UP0 = 0.24, UP1 = 0.3, RAISE = 1, pack = null;
		function fitted() { clear.w = Math.max(120, size.w - p.pl - p.pr); /* under a sheet at its full height the picture keeps its size and runs on beneath it */ clear.h = Math.max(120, size.h - p.pt - p.pb, Math.min(size.h - p.pt, clear.w * 0.36)); var q = clear.q = clamp((clear.w / clear.h - 0.8) / 0.65, 0, 1); RX = reach * mix(0.86, 1.36, q); RZ = reach * mix(1.12, 1.05, q); UP0 = mix(0.29, 0.19, q) - 0.045 * clamp((clear.w / clear.h - 1.5) / 1.1, 0, 1); RAISE = mix(2.9, 0.9, q); X1 = U * mix(1.55, 2.05, q); UP1 = mix(0.37, 0.31, q); }
		function place(i, th, e, ab) {
			var a = closed ? wrap(RING[i] - th) : RING[i] - th, s = Math.sin(a), c = Math.cos(a), f = soft(1 - Math.abs(a) / 1.2), f1 = soft(1 - Math.abs(a) / 1.5), b = (1 - c) / 2, wide = s * (1 + 0.34 * b), r0 = land(i) * Math.sqrt(Math.max(0, p['s' + i])), r1 = geo(land(i) * 0.36, U, f1), k = U * 0.13, less = mix(U, U * 0.62, p.hid) - land(i);
			/* on the ring a small island comes a little nearer and lower when it is in front; close to, the others wait on the horizon */
			var x0 = RX * wide, z0 = RZ * c + less * 4.6 * f, y0 = RAISE * b + Math.sin(i * 2.1 + 0.6) * 0.32 * (1 - f) - less * 0.1 * f, x1 = X1 * wide, z1 = 15 * (c - 1), y1 = ((1 - f1) * mix(3.7, 2.5, clear.q) * (1 + 0.35 * b) + z1 * Math.sin(UP1)) / Math.cos(UP1);
			var P = { a: a, f: f, r0: r0, x: mix(x0, x1, e), y: mix(y0 + p['l' + i] * k * (1 - p.hid), y1, e), z: mix(z0, z1, e), r: geo(r0, r1, e), yaw: 0.66 * s + 0.12 * Math.sin(2 * a) };
			if (ab > 0 && pack) { P.x = mix(P.x, pack.at[i][0], ab); P.y = mix(P.y, 0, ab); P.z = mix(P.z, pack.at[i][1], ab); P.yaw *= 1 - ab; P.r = mix(P.r, r0, ab); }
			return P;
		}
		/* all in one plane: the largest first, each next one against those there, where the whole stays closest to the shape of the space left clear */
		function packed() {
			var at = [], list = kinds.map(function (k, i) { return i; }).sort(function (a, b) { return land(b) - land(a); }), asp = clear.w / clear.h, B = [0, 0, 0, 0];
			list.forEach(function (i, n) {
				var r = land(i), best = null, bc = 1e9; if (!n) { at[i] = [0, 0]; B = [-r, r, -r, r]; return; }
				list.slice(0, n).forEach(function (j) { for (var a = 0; a < TAU; a += TAU / 48) { var d = r + land(j) + 0.7, x = at[j][0] + Math.cos(a) * d, z = at[j][1] + Math.sin(a) * d; if (list.slice(0, n).some(function (m) { return Math.hypot(at[m][0] - x, at[m][1] - z) < r + land(m) + 0.68; })) continue; var W = Math.max(B[1], x + r) - Math.min(B[0], x - r), H = Math.max(B[3], z + r) - Math.min(B[2], z - r), c = Math.max(W / asp, H) + 0.03 * Math.hypot(x, z); if (c < bc) { bc = c; best = [x, z]; } } });
				at[i] = best || [0, 0]; B = [Math.min(B[0], at[i][0] - r), Math.max(B[1], at[i][0] + r), Math.min(B[2], at[i][1] - r), Math.max(B[3], at[i][1] + r)];
			});
			pack = { at: at, box: B };
		}

		/* ---- the camera: a pose is a point to look at, how far up, and how far off. fit finds the nearest one from which every point given is inside what is left clear ---- */
		function focal() { return size.h / 2 / HALF; }
		function fit(pts, up, z, hold, head) {
			var f = focal(), ce = Math.cos(up), se = Math.sin(up), X = { x: hold == null ? 0 : hold, y: 0, z: z || 0, up: up, D: 60 }, n, i;
			for (n = 0; n < 9; n++) {
				var l = 1e9, r = -1e9, t = 1e9, b = -1e9; for (i = 0; i < pts.length; i++) { var q = pts[i], y = q[1] - X.y, zz = q[2] - X.z, dd = Math.max(2, X.D - y * se - zz * ce), u = (q[0] - X.x) / dd * f, v = -(y * ce - zz * se) / dd * f; if (q[3] !== 1) { l = Math.min(l, u); r = Math.max(r, u); } if (q[3] !== 2) { t = Math.min(t, v); b = Math.max(b, v); } }
				var W = hold == null ? r - l : 2 * Math.max(-l, r); if (hold == null) X.x += (l + r) / 2 / f * X.D; X.y -= (t + b) / 2 / f * X.D / Math.max(0.3, ce); X.D *= Math.max(W / clear.w, (b - t) / (clear.h - (head || 0)));
			}
			if (head) X.y += head / 2 / f * X.D / ce; return X;
		}
		/* the ring with island i in front. The land and the stones on it stay in the picture; a small island is met from a little nearer */
		function poseRing(i) {
			var th = angle(i), pts = [], G0 = G ? G.floor : -12, me0 = place(i, th, 0, 0), j; me0.y -= p['l' + i] * U * 0.13 * (1 - p.hid);
			for (j = 0; j < N; j++) { var P = j === i ? me0 : place(j, th, 0, 0), top = (G ? G.isles[j].top : U) * land(j) / U, show = j === i ? 1.12 : mix(0.02, 0.98, clear.q) * (Math.cos(P.a) > -0.5 ? 1 : 0.4); pts.push([P.x, P.y + top + 0.42, P.z, 1]); if (j === i || Math.abs(P.a) < 2) { pts.push([P.x + P.r * show, P.y, P.z, 2], [P.x - P.r * show, P.y, P.z, 2]); } }
			pts.push([0, G0 - 0.25, RZ + (G && G.lying ? G.rowZ + 0.8 : 0), 1]);
			var L = closed ? land((i + N - 1) % N) : 0, R = closed ? land((i + 1) % N) : 0, X = fit(pts, UP0, 0, me0.x + (R - L) * 0.3, o.sun === false || typeof o.sun === 'function' ? 0 : clamp(clear.h * 0.11, 22, 60));
			return X;
		}
		/* one island, filling the sky the same whichever it is; its root may run under the foot of the picture */
		function poseIsle(i) { var t = G ? clamp(G.isles[i].top, 2.2, 7.5) : 4; return fit([[-U * 1.08, 0, 0], [U * 1.08, 0, 0], [0, t + 0.35, -U * 0.15, 1], [0, -U * (size.w < 700 ? 0.16 : 0.42), 0, 1]], UP1, 0, 0); }
		function thingOf(i, id) { return G && G.isles[i].out.things[id]; }
		function turnTo(t) { return t ? -clamp(Math.atan2(t.at[0], t.at[2] + U * 1.15), -0.95, 0.95) * 0.9 : 0; }
		function poseThing(i, n) {
			var I = G.isles[i], id = I.order[n], t = thingOf(i, id); if (!t) { var X = Object.assign({}, poseIsle(i)); X.D *= 0.7; X.yaw = 0; return X; }
			if (I.pose[n] && I.pose[n].k === clear.w + '|' + clear.h) return I.pose[n];
			var yaw = turnTo(t), c = Math.cos(yaw), s = Math.sin(yaw), x = t.at[0] * c + t.at[2] * s, z = -t.at[0] * s + t.at[2] * c, r = t.r, h = t.h, few = soft((U * 0.34 - Math.max(h, r * 1.6)) / (U * 0.34)), m = Math.max(r * 1.55, h * 0.62, U * 0.15), y = t.at[1];
			var Y = fit([[x - m, y, z], [x + m, y, z], [x, y + Math.max(h * 1.1, U * 0.17), z, 1], [x, y - Math.max(h * 0.16, U * 0.07), z + r, 1]], mix(0.3, 0.25, clear.q) + 0.2 * few, z, x, size.w < 700 ? 30 : 0); Y.yaw = yaw; Y.k = clear.w + '|' + clear.h; Y.tx = x; I.pose[n] = Y; return Y;
		}
		function between(a, b, f) { return { x: mix(a.x, b.x, f), y: mix(a.y, b.y, f), z: mix(a.z, b.z, f), up: mix(a.up, b.up, f), D: geo(a.D, b.D, f), yaw: mix(a.yaw || 0, b.yaw || 0, f) }; }
		function ends(x, n, round) { var a = Math.floor(x), f = x - a, b = a + 1; if (round) { a = ((a % n) + n) % n; b = ((b % n) + n) % n; } else { a = clamp(a, 0, n - 1); b = clamp(b, 0, n - 1); } return [a, b, f]; }
		var memo = {}, still0 = null;
		function ringPose(i) { if (!N) return { x: 0, y: 0, z: 0, up: UP0, D: 60, key: '' }; var k = i + '|' + [size.w, size.h, clear.w, clear.h, p.hid, N].join(); if (!memo[i] || memo[i].key !== k) { memo[i] = poseRing(i); memo[i].key = k; } return memo[i]; }
		/* the ring's own pose at this moment, whatever the level: what sky, land and loose stones are measured from */
		function rest() { if (!N) return ringPose(0); var e = ends(turn.x, N, closed); return between(ringPose(e[0]), ringPose(e[1]), soft(e[2])); }
		function pose() {
			var X = { x: 0, y: 0, z: 0, up: UP0, D: 60, yaw: 0 }, e, Y; still0 = rest(); if (!N) return X;
			if (p.e1 < 1) X = still0;
			if (p.e1 > 0) { e = ends(turn.x, N, closed); Y = between(poseIsle(e[0]), poseIsle(e[1]), soft(e[2])); X = p.e1 < 1 ? between(X, Y, p.e1) : Y; }
			if (p.e2 > 0) { var n = Math.max(1, G.isles[lead].order.length), A, B1; e = ends(step.x, n, n > 2); A = poseThing(lead, e[0]); B1 = poseThing(lead, e[1]); Y = between(A, B1, e[2]); Y.D *= 1 + 0.5 * Math.sin(Math.PI * e[2]) * clamp(Math.abs((A.tx || 0) - (B1.tx || 0)) / U, 0.1, 0.8); X = p.e2 < 1 ? between(X, Y, p.e2) : Y; }
			if (p.above > 0 && pack) { var B = pack.box; Y = fit([[B[0] - 0.3, 0, 0, 2], [B[1] + 0.3, 0, 0, 2]], 0, 0); Y.up = Math.PI / 2; Y.x = (B[0] + B[1]) / 2; Y.y = 0; Y.z = (B[2] + B[3]) / 2; Y.D = Math.max((B[1] - B[0] + 0.6) / clear.w, (B[3] - B[2] + 0.6) / clear.h) * focal(); X = between(X, Y, p.above); }
			return leap ? between(leap.X, X, p.leap) : X;
		}

		/* ---- the sun's way: from the upper left, over, and down to the right ---- */
		function arc(t) { var a = p.pl + 34, b = size.w - p.pr - 34, rise = clamp(clear.w * 0.085, 16, 58), k = 2 * t - 1; return { x: mix(a, b, t), y: p.pt + 30 + rise * k * k }; }
		function sunR() { return clamp(clear.w * 0.034, 15, 25); }

		/* ---- building it ---- */
		function make(name, a, b) { try { if (window.Models && window.Models[name]) return window.Models[name](S, a); } catch (e) { if (window.console) console.warn('World: ' + name + ' failed, a plain one stands in', e); } return b(S, a); }
		function recsOf(k) { if (!hidden) return k.recs.slice().sort(function (a, b) { return b.size - a.size; }); return k.recs.slice().sort(function (a, b) { return String(a.id) < String(b.id) ? -1 : 1; }).map(function (r) { return Object.assign({}, r, { size: 1, up: null, down: null }); }); }
		function setup() {
			ren = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); ren.autoClear = false; ren.shadowMap.enabled = true; ren.shadowMap.type = T.PCFShadowMap; ren.shadowMap.autoUpdate = false;
			var c = ren.domElement; c.className = 'w3'; c.setAttribute('aria-hidden', 'true'); c.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;opacity:0;transition:opacity 260ms linear'; if (calm()) c.style.transition = 'none';
			c.addEventListener('webglcontextlost', function (e) { e.preventDefault(); if (!dead && !flat) hand(); }); host.insertBefore(c, host.firstChild);
		}
		function build() {
			S = window.Stuff(T, night); G = { scene: new T.Scene(), back: new T.Scene(), cam: new T.PerspectiveCamera(LENS, 1, 1, 200), flat: new T.OrthographicCamera(0, 1, 0, 1, -10, 10), isles: [], stones: [], clouds: [], low: [] };
			G.light = S.light(G.scene, 14); G.scene.fog = new T.Fog(0xffffff, 40, 90); lay(); memo = {};
			/* a faded skin for what a filter leaves out, and one for what it has just let back in */
			G.pale = [0, 1].map(function () { return S.skins.map(function (m) { var c = m.clone(); if (!c.emissive) c = new T.MeshLambertMaterial({ vertexColors: true }); return c; }); });
			kinds.forEach(function (k, i) {
				var hold = new T.Group(), body = new T.Group(), out = make(k.id, { recs: recsOf(k), r: U, tone: k.tone }, STAND.kind), box, I;
				if (!out.things) out.things = {}; body.add(out.node); hold.add(body); G.scene.add(hold); box = new T.Box3().setFromObject(out.node);
				I = { i: i, id: k.id, hold: hold, body: body, out: out, top: box.max.y, low: box.min.y, pose: {}, stones: [], hooks: out.hooks || (out.isle && out.isle.hooks) || [[0, box.min.y * 0.98, 0], [-U * 0.55, -U * 0.4, U * 0.2], [U * 0.55, -U * 0.4, U * 0.2], [0, -U * 0.5, U * 0.6]] };
				I.order = Object.keys(out.things).map(function (id) { var t = out.things[id]; if (t.node) t.node.traverse(function (m) { if (!t.bed) m.userData.record = id; }); return { id: id, a: Math.atan2(t.at[0], t.at[2] + U * 1.15) }; }).sort(function (a, b) { return a.a - b.a; }).map(function (x) { return x.id; });
				hold.traverse(function (m) { m.userData.kind = i; }); I.y0 = {}; I.order.forEach(function (id) { var t = out.things[id]; if (t.node && !t.bed) I.y0[id] = t.node.position.y; }); G.isles.push(I);
			});
			/* what is owed against something hangs under it, the largest from the root; the rest lies on the ground in front */
			var hung = {}, low = -U * 1.1, lying = []; G.links = 0;
			stones.slice().sort(function (a, b) { return b.amount - a.amount; }).forEach(function (s, order) {
				var on = s.on != null && idx[s.on] != null ? idx[s.on] : -1, w0 = Math.max(0.12, Math.sqrt(s.amount * PER)), n = make('stone', { w: w0, seed: s.id }, STAND.stone), node = n.node || n, box = new T.Box3().setFromObject(node), Q = { s: s, w: w0, on: on, node: node, top: box.max.y, foot: box.min.y, high: box.max.y - box.min.y, order: order }, g = Q.g = new T.Group(), sc = new T.Group(); Q.scale = sc; sc.add(node);
				if (on >= 0) {
					var I = G.isles[on], h = I.hooks[Math.min(hung[on] = hung[on] || 0, I.hooks.length - 1)], links = clamp(Math.round(s.links || 3), 1, 40), pitch = 0.3; hung[on]++;
					var ch = make('chain', { links: links, pitch: pitch, seed: s.id }, STAND.chain); Q.chain = ch.node || ch; Q.len = new T.Box3().setFromObject(Q.chain).min.y * -1; Q.hook = h; node.position.y = -Q.top; sc.position.y = -Q.len + 0.06; g.add(Q.chain, sc); I.hold.add(g); I.stones.push(Q);
				} else { node.position.y = -Q.foot; g.add(sc); G.scene.add(g); lying.push(Q); }
				g.traverse(function (m) { m.userData.stone = s.id; }); G.stones.push(Q);
			});
			/* small stones hang clear of the large one in the middle */
			G.isles.forEach(function (I) { var rk = land(I.i) / U; I.stones.forEach(function (Q) { low = Math.min(low, Q.hook[1] * rk - Q.len - Q.high * (hidden ? U * 0.27 / Q.w : 1)); }); low = Math.min(low, I.low * rk); });
			/* they lie either side of the middle, where the largest hangs low when its island is in front: so nothing has to stand below anything */
			var mid = Math.max.apply(null, [0].concat(G.stones.map(function (Q) { return Q.on >= 0 && Q.order === 0 ? (hidden ? U * 0.27 : Q.w) / 2 : 0; })));
			G.floor = low - 0.3; G.lying = lying.length; G.rowZ = mid ? mid * 1.32 : 1.5; G.mid = mid; G.row = [[], []]; lying.sort(function (a, b) { return b.w - a.w; }).forEach(function (Q, i) { G.row[i % 2 ? 0 : 1].push(Q); });
			G.row = G.row[0].reverse().map(function (Q, i, l) { Q.slot = i - l.length; return Q; }).concat(G.row[1].map(function (Q, i) { Q.slot = i + 1; return Q; }));
			/* shadows fall on the land; the land itself is in the sky's sheet */
			G.ground = new T.Mesh(new T.PlaneGeometry(70, 26).rotateX(-Math.PI / 2), new T.ShadowMaterial({ opacity: night ? 0.34 : 0.2, color: night ? 0x050A18 : 0x4A2E52, fog: false })); G.ground.material.onBeforeCompile = function (x) { x.vertexShader = x.vertexShader.replace('void main() {', 'varying float vFar; void main() { vFar = position.z;'); x.fragmentShader = x.fragmentShader.replace('void main() {', 'varying float vFar; void main() {').replace('opacity * ( 1.0 - getShadowMask() )', 'opacity * smoothstep(-13.0, -2.0, vFar) * ( 1.0 - getShadowMask() )'); }; G.ground.receiveShadow = true; G.ground.renderOrder = -1; G.scene.add(G.ground);
			sky(); G.tint = null; dirty = true;
		}
		function sky() {
			G.u = { uRes: { value: new T.Vector2(1, 1) }, uSky: { value: [0, 1, 2, 3].map(function () { return new T.Vector3(); }) }, uLand: { value: [0, 1, 2].map(function () { return new T.Vector3(); }) }, uSunC: { value: new T.Vector3() }, uGlow: { value: new T.Vector3() }, uSun: { value: new T.Vector4() }, uY: { value: new T.Vector3() }, uX: { value: new T.Vector3() }, uNight: { value: night ? 1 : 0 }, uPx: { value: 1 }, uUnit: { value: 100 }, uDawn: { value: 0 }, uStar: { value: 1 }, uDisc: { value: typeof o.sun === 'function' || o.sun === false ? 0 : 1 } };
			var q = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ vertexShader: SKY_V, fragmentShader: SKY_F, uniforms: G.u, depthTest: false, depthWrite: false })); q.frustumCulled = false; q.renderOrder = -10; G.back.add(q);
			function cut(d) { var t = d.match(/[MQL]|-?\d+(?:\.\d+)?/g), s = new T.Shape(), i = 0, k; while (i < t.length) { if (/[MQL]/.test(t[i])) k = t[i++]; if (k === 'Q') { s.quadraticCurveTo(+t[i], +t[i + 1], +t[i + 2], +t[i + 3]); i += 4; } else { s[k === 'M' ? 'moveTo' : 'lineTo'](+t[i], +t[i + 1]); i += 2; } } s.closePath(); return new T.ShapeGeometry(s, 9); }
			var heads = HEAD.map(cut), bellies = BELLY.map(cut);
			function cloud(c, into, near) {
				var g = new T.Group(), m = [0, 1, 2].map(function () { return new T.MeshBasicMaterial({ side: T.DoubleSide, fog: false, depthTest: near, depthWrite: near }); }), mid = -WIDE[c[0]] / 2, a = new T.Mesh(heads[c[0]], m[2]), b = new T.Mesh(heads[c[0]], m[0]), d = new T.Mesh(bellies[c[0]], m[1]);
				a.position.set(mid + 9, -TALL[c[0]] - 5, near ? 0.6 : 0); a.scale.set(0.93, 0.98, 1); b.position.set(mid, -TALL[c[0]], near ? 0.3 : 0); d.position.set(mid, -TALL[c[0]], 0); [a, b, d].forEach(function (x, i) { x.renderOrder = into.children.length * 3 + i; x.frustumCulled = false; g.add(x); }); g.userData = { c: c, m: m, back: a, mid: mid }; into.add(g); return g;
			}
			CLOUDS.slice().sort(function (a, b) { return a[4] - b[4]; }).forEach(function (c) { G.clouds.push(cloud(c, G.back, false)); });
			/* and three that drift among the islands, behind the one in front and before those at the back */
			G.drift = [[0, 1, 0.5, 0.12], [1, 0.9, 0.2, 0.47], [0, 0.8, 0.75, 0.8]].map(function (c) { return cloud(c, G.scene, true); });
		}

		/* ---- one frame ---- */
		function shade(X) {
			var h = hourOf(night ? HOURS.dark : HOURS.day, clamp(p.hour, 0, 1)), u = G.u, i, W = size.w, H = size.h, f = focal(), zoom = Math.log(still0.D / X.D), th = angle(turn.x);
			for (i = 0; i < 4; i++) u.uSky.value[i].fromArray(h.sky[i]); for (i = 0; i < 3; i++) u.uLand.value[i].fromArray(h.land[i]); u.uSunC.value.fromArray(h.sun); var up = 'rgb(' + h.sky[0].map(function (v) { return Math.round(v * 255); }).join() + ')'; if (up !== w.top) { w.top = up; say('sky', up); } u.uGlow.value.fromArray(h.glow); u.uRes.value.set(W, H); u.uPx.value = 1 / ren.getPixelRatio();
			var own = typeof o.sun === 'function', s = own ? o.sun(clamp(p.hour, 0, 1)) : arc(clamp(p.hour, 0, 1)), dawn = soft((p.hour - 0.9) / 0.1); u.uSun.value.set(s.x + (own ? 0 : clear.w * 0.05 * p.e1 * (1 - 2 * clamp(p.hour, 0, 1))), s.y - (own ? 0 : 20 * p.e1), sunR() * (1 + 0.5 * dawn), o.sun === false ? 0 : 1); u.uDawn.value = dawn; u.uStar.value = 1 - 0.6 * dawn;
			/* the land falls away as we come nearer, the far folds slower than the near; from above it is all there is below */
			var pan = th + (X.yaw || 0) * -0.6 * p.e2, base = still0, far = new T.Vector3(0, G.floor, RZ - 7), at = eye(far, X), was = eye(far, base), y = at.y, drop = Math.max(0, y - was.y); if (p.above > 0) y = mix(y, -H * 0.4, p.above);
			var unit = u.uUnit.value = clamp(clear.w * 0.24, 84, 170), ab = -H * 0.5 * p.above; u.uY.value.set(was.y - unit * 0.62 + drop * 0.34 + ab, was.y - unit * 0.2 + drop * 0.6 + ab, Math.min(y, was.y + drop) + unit * 0.16); u.uX.value.set(pan * 0.1 + 0.3, pan * 0.24, pan * 0.3);
			var hz = Math.max(u.uY.value.x, H * 0.5);
			G.clouds.forEach(function (g) { var c = g.userData.c, d = c[4], k = (0.55 + 0.5 * d) * clamp(W / 700, 0.62, 1.15) * c[1] * 1.5 * (1 + zoom * 0.35 * d), cw = WIDE[c[0]] * k, span = W + cw * 1.6, x = c[3] * span * 1.0 - pan * mix(16, 120, d) * clamp(W / 700, 0.7, 1.3); x = ((x % span) + span) % span - cw * 0.8; x = W / 2 + (x - W / 2) * (1 + zoom * 0.5 * d); g.position.set(x, hz * c[2] + zoom * 60 * d * (c[2] - 0.3), 0); g.scale.set(k, k, 1); paint(g, h, (1 - d) * 0.5, c[2]); g.userData.back.position.x = g.userData.mid + 9 + 5 * Math.sin(pan * 0.8 + c[3] * 9) * d; g.visible = p.above < 0.98; });
			G.drift.forEach(function (g) { var c = g.userData.c, k = c[1] * 0.052, span = RX * 4.4, x = c[3] * span - pan * RX * 0.5; x = ((x % span) + span) % span - span / 2; g.position.set(x, mix(-U * 0.8, U * 0.8, c[2]) + (1 - c[2]) * 0.4, -RZ - U * 0.9 - c[3] * 1.5); g.scale.set(k, -k, 1); paint(g, h, 0.12, 0.6); g.visible = p.e1 < 0.6 && p.above < 0.3; if (g.visible) { var z = 1 - soft(p.e1 / 0.6); g.scale.multiplyScalar(Math.max(0.01, z)); g.scale.z = 1; } });
			/* far things take a little of the sky's colour */
			var F = G.scene.fog, hc = blend(h.sky[2], h.sky[3], 0.4); F.color.setRGB(hc[0], hc[1], hc[2], T.SRGBColorSpace); F.near = X.D - mix(1, 2, p.e1); F.far = F.near + mix(RZ * 5.4, 46, p.e1) + 1000 * p.above;
			G.light.set(clamp(p.hour, 0, 1), { x: mix(0, X.x, p.e2), y: mix(-2.2, X.y * p.e2, p.e1), z: X.z * p.e2 }); var L = G.light.sun, r = p.e2 > 0 ? geo(mix(RX + U * 1.1, U * 1.7, p.e1), Math.max(2.4, X.D * HALF * 2.1), p.e2) : mix(RX + U * 1.1, U * 1.7, p.e1), C = L.shadow.camera; r = mix(r, RX * 1.5 + U, p.above); C.left = C.bottom = -r; C.right = C.top = r; C.near = 1; C.far = 140; C.updateProjectionMatrix(); L.shadow.normalBias = r * 0.0026; L.shadow.bias = -0.0004;
			/* the last day lies long and golden over everything */
			if (dawn > 0) { L.color.lerp(new T.Color(night ? '#FFC58A' : '#FFB56B'), dawn * 0.7); L.intensity *= 1 + 0.18 * dawn; G.light.dir.set(G.light.dir.x * (1 + 0.5 * dawn), G.light.dir.y * (1 - 0.34 * dawn), G.light.dir.z).normalize(); L.position.copy(L.target.position).addScaledVector(G.light.dir, 56); G.light.sky.intensity *= 1 - 0.12 * dawn; }
			G.ground.material.opacity = (night ? 0.34 : 0.17) * (1 - p.above * 0.3);
			[p.dim, p.was].forEach(function (d, k) { G.pale[k].forEach(function (m) { var e = blend(hc, night ? INK2 : WHITE, 0.35), t = 0.74 * d; m.color.setScalar(1 - t); m.emissive.setRGB(e[0], e[1], e[2], T.SRGBColorSpace).multiplyScalar(t * 0.9); }); });
		}
		function paint(g, h, far, y) { var m = g.userData.m, to = blend(h.sky[1], h.sky[2], clamp(y, 0, 1)); [0, 1, 2].forEach(function (i) { var c = blend(h.cloud[i], to, far); m[i].color.setRGB(c[0], c[1], c[2], T.SRGBColorSpace); }); }
		/* where a point in the world is on the host, in px, for a pose */
		function eye(v, X) { var y = v.y - X.y, z = v.z - X.z, ce = Math.cos(X.up), se = Math.sin(X.up), d = X.D - y * se - z * ce, f = focal() / Math.max(0.1, d); return { x: p.pl + clear.w / 2 + (v.x - X.x) * f, y: p.pt + clear.h / 2 - (y * ce - z * se) * f, k: f, d: d }; }
		var now = null;
		/* how far an island is turned so that the thing we are at faces us */
		function aim() { var n = Math.max(1, G.isles[lead].order.length), e = ends(step.x, n, n > 2); return mix(poseThing(lead, e[0]).yaw || 0, poseThing(lead, e[1]).yaw || 0, e[2]); }
		function arrange(X) {
			var th = angle(turn.x);
			G.isles.forEach(function (I) {
				var P = place(I.i, th, p.e1, p.above), late = clamp((p.rise - (closed ? ((I.i - front + N) % N) : I.i) * 0.09) / 0.62, 0, 1), up = p.rise >= 1 ? 0 : (1 - out(late)) * -U * 1.5, k = P.r / U, yaw = I.i === lead && p.e2 > 0 ? mix(P.yaw, aim(), p.e2) : P.yaw; if (leap) yaw = mix(leap.yaw[I.i], yaw, p.leap); I.yaw = yaw; I.P = P;
				I.hold.position.set(P.x, P.y + up, P.z); I.hold.rotation.set(0, yaw, -swing.q * 0.16 * (1 - p.e1)); I.body.scale.setScalar(Math.max(1e-4, k)); I.k = k; I.hold.visible = P.r > 0.02;
				/* a stone keeps the one scale on Home, whatever size its island is drawn at */
				var real = P.r0 > 0.05 ? P.r / P.r0 : 1e-4;
				I.stones.forEach(function (Q) { stoneAt(Q); Q.g.position.set(Q.hook[0] * k, Q.hook[1] * k, Q.hook[2] * k); Q.g.scale.setScalar(real * Math.max(0.001, 1 - p.above)); Q.g.rotation.set(-swing.q * 0.1, 0, swing.q * (Q.on >= 0 ? 0.9 - 0.12 * Math.min(4, Q.order) : 0)); });
			});
			var n = Math.max(1, Math.ceil(G.row.length / 2)), wide = clear.w * 0.94 / focal() * (still0.D - (RZ + G.rowZ) * Math.cos(UP0)) / 2, m = G.mid ? G.mid * 1.06 : -0.5, gap = clamp((wide - m) / n, 0.9, 3.4);
			G.row.forEach(function (Q) { stoneAt(Q); var k = Math.abs(Q.slot) - 0.5; Q.g.position.set(still0.x + (Q.slot < 0 ? -1 : 1) * (m + k * gap), G.floor - Q.drop * 0.4, RZ + G.rowZ); Q.g.rotation.y = 0.12 + 0.24 * Math.sin(Q.order * 2.7); Q.g.scale.setScalar(Math.max(0.001, out(clamp((p.rise - 0.62) / 0.38, 0, 1)))); Q.g.visible = Q.g.visible && p.rise > 0.62 && p.e1 < 0.9 && p.above < 0.5; });
			G.ground.position.set(0, G.floor, RZ - 7 + 13);
			G.scene.updateMatrixWorld(true);
		}
			function stoneAt(Q) { var a = p['a:' + Q.s.id], d = Q.drop = p['d:' + Q.s.id], k = (p.hid ? block(Math.max(a, d < 1 ? 1 : 0)) : block(a)) / Q.w; if (d > 0 && !p.hid) k = Math.max(k, 0.12 * (1 - d)); Q.now = k; Q.scale.scale.setScalar(Math.max(0.0001, k * (1 - d * d))); Q.g.visible = !(d >= 1 && a <= 0); if (Q.chain) { Q.scale.position.y = -Q.len + 0.06 - d * d * 5; Q.chain.scale.set(1 - d, 1 - 0.8 * d, 1 - d); Q.chain.visible = d < 0.98; } }
		function draw() {
			fitted(); if (p.above > 0 && !pack) packed(); var X = now = pose(), c = G.cam; arrange(X); shade(X);
			c.aspect = size.w / size.h; c.near = Math.max(0.6, X.D - 34); c.far = X.D + 80; c.position.set(X.x, X.y + Math.sin(X.up) * X.D, X.z + Math.cos(X.up) * X.D); c.rotation.set(-X.up, 0, 0); c.setViewOffset(size.w, size.h, -(p.pl - p.pr) / 2, -(p.pt + clear.h / 2 - size.h / 2), size.w, size.h); c.updateMatrixWorld(true);
			G.flat.left = 0; G.flat.right = size.w; G.flat.top = 0; G.flat.bottom = size.h; G.flat.updateProjectionMatrix();
			ren.shadowMap.needsUpdate = true; ren.clear(); ren.info.autoReset = false; ren.info.reset(); ren.render(G.back, G.flat); ren.render(G.scene, c); w.drawn = { triangles: ren.info.render.triangles, calls: ren.info.render.calls, frames: (w.drawn ? w.drawn.frames : 0) + 1 };
			dirty = false; moved = true; if (ren.domElement.style.opacity !== '1') ren.domElement.style.opacity = '1'; say('frame');
		}

		/* ---- time ---- */
		function wake() { if (!raf && G && !flat && !dead && seen && !document.hidden && size.w && size.h) { last = last || performance.now(); raf = requestAnimationFrame(tick); } }
		function touch() { dirty = true; wake(); }
		function tick() {
			raf = 0; if (dead || flat || !G) return; var t = performance.now(), dt = clamp((t - last) / 1000, 0, 0.05), live = false, k, x, f, ended = [], v0 = turn.v; last = t;
			try {
				for (k in tw) { x = tw[k]; if (t < x.t) { live = true; continue; } f = clamp((t - x.t) / x.ms, 0, 1); if (x.a == null) x.a = p[k]; p[k] = f >= 1 ? x.b : mix(x.a, x.b, x.e(f)); dirty = true; if (f >= 1) { delete tw[k]; if (x.done) ended.push(x.done); } else live = true; }
				[turn, step].forEach(function (m) { if (!m.s) return; var c = m.s, s = (t - c.t) / 1000, E = Math.exp(-c.z * c.w * s), wd = c.w * Math.sqrt(1 - c.z * c.z), co = Math.cos(wd * s), si = Math.sin(wd * s), d = E * (c.a * co + c.b * si); m.v = E * ((c.b * wd - c.z * c.w * c.a) * co - (c.a * wd + c.z * c.w * c.b) * si); m.x = m.to + d; dirty = true; if (s > 0.25 && Math.abs(d) < 0.0009 && Math.abs(m.v) < 0.012) { m.x = m.to; m.v = 0; m.s = null; } else live = true; });
				if (held && held.on) { live = true; if (t - held.t > 60) turn.v *= 0.8; }
				/* what hangs lags behind, then comes to rest once */
				if (dt > 0) { var acc = clamp((turn.v - wasV) / dt, -60, 60), n = Math.ceil(dt / 0.008), h = dt / n; wasV = turn.v; if (calm() || p.e1 > 0.9) { swing.q = swing.v = 0; } else { for (x = 0; x < n; x++) { swing.v += (-52 * swing.q - 7.4 * swing.v + acc * 0.16) * h; swing.q = clamp(swing.q + swing.v * h, -0.5, 0.5); } if (Math.abs(swing.q) > 0.0012 || Math.abs(swing.v) > 0.01) { live = true; dirty = true; } else if (swing.q) { swing.q = swing.v = 0; dirty = true; } } }
				face(); if (dirty) draw(); ended.forEach(function (go) { go(); });
			} catch (e) { if (window.console) console.warn('World: drawing failed, the flat one takes over', e); hand(); return; }
			if (live || dirty) wake(); else { last = 0; if (moved && told && !held && !rolled) { moved = false; say('settle', w.front); } }
		}
		function move(to, ms, e, wait, done) { var t = performance.now(); Object.keys(to).forEach(function (k) { if (!ms || calm() || !G) { delete tw[k]; p[k] = to[k]; } else if (p[k] !== to[k] || tw[k]) tw[k] = { a: wait ? null : p[k], b: to[k], t: t + (wait || 0), ms: ms, e: e || out }; }); if (done) { if (!ms || calm() || !G) done(); else { var k0 = Object.keys(to)[0]; if (tw[k0]) tw[k0].done = done; else done(); } } touch(); }
		/* a soft spring, from wherever it is and however fast it goes */
		function spring(m, to, ms) { m.to = to; if (calm() || !G || ms === 0) { m.x = to; m.v = 0; m.s = null; touch(); return; } var z = 0.8, om = TAU / (clamp(ms || 640, 200, 2000) / 1000) , a = m.x - to; m.s = { t: performance.now(), z: z, w: om, a: a, b: (m.v + z * om * a) / (om * Math.sqrt(1 - z * z)) }; touch(); }
		/* who is in front has changed */
		function face() {
			if (!N) return; var f = nearest(turn.s ? turn.to : turn.x); if (f !== front && me.level < 2) { front = f; me.thing = null; say('front', kinds[f].id); }
			if (me.level === 2 && G) { var ord = G.isles[front].order, n = ord.length; if (n) { var sx = Math.round(step.s ? step.to : step.x), i = n > 2 ? ((sx % n) + n) % n : clamp(sx, 0, n - 1); if (ord[i] !== me.thing) { me.thing = ord[i]; say('front', kinds[front].id); say('thing', me.thing); } } }
		}

		/* ---- the hand ---- */
		var held = null, slop = 8;
		function perStep() { /* px the thing in front travels for one step of what is being turned */
			if (me.level === 2) { var n = Math.max(1, G.isles[lead].order.length), e = ends(step.x, n, n > 2), a = poseThing(lead, e[0]), b = poseThing(lead, e[1]); return clamp(Math.abs((a.tx || 0) - (b.tx || 0)) * focal() / geo(a.D, b.D, 0.5), 120, clear.w * 0.8); }
			var i = nearest(turn.x), x = turn.x, at = function (t) { turn.x = t; var X = pose(), P = place(i, angle(t), p.e1, 0); return eye(P, X).x; }, a1 = at(x - 0.03), a2 = at(x + 0.03); turn.x = x; still0 = rest(); return Math.max(90, Math.abs(a2 - a1) / 0.06);
		}
		function wheelOf() { return me.level === 2 ? step : turn; }
		function many() { return me.level === 2 ? (G ? G.isles[front].order.length : 0) : N; }
		function round() { return many() > 2; }
		/* past the last of one or two it gives a little and comes back */
		function give(x) { if (round()) return x; var n = Math.max(0, many() - 1); return x < 0 ? -0.22 * (1 - Math.exp(x * 1.4)) : x > n ? n + 0.22 * (1 - Math.exp((n - x) * 1.4)) : x; }
		function land1(m, v) {
			var from = held ? held.from : m.to, to = Math.round(m.x + v * 0.09), n = many(); if (Math.abs(v) > 0.55 && to === Math.round(m.x) && (v > 0 ? m.x - to : to - m.x) > (Math.abs(v) > 2.5 ? 0 : 0.1)) to += v > 0 ? 1 : -1; to = clamp(to, Math.round(from) - 3, Math.round(from) + 3); if (n <= 2) to = clamp(to, 0, Math.max(0, n - 1)); m.v = v; spring(m, to, 640);
		}
		function still(e) { return e.target !== host && e.target.closest && e.target.closest('[data-still],[role=slider],input,select,textarea'); }
		function down(e) {
			if (flat || dead || !G || (e.pointerType === 'mouse' && e.button) || held || still(e) || p.above > 0.5) return; var m = wheelOf(), was = !!m.s && Math.abs(m.v) > 0.25; if (!host.contains(e.target)) return;
			held = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: 0, t: performance.now(), on: false, from: m.to, at: m.x, was: was, log: [], target: e.target }; if (was) { m.s = null; m.v = 0; m.to = m.x; }
		}
		function drag(e) {
			if (!held || e.pointerId !== held.id) return; var dx = e.clientX - held.x, m = wheelOf(), t = performance.now();
			if (!held.on) { if (Math.abs(e.clientY - held.y) > slop && Math.abs(e.clientY - held.y) > Math.abs(dx) && e.pointerType === 'mouse') held.far = true; if (Math.abs(dx) < slop || many() < 1) return; held.on = true; held.x += dx > 0 ? slop : -slop; dx = e.clientX - held.x; held.at = held.raw = m.x; held.last = 0; m.s = null; host.classList.add('w-held'); try { host.setPointerCapture(e.pointerId); } catch (x) {} }
			/* one to one: every px of the finger is a px of what is in front */
			var d = dx - held.last; held.last = dx; held.raw -= d / perStep(); var x0 = m.x; m.x = give(held.raw); held.log.push([t, m.x]); while (held.log.length > 2 && t - held.log[0][0] > 90) held.log.shift(); var a = held.log[0]; m.v = t > a[0] ? (m.x - a[1]) / Math.max(0.012, (t - a[0]) / 1000) : (m.x - x0) / 0.016; m.to = m.x; held.t = t; touch();
		}
		function up(e, gone) {
			if (!held || (e && e.pointerId !== held.id)) return; var h = held, m = wheelOf(), v = performance.now() - h.t > 90 ? 0 : clamp(m.v, -12, 12); host.classList.remove('w-held');
			if (h.on) { land1(m, v); held = null; quiet = performance.now(); return; } held = null; if (h.was) { spring(m, round() ? Math.round(m.x) : clamp(Math.round(m.x), 0, many() - 1), 520); return; }
			if (gone || h.far || !e || (h.target !== host && h.target.closest && h.target.closest('button,a,summary,label'))) return; if (Math.hypot(e.clientX - h.x, e.clientY - h.y) < slop) press(e);
		}
		var quiet = 0;
		/* what is under the finger: the thing itself, or the nearest within a thumb's reach */
		function press(e) {
			var b = host.getBoundingClientRect(), k = b.width / size.w || 1, x = (e.clientX - b.left) / k, y = (e.clientY - b.top) / k, hit = pickAt(x, y); if (hit) say('pick', hit);
		}
		function pickAt(x, y) {
			if (!G || !now) return null; var ray = new T.Raycaster(), got = null, best = 34, near = null; ray.setFromCamera(new T.Vector2(x / size.w * 2 - 1, 1 - y / size.h * 2), G.cam); ray.far = 400;
			function name(kind, rec, stone) { return { kind: kind == null ? null : kinds[kind].id, record: rec == null ? null : rec, stone: stone == null ? null : stone }; }
			ray.intersectObjects(G.isles.filter(function (I) { return I.hold.visible; }).map(function (I) { return I.hold; }).concat(G.row.filter(function (Q) { return Q.g.visible; }).map(function (Q) { return Q.g; })), true).some(function (h) { var u = h.object.userData; if (!shown(h.object)) return false; got = u.stone != null ? name(u.kind, null, u.stone) : name(u.kind, u.kind === front ? u.record : null, null); return true; });
			if (got && (got.record || got.stone)) return got;
			/* a thumb is wider than a sapling: at level 1 and 2 the nearest thing on this island, and on Home a small stone or a small island */
			function reach1(c, r) { if (!c) return; var l = Math.max(0, Math.abs(x - (c.box.l + c.box.r) / 2) - (c.box.r - c.box.l) / 2), t = Math.max(0, Math.abs(y - (c.box.t + c.box.b) / 2) - (c.box.b - c.box.t) / 2), d = Math.hypot(l, t); if (d < best) { best = d; near = r; } }
			if (me.level && (!got || got.kind === kinds[front].id)) { best = got ? 22 : 16; G.isles[front].order.forEach(function (id) { reach1(spot(id), name(front, id)); }); if (near) return near; }
			if (got) return got; best = 26; G.stones.forEach(function (Q) { if (Q.g.visible) reach1(spot(Q.s.id), name(Q.on >= 0 ? Q.on : null, null, Q.s.id)); }); G.isles.forEach(function (I) { if (I.hold.visible) reach1(spot(I.id), name(I.i)); }); return near;
		}
		function shown(m) { while (m) { if (!m.visible) return false; m = m.parent; } return true; }
		/* a wheel or two fingers sideways turn it as a finger would; it settles when they stop */
		var roll = 0, rolled = null;
		function wheel(e) {
			if (flat || dead || !G || Math.abs(e.deltaX) <= Math.abs(e.deltaY) || still(e) || p.above > 0.5) return; e.preventDefault(); var m = wheelOf(), t = performance.now(), k = e.deltaMode ? 16 : 1; if (!rolled) { if (Math.abs(e.deltaX) < 3 || t - quiet < 420) { quiet = Math.max(quiet, t - 300); return; } rolled = { raw: m.x, from: m.to, peak: 0 }; }
			var d = Math.abs(e.deltaX * k); rolled.peak = Math.max(rolled.peak, d); m.s = null; var x0 = m.x; rolled.raw = clamp(rolled.raw + e.deltaX * k / perStep(), rolled.from - 1.2, rolled.from + 1.2); m.x = give(rolled.raw); m.v = clamp((m.x - x0) / 0.016, -5, 5); m.to = m.x; touch(); clearTimeout(roll);
			var end = function () { if (!rolled) return; var f = Math.round(rolled.from), n = many(), to = f + Math.round(clamp((m.x - f) * 1.7, -1, 1)); rolled = null; quiet = performance.now(); m.v = clamp(m.v, -3, 3); spring(m, n > 2 ? to : clamp(to, 0, Math.max(0, n - 1)), 640); }; if ((d < rolled.peak * 0.3 && Math.abs(m.x - rolled.from) > 0.25) || Math.abs(m.x - rolled.from) >= 1.1) end(); else roll = setTimeout(end, 90);
		}
		function key(e) {
			if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || still(e)) return; var d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); w.go(d); } else if (e.key === 'Escape' && me.level) { e.preventDefault(); e.stopPropagation(); w.near(me.level === 2 ? w.front : null); }
		}
		var ear = [['pointerdown', down], ['pointermove', drag], ['pointerup', function (e) { up(e); }], ['pointercancel', function (e) { up(e, true); }], ['wheel', wheel], ['keydown', key], ['dragstart', function (e) { e.preventDefault(); }]];

		/* ---- the contract ---- */
		function kindOf(id) { return id && typeof id === 'object' ? id.kind : id; }
		function goTo(i, ms) { var c = Math.round(turn.to), d = ((i - nearest(c)) % N + N) % N; if (closed && d > N / 2) d -= N; if (!closed) { c = 0; d = i; } spring(turn, c + d, ms); }
		w.go = function (to, x) {
			var ms = x && x.ms != null ? x.ms : null, n = many(); if (!N) return w; if (typeof to === 'number') {
				if (me.level === 2 && G && n) { var a = Math.round(step.to) + to; spring(step, n > 2 ? a : ((a % n) + n) % n, ms == null ? 760 : ms); } else { var b = Math.round(turn.to) + to; spring(turn, closed ? b : ((b % N) + N) % N, ms == null ? 760 : ms); }
			} else if (idx[to] != null) { if (me.level === 2) { me.level = 1; me.thing = null; move({ e2: 0 }, 640, glide); say('level', 1); } goTo(idx[to], ms == null ? 800 : ms); }
			if (!G || calm() || ms === 0) face(); return w;
		};
		w.near = function (id) {
			var k = kindOf(id), rec = id && typeof id === 'object' ? id.record : null, was = me.level; if (id && idx[k] == null) return w; var lv = id ? (rec != null ? 2 : 1) : 0, far = id && idx[k] !== front, ms = 780;
			if (was === 2 && (lv < 2 || far)) me.thing = null; me.level = lv;
			if (far) { goTo(idx[k], G ? 860 : 0); front = idx[k]; say('front', kinds[front].id); }
			if (lv === 2) {
				me.thing = rec; if (G) {
					var ord = G.isles[front].order, i = ord.indexOf(String(rec)), n = ord.length, away = lead !== front;
					if (i < 0) { me.level = lv = 1; me.thing = null; }
					else if (p.e2 > 0.02 && !away) { var c = Math.round(step.to), d = i - (((c % n) + n) % n); if (n > 2) { if (d > n / 2) d -= n; if (d < -n / 2) d += n; } if (n > 2 && Math.abs(d) > 2) { hop(); at2(i); } else spring(step, n > 2 ? c + d : i, 760); }
					else { if (p.e2 > 0.02) hop(); lead = front; at2(i); }
				}
			}
			move({ e1: lv ? 1 : 0 }, was === 2 && !lv ? 900 : ms, glide); move({ e2: lv === 2 ? 1 : 0 }, was === 0 && lv === 2 ? 900 : ms, glide); if (lv !== was) say('level', lv); if (lv === 2 && me.thing != null) say('thing', me.thing); return w;
		};
		function at2(i) { step.x = step.to = i; step.v = 0; step.s = null; }
		/* a thing that is not next door is flown to from here, not walked to past all the others */
		function hop() { if (!now || calm()) return; leap = { X: now, yaw: G.isles.map(function (I) { return I.yaw || 0; }) }; p.leap = 0; delete tw.leap; move({ leap: 1 }, 780, glide, 0, function () { leap = null; }); }
		w.month = function (m, ms) {
			var to = {}, t = ms == null ? 160 : ms; if (!m) return w; if (m.at != null) to.hour = clamp(m.at, 0, 1); Object.keys(m.lift || {}).forEach(function (k) { if (idx[k] != null) to['l' + idx[k]] = clamp(m.lift[k], 0, 1); }); if (Object.keys(to).length) move(to, t, out);
			stones.forEach(function (s) { if (!m.stones || m.stones[s.id] == null) return; var a = Math.max(0, +m.stones[s.id] || 0), K1 = 'a:' + s.id, K2 = 'd:' + s.id, x = {}; x[K1] = a; move(x, t, out); x = {}; x[K2] = a > 0 ? 0 : 1; if ((tw[K2] ? tw[K2].b : p[K2]) !== x[K2]) move(x, t ? (a > 0 ? 300 : 460) : 0, a > 0 ? out : fall); }); return w;
		};
		w.part = function (q, ms) { var to = {}; kinds.forEach(function (k, i) { to['s' + i] = q ? clamp(q[k.id] == null ? 0 : q[k.id], 0, 1) : 1; }); move(to, ms == null ? 520 : ms, out); return w; };
		/* what does not answer goes pale; what does stands up a little */
		w.light = function (f) {
			lit = f || null; if (!G) return w; var pale = G.pale, any = false; pale.reverse(); p.was = p.dim; delete tw.dim; delete tw.was;
			G.isles.forEach(function (I) { var done = []; I.order.forEach(function (id) { var t = I.out.things[id]; if (!t.node || done.indexOf(t.node) >= 0) return; if (t.bed) done.push(t.node); var on = !lit || (t.bed ? I.order.some(function (x) { return I.out.things[x].bed && lit(x, I.id); }) : lit(id, I.id)), was = t.off; t.off = !on; any = any || !on; t.node.traverse(function (m) { if (!m.isMesh) return; var i = m.userData.skin; if (i == null) i = m.userData.skin = Math.max(0, S.skins.indexOf(m.material)); m.material = !on ? pale[0][i] : was ? pale[1][i] : S.skins[i]; }); }); });
			p.dim = 0; move({ dim: any ? 1 : 0 }, 320, out); move({ was: 0 }, 320, out, 0, function () { if (!G) return; G.isles.forEach(function (I) { I.order.forEach(function (id) { var t = I.out.things[id]; if (t.node && !t.off) t.node.traverse(function (m) { if (m.isMesh && m.userData.skin != null) m.material = S.skins[m.userData.skin]; }); }); }); touch(); }); return w;
		};
		var lit = null;
		w.above = function (on) { if (on) { fitted(); packed(); if (me.level) w.near(null); } move({ above: on ? 1 : 0 }, 860, glide); return w; };
		/* every size equal, and the records on each island in no order that says which is largest */
		w.hide = function (on) { on = !!on; if (on === hidden) return w; hidden = on; p.hid = on ? 1 : 0; again(); return w; };
		w.night = function (on) { on = !!on; if (on === night) return w; night = on; o.night = on; again(); return w; };
		w.pad = function (q, ms) { Object.assign(pad, q || {}); var t = ms == null ? 0 : ms; move({ pt: pad.top || 0, pr: pad.right || 0, pb: pad.bottom || 0, pl: pad.left || 0 }, t, glide); return w; };
		function spot(id) {
			if (!now) return null; var i, I, v = new T.Vector3(), a, b, c, k; if (idx[id] != null) {
				I = G.isles[idx[id]]; k = I.k; v.set(0, 0, 0).applyMatrix4(I.hold.matrixWorld); a = eye({ x: v.x, y: v.y + I.top * k, z: v.z }, now); b = eye({ x: v.x, y: v.y + I.low * k, z: v.z }, now); c = eye(v, now); var r = U * k * c.k; if (p.above > 0.5) { a = { x: c.x, y: c.y - r }; b = { x: c.x, y: c.y + r }; }
				return { x: c.x, y: a.y, low: { x: c.x, y: b.y }, mid: { x: c.x, y: c.y }, box: { l: c.x - r, t: a.y, r: c.x + r, b: b.y }, size: r, d: c.d, i: I.i, front: I.i === front, a: I.P.a };
			}
			var Q = G.stones.filter(function (q) { return q.s.id === id; })[0]; if (Q) { Q.scale.getWorldPosition(v); k = Q.now * Q.w / 2 * (Q.on >= 0 ? Q.g.scale.x : 1); c = eye(v, now); var hh = Q.high * Q.now * (Q.on >= 0 ? Q.g.scale.x : 1), up = Q.on >= 0 ? 0 : hh; a = eye({ x: v.x, y: v.y + up, z: v.z }, now); b = eye({ x: v.x, y: v.y + up - hh, z: v.z }, now); return { x: c.x, y: a.y, low: { x: c.x, y: b.y }, box: { l: c.x - k * c.k, t: a.y, r: c.x + k * c.k, b: b.y }, size: k * c.k, d: c.d, gone: !Q.g.visible, i: Q.on, front: Q.on < 0 || Q.on === front, a: Q.on >= 0 ? G.isles[Q.on].P.a : 0, stone: true }; }
			for (i = 0; i < N; i++) { I = G.isles[(front + i) % N]; var t = I.out.things[id]; if (!t) continue; k = I.k; v.set(t.at[0] * k, t.at[1] * k, t.at[2] * k).applyMatrix4(I.hold.matrixWorld); c = eye(v, now); a = eye({ x: v.x, y: v.y + t.h * k, z: v.z }, now); var tr = t.r * k * c.k; return { x: c.x, y: a.y, low: { x: c.x, y: c.y }, box: { l: c.x - tr, t: a.y, r: c.x + tr, b: c.y }, size: tr, d: c.d, i: I.i, front: me.level === 2 ? id === me.thing : I.i === front, a: I.P.a }; }
			return null;
		}
		w.at = function (id) {
			var c = G && size.w ? spot(id) : null; if (!c) return { x: p.pl + (size.w - p.pl - p.pr) / 2, y: p.pt + (size.h - p.pt - p.pb) / 2, seen: false, front: false, box: { l: 0, t: 0, r: 0, b: 0 }, low: { x: 0, y: 0 }, size: 0 };
			/* seen: in the picture, and no nearer island stands before it */
			var on = !c.gone && c.x > 4 && c.x < size.w - 4 && c.y > -8 && c.y < size.h - 4, my = c.mid ? c.mid.y : (c.y + c.low.y) / 2; if (on && c.i >= 0 && !c.front && p.above < 0.5) on = !G.isles.some(function (I) { if (I.i === c.i) return false; var k = spot(I.id); return k.d < c.d - 0.5 && c.x > k.box.l + k.size * 0.25 && c.x < k.box.r - k.size * 0.25 && my > k.box.t + 6 && my < k.box.b - k.size * 0.3; });
			c.seen = !!on; delete c.d; delete c.a; delete c.i; delete c.gone; return c;
		};
		w.fit = function () { var r = { w: host.clientWidth, h: host.clientHeight }; if (!r.w || !r.h) return w; if (r.w === size.w && r.h === size.h && dirty === false) { touch(); return w; } size = r; if (ren) { ren.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); ren.setSize(r.w, r.h, false); } if (pack) { fitted(); packed(); } ground(); if (G) { cancelAnimationFrame(raf); raf = 0; dirty = true; tick(); } return w; };
		w.arc = function (t) { return arc(clamp(t, 0, 1)); }; w.sun = function () { return typeof o.sun === 'function' ? o.sun(p.hour) : arc(p.hour); };
		w.order = function (k) { return G && idx[k] != null ? G.isles[idx[k]].order.slice() : []; };
		/* the ring comes round and the islands rise into it, the one in front first */
		w.arrive = function () {
			if (!G || calm()) return w; if (me.level) { delete tw.e1; delete tw.e2; p.e1 = 0; p.e2 = 0; p.rise = 1; move({ e1: 1 }, 900, glide); if (me.level === 2) move({ e2: 1 }, 900, glide); }
			else { p.rise = 0; move({ rise: 1 }, 900, function (t) { return t; }); if (closed) { var to = Math.round(turn.to); turn.x = to - 0.55; turn.v = 0; spring(turn, to, 1150); wasV = 0; } } return w;
		};
		w.on = function (k, f) { (ears[k] = ears[k] || []).push(f); if (flat) flat.on(k, f); else if (k === 'ready' && told) f(); return w; };
		w.free = function () { dead = true; if (flat) { flat.free(); flat = null; return; } drop(); close(); };
		w.pick = pickAt;

		/* the sky before anything is drawn: the same colours, in css, so nothing flashes */
		function ground() { var h = hourOf(night ? HOURS.dark : HOURS.day, clamp(p.hour, 0, 1)), css = function (c) { return 'rgb(' + c.map(function (x) { return Math.round(x * 255); }).join(',') + ')'; }; host.style.background = 'linear-gradient(' + css(h.sky[0]) + ',' + css(h.sky[1]) + ' 30%,' + css(h.sky[2]) + ' 58%,' + css(h.sky[3]) + ' 80%,' + css(h.land[2]) + ' 80.1%)'; }
		function drop() { cancelAnimationFrame(raf); raf = 0; if (!G) return; [G.scene, G.back].forEach(function (s) { s.traverse(function (m) { if (m.geometry) m.geometry.dispose(); if (m.material && m.material.dispose) m.material.dispose(); }); }); G.pale.forEach(function (l) { l.forEach(function (m) { m.dispose(); }); }); G.light.sun.shadow.dispose(); if (S.free) S.free(); G = null; now = null; pack = null; }
		function close() { ear.forEach(function (x) { host.removeEventListener(x[0], x[1]); }); clearTimeout(roll); if (io) io.disconnect(); if (ro) ro.disconnect(); document.removeEventListener('visibilitychange', back); host.classList.remove('w-held'); if (ren) { var c = ren.domElement; ren.dispose(); try { ren.forceContextLoss(); } catch (e) {} c.remove(); ren = null; } }
		function back() { if (!document.hidden) touch(); }
		/* the models again, in another light or with nothing told by size: the same place, the same moment */
		function again() { if (!G) { ground(); return; } try { var th = me.thing; drop(); build(); size.w = 0; lead = front; leap = null; if (me.level === 2) { var i = G.isles[front].order.indexOf(String(th)); step.x = step.to = Math.max(0, i); step.s = null; } if (lit) { var f = lit; w.light(f); } w.fit(); } catch (e) { if (window.console) console.warn('World: building failed, the flat one takes over', e); hand(); } }
		/* the flat world takes over, just where this one stood */
		function hand() {
			if (dead || flat) return; var was = { front: N ? kinds[front].id : null, level: me.level, thing: me.thing }; drop(); close(); host.style.background = ''; o.hidden = hidden; o.night = night;
			if (window.WorldFlat) { flat = window.WorldFlat(o); Object.keys(ears).forEach(function (k) { ears[k].forEach(function (f) { flat.on(k, f); }); }); ['go', 'near', 'month', 'part', 'light', 'above', 'hide', 'pad', 'at', 'fit', 'arc', 'sun', 'order', 'arrive', 'night'].forEach(function (k) { if (flat[k]) w[k] = function () { return flat[k].apply(flat, arguments); }; }); var m = { at: p.hour, stones: {}, lift: {} }; stones.forEach(function (s) { m.stones[s.id] = p['a:' + s.id]; }); kinds.forEach(function (k, i) { m.lift[k.id] = p['l' + i]; }); flat.pad(pad, 0); if (was.front) flat.go(was.front, { ms: 0 }); if (was.level) flat.near(was.thing ? { kind: was.front, record: was.thing } : was.front); flat.month(m, 0); }
			else { ground(); told = true; say('ready'); }
		}
		Object.defineProperties(w, { front: { enumerable: true, get: function () { return flat ? flat.front : N ? kinds[front].id : null; } }, level: { enumerable: true, get: function () { return flat ? flat.level : me.level; } }, thing: { enumerable: true, get: function () { return flat ? flat.thing : me.thing; } }, real: { enumerable: true, get: function () { return !flat && !!G; } } });

		/* ---- begin: the sky at once, the world as soon as three.js is here ---- */
		if (getComputedStyle(host).position === 'static') host.style.position = 'relative'; host.style.touchAction = 'pan-y'; if (o.sizes) Object.assign(pad, o.sizes);
		size = { w: host.clientWidth, h: host.clientHeight }; ground(); ear.forEach(function (x) { host.addEventListener(x[0], x[1], x[0] === 'wheel' ? { passive: false } : false); });
		var io = new IntersectionObserver(function (a) { seen = a[a.length - 1].isIntersecting; if (seen && G) { last = 0; wake(); } }), ro = new ResizeObserver(function () { if (host.clientWidth !== size.w || host.clientHeight !== size.h) w.fit(); }); io.observe(host); ro.observe(host); document.addEventListener('visibilitychange', back);
		function start() { if (dead || flat) return; try { setup(); build(); size.w = 0; lead = front; if (me.level === 2) { var i = G.isles[front].order.indexOf(String(me.thing)); if (i < 0) { me.level = 1; me.thing = null; p.e2 = 0; } else step.x = step.to = i; } if (lit) w.light(lit); if (o.arrive !== false) w.arrive(); w.fit(); told = true; say('ready'); } catch (e) { if (window.console) console.warn('World: 3D is not to be had here, the flat one takes over', e); hand(); } }
		if (/flat/.test(location.hash)) setTimeout(function () { hand(); }, 0);
		else if (THREE) { T = THREE; Promise.resolve().then(start); } else import(window.THREE_URL || new URL('../kit/vendor/three.module.min.js', HERE).href).then(function (m) { THREE = T = m; start(); }, function () { hand(); });
		return w;
	};
})();
