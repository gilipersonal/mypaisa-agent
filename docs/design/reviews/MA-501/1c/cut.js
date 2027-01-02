/* MA-501, option 1c, Cut open: the asset is a piece of land, and the cut in it shows what its money is made of.
   var c = Cut({ host, record, story, night, calm, group })     fills the host; the ground is clear, the page draws the sky. Where there is no 3D, 1c/flat.js draws the same cut with the same words
   c.layers [{ id, say, tone, v, from, to, m, done, owed, paint }]    from the ground up; paint is the colour the layer is drawn in, for a swatch
   c.group('parts'|'years'|'all', ms) -> promise, c.by      how finely it is cut
   c.open(ms) c.close(ms) c.arrive(ms) -> promise           the front is taken off, or put back; arrive is large and shut, then in its place and open
   c.lift(id | null, ms) -> promise, c.lifted               one layer drawn out like a drawer, and what stands on it rises
   c.light([ids] | null)   c.look(angle, ms), c.turn   c.near(id | 'thing' | null, ms)
   c.at(id) -> { x, y, top, bottom, side, left, right } px in the host: the layer's right edge (left: { x, top, bottom } is its left one). 'thing', 'zero' and 'top' are places too
   c.scale(v) -> px of height for an amount (null while amounts are hidden)
   c.what(v | null, ms)    What if: the land rises or falls to v and today's height stays as a line; for a deposit, what is still to come ends at v
   c.fit({ top, right, bottom, left })  c.night(on)  c.hide(on)  c.free()  c.ready (a promise: drawn once)
   c.on('layer', id => )   the hand went to a layer (null: put back); it has been lifted already, and lifting it again does nothing      c.on('thing')  the thing was pressed
   c.on('move')            it came to rest       c.on('frame')  it was drawn: put the labels again
   Every layer is as thick as its amount, from zero, all on one scale. */
(function () {
	'use strict';
	var HERE = document.currentScript.src, PI = Math.PI, TAU = PI * 2, THREE = null, coming = null;

	/* ================= what the money is made of, from the record alone ================= */
	function num(s) { return s == null ? 0 : typeof s === 'number' ? s : +String(s).replace(/[^\d.]/g, ''); }
	var MON = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
	function month(s) { if (!s) return null; var a = /^(\d{4})-(\d\d)/.exec(s), b = /([A-Za-z]{3})[a-z]* (\d{4})/.exec(s); return a ? +a[1] * 12 + +a[2] - 1 : b && MON.indexOf(b[1].toLowerCase()) >= 0 ? +b[2] * 12 + MON.indexOf(b[1].toLowerCase()) : null; }
	function sayMonth(m) { var w = MON[m % 12]; return w[0].toUpperCase() + w.slice(1) + ' ' + Math.floor(m / 12); }
	/* which of MA-503's pictures it is, and what is cut: the land under a home, a deposit's own safe, the strongroom under a bank, the store under a market hall */
	var KIND = [[/being built/, 'c1', 'building', 'land'], [/^Property/, 'c1', 'house', 'land'], [/^Flat/, 'c1', 'flat', 'land'], [/^Villa/, 'c1', 'villa', 'land'], [/^Plot|^Land/, 'c1', 'plot', 'land'], [/pension/i, 'c2', 'workplace_pension', 'store'], [/^Savings|^Current/, 'c3', 'savings_account', 'vault'], [/^Cash/, 'c3', 'cash', 'vault'], [/Mutual fund/, 'c4', 'mutual_fund', 'store'], [/^Share/, 'c4', 'share', 'store'], [/Harbour|Invest|ISA/, 'c4', 'investment_account', 'store'], [/Monthly income/i, 'c5', 'mis', 'store'], [/Provident/i, 'c5', 'ppf', 'store'], [/policy/i, 'c5', 'life_policy', 'store'], [/./, 'c5', 'fixed_deposit', 'safe']];
	function kindOf(R) { var k = KIND.filter(function (q) { return q[0].test(R.over || ''); })[0], known = window.TYPES && window.TYPES.get(R.pic), type = known ? known.type : k[2]; return { tone: k[1], type: type, store: k[3], thing: type, country: known ? known.country : /India/.test(R.over || '') ? 'IN' : 'UK', form: known && known.form }; }
	/* an account of several holdings stands as the market hall, whose goods lie in the store under it; any other type as the picture that is shown for it everywhere */
	function look(type) { var all = type === 'investment_account' ? window.Things.variants(type) : []; return all.filter(function (id) { return /^A market hall/.test(window.Things.of(type, id).say); })[0]; }
	/* how the record stands, for the picture on it: the same facts its picture on the Assets islands is drawn from. With amounts hidden no share of anything is told */
	function facts(R, kind, hid) {
		var o = { country: kind.country, form: kind.form, hidden: !!hid, id: R.pic, t: 1 }, now = num(R.value), put = R.app ? payments(R).reduce(function (s, p) { return s + p.v; }, 0) : R.put_in_n || 0, held = ((R.app || {}).sections || []).filter(function (x) { return x.kind === 'inside'; })[0]; if (R.days_in_all) o.full = R.days_gone / R.days_in_all; if (window.Things) o.variant = look(kind.type);
		if (!hid && put > 0 && now > put) o.up = 1 - put / now; if (!hid && held) o.n = held.rows.length; return o;
	}
	/* every payment of an account, oldest first: [{ iso, v }], a withdrawal below zero */
	function payments(R) { var out = []; ((R.app || {}).sections || []).forEach(function (s) { var h = s.payments && s.payments.history; if (h) h.years.forEach(function (y) { y.rows.forEach(function (r) { out.push({ iso: r.edits.day.current, v: (r.way === 'out' ? -1 : 1) * num(r.fig.amount) }); }); }); }); return out.sort(function (a, b) { return a.iso < b.iso ? -1 : 1; }); }
	function layersOf(R, by) {
		var out = [], at = 0, own = kindOf(R).tone, V = R.values, P;
		function add(id, say, tone, v, m, more) { if (v > 0) out.push(Object.assign({ id: id, say: say, tone: tone, v: v, from: at, to: at += v, m: m, done: true, owed: false }, more || {})); }
		if (V && V.length) {
			var last = V[V.length - 1], L = R.loan && by !== 'years' ? num(R.loan.left) : 0;
			if (L) add('owed', 'Still owed', 'c2', L, null, { owed: true });
			if (by === 'years') add('bought', V[0].what === 'Bought' ? 'Bought' : 'Valued', own, V[0].n, month(V[0].iso)); else add('paid', L ? 'Yours of the price' : V[0].what === 'Bought' ? 'What you paid' : 'What it is worth', own, V[0].n - L, month(V[0].iso));
			if (by === 'parts') add('rose', 'Rose since', 'up', last.n - V[0].n, month(last.iso)); else V.slice(1).forEach(function (q, i) { add('v' + (i + 1), 'Rose by ' + sayMonth(month(q.iso)), 'up', q.n - V[i].n, month(q.iso)); });
		} else if (R.quarters) {
			var Q = R.quarters, now = Q.filter(function (q) { return q.done; }), put = R.put_in_n || num(R.put_in); add('in', 'Put in', own, put, month(R.opened));
			if (by === 'parts') { if (now.length) add('had', 'Interest so far', 'up', now[now.length - 1].n - put, month(now[now.length - 1].iso)); add('due', 'Still to come', 'up', Q[Q.length - 1].n - at, month(R.matures), { done: false }); }
			else if (by === 'years') { var y = []; Q.forEach(function (q) { var k = q.iso.slice(0, 4) + (q.done ? '' : '+'), g = y[y.length - 1]; if (!g || g.k !== k) y.push(g = { k: k, v: 0 }); g.v += q.added_n; g.q = q; }); y.forEach(function (g) { add('y' + g.k, 'Interest in ' + g.k.slice(0, 4), 'up', g.v, month(g.q.iso), { done: g.q.done }); }); }
			else Q.forEach(function (q, i) { add('q' + i, 'Interest, ' + q.day.replace(/^\w+ /, ''), 'up', q.added_n, month(q.iso), { done: q.done }); });
		} else if ((P = payments(R)).length) {
			var net = P.reduce(function (s, p) { return s + p.v; }, 0), rose = num(R.value) - net, y0 = {}; if (by === 'parts') add('in', 'Put in', own, net, month(P[P.length - 1].iso));
			else if (by === 'years') { P.forEach(function (p) { var k = p.iso.slice(0, 4); y0[k] = (y0[k] || 0) + p.v; }); Object.keys(y0).sort().forEach(function (k) { add('y' + k, 'Put in, ' + k, own, y0[k], +k * 12 + 11); }); }
			/* what was taken out wears away the newest layers there were on that day */
			else { var S = []; P.forEach(function (p) { if (p.v > 0) S.push({ iso: p.iso, v: p.v }); else { var out2 = -p.v; while (out2 > 0 && S.length) { var t = S[S.length - 1], d = Math.min(t.v, out2); t.v -= d; out2 -= d; if (t.v <= 0) S.pop(); } } }); S.forEach(function (p) { add('p' + p.iso, 'Put in, ' + sayMonth(month(p.iso)), own, p.v, month(p.iso)); }); }
			add('rose', 'Rose', 'up', rose, null);
		} else if (R.put_in_n && num(R.value) > R.put_in_n) { add('in', 'Put in', own, R.put_in_n, month(R.bought || R.opened)); add('rose', 'Rose', 'up', num(R.value) - R.put_in_n, null); }
		else {
			var lent = R.loan ? num(R.loan.left) : 0; if (lent) add('owed', 'Still owed', 'c2', lent, null, { owed: true });
			add('all', own === 'c3' ? 'In the account' : lent ? 'Yours' : 'What it is worth', own, num(R.value) - lent, month(R.as_of || R.valued)); if (R.at_maturity_n && R.at_maturity_n > at) add('due', 'Still to come', 'up', R.at_maturity_n - at, month(R.matures), { done: false });
		}
		return out;
	}

	/* ================= the shape of the land: an outline, and where the knife went ================= */
	var RX = 3.35, RZ = 2.62, CZ = -0.27, KNIFE = 0.95, CORNER = 1.72, SIDEZ = -0.42, CAP = 0.2, HEART = [0, -0.6];
	function edge(a) { var d = 1 + 0.032 * Math.sin(2 * a + 0.8) + 0.026 * Math.sin(3 * a + 2.1) + 0.014 * Math.sin(7 * a + 0.4); return [Math.cos(a) * RX * d, Math.sin(a) * RZ * d + CZ]; }
	function find(a, b, z) { for (var i = 0; i < 40; i++) { var m = (a + b) / 2; if ((edge(m)[1] - z) * (edge(a)[1] - z) > 0) a = m; else b = m; } return a; }
	var aA = find(PI, PI * 0.6, KNIFE), aC = find(-0.6, 0.6, SIDEZ), A = edge(aA), B = [CORNER, KNIFE], C = edge(aC);
	/* the land lies in one soft fold: every layer has the same, so each is as thick everywhere as it should be */
	function fold(x, z) { return 0.055 * Math.sin(x * 1.15 + 0.6) + 0.02 * Math.sin(x * 2.7 + z); }
	var LAND = { what: 'land', A: A, B: B, C: C, fold: fold, W: 7.5, cx: 0, W2: 7.5, cx2: 0, low: 1.95, OUT: [0.16, 1.15], GAP: 0.62, HI: 4.4 };
	function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }
	function mix(a, b, f) { return a + (b - a) * f; }
	function soft(p) { return p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2; }
	function out(p) { return 1 - Math.pow(1 - p, 4); }
	function calmly() { return !!(window.K && window.K.reduced && window.K.reduced()); }

	/* the skin between two rings of any two lengths that go round the same way, seen from above */
	function sewn(o, n, go) { var i = 0, j = 0, N = o.length, M = n.length; while (i < N || j < M) { if (i < N && (j >= M || (i + 1) / N <= (j + 1) / M)) { go(o[i % N], n[j % M], o[(i + 1) % N]); i++; } else { go(o[i % N], n[j % M], n[(j + 1) % M]); j++; } } }
	/* a level top inside a ring: broad facets, no two quite the same shade */
	function level(ring, y, die, go) {
		var N = ring.length, hx = HEART[0] + 0.2, last = ring; [[15, 0.7], [8, 0.38]].forEach(function (q) { var r = [], i; for (i = 0; i < q[0]; i++) { var p = ring[Math.floor((i + die() * 0.6) / q[0] * N) % N], f = q[1] + (die() - 0.5) * 0.12, x = hx + (p[0] - hx) * f, z = HEART[1] + (p[2] - HEART[1]) * f; r.push([x, y(x, z), z]); } sewn(last, r, go); last = r; });
		last.forEach(function (p, i) { go(p, [hx, y(hx, HEART[1]), HEART[1]], last[(i + 1) % last.length]); });
	}

	/* loose triangles with a colour each, poured into one mesh */
	function Heap(T) {
		var p = [], c = [], h = {}, u = new T.Vector3(), v = new T.Vector3();
		h.t = function (a, b, d, ca, cb, cd) { p.push(a[0], a[1], a[2], b[0], b[1], b[2], d[0], d[1], d[2]); cb = cb || ca; cd = cd || ca; c.push(ca.r, ca.g, ca.b, cb.r, cb.g, cb.b, cd.r, cd.g, cd.b); return h; };
		h.mesh = function (skin) { var g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(p), 3)); g.setAttribute('color', new T.BufferAttribute(new Float32Array(c), 3)); g.computeVertexNormals(); var m = new T.Mesh(g, skin); m.castShadow = m.receiveShadow = true; return m; };
		return h;
	}

	/* ================= the colours ================= */
	/* just enough of a colour to mix one where three.js is not there (yet): a swatch in the page, and the flat drawing. It mixes in light, as three does */
	function Mini(x) { if (x !== undefined) this.set(x); }
	Mini.prototype = {
		set: function (x) { if (typeof x !== 'string') return this.copy(x); var q = [1, 3, 5].map(function (i) { var v = parseInt(x.slice(i, i + 2), 16) / 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); this.r = q[0]; this.g = q[1]; this.b = q[2]; return this; },
		copy: function (c) { this.r = c.r; this.g = c.g; this.b = c.b; return this; }, clone: function () { return new Mini(this); }, lerp: function (c, f) { this.r += (c.r - this.r) * f; this.g += (c.g - this.g) * f; this.b += (c.b - this.b) * f; return this; }, multiplyScalar: function (k) { this.r *= k; this.g *= k; this.b *= k; return this; },
		getHexString: function () { return [this.r, this.g, this.b].map(function (v) { v = v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055; return ('0' + Math.round(255 * clamp(v, 0, 1)).toString(16)).slice(-2); }).join(''); }
	};
	function none() {} function plainStuff(night) { return window.Stuff({ Color: Mini, MeshLambertMaterial: none, MeshBasicMaterial: none }, night); }
	/* the colour of each layer: what is owed is the dark rock, what was put in is the kind's own colour, what it grew by is green */
	function dye(P, L) { var own = L.filter(function (l) { return !l.owed && l.tone !== 'up'; }), up = L.filter(function (l) { return l.tone === 'up'; }); return L.map(function (l) { var list = l.owed ? [l] : l.tone === 'up' ? up : own; return P.of(l, list.indexOf(l), list.length); }); }
	function painted(L, tone, night) { if (window.Stuff) { var P = Paints(plainStuff(night), tone); dye(P, L).forEach(function (c, i) { L[i].paint = '#' + c.getHexString(); }); } return L; }
	function Paints(S, tone) {
		var T = S.T, c = S.c, P = {}; function m(a, b, f) { return a.clone().lerp(b, f); }
		P.owed = m(m(c('stone', 'dark'), c('c2', 'dark'), 0.22), c('ink'), S.night ? 0.42 : 0.3); P.own = c(tone); P.ownDeep = m(c(tone), c(tone, 'dark'), 0.5); P.ownLit = tone === 'c4' ? m(c(tone), c('gold'), 0.62) : m(c(tone), c(tone, 'lit'), 0.9);
		P.rise = S.night ? [m(c('c3'), c('gold'), 0.16), m(m(c('c3'), c('gold'), 0.22), c('cream'), 0.3)] : [m(c('leaf'), c('c3'), 0.2), m(m(c('leaf'), c('gold'), 0.06), c('cream'), 0.26)];
		P.turf = c(tone, 'pale'); P.turfLit = c(tone, 'wash'); P.soil = m(c(tone, 'deep'), c('ink'), 0.12); P.rock = c(tone); P.rockDark = c(tone, 'dark'); P.water = c('water');
		P.of = function (l, i, n) { return l.owed ? P.owed : l.tone === 'up' ? m(P.rise[0], P.rise[1], n > 1 ? i / (n - 1) : 0.4) : n > 1 ? m(P.ownDeep, P.ownLit, n > 8 ? (i % 2 ? 0.2 : 0.62) + 0.3 * i / n : i / (n - 1)) : tone === 'c4' ? m(P.own, P.ownLit, 0.42) : m(P.own, P.ownDeep, 0.12); };
		P.mix = m; return P;
	}

	/* ================= the parts ================= */
	/* one ring round the land at a height: the rim from the left end of the cut round the back to its right end, then the cut itself from right to left */
	function outline(die, scale, nBack, main, side) {
		var pts = [], i; for (i = 0; i <= nBack; i++) { var a = mix(aA, aC + TAU, i / nBack), e = edge(a); pts.push({ x: e[0], z: e[1], in: false, u: i / nBack }); }
		for (i = 1; i < side; i++) pts.push({ x: mix(C[0], B[0], i / side), z: mix(C[1], B[1], i / side), in: true, n: [0.66, 0.75] }); pts.push({ x: B[0], z: B[1], in: true, n: [0.4, 0.92], corner: true });
		for (i = 1; i < main; i++) pts.push({ x: mix(B[0], A[0], (i + (die() - 0.5) * 0.4) / main), z: KNIFE, in: true, n: [0, 1] });
		pts.forEach(function (p) { p.x = HEART[0] + (p.x - HEART[0]) * scale; p.z = HEART[1] + (p.z - HEART[1]) * scale; }); return pts;
	}
	/* a layer t thick, its foot at y = 0. look: { face: [colours], crust: [colours], rough, bands } */
	function slab(S, h, t, look, die, scale, coarse) {
		var T = S.T, thin = t < 0.16, nBack = coarse ? 14 : 20, main = coarse ? 9 : thin ? 11 : 12, side = coarse ? 3 : thin ? 4 : 5, ring = outline(die, scale, nBack, main, side), N = ring.length, rows = [], band = {}, i, j, one = new T.Color();
		if (thin) rows = [0, 1]; else {
			var m = Math.max(1, Math.round(t / 0.42)), bed = (look.deep || 0) / t, rim = Math.min(0.045, t * 0.16) / t; rows = [0];
			for (i = 1; i < m; i++) { var at = (i + (die() - 0.5) * 0.4) / m; var here = bed && (m < 5 || i % Math.ceil(m / 4) === 0); if (here) band[rows.length] = 'bed'; rows.push(at); if (here) rows.push(at + bed); }
			band[rows.length] = 'rim'; rows.push(1 - rim, 1);
		}
		function shade(col, v, k) { return one.copy(col).multiplyScalar(k * mix(0.86, 1.1, v)).clone(); }
		var grid = rows.map(function (v, r) {
			var inner = r > 0 && r < rows.length - 1, tight = band[r] || band[r - 1]; return ring.map(function (p, q) {
				var x = p.x, z = p.z, y = v * t, end = !p.in || q === 0 || q === nBack; if (p.in && !p.corner) { var d = (die() - 0.35) * look.rough * (thin ? 0.4 : 1); x += p.n[0] * d; z += p.n[1] * d; if (inner && !tight) { x += (die() - 0.5) * 0.2; y += (die() - 0.5) * 0.16 * Math.min(1, t); } }
				if (!p.in && q > 0 && q < nBack) { var e = 1 + (die() - 0.5) * (thin ? 0.02 : 0.05); x *= e; z = HEART[1] + (z - HEART[1]) * e; if (inner && !tight) y += (die() - 0.5) * 0.14; } if (end && inner) y = v * t;
				return [x, y + fold(p.x, p.z), z];
			});
		});
		for (j = 0; j < rows.length - 1; j++) for (i = 0; i < N; i++) {
			var i1 = (i + 1) % N, cut = ring[i].in || (ring[i1].in && i >= nBack), lo = grid[j], up = grid[j + 1], pick = band[j] ? (cut ? look[band[j]] : look.crust) : cut ? look.face : look.crust, a = pick[Math.floor(die() * pick.length)], b = pick[Math.floor(die() * pick.length)], ka = 1 + (die() - 0.5) * look.vary, kb = 1 + (die() - 0.5) * look.vary, v0 = rows[j], v1 = rows[j + 1];
			if ((i + j) % 2) { h.t(up[i], up[i1], lo[i], shade(a, v1, ka), shade(a, v1, ka), shade(a, v0, ka)); h.t(lo[i], up[i1], lo[i1], shade(b, v0, kb), shade(b, v1, kb), shade(b, v0, kb)); }
			else { h.t(up[i], up[i1], lo[i1], shade(a, v1, ka), shade(a, v1, ka), shade(a, v0, ka)); h.t(up[i], lo[i1], lo[i], shade(b, v1, kb), shade(b, v0, kb), shade(b, v0, kb)); }
		}
		/* its top, seen when it is drawn out */
		level(grid[grid.length - 1], function (x, z) { return t + fold(x, z); }, die, function (a, b, d) { var c = look.top[Math.floor(die() * look.top.length)]; h.t(a, b, d, one.copy(c).multiplyScalar(1 + (die() - 0.5) * 0.06).clone()); });
		return { ring: ring, grid: grid };
	}

	/* what lies in a layer, half out of the cut: boulders in the dark rock, pale stones in the bought land, buds in what grew. None in a layer too thin to hold one */
	function buried(S, b, l, look, die, P) {
		var T = S.T, i, n = l.owed ? 13 : l.tone === 'up' ? 6 : 8, t = l.t; if (t < 0.34) return;
		for (i = 0; i < n; i++) {
			var side = i >= n - 2, u = side ? 0.3 + die() * 0.45 : (i + 0.25 + die() * 0.5) / (n - 2), r = l.owed ? 0.07 + Math.pow(die(), 2) * 0.27 : l.tone === 'up' ? 0.045 + die() * 0.03 : 0.05 + die() * 0.075; r = Math.min(r, t * 0.3);
			var x = side ? mix(B[0], C[0], u) : mix(A[0] + 0.25, B[0] - 0.15, u), z = side ? mix(B[1], C[1], u) : KNIFE, y = r * 1.1 + 0.05 + die() * (t - r * 2.2 - 0.14); var col = l.owed ? [P.mix(look.col, S.c('stone'), 0.5), P.mix(look.col, S.c('stone', 'lit'), 0.35), P.mix(look.col, S.c('ink'), 0.45)][i % 3] : l.tone === 'up' ? P.mix(look.col, S.c('cream'), 0.55) : [P.mix(look.col, P.turf, 0.62), P.mix(look.col, P.turf, 0.4)][i % 2];
			b.add(l.owed ? new T.DodecahedronGeometry(1, 0) : new T.IcosahedronGeometry(1, 0), { at: [x, y + fold(x, z), z], turn: [die() * 0.7, side ? 0.72 : 0, die() * 3], scale: [r * (1.1 + die() * 0.5), r * (0.75 + die() * 0.3), r * 0.55 + 0.05], col: P.mix(col, look.col, 0.2), top: col, rough: 0.07 });
		}
	}

	/* thin bars along a line of corners: the outline of what has not happened yet */
	function wire(S, b, pts, w, col, shut) { for (var i = 0; i < pts.length - (shut ? 0 : 1); i++) { var p = pts[i], q = pts[(i + 1) % pts.length], dx = q[0] - p[0], dy = q[1] - p[1], dz = q[2] - p[2], L = Math.hypot(dx, dy, dz); if (L < 0.01) continue; var v = new S.T.Vector3(dx, dy, dz).normalize(), E = new S.T.Euler().setFromQuaternion(new S.T.Quaternion().setFromUnitVectors(new S.T.Vector3(0, 1, 0), v)); b.box(w, L + w * 0.6, w, { at: p, turn: [E.x, E.y, E.z], col: col }); } }

	/* the rock it all stands on: below zero, so it is no money. The knife stopped here and left a floor */
	function base(S, P, tone, die) {
		var T = S.T, h = Heap(T), g = new T.Group(), b = S.build(), i, j, N = 22, F = [[1.005, 0], [1.02, -0.2], [0.96, -0.52], [0.8, -0.92], [0.56, -1.3], [0.27, -1.68]], one = new T.Color(), root = [0.25, 0.2];
		var rings = F.map(function (f, r) { var out2 = []; for (i = 0; i < N; i++) { var a = (i + (r ? (die() - 0.5) * 0.4 : 0)) / N * TAU, e = edge(a), k = f[0] * (1 + (r ? (die() - 0.5) * (0.05 + r * 0.03) : 0)), d = Math.pow(r / 5, 1.6), y = f[1] + (r ? (die() - 0.5) * 0.2 : 0); out2.push([e[0] * k + root[0] * d, y + (r ? 0 : fold(e[0], e[1]) - 0.012), (e[1] - CZ) * k + CZ + root[1] * d]); } return out2; });
		var pale = P.mix(P.rock, S.c(tone, 'lit'), 0.75), pick = [P.rock, P.mix(P.rock, pale, 0.35), P.mix(P.rock, P.rockDark, 0.4)];
		for (j = 0; j < rings.length - 1; j++) for (i = 0; i < N; i++) { var i1 = (i + 1) % N, c1 = one.copy(j === 0 ? pale : pick[Math.floor(die() * 3)]).lerp(P.rockDark, j * 0.07).multiplyScalar(0.95 + die() * 0.1).clone(), c2 = one.copy(j === 0 ? pale : pick[Math.floor(die() * 3)]).lerp(P.rockDark, j * 0.07).multiplyScalar(0.95 + die() * 0.1).clone(); h.t(rings[j][i], rings[j][i1], rings[j + 1][i], c1).t(rings[j + 1][i], rings[j][i1], rings[j + 1][i1], c2); }
		var last = rings[rings.length - 1], tip = [root[0] * 1.3, -2.0, root[1] * 1.3]; for (i = 0; i < N; i++) h.t(last[i], last[(i + 1) % N], tip, one.copy(P.rockDark).multiplyScalar(0.9 + die() * 0.2).clone());
		/* the floor */
		var floor = [P.mix(P.turf, P.turfLit, 0.3), P.mix(P.turf, P.rock, 0.12), P.turf]; level(rings[0], function (x, z) { return fold(x, z) - 0.012; }, die, function (a, b2, d) { h.t(a, b2, d, floor[Math.floor(die() * 3)]); });
		g.add(h.mesh(S.skins[0]));
		/* crumbs the knife left */
		for (i = 0; i < 13; i++) { var x = mix(-2.5, 2.6, die()), z = KNIFE + 0.28 + die() * 0.75, s = 0.035 + die() * 0.07; if (Math.hypot(x / RX, (z - CZ) / RZ) > 0.9) continue; b.add(new T.IcosahedronGeometry(s, 0), { at: [x, fold(x, z) + s * 0.4, z], turn: [die() * 3, die() * 3, 0], scale: [1.2, 0.8, 1], col: i % 3 ? S.c(tone, 'lit') : P.mix(P.rock, pale, 0.4), rough: 0.05 }); }
		/* roots and loose pieces under it, as under every island */
		for (i = 0; i < 6; i++) { var ra = (i + 0.4 + die() * 0.4) / 6 * TAU, e2 = edge(ra), at = [e2[0] * 0.93, -0.3, e2[1] * 0.93], len = 0.55 + die() * 0.75, pts = []; for (j = 0; j <= 4; j++) pts.push([at[0] + Math.sin(j * 1.1 + i) * 0.06, at[1] - len * j / 4, at[2] + Math.cos(j * 1.3 + i) * 0.05]); wire(S, b, pts, 0.035, P.rockDark); }
		for (i = 0; i < 5; i++) { var la = i * 1.33 + 0.5, lr = 1.1 + die() * 1.5; b.add(new T.IcosahedronGeometry(0.09 + die() * 0.11, 0), { at: [Math.cos(la) * lr, -1.45 - die() * 0.45 + lr * 0.28, Math.sin(la) * lr * 0.7], turn: [die() * 3, die() * 3, 0], scale: [1.25, 0.95, 0.8], col: i % 2 ? P.rock : S.c(tone, 'deep'), rough: 0.08 }); }
		g.add(b.done('rock')); return g;
	}

	/* the turf on top: flat for the thing to stand on; where the knife went, a clean line of grass and one of soil */
	function turf(S, P, tone, die) {
		var T = S.T, h = Heap(T), g = new T.Group(), b = S.build(), ring = outline(die, 1.004, 26, 12, 5), N = ring.length, nb = 26, i, j, one = new T.Color(), y = CAP;
		var up = ring.map(function (p) { return [p.x, y, p.z]; }), mid = ring.map(function (p) { return [p.x * 1.004, y - 0.09 - (p.in ? (die() - 0.5) * 0.03 : 0), HEART[1] + (p.z - HEART[1]) * 1.004]; }), low = ring.map(function (p) { return [p.x, fold(p.x, p.z), p.z]; });
		var grass = P.mix(P.turf, P.turfLit, 0.45), side = P.mix(P.turf, S.c(tone, 'lit'), 0.55);
		for (i = 0; i < N; i++) { var n = (i + 1) % N, k = 0.97 + die() * 0.06, c1 = one.copy(side).multiplyScalar(k).clone(), c2 = one.copy(P.soil).multiplyScalar(0.92 + die() * 0.18).clone(); h.t(up[i], up[n], mid[i], c1).t(mid[i], up[n], mid[n], c1).t(mid[i], mid[n], low[i], c2).t(low[i], mid[n], low[n], c2); }
		/* the lip: tongues of turf over the rim, none over the cut */
		for (i = 0; i < nb; i++) { var p = ring[i], q = ring[i + 1], mx = mix(p.x, q.x, 0.3 + die() * 0.4) * 1.03, mz = HEART[1] + (mix(p.z, q.z, 0.5) - HEART[1]) * 1.03, L = 0.16 + Math.pow(die(), 2) * 0.42, a = [p.x * 1.012, y, HEART[1] + (p.z - HEART[1]) * 1.012], d = [q.x * 1.012, y, HEART[1] + (q.z - HEART[1]) * 1.012], a2 = [a[0], y - 0.14, a[2]], d2 = [d[0], y - 0.14, d[2]], c3 = one.copy(side).multiplyScalar(0.94 + die() * 0.1).clone(); h.t(a, d, a2, c3).t(a2, d, d2, c3).t(a2, d2, [mx, y - 0.14 - L, mz], c3); }
		var shades = [grass, P.mix(grass, P.turf, 0.6), P.mix(grass, P.turfLit, 0.4)]; level(up, function () { return y; }, die, function (a, b2, d) { h.t(a, b2, d, shades[Math.floor(die() * 3)]); });
		/* small roots that come out of the soil in the cut */
		for (i = 0; i < 9; i++) { var x = mix(A[0] + 0.3, B[0] - 0.2, (i + die()) / 9), len = 0.1 + die() * 0.26, pts = []; for (j = 0; j <= 3; j++) pts.push([x + Math.sin(j * 1.4 + i * 2) * 0.035, fold(x, KNIFE) + 0.04 - len * j / 3, KNIFE + 0.045]); wire(S, b, pts, 0.02, P.soil); }
		for (i = 0; i < 16; i++) { var ta = mix(aA + 0.1, aC + TAU - 0.1, i / 15), te = edge(ta), tx = te[0] * 0.93, tz = HEART[1] + (te[1] - HEART[1]) * 0.93; for (j = 0; j < 3; j++) b.drum(0.028, 0, 0.12 + die() * 0.1, { sides: 3, at: [tx + (j - 1) * 0.045, y - 0.02, tz], turn: [(die() - 0.5) * 0.5, die() * 3, (1 - j) * 0.38], col: S.c(tone, 'base'), top: S.c(tone, 'lit') }); }
		g.add(h.mesh(S.skins[0]), b.done('turf')); return g;
	}

	/* what the front was before the knife: the same land, whole */
	function front(S, P, tone, die, H, ls, k, skin) {
		var T = S.T, h = Heap(T), n = 19, i, j, one = new T.Color(), arc = []; for (i = 0; i <= n; i++) { var e = edge(mix(aC, aA, i / n)); arc.push(e); }
		var cuts = [0]; ls.forEach(function (l) { if (l.t > 0.3) { var m = Math.max(1, Math.round(l.t / 0.5)); for (j = 1; j <= m; j++) cuts.push(l.y + l.t * j / m); } else cuts.push(l.y + l.t); }); cuts.push(H + CAP);
		var rows = cuts.map(function (y, r) { return arc.map(function (e, q) { var f = r && r < cuts.length - 1 && q && q < n ? 1 + (die() - 0.5) * 0.045 : 1; return [e[0] * f, y + (r < cuts.length - 1 ? fold(e[0], e[1]) : 0), HEART[1] + (e[1] - HEART[1]) * f]; }); });
		for (j = 0; j < rows.length - 1; j++) for (i = 0; i < n; i++) { var y = (cuts[j] + cuts[j + 1]) / 2, l = ls.filter(function (q) { return y >= q.y && y <= q.y + q.t; })[0], c = j === rows.length - 2 ? P.soil : l ? l.crust[Math.floor(die() * l.crust.length)] : P.rock, a = one.copy(c).multiplyScalar(0.93 + die() * 0.14).clone(), b = one.copy(c).multiplyScalar(0.93 + die() * 0.14).clone(); h.t(rows[j + 1][i], rows[j + 1][i + 1], rows[j][i], a).t(rows[j][i], rows[j + 1][i + 1], rows[j][i + 1], b); }
		var side = P.mix(P.turf, S.c(tone, 'lit'), 0.55), top = P.mix(P.turf, P.turfLit, 0.45), Y = H + CAP; for (i = 0; i < n; i++) { var p = arc[i], q = arc[i + 1], w = 1.03, a1 = [p[0] * w, Y, HEART[1] + (p[1] - HEART[1]) * w], d1 = [q[0] * w, Y, HEART[1] + (q[1] - HEART[1]) * w], cut2 = 0.25 + die() * 0.5, long = die() > 0.62 ? 0.3 + die() * 0.3 : 0.04 + die() * 0.12, dip = Y - 0.17, c3 = one.copy(side).multiplyScalar(0.95 + die() * 0.1).clone(); h.t(a1, d1, [a1[0], dip, a1[2]], c3).t([a1[0], dip, a1[2]], d1, [d1[0], dip, d1[2]], c3).t([a1[0], dip, a1[2]], [d1[0], dip, d1[2]], [mix(a1[0], d1[0], cut2), dip - long, mix(a1[2], d1[2], cut2)], c3); h.t(a1, [B[0], Y, B[1]], d1, one.copy(top).multiplyScalar(0.98 + die() * 0.04).clone()); }
		var m2 = h.mesh(skin); return m2;
	}

	/* ================= what stands on it: its own thing from the Assets islands ================= */
	function tidy(node) { node.traverse(function (m) { if (m.geometry) m.geometry.dispose(); }); }
	function crown(S, b, x, z, h, tone, die, y) { b.drum(h * 0.05, h * 0.035, h * 0.5, { at: [x, y || 0, z], sides: 5, col: S.c(tone, 'dark') }); [[0, 0.62, 0, 0.3], [0.13, 0.5, 0.06, 0.2], [-0.13, 0.54, -0.04, 0.19]].forEach(function (q) { b.ball(h * q[3], { at: [x + q[0] * h, (y || 0) + q[1] * h, z + q[2] * h], turn: [die() * 3, die() * 6, 0], scale: [1, 0.92, 1], col: S.c(tone, 'deep'), top: S.c(tone, 'lit').lerp(S.c(tone, 'pale'), 0.22), rough: 0.05 }); }); }
	function bush(S, b, x, z, r, tone, die) { b.ball(r, { at: [x, r * 0.55, z], turn: [die(), die() * 6, 0], scale: [1.15, 0.8, 1], col: S.c(tone, 'base'), top: S.c(tone, 'pale'), rough: 0.05 }); }
	/* the thing itself, as MA-503 draws it for its type, so that it is the very one he pressed on the islands */
	function thing(S, R, kind, hid, z) {
		var T = S.T, g = new T.Group(), b = S.build(), die = S.dice('garden'), tone = kind.tone; if (kind.store === 'safe' || !window.Things || !window.Things.of(kind.type)) return g;
		var t = window.Things.draw(S, kind.type, facts(R, kind, hid)), land = kind.store === 'land', k = land ? Math.min(3.75 / t.w, 3.5 / t.h, 2.8 / t.d) : Math.min(4.9 / t.w, 3.9 / t.h, 2.95 / t.d), hold = new T.Group(); hold.add(t.node); hold.scale.setScalar(k);
		if (land) { hold.position.set(-0.42 - (t.x0 + t.x1) / 2 * k, 0, -0.84 - (t.z0 + t.z1) / 2 * k); crown(S, b, 2.2, -1.35, 1.7, tone, die); bush(S, b, 2.45, -0.72, 0.28, tone, die); bush(S, b, -2.6, 0.12, 0.26, tone, die); bush(S, b, 1.72, 0.1, 0.17, tone, die); crown(S, b, -2.5, -1.0, 1.25, tone, die); g.add(b.done('garden')); }
		else hold.position.set((z.x0 - z.wall + z.x1) / 2 - (t.x0 + t.x1) / 2 * k, 0, z.f - 0.42 - t.z1 * k); g.add(hold); return g;
	}

	/* ================= the cut ================= */
	window.Cut = function (o) {
		if (window.K && window.K.flat && window.K.flat() && window.CutFlat) return window.CutFlat(o);
		var host = o.host, R = o.record, kind = kindOf(R), Z = kind.store === 'land' ? LAND : window.Store.shape(kind.store), W = window.Store, calm = o.calm, c = { layers: [], lifted: null, by: o.group || 'parts', turn: 0, real: false, kind: kind }, on = {}, T, S, ren, scene, cam, sun, canvas, dead = false, night = !!o.night, hid = false, made = [], land, G = {}, raf = 0, tweens = {}, pad = { top: 0, right: 0, bottom: 0, left: 0 }, size = { w: 0, h: 0 }, say;
		var REST = -0.34, LENS = 30, st = { yaw: 0, zoom: 1, ty: 0, open: 1, drop: 0, cap: 0, live: null, ty0: 0, big: 0 }, pitch = 0.27, HI = 4.5, unit = 1, lit = null, hover = null, flat = null, drawn = 0; c.ready = new Promise(function (ok) { say = ok; });
		function tell(k, x) { (on[k] || []).forEach(function (f) { f(x); }); } c.on = function (k, f) { (on[k] = on[k] || []).push(f); return c; };
		function quiet() { return calm === undefined ? calmly() : !!(typeof calm === 'function' ? calm() : calm) || calmly(); }

		/* ---- moving: one named move at a time; a new one takes over from where the last had got to ---- */
		function move(key, from, to, ms, go, ease, wait) {
			var was = tweens[key]; if (was) { delete tweens[key]; was.ok(); } if (!ms || quiet()) { go(to); ask(); return Promise.resolve(); }
			return new Promise(function (ok) { tweens[key] = { from: from, to: to, ms: ms, t0: performance.now() + (wait || 0), go: go, ease: ease || out, ok: ok }; ask(); });
		}
		function ask() { if (!raf && !dead) raf = requestAnimationFrame(tick); }
		/* when frames come late it draws fewer pixels while it moves, then a smaller shadow; at rest it is drawn once more, sharp */
		var sharp = 1, slow = 0, late = 0, was = 0;
		function pace(t, moving) {
			var d = t - was; was = moving ? t : 0; if (!moving) { if (sharp < 1) { sharp = 1; measureHost(); return true; } return false; } if (slow && sharp === 1) { sharp = slow > 1 ? 0.55 : 0.75; measureHost(); } if (d > 0 && d < 400) late = Math.max(0, late + (d > 24 ? 1 : -0.5)); else late = 0;
			if (late > 5 && slow < 3) { late = 0; slow++; if (slow < 3) { sharp = slow > 1 ? 0.55 : 0.75; measureHost(); } else if (sun && sun.sun) { sun.sun.shadow.mapSize.set(1024, 1024); if (sun.sun.shadow.map) { sun.sun.shadow.map.dispose(); sun.sun.shadow.map = null; } } } c.slow = slow; return false;
		}
		function tick(t) {
			raf = 0; if (dead) return; var some = false, over = []; pace(t, true);
			Object.keys(tweens).forEach(function (k) { var w = tweens[k], p = clamp((t - w.t0) / w.ms, 0, 1); w.go(mix(w.from, w.to, w.ease(p))); if (p >= 1) { delete tweens[k]; over.push(w.ok); } else some = true; });
			draw(); over.forEach(function (f) { f(); }); if (some) ask(); else { if (over.length) tell('move'); if (pace(t, false) && !raf) draw(); }
		}

		/* ---- the layers as they stand: how high each begins and how thick it is ---- */
		function sum() { var L = c.layers; return L.length ? L[L.length - 1].to : 1; }
		function measure() {
			var L = c.layers, n = L.length; HI = Z === LAND && n === 1 ? 2.7 : Z.HI; unit = HI / sum();
			L.forEach(function (l) { l.y = l.from * unit; l.t = l.v * unit; });
			st.ground = hid ? HI : groundOf(); st.today = st.ground; stand();
		}
		/* where each layer is just now: as recorded, or under a What if, where the land ends at another height. l.at and l.tall are its foot and its thickness */
		function stand() {
			if (hid || !c.layers.length) { st.ground = st.today = HI; st.tops = HI + (st.high || 3.4); return; } var L = c.layers, v = st.live, due = L.filter(function (l) { return !l.done; }), last = L[L.length - 1], base = st.today / unit, f = 1; if (v != null && due.length) f = Math.max(0, (v - base) / (sum() - base));
			L.forEach(function (l) { l.at = l.y; l.tall = l.t; l.k = 1; if (v == null) return; if (due.length) { if (!l.done) { l.at = st.today + (l.y - st.today) * f; l.tall = l.t * f; l.k = Math.max(0.001, f); } return; } l.k = clamp((v - l.from) / l.v, 0, 1); l.tall = l.t * l.k; });
			st.ground = v == null || due.length ? st.today : v * unit; if (v != null && !due.length) { if (v < last.from) { last.at = v * unit; last.tall = (last.from - v) * unit; } else last.tall = (v - last.from) * unit; }
			st.tops = Z.what === 'safe' ? st.today + Math.max(1, f) * (HI - st.today) + Z.high : Math.max(due.length ? st.today + Math.max(1, f) * (HI - st.today) + 0.1 : 0, Math.max(st.ground, st.today) + (st.high || 3.4));
		}
		function groundOf() { var y = 0; c.layers.forEach(function (l) { if (l.done) y = Math.max(y, l.y + l.t); }); return y; }

		/* ---- the eye. Written out here, so that a label knows its place before the first picture is drawn ---- */
		function lens() {
			var w = Math.max(60, size.w - pad.left - pad.right), h = Math.max(60, size.h - pad.top - pad.bottom), cp = Math.cos(pitch), sp = Math.sin(pitch), up = tops() * cp + 1.0 * sp, low = -Z.low * cp - 0.5 * sp, small = w < 330, s = Math.min(w / (small ? Z.W2 : Z.W), h / ((up - low) * 1.03)), z = clamp(st.near || 0, 0, 1), a = REST + st.yaw, edge = (Z.C[0] * Math.cos(a) + Z.C[1] * Math.sin(a)) * s;
			/* nearer, the cut's right edge stays where it was, beside the notes that are tied to it */
			return { s: s * st.zoom, x: pad.left + w / 2 - (small ? Z.cx2 : Z.cx) * s - edge * (st.zoom - 1) * z, y: pad.top + h / 2, ty: mix((up + low) / 2 / cp, st.ty, z) };
		}
		function tops() { return (st.tops === undefined ? HI + 3.4 : st.tops) + raise(made.length); }
		function project(x, y, z) {
			var e = lens(), a = REST + st.yaw, ca = Math.cos(a), sa = Math.sin(a), X = x * ca + z * sa, Z = -x * sa + z * ca, Y = y - e.ty, cp = Math.cos(pitch), sp = Math.sin(pitch), y2 = Y * cp - Z * sp, z2 = Y * sp + Z * cp, k = e.s * LENS / (LENS - z2);
			return { x: e.x + X * k, y: e.y - y2 * k };
		}
		function raise(i) { var y = 0, j; for (j = 0; j < i; j++) y += (made[j] ? made[j].out : 0) * GAP; return y; }
		var GAP = Z.GAP, OUT = Z.OUT;

		c.at = function (id) {
			var L = c.layers, i, l, e, f; if (!size.w) size = { w: host.clientWidth, h: host.clientHeight };
			if (id === 'thing') { e = project(-0.1, st.ground + CAP + raise(L.length) + 1.6, -0.9); f = project(-0.1, st.ground + CAP + raise(L.length) + 3.2, -0.9); return { x: e.x, y: e.y, top: f.y, bottom: project(-0.1, st.ground + CAP, -0.9).y, side: 'top' }; }
			if (id === 'zero' || id === 'top') { e = project(Z.C[0], (id === 'zero' ? 0 : st.ground) + Z.fold(Z.C[0], Z.C[1]), Z.C[1]); f = project(Z.A[0], (id === 'zero' ? 0 : st.ground) + Z.fold(Z.A[0], Z.A[1]), Z.A[1]); return { x: e.x, y: e.y, top: e.y, bottom: e.y, side: 'right', left: { x: f.x, top: f.y, bottom: f.y } }; }
			for (i = 0; i < L.length; i++) if (L[i].id === id) { l = L[i]; break; } if (!l) return null; var m = made[i] || { out: 0 }, d = m.out, up = raise(i), y0 = l.at + up, y1 = l.at + l.tall + up;
			function end(p) { var x = p[0] + OUT[0] * d, z = p[1] + OUT[1] * d, w = Z.fold(p[0], p[1]); return { x: project(x, (y0 + y1) / 2 + w, z).x, top: project(x, y1 + w, z).y, bottom: project(x, y0 + w, z).y }; }
			var r = end(Z.C), a = end(Z.A), b = end(Z.B); return { x: r.x, y: (r.top + r.bottom) / 2, top: r.top, bottom: r.bottom, side: 'right', right: r, left: a, corner: b };
		};
		c.scale = function (v) { if (hid) return null; var a = project(Z.B[0], 0, Z.B[1]), b = project(Z.B[0], v * unit, Z.B[1]); return Math.abs(a.y - b.y); };

		/* ---- making it ---- */
		function lookOf(P, l, i, n, whole) {
			var col = P.of(l, i, n), m = P.mix, k = { vary: 0.09, rough: 0.1 }; k.col = col;
			if (l.owed) { k.face = [col, m(col, S.c('stone'), 0.16), m(col, S.c('ink'), 0.3)]; k.rough = 0.2; k.top = [m(col, S.c('stone'), 0.3), m(col, S.c('stone'), 0.42), m(col, S.c('stone'), 0.16)]; k.rim = [m(col, S.c('stone', 'lit'), 0.42)]; }
			else if (l.tone === 'up') { k.face = [col, m(col, S.c('cream'), 0.1), m(col, S.c('c3'), 0.12)]; k.rough = 0.06; k.vary = 0.06; k.top = [m(col, S.c('cream'), 0.24), m(col, S.c('cream'), 0.14), m(col, S.c('cream'), 0.05)]; k.rim = [m(col, S.c('cream'), 0.5)]; }
			else { k.face = [col, m(col, P.ownLit, 0.18), m(col, P.ownDeep, 0.3)]; k.top = [m(col, P.ownLit, 0.5), m(col, P.turf, 0.34), m(col, P.ownLit, 0.3)]; k.rim = [m(col, P.turf, 0.5)]; k.deep = whole ? 0.05 : 0; k.bed = [m(col, P.rockDark, 0.42), m(col, P.turf, 0.3)]; }
			k.crust = k.face.map(function (f) { return m(f, P.rockDark, l.owed ? 0.24 : 0.2); }); return k;
		}
		function wipe(node) { node.traverse(function (m) { if (m.geometry) m.geometry.dispose(); if (m.material && m.material.mine) m.material.dispose(); }); }
		function build() {
			if (land) { scene.remove(land); wipe(land); } land = new T.Group(); G = {}; made = []; var P = G.P = Paints(S, kind.tone), box; G.top = new T.Group();
			if (Z === LAND) { G.base = base(S, P, kind.tone, S.dice('rock ' + kind.tone)); G.top.add(turf(S, P, kind.tone, S.dice('turf'))); }
			else {
				G.base = W.ground(S, P, Z, S.dice('rock ' + kind.tone), KIT); G.shell = W.shell(S, P, kind.tone, Z, HI, S.dice('walls')); land.add(G.shell.node);
				if (Z.what === 'safe') { G.door = W.door(S, kind.tone, Z, facts(R, kind, hid).full || 0, false); land.add(G.door); } else G.top.add(W.paving(S, P, kind.tone, Z, CAP, S.dice('paving')));
			}
			land.add(G.base); layers(); G.thing = thing(S, R, kind, hid, Z); G.thing.position.y = CAP; G.top.add(G.thing); land.add(G.top);
			land.updateMatrixWorld(true); box = new T.Box3().setFromObject(G.thing); st.high = Z.high && Z.what === 'safe' ? Z.high : box.isEmpty() ? 1 : box.max.y - G.top.position.y; stand(); scene.add(land);
		}
		/* the finer layers that lie inside one, lowest first, each from and to its own height in it */
		function inside(l) { var F = layersOf(R, 'all'); if (F.length > 14) F = layersOf(R, 'years'); F = F.filter(function (f) { return f.from >= l.from - 1 && f.to <= l.to + 1; }); return F.length > 1 ? F.map(function (f) { return [(f.from - l.from) * unit, Math.min(l.t, (f.to - l.from) * unit)]; }) : null; }
		function layers() {
			if (G.layers) { land.remove(G.layers); wipe(G.layers); } G.layers = new T.Group(); land.add(G.layers); made = [];
			var P = G.P, L = c.layers, own = L.filter(function (l) { return !l.owed && l.tone !== 'up'; }), up = L.filter(function (l) { return l.tone === 'up'; }), many = L.length > 14;
			L.forEach(function (l, i) {
				var list = l.owed ? [l] : l.tone === 'up' ? up : own, k = lookOf(P, l, list.indexOf(l), list.length, list.length === 1), g = new T.Group(), skin = S.skins[0].clone(), die = S.dice('layer ' + l.id), m = { l: l, g: g, skin: skin, out: 0, part: 0, look: k }; skin.mine = true;
				if (!l.done) { if (Z === LAND) ghost(l, g, m, P); else { var q = W.due(S, P, Z, l, i === L.length - 1, KIT); g.add(q.node); m.body = q.body; m.pane = q.pane; } }
				else if (Z === LAND) { var h = Heap(T); slab(S, h, l.t, k, die, 1 + (i % 2 ? 0.006 : -0.006), many); var body = h.mesh(skin); body.name = l.id; g.add(body); var bb = S.build(); buried(S, bb, l, k, S.dice('in ' + l.id), P); g.add(W.skinned(bb.done(l.id), skin, l.id)); }
				else g.add(W.skinned(W.pile(S, Z, l, k, die, inside(l), many), skin, l.id));
				if (l.done && S.night && l.tone === 'up') { skin.emissive = k.col.clone(); skin.emissiveIntensity = 0.55; }
				m.crust = k.crust; g.position.y = l.y; G.layers.add(g); made.push(m);
			});
			if (G.more) { land.remove(G.more); wipe(G.more); G.more = null; } if (L.length > 1 && L.every(function (l) { return l.done; })) todayLine(P);
			if (G.front) { land.remove(G.front); wipe(G.front); } var fs = S.skins[0].clone(); fs.transparent = true; fs.mine = true;
			G.front = Z === LAND ? front(S, P, kind.tone, S.dice('front'), st.ground, made.filter(function (m) { return m.l.done; }).map(function (m) { return { y: m.l.y, t: m.l.t, crust: m.crust }; }), 1, fs) : W.front(S, P, kind.tone, Z, Z.what === 'safe' ? HI : st.ground, fs, S.dice('front'), CAP); G.fade = fs; land.add(G.front);
		}
		/* under a What if, the height it has today stays as a line, and the difference is a pane of glass */
		function todayLine(P) {
			G.more = new T.Group(); G.more.visible = false; var ring = Z === LAND ? outline(S.dice('ghost'), 1, 16, 1, 1) : W.ring(Z), b = S.build(), white = P.mix(P.turfLit, S.c('cream'), 0.5), n = ring.length, h = Heap(T); wire(S, b, ring.map(function (p) { return [p.x * 1.004, st.today, p.z * 1.004]; }), 0.05, S.night ? white : S.c('ink'), true);
			var line = b.done('today'); line.traverse(function (x) { if (x.isMesh) { x.castShadow = false; if (S.night) x.material = S.skins[1]; } }); for (var q = 0; q < n; q++) { var a = ring[q], d = ring[(q + 1) % n]; h.t([a.x, 1, a.z], [d.x, 1, d.z], [a.x, 0, a.z], white).t([a.x, 0, a.z], [d.x, 1, d.z], [d.x, 0, d.z], white); }
			var pm = new T.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: S.night ? 0.22 : 0.42, depthWrite: false, side: T.DoubleSide }); pm.mine = true; G.pane = h.mesh(pm); G.pane.castShadow = G.pane.receiveShadow = false; G.more.add(line, G.pane); land.add(G.more);
		}
		/* what is still to come is only an outline: a pane you can see through, and its edges */
		function ghost(l, g, m, P) {
			var b = S.build(), col = P.mix(P.rise[1], S.c('cream'), S.night ? 0.2 : 0.1), dark = S.night ? col : P.mix(P.rise[0], S.c('ink'), 0.15), ring = outline(S.dice('ghost'), 1, 16, 1, 1), pts = ring.map(function (p) { return [p.x, l.t + fold(p.x, p.z), p.z]; }), low = ring.map(function (p) { return [p.x, fold(p.x, p.z), p.z]; }), w = Math.min(0.024, l.t * 0.3), last = l === c.layers[c.layers.length - 1], n = ring.length;
			if (last) wire(S, b, pts, w * 1.3, dark, true); else wire(S, b, pts.slice(16).concat([pts[0]]), w, dark); [0, 16, 17].forEach(function (q) { wire(S, b, [low[q], pts[q]], w * 1.3, dark); }); var e = b.done('edge'); e.traverse(function (x) { if (x.isMesh) { x.castShadow = false; if (S.night) x.material = S.skins[1]; } }); g.add(e);
			var h = Heap(T); for (var i = 16; i < n; i++) { var j = (i + 1) % n; h.t(pts[i], pts[j], low[i], col).t(low[i], pts[j], low[j], col); } var pane = new T.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.22, depthWrite: false }); pane.mine = true; var f = h.mesh(pane); f.castShadow = f.receiveShadow = false; f.name = l.id; g.add(f); m.body = f; m.pane = pane;
		}

		/* ---- putting everything where it stands now ---- */
		function place() {
			stand(); var up = 0, top = st.ground, v = st.live, over; made.forEach(function (m, i) {
				var l = m.l, d = m.out, r = m.part; m.g.visible = l.k > 0.002; m.g.scale.y = Math.max(0.001, l.k); m.g.position.set(OUT[0] * d + r * 0.1, (l.done ? l.y : l.at) + up + r * 0.05 * i, OUT[1] * d + r * 0.12 * ((i % 2) * 2 - 1)); up += d * GAP;
				var dim = lit && lit.indexOf(l.id) < 0 ? 0.55 : c.lifted && c.lifted !== l.id ? 0.86 : hover === l.id ? 1.1 : 1; if (m.skin) m.skin.color.setScalar(dim); if (m.pane && Z !== LAND) m.pane.opacity = (S.night ? 0.1 : 0.16) * (c.lifted === l.id ? 3 : hover === l.id ? 2 : 1);
			});
			if (G.more) { over = v != null && !hid && Math.abs(v * unit - st.today) > 0.004; G.more.visible = over; if (over) { G.pane.position.y = Math.min(st.today, top); G.pane.scale.y = Math.max(0.001, Math.abs(top - st.today)); } }
			G.top.position.y = top + up; var q = st.open, away2 = clamp(q / 0.55, 0, 1); if (G.shell) G.shell.top(Z.what === 'safe' ? (v == null ? 1 : Math.max(0.2, v * unit / HI)) : top / HI); G.front.visible = Z.what === 'safe' ? away2 < 0.999 : q < 0.999;
			if (Z.what === 'safe') { G.door.scale.y = v == null ? 1 : Math.max(0.2, v * unit / HI); G.door.rotation.y = -(size.w < 560 ? 1.64 : DOOR) * soft(clamp((q - 0.16) / 0.84, 0, 1)); G.front.position.set(2.6 * away2 * away2, 0, 0); G.fade.opacity = 1 - Math.pow(away2, 1.6); G.layers.visible = true; }
			else { G.front.position.set(0.3 * q, -1.5 * q * q, 2.4 * q); G.front.rotation.x = 0.18 * q; G.fade.opacity = 1 - Math.pow(q, 1.6); }
		}
		function draw() {
			if (!ren || dead) return; if (host.clientWidth !== size.w || host.clientHeight !== size.h) measureHost(); if (!size.w || !size.h) return; place(); land.rotation.y = REST + st.yaw;
			var e = lens(), f = e.s * LENS; cam.fov = 2 * Math.atan(size.h / 2 / f) * 180 / PI; cam.aspect = size.w / size.h; cam.position.set(0, e.ty + Math.sin(pitch) * LENS, Math.cos(pitch) * LENS); cam.lookAt(0, e.ty, 0); cam.setViewOffset(size.w, size.h, size.w / 2 - e.x, size.h / 2 - e.y, size.w, size.h);
			ren.shadowMap.needsUpdate = true; ren.render(scene, cam); c.cost = { triangles: ren.info.render.triangles, calls: ren.info.render.calls, frames: ++drawn }; tell('frame'); if (say) { c.real = true; say(true); say = null; }
		}
		function measureHost() { size = { w: host.clientWidth, h: host.clientHeight }; if (ren && size.w) { ren.setPixelRatio(Math.min(2, window.devicePixelRatio || 1) * sharp); ren.setSize(size.w, size.h, false); } }

		/* ---- what the page may ask ---- */
		function index(id) { for (var i = 0; i < c.layers.length; i++) if (c.layers[i].id === id) return i; return -1; }
		c.lift = function (id, ms) {
			if (id != null && index(id) < 0) id = null; if (c.lifted === id) return c.lifting || Promise.resolve(); c.lifted = id; ms = ms == null ? 320 : ms;
			c.lifting = Promise.all(made.map(function (m) { var to = m.l.id === id ? 1 : 0; return m.out === to && !tweens['out ' + m.l.id] ? null : move('out ' + m.l.id, m.out, to, ms, function (v) { m.out = v; }); })); ask(); return c.lifting;
		};
		c.open = function (ms) { return hid ? Promise.resolve() : move('open', st.open, 1, ms == null ? 700 : ms, function (v) { st.open = v; }, soft); };
		c.close = function (ms) { c.lift(null, ms); return move('open', st.open, 0, ms == null ? 520 : ms, function (v) { st.open = v; }, soft); };
		c.look = function (a, ms) { a = clamp(a || 0, -0.55, 0.62); return move('yaw', st.yaw, a, ms == null ? 340 : ms, function (v) { st.yaw = c.turn = v; }); };
		c.near = function (id, ms) {
			ms = ms == null ? 420 : ms; var i = id == null ? -1 : index(id), l = c.layers[i], to = 1, y = st.ty; if (l) { y = l.y + l.t / 2; to = Math.max(1, Math.min(2.2, 1.6 / (l.t + 0.5))); } else if (id === 'thing') { y = st.ground + 1.4; to = 1.35; }
			var on2 = to > 1; if (on2 && !(st.near > 0)) st.ty = y; return Promise.all([move('near', st.near || 0, on2 ? 1 : 0, ms, function (v) { st.near = v; }), move('zoom', st.zoom, to, ms, function (v) { st.zoom = v; }), on2 ? move('ty', st.ty, y, ms, function (v) { st.ty = v; }) : null]);
		};
		c.group = function (by, ms) {
			if (by === c.by) return Promise.resolve(); c.by = by; c.lifted = null; relayer(); if (!ren) { ask(); return Promise.resolve(); } layers(); made.forEach(function (m) { m.part = 1; }); return move('part', 1, 0, ms == null ? 420 : ms, function (v) { made.forEach(function (m) { m.part = v; }); });
		};
		function relayer() { c.layers = hid ? [] : painted(layersOf(R, c.by), kind.tone, night); st.live = null; measure(); }
		c.light = function (ids) { lit = ids && ids.length ? [].concat(ids) : null; ask(); };
		c.fit = function (p) { pad = Object.assign({ top: 0, right: 0, bottom: 0, left: 0 }, p || {}); measureHost(); ask(); };
		/* with amounts hidden it is shut: the front is back on, every time the same height, and there is nothing left to count or to measure. Shown again, it opens */
		c.hide = function (x) { x = !!x; if (x === hid) return; hid = x; c.lifted = null; ['open', 'zoom', 'near', 'ty', 'live', 'part'].forEach(function (k) { if (tweens[k]) { tweens[k].ok(); delete tweens[k]; } }); st.near = 0; st.zoom = 1; st.open = hid ? 0 : 1; relayer(); if (ren) { build(); ask(); if (!hid) move('open', 0, 1, 700, function (v) { st.open = v; }, soft); } };
		c.night = function (x) { x = !!x; if (x === night) return; night = x; painted(c.layers, kind.tone, night); if (ren) { stage(); build(); ask(); } };
		c.what = function (v, ms) { if (hid || c.layers.length < 2) return Promise.resolve(); /* a balance has no What if: it stands where the record says */
			var from = st.live == null ? sum() : st.live, to = v == null ? sum() : Math.max(0, v); if (v != null && c.lifted) c.lift(null, ms); if (v == null && st.live == null) return Promise.resolve();
			return move('live', from, to, ms == null ? 180 : ms, function (x) { st.live = x; }).then(function () { if (v == null && !tweens.live) { st.live = null; ask(); } });
		};
		c.arrive = function (ms) { ms = ms == null ? 900 : ms; if (quiet() || !ms) { st.open = hid ? 0 : 1; ask(); return Promise.resolve(); } st.open = 0; st.zoom = 1.16; if (hid) return move('zoom', 1.16, 1, ms * 0.7, function (v) { st.zoom = v; }, soft); return Promise.all([move('zoom', 1.16, 1, ms * 0.7, function (v) { st.zoom = v; }, soft), move('open', 0, 1, ms * 0.78, function (v) { st.open = v; }, soft, ms * 0.22)]); };
		c.free = function () { dead = true; cancelAnimationFrame(raf); if (canvas) canvas.remove(); if (land) land.traverse(function (m) { if (m.geometry) m.geometry.dispose(); }); if (ren) { ren.dispose(); ren.forceContextLoss(); } ren = null; if (watch) watch.disconnect(); };

		/* ---- the hand ---- */
		var ray, ptr;
		/* a layer too thin for a finger is the finger's all the same: within a finger's reach of it, the press is its own. Several thin ones together share the reach between them */
		function slim(x, y) {
			if (hid || st.open < 0.99) return null; var near2 = null, best = 15; c.layers.forEach(function (l) { var a = c.at(l.id); if (!a || a.bottom - a.top > 30 || x < a.left.x - 4 || x > a.right.x + 4) return; var p = x < a.corner.x ? a.left : a.corner, q = x < a.corner.x ? a.corner : a.right, f = clamp((x - p.x) / Math.max(1, q.x - p.x), 0, 1), d = Math.abs(y - mix((p.top + p.bottom) / 2, (q.top + q.bottom) / 2, f)); if (d < best) { best = d; near2 = l.id; } }); return near2;
		}
		function hit(e) { if (!ren) return null; var b = canvas.getBoundingClientRect(); ray = ray || new T.Raycaster(); ptr = ptr || new T.Vector2(); ptr.set((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2); ray.setFromCamera(ptr, cam); var thinOne = slim(e.clientX - b.left, e.clientY - b.top); if (thinOne) return thinOne; var h = ray.intersectObjects([G.layers, G.top].concat(G.door ? [G.door] : []), true)[0]; if (!h) return null; for (var n = h.object; n; n = n.parent) { if (n === G.top || n === G.door) return 'thing'; if (n.name && index(n.name) >= 0) return n.name; } return null; }
		function hand() {
			var d = null; canvas.style.touchAction = 'pan-y'; canvas.style.cursor = 'grab';
			canvas.addEventListener('pointerdown', function (e) { if (e.button) return; d = { x: e.clientX, y: e.clientY, way: null, yaw: st.yaw, hit: hit(e), touch: e.pointerType === 'touch', from: 0 }; try { canvas.setPointerCapture(e.pointerId); } catch (x) {} });
			canvas.addEventListener('pointermove', function (e) {
				if (!d) { if (e.pointerType !== 'touch') { var h = hit(e), l = h && h !== 'thing' ? h : null; canvas.style.cursor = h ? 'pointer' : 'grab'; if (l !== hover) { hover = l; ask(); } } return; }
				var dx = e.clientX - d.x, dy = e.clientY - d.y; if (!d.way && Math.max(Math.abs(dx), Math.abs(dy)) >= 8) { d.way = Math.abs(dx) >= Math.abs(dy) || d.touch ? 'turn' : 'layers'; canvas.style.cursor = 'grabbing'; d.i = c.lifted ? index(c.lifted) : d.hit && d.hit !== 'thing' ? index(d.hit) : -1; d.last = e.clientY; if (d.way === 'layers' && d.i >= 0) go(d.i); }
				if (d.way === 'turn') { delete tweens.yaw; st.yaw = c.turn = clamp(d.yaw + dx * 0.006, -0.55, 0.62); ask(); }
				if (d.way === 'layers') { var L = c.layers, step = d.last - e.clientY; if (d.i < 0) { d.i = step > 0 ? 0 : L.length - 1; go(d.i); d.last = e.clientY; } else { var need = clamp((c.scale(L[d.i].v) || 40) * 0.8, 14, 64); if (Math.abs(step) >= need) { var to = clamp(d.i + (step > 0 ? 1 : -1), 0, L.length - 1); d.last = e.clientY; if (to !== d.i) { d.i = to; go(to); } } } }
			});
			function go(i) { c.lift(c.layers[i].id, 260); tell('layer', c.layers[i].id); }
			canvas.addEventListener('pointerup', function (e) { if (!d) return; var was = d; d = null; canvas.style.cursor = 'grab'; if (was.way) { if (was.way === 'turn') tell('move'); return; } if (was.hit === 'thing') tell('thing'); else if (was.hit) { var id = c.lifted === was.hit ? null : was.hit; c.lift(id); tell('layer', id); } });
			canvas.addEventListener('pointercancel', function () { d = null; }); canvas.addEventListener('pointerleave', function () { if (!d && hover) { hover = null; ask(); } });
		}

		/* ---- beginning ---- */
		function stage() { if (S) S.free(); S = window.Stuff(T, night); scene = new T.Scene(); sun = S.light(scene, 6.6); sun.set(-0.22, { x: 0, y: 2.6, z: 0 }); var fill = new T.DirectionalLight(night ? '#5B78E8' : '#86A6FF', night ? 0.6 : 0.55); fill.position.set(6, 1.5, 5); scene.add(fill); }
		function begin(m) {
			if (dead) return; T = THREE = m; ren = new T.WebGLRenderer({ antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: 'high-performance' }); ren.setClearColor(0x000000, 0); ren.shadowMap.enabled = true; ren.shadowMap.type = T.PCFShadowMap; ren.shadowMap.autoUpdate = false;
			canvas = ren.domElement; canvas.setAttribute('aria-hidden', 'true'); canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block'; canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); if (!dead) give(); }); host.insertBefore(canvas, host.firstChild); cam = new T.PerspectiveCamera(20, 1, 5, 80); stage(); measureHost(); build(); hand(); ask();
		}
		/* no 3D after all: the flat drawing takes over, under the same name */
		function give(e) { if (window.console && e) console.warn('Cut: no 3D here, the flat drawing stands in', e); if (dead || flat || !window.CutFlat) return; if (canvas) canvas.remove(); ren = null; flat = window.CutFlat(Object.assign({}, o, { group: c.by })); Object.keys(on).forEach(function (k) { on[k].forEach(function (f) { flat.on(k, f); }); }); var keep = { ready: c.ready }; Object.keys(flat).forEach(function (k) { if (!(k in keep)) Object.defineProperty(c, k, { get: function () { return flat[k]; }, set: function (v) { flat[k] = v; }, configurable: true }); }); flat.fit(pad); if (hid) flat.hide(true); if (say) say(false); }
		var watch = window.ResizeObserver ? new ResizeObserver(function () { ask(); }) : null; if (watch) watch.observe(host);
		if (getComputedStyle(host).position === 'static') host.style.position = 'relative'; relayer(); size = { w: host.clientWidth, h: host.clientHeight };
		if (THREE) begin(THREE); else { coming = coming || import(window.THREE_URL || new URL('../../MA-497/kit/vendor/three.module.min.js', HERE).href); coming.then(begin).catch(give); }
		return c;
	};
	var KIT = { Heap: Heap, level: level, wire: wire }, DOOR = 1.78;
	/* what the flat drawing shares with it: the same layers, in the same colours */
	window.Cut.layers = layersOf; window.Cut.kind = kindOf; window.Cut.facts = facts; window.Cut.num = num; window.Cut.payments = payments; window.Cut.painted = painted; window.Cut.paints = function (tone, night) { var S = plainStuff(night); return { S: S, P: Paints(S, tone) }; };
})();
