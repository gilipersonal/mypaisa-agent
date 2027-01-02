/* MA-501, option 1c, Cut open: the same cut with no 3D (#flat, or a browser with no WebGL), drawn as layered paper. The contract is 1c/cut.js's, word for word.
   One thing differs: it has no hand of its own. The page's finger (1c.js) goes through the layers by c.at, as it does wherever there is no canvas.
   A layer's height is its amount, from zero, on one scale; the drawing is square on, so every height is true. */
(function () {
	'use strict';
	var NS = 'http://www.w3.org/2000/svg', U = 100, A = [-330, 0], B = [140, 46], C = [330, -12], GAP = 62, CAP = 20, TIP = 215, WIDE = 730, TAU = Math.PI * 2;
	function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }
	function mix(a, b, f) { return a + (b - a) * f; }
	function out(p) { return 1 - Math.pow(1 - p, 4); }
	function soft(p) { return p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2; }
	function wave(x) { return 6 * Math.sin(x / 78 + 0.6) + 2.4 * Math.sin(x / 31); }
	function sv(tag, at, into) { var n = document.createElementNS(NS, tag); Object.keys(at || {}).forEach(function (k) { n.setAttribute(k, at[k]); }); if (into) into.appendChild(n); return n; }
	function hex(c) { return typeof c === 'string' ? c : '#' + c.getHexString(); }
	function dots(pts) { return pts.map(function (p) { return p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join(' L'); }
	/* the front edge of the cut: along the long face to the corner, then along the short one. The same wave for every layer, so a height stays true */
	var EDGE = [], LONG = 11, SHORT = 5, i;
	for (i = 0; i <= LONG; i++) EDGE.push([mix(A[0], B[0], i / LONG), mix(A[1], B[1], i / LONG)]); for (i = 1; i <= SHORT; i++) EDGE.push([mix(B[0], C[0], i / SHORT), mix(B[1], C[1], i / SHORT)]);
	EDGE.forEach(function (p) { p[1] += wave(p[0]); });
	/* round the back, from the right end to the left, and the front that the knife took off */
	var BACK = [], FRONT = []; for (i = 1; i < 14; i++) { var a = i / 14 * Math.PI; BACK.push([clamp(Math.cos(a) * 338 * (1 + 0.02 * Math.sin(5 * a)), -329, 329), mix(C[1], A[1], i / 14) - 92 * Math.sin(a) * (1 + 0.07 * Math.sin(4 * a + 1))]); }
	for (i = 0; i <= 16; i++) { a = i / 16 * Math.PI; FRONT.push([-Math.cos(a) * 331 * (1 + 0.012 * Math.sin(6 * a)), mix(EDGE[0][1], EDGE[EDGE.length - 1][1], i / 16) + 96 * Math.sin(a)]); }

	/* what is not land - a safe, a strongroom under a bank, a store under a market hall - is a box: a long front, a short side, straight edges */
	var LAND = { EDGE: EDGE, BACK: BACK, FRONT: FRONT, LONG: LONG, GAP: GAP, TIP: TIP, WIDE: WIDE, cx: 0 }, BOX = { LONG: 8, EDGE: [], BACK: [] }, a0 = [-240, 0], b0 = [168, 40], c0 = [300, -16], d0 = [a0[0] + c0[0] - b0[0], a0[1] + c0[1] - b0[1]];
	for (i = 0; i <= 8; i++) BOX.EDGE.push([mix(a0[0], b0[0], i / 8), mix(a0[1], b0[1], i / 8)]); for (i = 1; i <= 3; i++) BOX.EDGE.push([mix(b0[0], c0[0], i / 3), mix(b0[1], c0[1], i / 3)]); for (i = 1; i <= 8; i++) BOX.BACK.push([mix(c0[0], d0[0], i / 8), mix(c0[1], d0[1], i / 8)]); for (i = 1; i < 3; i++) BOX.BACK.push([mix(d0[0], a0[0], i / 3), mix(d0[1], a0[1], i / 3)]); BOX.FRONT = BOX.EDGE;
	var SAFE = Object.assign({ GAP: 0, TIP: 170, WIDE: 790, cx: -42, HI: 420 }, BOX), STORE = Object.assign({ GAP: 50, TIP: 128, WIDE: 690, cx: 6, HI: 350 }, BOX);

	window.CutFlat = function (o) {
		var host = o.host, R = o.record, kind = window.Cut.kind(R), tone = kind.tone, Z = kind.store === 'land' ? LAND : kind.store === 'safe' ? SAFE : STORE, EDGE = Z.EDGE, BACK = Z.BACK, FRONT = Z.FRONT, LONG = Z.LONG, GAP = Z.GAP, TIP = Z.TIP, WIDE = Z.WIDE, c = { layers: [], lifted: null, by: o.group || 'parts', turn: 0, real: false, flat: true, kind: kind, cost: { triangles: 0, calls: 0, frames: 0 } }, on = {}, night = !!o.night, hid = false, dead = false, raf = 0, tweens = {}, pad = { top: 0, right: 0, bottom: 0, left: 0 }, size = { w: 0, h: 0 }, st = { zoom: 1, near: 0, ty: 0, open: 1, live: null, ground: 0, today: 0, high: 260 }, HI, unit, G = {}, made = [], lit = null, S, P, say;
		c.ready = new Promise(function (ok) { say = ok; });
		c.on = function (k, f) { (on[k] = on[k] || []).push(f); return c; }; function tell(k, x) { (on[k] || []).forEach(function (f) { f(x); }); }
		function quiet() { return !!(typeof o.calm === 'function' ? o.calm() : o.calm) || !!(window.K && window.K.reduced && window.K.reduced()); }
		var svg = sv('svg', { 'aria-hidden': 'true', focusable: 'false' }); svg.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:pan-y;overflow:visible'; if (getComputedStyle(host).position === 'static') host.style.position = 'relative'; host.insertBefore(svg, host.firstChild);

		/* ---- moving ---- */
		function move(key, from, to, ms, go, ease) { var was = tweens[key]; if (was) { delete tweens[key]; was.ok(); } if (!ms || quiet()) { go(to); ask(); return Promise.resolve(); } return new Promise(function (ok) { tweens[key] = { from: from, to: to, ms: ms, go: go, ease: ease || out, t0: performance.now(), ok: ok }; ask(); }); }
		function ask() { if (!raf && !dead) raf = requestAnimationFrame(tick); }
		function tick(t) { raf = 0; if (dead) return; var some = false, over = []; Object.keys(tweens).forEach(function (k) { var w = tweens[k], p = clamp((t - w.t0) / w.ms, 0, 1); w.go(mix(w.from, w.to, w.ease(p))); if (p >= 1) { delete tweens[k]; over.push(w.ok); } else some = true; }); draw(); over.forEach(function (f) { f(); }); if (some) ask(); else tell('move'); }

		/* ---- how high each layer begins and how thick it is, and where it ends under a What if ---- */
		function sum() { var L = c.layers; return L.length ? L[L.length - 1].to : 1; }
		function measure() { var L = c.layers, n = L.length; HI = kind.store === 'vault' ? 240 : Z.HI || (n === 1 ? 2.8 : 4.5) * U; unit = HI / sum(); L.forEach(function (l) { l.y = l.from * unit; l.t = l.v * unit; }); st.today = 0; if (hid) st.today = HI; L.forEach(function (l) { if (l.done) st.today = Math.max(st.today, l.y + l.t); }); stand(); }
		function stand() {
			if (hid) { st.ground = HI; st.tops = HI + CAP + st.high + 40; return; } var L = c.layers, v = st.live, due = L.some(function (l) { return !l.done; }), last = L[L.length - 1], base = st.today / unit, f = v != null && due ? Math.max(0, (v - base) / (sum() - base)) : 1;
			L.forEach(function (l) { l.at = l.y; l.tall = l.t; l.k = 1; if (v == null) return; if (due) { if (!l.done) { l.at = st.today + (l.y - st.today) * f; l.tall = l.t * f; l.k = Math.max(0.001, f); } return; } l.k = clamp((v - l.from) / l.v, 0, 1); l.tall = l.t * l.k; });
			st.ground = v == null || due ? st.today : v * unit; if (v != null && !due) { if (v < last.from) { last.at = v * unit; last.tall = (last.from - v) * unit; } else last.tall = (v - last.from) * unit; }
			st.tops = Z === SAFE ? st.today + Math.max(1, f) * (HI - st.today) + 130 : Math.max(due ? st.today + Math.max(1, f) * (HI - st.today) + 90 : 0, Math.max(st.ground, st.today) + CAP + st.high + 40);
		}
		function raise(i) { var y = 0, j; for (j = 0; j < i; j++) y += (made[j] ? made[j].out : 0) * GAP; return y; }
		function lens() { var w = Math.max(60, size.w - pad.left - pad.right), h = Math.max(60, size.h - pad.top - pad.bottom), up = st.tops + raise(made.length), k = Math.min(w / WIDE, h / ((up + TIP) * 1.03)) * st.zoom; return { k: k, x: pad.left + w / 2 - Z.cx * k - 300 * k * (1 - 1 / st.zoom) * clamp(st.near, 0, 1), y: pad.top + h / 2 + mix((up - TIP) / 2, st.ty, clamp(st.near, 0, 1)) * k }; }
		c.at = function (id) {
			var L = c.layers, e, l, i, j; if (!size.w) size = { w: host.clientWidth, h: host.clientHeight }; e = lens(); function spot(p, y) { return { x: e.x + p[0] * e.k, y: e.y + (p[1] - y) * e.k }; }
			var r = EDGE[EDGE.length - 1], q = EDGE[0]; if (id === 'thing') { var foot = st.ground + CAP + raise(L.length) + 40, f = spot([-10, 0], foot + st.high * 0.5); return { x: f.x, y: f.y, top: spot([0, 0], foot + st.high - 40).y, bottom: spot([0, 0], foot).y, side: 'top' }; }
			if (id === 'zero' || id === 'top') { var g = id === 'zero' ? 0 : st.ground, x = spot(r, g), z = spot(q, g); return { x: x.x, y: x.y, top: x.y, bottom: x.y, side: 'right', left: { x: z.x, top: z.y, bottom: z.y } }; }
			for (i = 0; i < L.length; i++) if (L[i].id === id) { l = L[i]; j = i; } if (!l) return null; var d = made[j] ? made[j].out : 0, y0 = l.at + raise(j) - 30 * d, y1 = y0 + l.tall; function end(p) { var p2 = [p[0] + 10 * d, p[1]]; return { x: spot(p2, y0).x, top: spot(p2, y1).y, bottom: spot(p2, y0).y }; }
			var ri = end(r); return { x: ri.x, y: (ri.top + ri.bottom) / 2, top: ri.top, bottom: ri.bottom, side: 'right', right: ri, left: end(q), corner: end(EDGE[LONG]) };
		};
		c.scale = function (v) { return hid ? null : v * unit * lens().k; };

		/* ---- drawing with paper ---- */
		function shape(g, pts, fill, more) { return sv('path', Object.assign({ d: 'M' + dots(pts) + ' Z', fill: hex(fill), stroke: hex(fill), 'stroke-width': 0.7, 'stroke-linejoin': 'round' }, more || {}), g); }
		function line(g, pts, col, w, more) { return sv('path', Object.assign({ d: 'M' + dots(pts), fill: 'none', stroke: hex(col), 'stroke-width': w, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, more || {}), g); }
		function dye(a, b, f) { return P.mix(a, b, f); }
		function shade(col, k) { return col.clone().multiplyScalar(k); }
		/* a face of rock: small flat facets, gathered by colour so that a layer is a handful of paths */
		function facets(g, grid, cols, die, corner) {
			var bags = {}, j, q; for (j = 0; j < grid.length - 1; j++) for (q = 0; q < grid[j].length - 1; q++) { var a = grid[j][q], b = grid[j][q + 1], d = grid[j + 1][q], e = grid[j + 1][q + 1], dark = corner != null && q >= corner ? 0.76 : 1; (die() > 0.5 ? [[a, b, d], [d, b, e]] : [[a, b, e], [a, e, d]]).forEach(function (t) { var i = Math.floor(die() * cols.length), k = Math.floor(die() * 3), key = i + ' ' + k + ' ' + dark; (bags[key] = bags[key] || { f: shade(cols[i], (0.93 + k * 0.06) * dark), d: '' }).d += 'M' + dots(t) + 'Z'; }); }
			Object.keys(bags).forEach(function (k) { sv('path', { d: bags[k].d, fill: hex(bags[k].f), stroke: hex(bags[k].f), 'stroke-width': 0.8, 'stroke-linejoin': 'round' }, g); });
		}
		function gem(g, x, y, r, col, die) { var n = 6, pts = [], i, t = die() * TAU; for (i = 0; i < n; i++) pts.push([x + Math.cos(t + i / n * TAU) * r * (0.8 + die() * 0.35), y + Math.sin(t + i / n * TAU) * r * (0.62 + die() * 0.3)]); shape(g, pts, col); shape(g, [pts[2], pts[3], pts[4], [x, y]], shade(col, 0.8)); shape(g, [pts[0], pts[5], [x, y]], shade(col, 1.12)); }
		function ball(g, x, y, r, lo, hi, die) { var n = 10, pts = [], i, t = die(); for (i = 0; i < n; i++) pts.push([x + Math.cos(t + i / n * TAU) * r * (0.95 + die() * 0.1), y + Math.sin(t + i / n * TAU) * r * (0.9 + die() * 0.08)]); var mid = [x - r * 0.12, y - r * 0.12]; for (i = 0; i < n; i++) { var a = pts[i], b = pts[(i + 1) % n], f = clamp(0.5 - ((a[1] + b[1]) / 2 - y) / r * 0.42 - ((a[0] + b[0]) / 2 - x) / r * 0.24, 0, 1); shape(g, [a, b, mid], dye(lo, hi, f)); } }
		function tree(g, x, y, h, die) { line(g, [[x, y], [x, y - h * 0.5]], S.c(tone, 'dark'), h * 0.07, { 'stroke-linecap': 'butt' }); var lo = S.c(tone, 'deep'), hi = dye(S.c(tone, 'lit'), S.c(tone, 'pale'), 0.3); ball(g, x - h * 0.13, y - h * 0.52, h * 0.19, lo, hi, die); ball(g, x + h * 0.14, y - h * 0.5, h * 0.2, lo, hi, die); ball(g, x, y - h * 0.66, h * 0.3, lo, hi, die); }
		function bush(g, x, y, r, die) { ball(g, x, y - r * 0.6, r, S.c(tone, 'base'), S.c(tone, 'pale'), die); }

		function layer(l, i, look) {
			var g = sv('g'), die = S.dice('flat ' + l.id), t = l.t, m = { l: l, g: g, out: 0, part: 0 }, up = EDGE.map(function (p) { return [p[0], p[1] - t]; }), hull = up.concat(EDGE.slice().reverse());
			if (!l.done) { var edge = night ? dye(P.rise[1], S.c('cream'), 0.2) : dye(P.rise[0], S.c('ink'), 0.15), last = l === c.layers[c.layers.length - 1]; sv('path', { d: 'M' + dots(hull) + ' Z', fill: hex(dye(P.rise[1], S.c('cream'), 0.2)), 'fill-opacity': night ? 0.16 : 0.34 }, g); line(g, last && Z === LAND ? up.concat(BACK.map(function (p) { return [p[0], p[1] - t]; }), [up[0]]) : up, edge, last ? 3 : 1.6, { 'vector-effect': 'non-scaling-stroke' }); [0, LONG, EDGE.length - 1].forEach(function (q) { line(g, [EDGE[q], up[q]], edge, 2.4, { 'vector-effect': 'non-scaling-stroke' }); }); return m; }
			if (Z !== LAND) return stack(l, look, m, up, hull, die);
			/* its top, seen when it is drawn out */
			shape(g, up.concat(BACK.map(function (p) { return [p[0], p[1] - t]; })), look.top); facetsTop(g, up, t, look, die);
			var rows = t < 20 ? 1 : Math.max(1, Math.round(t / 46)), grid = [], j; for (j = 0; j <= rows; j++) grid.push(EDGE.map(function (p, q) { var inner = j && j < rows, w = inner && q && q < EDGE.length - 1 && q !== LONG; return [p[0] + (w ? (die() - 0.5) * 22 : 0), p[1] - t + t * j / rows + (inner ? (die() - 0.5) * 16 : 0)]; })); facets(g, grid, look.face, die, LONG);
			if (look.bed && t > 90) { var beds = Math.min(4, Math.round(t / 90)); for (j = 1; j < beds; j++) line(g, EDGE.map(function (p) { return [p[0], p[1] - t * j / beds + (die() - 0.5) * 6]; }), look.bed, 3.2, { 'stroke-linejoin': 'bevel' }); }
			if (t > 34) { var n = l.owed ? 13 : 9; for (j = 0; j < n; j++) { var r = l.owed ? 7 + Math.pow(die(), 2) * 19 : 4 + die() * 5; r = Math.min(r, t * 0.28); var q = (j + 0.25 + die() * 0.5) / n * (EDGE.length - 1), p0 = EDGE[Math.floor(q)], p1 = EDGE[Math.min(EDGE.length - 1, Math.floor(q) + 1)], y = p0[1] + (p1[1] - p0[1]) * (q % 1) - r - 5 - die() * Math.max(0, t - r * 2 - 12); gem(g, clamp(p0[0] + (p1[0] - p0[0]) * (q % 1), -326 + r * 1.2, 326 - r * 1.2), y, r, l.owed ? dye(look.col, die() > 0.45 ? S.c('stone') : S.c('ink'), 0.36) : dye(look.col, S.c('cream'), 0.62), die); } }
			line(g, up, look.rim, Math.min(4.4, t * 0.22), { 'stroke-linecap': 'butt' }); m.veil = sv('path', { d: 'M' + dots(hull) + ' Z', fill: hex(S.c('ink')), opacity: 0 }, g); return m;
		}
		function facetsTop(g, up, t, look, die) { var b = BACK.map(function (p) { return [p[0], p[1] - t]; }).reverse(), n = b.length; for (var i = 0; i < n - 1; i += 2) shape(g, [b[i], b[i + 1], up[Math.min(up.length - 1, Math.round((i + 1) / n * up.length))]], dye(look.top, look.rim, 0.12 + die() * 0.22)); }
		function lookOf(l, i, n) {
			var col = P.of(l, i, n), m = P.mix, k = { col: col }; if (l.owed) { k.face = [col, m(col, S.c('stone'), 0.14), m(col, S.c('ink'), 0.26)]; k.top = m(col, S.c('stone'), 0.3); k.rim = m(col, S.c('stone', 'lit'), 0.42); } else if (l.tone === 'up') { k.face = [col, m(col, S.c('cream'), 0.12), m(col, S.c('c3'), 0.14)]; k.top = m(col, S.c('cream'), 0.2); k.rim = m(col, S.c('cream'), 0.55); } else { k.face = [col, m(col, P.ownLit, 0.2), m(col, P.ownDeep, 0.3)]; k.top = m(col, P.turf, 0.32); k.rim = m(col, P.turf, 0.5); if (n === 1 && tone !== 'c5') k.bed = m(col, P.turf, 0.36); } return k;
		}
		/* the floor at zero, and the rock the island hangs by */
		function base(g) {
			var die = S.dice('flat rock ' + tone), rim = FRONT.map(function (p) { return [p[0] * 1.03, p[1] + 10]; }), low = rim.map(function (p) { return [p[0] * 0.99, p[1] + 34 + die() * 12]; }), mid = rim.map(function (p, i) { return [p[0] * 0.66, p[1] * 0.5 + 104 + die() * 20]; }), tip = [-14, 212]; [-232, -66, 176].forEach(function (x, i) { line(g, [[x, 96], [x + 8, 150 + i * 14], [x - 6, 186 + i * 8]], P.soil, 4); });
			function fall(a, b, k0, k1) { for (var i = 0; i < a.length - 1; i++) { var f = i / a.length, d = mix(k0, k1, f); shape(g, [a[i], a[i + 1], b[i]], shade(P.rock, d * (0.94 + die() * 0.12))); shape(g, [a[i + 1], b[i + 1], b[i]], shade(P.rock, d * (0.88 + die() * 0.12))); } }
			for (var i = 0; i < mid.length - 1; i++) shape(g, [mid[i], mid[i + 1], tip], shade(P.rockDark, mix(1.12, 0.82, i / mid.length) * (0.94 + die() * 0.12))); fall(low, mid, 0.86, 0.6); fall(rim, low, 1.04, 0.74); shape(g, EDGE.concat(rim.slice().reverse()), P.turf); for (i = 1; i < rim.length - 1; i += 2) shape(g, [rim[i], rim[i + 1], EDGE[Math.min(EDGE.length - 1, i)]], dye(P.turf, P.turfLit, 0.3 + die() * 0.4)); [-190, -120, -60, 0, 60, 170, 210].forEach(function (x) { gem(g, x, 62 - Math.abs(x) * 0.06 + die() * 14, 4 + die() * 4, S.c(tone, 'base'), die); });
		}
		/* the ground on top, with the thing on it */
		function turf(g) {
			var die = S.dice('flat turf'), up = EDGE.map(function (p) { return [p[0], p[1] - CAP]; }), back = BACK.map(function (p) { return [p[0], p[1] - CAP]; }); shape(g, up.concat(back), dye(P.turf, P.turfLit, 0.35)); for (var i = 0; i < back.length - 1; i += 2) shape(g, [back[i], back[i + 1], [mix(back[i][0], 0, 0.45), -34 - die() * 20]], dye(P.turf, P.turfLit, 0.1 + die() * 0.7));
			facets(g, [EDGE.map(function (p) { return [p[0], p[1] - 13]; }), EDGE], [P.soil, dye(P.soil, P.rock, 0.2)], die, LONG); line(g, EDGE.map(function (p) { return [p[0], p[1] - 16]; }), P.turf, 7, { 'stroke-linecap': 'butt' }); [-262, -190, -128, -52, 30, 96, 214].forEach(function (x) { line(g, [[x, 6 + (x + 330) * 0.08 - 10], [x + 6, (x + 330) * 0.08 + 12], [x - 2, (x + 330) * 0.08 + 24]], P.soil, 3); });
			for (i = 0; i < 11; i++) { var x = -300 + i * 60 + die() * 14, y = -CAP - 14 - 60 * Math.sqrt(Math.max(0, 1 - Math.pow(x / 335, 2))) * (i % 2); blades(g, x, y); }
		}
		function blades(g, x, y) { [-6, 0, 6].forEach(function (d) { shape(g, [[x + d * 0.5 - 1.6, y], [x + d * 0.5 + 1.6, y], [x + d * 1.4, y - 12]], S.c(tone, 'base')); }); }
		/* ---- a box of a thing: its wall, its floor, its roof ---- */
		function along(p, q, f) { return [mix(p[0], q[0], f), mix(p[1], q[1], f)]; }
		function up2(p, y) { return [p[0], p[1] - y]; }
		function face(g, p, q, lo, hi, col) { return shape(g, [up2(p, hi), up2(q, hi), up2(q, lo), up2(p, lo)], col); }
		var a1 = EDGE[0], b1 = EDGE[LONG], c1 = EDGE[EDGE.length - 1], l1 = along(a1, b1, -0.13), r1 = along(b1, c1, 1.2), k1 = along(a1, BACK[BACK.length - 3] || a1, 1), m1 = [l1[0] + r1[0] - b1[0], l1[1] + r1[1] - b1[1]];
		/* bundles of notes, or crates: how high the pile is counts, not how many there are */
		function stack(l, look, m, up, hull, die) {
			var g = m.g, t = l.t, crate = kind.store === 'store', rows = t < 34 ? 1 : Math.max(1, Math.round(t / (crate ? 58 : 44))), band = dye(S.c('cream'), look.rim, night ? 0.45 : 0.2), j, n; shape(g, up.concat(BACK.map(function (p) { return up2(p, t); })), look.top); shape(g, hull, shade(look.face[look.face.length - 1], 0.62));
			function run(p, q, cells, k) {
				for (j = 0; j < rows; j++) { var y0 = t * j / rows, y1 = t * (j + 1) / rows, half = !crate && j % 2 ? 0.5 : 0; for (n = 0; n < cells + (half ? 1 : 0); n++) { var f0 = Math.max(0, (n - half) / cells), f1 = Math.min(1, (n + 1 - half) / cells), e = 0.006, x = along(p, q, f0 + e), z = along(p, q, f1 - e), c2 = shade(dye(look.face[Math.floor(die() * look.face.length)], S.c('cream'), Z === SAFE ? 0.16 : 0.05), k * (0.95 + die() * 0.1)); face(g, x, z, y0 + (t < 34 ? 0 : 1.2), y1 - (t < 34 ? 0 : 1.2), c2); if (t < 34) continue; if (crate) { var w = along(x, z, 0.07), w2 = along(x, z, 0.93); face(g, x, w, y0 + 1.2, y1 - 1.2, shade(band, k)); face(g, w2, z, y0 + 1.2, y1 - 1.2, shade(band, k)); face(g, x, z, mix(y0, y1, 0.45), mix(y0, y1, 0.55), shade(band, k)); } else if (f1 - f0 > 0.6 / cells) face(g, along(x, z, 0.41), along(x, z, 0.59), y0 + 1.2, y1 - 1.2, shade(band, k)); } }
			}
			var F = t < 34 ? finer(l) : null; if (F) F.forEach(function (q, i) { [[a1, b1, 1], [b1, c1, 0.78]].forEach(function (s) { face(g, s[0], s[1], q[0], q[1], shade(dye(look.face[0], look.rim, i % 2 ? 0.42 : 0.06), s[2])); }); }); else { run(a1, b1, 5, 1); run(b1, c1, 2, 0.78); }
			line(g, up, band, Math.min(4, t * 0.2), { 'stroke-linecap': 'butt' }); m.veil = sv('path', { d: 'M' + dots(hull) + ' Z', fill: hex(S.c('ink')), opacity: 0 }, g); return m;
		}
		function finer(l) { var F = window.Cut.layers(R, 'all').filter(function (f) { return f.from >= l.from - 1 && f.to <= l.to + 1; }); return F.length > 1 && F.length < 14 ? F.map(function (f) { return [(f.from - l.from) * unit, (f.to - l.from) * unit]; }) : null; }
		function floor(g) {
			var die = S.dice('flat floor'), foot = Z === SAFE ? 94 : 26, x0 = l1[0] - 44, x1 = r1[0] + 40, top = [[x0, 0], [b1[0] + 30, 66], [x1, 4], [m1[0] + 20, -64]].map(function (p) { return [p[0], p[1] + foot]; }), flag = dye(S.c('stone', 'pale'), P.turf, 0.5), low = top.slice(0, 3).map(function (p) { return [p[0], p[1] + 18]; }), cols = [[1, 0.8], [0.86, 0.66], [0.72, 0.5]], mid = [[x0 + 90, foot + 62], [b1[0] - 20, foot + 118], [x1 - 60, foot + 58]], tip = [[x0 + 210, foot + 96], [60, foot + 138], [x1 - 190, foot + 92]];
			for (var i = 0; i < 2; i++) { shape(g, [low[i], low[i + 1], mid[i + 1], mid[i]], shade(P.rock, cols[i][0] * 0.9)); shape(g, [mid[i], mid[i + 1], tip[i + 1], tip[i]], shade(P.rock, cols[i][1])); shape(g, [low[i], along(low[i], low[i + 1], 0.45), mid[i]], shade(P.rock, cols[i][0])); shape(g, [top[i], top[i + 1], low[i + 1], low[i]], shade(dye(P.turf, P.turfLit, 0.3), i ? 0.8 : 0.96)); }
			shape(g, top, flag); for (i = 1; i < 6; i++) line(g, [along(top[0], top[1], i / 6), along(top[3], top[2], i / 6)], dye(flag, P.rockDark, 0.2), 1.4); for (i = 1; i < 3; i++) line(g, [along(top[0], top[3], i / 3), along(top[1], top[2], i / 3)], dye(flag, P.rockDark, 0.2), 1.4); return die;
		}
		function wallStrip(g, p, q, H, k, seed) { var die = S.dice(seed), rows = Math.round(H / 40), stone = dye(S.c('sand'), S.c(tone, 'pale'), 0.4), j; face(g, p, q, 0, H, shade(dye(stone, S.c(tone, 'dark'), 0.55), k)); for (j = 0; j < rows; j++) face(g, p, q, H * j / rows + 1.4, H * (j + 1) / rows - 1.4, shade(dye(stone, j % 2 ? S.c('cream') : S.c('stone'), 0.08 + die() * 0.12), k)); }
		/* behind the money: the room it lies in */
		function shell(g) {
			if (Z !== SAFE) { G.walls = sv('g', {}, g); wallStrip(G.walls, l1, a1, HI, 1, 'left'); wallStrip(G.walls, c1, r1, HI, 0.8, 'right'); var slab2 = dye(S.c('stone', 'lit'), S.c(tone, 'pale'), 0.4); face(g, l1, b1, -26, 0, shade(slab2, 0.92)); face(g, b1, r1, -26, 0, shade(slab2, 0.7)); return; }
			var steel = S.c(tone), core = dye(S.c('stone', 'pale'), S.c('cream'), night ? 0.05 : 0.4), lining = night ? dye(S.c(tone, 'deep'), S.c(tone, 'lit'), 0.4) : dye(S.c(tone, 'wash'), S.c(tone, 'lit'), 0.14), H = HI + 40, back = BACK[7];
			[[-250, 38], [140, 76], [286, 24]].forEach(function (q) { shape(g, [[q[0], q[1] + 4], [q[0] + 52, q[1] + 4], [q[0] + 44, q[1] + 54], [q[0] + 8, q[1] + 54]], S.c(tone, 'dark')); });
			var base = g; G.walls = g = sv('g', {}, base); face(g, c1, r1, -48, H, shade(steel, 0.66)); face(g, along(b1, c1, 1.05), along(b1, c1, 1.15), -24, H, shade(core, 0.86)); face(g, back, c1, 0, H, lining); face(g, a1, back, 0, H, shade(lining, 0.86)); face(g, l1, a1, -48, H, steel); g = base; face(g, l1, b1, -48, 0, steel); face(g, b1, r1, -48, 0, shade(steel, 0.66)); face(g, b1, r1, -36, -13, shade(core, 0.86)); line(g, [up2(l1, -2), up2(a1, -2)], S.c(tone, 'lit'), 0);
		}
		function roof(g) { var steel = S.c(tone), core = dye(S.c('stone', 'pale'), S.c('cream'), night ? 0.05 : 0.4), y = HI; shape(g, [up2(l1, y + 48), up2(b1, y + 48), up2(r1, y + 48), up2(m1, y + 48)], dye(steel, S.c(tone, 'lit'), 0.5)); face(g, l1, b1, y, y + 48, steel); face(g, b1, r1, y, y + 48, shade(steel, 0.66)); face(g, b1, r1, y + 13, y + 36, shade(core, 0.86)); line(g, [up2(l1, y + 48), up2(b1, y + 48), up2(r1, y + 48)], S.c(tone, 'lit'), 2.4); }
		/* the dial: gold for the part of the term that is over. way is -1 where it is drawn the other way round */
		function dial(g, x, y, r, way) { var full = window.Cut.facts(R, kind, hid).full || 0, w = r * 0.36, q = r - w * 0.72, len = TAU * q; function ring(rr, fill) { sv('circle', { cx: x, cy: y, r: rr, fill: hex(fill) }, g); } ring(r * 1.14, S.c(tone, 'deep')); sv('circle', { cx: x, cy: y, r: q, fill: 'none', stroke: hex(dye(S.c(tone), S.c('cream', 'wash'), 0.34)), 'stroke-width': w }, g); if (full) sv('circle', { cx: x, cy: y, r: q, fill: 'none', stroke: hex(S.c('gold')), 'stroke-width': w, 'stroke-dasharray': (len * full).toFixed(1) + ' ' + len.toFixed(1), transform: 'translate(' + x + ' ' + y + ') scale(' + way + ' 1) rotate(-90) translate(' + -x + ' ' + -y + ')' }, g); ring(r * 0.2, S.c('cream', 'wash')); }
		function door(g) {
			var H = HI - 8, pale = dye(S.c(tone, 'wash'), S.c('cream'), 0.3), q = sv('g', { transform: 'matrix(-0.7 0.5 0 1 ' + (l1[0] - 4) + ' ' + (l1[1] - 4) + ')' }, g); function r(x, y, w, h, col) { sv('rect', { x: x, y: -y - h, width: w, height: h, rx: 3, fill: hex(col) }, q); }
			r(0, 0, 176, H, pale); [0.16, 0.5, 0.84].forEach(function (f) { r(168, H * f - 12, 24, 24, S.c('gold')); }); r(13, 14, 150, H - 28, S.c(tone)); [0.14, 0.5, 0.86].forEach(function (f) { r(13, H * f - 5, 150, 10, S.c(tone, 'dark')); }); dial(q, 88, -H / 2, 58, 1); shape(g, [[l1[0] - 127, 84], [l1[0] - 117, 92], [l1[0] - 117, 92 - H], [l1[0] - 127, 84 - H]], shade(pale, 0.7));
		}
		/* what the front was before the knife */
		function lid(g) {
			if (Z === SAFE) { var steel = S.c(tone), pale = dye(S.c(tone, 'wash'), S.c('cream'), 0.3), i1 = along(l1, b1, 0.1), i2 = along(l1, b1, 0.94), q1 = sv('g', { transform: 'matrix(0.995 0.098 0 1 ' + l1[0] + ' ' + l1[1] + ')' }); face(g, l1, b1, -48, HI + 48, steel); face(g, b1, r1, -48, HI + 48, shade(steel, 0.66)); face(g, i1, i2, 4, HI - 4, S.c(tone, 'dark')); face(g, along(i1, i2, 0.02), along(i1, i2, 0.98), 12, HI - 12, pale); g.appendChild(q1); dial(q1, 242, -HI / 2 + 6, 128, 1); return; }
			if (Z !== LAND) { [[l1, b1, 1], [b1, r1, 0.78]].forEach(function (w, n) { var die2 = S.dice('lid' + n), stone = dye(S.c('sand'), S.c(tone, 'pale'), 0.4), rows = Math.round(st.today / 42), j, k, cells = n ? 3 : 8; face(g, w[0], w[1], 0, st.today, shade(dye(stone, S.c(tone, 'dark'), 0.55), w[2])); for (j = 0; j < rows; j++) for (k = 0; k < cells; k++) face(g, along(w[0], w[1], k / cells + 0.004), along(w[0], w[1], (k + 1) / cells - 0.004), st.today * j / rows + 1.3, st.today * (j + 1) / rows - 1.3, shade(dye(stone, (j + k) % 2 ? S.c('cream') : S.c('stone'), 0.06 + die2() * 0.14), w[2])); }); return; }
			var die = S.dice('flat front'), H = st.today; (made.length ? made : [{ l: { done: true, y: 0, t: H }, look: { col: P.own } }]).forEach(function (m) { if (!m.l.done) return; var y0 = m.l.y, y1 = y0 + m.l.t, col = dye(m.look.col, P.rockDark, 0.2), grid = [y1, (y0 + y1) / 2, y0].map(function (y, j) { return FRONT.map(function (p) { return [p[0], p[1] - y + (j === 1 ? (die() - 0.5) * Math.min(20, m.l.t * 0.4) : 0)]; }); }); facets(g, grid, [col, shade(col, 0.94), shade(col, 1.06)], die, 12); });
			var lip = FRONT.map(function (p) { return [p[0] * 1.015, p[1] - H - CAP]; }); shape(g, lip.concat(EDGE.slice().reverse().map(function (p) { return [p[0], p[1] - H - CAP]; })), dye(P.turf, P.turfLit, 0.35)); lip.slice(0, -1).forEach(function (p, i) { var q = lip[i + 1], f = 0.3 + die() * 0.4; shape(g, [p, q, [q[0], q[1] + 16], [mix(p[0], q[0], f), mix(p[1], q[1], f) + 22 + (die() > 0.6 ? 32 : 8) * die()], [p[0], p[1] + 16]], dye(P.turf, S.c(tone, 'lit'), 0.5)); });
		}

		/* ---- what stands on it ---- */
		/* MA-503's own flat twin of it, so that it is the thing he pressed */
		function thing(g) {
			st.high = 60; if (Z === SAFE || !window.Things) return; var t = window.Things.of(kind.type, window.Cut.facts(R, kind, hid).variant), k = Z === LAND ? 2.5 : 3.05, die = S.dice('flat thing'); sv('ellipse', { cx: 10, cy: 2, rx: Z === LAND ? 130 : 160, ry: 15, fill: hex(S.c('ink')), opacity: night ? 0.3 : 0.13 }, g); if (Z === LAND) { tree(g, 224, -8, 150, die); tree(g, -236, -6, 112, die); } if (!t || !t.flat) return;
			var q = sv('g', { transform: 'translate(0 8) scale(' + k + ')' }, g); t.flat(window.Flat.pen(q, tone, night, false), window.Cut.facts(R, kind, hid)); st.high = 100 * k; if (Z === LAND) { bush(g, -262, 12, 15, die); bush(g, 176, 18, 13, die); }
		}
		function pave(g) {
			var edge = S.c(tone, 'deep'), flag = dye(S.c('stone', 'pale'), S.c('cream', 'wash'), 0.4), x = along(a1, b1, -0.16), z = along(b1, c1, 1.24), b = [b1[0] + 4, b1[1] + 5], back = [x[0] + z[0] - b[0], x[1] + z[1] - b[1]], i; shape(g, [up2(x, CAP), up2(b, CAP), up2(z, CAP), up2(back, CAP)], flag); for (i = 1; i < 7; i++) line(g, [up2(along(x, b, i / 7), CAP), up2(along(back, z, i / 7), CAP)], dye(flag, P.rockDark, 0.2), 1.4); for (i = 1; i < 3; i++) line(g, [up2(along(x, back, i / 3), CAP), up2(along(b, z, i / 3), CAP)], dye(flag, P.rockDark, 0.2), 1.4); face(g, x, b, 0, CAP, edge); face(g, b, z, 0, CAP, shade(edge, 0.76)); line(g, [up2(x, CAP), up2(b, CAP), up2(z, CAP)], S.c(tone, 'pale'), 3);
		}

		/* ---- putting it together ---- */
		function build() {
			while (svg.firstChild) svg.firstChild.remove(); var q = window.Cut.paints(tone, night); S = q.S; P = q.P; made = []; G = {}; G.root = sv('g', {}, svg); var L = c.layers, own = L.filter(function (l) { return !l.owed && l.tone !== 'up'; }), rose = L.filter(function (l) { return l.tone === 'up'; });
			if (Z === LAND) base(sv('g', {}, G.root)); else { floor(sv('g', {}, G.root)); shell(sv('g', {}, G.root)); } G.layers = sv('g', {}, G.root); L.forEach(function (l) { var list = l.owed ? [l] : l.tone === 'up' ? rose : own, look = lookOf(l, list.indexOf(l), list.length), m = layer(l, 0, look); m.look = look; made.push(m); G.layers.appendChild(m.g); m.g.setAttribute('data-layer', l.id); });
			G.top = sv('g', {}, G.root); if (Z === LAND) turf(sv('g', {}, G.top)); else if (Z !== SAFE) pave(sv('g', {}, G.top)); G.thing = sv('g', { transform: 'translate(' + (Z === LAND ? -22 : 12) + ' ' + (Z === LAND ? -CAP - 26 : -CAP + 4) + ')' }, G.top); thing(G.thing); if (Z === SAFE) { G.roof = sv('g', {}, G.root); roof(G.roof); G.door = sv('g', {}, G.root); door(G.door); } else if (L.some(function (l) { return !l.done; })) L.forEach(function (l, i) { if (!l.done) G.root.appendChild(made[i].g); });
			G.more = sv('g', {}, G.root); G.pane = sv('path', { fill: hex(dye(P.turfLit, S.c('cream'), 0.5)), 'fill-opacity': night ? 0.2 : 0.46 }, G.more); G.was = line(G.more, EDGE.concat(BACK, [EDGE[0]]), night ? S.c('cream') : S.c('ink'), 3, { 'vector-effect': 'non-scaling-stroke' }); G.lid = sv('g', {}, G.root); c.cost.calls = svg.querySelectorAll('path').length; measure(); while (G.lid.firstChild) G.lid.firstChild.remove(); lid(G.lid);
		}
		function draw() {
			size = { w: host.clientWidth, h: host.clientHeight }; if (!size.w || !G.root) return; stand(); var e = lens(), up = 0, v = hid ? null : st.live, top = st.ground, due = c.layers.some(function (l) { return !l.done; }); c.cost.frames++;
			G.root.setAttribute('transform', 'translate(' + e.x.toFixed(2) + ' ' + e.y.toFixed(2) + ') scale(' + e.k.toFixed(4) + ')');
			made.forEach(function (m, i) { var l = m.l, d = m.out; m.g.style.display = l.k > 0.002 ? '' : 'none'; m.g.setAttribute('transform', 'translate(' + (10 * d + m.part * 14 * (i % 2 ? 1 : -1)).toFixed(2) + ' ' + (-(l.done ? l.y : l.at) - up + 30 * d).toFixed(2) + ') scale(1 ' + Math.max(0.001, l.k).toFixed(4) + ')'); up += d * GAP; if (m.veil) m.veil.setAttribute('opacity', lit && lit.indexOf(l.id) < 0 ? 0.42 : c.lifted && c.lifted !== l.id ? 0.14 : 0); });
			G.top.setAttribute('transform', 'translate(0 ' + (-top - up).toFixed(2) + ')'); if (G.walls) G.walls.setAttribute('transform', 'scale(1 ' + Math.max(0.001, Z === SAFE ? (v == null ? 1 : (v * unit + 34) / (HI + 40)) : top / HI).toFixed(4) + ')'); if (G.roof) G.roof.setAttribute('transform', 'translate(0 ' + (v == null ? 0 : HI - v * unit).toFixed(1) + ')'); var over = v != null && !due && Math.abs(top - st.today) > 0.5; G.more.style.display = over ? '' : 'none'; if (over) { G.was.setAttribute('transform', 'translate(0 ' + -st.today + ')'); var hi = Math.max(top, st.today), lo = Math.min(top, st.today); G.pane.setAttribute('d', 'M' + dots(EDGE.map(function (p) { return [p[0], p[1] - hi]; }).concat(EDGE.slice().reverse().map(function (p) { return [p[0], p[1] - lo]; }))) + ' Z'); }
			var q = st.open; G.lid.style.display = q < 0.999 ? '' : 'none'; G.lid.setAttribute('transform', Z === SAFE ? 'translate(' + (-190 * q).toFixed(1) + ' ' + (46 * q).toFixed(1) + ')' : 'translate(0 ' + (150 * q * q).toFixed(1) + ')'); if (G.door) { G.door.setAttribute('opacity', clamp(q * 2 - 1, 0, 1).toFixed(3)); G.door.setAttribute('transform', 'scale(1 ' + (v == null ? 1 : v * unit / HI).toFixed(4) + ')'); } G.lid.setAttribute('opacity', (1 - Math.pow(q, 1.6)).toFixed(3)); if (say) { say(true); say = null; } tell('frame');
		}

		/* ---- what the page may ask ---- */
		function index(id) { for (var i = 0; i < c.layers.length; i++) if (c.layers[i].id === id) return i; return -1; }
		function relayer() { c.layers = hid ? [] : window.Cut.painted(window.Cut.layers(R, c.by), tone, night); st.live = null; measure(); }
		c.lift = function (id, ms) { if (id != null && index(id) < 0) id = null; if (c.lifted === id) return c.lifting || Promise.resolve(); c.lifted = id; ms = ms == null ? 320 : ms; c.lifting = Promise.all(made.map(function (m) { var to = m.l.id === id ? 1 : 0; return m.out === to && !tweens['out ' + m.l.id] ? null : move('out ' + m.l.id, m.out, to, ms, function (v) { m.out = v; }); })); ask(); return c.lifting; };
		c.open = function (ms) { return hid ? Promise.resolve() : move('open', st.open, 1, ms == null ? 700 : ms, function (v) { st.open = v; }, soft); };
		c.close = function (ms) { c.lift(null, ms); return move('open', st.open, 0, ms == null ? 520 : ms, function (v) { st.open = v; }, soft); };
		c.look = function (a) { c.turn = 0; return Promise.resolve(a); };
		c.near = function (id, ms) { ms = ms == null ? 420 : ms; var l = c.layers[id == null ? -1 : index(id)], to = 1, y = st.ty; if (l) { y = l.y + l.t / 2; to = clamp(210 / (l.t + 80), 1, 2.1); } else if (id === 'thing') { y = st.ground + 140; to = 1.35; } var near = to > 1; if (near && !(st.near > 0)) st.ty = y; return Promise.all([move('near', st.near, near ? 1 : 0, ms, function (v) { st.near = v; }), move('zoom', st.zoom, to, ms, function (v) { st.zoom = v; }), near ? move('ty', st.ty, y, ms, function (v) { st.ty = v; }) : null]); };
		c.group = function (by, ms) { if (by === c.by) return Promise.resolve(); c.by = by; c.lifted = null; relayer(); build(); made.forEach(function (m) { m.part = 1; }); return move('part', 1, 0, ms == null ? 420 : ms, function (v) { made.forEach(function (m) { m.part = v; }); }); };
		c.light = function (ids) { lit = ids && ids.length ? [].concat(ids) : null; ask(); };
		c.fit = function (p) { pad = Object.assign({ top: 0, right: 0, bottom: 0, left: 0 }, p || {}); size = { w: host.clientWidth, h: host.clientHeight }; ask(); };
		c.hide = function (x) { x = !!x; if (x === hid) return; hid = x; c.lifted = null; tweens = {}; st.near = 0; st.zoom = 1; st.open = hid ? 0 : 1; relayer(); build(); ask(); if (!hid) move('open', 0, 1, 700, function (v) { st.open = v; }, soft); };
		c.night = function (x) { x = !!x; if (x === night) return; night = x; window.Cut.painted(c.layers, tone, night); build(); ask(); };
		c.what = function (v, ms) { if (hid || c.layers.length < 2) return Promise.resolve(); /* a balance has no What if: it stands where the record says */ var from = st.live == null ? sum() : st.live, to = v == null ? sum() : Math.max(0, v); if (v != null && c.lifted) c.lift(null, ms); if (v == null && st.live == null) return Promise.resolve(); return move('live', from, to, ms == null ? 180 : ms, function (x) { st.live = x; }).then(function () { if (v == null && !tweens.live) { st.live = null; ask(); } }); };
		c.arrive = function (ms) { if (quiet() || ms === 0) { st.open = hid ? 0 : 1; ask(); return Promise.resolve(); } st.open = 0; if (hid) { ask(); return Promise.resolve(); } return c.open((ms || 900) * 0.8); };
		c.free = function () { dead = true; cancelAnimationFrame(raf); svg.remove(); if (watch) watch.disconnect(); };
		var watch = window.ResizeObserver ? new ResizeObserver(function () { ask(); }) : null; if (watch) watch.observe(host);
		relayer(); size = { w: host.clientWidth, h: host.clientHeight }; build(); ask(); return c;
	};
})();
