/* MA-503: the Debts page's small islands with the new things on them. It wraps MA-496's 1d without changing it:
   Models.debt(S, { what, tone, ... }) -> { node, top, hook, low, what }   the same call and the same answer. what is today's word (house, flats, frame, tower, car, van, door, letter, phone, raft, parcel); ON says which type it stands for.
       Anything a thing can show may be passed along (country, full, form, variant, hidden, t). Left out, the country is read from the page's own records, where all that wear that picture share one. A type with no picture yet keeps today's.
   Isle (1d/plastic.js) draws those in 3D by itself. Where there is no 3D its flat drawings are its own, so Isle.live and Isle.picture are wrapped: when it has drawn flat, the same rock and turf and our flat thing are laid over it. In 3D nothing here runs. */
(function () {
	'use strict';
	var Models = window.Models, Things = window.Things, Pic = window.Pic, was = Models && Models.debt, PI = Math.PI, R = 3, DEEP = 2.55; if (!was || !Things) return;
	var ON = new Map([['house', 'mortgage'], ['flats', 'home_loan'], ['tower', 'home_loan'], ['frame', 'home_loan_building'], ['car', 'car_loan'], ['van', 'car_loan'], ['door', 'personal_loan'], ['letter', 'personal_loan'], ['phone', 'bnpl'], ['raft', 'credit_card'], ['parcel', 'other_loan']]);
	var NAVY = '#1C2E4D', NIGHT = '#40598C', FACTS = ['country', 'full', 'up', 'down', 'lock', 'soon', 'n', 'form', 'built', 'variant', 'hidden', 't', 'low'];

	/* what is known of the loans that wear this picture */
	function facts(o, what) {
		var out = { id: what }, seen = []; FACTS.forEach(function (k) { if (o[k] !== undefined) out[k] = o[k]; }); if (what === 'van') out.form = 'van';
		if (out.country === undefined && window.D && window.D.isle && window.TYPES) { Object.keys(window.D.isle).forEach(function (id) { var t = window.TYPES.get(id.replace(/_x\d+$/, '')), c = t && t.country; if (window.D.isle[id] === what && c && seen.indexOf(c) < 0) seen.push(c); }); if (seen.length) out.country = seen.length > 1 ? 'both' : seen[0]; }
		if (out.country === 'both' && /^home|mortgage/.test(ON.get(what))) delete out.country; return out;
	}

	/* ---- the ground, as 1d has it: 3a's rock a little shallower, leaned so that its root is right under the middle ---- */
	function ground(S, tone, seed) {
		var I = Models.isle(S, { tone: tone, r: R, seed: seed, bare: true }), t = I.hooks[0], k = DEEP / I.depth, d = I.depth, m = I.node; m.matrixAutoUpdate = false; m.matrix.set(1, t[0] / d, 0, 0, 0, k, 0, 0, 0, t[2] / d, 1, 0, 0, 0, 0, 1); return I;
	}
	function across(I, z0, z1, gap) { var l = [], r = [], i, x; for (i = 0; i <= 6; i++) { var z = z0 + (z1 - z0) * i / 6; for (x = R * 1.2; x > 0 && !I.inside(x, z, gap); x -= 0.03) {} r.push([x, z]); for (x = R * 1.2; x > 0 && !I.inside(-x, z, gap); x -= 0.03) {} l.push([-x, z]); } return l.concat(r.reverse()); }
	function road(p, C, I) {
		p.lay(across(I, -1.2, 1.62, 0.1), 0.035, { col: C.wash }); p.lay(across(I, -1.08, 1.5, 0.12), 0.045, { col: C.lit.clone().lerp(C.tone, 0.18) });
		[-2.1, -1.4, -0.7, 0, 0.7, 1.4, 2.1].forEach(function (x) { if (I.inside(x, 1.26, 0.5)) p.box(0.4, 0.012, 0.07, { at: [x, 0.045, 1.26], col: C.white }); });
	}
	function plant(p, C, die, trees, bushes) { trees.forEach(function (q) { Pic.tree(p.sub([q[0], 0, q[1]]), C, q[2], die, q[3]); }); bushes.forEach(function (q) { Pic.bush(p, C, q[0], q[1], q[2], die); }); }
	function path(p, C, x) { p.lay([[x - 0.5, 0.95], [x + 0.5, 0.95], [x + 0.62, 1.75], [x + 0.45, 2.62], [x - 0.5, 2.66], [x - 0.62, 1.75]], 0.05, { col: C.wash }); }

	/* where a thing stands on its island, how big, and what grows round it */
	function stand(what, p, C, die, I) {
		switch (what) {
			case 'car': road(p, C, I); Pic.lamp(p, C, -2.12, -1.62, 3.05, -0.35); plant(p, C, die, [[1.75, -1.72, 2.5, 0.4]], [[0.75, -2.15, 0.34], [-0.4, 2.3, 0.22], [0.05, 2.38, 0.17]]); return { at: [0, 0.05, 0.02], w: 4.75, h: 9, d: 9 };
			case 'van':
				road(p, C, I); var q = p.sub([2.25, 0, -1.5], -0.3); q.drum(0.06, 0.05, 2.3, { col: C.line, sides: 5 }).cut([[-0.55, 0], [0.4, 0], [0.66, 0.2], [0.4, 0.4], [-0.55, 0.4]], 0.1, { at: [0.05, 1.72, 0.06], col: C.white }).box(0.62, 0.07, 0.03, { at: [-0.02, 1.89, 0.12], col: C.tone });
				plant(p, C, die, [[-1.9, -1.72, 2.7, 0.2]], [[-0.95, -2.2, 0.36], [0.5, 2.36, 0.22], [0.9, 2.3, 0.16]]); return { at: [0, 0.05, 0.02], w: 4.9, h: 9, d: 9 };
			case 'letter': path(p, C, -0.3); plant(p, C, die, [[-2.1, -1.35, 2.3, 0.4]], [[-2.42, 0.1, 0.34], [-2.1, 0.75, 0.22], [1.85, 1.5, 0.26], [0.9, -1.75, 0.4]]); return { at: [0.05, 0, -0.1], w: 9, h: 3.95, d: 9 };
			case 'door':
				path(p, C, 0); [[-2.25, 0.35], [2.3, -0.5]].forEach(function (t, i) { var e = p.sub([t[0], 0, t[1]], die() * 3, i ? 0.94 : 1); e.drum(0.27, 0.38, 0.5, { col: C.wall, sides: 8 }).drum(0.42, 0.42, 0.1, { at: [0, 0.48, 0], col: C.white, sides: 8 }).drum(0.055, 0.045, 1.4, { at: [0, 0.5, 0], col: C.line, sides: 5 }).ball(0.5, { at: [0, 1.12, 0], col: C.deep, top: C.tone.clone().lerp(C.lit, 0.55), rough: 0.05 }).ball(0.33, { at: [0, 1.84, 0], col: C.deep, top: C.tone.clone().lerp(C.lit, 0.8), rough: 0.05 }); });
				plant(p, C, die, [], [[-1.75, 1.5, 0.26], [1.95, 1.15, 0.28], [1.45, 1.8, 0.17], [0.4, -2.0, 0.36]]); return { at: [-0.02, 0, -0.15], turn: 0.4, w: 9, h: 3.95, d: 9 };
			case 'phone': path(p, C, -0.2); plant(p, C, die, [[2.42, 0.1, 2.1, 0.45]], [[-2.3, 0.05, 0.36], [-2.02, 0.8, 0.22], [2.2, 1.05, 0.26], [1.6, 1.6, 0.17]]); return { at: [-0.35, 0, -0.15], w: 4.1, h: 3.8, d: 9 };
			case 'parcel': plant(p, C, die, [[-2.15, -0.85, 2.5, 0.4]], [[-2.5, 0.3, 0.26], [2.25, -0.4, 0.36], [2.3, 0.95, 0.24], [1.9, 1.5, 0.18]]); return { at: [0.2, 0, -0.1], w: 9, h: 3.55, d: 9 };
			case 'house': plant(p, C, die, [[-2.2, -1.2, 2.5, 0.25]], [[-2.55, 0.35, 0.26], [0.9, -2.0, 0.36]]); return { at: [0.16, 0, 0], w: 4.5, h: 4.2, d: 4.2 };
			case 'flats': path(p, C, -0.3); plant(p, C, die, [[-2.1, -0.35, 2.3, 0.25]], [[-1.8, 0.95, 0.24], [1.5, -1.3, 0.34], [2.2, 1.35, 0.2]]); return { at: [0, 0, -0.1], w: 4.7, h: 4.3, d: 4.3 };
			case 'tower': path(p, C, -0.1); plant(p, C, die, [[-2.25, -0.75, 2.6, 0.45], [-2.0, 0.75, 1.5, 0.3]], [[1.35, -1.4, 0.38], [-1.35, 1.6, 0.2]]); return { at: [0.1, 0, -0.1], w: 4.7, h: 4.3, d: 4.3 };
			case 'frame': plant(p, C, die, [[-2.3, -0.5, 1.9, 0.3]], [[-2.2, 0.9, 0.24], [2.2, 1.35, 0.2]]); return { at: [0.1, 0, 0], w: 4.7, h: 4.3, d: 4.3 };
			default: return { at: [0, 0, 0], w: 4.7, h: 4.3, d: 4.3 };
		}
	}

	/* ---- the raft the card stands on, as today ---- */
	function raft(p, C, S, b, o) {
		var wood = S.night ? C.wall.clone().lerp(S.c('c4'), 0.5) : S.c('sand').lerp(S.c('c4'), 0.36), wet = wood.clone().lerp(C.ink, S.night ? 0.25 : 0.35), die = S.dice('debt raft'), i, x, card = Things.card;
		for (i = 0; i < 6; i++) { x = 2.55 + (die() - 0.5) * 0.4; p.add(new S.T.CylinderGeometry(0.27, 0.27, x * 2, 8).rotateZ(PI / 2), { at: [(die() - 0.5) * 0.12, -0.27, -1.3 + i * 0.52], col: wet, top: wood.clone().lerp(C.white, i % 2 ? 0.08 : 0.22) }); [-1, 1].forEach(function (s) { p.add(new S.T.CylinderGeometry(0.19, 0.19, 0.03, 8).rotateZ(PI / 2), { at: [s * x + (s > 0 ? 0.03 : -0.03), -0.27, -1.3 + i * 0.52], col: C.wall }); }); }
		[-1.75, 1.75].forEach(function (q) { p.box(0.3, 0.13, 3.3, { at: [q, -0.02, 0], col: wood }); [-1.04, -0.52, 0, 0.52, 1.04].forEach(function (z) { p.box(0.36, 0.05, 0.12, { at: [q, 0.1, z], col: C.white }); }); });
		/* the card in its two wooden feet; the second picture, with its machine, just stands there */
		if (card && Things.of('credit_card', o.variant) === Things.of('credit_card', 'a')) { card.solid(p.sub([0.14, 0.2, -0.1], [-0.12, 0, 0.055]), C, Object.assign({ S: S }, o)); [-1.35, 1.55].forEach(function (q) { p.box(0.3, 0.34, 0.6, { at: [q, 0.05, 0], col: wood }).bar([q, 0.1, -0.95], [q, 1.5, -0.4], 0.1, { col: wet }); }); }
		else Things.pour(S, b, 'credit_card', o, { at: [0.15, 0, -0.05], k: 1.75 });
		var m = p.sub([-2.28, -0.55, 0.72], [0.03, 0, 0.05]); m.drum(0.2, 0.18, 2.3, { col: wet, top: wood, sides: 8 }).drum(0.15, 0.15, 0.26, { at: [0, 2.3, 0], col: C.gold.clone().lerp(C.white, 0.3), sides: 8, glow: true }).drum(0.27, 0.06, 0.2, { at: [0, 2.56, 0], col: C.coral, sides: 8 }); [1.62, 1.74, 1.86].forEach(function (y) { m.add(new S.T.TorusGeometry(0.2, 0.055, 4, 9).rotateX(PI / 2), { at: [0, y, 0], col: C.white }); });
		[[-2.2, 1.18, 0.86], [-1.9, 0.62, 1.05], [-1.55, 0.3, 1.0], [-1.2, 0.16, 0.8]].forEach(function (q, j, l) { if (j) p.bar(l[j - 1], q, 0.07, { col: C.white }); });
	}

	Models.debt = function (S, o) {
		o = o || {}; var what = ON.has(o.what) ? o.what : 'parcel', type = ON.get(what); if (!Things.of(type)) return was(S, o);
		var tone = String(o.tone || 'c1').replace('k-', ''), node = new S.T.Group(), b = S.build(), I = null, say = facts(o, what), C, p, g, q, k, box; if (/^(hero|navy|c0)$/.test(tone)) tone = S.night ? NIGHT : NAVY;
		C = Pic.Paint(S, tone); b.lit = S.build(); p = Pic.Place(S, b); say.tone = tone; node.name = what;
		if (what === 'raft') raft(p, C, S, b, say);
		else {
			I = ground(S, tone, 'debt ' + what); node.add(I.node); q = stand(what, p, C, S.dice('debt ' + what), I); g = Things.size(S, type, say); k = Math.min(q.w / g.w, q.h / g.h, q.d / g.d);
			/* its middle, not its own nought, goes where it is to stand */
			var mx = (g.x0 + g.x1) / 2 * k, mz = (g.z0 + g.z1) / 2 * k, a = q.turn || 0; Things.pour(S, b, type, say, { at: [q.at[0] - mx * Math.cos(a) - mz * Math.sin(a), q.at[1], q.at[2] + mx * Math.sin(a) - mz * Math.cos(a)], turn: a, k: k });
		}
		node.add(Things.done(S, b, what)); node.updateMatrixWorld(true); box = new S.T.Box3().setFromObject(node);
		return { node: node, top: box.max.y, low: box.min.y, hook: I ? [0, -DEEP + 0.04, 0] : [0, -0.5, 0], what: what };
	};
	Models.debt.all = was.all; Models.debt.types = ON;

	/* ================= without 3D ================= */
	var Isle = window.Isle; if (!Isle || !window.Flat) return;
	var root = document.documentElement, state = Isle.real ? '3d' : 'wait', slow = false, lives = [], stills = [], kept = new Map();
	var DAY = { c1: '#C2381F', c2: '#2453C9', c3: '#1D7A3E', c4: '#8A5300', c5: '#6B3FB8', hero: NAVY }, DARK = { c1: '#FF7A5E', c2: '#8FB2FF', c3: '#5BDB8B', c4: '#F6BC4F', c5: '#B79CFF', hero: '#3A527F' }, DEEPEST = '#13213A', WHITE = '#FFFFFF';
	function dark() { return root.classList.contains('t-dark'); }
	function flatNow() { return state === 'flat' || (state === 'wait' && slow); }
	function mix(a, b, t) { return '#' + [1, 3, 5].map(function (i) { var x = parseInt(a.slice(i, i + 2), 16), y = parseInt(b.slice(i, i + 2), 16); return ('0' + Math.round(x + (y - x) * t).toString(16)).slice(-2); }).join(''); }
	function own(tone, night) { var q = night ? DARK : DAY; if (tone === 'stone') return mix(NAVY, WHITE, night ? 0.5 : 0.32); return Object.prototype.hasOwnProperty.call(q, tone) ? q[tone] : /^#[0-9a-f]{6}$/i.test(tone) ? tone : NAVY; }
	/* 1d's shades for its flat rock: i0 the darkest to i4 the palest, k for the ring */
	function shades(tone, night, on) {
		var k = own(tone, night), p = tone === 'c4' ? '#FFF1D6' : WHITE, d = own(tone, false); if (on) return { i0: mix(DEEPEST, d, 0.42), i1: mix(WHITE, d, 0.46), i2: mix(WHITE, d, 0.28), i3: mix(WHITE, d, 0.15), i4: WHITE, k: WHITE };
		return night ? { i0: mix(DEEPEST, k, 0.3), i1: mix(DEEPEST, k, 0.6), i2: mix(DEEPEST, k, 0.8), i3: mix(WHITE, k, 0.78), i4: mix(WHITE, k, 0.34), k: '#B9C6E2' } : { i0: mix(DEEPEST, k, 0.52), i1: k, i2: mix(p, k, 0.55), i3: mix(p, k, 0.28), i4: mix(p, k, 0.07), k: DEEPEST };
	}
	/* an island 208 wide, 0,0 the middle of its turf, drawn straight on a canvas: the rock, the turf, and what is round the thing */
	function land(x, s, what) {
		function P(c, d) { x.fillStyle = c; x.fill(new Path2D(d)); } function L(c, d, w, dash) { x.strokeStyle = c; x.lineWidth = w; x.setLineDash(dash || []); x.stroke(new Path2D(d)); x.setLineDash([]); }
		var seed = (Array.from(ON.keys()).indexOf(what) * 7 + 3) * 9301 + 49297; function r(a, b) { seed = (seed * 9301 + 49297) % 233280; return a + (b - a) * seed / 233280; } function at(p) { return p[0].toFixed(1) + ' ' + p[1].toFixed(1); } function j(p, i, a) { return !i || i === a.length - 1 ? p : [p[0] + r(-4, 4), p[1] + r(-3, 3)]; }
		var A = [[-101, 3], [-93, 17], [-78, 21], [-70, 35], [-53, 40], [-45, 53], [-28, 57], [-18, 68], [0, 70]].map(j), B = [[101, 3], [95, 15], [80, 23], [67, 32], [56, 43], [40, 49], [30, 60], [14, 66], [0, 70]].map(j), back = B.slice().reverse().map(at).join('L'), m = [[18, 12], [26, 24], [12, 36], [16, 50], [2, 60]].map(function (p) { return [p[0] + r(-7, 7), p[1]]; });
		P(s.i1, 'M' + A.map(at).join('L') + 'L' + back + 'Z'); P(s.i0, 'M30 4L' + m.map(at).join('L') + 'L' + back + 'Z'); P(s.i2, 'M' + at(A[0]) + 'L' + at(A[1]) + 'L' + at(A[2]) + 'L-60 12Z'); P(s.i2, 'M-52 14L' + at(A[3]) + 'L' + at(A[4]) + 'L-34 26Z'); P(s.i2, 'M-28 34L' + at(A[5]) + 'L' + at(A[6]) + 'L-14 46Z'); P(s.i1, 'M58 12L' + at(B[2]) + 'L' + at(B[3]) + 'L44 26Z'); P(s.i1, 'M34 34L' + at(B[5]) + 'L' + at(B[6]) + 'L22 46Z');
		L(s.i0, 'M-44 16l10 9l-4 11l12 9M-8 14l6 12l-7 9l5 13M-76 12l9 7', 1.2); L(s.i0, 'M-88 14q-5 12 1 22M-58 32q-4 10 2 19M72 26q5 10 -1 19M90 14q4 8 0 15M20 58q4 8 1 14', 1.3); P(s.i1, 'M' + (-70 + r(-6, 6)) + ' 56l9 -3l4 7l-8 4Z'); P(s.i0, 'M' + (56 + r(-6, 6)) + ' 62l7 -4l6 5l-5 6l-7 -2Z'); L(s.i0, 'M0 68v4', 5); L(s.k, 'M-4 75a4 4 0 1 0 8 0a4 4 0 1 0 -8 0', 2.4);
		P(s.i3, 'M-105 1 C-104 -13 -58 -20 0 -20 C58 -20 104 -13 105 1 C104 11 66 21 0 21 C-66 21 -104 11 -105 1Z'); var d = 'M-105 1 C-104 11 -66 21 0 21 C66 21 104 11 105 1'; [101, 92, 84, 73, 62, 52, 40, 29, 17, 6, -6, -18, -28, -41, -51, -63, -73, -84, -93, -101].forEach(function (a, i) { d += 'L' + a + ' ' + (21 * Math.sqrt(Math.max(0, 1 - a * a / 11200)) + (i % 2 ? 11 : 4)).toFixed(1); }); P(s.i2, d + 'Z');
		if (what === 'car' || what === 'van') { P(s.i1, 'M-102 -1 Q-60 -9 0 -9 T102 -1 Q80 12 0 14 Q-80 12 -102 -1Z'); L(s.i4, 'M-86 7Q0 15 86 7', 1.8, [9, 7]); } else if (!/house|flats|tower|frame/.test(what)) P(s.i4, 'M-16 6H18L30 19Q4 23 -24 20Z');
		function tree(a, c, k) { x.save(); x.translate(a, c); x.scale(k, k); P(s.i0, 'M-3 0 L-2 -20 L-9 -28 L-7 -30 L-1 -24 L0 -34 L3 -34 L2.5 -23 L9 -29 L10.5 -27 L3 -18 L4 0Z'); P(s.i1, 'M-24 -34 q-8 -12 4 -18 q0 -14 15 -14 q10 -9 20 0 q15 2 12 16 q9 10 -2 17 q-8 7 -19 2 q-9 7 -18 1 q-9 2 -12 -4Z'); P(s.i2, 'M-19 -40 q-4 -9 5 -12 q1 -10 12 -9 q7 -5 13 0 q-9 2 -9 8 q-9 0 -9 8 q-7 -1 -12 5Z'); x.restore(); }
		function bush(a, c, w) { P(s.i1, 'M' + (a - w) + ' ' + c + ' q-1 -' + w * 0.7 + ' ' + w * 0.6 + ' -' + w * 0.7 + ' q' + w * 0.3 + ' -' + w * 0.5 + ' ' + w * 0.8 + ' -' + w * 0.1 + ' q' + w * 0.7 + ' 0 ' + w * 0.6 + ' ' + w * 0.8 + 'Z'); P(s.i2, 'M' + (a - w * 0.8) + ' ' + (c - w * 0.3) + ' q0 -' + w * 0.4 + ' ' + w * 0.5 + ' -' + w * 0.4 + ' q-' + w * 0.1 + ' ' + w * 0.3 + ' -' + w * 0.5 + ' ' + w * 0.4 + 'Z'); }
		switch (what) { case 'car': L(s.i0, 'M-88 -4V-62q0 -7 8 -7h6', 2.4); P(s.i4, 'M-77 -72h13l-3 6h-7Z'); tree(84, -7, 0.85); break; case 'van': tree(-88, -6, 0.9); break; case 'letter': tree(-82, -5, 0.95); break; case 'door': tree(84, -5, 0.8); bush(-86, 6, 11); break; case 'phone': tree(85, -4, 0.85); bush(-84, 7, 11); break; case 'parcel': tree(-84, -6, 0.95); break; case 'house': tree(-82, -8, 0.95); break; case 'flats': tree(-74, -6, 0.9); break; case 'tower': tree(-80, -8, 1.0); tree(-58, 2, 0.6); break; case 'frame': tree(-80, -6, 0.75); break; default: }
		return function () { if (what === 'letter') { bush(-62, 14, 9); bush(80, 9, 10); } else if (what === 'door') bush(66, 15, 9); else if (what === 'phone') bush(62, 14, 9); else if (what === 'parcel') bush(74, 13, 10); else if (what === 'house') bush(-78, 8, 9); else if (what === 'flats') bush(-54, 15, 9); else if (what === 'frame') bush(-64, 13, 9); };
	}
	/* one of the pen's drawings, laid on a canvas */
	function lay(x, n) {
		Array.prototype.forEach.call(n.children, function (e) {
			var t = e.transform && e.transform.baseVal && e.transform.baseVal.consolidate(), m = t && t.matrix, a = function (k) { return e.getAttribute(k); }, num = function (k) { return +a(k) || 0; }, p; x.save(); if (m) x.transform(m.a, m.b, m.c, m.d, m.e, m.f); if (a('opacity')) x.globalAlpha *= num('opacity');
			if (e.tagName === 'g') lay(x, e);
			else {
				if (e.tagName === 'path') p = new Path2D(a('d')); else { p = new Path2D(); if (e.tagName === 'ellipse') p.ellipse(num('cx'), num('cy'), num('rx'), num('ry'), 0, 0, PI * 2); else if (num('rx') && p.roundRect) p.roundRect(num('x'), num('y'), num('width'), num('height'), num('rx')); else p.rect(num('x'), num('y'), num('width'), num('height')); }
				if (a('fill') && a('fill') !== 'none') { x.fillStyle = a('fill'); x.fill(p); } if (a('stroke') && a('stroke') !== 'none') { x.strokeStyle = a('stroke'); x.lineWidth = num('stroke-width') || 1; x.lineCap = x.lineJoin = 'round'; if (a('stroke-dasharray')) x.setLineDash(a('stroke-dasharray').split(/[ ,]+/).map(Number)); x.stroke(p); }
			}
			x.restore();
		});
	}
	/* the raft, flat, with the card on it: the same corners as the solid one */
	function flatRaft(f, o) {
		var wood = f.mix('sand', 'c4', f.night ? 0.45 : 0.3), wet = f.mix(wood, 'ink', 0.3), lit = f.mix(wood, 'white', 0.3), card = Things.card, n = f.small, i;
		if (f.night) { wood = f.mix('cream', 'c4', 0.5); wet = f.mix(wood, 'ink', 0.35); lit = f.mix(wood, 'white', 0.2); }
		card.eye(f, -0.26, 0.2, function (p) {
			for (i = 0; i < 6; i++) { var z = -1.3 + i * 0.52, x = 2.5 - (i * 7 % 3) * 0.08; p.line(i % 2 ? wood : f.mix(wood, wet, 0.4), [[-x, -0.27, z], [x, -0.27, z]], 12.4); if (!n) p.line(lit, [[-x + 0.1, -0.12, z], [x - 0.1, -0.12, z]], 2.4); }
			[-1.75, 1.75].forEach(function (q) { p.line(wet, [[q, 0.05, -1.5], [q, 0.05, 1.5]], 6); });
			[-1.35, 1.55].forEach(function (q) { p.box(wet, q, 0.05, 0.3, 0.3, -0.25, 0.2, wet); }); card.flat(p.sub([0.14, 0.2, -0.1], [-0.12, 0, 0.055]), f); [-1.35, 1.55].forEach(function (q) { p.box(wood, q, 0.02, 0.34, 0.36, 0.3, 0.2, wet, lit); });
			var m = p.sub([-2.28, -0.55, 0.72], [0, 0, 0.05]); m.rod(wet, wood, 0, 2.3, 0.2, 0.18).rod(f.mix('gold', 'white', 0.3), null, 2.28, 2.58, 0.15, 0.15).rod('c1', null, 2.56, 2.8, 0.29, 0.08); if (!n) [1.62, 1.76, 1.9].forEach(function (y) { m.line('white', [[-0.2, y, 0.1], [0.2, y, 0.1]], 2); }); p.line('white', [[-2.2, 1.18, 0.86], [-1.9, 0.62, 1.05], [-1.55, 0.3, 1.0], [-1.2, 0.16, 0.8]], n ? 3 : 1.8);
		}); void o;
	}
	var BIG = new Map([['car', 1.5], ['van', 1.48], ['letter', 1.24], ['door', 1.24], ['phone', 1.2], ['parcel', 1.22], ['house', 1.42], ['flats', 1.42], ['tower', 1.42], ['frame', 1.42]]);
	/* the whole picture at n px, kept, so that an island that is only moved is only copied */
	function made(q, n, tight) {
		var key = [q.what, q.tone, q.night, q.on, n, tight].join('|'); if (kept.has(key)) return kept.get(key);
		var c = document.createElement('canvas'), x = c.getContext('2d'), s = tight ? 0.97 / 226 : 0.82 / 208, small = n / Math.min(2, Math.max(1, window.devicePixelRatio || 1)) < 64, say = facts({}, q.what), type = ON.get(q.what), t = Things.of(type), tone = q.tone === 'hero' ? 'navy' : q.tone, svg = document.createElementNS('http://www.w3.org/2000/svg', 'g'), front;
		if (q.on) tone = mix(own(q.tone === 'hero' ? 'c2' : q.tone, false), WHITE, 0.56); c.width = c.height = n; x.lineCap = x.lineJoin = 'round'; x.setTransform(n * s, 0, 0, n * s, n * 0.5, n * (tight ? 0.985 - 80 * s : 0.92 - 80 * s));
		var f = window.Flat.pen(svg, tone, q.night, small); if (q.what !== 'raft') front = land(x, shades(q.tone, q.night, q.on), q.what);
		if (q.what === 'raft' && Things.card && t === Things.of('credit_card', 'a')) { flatRaft(f, say); x.translate(0, 54); x.scale(1.98, 1.98); } else { t.flat(f, say); x.translate(0, q.what === 'raft' ? 50 : 9); x.scale(BIG.get(q.what) || 1.4, BIG.get(q.what) || 1.4); }
		lay(x, svg); if (front) { x.setTransform(n * s, 0, 0, n * s, n * 0.5, n * (tight ? 0.985 - 80 * s : 0.92 - 80 * s)); front(); } if (kept.size > 120) kept.clear(); kept.set(key, c); return c;
	}
	function paint(c, q, tight) { var t = Things.of(ON.get(q.what)); if (!flatNow() || !t || !t.flat || !c.width) return; var x = c.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'copy'; x.drawImage(made(q, c.width, tight), 0, 0); x.globalCompositeOperation = 'source-over'; }
	function plain(t, what) { return String(t || (what === 'raft' ? 'hero' : 'c1')).replace('k-', '').replace('navy', 'hero'); }

	var live = Isle.live, picture = Isle.picture;
	Isle.live = function (o) {
		var me = live(o), what = ON.has(o.what) ? o.what : 'parcel', q = { what: what, tone: plain(o.tone, what), night: o.night === undefined ? dark() : !!o.night, on: !!o.on }, due = false, mine = { draw: function () { due = false; paint(me.node, q, false); } };
		/* 1d draws in a moment of its own after each of these; ours comes right after it */
		function after() { if (!due && state !== '3d') { due = true; queueMicrotask(mine.draw); } }
		['turn', 'sun', 'night', 'px', 'again'].forEach(function (k) { var go = me[k]; me[k] = function (v) { if (k === 'night') q.night = !!v; go(v); after(); return me; }; }); var free = me.free; me.free = function () { lives = lives.filter(function (l) { return l !== mine; }); free(); }; lives.push(mine); mine.draw(); return me;
	};
	function still(s) { var c = s.ref.deref(); if (!c) return false; if (flatNow()) { var on = s.on === undefined ? !!(c.closest && c.closest('.p-fld')) : !!s.on; paint(c, { what: s.what, tone: s.tone, on: on, night: !on && (s.night === undefined ? dark() : !!s.night) }, true); } return true; }
	Isle.picture = function (what, tone, size, o) { o = o || {}; var c = picture(what, tone, size, o), s; what = ON.has(what) ? what : 'parcel'; s = { ref: window.WeakRef ? new WeakRef(c) : { deref: function () { return c; } }, what: what, tone: plain(tone, what), on: o.on, night: o.night }; stills.push(s); still(s); setTimeout(function () { still(s); }, 0); return c; };
	function all() { kept.clear(); lives.forEach(function (l) { l.draw(); }); stills = stills.filter(still); }
	/* 1d says when 3D is here and when it has given way */
	var real = Isle.real; Object.defineProperty(Isle, 'real', { configurable: true, enumerable: true, get: function () { return real; }, set: function (v) { real = v; state = v ? '3d' : 'flat'; if (!v) setTimeout(function () { setTimeout(all, 0); }, 0); } });
	Isle.ready.then(function (v) { if (!v) { state = 'flat'; all(); } }); setTimeout(function () { slow = true; if (state === 'wait') all(); }, 500);
	new MutationObserver(function () { if (flatNow()) stills = stills.filter(still); }).observe(root, { attributes: true, attributeFilter: ['class'] });
})();
