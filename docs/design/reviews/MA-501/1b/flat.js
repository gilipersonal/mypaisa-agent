/* MA-501, option 1b: the island through time, cut from paper. GrowFlat(X, KIT) is what 1b/grow.js draws with where there is no 3D, or under #flat. The dial, its spring,
   its finger, the camera's sums and every size are grow.js's own (GrowKit.Dial and each kind's plan), so a figure is as large here as there and the contract is the same.
   Every face is one flat svg path in the same colours, laid from the back to the front, with one shade for each way that it can face. At rest nothing runs. */
(function () {
	'use strict';
	var NS = 'http://www.w3.org/2000/svg', PI = Math.PI, TAU = PI * 2, serial = 0;
	/* the same tokens and steps as MA-497/3a/stuff.js, mixed in light as it mixes them */
	var DAY = { c1: '#C2381F', c3: '#1D7A3E', c4: '#8A5300', c5: '#6B3FB8', stone: '#4A5872', sand: '#DCC9A6', leaf: '#4C8C4A', cream: '#FFF1E2', ink: '#13213A', glass: '#22355A', gold: '#E0A43A', water: '#5FB8C9' };
	var DARK = { c1: '#D8492C', c3: '#2F9A57', c4: '#B4761A', c5: '#8156D2', stone: '#8D99AE', sand: '#3A4766', leaf: '#3F8060', cream: '#E9DDD6', ink: '#0C1526', glass: '#FFD27A', gold: '#F6BC4F', water: '#3F8FB0' };
	var STEP = { dark: ['#0B1224', 0.42], deep: ['#0F1A33', 0.2], lit: ['#FFE9D2', 0.2], pale: ['#FFF4E8', 0.48], wash: ['#FFF8F0', 0.74] };
	function lin(hex) { return [1, 3, 5].map(function (i) { var v = parseInt(hex.substr(i, 2), 16) / 255; return v < 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); }
	function css(c) { return 'rgb(' + c.map(function (v) { v = Math.max(0, Math.min(1, v)); return Math.round((v < 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055) * 255); }).join(',') + ')'; }
	function dice(word) { var h = 2166136261; String(word).split('').forEach(function (x) { h = Math.imul(h ^ x.charCodeAt(0), 16777619); }); return function () { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; }; }

	window.GrowFlat = function (X, KIT) {
		var st = X.st, tale = X.tale, host = X.host, N = tale.stops.length, P = X.plan, R = KIT.R, RING = KIT.RING, HUB = KIT.HUB, mix = KIT.mix, clamp = KIT.clamp, soft = KIT.soft, w = { drawn: null }, C = null, heights = KIT.tall(tale), hits = [], frames = 0, unhand = null, F = P.form || {};
		var D = { draw: draw, tall: function (i) { return heights[i]; }, pick: pick, sized: function () {} }, svg = document.createElementNS(NS, 'svg'), leaf = document.createElementNS(NS, 'g'), mid0 = document.createElementNS(NS, 'g'), top0 = document.createElementNS(NS, 'g'), pictures = [], name = 'grow-' + (++serial);
		svg.setAttribute('aria-hidden', 'true'); svg.setAttribute('focusable', 'false'); svg.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;overflow:hidden'; svg.appendChild(leaf); svg.appendChild(mid0); svg.appendChild(top0); host.insertBefore(svg, host.firstChild);
		var d = KIT.Dial(X, D);

		/* ---------- colours ---------- */
		function c(tone, step) { var a = lin((st.night ? DARK : DAY)[tone]), m = STEP[step]; return m ? blend(a, lin(m[0]), m[1]) : a; }
		function blend(a, b, t) { return [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)]; }
		function paints() {
			var t = tale.tone; C = { roof: c(t), roof2: blend(c(t), c(t, 'dark'), 0.3), line: c(t, 'dark'), lit: c(t, 'lit'), pale: c(t, 'pale'), wash: c(t, 'wash'), wall: c('cream'), glass: st.night ? lin('#FFD27A') : c('glass'), gold: c('gold'), ink: c('ink'), sand: c('sand'), stone: c('stone', 'pale'), brick: blend(c('c1', 'dark'), c('c1'), 0.3), dim: st.night ? lin('#25345F') : c(t, 'wash') };
			if (t === 'c3') { C.lit = blend(c(t), lin('#A8E8B8'), 0.5); C.pale = blend(c(t), lin('#B4EBC2'), 0.86); C.wash = lin('#D2F2DA'); } C.ground = blend(C.pale, C.lit, 0.16);
		}
		var sun = [0, 1, 0], tint = [1, 1, 1];
		function shade(col, n, o) {
			var k = o.flat ? 1 : 0.66 + 0.46 * Math.max(0, n[0] * sun[0] + n[1] * sun[1] + n[2] * sun[2]), q = d.dim[o.key || 'rest'] || 0, a = o.glow && st.night ? col : [col[0] * k * tint[0], col[1] * k * tint[1], col[2] * k * tint[2]]; if (q) a = blend(a, C.dim, 0.55 * q); return css(a);
		}

		/* ---------- laying paper: a thing is a list of faces; its own order is kept, and things go far to near ---------- */
		var see, things = [], now = null;
		function thing(z, go) { var was = now; now = { z: z, l: [] }; things.push(now); go(); now = was; }
		function path(q) { var s = 'M', i; for (i = 0; i < q.length; i++) s += (i ? 'L' : '') + q[i].x.toFixed(1) + ' ' + q[i].y.toFixed(1); return s; }
		/* one face; its corners go round the way a clock does not, seen from outside. One that faces away is not laid */
		function face(p, col, o) {
			o = o || {}; var q = p.map(see), a = 0, i, j; for (i = 0; i < q.length; i++) { j = (i + 1) % q.length; a += q[i].x * q[j].y - q[j].x * q[i].y; } if (!o.both && a >= 0) return false;
			var u = [p[1][0] - p[0][0], p[1][1] - p[0][1], p[1][2] - p[0][2]], v = [p[2][0] - p[0][0], p[2][1] - p[0][1], p[2][2] - p[0][2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(n[0], n[1], n[2]) || 1; if (o.both && a > 0) l = -l;
			now.l.push({ d: path(q) + 'Z', fill: shade(col, [n[0] / l, n[1] / l, n[2] / l], o), alpha: o.alpha, key: o.key, q: o.key ? q : null }); return true;
		}
		function line(p, col, wide, o) { o = o || {}; var q = p.map(see); now.l.push({ d: path(q) + (o.shut ? 'Z' : ''), line: shade(col, [0, 1, 0], { flat: true, key: o.key, glow: o.glow }), wide: Math.max(0.5, wide * q[0].k), alpha: o.alpha }); }
		function lines(list, col, wide, o) { o = o || {}; if (!list.length) return; var k = 1, s = list.map(function (p) { var q = p.map(see); k = q[0].k; return path(q); }).join(''); now.l.push({ d: s, line: shade(col, [0, 1, 0], { flat: true, key: o.key }), wide: Math.max(0.5, wide * k), alpha: o.alpha }); }
		function on(f, r, y) { return [Math.sin(f) * r, y, Math.cos(f) * r]; }
		function round(r, y, n, turn, at) { var l = [], i; at = at || [0, 0]; for (i = 0; i < n; i++) { var a = (turn || 0) + i / n * TAU; l.push([at[0] + Math.sin(a) * r, y, at[1] + Math.cos(a) * r]); } return l; }
		/* a drum: its sides, then its top. A profile is several, one on another */
		function drum(r0, r1, y0, y1, n, col, o, at, top) { var a = round(r0, y0, n, o && o.turn, at), b = round(r1, y1, n, o && o.turn, at), i, j; for (i = 0; i < n; i++) { j = (i + 1) % n; face([a[i], a[j], b[j], b[i]], o && o.vary ? blend(col, C.wash, o.vary[i % o.vary.length]) : col, o); } if (top) face(b, top, o); }
		/* what is small or round is a cut-out that always turns its face to us: shapes in its own units, x to the right, y up from its foot */
		function cutout(v, k, wide, list, o) {
			var q = see(v), s = q.k * k; o = o || {}; list.forEach(function (it) { var str; if (it[1] === 'o') { var r = it[4] * s, x = q.x + it[2] * s * wide, y = q.y - it[3] * s; str = 'M' + (x - r * wide).toFixed(1) + ' ' + y.toFixed(1) + 'a' + (r * wide).toFixed(1) + ' ' + r.toFixed(1) + ' 0 1 0 ' + (2 * r * wide).toFixed(1) + ' 0a' + (r * wide).toFixed(1) + ' ' + r.toFixed(1) + ' 0 1 0 ' + (-2 * r * wide).toFixed(1) + ' 0Z'; } else str = 'M' + it[1].map(function (p) { return (q.x + p[0] * s * wide).toFixed(1) + ' ' + (q.y - p[1] * s).toFixed(1); }).join('L') + 'Z'; now.l.push({ d: str, fill: shade(it[0], [0, 1, 0], { flat: true, key: o.key, glow: it.glow }), alpha: o.alpha }); });
		}
		function r4(x, y, a, b) { return [[x, y], [x + a, y], [x + a, y + b], [x, y + b]]; }
		function glow(x) { x.glow = true; return x; }
		function shadow(v, r, k) { var q = round(r, v[1], 16, 0, [v[0] - sun[0] * k, v[2] - sun[2] * k]).map(see); now.l.push({ d: path(q) + 'Z', fill: st.night ? '#070D22' : '#3A2230', alpha: st.night ? 0.26 : 0.15 }); }
		function tree(v, k, a, b, o) { thing(-69, function () { shadow(v, k * 0.34, k * 0.5); }); thing(o && o.z !== undefined ? o.z : see(v).d, function () { cutout(v, k / 3, 1, [[C.line, [[-0.17, 0], [0.17, 0], [0.1, 1.5], [0.5, 2], [0.36, 2.1], [0, 1.6], [-0.4, 2.1], [-0.54, 1.98], [-0.1, 1.3]]], [a, 'o', 0.7, 1.86, 0.55], [a, 'o', -0.68, 1.8, 0.6], [a, 'o', 0, 1.78, 0.66], [a, 'o', 0.02, 2.3, 0.78], [b, 'o', -0.24, 2.46, 0.52], [b, 'o', -0.74, 1.96, 0.36], [b, 'o', 0.54, 2.04, 0.28]]); if (o && o.fruit) cutout(v, k / 3, 1, [[0.72, 1.6], [-0.86, 1.62], [-0.4, 1.5], [0.3, 1.66], [0.44, 2.36], [-0.5, 2.2], [0.96, 1.96]].map(function (q) { return [C.gold, 'o', q[0], q[1], 0.08]; })); }); }
		function bush(v, r, a, b) { thing(-69, function () { shadow(v, r * 0.9, r * 0.7); }); thing(see(v).d, function () { cutout(v, r, 1, [[a, 'o', -0.55, 0.5, 0.62], [a, 'o', 0.56, 0.46, 0.58], [a, 'o', 0, 0.72, 0.78], [b, 'o', -0.22, 0.94, 0.46], [b, 'o', -0.7, 0.66, 0.3]]); }); }

		/* ---------- what stands on the rim ---------- */
		function stoneTop(x, y, r, n) { var l = [], i; for (i = 0; i <= n; i++) l.push([x + Math.cos(i / n * PI) * r, y + Math.sin(i / n * PI) * r * 0.9]); return l; }
		var MARK = {
			lamp: function () { return [[C.line, r4(-0.13, 0, 0.26, 0.1)], [C.line, r4(-0.045, 0, 0.09, 1)], [C.line, r4(-0.18, 0.86, 0.36, 0.035)], glow([C.gold, [[-0.085, 1.02], [0.085, 1.02], [0.14, 1.27], [-0.14, 1.27]]]), [C.line, [[-0.18, 1.27], [0.18, 1.27], [0.02, 1.43], [-0.02, 1.43]]], [C.gold, 'o', 0, 1.44, 0.035]]; },
			sign: function () { return [[C.wall, r4(-0.31, 0, 0.09, 1.28)], [C.roof, r4(-0.335, 1.26, 0.14, 0.05)], [C.wall, r4(-0.29, 1.1, 0.62, 0.06)], [C.roof, r4(-0.19, 0.6, 0.52, 0.44)], [C.wash, r4(-0.155, 0.635, 0.45, 0.375)], [C.roof, [[-0.08, 0.69], [0.22, 0.69], [0.22, 0.82], [0.07, 0.96], [-0.08, 0.82]]], [C.wash, r4(0.035, 0.69, 0.07, 0.1)]]; },
			stake: function () { var l = [], i; for (i = 0; i < 6; i++) l.push([i % 2 ? C.wall : C.roof, r4(-0.2, i * 0.16, 0.055, 0.162)]); l.push([C.gold, [[-0.145, 0.95], [0.07, 0.875], [-0.145, 0.8]]], [C.line, [[0.02, 0], [0.05, 0], [0.145, 0.48], [0.115, 0.48]]], [C.line, [[0.24, 0], [0.21, 0], [0.115, 0.48], [0.145, 0.48]]], [C.line, r4(0.118, 0, 0.025, 0.48)], [C.ink, r4(0.08, 0.475, 0.1, 0.035)], [C.gold, r4(0.075, 0.51, 0.11, 0.09)], [C.ink, 'o', 0.13, 0.555, 0.032]); return l; },
			mile: function () { return [[C.stone, r4(-0.21, 0, 0.42, 0.06)], [C.wash, [[-0.17, 0], [0.17, 0]].concat(stoneTop(0, 0.4, 0.17, 8))], [C.roof, [[-0.17, 0.33], [0.17, 0.33]].concat(stoneTop(0, 0.4, 0.17, 8))], [C.lit, r4(-0.1, 0.2, 0.2, 0.035)], [C.lit, r4(-0.07, 0.13, 0.14, 0.035)]]; },
			flag: function () { return [[C.stone, r4(-0.1, 0, 0.2, 0.07)], [C.wall, r4(-0.028, 0, 0.056, 1.15)], [C.gold, 'o', 0, 1.17, 0.05], [C.roof, [[0.02, 1.12], [0.48, 1.07], [0.38, 0.96], [0.48, 0.84], [0.02, 0.8]]]]; },
			gate: function () { var l = [[C.lit, r4(-0.3, 0, 0.6, 0.04)]]; [-0.3, 0.3].forEach(function (x) { l.push([C.wash, r4(x - 0.065, 0, 0.13, 0.42)], [C.roof, r4(x - 0.09, 0.42, 0.18, 0.05)], [C.gold, 'o', x, 0.52, 0.06]); }); return l; },
			peg: function () { return [[C.wall, [[-0.045, 0], [0.045, 0], [0.045, 0.62], [0, 0.7], [-0.045, 0.62]]], [C.wall, r4(-0.15, 0.38, 0.3, 0.2)]]; },
			board: function (s) { var l = [[C.line, r4(-0.3, 0, 0.06, 0.8)], [C.line, r4(0.24, 0, 0.06, 0.8)], [C.wall, r4(-0.33, 0.34, 0.66, 0.42)], [C.roof, r4(-0.37, 0.78, 0.74, 0.05)]], i; for (i = 0; i < (s.count || 0); i++) l.push([i === s.took ? C.line : C.roof, 'o', -0.23 + (i % 6) * 0.092, 0.65 - Math.floor(i / 6) * 0.12, 0.036]); return l; },
			stud: function () { return [[C.wash, [[-0.17, 0], [0.17, 0], [0.12, 0.16], [-0.12, 0.16]]], [C.roof, [[-0.12, 0.16], [0.12, 0.16], [0.09, 0.21], [-0.09, 0.21]]]]; }
		}, marks0 = new Map(Object.entries(MARK)); function mark(k) { return marks0.get(k); }
		var kinds = tale.stops.map(function (s, i) { return KIT.markOf(s, i, tale); });
		function marks() {
			tale.stops.forEach(function (s, i) {
				var a = d.angle(i), v = on(a, RING, 0.06), k = d.close(i), ahead = s.done === false, size = mix(N > 9 ? 0.82 : 1, 1.22, k), q = see(v), side = Math.max(0.42, Math.abs(Math.cos(a - d.pose().a)));
				thing(q.d + 0.02, function () { face(round(0.4, 0.09, 14, 0, [v[0], v[2]]), ahead ? C.wash : blend(C.wash, C.lit, 0.12), { alpha: ahead ? 0.7 : 1 }); cutout([v[0], 0.1, v[2]], size, side, mark(kinds[i])(tale.count && tale.count[s.id] || s), { key: 'body', alpha: ahead ? 0.5 : 1 }); if (i === tale.now) cutout(on(a + 0.4 * size / RING, RING - 0.12, 0.08), size * 0.68, 1, MARK.lamp(), { key: 'body' }); });
			});
		}

		/* ---------- the island ---------- */
		var deal = dice('isle ' + tale.kind), M = 26, rim = [], low = [], mid = [], tip = -R * 1.14 * KIT.SINK; (function () { for (var i = 0; i < M; i++) { var k = 0.99 + deal() * 0.1; rim.push(k); mid.push([k * (0.88 + deal() * 0.08), -0.62 - deal() * 0.32]); low.push([0.5 + deal() * 0.16, tip * (0.56 + deal() * 0.14)]); } })(); d.widen(R * 1.09);
		function island(turn) {
			var i, j, top = [], lip = [], m = [], l = [], back = d.pose().a; for (i = 0; i < M; i++) { var a = i / M * TAU + turn; top.push(on(a, R * rim[i], 0)); lip.push(on(a, R * rim[i] * 0.99, -0.26 - (i % 3 === 0 ? 0.24 : 0))); m.push(on(a, R * mid[i][0], mid[i][1])); l.push(on(a, R * low[i][0], low[i][1])); }
			thing(-90, function () {
				for (i = 0; i < M; i++) { j = (i + 1) % M; face([l[i], [0.2, tip, 0], l[j]], C.line); face([l[i], l[j], m[j], m[i]], i % 3 ? C.roof2 : C.roof); } for (i = 0; i < M; i++) { j = (i + 1) % M; face([m[i], m[j], lip[j], lip[i]], blend(C.roof, C.roof2, i % 2 * 0.6)); face([lip[i], lip[j], top[j], top[i]], C.lit); }
				face(top, C.ground); [[0.9, 0.05], [2.6, 0.07], [4.3, 0.05], [5.5, 0.06]].forEach(function (q) { var a = q[0] + turn; face([on(a, 4.5, 0.004), on(a + 0.3, R * 0.98, 0.004), on(a + 0.62, 4.55, 0.004)], C.wash, { alpha: 0.6 }); });
				if (tale.turns) ways(turn);
			});
		}
		function slab(p, q, r0, r1, col, o) { var n = Math.max(1, Math.ceil((q - p) / 0.16)), l = [], i; for (i = 0; i <= n; i++) l.push(on(mix(p, q, i / n), r1, 0.05)); for (i = n; i >= 0; i--) l.push(on(mix(p, q, i / n), r0, 0.05)); face(l, col, o); }
		function when(x) { var s = tale.stops, i = 0; while (i < N - 2 && s[i + 1].x <= x) i++; return clamp(i + (x - s[i].x) / Math.max(0.01, s[i + 1].x - s[i].x), -tale.lead + 0.1, N - 1); }
		function ways(turn) {
			var s = tale.step, i, k, n = Math.max(2, Math.round(s * RING / 0.55)), a = KIT.PATH; slabEdge(turn - (tale.lead ? tale.lead * s : 0), turn + tale.now * s);
			if (tale.kind === 'account' && tale.flows.length) tale.flows.forEach(function (f, j, l) { var p = when(f.x) * s, q = (j < l.length - 1 ? when(l[j + 1].x) : tale.now) * s; slab(turn + p + 0.008, turn + Math.max(p + 0.03, q - 0.008), a[0], a[1], f.way === 'out' ? C.line : blend(C.wash, j % 2 ? C.sand : C.pale, 0.4)); });
			else for (i = 0; i < tale.now; i++) for (k = 0; k < n; k++) slab(turn + (i + k / n) * s + 0.008, turn + (i + (k + 1) / n) * s - 0.008, a[0], a[1], blend(C.wash, k % 2 ? C.sand : C.pale, 0.42));
			for (i = tale.now; i < N - 1; i++) for (k = 1; k < n; k++) slab(turn + (i + k / n) * s - 0.014, turn + (i + k / n) * s + 0.014, 4.04, 4.28, C.wash, { alpha: 0.8 });
		}
		function slabEdge(p, q) { if (q - p > 0.02) slab(p, q, KIT.PATH[0] - 0.03, KIT.PATH[1] + 0.03, blend(C.pale, C.lit, 0.7)); }
		function plot() { thing(-80, function () { drum(HUB + 0.04, HUB + 0.02, 0, 0.13, 40, blend(C.wash, C.stone, 0.14), null, null, blend(C.wash, C.stone, 0.05)); face(round(HUB - 0.1, 0.132, 40), blend(C.ground, C.wash, 0.14)); face(round(2.7, 0.133, 13, 0.4, [0.2, -0.3]), C.ground, { alpha: 0.7 }); }); }
		function ring() { thing(see([0, 0, RING]).d - 0.5, function () { line(round(0.475, 0.1, 28, 0, [0, RING]), C.gold, 0.066, { shut: true, key: 'body' }); }); }

		/* ---------- MA-503's own flat picture of the thing, standing on its foot: drawn once in each light; then it is only moved, sized, and cut at a level ---------- */
		var pics = {};
		function picture(id, make) {
			var q = pics[id], g, cp; if (q) return q; cp = document.createElementNS(NS, 'clipPath'); cp.setAttribute('id', name + '-' + id); q = pics[id] = { g: document.createElementNS(NS, 'g'), box: document.createElementNS(NS, 'rect'), cp: cp, was: {}, on: false }; cp.appendChild(q.box); svg.insertBefore(cp, mid0); mid0.appendChild(q.g);
			q.redo = function () { while (q.g.firstChild) q.g.firstChild.remove(); make(window.Flat.pen(q.g, tale.tone, st.night, false), q); }; q.redo(); return q;
		}
		function put(q, n, k, v) { if (q.was[k] === v) return; q.was[k] = v; if (v === null) n.removeAttribute(k); else n.setAttribute(k, v); }
		/* stand(id, make, foot, px for one of its own units, { key, from, to (the part between two heights), wide, x }) */
		function stand(id, make, foot, s, o) {
			var q = picture(id, make), p = see(foot), f = d.dim[o.key] || 0, lo = o.from === undefined ? -20 : o.from, hi = o.to === undefined ? 130 : o.to; q.on = true; put(q, q.g, 'transform', 'translate(' + p.x.toFixed(1) + ' ' + p.y.toFixed(1) + ') scale(' + (s * (o.wide || 1)).toFixed(4) + ' ' + s.toFixed(4) + ')'); put(q, q.g, 'opacity', f ? mix(1, 0.72, f).toFixed(2) : null);
			if (lo <= -20 && hi >= 130) put(q, q.g, 'clip-path', null); else { q.box.setAttribute('x', -80); q.box.setAttribute('width', 160); q.box.setAttribute('y', (-hi).toFixed(2)); q.box.setAttribute('height', Math.max(0, hi - lo).toFixed(2)); put(q, q.g, 'clip-path', 'url(#' + name + '-' + id + ')'); }
			if (o.key) pictures.push({ key: o.key, l: p.x - 47 * s * (o.wide || 1), r: p.x + 47 * s * (o.wide || 1), t: p.y - Math.min(hi, o.high || 96) * s, b: p.y - Math.max(0, lo) * s }); return q;
		}
		function hub(v) { var s = Math.sin(d.sway), k = Math.cos(d.sway); return [v[0] * k + v[2] * s, v[1], v[2] * k - v[0] * s]; }
		function flags(r, y, cols) { var i, k, e; for (k = 0; k < 3; k++) { e = []; for (i = 0; i < 7 + k * 5; i++) { var a = i / (7 + k * 5) * TAU + k, r0 = r * (k ? 0.36 + k * 0.2 : 0.12), r1 = r * (0.56 + k * 0.2) - 0.03; e.push([on(a, r0, y), on(a, r1, y)]); } lines(e, cols, 0.03); line(round(r * (0.56 + k * 0.2), y, 40), cols, 0.03, { shut: true }); } }
		function floor(r, col, step) { thing(-70, function () { drum(r + 0.02, r, 0.1, 0.2, 40, blend(col, C.lit, 0.3), null, null, col); flags(r, 0.202, blend(col, C.lit, 0.42)); }); }
		function tub(v, k, h) { v = hub(v); thing(-69, function () { shadow(v, 0.34 * k, 0.5); }); thing(see(v).d, function () { cutout(v, k, 1, [[C.wall, [[-0.2, 0], [0.2, 0], [0.26, 0.36], [-0.26, 0.36]]], [C.roof, r4(-0.28, 0.34, 0.56, 0.06)], [C.line, r4(-0.035, 0.4, 0.07, h * 0.4)], [C.roof2, 'o', 0, 0.36 + h * 0.66, h * 0.31], [blend(C.roof, C.lit, 0.5), 'o', -0.07, 0.4 + h * 0.74, h * 0.2], [C.roof, 'o', 0.05, 0.36 + h * 0.98, h * 0.2]]); }); }
		function lamp(v, k) { v = hub(v); thing(see(v).d, function () { cutout(v, k, 1, MARK.lamp()); }); }
		function rope(list) { var l = list.map(hub); l.forEach(function (v, i) { thing(see(v).d, function () { if (i) line([0, 1, 2, 3, 4, 5, 6].map(function (q) { var t = q / 6, a = l[i - 1]; return [mix(a[0], v[0], t), v[1] + 0.6 - Math.sin(t * PI) * 0.17, mix(a[2], v[2], t)]; }), C.roof, 0.055); cutout(v, 1, 1, [[C.line, r4(-0.13, 0, 0.26, 0.06)], [C.gold, r4(-0.035, 0.05, 0.07, 0.6)], [C.gold, 'o', 0, 0.7, 0.07]]); }); }); }

		var DRAW = {
			home: function (x) {
				var k = P.k(x, d), h = P.high(x, d), s = P.share(x, d), has = s > 0.004, foot = hub(F.AT), z = see(foot).d, px = see(foot).k * h / 91, cut = s * 91, pole = hub(F.POLE), make = function (f) { window.Things.of('house', 'a').flat(f, { country: 'UK' }); }, ages = tale.stops.map(function (q) { return q.m; }), age = clamp(mix((KIT.figure(ages, x) - ages[0]) / Math.max(1, ages[tale.now] - ages[0]), 1, d.hid), 0, 1.1), old = Math.pow(age, 0.7);
				function grown(v, size, from, a, b) { tree(hub(v), size * mix(from, 1, old), a, b); }
				thing(-70, function () { shadow([foot[0], 0.14, foot[2]], 2.5 * k / F.K, 0.9); for (var i = 0; i < 5; i++) { var f = i / 4, v = hub([mix(0.1, 0, f), 0.14, mix(1.55, HUB - 0.28, f)]); face(round(0.28, 0.14, 9, i, [v[0], v[2]]), blend(C.wash, C.sand, i % 3 * 0.16)); } });
				if (has) stand('own', make, foot, px, { key: 'own', from: cut }); stand('owed', make, foot, px, { key: has ? 'owed' : 'own', to: has ? cut : undefined }); if (has) pics.owed.level = see(foot).y - cut * px;
				thing(z + 0.01, function () { if (!has) return; var p = see(foot), y = p.y - cut * px, a = p.x - 47 * px, b = p.x + 46 * px; now.l.push({ d: 'M' + a.toFixed(1) + ' ' + y.toFixed(1) + 'H' + b.toFixed(1), line: css(C.gold), wide: Math.max(2.5, 0.07 * p.k) }); });
				thing(see(pole).d, function () {
					var l = h * s, i, n = Math.max(4, Math.round(l / 0.24)), col = []; col.push([C.stone, r4(-0.3, 0, 0.6, 0.1)]); if (!has) col.push([C.wall, r4(-0.055, 0.08, 0.11, h)]); else for (i = 0; i < n; i++) col.push([i % 2 ? C.wash : C.line, r4(-0.12, 0.08 + i * (l - 0.08) / n, 0.24, (l - 0.08) / n + 0.01), 'owed']); if (has) col.push([C.roof, r4(-0.12, l, 0.24, h - l), 'own'], [C.gold, r4(-0.18, l - 0.03, 0.36, 0.07)]);
					col.forEach(function (c) { cutout(pole, 1, 1, [c], { key: c[2] || 'pole' }); }); var marks = d.hid < 0.5 ? P.notch.map(function (y) { return [C.ink, r4(-0.34, y - 0.025, 0.3, 0.05)]; }) : []; cutout(pole, 1, 1, marks.concat([glow([C.gold, r4(-0.16, h, 0.32, 0.05)]), glow([C.gold, 'o', 0, h + 0.11, 0.1])]), { key: 'pole' });
				});
				grown([-2.95, 0.13, -0.9], 2.9, 0.36, C.roof, C.lit); grown([1.95, 0.13, -2.55], 3.3, 0.45, C.roof2, C.roof); grown([3.0, 0.13, -0.75], 1.7, 0.3, C.roof, C.lit); grown([-1.3, 0.13, -3], 2.6, 0.45, C.roof2, C.roof);
				[[-1.75, 2.25, 0.28], [-1.3, 2.55, 0.22], [1.55, 2.25, 0.27], [2.05, 1.95, 0.23], [-3.1, 0.75, 0.3]].forEach(function (q) { bush(hub([q[0], 0.13, q[1]]), q[2] * mix(0.5, 1, old), C.roof, C.lit); });
				var rail = [], pale = [], i, r = HUB - 0.24; for (i = 0; i < 44; i++) { var a = -1.5 + i * 2.62 / 43; if (Math.abs(a) < 0.17) continue; var v = hub(on(a, r, 0.13)); pale.push([v, [v[0], 0.55, v[2]]]); } [0.26, 0.44].forEach(function (y) { [[-1.5, -0.17], [0.17, 1.12]].forEach(function (q) { var l = []; for (i = 0; i <= 12; i++) { var w = hub(on(mix(q[0], q[1], i / 12), r, y)); l.push(w); } rail.push(l); }); }); thing(see([0, 0, r]).d, function () { lines(rail, C.wash, 0.045); lines(pale, C.wash, 0.07); });
				thing(see(hub([0.72, 0, 3])).d, function () { cutout(hub([0.72, 0.13, 3]), 1, 1, [[C.line, r4(-0.035, 0, 0.07, 0.5)], [C.roof, r4(-0.11, 0.48, 0.22, 0.16)], [C.roof, 'o', 0, 0.64, 0.11], [C.gold, r4(0.09, 0.55, 0.03, 0.2)]]); });
			},
			deposit: function (x) {
				var foot = hub(F.SAFE), p = see(foot), px = p.k * 1.87 * F.K / 93, full = Math.round(P.full(x) * 180) / 180, open = P.open(x), turn = Math.cos(open * 1.85), i, heap = hub([F.HEAP[0], 0, F.HEAP[2]]), at2 = [heap[0], heap[2]], bare = d.hid > 0.5, r = F.r, a, z = see(foot).d, c0 = C.pale, gold = blend(C.gold, c('cream'), 0.2), deepg = blend(C.gold, c('c4'), 0.4), rim = blend(C.lit, C.roof, 0.3);
				floor(3.3, blend(C.wash, C.pale, 0.2)); thing(-69, function () { shadow([foot[0], 0.21, foot[2]], 1.9, 1.1); shadow([heap[0], 0.21, heap[2]], 0.8, 1.5); });
				rope([[-3.08, 0.2, -0.4], [-2.85, 0.2, -1.35], [-2.2, 0.2, -2.2], [-1.3, 0.2, -2.8], [-0.2, 0.2, -3.05]]); rope([[3.1, 0.2, -0.55], [2.75, 0.2, -1.5], [2.05, 0.2, -2.35], [1.1, 0.2, -2.9]]);
				function safe(f) { window.Things.of('fixed_deposit', 'a').flat(f, { full: full }); }
				var q = picture('safe', safe); if (q.full !== full) { q.full = full; q.redo(); } stand('safe', safe, foot, px, { key: 'safe' });
				if (open > 0.001) {
					stand('vault', function (f) { f.rect('tone-dark', -36, -83, 72, 65, 5); f.rect(f.mix('tone-dark', 'ink', 0.45), -31, -78, 62, 56, 3); f.path(f.mix('gold', 'tone-dark', 0.45), 'M-31 -22H31L22 -30H-22Z'); f.rect('tone-lit', -31, -52, 62, 3.4); [[-20, -22, 7], [-3, -22, 9], [15, -22, 6], [-13, -52, 5], [8, -52, 6]].forEach(function (s) { for (var j = 0; j < s[2] && j < 7; j++) f.rect(j % 2 ? f.mix('gold', 'white', 0.3) : 'gold', s[0] - 7, s[1] - 3.2 * (j + 1), 14, 3.2, 1.4); }); }, foot, px, { key: 'safe' });
					/* the door on its hinge, at the left: its face until it stands edge on, and then its back */
					var leaf1 = function (s) { return function (f) { f.group('translate(-36 0)', function () { f.rect('tone-deep', 0, -84, 72, 67, 6); f.rect('tone-wash', 3, -81, 66, 61, 4); f.oval('tone-deep', 36, -50.5, 25); if (s) { f.oval(null, 36, -50.5, 20.5, 20.5, 'gold', 6.5); f.line('white', 'M36 -50.5V-64M36 -50.5L46 -44.5M36 -50.5L26 -44.5', 4.4); f.oval('gold', 36, -50.5, 4.6); } else { f.oval('tone', 36, -50.5, 19); f.line('tone-pale', 'M60 -72V-29M12 -72V-29', 4); } }); }; }, edge = [foot[0], foot[1], foot[2]], front = turn > 0, qd = picture(front ? 'door' : 'back', leaf1(front)), w = Math.abs(turn) < 0.05 ? 0.05 : turn; qd.on = true; put(qd, qd.g, 'transform', 'translate(' + (see(edge).x - 36 * px).toFixed(1) + ' ' + see(edge).y.toFixed(1) + ') scale(' + (px * w).toFixed(4) + ' ' + (px * (1 + 0.07 * Math.sin(open * 1.85))).toFixed(4) + ') translate(36 0)'); put(qd, qd.g, 'opacity', d.dim.safe ? mix(1, 0.34, d.dim.safe).toFixed(2) : null);
				}
				thing(see(heap).d, function () {
					drum(0.96, 0.96, 0.2, 0.28, 24, C.stone, null, at2, C.stone); drum(0.86, 0.86, 0.28, F.FT, 24, C.line, null, at2, C.line); var y = F.FT, bh = P.at[0] - F.FT, top; function side(y0, y1, col, face0, key, alpha) { a = { key: key, alpha: alpha }; drum(r, r, y0, y1, 18, col, a, at2, face0); }
					if (bare) { side(y, y + F.H * 0.9, c0, C.wash, 'paid'); top = y + F.H * 0.9; } else { for (i = 0; i < F.coins; i++) side(y + i * bh / F.coins, y + (i + 1) * bh / F.coins - 0.012, i % 2 ? blend(c0, rim, 0.4) : c0, c0, 'paid'); top = P.at[0]; for (i = 0; i < P.count; i++) { var f = clamp(x - i, 0, 1), e = clamp((f - 0.12) / 0.8, 0, 1), up = (1 - e * e) * 2.1; if (f <= 0.12) { line(round(r, P.at[i + 1], 24, 0, at2), st.night ? C.gold : C.roof, 0.03, { shut: true, key: 'ghost' }); continue; } side(P.at[i] + up, P.at[i + 1] + up - 0.006, i % 2 ? deepg : blend(deepg, gold, 0.5), gold, 'c' + i); } }
				});
			},
			account: function (x) {
				var foot = hub(F.AT), p = see(foot), k = P.k(x, d), px = p.k * F.H * k / 72, s = P.share(x, d), lv = 72 * (1 - s), has = s > 0.0005, n = P.holds || undefined, wide = 1.16; floor(3.34, blend(C.wash, C.sand, 0.34)); thing(-69, function () { shadow([foot[0], 0.21, foot[2]], 2 * k, 0.9); });
				stand('hall', function (f) { window.Things.of(F.type, 'b').flat(f, { n: n, up: 0 }); }, foot, px, { key: 'gold', to: has ? lv : undefined, wide: wide }); if (has) stand('risen', function (f) { window.Things.of(F.type, 'b').flat(f, { n: n, up: 1 }); }, foot, px, { key: 'green', from: lv, wide: wide });
				[[-3.0, 1.35, 1], [3.05, 1.15, 1], [-2.7, -1.75, 1.25], [2.6, -2.0, 1.25], [0.2, -3.1, 1.25]].forEach(function (q) { tub([q[0], 0.2, q[1]], q[2], 1.15); }); [-1, 1].forEach(function (q) { lamp([q * 1.5, 0.2, 2.92], 1.15); });
				[[-2.3, 2.15, C.gold], [-1.8, 2.6, c('leaf')]].forEach(function (q) { var v = hub([q[0], 0.2, q[1]]); thing(see(v).d, function () { cutout(v, 1, 1, [[-0.18, 0], [0, 0.03], [0.18, 0]].map(function (b) { return [q[2], 'o', b[0], 0.34 + b[1], 0.11]; }).concat([[C.wall, r4(-0.28, 0, 0.56, 0.3)], [C.sand, r4(-0.28, 0.12, 0.56, 0.05)]])); }); });
				var v = hub([2.25, 0.2, 2.15]); thing(see(v).d, function () { cutout(v, 0.95, 1, [-0.36, -0.14, 0.08, 0.3].map(function (b, i) { return [i % 2 ? c('leaf') : C.gold, 'o', b, 0.72, 0.13]; }).concat([[C.roof, r4(-0.5, 0.34, 1, 0.28)], [C.wall, r4(-0.55, 0.58, 1.1, 0.08)], [C.wall, [[0.5, 0.48], [1.02, 0.66], [1.02, 0.72], [0.5, 0.56]]], [C.line, 'o', -0.22, 0.26, 0.26], [C.wash, 'o', -0.22, 0.26, 0.17], [C.line, 'o', -0.22, 0.26, 0.06]])); });
			},
			savings: function () {
				var foot = hub(F.AT), p = see(foot), px = p.k * 2.3 * F.K / 99, e = d.drop === undefined ? 1 : d.drop, f = clamp(e / 0.62, 0, 1), hop = e > 0.62 ? Math.sin((e - 0.62) / 0.38 * PI) * 4 : 0; floor(3.34, blend(C.wash, C.pale, 0.24)); thing(-69, function () { shadow([foot[0], 0.21, foot[2]], 2.3, 1.1); });
				/* the coin over the door is laid in a leaf of its own, so that it can come down into its place */
				var q = stand('bank', function (f, me) { me.coin = []; var pen = Object.create(f), last = false; pen.oval = function (a, cx, cy, rx) { var it = arguments; if (Math.abs(cx) > 2 || Math.abs(cy + 81) > 3 || rx < 6) { last = false; return f.oval.apply(f, it); } last = true; me.coin.push(f.group('translate(0 0)', function () { f.oval.apply(f, it); })); }; pen.line = function () { var it = arguments; if (!last) return f.line.apply(f, it); last = false; me.coin.push(f.group('translate(0 0)', function () { f.line.apply(f, it); })); }; window.Things.of(F.type).flat(pen, F.o); }, foot, px, { key: 'bank' });
				q.coin.forEach(function (n) { n.setAttribute('transform', 'translate(0 ' + (-(1 - f * f) * 62 - hop).toFixed(2) + ')'); });
				[-1, 1].forEach(function (s) { lamp([s * 1.28, 0.2, 2.72], 1.25); tub([s * 3.02, 0.2, 0.75], 1.25, 1.3); tub([s * 2.55, 0.2, -2.05], 1.5, 1.4); }); var v = hub([2.35, 0.2, 2]); thing(see(v).d, function () { cutout(v, 1, 1, [[C.line, r4(-0.27, 0, 0.54, 0.08)], [c('c1'), r4(-0.22, 0.08, 0.44, 0.84)], [c('c1', 'deep'), r4(-0.26, 0.9, 0.52, 0.07)], [c('c1'), [[-0.23, 0.97], [0.23, 0.97], [0.16, 1.08], [0, 1.12], [-0.16, 1.08]]], [C.ink, r4(-0.13, 0.74, 0.26, 0.05)], [C.wall, r4(-0.1, 0.48, 0.2, 0.16)]]); });
			}
		}, scene = tale.kind === 'home' ? DRAW.home : tale.kind === 'deposit' ? DRAW.deposit : tale.kind === 'account' ? DRAW.account : DRAW.savings;

		/* ---------- a frame ---------- */
		function set(n, k, v) { if (n[k] === v) return; n[k] = v; if (v === null) n.e.removeAttribute(k); else n.e.setAttribute(k, v); }
		function Leaf(g) { var pool = [], used = 0; return { begin: function () { used = 0; }, lay: function (f) { var n = pool[used]; if (!n) { n = pool[used] = { e: document.createElementNS(NS, 'path') }; n.e.setAttribute('stroke-linejoin', 'round'); n.e.setAttribute('stroke-linecap', 'round'); g.appendChild(n.e); } used++; set(n, 'd', f.d); set(n, 'fill', f.fill || 'none'); /* a hair of its own colour closes the seam between two faces */ set(n, 'stroke', f.line || (f.alpha === undefined || f.alpha === 1 ? f.fill : 'none')); set(n, 'stroke-width', f.line ? f.wide.toFixed(2) : '0.7'); set(n, 'opacity', f.alpha === undefined || f.alpha === 1 ? null : String(f.alpha)); }, end: function () { for (var i = used; i < pool.length; i++) set(pool[i], 'd', null); return used; } }; }
		var under = Leaf(leaf), over = Leaf(top0);
		function draw() {
			if (!C) { paints(); Object.keys(pics).forEach(function (k) { pics[k].redo(); pics[k].full = undefined; }); } see = d.lens(); things = []; hits = []; pictures = []; var hour = d.sun(), az = -0.75 + hour * 1.35, el = 0.95 - Math.abs(hour) * 0.35, x = d.x; sun = [Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)]; tint = st.night ? [0.5, 0.58, 0.98] : [1, mix(1, 0.93, Math.max(0, hour)), mix(1, 0.82, Math.max(0, hour))];
			Object.keys(pics).forEach(function (k) { pics[k].on = false; }); island(-x * tale.step); plot(); if (tale.turns) { ring(); marks(); } scene(x); things.sort(function (a, b) { return a.z - b.z; }); Object.keys(pics).forEach(function (k) { var q = pics[k]; if (q.shown !== q.on) { q.shown = q.on; q.g.style.display = q.on ? '' : 'none'; } });
			var z = see(hub(F.AT || F.SAFE)).d; under.begin(); over.begin(); things.forEach(function (t) { var to = t.z <= z ? under : over; t.l.forEach(function (f) { to.lay(f); if (f.q && f.key !== 'body') hits.push(f); }); }); w.drawn = { faces: under.end() + over.end(), frames: ++frames, solid: false };
		}
		function inside(q, x, y) { var k = false, i, j; for (i = 0, j = q.length - 1; i < q.length; j = i++) if (q[i].y > y !== q[j].y > y && x < (q[j].x - q[i].x) * (y - q[i].y) / (q[j].y - q[i].y) + q[i].x) k = !k; return k; }
		function pick(x, y) {
			var i, k = null, i0 = Math.round(d.x), id; for (i = hits.length - 1; i >= 0; i--) if (inside(hits[i].q, x, y)) { k = hits[i].key; break; } for (i = pictures.length - 1; i >= 0 && !k; i--) { var b = pictures[i]; if (x > b.l && x < b.r && y > b.t && y < b.b) k = b.key; } if (!k) return null;
			id = { owed: 'owed', own: P.share && P.share(d.x, d) > 0.004 ? 'own' : 'whole', paid: 'in', safe: 'gate', gold: 'in', green: 'grew', bank: 'whole' }[k] || (/^c\d+$/.test(k) ? 'i' + k.slice(1) : null); return KIT.part(tale, id, i0);
		}
		unhand = d.finger(svg); w.go = d.go; w.aim = d.aim; w.at = d.at; w.foot = d.foot; w.change = d.change; w.shine = d.shine; w.arrive = d.arrive; w.fall = d.fall; w.sun = d.sun; w.pos = function () { return d.x; }; w.to = function () { return d.to; }; w.again = function () { C = null; d.wake(); }; w.free = function () { d.free(); if (unhand) unhand(); svg.remove(); };
		d.wake(); return w;
	};
})();
