/* MA-504, h1, The home being paid for: what the two pictures share (TowerKit) and the one without 3D (TowerFlat, svg).
   Load after MA-497/3a/stuff.js, before or after h1/scene.js. The page only ever calls Tower (scene.js): it draws this one for #flat, while 3D loads, and if 3D fails.

   What is true. The front of the building, from the ground to the top cornice, is everything owned. Each kind is a part of its height, true to its share. The cloth covers what is
   owed: its area is owed / owned of the front at every month. It stands on the ground at the right, always as wide, so its height alone falls: the last loan to end is at the foot, the
   first to end at the top. What is not under cloth is ours, and only there are the windows lit. The roof, the crane and the street measure nothing. */
(function () {
	'use strict';
	var K = (window.TowerKit = {});
	function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
	function mix(a, b, t) { return a + (b - a) * t; }
	function soft(x) { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }
	function out(t) { t = clamp(t, 0, 1); return 1 - Math.pow(1 - t, 3); }
	function glide(t) { return t < 0.42 ? 0.5 * Math.pow(t / 0.42, 2.4) * 0.84 : 1 - 0.58 * Math.pow((1 - t) / 0.58, 3); }
	/* lands a little past its place, once, and settles */
	function land(t) { t = clamp(t, 0, 1) - 1; return 1 + 2.3 * t * t * t + 1.3 * t * t; }
	K.clamp = clamp; K.mix = mix; K.soft = soft; K.out = out; K.glide = glide; K.land = land;

	/* ---- colours, mixed from the app's tokens (the same as MA-497/3a/stuff.js and world.js) ---- */
	function hex(h) { return [1, 3, 5].map(function (i) { return parseInt(h.slice(i, i + 2), 16) / 255; }); }
	function blend(a, b, t) { return [0, 1, 2].map(function (i) { return a[i] + (b[i] - a[i]) * t; }); }
	function css(c, a) { return 'rgb' + (a == null ? '' : 'a') + '(' + c.map(function (v) { return Math.round(clamp(v, 0, 1) * 255); }).join(',') + (a == null ? '' : ',' + a) + ')'; }
	K.blend = blend; K.css = css;
	var WHITE = [1, 1, 1], CREAM = hex('#FCEED6'), CORAL = hex('#FF6B4F'), GOLD = hex('#F6BC4F'), INK = hex('#13213A'), INK2 = hex('#1C2E4D'), BLACK = hex('#0A0F18'), WATER = hex('#5FB8C9'), LEAF = hex('#4C8C4A'), STONE = hex('#4A5872'), SAND = hex('#DCC9A6');
	var C1 = hex('#C2381F'), C2 = hex('#2453C9'), C3 = hex('#1D7A3E'), C4 = hex('#8A5300'), C5 = hex('#6B3FB8');
	/* the house paint: each kind's own colour, warmed a little so that the five sit together on one front */
	K.paint = function (night) {
		var N = { c1: hex('#D8492C'), c2: hex('#3F6FE0'), c3: hex('#2F9A57'), c4: hex('#B4761A'), c5: hex('#8156D2') }, P;
		if (night) P = { c1: blend(N.c1, INK, 0.16), c2: blend(N.c2, INK, 0.12), c3: blend(N.c3, INK, 0.1), c4: blend(N.c4, INK, 0.06), c5: blend(N.c5, INK, 0.12), stone: blend(STONE, INK, 0.2), trim: blend(hex('#E9DDD6'), C2, 0.06), glass: blend(INK, BLACK, 0.25), pale: blend(INK2, STONE, 0.35), pole: blend(STONE, WHITE, 0.34), plank: blend(SAND, STONE, 0.42), ink: blend(INK, BLACK, 0.3), leaf: blend(hex('#3F8060'), INK, 0.1), slate: blend(STONE, INK, 0.3) };
		else P = { c1: blend(C1, CREAM, 0.07), c2: blend(C2, CREAM, 0.1), c3: blend(C3, CREAM, 0.1), c4: blend(blend(C4, GOLD, 0.46), C1, 0.06), c5: blend(C5, CREAM, 0.1), stone: STONE, trim: blend(hex('#FFF1E2'), WHITE, 0.2), glass: blend(INK2, C2, 0.1), pale: blend(CREAM, WHITE, 0.45), pole: blend(STONE, WHITE, 0.12), plank: blend(SAND, C4, 0.24), ink: INK, leaf: LEAF, slate: blend(STONE, INK, 0.12) };
		P.gold = night ? GOLD : hex('#E0A43A'); P.coral = CORAL; P.water = WATER; P.sand = SAND; P.white = WHITE; return P;
	};
	/* the lenders' cloth: pale, heavy, each loan its own shade. Never red, never a pension's blue */
	K.cloth = function (i, night) {
		var base = night ? blend(STONE, WHITE, 0.72) : blend(WHITE, STONE, 0.07), t = [[night ? blend(WATER, LEAF, 0.14) : WATER, night ? 0.84 : 0.62], [GOLD, night ? 0.66 : 0.5], [LEAF, night ? 0.6 : 0.42], [C5, night ? 0.44 : 0.3], [SAND, 0.74], [STONE, 0.4], [blend(WATER, LEAF, 0.55), 0.5], [CREAM, 0.8], [blend(STONE, C5, 0.4), 0.34]][i % 9], c = blend(base, t[0], t[1]);
		return night ? blend(c, STONE, 0.06) : c;
	};
	/* the hour goes with the months. By day: first light, a clear day, gold, then dusk with the lamps lit. By night: deep night, then the first light of the morning after.
	   sky from its top to the horizon; town the far roofs; lawn, path and road the ground; sun, glow; lamp how strongly windows and lamps shine */
	var HOURS = {
		day: [
			{ t: 0, sky: [blend(WHITE, CORAL, 0.5), blend(blend(WHITE, CORAL, 0.38), GOLD, 0.16), blend(CREAM, GOLD, 0.36), blend(CREAM, WHITE, 0.35)], town: blend(blend(WHITE, CORAL, 0.42), C5, 0.16), lawn: [blend(blend(WHITE, LEAF, 0.5), GOLD, 0.2), blend(blend(WHITE, LEAF, 0.5), GOLD, 0.2)], path: blend(CREAM, CORAL, 0.07), road: blend(blend(WHITE, STONE, 0.4), CORAL, 0.16), sun: blend(WHITE, GOLD, 0.16), glow: blend(CREAM, GOLD, 0.3), lamp: 0.5 },
			{ t: 0.2, sky: [blend(WHITE, GOLD, 0.62), blend(WHITE, GOLD, 0.44), blend(CREAM, GOLD, 0.16), blend(CREAM, WHITE, 0.5)], town: blend(blend(WHITE, GOLD, 0.44), C4, 0.2), lawn: [blend(blend(WHITE, LEAF, 0.56), GOLD, 0.16), blend(blend(WHITE, LEAF, 0.52), GOLD, 0.14)], path: blend(CREAM, GOLD, 0.1), road: blend(blend(WHITE, STONE, 0.38), GOLD, 0.12), sun: blend(CREAM, WHITE, 0.7), glow: WHITE, lamp: 0.36 },
			{ t: 0.44, sky: [blend(WHITE, GOLD, 0.74), blend(WHITE, GOLD, 0.48), blend(WHITE, GOLD, 0.24), blend(CREAM, WHITE, 0.7)], town: blend(blend(WHITE, GOLD, 0.5), LEAF, 0.2), lawn: [blend(blend(WHITE, LEAF, 0.62), GOLD, 0.12), blend(blend(WHITE, LEAF, 0.56), GOLD, 0.1)], path: blend(CREAM, WHITE, 0.3), road: blend(blend(WHITE, STONE, 0.36), GOLD, 0.06), sun: WHITE, glow: WHITE, lamp: 0.3 },
			{ t: 0.68, sky: [blend(blend(WHITE, GOLD, 0.7), CORAL, 0.14), blend(CREAM, GOLD, 0.44), blend(CREAM, GOLD, 0.52), blend(CREAM, CORAL, 0.2)], town: blend(blend(CREAM, GOLD, 0.44), C4, 0.22), lawn: [blend(blend(WHITE, LEAF, 0.56), GOLD, 0.34), blend(blend(WHITE, LEAF, 0.54), GOLD, 0.26)], path: blend(CREAM, GOLD, 0.22), road: blend(blend(WHITE, STONE, 0.42), GOLD, 0.16), sun: blend(CREAM, GOLD, 0.5), glow: CREAM, lamp: 0.6 },
			{ t: 0.86, sky: [blend(WHITE, CORAL, 0.52), blend(blend(WHITE, CORAL, 0.44), GOLD, 0.3), blend(CREAM, GOLD, 0.66), blend(CREAM, GOLD, 0.4)], town: blend(blend(WHITE, CORAL, 0.5), C5, 0.24), lawn: [blend(blend(WHITE, LEAF, 0.56), CORAL, 0.16), blend(blend(WHITE, LEAF, 0.54), CORAL, 0.14)], path: blend(CREAM, CORAL, 0.16), road: blend(blend(WHITE, STONE, 0.46), CORAL, 0.2), sun: blend(CREAM, GOLD, 0.4), glow: CREAM, lamp: 0.84 },
			{ t: 1, sky: [blend(blend(WHITE, C5, 0.38), CORAL, 0.14), blend(blend(WHITE, C5, 0.24), CORAL, 0.34), blend(CREAM, CORAL, 0.5), blend(CREAM, GOLD, 0.62)], town: blend(blend(WHITE, C5, 0.5), CORAL, 0.26), lawn: [blend(blend(WHITE, LEAF, 0.68), C5, 0.16), blend(blend(WHITE, LEAF, 0.62), C5, 0.16)], path: blend(blend(CREAM, CORAL, 0.2), C5, 0.1), road: blend(blend(WHITE, STONE, 0.5), C5, 0.2), sun: blend(CREAM, GOLD, 0.3), glow: blend(CREAM, GOLD, 0.5), lamp: 1 }
		],
		night: [
			{ t: 0, sky: [blend(BLACK, INK, 0.75), blend(INK, WATER, 0.1), blend(INK2, WATER, 0.24), blend(blend(INK2, WATER, 0.34), GOLD, 0.16)], town: blend(INK, WATER, 0.1), lawn: [blend(INK, LEAF, 0.3), blend(INK, LEAF, 0.22)], path: blend(INK2, STONE, 0.72), road: blend(INK, STONE, 0.3), sun: blend(CREAM, WHITE, 0.4), glow: blend(WHITE, WATER, 0.5), lamp: 1 },
			{ t: 0.6, sky: [blend(BLACK, INK, 0.8), blend(INK, WATER, 0.13), blend(INK2, C5, 0.26), blend(blend(INK2, C5, 0.42), CORAL, 0.16)], town: blend(INK, C5, 0.14), lawn: [blend(INK, LEAF, 0.3), blend(INK, LEAF, 0.22)], path: blend(INK2, STONE, 0.74), road: blend(INK, STONE, 0.32), sun: blend(CREAM, WHITE, 0.3), glow: blend(WHITE, C5, 0.4), lamp: 1 },
			{ t: 1, sky: [blend(BLACK, INK, 0.9), blend(INK, C5, 0.36), blend(blend(INK2, C5, 0.5), CORAL, 0.34), blend(CORAL, GOLD, 0.42)], town: blend(blend(INK, C5, 0.3), CORAL, 0.1), lawn: [blend(blend(INK, LEAF, 0.34), CORAL, 0.08), blend(INK, LEAF, 0.24)], path: blend(blend(INK2, STONE, 0.8), CORAL, 0.14), road: blend(blend(INK, STONE, 0.36), CORAL, 0.06), sun: blend(CREAM, GOLD, 0.35), glow: blend(GOLD, CORAL, 0.35), lamp: 1 }
		]
	};
	K.hour = function (night, t) {
		var l = night ? HOURS.night : HOURS.day, i = 0; t = clamp(t, 0, 1); while (i < l.length - 2 && t > l[i + 1].t) i++;
		var a = l[i], b = l[i + 1], f = soft((t - a.t) / (b.t - a.t)), two = function (k) { return blend(a[k], b[k], f); }, all = function (k) { return a[k].map(function (c, j) { return blend(c, b[k][j], f); }); };
		return { sky: all('sky'), lawn: all('lawn'), town: two('town'), path: two('path'), road: two('road'), sun: two('sun'), glow: two('glow'), lamp: mix(a.lamp, b.lamp, f) };
	};
	/* a lit window: morning it is only warm, at dusk and at night it shines */
	K.lit = function (night, lamp) { return blend(blend(CREAM, GOLD, 0.34), blend(GOLD, CREAM, 0.3), night ? 1 : lamp); };

	/* ---- the plan: where everything stands, in units. The front is H high and W wide, its foot in the middle at 0, 0 ---- */
	var STYLE = new Map([['c1', 'home'], ['c2', 'loggia'], ['c4', 'arch'], ['c5', 'vault'], ['c3', 'bank']]), ROOM = new Map([['home', 1.36], ['loggia', 1.72], ['arch', 1.5], ['vault', 1.12], ['bank', 1.5]]);
	K.plan = function (data, hidden, aspect) {
		var H = 10, W = clamp((aspect || 0.6) * 14.6 - 2.3, 3.9, 6.9), D = 3.7, months = Math.max(1, data.months || (data.owed || [0]).length), owned = Math.max(1e-6, +data.owned || 0), empty = !(+data.owned > 0) || !(data.parts || []).some(function (x) { return +x.share > 0; }), owed = !empty && data.owed && data.owed.length ? data.owed : [0], i;
		var loans = (empty ? [] : data.loans || []).map(function (l, n) {
			var o = l.owed && l.owed.length ? l.owed : [0], e = o.findIndex(function (v) { return !(+v > 0); }); if (e < 0) e = o.length < months ? o.length : Infinity; return { id: l.id, name: l.name, owed: o, end: e, n: n };
		}).filter(function (l) { return l.end > 0; });
		function at(list, m) { var a = Math.floor(m), f = m - a, x = +list[a] || 0, y = +list[a + 1] || 0; return f > 0 ? mix(x, y, f) : x; }
		/* what is owed and in no loan the page names is a stretch of its own, at the top */
		var rest = owed.map(function (v, m) { return Math.max(0, v - loans.reduce(function (s, l) { return s + (+l.owed[m] || 0); }, 0)); }); if (!hidden && rest.some(function (v, m) { return v > owned * 0.002 && v > owed[m] * 0.01; })) { var e = rest.findIndex(function (v) { return !(v > 0); }); loans.push({ id: 'owed', name: '', owed: rest, end: e < 0 ? Infinity : e, n: loans.length }); }
		loans.sort(function (a, b) { return a.end === b.end ? (+b.owed[0] || 0) - (+a.owed[0] || 0) : b.end - a.end; }); loans.forEach(function (l, n) { l.tint = n; });
		var most = Math.max.apply(null, owed) / owned, wide = !loans.length || !(most > 0) ? 0 : hidden ? 0.3 : clamp(most, 0.24, 1), w = wide * W, n = loans.length || 1, per = H / (Math.max(0.01, wide) * owned);
		var q = { H: H, W: W, D: D, w: w, x0: -W / 2, xs: W / 2 - w, x1: W / 2, months: months, loans: loans, hidden: !!hidden, zones: [], windows: [] };
		/* the cloth at month m, from the ground up. With amounts hidden every loan is as high as the next, and goes on its day */
		q.stack = function (m) { var y = 0; return loans.map(function (l) { var h = hidden ? H * 0.78 / n * clamp(l.end - m, 0, 1) : at(l.owed, m) * per, r = { l: l, y0: y, y1: y + h }; y += h; return r; }); };
		q.top = function (m) { var s = q.stack(m); return s.length ? s[s.length - 1].y1 : 0; };
		q.monthAt = function (y) { var lo = 0, hi = months - 1; while (lo < hi) { var c = (lo + hi) >> 1; if (q.top(c) <= y + 1e-6) hi = c; else lo = c + 1; } return lo > 0 && Math.abs(q.top(lo - 1) - y) < Math.abs(q.top(lo) - y) ? lo - 1 : lo; };
		q.clear = months - 1; for (i = 0; i < months; i++) if (!(q.top(i) > 1e-6)) { q.clear = i; break; }
		q.free = !loans.length || q.top(months - 1) <= 1e-6;

		function bays(a, b) { var span = b - a, c = Math.max(1, Math.round(span / 1.5)), l = [], k; if (span < 0.4) return l; for (k = 0; k < c; k++) l.push({ x: a + span * (k + 0.5) / c, w: span / c }); return l; }
		var left = bays(-W / 2 + 0.24, W / 2 - w - (w ? 0.08 : 0.24)), right = w ? bays(W / 2 - w + 0.1, W / 2 - 0.24) : [], y = 0, parts = (data.parts || []).filter(function (p) { return +p.share > 0; }), sum = parts.reduce(function (s, p) { return s + +p.share; }, 0) || 1;
		
		q.empty = empty; q.left = left; q.right = right; q.door = !q.empty && left.length ? left[Math.floor((left.length - 1) / 2)] : null;
		parts.forEach(function (part, z) {
			var h = hidden ? H / parts.length : H * part.share / sum, style = STYLE.get(part.tone) || 'vault', room = ROOM.get(style), c = Math.max(1, Math.round(h / room)), s, Z = { i: z, id: part.id, label: part.label, tone: part.tone, share: part.share / sum, y: y, h: h, style: h < 0.62 ? 'frieze' : style, floors: [] };
			for (s = 0; s < c; s++) Z.floors.push({ y: h * s / c, h: h / c });
			if (Z.style === 'frieze') left.concat(right).forEach(function (b, n) { [-1, 0, 1].forEach(function (k) { add(Z, b, n >= left.length, b.x + k * b.w * 0.3, h * 0.24, b.w * 0.17, h * 0.5, false, 0, n); }); });
			else Z.floors.forEach(function (f, j) {
				left.concat(right).forEach(function (b, n) {
					var side = n >= left.length, door = z === 0 && j === 0 && b === q.door; if (door) { Z.door = { x: b.x, w: Math.min(b.w * 0.56, 0.84), h: Math.min(f.h * 0.84, 1.24) }; return; }
					if (Z.style === 'loggia') add(Z, b, side, b.x, f.y + f.h * 0.1, b.w * 0.78, f.h * 0.76, true, j, n);
					else if (Z.style === 'arch') add(Z, b, side, b.x, f.y + f.h * 0.17, Math.min(b.w * 0.66, 1.05), f.h * 0.68, true, j, n);
					else if (Z.style === 'bank') add(Z, b, side, b.x, f.y + f.h * 0.2, b.w * 0.5, f.h * 0.6, false, j, n);
					else if (Z.style === 'vault') { var v = Math.min(b.w * 0.74, f.h * 0.72); add(Z, b, side, b.x, f.y + (f.h - v) * 0.44, v, v, false, j, n); }
					else add(Z, b, side, b.x, f.y + f.h * (z === 0 && j === 0 ? 0.24 : 0.2), Math.min(b.w * 0.52, 0.8), f.h * 0.6, c > 1 && j === c - 1, j, n);
				});
			});
			q.zones.push(Z); y += h;
		});
		function add(Z, b, side, x, y1, ww, hh, arch, j, n) { q.windows.push({ z: Z.i, x: x, y: y1, at: Z.y + y1, w: ww, h: hh, arch: arch, side: side, j: j, bay: n, style: Z.style }); }
		return q;
	};
	/* how lit a window is, 0 to 1: those in the lenders' stretch once the cloth has come down past their middle */
	K.glow = function (w, top) { return w.side ? clamp((w.at + w.h * 0.55 - top) / 0.28, 0, 1) : 1; };
	/* the arrival, r from 0 to 1: the floors go up one on the other (the sum), the windows light (ours), the cloth and the crane come (owed) */
	K.stage = function (r, n) {
		return { floor: function (i) { return r >= 1 ? 1 : Math.max(0.0001, land((r - 0.34 * i / Math.max(1, n)) / 0.26)); }, lit: function (w, W, H) { return r >= 1 ? 1 : clamp((r - 0.4 - 0.2 * (w.at / H) - 0.1 * (w.x / W + 0.5)) / 0.08, 0, 1); }, cloth: r >= 1 ? 1 : out((r - 0.56) / 0.4), crane: r >= 1 ? 0 : 1.9 * (1 - glide(clamp((r - 0.44) / 0.56, 0, 1))), roof: r >= 1 ? 1 : clamp((r - 0.3) / 0.05, 0.0001, 1) };
	};

	/* ---- numbers that move, and one frame for all that did. o = { draw, calm, live, step(t) -> still moving, rest } ---- */
	K.mover = function (o) {
		var m = { p: {} }, p = m.p, tw = new Map(), raf = 0, dirty = false, asked = 0;
		function tick() {
			raf = 0; if (!o.live()) return; var t = performance.now(), live = false, ended = []; m.late = t - asked;
			tw.forEach(function (x, k) { if (t < x.t) { live = true; return; } var f = clamp((t - x.t) / x.ms, 0, 1); if (x.a == null) x.a = p[k]; p[k] = f >= 1 ? x.b : mix(x.a, x.b, x.e(f)); dirty = true; if (f >= 1) { tw.delete(k); if (x.done) ended.push(x.done); } else live = true; });
			if (o.step && o.step(t)) { live = true; dirty = true; } if (dirty) { dirty = false; o.draw(t); } ended.forEach(function (f) { f(); }); if (live || dirty) m.wake(); else if (o.rest) o.rest();
		}
		m.wake = function () { if (!raf && o.live()) { asked = performance.now(); raf = requestAnimationFrame(tick); } };
		m.touch = function () { dirty = true; m.wake(); };
		m.now = function () { cancelAnimationFrame(raf); raf = 0; dirty = true; asked = performance.now(); tick(); };
		m.to = function (to, ms, e, wait, done) { var t = performance.now(); Object.keys(to).forEach(function (k, n) { if (!ms || o.calm()) { tw.delete(k); p[k] = to[k]; if (!n && done) done(); } else if (p[k] !== to[k] || tw.has(k)) tw.set(k, { a: wait ? null : p[k], b: to[k], t: t + (wait || 0), ms: ms, e: e || out, done: n ? null : done }); else if (!n && done) done(); }); m.touch(); };
		m.going = function (k) { return tw.has(k); }; m.stop = function () { cancelAnimationFrame(raf); raf = 0; tw.clear(); }; return m;
	};
	/* the top of the cloth is a handle: pull it down and the months go by. It is a second way; the page's own slider is the first, so nothing is announced here */
	K.grip = function (host, pull) {
		var n = document.createElement('div'), held = null; n.setAttribute('aria-hidden', 'true'); n.setAttribute('data-still', ''); n.className = 'tw-grip'; n.style.cssText = 'position:absolute;left:0;top:0;height:52px;cursor:ns-resize;touch-action:none;z-index:1;-webkit-tap-highlight-color:transparent'; host.appendChild(n);
		function local(e) { var b = host.getBoundingClientRect(); return (e.clientY - b.top) * (host.clientHeight / (b.height || 1)); }
		n.addEventListener('pointerdown', function (e) { if (e.button) return; held = { id: e.pointerId, off: local(e) - n.at, y: e.clientY, x: e.clientX, moved: false }; try { n.setPointerCapture(e.pointerId); } catch (x) {} });
		n.addEventListener('pointermove', function (e) { if (!held || e.pointerId !== held.id) return; if (!held.moved && Math.abs(e.clientY - held.y) < 4) return; held.moved = true; pull(local(e) - held.off); });
		n.addEventListener('pointerup', function (e) { if (held && !held.moved) pull(null, e); held = null; }); n.addEventListener('pointercancel', function () { held = null; });
		return { put: function (x, w, y, on) { n.at = y; n.style.display = on ? '' : 'none'; n.style.width = Math.max(44, w) + 'px'; n.style.transform = 'translate(' + (x - Math.max(0, 44 - w) / 2).toFixed(1) + 'px,' + (y - 26).toFixed(1) + 'px)'; }, free: function () { n.remove(); }, held: function () { return !!held; } };
	};
	/* where a part of a storey ends: measured on the wall between the two corner posts, so that even a small part is seen */
	K.cut = function (q, f) { return f <= 0 ? q.x0 - 1 : f >= 1 ? q.x1 + 90 : q.x0 + 0.25 + (q.W - 0.5) * f; };
	/* where the sum is written over the sky: [from this x, down to this y] */
	K.quiet = function (size, pad) { return pad.right > size.w * 0.4 ? [size.w - pad.right - 10, 124] : [0, pad.top]; };
	/* where the sun goes down: in the open, between the building and the cards */
	K.west = function (size, pad, r) { return size.w - pad.right + Math.min(pad.right * 0.5, 70) - r; };
	/* which named part a point of the front is on. x, y in units */
	K.hit = function (q, m, x, y) {
		if (x >= q.xs && x <= q.x1 + 0.1 && y >= -0.1 && y <= q.top(m)) { var s = q.stack(m), near = null, d = 1e9; s.forEach(function (b) { if (b.y1 - b.y0 <= 1e-6) return; var g = y < b.y0 ? b.y0 - y : y > b.y1 ? y - b.y1 : 0; if (g < d) { d = g; near = b.l.id; } }); return near || 'owed'; }
		if (x >= q.x0 - 0.2 && x <= q.x1 + 0.2 && y >= -0.3 && y <= q.H) { var z = q.zones.filter(function (Z) { return y < Z.y + Z.h; })[0]; return z ? z.id : q.empty ? null : q.zones[q.zones.length - 1].id; }
		return x >= q.x0 - 0.2 && x <= q.x1 + 0.2 && y > q.H && y < q.H + 3 ? 'end' : null;
	};
	/* the corners, in units, of a part of the front at month m: [x0, y0, x1, y1] */
	K.box = function (q, m, name) {
		if (name === 'owned') return [q.x0, 0, q.x1, q.H]; if (name === 'ours') return [q.x0, 0, q.xs, q.H]; var t = q.top(m), b, z;
		b = q.stack(m).filter(function (s) { return s.l.id === name; })[0]; if (b) return [q.xs, b.y0, q.x1, b.y1]; if (name === 'owed') return [q.xs, 0, q.x1, t]; z = q.zones.filter(function (x) { return x.id === name; })[0]; if (z) return [q.x0, z.y, q.xs, z.y + z.h]; return null;
	};

	/* ==================== the flat picture: the same building, looked at straight on, its far side going away to the right ==================== */
	var NS = 'http://www.w3.org/2000/svg', many = 0;
	window.TowerFlat = function (o) {
		var P = {}, host = o.host, ears = new Map(), dead = false, night = !!o.night, hidden = !!o.hidden, q = null, N = {}, size = { w: 0, h: 0 }, pad = { top: 0, right: 0, bottom: 0, left: 0 }, view = { k: 30, x: 0, y: 0 }, uid = 'tw' + (++many) + '-', shares = null, gone = new Map(), C, OX = 1.12, OY = 0.44, told = false, grip = null;
		function say(k, v, x) { (ears.get(k) || []).slice().forEach(function (f) { f(v, x); }); }
		function sv(t, a, into) { var n = document.createElementNS(NS, t); Object.keys(a || {}).forEach(function (k) { n.setAttribute(k, a[k]); }); if (into) into.appendChild(n); return n; }
		function set(n, a) { Object.keys(a).forEach(function (k) { n.setAttribute(k, a[k]); }); }
		function f2(x) { return (Math.round(x * 1000) / 1000).toString(); }
		var M = K.mover({ draw: draw, calm: function () { return !!o.calm; }, live: function () { return !dead && !!N.svg; } }), p = M.p; p.m = 0; p.rise = 1; p.flag = 0; p.fade = 0; p.crane = 0; p.away = 0; p.drop = 1; p.dropY = 0;
		if (getComputedStyle(host).position === 'static') host.style.position = 'relative';

		function rect(g, x, y, w, h, c, a) { return sv('rect', Object.assign({ x: f2(x), y: f2(-y - h), width: f2(Math.max(0, w)), height: f2(Math.max(0, h)), fill: css(c) }, a || {}), g); }
		function poly(g, pts, c, a) { return sv('path', Object.assign({ d: 'M' + pts.map(function (v) { return f2(v[0]) + ' ' + f2(-v[1]); }).join('L') + 'Z', fill: css(c) }, a || {}), g); }
		/* a block: its front, its right side and its top, the side going away */
		function block(g, x, y, w, h, c, deep) { var e = deep == null ? 1 : deep; poly(g, [[x + w, y], [x + w + OX * e, y + OY * e], [x + w + OX * e, y + h + OY * e], [x + w, y + h]], blend(c, C.ink, 0.3)); poly(g, [[x, y + h], [x + w, y + h], [x + w + OX * e, y + h + OY * e], [x + OX * e, y + h + OY * e]], blend(c, C.white, night ? 0.06 : 0.3)); return rect(g, x, y, w, h, c); }
		function holeD(w, grow) { var x0 = w.x - w.w / 2 - grow, x1 = w.x + w.w / 2 + grow, y0 = w.y - (grow ? grow * 0.4 : 0), y1 = w.y + w.h + grow, r = (x1 - x0) / 2; return w.arch ? 'M' + f2(x0) + ' ' + f2(-y0) + 'V' + f2(-(y1 - r)) + 'A' + f2(r) + ' ' + f2(r) + ' 0 0 1 ' + f2(x1) + ' ' + f2(-(y1 - r)) + 'V' + f2(-y0) + 'Z' : 'M' + f2(x0) + ' ' + f2(-y0) + 'V' + f2(-y1) + 'H' + f2(x1) + 'V' + f2(-y0) + 'Z'; }

		var PIC = new Map([['home', 'house'], ['loggia', 'workplace_pension'], ['arch', 'mutual_fund'], ['vault', 'fixed_deposit'], ['bank', 'savings_account']]);
		/* the small true thing in a window: a house, a chair under its shade, rising bars, a safe. s is its height */
		function thing(g, style, x, y, s, n) {
			var type = style === 'loggia' && n % 3 ? null : PIC.get(style); if (type && window.Flat && window.Things && window.Things.of(type) && window.Things.of(type).flat) { var pic = window.Flat.draw(type, { size: 64, small: true, night: night, country: 'UK' }); set(pic, { x: f2(x - s / 2), y: f2(-y - s * 0.98), width: f2(s), height: f2(s) }); g.appendChild(pic); return pic; }
			var t = sv('g', { transform: 'translate(' + f2(x) + ' ' + f2(-y) + ') scale(' + f2(s) + ')' }, g), dark = C.ink;
			if (style === 'home') { rect(t, -0.34, 0, 0.68, 0.5, C.trim); poly(t, [[-0.46, 0.48], [0, 0.98], [0.46, 0.48]], C.c1); rect(t, -0.08, 0, 0.18, 0.3, C.c1); }
			else if (style === 'loggia') { if (n % 3 === 0) { poly(t, [[-0.46, 0.62], [0, 0.98], [0.46, 0.62]], C.trim); rect(t, -0.02, 0, 0.04, 0.72, dark); poly(t, [[-0.34, 0.06], [-0.26, 0.06], [0.06, 0.2], [0.34, 0.5], [0.28, 0.54], [0.02, 0.28], [-0.34, 0.14]], C.c2); rect(t, -0.24, 0, 0.04, 0.12, dark); rect(t, 0.1, 0, 0.04, 0.26, dark); } else { rect(t, -0.1, 0, 0.2, 0.2, C.c1); sv('path', { d: 'M0 -.2 Q-.34 -.5 -.2 -.66 Q-.02 -.5 0 -.2 Q.02 -.6 .22 -.74 Q.34 -.46 0 -.2Z', fill: css(C.leaf) }, t); } }
			else if (style === 'arch') [0.3, 0.46, 0.68, 0.96].forEach(function (h, i) { rect(t, -0.44 + i * 0.23, 0, 0.18, h, i === 3 ? C.c3 : C.c4); });
			else if (style === 'vault') { rect(t, -0.44, 0.06, 0.88, 0.82, C.c5, { rx: 0.08 }); rect(t, -0.34, 0.16, 0.68, 0.62, blend(C.c5, C.white, 0.22), { rx: 0.05 }); sv('circle', { cx: 0, cy: -0.47, r: 0.17, fill: css(C.trim) }, t); rect(t, -0.025, 0.47, 0.05, 0.15, dark); }
			else if (style === 'bank') { rect(t, -0.4, 0, 0.8, 0.56, C.c3, { rx: 0.1 }); rect(t, -0.14, 0.44, 0.28, 0.05, dark); }
			return t;
		}

		function build() {
			C = K.paint(night); q = K.plan(o.data, hidden, aspect()); var old = N.svg, svg = sv('svg', { 'aria-hidden': 'true', class: 'tw-flat', style: 'position:absolute;inset:0;width:100%;height:100%;display:block' }), d = sv('defs', {}, svg), i;
			N = { svg: svg, zones: [], panes: [], bands: [], lifts: [] };
			N.grad = sv('linearGradient', { id: uid + 's', x1: 0, y1: 0, x2: 0, y2: 1 }, d); N.stops = [0, 0.42, 0.78, 1].map(function (t) { return sv('stop', { offset: t }, N.grad); });
			var gl = sv('radialGradient', { id: uid + 'g' }, d); N.halo = [[0, 0.95], [0.3, 0.5], [1, 0]].map(function (t) { return sv('stop', { offset: t[0], 'stop-opacity': t[1] }, gl); });
			var pl = sv('pattern', { id: uid + 'p', width: 0.3, height: 10, patternUnits: 'userSpaceOnUse' }, d); sv('rect', { width: 0.08, height: 10, fill: css(C.white, night ? 0.13 : 0.4) }, pl); sv('rect', { x: 0.17, width: 0.1, height: 10, fill: css(C.ink, night ? 0.2 : 0.1) }, pl);
			N.sky = sv('rect', { fill: 'url(#' + uid + 's)' }, svg); N.glow = sv('circle', { fill: 'url(#' + uid + 'g)' }, svg); N.sun = sv('path', {}, svg); N.stars = sv('g', { fill: css(C.white) }, svg); N.far = sv('path', { opacity: 0.55 }, svg); N.town = sv('path', {}, svg); N.lawn = sv('rect', {}, svg); N.road = sv('rect', {}, svg); N.dash = sv('path', { stroke: css(C.trim), fill: 'none', opacity: 0.6 }, svg);
			var g = (N.root = sv('g', {}, svg)), W = q.W, H = q.H;
			/* the pavement, the crane behind, the building floor by floor, its roof, and what stands in the street */
			N.path = sv('path', { d: 'M' + f2(-W / 2 - 2.9) + ' .62L' + f2(-W / 2 - 1.9) + ' -.4H' + f2(W / 2 + 3.6) + 'L' + f2(W / 2 + 2.6) + ' .62Z' }, g);
			tree(g, -W / 2 - 1.5, 0.1, 4.3); var cp = sv('clipPath', { id: uid + 'c' }, d); sv('rect', { x: -60, y: -60, width: 120, height: 59.7 }, cp); N.crane = sv('g', {}, sv('g', { 'clip-path': 'url(#' + uid + 'c)' }, g)); crane(N.crane); N.house = sv('g', {}, g);
			q.zones.forEach(function (Z) {
				var z = sv('g', {}, N.house), c = C[Z.tone] || C.stone, n; N.zones.push(z); block(z, -W / 2, 0, W, Z.h, c);
				/* the far side has its own windows; those next to the cloth light with it */
				if (Z.style !== 'frieze') Z.floors.forEach(function (f) { [0.17, 0.5, 0.82].forEach(function (u) { var x = W / 2 + OX * u, e = 0.1, lo = f.y + f.h * 0.26, hi = f.y + f.h * 0.76, pts = function (a, b0, b1) { return [[x - a * OX, b0 + (u - a) * OY], [x + a * OX, b0 + (u + a) * OY], [x + a * OX, b1 + (u + a) * OY], [x - a * OX, b1 + (u - a) * OY]]; }; poly(z, pts(e + 0.035, lo - 0.05, hi + 0.05), blend(C.trim, C.ink, 0.26)); poly(z, pts(e, lo, hi), C.glass); N.panes.push({ n: poly(z, pts(e, lo, hi), C.gold), w: { side: q.w > 0 && u - 0.1 < q.w / q.W, at: Z.y + lo + u * OY, h: hi - lo, x: W / 2, z: Z.i } }); }); });
				q.windows.filter(function (w) { return w.z === Z.i; }).forEach(function (w) {
					sv('path', { d: holeD(w, Z.style === 'frieze' ? 0.02 : 0.075), fill: css(C.trim) }, z); sv('path', { d: holeD(w, 0), fill: css(C.glass) }, z); n = sv('path', { d: holeD(w, 0) }, z); N.panes.push({ n: n, w: w });
					if (Z.style === 'frieze') return; if (!w.side && (Z.style !== 'home' || (w.j === 0 && w.bay === 0))) thing(z, Z.style, w.x, w.y + 0.01, Math.min(w.w * 0.9, w.h * 0.72), w.bay);
					else { rect(z, w.x - 0.02, w.y, 0.04, w.h, C.trim); rect(z, w.x - w.w / 2, w.y + w.h * 0.52, w.w, 0.04, C.trim); if (!w.side && (w.bay + w.j) % 2) { var s = w.w * 0.24; sv('path', { d: 'M' + f2(w.x - w.w / 2) + ' ' + f2(-w.y - w.h * 0.72) + 'h' + f2(s) + 'L' + f2(w.x - w.w / 2 + s * 0.4) + ' ' + f2(-w.y) + 'H' + f2(w.x - w.w / 2) + 'Z', fill: css(blend(c, C.white, 0.5)) }, z); } }
					if (Z.style === 'loggia') for (n = 0; n <= 6; n++) rect(z, w.x - w.w / 2 + w.w * n / 6 - 0.016, w.y, 0.032, 0.34, C.trim); rect(z, w.x - w.w / 2 - 0.13, w.y - 0.09 + (Z.style === 'loggia' ? 0.4 : 0), w.w + 0.26, 0.08, C.trim);
				});
				if (Z.style === 'home' && Z.floors.length > 2) { var f1 = Z.floors[1], x0 = -W / 2 + 0.1, xw = q.xs + W / 2 - 0.25; rect(z, x0, f1.y + 0.06, xw, 0.1, C.trim); rect(z, x0, f1.y + 0.44, xw, 0.05, C.trim); for (n = 0; n <= Math.round(xw / 0.2); n++) rect(z, x0 + n * (xw - 0.03) / Math.round(xw / 0.2), f1.y + 0.14, 0.03, 0.32, C.trim); }
				if (Z.door) door(z, Z.door);
				/* what a filter leaves out goes pale, from the right */
				n = rect(z, 0, 0, W, Z.h, C.pale, { opacity: 0 }); Z.veil = n; Z.veil2 = poly(z, [[W / 2, 0], [W / 2 + OX, OY], [W / 2 + OX, Z.h + OY], [W / 2, Z.h]], blend(C.pale, C.ink, 0.12), { opacity: 0 }); block(z, -W / 2 - 0.1, Z.h - (Z.h < 0.4 ? 0.02 : 0.07), W + 0.2, Z.i === q.zones.length - 1 ? 0.24 : Z.h < 0.4 ? 0.05 : 0.1, C.trim, 1.02);
				[-W / 2, q.w ? q.xs - 0.11 : 1e3, W / 2 - 0.22].forEach(function (x) { if (x < 1e3) rect(z, x, 0, 0.22, Z.h - 0.06, C.trim, { opacity: 0.92 }); });
			});
			N.roof = sv('g', {}, N.house); if (q.empty) plot(N.roof); else roof(N.roof);
			N.cloth = sv('g', {}, g); N.end = sv('g', {}, N.cloth); N.pleat = rect(N.cloth, q.xs, 0, q.w, 1, C.white, { fill: 'url(#' + uid + 'p)' });
			N.bands = q.loans.map(function (l) { var c = K.cloth(l.tint, night); return { l: l, c: c, side: sv('path', { fill: css(blend(c, C.ink, 0.28)) }, N.end), n: sv('rect', { x: f2(q.xs), width: f2(q.w), fill: css(c) }, N.end), seam: sv('rect', { x: f2(q.xs - 0.06), width: f2(q.w + 0.12), height: 0.06, fill: css(C.plank) }, N.cloth) }; });
			var np = Math.max(2, Math.round(q.w / 0.85)); N.poles = []; for (i = 0; i <= np; i++) N.poles.push(sv('rect', { x: f2(q.xs + q.w * i / np - 0.03), width: 0.06, fill: css(C.pole) }, N.cloth)); for (i = 1; i < 16; i++) N.lifts.push(sv('path', { d: 'M' + f2(q.xs - 0.08) + ' ' + f2(-i * 0.95) + 'H' + f2(q.x1 + 0.08), stroke: css(C.pole), 'stroke-width': 0.05, fill: 'none' }, N.cloth));
			N.deck = rect(N.cloth, q.xs - 0.1, 0, q.w + 0.2, 0.09, C.plank); N.rail = sv('path', { stroke: css(C.pole), 'stroke-width': 0.045, fill: 'none' }, N.cloth);
			N.fall = sv('g', { opacity: 0 }, g); N.fallen = sv('path', {}, N.fall); street(g); tree(g, W / 2 + 2.35, -0.42, 2.2);
			if (old) host.replaceChild(svg, old); else host.insertBefore(svg, host.firstChild); gone.clear();
		}
		function tree(g, x, y, h) { var c = C.leaf, t = sv('g', { transform: 'translate(' + f2(x) + ' ' + f2(-y) + ') scale(' + f2(h / 4) + ')' }, g); rect(t, -0.1, 0, 0.2, 1.7, blend(C.c4, C.ink, 0.35)); [[0, 2.7, 1.15, 0], [-0.7, 2.1, 0.78, 0.12], [0.72, 2.2, 0.8, 0.1], [-0.25, 3.2, 0.72, -0.16], [0.3, 2.95, 0.6, -0.26]].forEach(function (b) { sv('circle', { cx: b[0], cy: -b[1], r: b[2], fill: css(b[3] > 0 ? blend(c, C.ink, b[3]) : blend(c, C.gold, -b[3])) }, t); }); }
		function crane(g) {
			var x = q.w ? q.xs + q.w * 0.5 + 0.5 : 0, y = q.H + 2.05, c = C.gold, i, d = ''; for (i = 0; i < 24; i++) d += 'M' + f2(x - 0.14 * (i % 2 ? 1 : -1)) + ' ' + f2(-i * y / 24) + 'L' + f2(x + 0.14 * (i % 2 ? 1 : -1)) + ' ' + f2(-(i + 1) * y / 24); sv('path', { d: d + 'M' + f2(x - 0.15) + ' 0V' + f2(-y) + 'M' + f2(x + 0.15) + ' 0V' + f2(-y), stroke: css(c), 'stroke-width': 0.06, fill: 'none' }, g);
			N.jib = sv('g', {}, g); N.jib.x = x; var L = -Math.min(4.2, q.W * 0.66), j = N.jib; d = 'M0 ' + f2(-y) + 'H' + f2(L) + 'M0 ' + f2(-y - 0.34) + 'L' + f2(L) + ' ' + f2(-y) + 'M0 ' + f2(-y) + 'H1.5M0 ' + f2(-y - 1) + 'L' + f2(L * 0.7) + ' ' + f2(-y - 0.1) + 'M0 ' + f2(-y - 1) + 'L1.4 ' + f2(-y) + 'M0 ' + f2(-y) + 'V' + f2(-y - 1); for (i = 0; i < 9; i++) d += 'M' + f2(L * i / 9) + ' ' + f2(-y) + 'L' + f2(L * (i + 0.5) / 9) + ' ' + f2(-y - 0.3 * (1 - i / 9)); sv('path', { d: d, stroke: css(c), 'stroke-width': 0.055, fill: 'none' }, j); rect(j, 1.0, y - 0.42, 0.5, 0.42, C.slate); sv('path', { d: 'M' + f2(L * 0.62) + ' ' + f2(-y) + 'v.7', stroke: css(C.slate), 'stroke-width': 0.03 }, j); rect(j, L * 0.62 - 0.45, y - 0.82, 0.9, 0.12, C.plank);
		}
		function door(g, d) {
			var x = d.x, w = d.w, h = d.h, r = w / 2; sv('path', { d: holeD({ x: x, y: 0, w: w, h: h, arch: true }, 0.11), fill: css(C.trim) }, g); sv('path', { d: holeD({ x: x, y: 0, w: w, h: h, arch: true }, 0), fill: css(C.gold) }, g); rect(g, x - r, 0, w, h - r, blend(C.ink, C.c2, 0.25)); rect(g, x - 0.015, 0, 0.03, h - r, C.ink); sv('circle', { cx: f2(x + 0.08), cy: f2(-(h - r) * 0.48), r: 0.04, fill: css(C.gold) }, g);
			[-1, 1].forEach(function (s) { rect(g, x + s * (r + 0.24) - 0.06, h * 0.62, 0.12, 0.2, C.gold); });
		}
		/* nothing yet: the footings, four pegs and a line */
		function plot(g) { block(g, -q.W / 2, q.H, q.W, 0.3, blend(C.stone, C.white, 0.5)); [0.06, 0.94].forEach(function (u) { rect(g, q.x0 + q.W * u, q.H + 0.3, 0.1, 0.7, C.plank); }); rect(g, q.x0 + q.W * 0.06, q.H + 0.84, q.W * 0.88, 0.04, C.coral); N.pole = rect(g, 0, 0, 0, 0, C.trim); N.flag = sv('path', {}, g); N.flag.x = 0; q.pole = 0; }
		function roof(g) {
			var H = q.H, W = q.W, n, x, cx = mix(q.x0, q.xs, 0.46), line; block(g, -W / 2, H, W, 0.1, C.trim, 0.98); rect(g, -W / 2, H + 0.42, W, 0.08, C.trim); for (n = 0; n <= Math.round(W / 0.34); n++) rect(g, -W / 2 + n * (W - 0.07) / Math.round(W / 0.34), H + 0.1, 0.07, 0.34, C.trim);
			block(g, cx - 0.72, H + 0.16, 1.44, 0.84, C.trim, 0.55); poly(g, [[cx - 0.9, H + 0.98], [cx + 0.9, H + 0.98], [cx + 0.34, H + 1.56], [cx - 0.16, H + 1.56]], C.slate); poly(g, [[cx + 0.9, H + 0.98], [cx + 1.44, H + 1.2], [cx + 0.34, H + 1.56]], blend(C.slate, C.ink, 0.35)); rect(g, cx - 0.42, H + 0.36, 0.34, 0.42, C.gold); rect(g, cx + 0.1, H + 0.36, 0.34, 0.42, C.gold);
			x = q.x0 + 0.5; rect(g, x - 0.2, H + 0.1, 0.4, 0.95, blend(C.c1, C.ink, 0.1)); rect(g, x - 0.26, H + 1.05, 0.52, 0.1, C.trim); rect(g, x - 0.15, H + 1.15, 0.12, 0.2, blend(C.c1, C.ink, 0.25)); rect(g, x + 0.04, H + 1.15, 0.12, 0.2, blend(C.c1, C.ink, 0.25));
			/* washing on a line: brought in when the pennants go up */
			N.wash = sv('g', {}, g); line = [cx + 1.3, q.x1 - 0.35]; if (line[1] - line[0] > 1.2) { [0, 1].forEach(function (i) { rect(N.wash, line[i] - 0.025, H + 0.1, 0.05, 1.12, C.slate); }); sv('path', { d: 'M' + f2(line[0]) + ' ' + f2(-H - 1.18) + 'Q' + f2((line[0] + line[1]) / 2) + ' ' + f2(-H - 1.0) + ' ' + f2(line[1]) + ' ' + f2(-H - 1.18), stroke: css(C.slate), 'stroke-width': 0.03, fill: 'none' }, N.wash); [C.white, C.coral, C.water, C.gold].forEach(function (c, i) { rect(N.wash, line[0] + 0.14 + i * (line[1] - line[0] - 0.2) / 4, H + 0.62, 0.26, 0.46, c); }); }
			N.pole = rect(g, cx + 0.07, H + 1.5, 0.05, 1.5, C.trim); N.flag = sv('path', { d: 'M0 0Q.35 -.14 .6 0T1.15 -.04V.62Q.9 .76 .6 .62T0 .64Z', fill: css(C.gold) }, g); N.flag.x = cx + 0.12; q.pole = cx + 0.1;
			N.bunt = sv('g', { opacity: 0 }, g); [q.x0 + 0.05, q.x1 - 0.05].forEach(function (e) { var m = Math.max(6, Math.round(Math.hypot(e - q.pole, 2.5) / 0.44)), i, at = function (t) { return [mix(q.pole, e, t), H + mix(2.9, 0.5, t) - 0.3 * Math.sin(Math.PI * t)]; }, d = 'M'; for (i = 0; i < m; i++) { var a = at((i + 0.08) / m), b = at((i + 0.92) / m), c = [(a[0] + b[0]) / 2 + (a[1] - b[1]) * (e < q.pole ? 0.35 : -0.35), (a[1] + b[1]) / 2 - 0.42]; poly(N.bunt, [a, b, c], [C.c1, C.gold, C.c2, C.white, C.c3, C.coral, C.c5][i % 7]); } for (i = 0; i <= m; i++) d += (i ? 'L' : '') + f2(at(i / m)[0]) + ' ' + f2(-at(i / m)[1]); sv('path', { d: d, fill: 'none', stroke: css(C.slate), 'stroke-width': 0.035 }, N.bunt); });
		}
		function street(g) {
			var d = q.zones[0] && q.zones[0].door, W = q.W; if (d) { [0, 1, 2].forEach(function (i) { rect(g, d.x - 0.62 + i * 0.1, -0.32 + i * 0.1, 1.24 - i * 0.2, 0.11, blend(C.trim, C.stone, 0.22 - i * 0.08)); }); [-1, 1].forEach(function (s) { rect(g, d.x + s * 0.82 - 0.13, -0.2, 0.26, 0.26, blend(C.c1, C.ink, 0.2)); sv('circle', { cx: f2(d.x + s * 0.82), cy: -0.24, r: 0.24, fill: css(C.leaf) }, g); }); }
			var x = q.x0 - 0.6; rect(g, x - 0.04, -0.45, 0.08, 2.5, C.slate); rect(g, x - 0.17, 2.05, 0.34, 0.42, C.gold); poly(g, [[x - 0.24, 2.45], [x + 0.24, 2.45], [x, 2.7]], C.slate); if (q.w) [0, 1, 2].forEach(function (i) { rect(g, q.x1 + 0.5 + (i % 2) * 0.16, -0.32 + i * 0.13, 0.5 - (i % 2) * 0.1, 0.12, blend(C.c1, C.trim, 0.24 + i * 0.08)); });
		}
		function whole() { var t = 0; (o.data.parts || []).forEach(function (x) { t += +x.share || 0; }); return t || 1; }

		function aspect() { return Math.max(60, size.w - pad.left - pad.right) / Math.max(60, size.h - pad.top - pad.bottom); }
		function fitted() {
			var w = Math.max(60, size.w - pad.left - pad.right), h = Math.max(60, size.h - pad.top - pad.bottom), L = q.W / 2 + 0.8, R = q.W / 2 + OX + 0.35, T = q.H + 3.05, B = 0.5, k = Math.min(w / (L + R), h / (T + B));
			view.k = k; view.x = pad.left + w / 2 + (L - R) / 2 * k; view.y = pad.top + h / 2 + (T - B) / 2 * k; set(N.root, { transform: 'translate(' + f2(view.x) + ' ' + f2(view.y) + ') scale(' + f2(k) + ')' });
			var hz = view.y - 1.15 * k, road = view.y + 0.62 * k; set(N.sky, { width: size.w, height: Math.max(1, hz + 2) }); set(N.lawn, { y: f2(hz), width: size.w, height: f2(Math.max(1, size.h - hz)) }); set(N.road, { y: f2(road), width: size.w, height: f2(Math.max(0, size.h - road)) }); set(N.dash, { d: 'M0 ' + f2(road + 0.75 * k) + 'H' + size.w, 'stroke-width': f2(0.07 * k), 'stroke-dasharray': f2(0.7 * k) + ' ' + f2(0.5 * k) });
			/* the far roofs: always the same town */
			[[N.far, 1.9, 1.5, 7], [N.town, 1.15, 1.0, 3]].forEach(function (t) { var d = 'M0 ' + f2(hz + 2), x = -0.4 * k, i = t[3]; while (x < size.w + k) { var a = Math.abs(Math.sin(i * 91.3) * 43.7) % 1, b = Math.abs(Math.sin(i * 47.1 + 2) * 91.7) % 1, ww = (0.7 + 1.1 * a) * k, hh = (t[2] * (0.55 + b) + (t[1] - t[2])) * k, r = (i % 3 ? 0.5 : 0) * ww * 0.5; d += 'L' + f2(x) + ' ' + f2(hz - hh) + 'L' + f2(x + ww / 2) + ' ' + f2(hz - hh - r) + 'L' + f2(x + ww) + ' ' + f2(hz - hh); x += ww; i++; } set(t[0], { d: d + 'L' + size.w + ' ' + f2(hz + 2) + 'Z' }); });
			while (N.stars.firstChild) N.stars.firstChild.remove(); if (night) for (var i = 0, no = K.quiet(size, pad); i < 34; i++) { var ax = (Math.abs(Math.sin(i * 12.9) * 4375.8) % 1) * size.w, ay = (Math.abs(Math.sin(i * 78.2 + 1) * 4375.8) % 1) * hz * 0.62; if (ax < no[0] || ay > no[1]) sv('circle', { cx: f2(ax), cy: f2(ay), r: 0.7 + (i % 3) * 0.35, opacity: 0.35 + (i % 4) * 0.15 }, N.stars); } N.hz = hz;
		}
		function draw() {
			if (!size.w) return; slide(); var hr = clamp(p.m / Math.max(1, q.clear), 0, 1), h = K.hour(night, hr), st = K.stage(p.rise, q.zones.length), s = q.stack(p.m), full = s.length ? s[s.length - 1].y1 : 0, top = full * st.cloth, y = 0, lit = css(K.lit(night, h.lamp)), i;
			N.stops.forEach(function (n, j) { n.setAttribute('stop-color', css(h.sky[j])); }); N.halo.forEach(function (n) { n.setAttribute('stop-color', css(h.glow)); }); set(N.town, { fill: css(h.town) }); set(N.far, { fill: css(h.town) }); set(N.lawn, { fill: css(h.lawn[0]) }); set(N.road, { fill: css(h.road) }); set(N.path, { fill: css(h.path) });
			var R = clamp(size.w * 0.045, 16, 34), sx = mix(pad.left * 0.42 + R, K.west(size, pad, R), hr), sy = N.hz - mix(night ? 7.7 : 6.9, 1.9, hr) * view.k; var ph = night ? mix(-0.55, 1, hr) : 1; set(N.sun, { d: 'M0 ' + f2(-R) + 'A' + f2(R) + ' ' + f2(R) + ' 0 0 1 0 ' + f2(R) + 'A' + f2(Math.abs(ph) * R) + ' ' + f2(R) + ' 0 0 ' + (ph > 0 ? 1 : 0) + ' 0 ' + f2(-R) + 'Z', transform: 'translate(' + f2(sx) + ' ' + f2(sy) + ') rotate(' + (night ? 24 : 0) + ')', fill: css(h.sun) }); set(N.glow, { cx: f2(sx), cy: f2(sy), r: f2(R * 5), opacity: night ? 0.3 : 0.7 }); N.stars.setAttribute('opacity', 1 - 0.8 * hr); up(h);
			q.zones.forEach(function (Z, j) { var g = st.floor(j), f = p['f' + j] == null ? 1 : p['f' + j], n = p['n' + j] || 0; N.zones[j].setAttribute('transform', 'translate(0 ' + f2(-y - n * 0.12) + ') scale(1 ' + f2(g) + ')'); y += Z.h * g; var cut = clamp(K.cut(q, f), q.x0, q.x1); set(Z.veil, { x: f2(cut), width: f2(q.x1 - cut), opacity: f2(0.82 * p.fade) }); Z.veil2.setAttribute('opacity', f2(0.86 * p.fade * clamp((1 - f) / 0.02, 0, 1))); });
			if (q.empty) { N.pole.setAttribute('opacity', 0); p.flag = 0; } N.roof.setAttribute('transform', 'translate(0 ' + f2(q.H - y) + ')'); N.roof.setAttribute('opacity', st.roof);
			N.panes.forEach(function (a) { var l = mix(K.glow(a.w, full), 1, p.fade) * st.lit(a.w, q.W, q.H); a.n.setAttribute('fill', lit); a.n.setAttribute('opacity', f2(l)); });
			s.forEach(function (b, j) { var n = N.bands[j], a = b.y0 * st.cloth, e = b.y1 * st.cloth, on = e - a > 1e-4; set(n.n, { y: f2(-e), height: f2(Math.max(0, e - a)) }); n.side.setAttribute('d', on ? 'M' + f2(q.x1) + ' ' + f2(-a) + 'l' + f2(OX * q.w / q.W) + ' ' + f2(-OY * q.w / q.W) + 'V' + f2(-e - OY * q.w / q.W) + 'L' + f2(q.x1) + ' ' + f2(-e) + 'Z' : ''); set(n.seam, { y: f2(-a - 0.03), opacity: on && j && e - a > 0.1 ? 0.9 : 0 }); });
			var up1 = top > 0.001 ? 0.52 * clamp(top / 0.5, 0, 1) : 0; set(N.pleat, { y: f2(-top), height: f2(top) }); N.poles.forEach(function (n) { set(n, { y: f2(-top - up1), height: f2(top + up1 + (top > 0 ? 0.1 : 0)) }); }); N.lifts.forEach(function (n, j) { n.setAttribute('opacity', f2(clamp((top - (j + 1) * 0.95) / 0.2, 0, 1))); }); set(N.deck, { y: f2(-top - 0.05), opacity: top > 0.001 ? 1 : 0 }); set(N.rail, { d: 'M' + f2(q.xs - 0.08) + ' ' + f2(-top - up1 * 0.9) + 'H' + f2(q.x1 + 0.08) + 'M' + f2(q.xs - 0.08) + ' ' + f2(-top - up1 * 0.5) + 'H' + f2(q.x1 + 0.08), opacity: top > 0.001 ? 1 : 0 }); N.cloth.setAttribute('opacity', f2(1 - 0.94 * p.fade)); N.cloth.setAttribute('transform', 'translate(' + f2((p.nowed || 0) * 0.1) + ' ' + f2((p.nowed || 0) * 0.04) + ')');
			N.crane.setAttribute('transform', 'translate(0 ' + f2((1 - st.roof + (q.empty ? 0 : p.away)) * (q.H + 4)) + ')'); N.crane.setAttribute('opacity', p.away >= 1 && !q.empty ? 0 : 1); N.jib.setAttribute('transform', 'translate(' + f2(N.jib.x) + ' 0) scale(' + f2(Math.cos(st.crane + p.crane * 6.2832)) + ' 1)');
			set(N.flag, { transform: 'translate(' + f2(N.flag.x) + ' ' + f2(-q.H - mix(1.6, 2.94, p.flag)) + ') scale(' + f2(1.7 * Math.max(0.001, clamp(p.flag * 1.6, 0, 1))) + ' ' + f2(1.7 * (0.4 + 0.6 * p.flag)) + ')', opacity: p.flag > 0.01 ? 1 : 0 }); if (N.wash) N.wash.setAttribute('opacity', p.flag > 0.01 ? 0 : 1); if (N.bunt) set(N.bunt, { opacity: p.flag > 0.01 ? 1 : 0, transform: 'translate(0 ' + f2(-(q.H + 0.5) * (1 - clamp(p.flag, 0, 1.04))) + ') scale(1 ' + f2(clamp(p.flag, 0.001, 1.04)) + ')' });
			if (p.drop < 1) { var dy = p.dropY * (1 - p.drop * p.drop), sq = mix(1, 0.3, soft((p.drop - 0.6) / 0.4)); set(N.fall, { opacity: p.drop < 0.75 ? 1 : f2((1 - p.drop) * 4), transform: 'translate(' + f2(p.drop * 0.25) + ' ' + f2(-dy) + ') scale(1 ' + f2(sq) + ')' }); } else N.fall.setAttribute('opacity', 0);
			ended(full); if (grip) grip.put(view.x + q.xs * view.k, q.w * view.k, view.y - top * view.k, q.w > 0 && p.rise >= 1); say('frame');
		}
		/* room taken by a sheet that is on its way up or down */
		function slide() { var moved = false; ['top', 'right', 'bottom', 'left'].forEach(function (k) { var v = p['pad' + k]; if (v != null && v !== pad[k]) { pad[k] = v; moved = true; } }); if (moved) fitted(); }
		var skyWas = ''; function up(h) { var c = css(h.sky[0]); if (c !== skyWas) { skyWas = P.sky = c; say('sky', c); } }
		/* a loan has just ended: its cloth falls, the crane goes round once. The last one: the crane goes, the flag goes up */
		function ended(full) {
			var free = !(full > 1e-6), fresh = gone.size === 0; q.loans.forEach(function (l) { var g = p.m >= l.end - 0.001; if (gone.get(l.id) === g) return; gone.set(l.id, g); if (!g || fresh || o.calm || p.rise < 1) return; var b = q.stack(Math.max(0, l.end - 1)).filter(function (x) { return x.l === l; })[0], hh = Math.max(0.5, Math.min(1.5, b.y1 - b.y0)); set(N.fallen, { d: 'M' + f2(q.xs) + ' 0V' + f2(-hh) + 'Q' + f2(q.xs + q.w / 2) + ' ' + f2(-hh - 0.3) + ' ' + f2(q.x1) + ' ' + f2(-hh) + 'V0Q' + f2(q.xs + q.w * 0.75) + ' .25 ' + f2(q.xs + q.w / 2) + ' 0T' + f2(q.xs) + ' 0Z', fill: css(K.cloth(l.tint, night)) }); p.drop = 0; p.dropY = b.y0; M.to({ drop: 1 }, 620, function (t) { return t; }); if (p.crane < 0.6) { p.crane += 1; M.to({ crane: 0 }, 1200, glide); } });
			if (P.free1 !== free) { P.free1 = free; var ms = fresh ? 0 : 1; M.to({ flag: free ? 1 : 0 }, ms * (free ? 760 : 240), free ? K.land : out, ms && free ? 160 : 0); M.to({ away: free ? 1 : 0 }, ms * 640, glide, ms && free ? 80 : 0); }
		}

		/* ---- the contract ---- */
		P.month = function (i, ms) { M.to({ m: clamp(+i || 0, 0, q ? q.months - 1 : i) }, ms || 0, out); return P; };
		P.part = function (x, ms) { shares = x || null; var to = {}, t = whole(); q.zones.forEach(function (Z) { var own = Z.share * t, v = shares ? clamp((+shares[Z.id] || 0) / own, 0, 1) : 1; if (hidden && shares) v = v > 0 ? 1 : 0; to['f' + Z.i] = v; }); to.fade = shares ? 1 : 0; M.to(to, ms == null ? 520 : ms, out); return P; };
		P.hide = function (on) { on = !!on; if (on === hidden) return P; hidden = on; build(); P.fit(); if (shares) P.part(shares, 0); return P; };
		P.pad = function (x, ms) { var to = {}; Object.keys(x || {}).forEach(function (k) { to['pad' + k] = x[k]; if (p['pad' + k] == null) p['pad' + k] = pad[k]; }); if (ms && size.w && !o.calm) { M.to(to, ms, out); return P; } Object.keys(to).forEach(function (k) { p[k] = to[k]; }); Object.assign(pad, x || {}); if (size.w) { var a = K.plan(o.data, hidden, aspect()); if (Math.abs(a.W - q.W) > 0.5) build(); fitted(); M.touch(); } return P; };
		P.fit = function () { size = { w: host.clientWidth, h: host.clientHeight }; if (!size.w || !size.h) return P; if (!N.svg || Math.abs(K.plan(o.data, hidden, aspect()).W - q.W) > 0.5) build(); set(N.svg, { viewBox: '0 0 ' + size.w + ' ' + size.h }); fitted(); M.now(); return P; };
		P.free = function () { dead = true; M.stop(); if (N.svg) N.svg.remove(); if (grip) grip.free(); ro.disconnect(); host.removeEventListener('pointerdown', down); host.removeEventListener('pointerup', tap); };
		P.arrive = function () { if (!o.calm) { p.rise = 0; M.to({ rise: 1 }, 900, function (t) { return t; }); } return P; };
		P.at = function (name) { var b = q && size.w ? K.box(q, p.m, name) : null; if (name === 'end' && q && size.w) { var X = view.x + (q.pole + 0.5) * view.k, Y = view.y - (q.H + 2.6) * view.k; return { x: X, y: Y, box: [X - 22, Y - 22, X + 22, Y + 22], seen: true }; } if (!b) return { x: 0, y: 0, box: [0, 0, 0, 0], seen: false }; var k = view.k, r = [view.x + b[0] * k, view.y - b[3] * k, view.x + b[2] * k, view.y - b[1] * k]; return { x: (r[0] + r[2]) / 2, y: (r[1] + r[3]) / 2, box: r, seen: r[3] - r[1] > 0.5 && r[2] - r[0] > 0.5 }; };
		P.nudge = function (name) { var z = q.zones.filter(function (Z) { return Z.id === name; })[0], k = z ? 'n' + z.i : 'nowed', to = {}; p[k] = 0; to[k] = 1; M.to(to, 110, out, 0, function () { to[k] = 0; M.to(to, 260, out); }); return P; };
		P.on = function (k, f) { if (!ears.has(k)) ears.set(k, []); ears.get(k).push(f); if (k === 'ready' && told) f(); return P; };
		P.now = function () { return { m: p.m, shares: shares }; }; P.real = false;
		var from = null; function down(e) { from = { x: e.clientX, y: e.clientY }; } function tap(e) { var b = host.getBoundingClientRect(), s = size.w / (b.width || 1); if (!from || Math.hypot(e.clientX - from.x, e.clientY - from.y) > 8 || (e.target !== host && e.target.closest && e.target.closest('button,a,summary,label,[data-still]'))) return; press((e.clientX - b.left) * s, (e.clientY - b.top) * s); }
		function press(x, y) { var n = K.hit(q, p.m, (x - view.x) / view.k, (view.y - y) / view.k); if (n) { P.nudge(n); say('press', n, { x: x, y: y }); } }
		host.addEventListener('pointerdown', down); host.addEventListener('pointerup', tap);
		var ro = new ResizeObserver(function () { if (!dead && (host.clientWidth !== size.w || host.clientHeight !== size.h)) P.fit(); }); ro.observe(host);
		q = K.plan(o.data, hidden, 0.6); P.fit();
		grip = K.grip(host, function (y, e) { if (y == null) { var b = host.getBoundingClientRect(); press((e.clientX - b.left) * size.w / (b.width || 1), (e.clientY - b.top) * size.w / (b.width || 1)); return; } var i = q.monthAt(Math.max(0, (view.y - y) / view.k)); if (i !== Math.round(p.m)) { P.month(i, 0); say('month', i); } });
		if (size.w) M.now(); Promise.resolve().then(function () { if (!dead) { told = true; say('ready'); } });
		return P;
	};
})();
