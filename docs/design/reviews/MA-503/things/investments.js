/* MA-503, investments: what is owned of other people's businesses, and of metal. Contract: kit/things.js.
   One rule for all of them, as the clipped trees had it: of the height of the offices (or of the metal, or of the pie), the fresh green part at the top is exactly the share that rose;
   a bare steel frame over the roof is, to the same scale, what it fell by; and what has no gain on record (up and down are null) is built in pale stone with its blinds down, so it is told apart
   before anything is read. Where nobody says anything of its gain (neither up nor down is given: a picker, a list of kinds) it stands in its own colours and claims nothing.
   share            a: one company's office tower and its price board   b: a price chart of candles on a stand
   mutual_fund      a: a round basket of small company buildings        b: a pie cut in slices, on a stand
   oeic             a: the same in a British wicker hamper, lid open    b: the same pie, on an easel
   etf              a whole small skyline on one tray
   commodity        a: bars of gold (silver when form is 'silver') in a pyramid   b: two bars and a stack of coins
   investment_account  a: a leather briefcase, a bar standing in it for each thing it holds (n), up to seven   b: a market hall with an arch and an awning for each */
(function () {
	'use strict';
	var Pic = window.Pic, Things = window.Things, PI = Math.PI;
	/* a flat picture that has to show a frame over its roof: all of it smaller, by one measure, so that the frame is still true to the height under it */
	function roomy(draw, top) { return function (f, o) { var d = o.hidden || o.gone ? 0 : Math.min(1.2, o.down || 0), k = d ? Math.min(1, 99 / (top * (1 + d))) : 1; if (k > 0.995) return draw(f, o); f.group('scale(' + Math.round(k * 1000) / 1000 + ')', function () { draw(f, Object.assign({}, o, { wide: 1 / k })); }); }; }
	function unit(v) { return Math.max(0, Math.min(1, v || 0)); }
	function mix(a, b, t) { return a.clone().lerp(b, t); }

	/* what the record says, and the colours that say it. o.gone: nothing is left of it */
	function Say(C, o) {
		/* gold under the blue light of the night turns to olive: it is warmed before it is used */
		if (o.S.night && !C.warm) { C.warm = true; [C.gold, C.paint, C.tone, C.deep, C.lit].forEach(function (c) { c.r *= 1.6; c.b *= 0.55; }); }
		var S = o.S, hid = !!o.hidden, known = !hid && ((o.up !== undefined && o.up !== null) || (o.down !== undefined && o.down !== null)), q = { S: S, hid: hid, known: known, up: known ? unit(o.up) : 0, down: known ? Math.max(0, Math.min(1.2, o.down || 0)) : 0, gone: known && !!o.gone };
		q.plain = !known && !hid && (o.up === null || o.down === null);
		q.leaf = S.night ? mix(S.c('c3'), C.gold, 0.08) : mix(S.c('leaf'), S.c('c3'), 0.45); q.leafTop = S.night ? mix(S.c('c3'), C.white, 0.22) : mix(q.leaf, C.gold, 0.1); q.leafPane = S.night ? mix(S.c('c3'), C.white, 0.5) : mix(S.c('leaf'), C.white, 0.56);
		q.pane = C.cab; q.blind = mix(C.pale, C.lit, 0.35); q.stone = mix(C.wall, C.pale, 0.25); q.steel = S.night ? C.pale : C.line; q.trim = C.white;
		q.ochre = C.paint; q.rust = mix(C.tone, C.paint, 0.18); q.straw = S.night ? mix(S.c('c4', 'pale'), S.c('sand'), 0.35) : mix(S.c('sand'), S.c('c4', 'lit'), 0.3); q.wicker = mix(q.straw, S.c('c4'), 0.5);
		return q;
	}

	/* the part of an outline over (or under) a level */
	function half(pts, y, over) {
		var out = [], i; for (i = 0; i < pts.length; i++) { var a = pts[i], b = pts[(i + 1) % pts.length], A = over ? a[1] >= y : a[1] <= y, B = over ? b[1] >= y : b[1] <= y; if (A) out.push(a); if (A !== B) { var f = (y - a[1]) / (b[1] - a[1]); out.push([a[0] + (b[0] - a[0]) * f, y]); } }
		return out;
	}
	/* the level over which a thing is fresh: nowhere, when nothing rose */
	function level(top, h, up) { return up > 0 ? top - h * up : 1e6; }
	/* a solid box, or an outline, in two colours that meet at a level */
	function box2(p, w, h, d, at, y, lo, hi, more) {
		var y0 = at[1], y1 = y0 + h; if (y > y0 + 0.004) p.box(w, Math.min(h, y - y0), d, Object.assign({ at: at }, more, lo)); if (y < y1 - 0.004) { var f = Math.max(y0, y); p.box(w, y1 - f, d, Object.assign({ at: [at[0], f, at[2]] }, more, hi)); }
	}
	function cut2(p, pts, d, at, y, lo, hi, more) { y -= at[1]; [[false, lo], [true, hi]].forEach(function (q) { var l = half(pts, y, q[0]); if (l.length > 2 && l.some(function (c) { return Math.abs(c[1] - y) > 0.004; })) p.cut(l, d, Object.assign({ at: at }, more, q[1])); }); }

	/* one office block from y0 to y1: its floors are bands of glass right round it. y is the level over which it is fresh; sides: a round one */
	function block(p, C, q, o) {
		var w = o.w, d = o.d || o.w, x = o.x || 0, z = o.z || 0, y0 = o.y0 || 0, h = o.y1 - y0, y = o.cut, n = o.floors, step = h / n, glass = o.glass || 0.56, i, body = o.body || q.ochre, lo = { col: q.plain ? mix(q.stone, C.pale, 0.35) : mix(body, C.deep, 0.35), top: q.plain ? q.stone : body }, hi = { col: q.leaf, top: q.leafTop };
		function solid(w1, d1, h1, y2, a, b2, more) {
			if (!o.sides) return box2(p, w1, h1, d1, [x, y2, z], y, a, b2, more);
			if (y > y2 + 0.004) p.drum(w1 / 2, w1 / 2, Math.min(h1, y - y2), Object.assign({ at: [x, y2, z], sides: o.sides }, more, a)); if (y < y2 + h1 - 0.004) { var f = Math.max(y2, y); p.drum(w1 / 2, w1 / 2, y2 + h1 - f, Object.assign({ at: [x, f, z], sides: o.sides }, more, b2)); }
		}
		solid(w, d, h, y0, lo, hi);
		for (i = 0; i < n; i++) solid(w + 0.02, d + 0.02, step * glass, y0 + step * (i + (1 - glass) * 0.5), { col: q.plain ? q.blind : q.pane, glow: !q.plain }, { col: q.leafPane, glow: true });
	}
	/* what it fell by: posts and a ring, nothing in them */
	function frame(p, q, w, d, x, z, y0, h, t) {
		if (h < 0.01) return; t = t || 0.035; var n = t < 0.03 ? 1 : Math.max(1, Math.round(h / 0.34)), i;
		[[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (c) { p.box(t, h, t, { at: [x + c[0] * (w - t) / 2, y0, z + c[1] * (d - t) / 2], col: q.steel }); });
		for (i = 1; i <= n; i++) { var y = y0 + h * i / n - t; (t < 0.03 ? [1] : [-1, 1]).forEach(function (s) { p.box(w, t, t, { at: [x, y, z + s * (d - t) / 2], col: q.steel }).box(t, t, d, { at: [x + s * (w - t) / 2, y, z], col: q.steel }); }); }
	}
	/* the price board: a dark screen, and the way the price has gone. Nothing on it when no gain is on record; and a line that ends level with where it began when nobody says */
	var LEVEL = [[-0.8, 0.46], [-0.42, 0.68], [-0.06, 0.3], [0.34, 0.62], [0.8, 0.46]];
	function board(p, C, q, w, h, o) {
		o = o || {}; p.cut(Pic.round(w + 0.1, h + 0.1, 0.05, 1), 0.07, { at: [0, -0.05, 0], col: q.plain ? q.stone : q.trim }).box(w, h, 0.09, { at: [0, 0, 0], col: q.plain ? mix(C.ink, C.pale, 0.4) : C.ink });
		if (q.plain) return p.box(w * 0.5, 0.05, 0.11, { at: [0, h * 0.47, 0], col: q.stone }); if (!q.known) return p.cut(Pic.strip(LEVEL.map(function (c) { return [c[0] * w / 2, c[1] * h]; }), 0.075), 0.12, { at: [0, -0.04, 0], col: C.gold, glow: true });
		var fell = q.down > 0, X = w / 2, l = (fell ? [[-0.8, 0.82], [-0.34, 0.5], [-0.02, 0.64], [0.52, 0.28]] : [[-0.8, 0.2], [-0.34, 0.46], [-0.02, 0.32], [0.52, 0.72]]).map(function (c) { return [c[0] * X, c[1] * h]; }), col = fell ? (q.S.night ? C.coral : q.S.c('c1', 'lit')) : q.S.night ? q.leafPane : mix(q.leafTop, C.white, 0.35), t = o.t || 0.075;
		p.cut(Pic.strip(l, t), 0.12, { at: [0, -t / 2, 0], col: col, glow: true }); var e = l[3], k = h * 0.3, up = fell ? -1 : 1; p.cut([[e[0] + k * 0.72, e[1] + up * k * 0.62], [e[0] - k * 0.42, e[1] + up * k * 0.42], [e[0] + k * 0.3, e[1] - up * k * 0.52]], 0.12, { col: col, glow: true }); return p;
	}

	/* ---- a share: one company ---- */
	/* the roof inside its parapet: the colour seen from above, so green where the top floors are; a rise too small to fill a floor does not paint a whole roof */
	function deck(p, C, q, w, d, x, z, y, up) { up = up && q.up >= 0.05; p.box(w + 0.07, 0.07, d + 0.07, { at: [x, y - 0.05, z], col: q.trim }).box(w - 0.07, 0.03, d - 0.07, { at: [x, y + 0.005, z], col: up ? q.leafTop : q.plain ? q.stone : q.ochre }); }
	var TOWER = {
		/* set back once, a mast on top */
		'': function (p, C, q, H, y) {
			block(p, C, q, { w: 0.92, d: 0.8, y0: 0.26, y1: 1.74, cut: y, floors: 7, glass: 0.5 }); block(p, C, q, { w: 0.66, d: 0.56, y0: 1.74, y1: H, cut: y, floors: 3, glass: 0.5 });
			[[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (c) { p.box(0.1, 1.5, 0.1, { at: [c[0] * 0.43, 0.24, c[1] * 0.37], col: q.trim }); }); deck(p, C, q, 0.92, 0.8, 0, 0, 1.74, y < 1.74); deck(p, C, q, 0.66, 0.56, 0, 0, H, q.up);
			return { w: 0.66, d: 0.56, foot: [1.08, 0.96], mast: true };
		},
		/* a drum of glass */
		round: function (p, C, q, H, y) { block(p, C, q, { w: 1.0, y0: 0.26, y1: H, cut: y, floors: 9, sides: 12, glass: 0.5, body: q.rust }); p.drum(0.54, 0.54, 0.06, { at: [0, H - 0.05, 0], col: q.trim, sides: 12 }).drum(0.46, 0.46, 0.03, { at: [0, H + 0.005, 0], col: q.up >= 0.05 ? q.leafTop : q.plain ? q.stone : q.ochre, sides: 12 }); return { w: 0.7, d: 0.7, foot: [1.12, 1.06] }; },
		/* three steps, as the old exchanges had */
		step: function (p, C, q, H, y) { [[1.1, 0.88, 0.26, 1.02, 3], [0.84, 0.7, 1.02, 1.74, 3], [0.56, 0.48, 1.74, H, 3]].forEach(function (l) { block(p, C, q, { w: l[0], d: l[1], y0: l[2], y1: l[3], cut: y, floors: l[4], glass: 0.5 }); deck(p, C, q, l[0], l[1], 0, 0, l[3], y < l[3]); }); return { w: 0.56, d: 0.48, foot: [1.22, 1.02], mast: true }; },
		/* a roof that slopes, its floors in bands of glass */
		wedge: function (p, C, q, H, y) {
			var w = 0.92, d = 0.7, l = [[-w / 2, 0], [w / 2, 0], [w / 2, H - 0.8], [-w / 2, H - 0.26]], m = 0.54 / w, i; cut2(p, l, d, [0, 0.26, 0], y, { col: mix(q.plain ? q.stone : q.rust, C.deep, q.plain ? 0 : 0.3), top: q.plain ? q.stone : q.ochre }, { col: q.leaf, top: q.leafTop });
			for (i = 0; i < 8; i++) { var a = 0.1 + i * 0.235, b = a + 0.115, e = [[-w / 2 - 0.01, a], [w / 2 + 0.01, a], [w / 2 + 0.01, b], [-w / 2 - 0.01, b]], top = H - 0.26 - 0.27 - 0.06; e = e.map(function (c) { return [c[0], Math.min(c[1], top - c[0] * m)]; }); if (e[0][1] < a - 0.001) continue; if (e[1][1] < a) { var xx = (top - a) / m; if (xx < -w / 2 + 0.06) continue; e[1] = [xx, a]; e[2] = [Math.max(-w / 2, Math.min(xx, (top - b) / m)), Math.min(b, top - Math.max(-w / 2, (top - b) / m) * m)]; } cut2(p, e, d + 0.02, [0, 0.26, 0], y, { col: q.plain ? q.blind : q.pane, glow: !q.plain }, { col: q.leafPane, glow: true }); }
			return { w: w, d: d, foot: [1.06, 0.88], slope: [H, H - 0.54] };
		},
		/* two slim slabs, one a little behind and higher */
		twin: function (p, C, q, H, y) { var h = H * 0.82; block(p, C, q, { w: 0.5, d: 0.62, x: -0.28, z: -0.1, y0: 0.26, y1: H, cut: y, floors: 9, glass: 0.5 }); block(p, C, q, { w: 0.5, d: 0.62, x: 0.28, z: 0.1, y0: 0.26, y1: h, cut: level(h, h, q.up), floors: 7, glass: 0.5, body: q.rust }); deck(p, C, q, 0.5, 0.62, -0.28, -0.1, H, q.up); deck(p, C, q, 0.5, 0.62, 0.28, 0.1, h, q.up); return { w: 0.5, d: 0.62, x: -0.28, z: -0.1, foot: [1.18, 0.96] }; }
	};
	/* form: '', 'round', 'step', 'wedge' or 'twin'; with ' bare' after it there is no price board, for the ones in a street of many */
	function tower(p, C, o) {
		var q = Say(C, o), H = 2.36, form = String(o.form || ''), bare = / bare$/.test(form), f = form.replace(/ ?bare$/, ''), make = f === 'round' ? TOWER.round : f === 'step' ? TOWER.step : f === 'wedge' ? TOWER.wedge : f === 'twin' ? TOWER.twin : TOWER[''], t, a = bare ? p : p.sub([-0.28, 0, 0]);
		if (q.gone) { frame(a, q, 0.92, 0.8, 0, 0, 0.05, H, 0.045); a.box(1.12, 0.05, 1.0, { col: q.trim }); }
		else {
			t = make(a, C, q, H, level(H, H, q.up)); a.box(t.foot[0] + 0.14, 0.05, t.foot[1] + 0.14, { col: C.wash }); box2(a, t.foot[0], 0.22, t.foot[1], [0, 0.05, 0], level(H, H, q.up), { col: q.trim }, { col: q.leaf });
			/* the way in, under a canopy */
			a.box(0.42, 0.2, 0.05, { at: [0, 0.05, t.foot[1] / 2], col: q.plain ? q.blind : q.pane, glow: !q.plain }).box(0.6, 0.045, 0.24, { at: [0, 0.26, t.foot[1] / 2 + 0.06], col: q.plain ? q.stone : q.ochre });
			if (q.down) frame(a, q, t.w, t.d, t.x || 0, t.z || 0, t.slope ? (t.slope[0] + t.slope[1]) / 2 : H, H * q.down, 0.04); else if (t.mast && !o.mid) a.box(0.26, 0.1, 0.22, { at: [0, H, 0], col: q.trim }).drum(0.028, 0.014, 0.4, { at: [0, H + 0.1, 0], col: q.steel, sides: 5 }).ball(0.045, { at: [0, H + 0.51, 0], fine: 0, col: C.gold, glow: true });
		}
		if (bare) return;
		/* the price board stands on the pavement beside it */
		var b = p.sub([0.6, 0, 0.62], -0.14); [-0.34, 0.34].forEach(function (x) { b.box(0.06, 0.56, 0.06, { at: [x, 0, -0.02], col: q.steel }); }); b.box(0.9, 0.04, 0.26, { at: [0, 0, -0.02], col: C.wash }); board(b.sub([0, 0.54, 0]), C, q, 0.94, 0.62);
	}
	/* in a street of many: the same shapes, a third of the work */
	function towerLow(p, C, o) {
		var q = Say(C, o), H = 2.36, y = level(H, H, q.up), f = String(o.form || '').replace(/ ?bare$/, ''), lo = { col: q.plain ? q.stone : mix(f === 'round' || f === 'wedge' ? q.rust : q.ochre, C.deep, 0.3), top: q.plain ? C.white : q.ochre }, hi = { col: q.leaf, top: q.leafTop }, roof = q.up >= 0.05 ? q.leafTop : q.plain ? q.trim : q.ochre;
		if (q.gone) { [-1, 1].forEach(function (s) { p.box(0.08, H, 0.08, { at: [s * 0.44, 0, 0], col: q.steel }); }); return p.box(0.95, 0.08, 0.08, { at: [0, H - 0.08, 0], col: q.steel }); }
		function ring(n, w, d, y0) { p.add(new o.S.T.CylinderGeometry(n === 4 ? Math.SQRT1_2 : 0.5, n === 4 ? Math.SQRT1_2 : 0.5, 0.17, n, 1, true).rotateY(n === 4 ? PI / 4 : 0).translate(0, 0.085, 0), { at: [0, y0, 0], scale: [w + 0.025, 1, d + 0.025], col: y0 + 0.08 > y ? q.leafPane : q.plain ? q.blind : q.pane, glow: y0 + 0.08 > y || !q.plain }); }
		function bands(n, w, d, y0, y1, k) { if (o.tiny) k = 1; for (var i = 0; i < k; i++) ring(n, w, d, y0 + (y1 - y0) * (i + 0.5) / k - 0.085); }
		if (f === 'round') { if (y > 0.01) p.drum(0.5, 0.5, Math.min(y, H), { sides: 7, col: lo.col, top: lo.top }); if (q.up) p.drum(0.5, 0.5, H - y, { at: [0, y, 0], sides: 7, col: hi.col, top: hi.top }); bands(7, 1, 1, 0.2, H, 4); }
		else if (f === 'step') { box2(p, 1.1, 1.3, 0.88, [0, 0, 0], y, lo, hi); box2(p, 0.68, H - 1.3, 0.58, [0, 1.3, 0], y, lo, hi); bands(4, 1.1, 0.88, 0.2, 1.3, 3); bands(4, 0.68, 0.58, 1.3, H, 3); }
		else if (f === 'wedge') { cut2(p, [[-0.46, 0], [0.46, 0], [0.46, H - 0.54], [-0.46, H]], 0.7, [0, 0, 0], y, lo, hi); bands(4, 0.92, 0.7, 0.2, H - 0.6, 4); }
		else { box2(p, 0.92, H, 0.8, [0, 0, 0], y, lo, hi); bands(4, 0.92, 0.8, 0.2, H, 6); if (!o.tiny) p.box(1.0, 0.07, 0.88, { at: [0, H - 0.05, 0], col: q.trim }).box(0.84, 0.03, 0.72, { at: [0, H + 0.01, 0], col: roof }); }
		if (q.down) { [-1, 1].forEach(function (s) { p.box(0.06, H * q.down, 0.06, { at: [s * 0.3, H, 0], col: q.steel }); }); p.box(0.66, 0.05, 0.06, { at: [0, H * (1 + q.down) - 0.05, 0], col: q.steel }); }
	}

	/* the candles: a rod through each. Only the last one speaks: it opened at what was put in and closes at what it is worth now, both counted from the plinth, as a candle does */
	var CANDLES = [[0.1, 0.38, 0.02, 0.5], [0.3, 0.56, 0.2, 0.7], [0.22, 0.46, 0.12, 0.6], [0.42, 0.74, 0.34, 0.86]];
	function candles(p, C, o) {
		var q = Say(C, o), B = 0.22, H = 1.62, x = 0.86, open = 1 - q.up;
		p.box(2.3, 0.1, 0.66, { col: C.line }).box(2.18, 0.12, 0.54, { at: [0, 0.1, 0], col: q.trim });
		function one(x1, lo, hi, a, b, w, how) { p.drum(0.035, 0.035, H * (b - a) + (a < 0.1 ? 0.04 : 0), { at: [x1, B + H * a - (a < 0.1 ? 0.04 : 0), 0], col: q.steel, sides: 5 }).box(w, H * (hi - lo), w, Object.assign({ at: [x1, B + H * lo, 0] }, how)); }
		CANDLES.forEach(function (c, j) { one(-0.88 + j * 0.42, c[0], c[1], 0, c[3], 0.3, q.plain ? { col: q.stone } : j === 2 ? { col: C.line, top: C.deep } : { col: q.rust, top: q.ochre }); });
		if (!q.known) return one(x, 0.62, 1, 0, 1.1, 0.34, { col: q.plain ? C.white : q.rust, top: q.plain ? q.stone : q.ochre });
		p.drum(0.035, 0.035, H * 1.1, { at: [x, B, 0], col: q.steel, sides: 5 }); if (q.up) p.box(0.36, Math.max(0.02, H * q.up), 0.36, { at: [x, B + H * open, 0], col: q.leaf, top: q.leafTop, glow: true });
		/* it fell: the candle is bare, from what it is worth (the amber plate) up to what was put in */
		if (q.down || q.gone) { frame(p, q, 0.36, 0.36, x, 0, q.gone ? B : B + H, q.gone ? H : H * q.down, 0.045); if (q.down && !q.gone) p.box(0.36, 0.05, 0.36, { at: [x, B + H - 0.05, 0], col: q.ochre }).drum(0.035, 0.035, H * q.down, { at: [x, B + H, 0], col: q.steel, sides: 5 }); }
		if (!q.up && !q.down) p.box(0.5, 0.05, 0.36, { at: [x, B + H - 0.05, 0], col: q.ochre });
	}
	function candlesLow(p, C, o) { var q = Say(C, o); p.box(2.3, 0.2, 0.6, { col: q.trim }); CANDLES.slice(1).forEach(function (c, j) { p.box(0.07, 1.62 * c[3], 0.07, { at: [-0.7 + j * 0.5, 0.2, 0], col: q.steel }).box(0.34, 1.62 * (c[1] - c[0]), 0.34, { at: [-0.7 + j * 0.5, 0.2 + 1.62 * c[0], 0], col: q.plain ? q.stone : j === 1 ? C.deep : q.ochre }); }); p.box(0.08, 1.74, 0.08, { at: [0.84, 0.2, 0], col: q.steel }); if (q.up || !q.known) p.box(0.4, 1.62 * (q.up || 0.38), 0.4, { at: [0.84, 1.82 - 1.62 * (q.up || 0.38), 0], col: q.up ? q.leaf : q.plain ? q.stone : q.ochre, top: q.up ? q.leafTop : null }); }

	/* ---- a fund: many companies in one basket ---- */
	/* a small company: its own body, three floors, its own roof. The share that rose is of what stands over the rim */
	function mini(p, C, q, o) {
		var w = o.w, d = o.d || w * 0.86, y0 = o.y0, h = o.h, y = level(y0 + h, h, q.up), lo = q.plain ? { col: q.stone, top: C.white } : o.pale ? { col: mix(C.wall, C.pale, 0.3), top: C.white } : { col: mix(o.body || q.ochre, C.deep, 0.3), top: o.body || q.ochre }, hi = { col: q.leaf, top: q.leafTop }, a = p.sub([o.x, 0, o.z], o.turn || 0), i, n = Math.max(2, Math.round(h / (o.mid || q.down ? 0.42 : 0.24)));
		if (q.gone) return frame(a, q, w, d, 0, 0, y0, h, 0.03);
		box2(a, w, h + 0.2, d, [0, y0 - 0.2, 0], y, lo, hi);
		/* its windows, one by one, on the three sides that are seen: in bands a small building reads as a layer cake */
		for (i = 0; i < n; i++) [[0, 0, d / 2, w, 0], [-w / 2, 0, 0, d, -PI / 2], [w / 2, 0, 0, d, PI / 2]].forEach(function (s, j) { var b = a.sub([s[0], y0 + h * (i + 0.24) / n, s[2]], s[4]), e = s[3], up = y0 + h * (i + 0.52) / n > y; (o.one || (o.mid && j) ? [0] : [-1, 1]).forEach(function (c) { b.add(new q.S.T.PlaneGeometry(e * (o.one ? 0.46 : 0.27), h / n * 0.56).translate(0, h / n * 0.28, 0), { at: [c * e * 0.225, 0, 0.008], col: up ? q.leafPane : q.plain ? q.blind : q.pane, glow: (up || !q.plain) && !o.quiet }); }); });
		if (q.down) frame(a, q, w, d, 0, 0, y0 + h, h * q.down, 0.026);
		else if (o.roof === 'spire') a.drum(w * 0.5, 0, w * 0.95, { at: [0, y0 + h, 0], sides: 4, turn: [0, PI / 4, 0], col: q.up ? q.leafTop : q.plain ? q.stone : C.gold });
		else if (o.roof === 'gable') a.cut([[-w / 2 - 0.03, 0], [w / 2 + 0.03, 0], [0, w * 0.5]], d + 0.05, { at: [0, y0 + h, 0], col: q.up ? q.leaf : q.plain ? q.stone : q.rust });
		else if (o.roof === 'dome') a.drum(w * 0.46, w * 0.3, w * 0.24, { at: [0, y0 + h, 0], sides: 8, col: q.up ? q.leafTop : q.plain ? q.stone : C.gold }).drum(w * 0.3, 0, w * 0.16, { at: [0, y0 + h + w * 0.24, 0], sides: 8, col: q.up ? q.leafTop : q.plain ? q.stone : C.gold });
		else a.box(w + 0.05, 0.045, d + 0.05, { at: [0, y0 + h - 0.01, 0], col: q.trim });
	}
	function basket(p, C, o) {
		var q = Say(C, o), n = o.mid ? 10 : 14, rows = o.mid ? 2 : q.down ? 3 : 4, i, j, r0 = 0.66, r1 = 0.9, h = 0.68, dark = mix(q.wicker, C.line, 0.12);
		p.drum(r0, r0 * 1.02, 0.07, { sides: n, col: dark }); p.drum(r0, r1, h, { at: [0, 0.05, 0], sides: n, col: dark });
		/* the weave: over one, under the next, and the other way in the row above */
		for (j = 0; j < rows; j++) for (i = 0; i < n; i++) if ((i + j) % 2) { var a = (i + 0.5) / n * PI * 2, y = 0.1 + j * 0.6 / rows, r = (r0 + (r1 - r0) * (y + 0.02) / h) * Math.cos(PI / n); p.box(r * 2 * Math.tan(PI / n) * 1.04, 0.5 / rows, 0.05, { at: [Math.sin(a) * r, y, Math.cos(a) * r], turn: [0, a, 0], col: q.straw, top: mix(q.straw, C.white, 0.25) }); }
		p.add(new o.S.T.TorusGeometry(r1 + 0.005, 0.075, o.mid ? 4 : 5, n).rotateX(PI / 2), { at: [0, h + 0.03, 0], col: q.straw, top: C.white });
		/* the handle */
		p.add(new o.S.T.TorusGeometry(0.9, 0.055, o.mid ? 4 : 5, o.mid ? 9 : 14, PI), { at: [0, h, 0], scale: [1, 1.5, 1], col: q.wicker, top: q.straw }); [-1, 1].forEach(function (s) { p.box(0.14, 0.2, 0.16, { at: [s * 0.9, h - 0.08, 0], col: dark }); });
		p.drum(0.84, 0.84, 0.03, { at: [0, h - 0.06, 0], sides: n, col: dark });
		[[-0.5, -0.22, 0.34, 0.72, '', q.rust], [-0.08, -0.34, 0.36, 1.08, 'spire', q.ochre], [0.42, -0.26, 0.36, 0.8, '', null, 1], [-0.32, 0.26, 0.36, 0.46, 'gable', null, 1], [0.14, 0.2, 0.34, 0.66, '', q.ochre], [0.54, 0.2, 0.3, 0.42, 'dome', q.rust]].forEach(function (b) { mini(p, C, q, { x: b[0], z: b[1], w: b[2], y0: h + 0.02, h: b[3], roof: b[4], body: b[5], pale: b[6], mid: o.mid }); });
	}
	function hamper(p, C, o) {
		var q = Say(C, o), W = 1.9, D = 1.04, h = 0.64, i, j, dark = mix(q.wicker, C.line, 0.12), pale = mix(q.straw, C.white, 0.25);
		p.box(W - 0.06, h, D - 0.06, { at: [0, 0.04, 0], col: dark });
		function weave(a, w, n) { for (j = 0; j < 4; j++) for (i = 0; i < n; i++) if ((i + j) % 2) a.box(w / n * 1.02, 0.125, 0.05, { at: [(-0.5 + (i + 0.5) / n) * w, 0.07 + j * 0.148, 0], col: q.straw, top: pale }); }
		weave(p.sub([0, 0, D / 2 - 0.03]), W - 0.1, 9); weave(p.sub([W / 2 - 0.03, 0, 0], PI / 2), D - 0.1, 5); weave(p.sub([-W / 2 + 0.03, 0, 0], PI / 2), D - 0.1, 5);
		[-1, 1].forEach(function (s) { p.box(W + 0.06, 0.09, 0.1, { at: [0, h, s * (D / 2 - 0.03)], col: q.straw, top: C.white }).box(0.1, 0.09, D, { at: [s * (W / 2 - 0.02), h, 0], col: q.straw, top: C.white }); });
		/* the lid, leaning back, lined; two straps hang from the front */
		var l = p.sub([0, h + 0.06, -D / 2 + 0.02], [-0.2, 0, 0]); l.box(W, 0.92, 0.08, { col: q.wicker }).box(W - 0.16, 0.76, 0.1, { at: [0, 0.08, 0.01], col: C.wash }).box(W + 0.05, 0.08, 0.14, { at: [0, 0.88, 0], col: q.straw, top: C.white }); [-1, 1].forEach(function (s) { l.box(0.08, 0.92, 0.13, { at: [s * (W / 2 - 0.02), 0, 0], col: q.straw }); });
		[-0.5, 0.5].forEach(function (x) { p.box(0.13, 0.5, 0.05, { at: [x, 0.24, D / 2 + 0.02], col: C.deep }).box(0.2, 0.1, 0.06, { at: [x, 0.32, D / 2 + 0.03], col: C.gold }); });
		p.box(W - 0.14, 0.03, D - 0.14, { at: [0, h - 0.02, 0], col: dark });
		[[-0.62, -0.18, 0.38, 0.66, '', q.rust], [-0.16, -0.22, 0.38, 0.98, 'spire', q.ochre], [0.3, -0.18, 0.38, 0.74, '', null, 1], [0.7, -0.16, 0.32, 0.5, 'gable', q.ochre], [-0.42, 0.22, 0.36, 0.4, 'gable', null, 1], [0.04, 0.22, 0.34, 0.52, 'dome', q.rust], [0.5, 0.24, 0.32, 0.34, '', q.ochre]].forEach(function (b) { mini(p, C, q, { x: b[0], z: b[1], w: b[2], y0: h + 0.02, h: b[3], roof: b[4], body: b[5], pale: b[6], mid: o.mid }); });
	}
	function basketLow(p, C, o) {
		var q = Say(C, o); p.drum(0.66, 0.9, 0.7, { sides: 6, col: q.wicker, top: q.straw }).add(new o.S.T.TorusGeometry(0.84, 0.08, 3, 5, PI), { at: [0, 0.68, 0.06], scale: [1, 1.6, 1], col: q.wicker, top: q.straw }); var y = 0.7; [[-0.26, -0.1, 0.5, 0.92], [0.3, -0.06, 0.48, 0.62]].forEach(function (b) { box2(p, b[2], b[3], b[2], [b[0], y, b[1]], level(y + b[3], b[3], q.up), { col: q.plain ? q.stone : q.ochre }, { col: q.leaf, top: q.leafTop }); });
	}
	function hamperLow(p, C, o) { var q = Say(C, o); p.box(1.9, 0.66, 1.0, { col: q.wicker, top: q.straw }).box(1.9, 0.9, 0.1, { at: [0, 0.62, -0.5], turn: [-0.2, 0, 0], col: C.wash }); [[-0.5, 0.1, 0.42, 0.56], [0, 0, 0.42, 0.9], [0.5, 0.1, 0.38, 0.48]].forEach(function (b) { box2(p, b[2], b[3], b[2], [b[0], 0.66, b[1]], level(0.66 + b[3], b[3], q.up), { col: q.plain ? q.stone : q.ochre }, { col: q.leaf, top: q.leafTop }); }); }

	/* a pie chart you could eat from: the green slice is exactly the share that rose, from twelve o'clock on; a slice taken out is what it fell by */
	function pie(p, C, o, easel) {
		var q = Say(C, o), R = 0.86, d = 0.26, f, a = 0, L = [0.3, 0.16, 0.22, 0.12, 0.2], hue = q.plain ? [q.stone, C.pale, C.wash, mix(C.pale, C.lit, 0.4), q.stone] : [C.gold, C.line, C.white, q.rust, mix(C.gold, C.white, 0.5)];
		function slice(x0, x1, col, top, out) { var m = PI / 2 - (x0 + x1) * PI, l = [[0, 0]].concat(Pic.arc(0, 0, R, PI / 2 - x0 * PI * 2, PI / 2 - x1 * PI * 2, Math.max(2, Math.round((x1 - x0) * 26)))); f.cut(l.reverse(), d, { at: [Math.cos(m) * out, Math.sin(m) * out, out ? 0.04 : 0], col: col, top: top }); }
		if (easel) { [[-0.62, 0.16], [0.62, 0.16], [0, -0.62]].forEach(function (c) { p.bar([c[0], 0, c[1]], [c[0] * 0.16, 2.0, -0.16], 0.08, { col: C.deep }); }); p.box(1.3, 0.09, 0.3, { at: [0, 0.34, 0.16], col: q.rust }); f = p.sub([0, 1.28, 0.14], [-0.12, 0, 0]); }
		else { p.drum(0.62, 0.56, 0.1, { sides: 16, col: C.deep }).drum(0.5, 0.2, 0.1, { at: [0, 0.1, 0], sides: 16, col: q.trim }).drum(0.1, 0.1, 0.24, { at: [0, 0.16, 0], sides: 8, col: C.gold }).box(0.5, 0.1, 0.36, { at: [0, 0.36, 0], col: q.trim }); f = p.sub([0, 1.28, 0], [-0.14, 0, 0]); }
		var rose = q.up, lost = q.down / (1 + q.down), left = 1 - rose - lost;
		if (rose) slice(0, rose, q.leaf, q.leafTop, 0.1); a = rose + lost; L.forEach(function (s, i) { var z = a + s * left; if (z - a > 0.004) slice(a, z, hue[i], mix(hue[i], C.white, 0.12), !rose && !lost && !i ? 0.1 : 0); a = z; });
		if (lost) { var l = [[0, 0]].concat(Pic.arc(0, 0, R, PI / 2, PI / 2 - lost * PI * 2, 8)); l.forEach(function (c, i) { var e = l[(i + 1) % l.length]; f.bar([c[0], c[1], 0], [e[0], e[1], 0], 0.05, { col: q.steel, sides: 4 }); }); }
	}

	/* ---- the whole market on one tray ---- */
	function tray(p, C, o) {
		var q = Say(C, o), W = 2.3, D = 0.96, y = 0.1, T = o.S.T;
		function plate(w, d, r) { return Pic.round(w, d, r, 3).map(function (c) { return [c[0], c[1] - d / 2]; }); }
		p.lay(plate(W - 0.2, D - 0.2, 0.2), 0.06, { col: C.line }).lay(plate(W, D, 0.26), 0.07, { at: [0, 0.05, 0], col: q.rust, top: q.ochre }); [-1, 1].forEach(function (s) { p.box(W - 0.4, 0.09, 0.07, { at: [0, 0.1, s * (D / 2 - 0.035)], col: q.trim }).box(0.07, 0.09, D - 0.42, { at: [s * (W / 2 - 0.035), 0.1, 0], col: q.trim }); [-1, 1].forEach(function (c) { p.box(0.3, 0.09, 0.07, { at: [s * (W / 2 - 0.13), 0.1, c * (D / 2 - 0.13)], turn: [0, s * c * PI / 4, 0], col: q.trim }); }); p.add(new T.TorusGeometry(0.2, 0.05, 5, 8, PI), { at: [s * (W / 2 - 0.02), 0.14, 0], turn: [0, PI / 2, 0], scale: [1, 1.15, 1], col: C.line }); });
		[[-0.84, -0.1, 0.3, 0.56, '', q.rust], [-0.46, -0.16, 0.34, 1.0, 'gable', null, 1], [-0.02, -0.16, 0.38, 1.34, 'spire', q.ochre], [0.43, -0.16, 0.34, 1.16, '', q.rust], [0.84, -0.1, 0.3, 0.7, 'dome', null, 1], [-0.62, 0.22, 0.28, 0.34, '', q.ochre], [0.2, 0.22, 0.3, 0.52, 'dome', null, 1], [0.62, 0.22, 0.26, 0.3, '', q.ochre]].forEach(function (b) { mini(p, C, q, { x: b[0], z: b[1], w: b[2], y0: y + 0.02, h: b[3], roof: b[4], body: b[5], pale: b[6], mid: o.mid }); });
	}
	function trayLow(p, C, o) { var q = Say(C, o); p.box(2.3, 0.12, 0.96, { col: q.rust }); [[-0.66, 0, 0.4, 0.6], [-0.18, 0, 0.42, 1.3], [0.3, 0, 0.4, 0.95], [0.74, 0, 0.36, 0.5]].forEach(function (b, i) { box2(p, b[2], b[3], b[2], [b[0], 0.12, b[1]], level(0.12 + b[3], b[3], q.up), { col: q.plain ? q.stone : i % 2 ? q.ochre : q.rust }, { col: q.leaf, top: q.leafTop }); }); }

	/* ---- metal ---- */
	function Metal(C, q, o) { var S = o.S, ag = o.form === 'silver'; return ag ? { col: mix(S.c('stone', 'lit'), C.white, S.night ? 0.2 : 0.24), top: mix(S.c('stone', 'pale'), C.white, 0.5), mark: S.c('stone'), edge: S.c('stone', 'lit') } : { col: S.night ? mix(C.gold, C.paint, 0.6) : mix(C.gold, S.c('c4'), 0.42), top: S.night ? mix(C.gold, C.paint, 0.12) : mix(C.gold, S.c('c4'), 0.06), mark: S.c('c4'), edge: mix(C.gold, S.c('c4'), 0.5) }; }
	/* one bar, long side to the front, its four sides sloping in as a cast bar's do. Its paper band is as wide as `green` of the space a band has; its two ends are always bare metal */
	function ingot(p, M, q, w, h, d, at, green, mark) {
		var s = h * 0.36, k = 1 - 2 * s * 0.8 / d; function lean(v) { v.z *= 1 - (1 - k) * (v.y / h); } var a = p.sub(at); a.cut([[-w / 2, 0], [w / 2, 0], [w / 2 - s, h], [-w / 2 + s, h]], d, { col: M.col, top: M.top, warp: lean });
		if (green > 0.01) { var room = w * 0.64, x = room / 2 - room * green, e = 0.016; a.cut([[x, 0], [room / 2, 0], [room / 2, h + e], [x, h + e]], d + e * 2, { col: q.leaf, top: q.leafTop, warp: lean }); }
		if (mark && green < 0.5) a.box(w * 0.26, h * 0.34, d * 0.9, { at: [green > 0.01 ? -w * 0.2 : 0, h * 0.3, 0.02 + d * 0.02], col: M.mark });
	}
	/* three, two, one: from the top down, the bars in green paper are the share that rose */
	function bars(p, C, o) {
		var q = Say(C, o), M = Metal(C, q, o), w = 0.8, h = 0.37, d = 0.5, left = q.up * 6, y0 = 0.14, r, i;
		p.box(2.66, 0.06, 1.3, { col: C.line }).box(2.56, 0.08, 1.2, { at: [0, 0.06, 0], col: C.deep });
		for (r = 2; r >= 0; r--) { var l = 3 - r; for (i = l - 1; i >= 0; i--) { var g = unit(left), x = (i - (l - 1) / 2) * (w + 0.03), y = y0 + r * h; left -= g; if (q.gone) { frame(p, q, w, d, x, 0.26, y, h - 0.02, 0.03); continue; } ingot(p, M, q, w, h, d, [x, y, r === 2 ? 0 : 0.27], g, true); if (r < 2) ingot(p, M, q, w, h, d, [x, y, -0.27], g, false); } }
		if (q.down && !q.gone) frame(p, q, w, d, 0, 0, y0 + 3 * h, 3 * h * q.down, 0.03);
	}
	function coins(p, C, o) {
		var q = Say(C, o), M = Metal(C, q, o), i, N = 10, t = 0.13, y0 = 0.14, y = y0 + N * t * (1 - q.up); p.box(2.5, 0.06, 1.2, { col: C.line }).box(2.4, 0.08, 1.1, { at: [0, 0.06, 0], col: C.deep });
		ingot(p, M, q, 1.3, 0.42, 0.56, [-0.5, y0, 0], 0, true); ingot(p, M, q, 1.3, 0.42, 0.56, [-0.46, y0 + 0.42, -0.02], 0, true);
		for (i = 0; i < N; i++) { var yy = y0 + i * t, g = yy + t * 0.5 > y, r = 0.38 + (i % 2) * 0.012; p.drum(r, r, t * 0.84, { at: [0.68 + (i % 3 - 1) * 0.012, yy, -0.04], sides: 14, col: g ? q.leaf : M.col, top: g ? q.leafTop : M.top }); }
		if (q.down) frame(p, q, 0.66, 0.66, 0.68, -0.04, y0 + N * t, N * t * q.down, 0.03);
		var c = p.sub([0.1, y0 + 0.36, 0.42], [-0.22, 0.1, 0.12]); c.disc(0.36, 0.1, { sides: 16, col: M.col, top: M.top }).disc(0.28, 0.11, { sides: 16, col: M.edge }).disc(0.22, 0.115, { sides: 16, col: M.top });
	}
	function coinsLow(p, C, o) { var q = Say(C, o), M = Metal(C, q, o), y = 1.44 - 1.3 * q.up; p.cut([[-1.15, 0], [0.15, 0], [0, 0.44], [-1, 0.44]], 0.7, { col: M.col, top: M.top }).cut([[-1.1, 0.44], [0.1, 0.44], [-0.05, 0.86], [-0.95, 0.86]], 0.66, { col: M.col, top: M.top }); p.drum(0.4, 0.4, y - 0.14, { at: [0.68, 0.14, 0], sides: 8, col: M.col, top: M.top }); if (q.up) p.drum(0.4, 0.4, 1.3 * q.up, { at: [0.68, y, 0], sides: 8, col: q.leaf, top: q.leafTop }); }
	function barsLow(p, C, o) { var q = Say(C, o), M = Metal(C, q, o), left = q.up * 3; [[0, 0.5, 1.0], [-0.56, 0, 1.08], [0.56, 0, 1.08]].forEach(function (b) { var g = unit(left); left -= g; p.cut([[-b[2] / 2, 0], [b[2] / 2, 0], [b[2] / 2 - 0.15, 0.48], [-b[2] / 2 + 0.15, 0.48]], 0.8, { at: [b[0], b[1], 0], col: g > 0.5 ? q.leaf : M.col, top: g > 0.5 ? q.leafTop : M.top }); }); }

	/* ---- an account that holds others: a portfolio. A leather briefcase, and standing in it a bar for each thing it holds; they are of uneven height so that they claim no climb.
	   Of what stands over the rim of the case the green is the share that rose, and the bare frame what it fell by ---- */
	var TALL = [0.66, 0.9, 0.74, 1.0, 0.8, 0.94, 0.7];
	function held(q, o) { return !q.hid && o.n ? Math.max(1, Math.min(7, Math.round(o.n))) : 5; }
	function leather(C, q) { return { col: q.rust, top: mix(q.ochre, C.white, 0.1) }; }
	function caseOf(p, C, o) {
		var q = Say(C, o), n = held(q, o), W = 2.1, D = 0.66, h = 1.16, T = o.S.T, i, step = Math.min(0.42, 1.78 / n), w = step * 0.76, hue = q.plain ? [C.white, q.stone] : [q.ochre, C.white, C.gold];
		for (i = 0; i < n; i++) {
			var x = (i - (n - 1) / 2) * step, H = TALL[i] * 1.06, col = hue[i % hue.length]; if (q.gone) { frame(p, q, w, 0.3, x, -0.1, h, H, 0.03); continue; }
			box2(p, w, H + 0.3, 0.3, [x, h - 0.3, -0.1], level(h + H, H, q.up), { col: mix(col, C.deep, 0.16), top: col }, { col: q.leaf, top: q.leafTop }); if (q.down) frame(p, q, w, 0.3, x, -0.1, h + H, H * q.down, 0.03);
		}
		/* the case: a boxed body, a flap that comes down over the front, two straps with brass buckles, a handle */
		p.cut(Pic.round(W, h, 0.14, 2), D, Object.assign({ at: [0, 0.03, 0], bevel: 0.05 }, leather(C, q))); p.box(W - 0.3, 0.03, 0.42, { at: [0, h + 0.012, -0.1], col: C.line });
		p.cut([[-W / 2 - 0.02, h + 0.05], [-W / 2 - 0.02, 0.62], [-W / 2 + 0.16, 0.46], [W / 2 - 0.16, 0.46], [W / 2 + 0.02, 0.62], [W / 2 + 0.02, h + 0.05]].reverse(), 0.08, { at: [0, 0.02, D / 2], col: q.ochre, top: C.gold }); p.box(W + 0.04, 0.05, 0.2, { at: [0, h + 0.03, D / 2 - 0.06], col: q.ochre, top: mix(C.gold, C.white, 0.15) });
		[-0.58, 0.58].forEach(function (x) { p.box(0.2, 0.84, 0.05, { at: [x, 0.3, D / 2 + 0.05], col: C.deep }).box(0.3, 0.2, 0.06, { at: [x, 0.42, D / 2 + 0.07], col: C.gold, top: C.white }).box(0.12, 0.08, 0.07, { at: [x, 0.48, D / 2 + 0.08], col: C.deep }); });
		p.add(new T.TorusGeometry(0.34, 0.06, 5, 9, PI), { at: [0, h + 0.06, D / 2 - 0.06], scale: [1, 0.86, 1], col: C.deep, top: q.rust }); [-0.34, 0.34].forEach(function (x) { p.box(0.17, 0.11, 0.17, { at: [x, h + 0.05, D / 2 - 0.06], col: C.gold }); });
	}
	function caseLow(p, C, o) {
		var q = Say(C, o), h = 1.16; p.box(2.1, h, 0.66, leather(C, q)).box(2.14, 0.66, 0.08, { at: [0, 0.52, 0.34], col: q.ochre }).box(0.6, 0.3, 0.08, { at: [0, h, 0.26], col: C.deep });
		[[-0.56, 0.72], [0, 1.02], [0.56, 0.84]].forEach(function (b, i) { var H = b[1]; if (q.gone) return; box2(p, 0.4, H, 0.3, [b[0], h, -0.1], level(h + H, H, q.up), { col: q.plain ? q.stone : i % 2 ? C.white : q.ochre }, { col: q.leaf, top: q.leafTop }); });
	}

	/* ---- the other way to say it: a market hall ---- */
	function hall(p, C, o) {
		var q = Say(C, o), n = !q.hid && o.n ? Math.max(1, Math.round(o.n)) : 0, A = n ? Math.max(5, Math.min(7, n)) : 5, W = 2.5, D = 1.3, h = 0.86, H = 1.62, y = level(H, H, q.up), i, rim = Pic.arc(0, 0, 1, 0, PI, 10).map(function (c) { return [c[0] * (W / 2 - 0.06), h + c[1] * (H - h)]; }), lo = { col: q.plain ? q.stone : mix(q.ochre, C.deep, 0.15), top: q.plain ? C.white : q.ochre }, hi = { col: q.leaf, top: q.leafTop };
		p.box(W + 0.3, 0.05, D + 0.5, { at: [0, 0, 0.06], col: C.wash });
		if (q.gone) { frame(p, q, W, D, 0, 0, 0.05, h, 0.045); return rim.forEach(function (c, j) { if (j) [-1, 1].forEach(function (s) { p.bar([rim[j - 1][0], rim[j - 1][1], s * D / 2], [c[0], c[1], s * D / 2], 0.045, { col: q.steel, sides: 4 }); }); }); }
		/* walls, and the long glass roof on its ribs */
		box2(p, W, h - 0.05, D, [0, 0.05, 0], y, lo, hi); cut2(p, rim, D - 0.1, [0, 0, 0], y, { col: q.plain ? q.blind : C.glass, glow: !q.plain }, { col: q.leafPane, glow: true });
		for (i = 0; i < 5; i++) { var z = -D / 2 + 0.05 + (D - 0.1) * i / 4, l = Pic.strip(rim.slice().reverse(), i === 4 || !i ? 0.07 : 0.03); cut2(p, l, i === 4 || !i ? 0.1 : 0.05, [0, 0, z], y, i === 4 || !i ? { col: q.trim } : { col: q.plain ? C.white : q.ochre }, { col: q.leafTop }); }
		/* the fan in the front arch */
		[0.2, 0.4, 0.6, 0.8].forEach(function (t) { var a = t * PI; p.bar([Math.cos(a) * 0.3, h + Math.sin(a) * 0.2, D / 2 + 0.01], [Math.cos(a) * (W / 2 - 0.1), h + Math.sin(a) * (H - h - 0.03), D / 2 + 0.01], 0.045, { col: q.trim, sides: 4 }); }); p.cut(Pic.arc(0, 0, 0.32, 0, PI, 8), 0.06, { at: [0, h, D / 2], scale: [1, 0.72, 1], col: q.trim });
		p.box(W + 0.08, 0.07, D + 0.08, { at: [0, h - 0.06, 0], col: q.trim });
		/* a lantern on the ridge, and its flag */
		p.box(0.44, 0.16, 0.44, { at: [0, H - 0.02, 0], col: q.up ? q.leafPane : q.plain ? q.blind : q.pane, glow: !q.plain }).drum(0.36, 0, 0.2, { at: [0, H + 0.14, 0], sides: 4, turn: [0, PI / 4, 0], col: q.up ? q.leaf : q.plain ? q.stone : q.ochre }).drum(0.018, 0.018, 0.34, { at: [0, H + 0.3, 0], sides: 4, col: q.steel }).cut([[0, 0], [0.26, 0.07], [0, 0.15]], 0.02, { at: [0.01, H + 0.47, 0], col: q.plain ? q.stone : C.gold });
		if (q.down) frame(p, q, W, D, 0, 0, H, H * q.down, 0.04);
		/* an arch for each thing it holds: its awning out, its crates on the table. An arch with nothing behind it has its shutter down */
		var w = (W - 0.12) / A, B = n > 5 ? 3 : 4;
		for (i = 0; i < A; i++) {
			var x = -W / 2 + 0.06 + w * (i + 0.5), open = !n || i < n, a = p.sub([x, 0, D / 2]), e = w * 0.78, k;
			a.cut([[-e / 2, 0]].concat([[e / 2, 0]], Pic.arc(0, 0.42, e / 2, 0, PI, 5)), 0.05, { at: [0, 0.05, 0.005], col: open ? (q.S.night ? C.cab : C.ink) : q.stone, glow: open && !q.plain }); if (!open) continue;
			for (k = 0; k < B; k++) a.add(new o.S.T.BoxGeometry(e * 1.16 / B, 0.035, 0.36).translate(0, 0, 0.18), { at: [(-0.5 + (k + 0.5) / B) * e * 1.16, 0.62, 0.0], turn: [0.5, 0, 0], col: k % 2 ? C.white : q.plain ? q.blind : q.rust });
			if (n) { a.box(e * 0.96, 0.17, 0.2, { at: [0, 0.05, 0.2], col: q.straw, top: C.white }); a.box(e * 0.72, 0.1 + 0.04 * (i % 2), 0.13, { at: [0, 0.22, 0.2], col: i % 2 ? C.gold : q.ochre, top: C.gold }); }
		}
		[-1, 1].forEach(function (s) { [-0.36, 0, 0.36].forEach(function (z2) { var a2 = p.sub([s * W / 2, 0, z2], s * PI / 2); a2.cut([[-0.12, 0], [0.12, 0]].concat(Pic.arc(0, 0.34, 0.12, 0, PI, 4)), 0.04, { at: [0, 0.2, 0], col: q.plain ? q.blind : q.pane, glow: !q.plain }); }); });
	}
	function hallLow(p, C, o) { var q = Say(C, o), H = 1.6, l = [[-1.2, 0], [1.2, 0], [1.2, 0.85], [0.75, 1.42], [0, H], [-0.75, 1.42], [-1.2, 0.85]]; cut2(p, l, 1.2, [0, 0, 0], level(H, H, q.up), { col: q.plain ? q.stone : q.ochre }, { col: q.leaf, top: q.leafTop }); p.box(2.3, 0.05, 0.4, { at: [0, 0.6, 0.72], turn: [0.45, 0, 0], col: C.white }).box(2.0, 0.42, 0.04, { at: [0, 0, 0.6], col: q.pane }); }

	/* ---- the flat twins: the same things, seen a little from the left as the 3D ones are, so the left side is lit. Heights count up from the feet ---- */
	function Hue(f, o) {
		var hid = !!o.hidden, known = !hid && ((o.up !== undefined && o.up !== null) || (o.down !== undefined && o.down !== null)), c = { known: known, hid: hid, plain: !known && !hid && (o.up === null || o.down === null), up: known ? unit(o.up) : 0, down: known ? Math.max(0, Math.min(1.2, o.down || 0)) : 0, gone: known && !!o.gone, wide: o.wide || 1 };
		c.ochre = f.mix('tone', 'gold', f.night ? 0.3 : 0.62); c.deep = f.mix('tone', 'tone-dark', 0.45); c.rust = f.night ? f.mix('tone', 'c1', 0.2) : f.mix('tone', c.ochre, 0.2); c.wall = f.night ? f.mix('cream', 'c2', 0.42) : f.mix('cream', 'tone-pale', 0.3); c.line = f.c('tone-dark'); c.stone = f.mix('cream', 'tone-pale', 0.35); c.blind = f.mix('tone-pale', 'tone-lit', 0.45); c.pane = f.c('glass'); c.steel = f.night ? f.c('tone-pale') : c.line; c.white = f.c('white');
		c.leaf = f.night ? f.mix('c3', 'white', 0.08) : f.mix('leaf', 'c3', 0.35); c.leafTop = f.mix(c.leaf, 'white', 0.24); c.leafPane = f.mix(c.leaf, 'white', 0.62); c.straw = f.night ? f.mix('c4-pale', 'sand', 0.3) : f.mix('sand', 'c4-lit', 0.22); c.wicker = f.mix(c.straw, 'c4', 0.5); return c;
	}
	function r1(v) { return Math.round(v * 10) / 10; }
	function area(f, col, pts) { if (pts.length > 2) f.path(col, 'M' + pts.map(function (q) { return r1(q[0]) + ' ' + r1(-q[1]); }).join('L') + 'Z'); }
	/* an outline in two colours that meet at a level */
	function area2(f, pts, lv, lo, hi) { area(f, lo, half(pts, lv, false)); area(f, hi, half(pts, lv, true)); }
	/* a company's building: o = { x, w, y, h, s (how much of its side shows), n floors, lv, body, glass } */
	function office(f, c, o) {
		var x = o.x, w = o.w, s = o.s || 0, k = 0.3, y0 = o.y || 0, y1 = y0 + o.h, lo = c.plain ? c.stone : o.body || c.ochre, lv = o.lv, step = o.h / o.n, g = o.glass || 0.54, i;
		function front(a, b, l, h) { area2(f, [[x, a], [x + w, a], [x + w, b], [x, b]], lv, l, h); } function side(a, b, l, h) { if (s) area2(f, [[x, a], [x, b], [x - s, b + s * k], [x - s, a + s * k]], lv, l, h); }
		side(y0, y1, f.mix(lo, 'white', c.plain ? 0.3 : 0.24), c.leafTop); front(y0, y1, lo, c.leaf);
		for (i = 0; i < o.n; i++) {
			var a = y0 + step * (i + (1 - g) * 0.6), b = a + step * g, pane = c.plain ? c.blind : c.pane, pale = f.mix(pane, 'white', f.night ? 0 : 0.16); if (!o.win) { side(a, b, pale, c.leafPane); front(a, b, pane, c.leafPane); continue; }
			/* windows one by one: a small building in bands reads as a layer cake */
			var e = w / o.win, u = e * 0.56, j, hue = (a + b) / 2 > lv ? c.leafPane : pane; for (j = 0; j < o.win; j++) area(f, hue, [[x + e * (j + 0.22), a], [x + e * (j + 0.22) + u, a], [x + e * (j + 0.22) + u, b], [x + e * (j + 0.22), b]]); if (s > 3) area(f, hue === pane ? pale : hue, [[x - s * 0.28, a + s * 0.28 * k], [x - s * 0.28, b + s * 0.28 * k], [x - s * 0.76, b + s * 0.76 * k], [x - s * 0.76, a + s * 0.76 * k]]);
		}
		var top = o.top || (c.up ? c.leafTop : c.white); if (o.roof === 'spire') area(f, c.up ? c.leafTop : c.plain ? c.stone : f.c('gold'), [[x - s, y1], [x + w, y1], [x + (w - s) / 2, y1 + w * 0.95]]); else if (o.roof === 'gable') { area(f, c.up ? c.leaf : c.plain ? c.stone : c.rust, [[x - s - 1, y1], [x + w + 1, y1], [x + (w - s) / 2, y1 + w * 0.55]]); } else if (o.roof === 'dome') f.path(c.up ? c.leafTop : c.plain ? c.stone : 'gold', 'M' + r1(x - s * 0.5) + ' ' + r1(-y1) + 'a' + r1((w + s * 0.5) / 2) + ' ' + r1(w * 0.55) + ' 0 0 1 ' + r1(w + s * 0.5) + ' 0z'); else area(f, top, [[x, y1], [x + w, y1], [x + w - s, y1 + s * k], [x - s, y1 + s * k]]);
		if (c.down && !o.still) cage(f, c, x - s * 0.5, y1, w + s * 0.5, (o.whole || o.h) * c.down);
	}
	/* what it fell by */
	function cage(f, c, x, y, w, h) { if (h > 0.5) f.line(c.steel, 'M' + r1(x) + ' ' + r1(-y) + 'v' + r1(-h) + 'h' + r1(w) + 'v' + r1(h) + (w > 20 ? 'M' + r1(x + w / 2) + ' ' + r1(-y) + 'v' + r1(-h) : ''), (f.small ? 4 : 2) * c.wide); }
	function screen(f, c, x, y, w, h) {
		var b = f.small ? 4 : 2.5; f.rect(c.plain ? c.blind : 'white', x - b, -y - h - b, w + b * 2, h + b * 2, b + 1); f.rect(c.plain ? f.mix('ink', 'tone-pale', 0.45) : 'ink', x, -y - h, w, h, 1.5); if (c.plain) { f.line(c.stone, 'M' + r1(x + w * 0.28) + ' ' + r1(-y - h / 2) + 'h' + r1(w * 0.44), f.small ? 5 : 3); return; } if (!c.known) { f.line('gold', 'M' + LEVEL.map(function (q) { return r1(x + w / 2 + q[0] * w / 2) + ' ' + r1(-y - q[1] * h); }).join('L'), f.small ? 5 : 3); return; }
		var fell = c.down > 0, l = fell ? [[0.12, 0.8], [0.36, 0.48], [0.54, 0.62], [0.84, 0.26]] : [[0.12, 0.22], [0.36, 0.5], [0.54, 0.36], [0.84, 0.74]], col = fell ? f.c('c1-lit') : f.mix('leaf', 'white', 0.5), e = l[3], k = w * (f.small ? 0.2 : 0.16), d = fell ? -1 : 1; function X(t) { return r1(x + t * w); } function Y(t) { return r1(-y - t * h); }
		f.line(col, 'M' + l.map(function (q) { return X(q[0]) + ' ' + Y(q[1]); }).join('L') + 'M' + r1(X(e[0]) - k) + ' ' + Y(e[1]) + 'H' + X(e[0]) + 'v' + r1(k * d), f.small ? 5.5 : 3.4);
	}
	function towerFlat(f, o) {
		var c = Hue(f, o), H = f.small ? 94 : 86, lv = level(H, H, c.up);
		if (c.gone) { f.line(c.steel, 'M-36 0V-88H6V0M-36 -60H6M-36 -30H6M-15 0V-88', f.small ? 5 : 3); return screen(f, c, f.small ? 2 : 8, f.small ? 8 : 18, f.small ? 42 : 36, 30); }
		if (f.small) { office(f, c, { x: -32, w: 40, s: 12, h: H, n: 4, lv: lv }); return screen(f, c, 0, 9, 44, 33); }
		area(f, f.c('tone-wash'), [[-48, 4], [-34, 0], [50, 0], [38, 6]]); if (!c.down) { f.line(c.steel, 'M-10 -' + H + 'v-9', 2.2); f.oval('gold', -10, -H - 11, 2.4); }
		office(f, c, { x: -20, w: 27, s: 9, y: 62, h: H - 62, n: 2, lv: lv, whole: H }); area(f, c.white, [[-29, 62], [15, 62], [3, 66.5], [-41, 66.5]]); office(f, c, { x: -28, w: 42, s: 13, y: 7, h: 55, n: 6, lv: lv, still: true, top: c.white });
		[-28, 10.5].forEach(function (x) { f.rect('white', x, -62, 3.5, 56); }); f.rect('white', -31, -8, 49, 8); area(f, c.white, [[-31, 0], [-31, 8], [-44, 12], [-44, 4]]); f.rect(c.plain ? c.blind : c.pane, -15, -9, 14, 9); f.rect(c.plain ? c.stone : c.rust, -18, -12, 20, 3, 1);
		[14, 40].forEach(function (x) { f.line(c.steel, 'M' + x + ' 0V-20', 3); }); screen(f, c, 6, 18, 42, 29);
	}
	function candlesFlat(f, o) {
		var c = Hue(f, o), B = f.small ? 12 : 11, H = 82, n = f.small ? [1, 2, 3] : [0, 1, 2, 3], w = f.small ? 15 : 12, step = f.small ? 25 : 20, x0 = f.small ? -37 : -41, W = f.small ? 5 : 3, top = B + H, x;
		f.rect('white', -50, -B, 100, B - 5, 2); f.rect(c.line, -50, -6, 100, 6, 2);
		function one(x1, lo, hi, reach, col) { f.line(c.steel, 'M' + x1 + ' -' + B + 'V' + r1(-B - H * reach), W); f.rect(col, x1 - w / 2, -B - H * hi, w, H * (hi - lo), f.small ? 1.5 : 1); if (!f.small) f.rect(f.mix(col, 'white', 0.26), x1 - w / 2, -B - H * hi, w * 0.3, H * (hi - lo), 1); }
		n.forEach(function (j, i) { var q = CANDLES[j]; one(x0 + i * step, q[0], q[1], q[3], c.plain ? c.stone : j === 2 ? c.deep : c.ochre); }); x = x0 + n.length * step; w += 2;
		if (!c.known) return one(x, 0.62, 1, 1.06, c.plain ? c.blind : c.ochre); f.line(c.steel, 'M' + x + ' -' + B + 'V' + r1(-top - 5), W);
		if (c.up) { f.rect(c.leaf, x - w / 2, -top, w, Math.max(f.small ? 4 : 2, H * c.up), 1); if (!f.small) f.rect(c.leafTop, x - w / 2, -top, w * 0.3, Math.max(2, H * c.up), 1); } else if (c.down || c.gone) { var fell = c.gone ? H : H * c.down; f.line(c.steel, 'M' + x + ' -' + top + 'v' + r1(-fell), W * c.wide); f.rect('tone-wash', x - w / 2, c.gone ? -top : r1(-top - fell), w, r1(fell), 1, c.steel, (f.small ? 4 : 2.4) * c.wide); if (!c.gone) f.rect(c.ochre, x - w / 2, -top - 1, w, 5, 1); } else f.line(c.ochre, 'M' + (x - w / 2) + ' -' + top + 'h' + w, 4);
	}
	/* wicker: over one, under the next. L and R give the two edges at a height */
	function weaveFlat(f, c, y0, y1, rows, cols, L, R) { var h = (y1 - y0) / rows, i, j; for (j = 0; j < rows; j++) for (i = 0; i < cols; i++) if ((i + j) % 2 === 0) { var a = y0 + j * h + h * 0.06, b = a + h * 0.88, at = function (y, t) { return [L(y) + (R(y) - L(y)) * t, y]; }; area(f, i < cols * 0.4 ? f.mix(c.straw, 'white', 0.3) : c.straw, [at(a, i / cols), at(a, (i + 1) / cols), at(b, (i + 1) / cols), at(b, i / cols)]); } }
	function firms(f, c, y0, list) { list.forEach(function (b) { office(f, c, { x: b[0], w: b[1], y: y0, h: b[2], s: b[6] === undefined ? (f.small ? 4 : 3.5) : b[6], n: b[3], lv: level(y0 + b[2], b[2], c.up), roof: b[4], body: b[5], glass: 0.56, win: f.small && b[1] < 18 ? 1 : 2 }); }); }
	function basketFlat(f, o) {
		var c = Hue(f, o), wall = c.plain ? c.stone : c.wall, y = f.small ? 36 : 34, W = f.small ? 7 : 5;
		f.line(c.wicker, 'M-40 ' + (-y) + 'C-40 -' + (f.small ? 112 : 114) + ' 40 -' + (f.small ? 112 : 114) + ' 40 ' + (-y), W); if (!f.small) f.line(f.mix(c.straw, 'white', 0.3), 'M-41 ' + (-y) + 'C-41 -115 39 -115 39 ' + (-y), 1.6);
		firms(f, c, y, f.small ? [[-32, 20, 30, 2, '', c.rust], [13, 19, 24, 2, '', wall], [-11, 23, 46, 3, '', c.ochre]] : [[-31, 13, 24, 3, '', c.rust], [-13, 14, 32, 4, 'spire', c.ochre], [6, 14, 29, 3, '', wall], [23, 11, 15, 2, 'dome', c.rust], [-22, 13, 12, 2, 'gable', wall], [-1, 13, 16, 2, '', c.ochre], [15, 11, 9, 1, '', wall]]);
		function L(v) { return -30 - (v / y) * 13; } area(f, c.wicker, [[-30, 0], [30, 0], [43, y], [-43, y]]); weaveFlat(f, c, f.small ? 3 : 2, y - 2, f.small ? 3 : 4, f.small ? 6 : 10, L, function (v) { return -L(v); }); f.rect(f.mix(c.straw, 'white', 0.45), -47, -y - 4, 94, f.small ? 9 : 7, 4);
	}
	function hamperFlat(f, o) {
		var c = Hue(f, o), wall = c.plain ? c.stone : c.wall, y = f.small ? 36 : 33, t = f.small ? 84 : 80;
		area(f, c.wicker, [[-46, y], [46, y], [43, t], [-43, t]]); area(f, f.small || c.plain ? f.mix(c.wicker, 'tone-pale', 0.45) : f.c('tone-wash'), [[-39, y], [39, y], [37, t - 7], [-37, t - 7]]); f.rect(f.mix(c.straw, 'white', 0.45), -46, -t - 2, 92, f.small ? 7 : 5, 2.5);
		firms(f, c, y, f.small ? [[-35, 21, 31, 2, '', c.rust], [14, 20, 25, 2, '', wall], [-12, 24, 44, 3, '', c.ochre]] : [[-35, 14, 22, 3, '', c.rust], [-15, 15, 36, 4, 'spire', c.ochre], [5, 14, 27, 3, '', wall], [24, 12, 17, 2, 'gable', c.ochre], [-25, 13, 11, 2, 'gable', wall], [-5, 13, 16, 2, 'dome', c.rust], [14, 12, 9, 1, '', c.ochre]]);
		f.rect(c.wicker, -46, -y, 92, y, 1.5); weaveFlat(f, c, 2, y - 3, f.small ? 3 : 4, f.small ? 7 : 12, function () { return -45; }, function () { return 45; }); f.rect(f.mix(c.straw, 'white', 0.45), -49, -y - 3, 98, f.small ? 8 : 6, 3); [-25, 25].forEach(function (x) { f.rect(c.deep, x - 3.5, -y + 2, 7, y * 0.66); f.rect('gold', x - 6, -y * 0.5, 12, f.small ? 7 : 5, 1.5); });
	}
	function trayFlat(f, o) {
		var c = Hue(f, o), wall = c.plain ? c.stone : c.wall, W = f.small ? 5 : 3.4, y = f.small ? 13 : 12;
		/* seen from a little above: a flat tray with a rim, and a handle standing at each end */
		area(f, f.small ? c.ochre : c.white, [[-42, 24], [42, 24], [50, 5], [-50, 5]]); if (!f.small) area(f, c.ochre, [[-39, 22], [39, 22], [45.5, 8], [-45.5, 8]]); [-1, 1].forEach(function (s) { f.line(c.line, 'M' + s * 42 + ' -21C' + s * 43 + ' -35 ' + s * 50 + ' -28 ' + s * 48.5 + ' -9', W); });
		firms(f, c, y, f.small ? [[-34, 15, 26, 2, '', c.rust], [-18, 17, 46, 3, '', wall], [1, 18, 76, 4, '', c.ochre], [21, 14, 40, 2, '', c.rust]] : [[-33, 11, 26, 3, '', c.rust], [-20, 13, 44, 4, 'gable', wall], [-4, 14, 62, 6, 'spire', c.ochre], [14, 13, 52, 5, '', c.rust], [29, 10, 30, 3, 'dome', wall], [-27, 11, 14, 2, '', c.ochre], [5, 11, 21, 2, 'dome', wall], [22, 10, 12, 1, '', c.ochre]]);
		f.rect(c.rust, -50, -6, 100, 6, 1.5);
	}
	function pieFlat(f, o) {
		var c = Hue(f, o), x = 0, y = -60, R = 38, L = f.small ? [0.42, 0.24, 0.34] : [0.3, 0.16, 0.22, 0.12, 0.2], hue = c.plain ? [c.stone, f.c('tone-pale'), f.c('tone-wash'), c.blind, f.c('tone-pale')] : f.small ? [f.c('gold'), c.line, f.c('white')] : [f.c('gold'), c.line, f.c('white'), c.rust, f.mix('gold', 'white', 0.5)], lost = c.down / (1 + c.down), a = c.up + lost, left = 1 - a, gap = f.small ? 4 : 1.6;
		if (o.easel) { f.line(c.deep, 'M-16 -30L-27 -2M16 -30L27 -2M0 -30V-6', f.small ? 6 : 4); } else { f.oval(c.deep, 0, -5, 27, 5); f.oval('white', 0, -8, 21, 4); f.rect('gold', -4, -22, 8, 15); }
		function at(t, r, m) { var k = t * PI * 2; return r1(x + Math.sin(k) * r + (m ? m[0] : 0)) + ' ' + r1(y - Math.cos(k) * r + (m ? m[1] : 0)); }
		function slice(t0, t1, col, out) { var m = (t0 + t1) * PI, d = [Math.sin(m) * out, -Math.cos(m) * out]; if (t1 - t0 > 0.998) return f.oval(col, x, y, R); f.path(col, 'M' + r1(x + d[0]) + ' ' + r1(y + d[1]) + 'L' + at(t0, R, d) + 'A' + R + ' ' + R + ' 0 ' + (t1 - t0 > 0.5 ? 1 : 0) + ' 1 ' + at(t1, R, d) + 'Z', 'tone-wash', gap); }
		f.oval(c.line, x + (f.small ? 3 : 4), y + 2.5, R); L.forEach(function (s, i) { slice(a, a + s * left, hue[i], 0); a += s * left; }); if (lost) { f.path('tone-wash', 'M' + x + ' ' + y + 'L' + at(0, R) + 'A' + R + ' ' + R + ' 0 0 1 ' + at(lost, R) + 'Z', c.steel, f.small ? 4 : 2.4); }
		if (c.up) slice(0, c.up, c.leaf, f.small ? 5 : 4);
		if (o.easel) { f.rect(c.rust, -30, -23, 60, f.small ? 8 : 6, 2); }
	}
	function metalFlat(f, o) { return o.form === 'silver' ? { front: f.mix('stone-lit', 'white', f.night ? 0.3 : 0.38), side: f.mix('stone-pale', 'white', 0.62), edge: f.c('stone'), rim: f.mix('stone', 'white', 0.2) } : { front: f.night ? f.c('gold') : f.mix('gold', 'c4', 0.12), side: f.mix('gold', 'white', 0.5), edge: f.c('c4'), rim: f.mix('gold', 'c4', 0.5) }; }
	function ingotFlat(f, c, M, x, y, w, h, green, mark) {
		var s = h * 0.36, e = w * 0.17; area(f, M.side, [[x, y], [x + s, y + h], [x + s - e * 0.9, y + h + e * 0.42], [x - e * 0.9, y + e * 0.42]]); area(f, M.front, [[x, y], [x + w, y], [x + w - s, y + h], [x + s, y + h]]); area(f, f.mix(M.side, 'white', 0.3), [[x + s, y + h], [x + w - s, y + h], [x + w - s - e * 0.9, y + h + e * 0.42], [x + s - e * 0.9, y + h + e * 0.42]]);
		if (green > 0.01) { var room = w * 0.6, x1 = x + w * 0.2 + room * (1 - green); f.rect(c.leaf, x1, -y - h, room * green, h); area(f, c.leafTop, [[x1, y + h], [x1 + room * green, y + h], [x1 + room * green - e * 0.9, y + h + e * 0.42], [x1 - e * 0.9, y + h + e * 0.42]]); }
		if (mark && green < 0.5) f.rect(M.edge, x + w * (green > 0.01 ? 0.2 : 0.36), -y - h * 0.66, w * 0.27, h * 0.3, 1); f.line(M.edge, 'M' + r1(x) + ' ' + r1(-y) + 'h' + r1(w), f.small ? 3 : 1.6);
	}
	function barsFlat(f, o) {
		var c = Hue(f, o), M = metalFlat(f, o), rows = f.small ? 2 : 3, w = f.small ? 46 : 30.5, h = f.small ? 29 : 19, y0 = f.small ? 7 : 8, left = c.up * (rows === 2 ? 3 : 6), all = [], r, i; f.rect(c.line, -50, -y0, 100, y0, 2); if (!f.small) f.rect(c.deep, -48, -y0, 96, 4, 1);
		for (r = rows - 1; r >= 0; r--) for (i = rows - r - 1; i >= 0; i--) { var g = unit(left); left -= g; all.push([(i - (rows - r - 1) / 2) * (w + 1.5) - w / 2 + 2, y0 + r * h, g]); }
		if (c.gone) return all.forEach(function (b) { f.path(null, 'M' + r1(b[0]) + ' ' + r1(-b[1]) + 'h' + w + 'l-' + r1(h * 0.36) + ' -' + h + 'h-' + r1(w - h * 0.72) + 'z', c.steel, f.small ? 4 : 2); });
		all.reverse().forEach(function (b) { ingotFlat(f, c, M, b[0], b[1], w, h, b[2], !f.small || rows === 2); }); if (c.down) cage(f, c, -w / 2 + 6, y0 + rows * h + 2, w - 10, rows * h * c.down);
	}
	function coinsFlat(f, o) {
		var c = Hue(f, o), M = metalFlat(f, o), N = f.small ? 5 : 10, t = f.small ? 11 : 6, y0 = 8, i, x = 30, rx = f.small ? 19 : 18, ry = 5, lv = y0 + N * t * (1 - c.up); f.rect(c.line, -50, -y0, 100, y0, 2); ingotFlat(f, c, M, -45, y0, 56, 21, 0, false); ingotFlat(f, c, M, -42, y0 + 21, 54, 21, 0, true);
		for (i = 0; i < N; i++) { var y = y0 + i * t, g = y + t / 2 > lv; f.path(g ? c.leaf : M.front, 'M' + (x - rx) + ' ' + (-y - t) + 'V' + (-y - 1) + 'A' + rx + ' ' + ry + ' 0 0 0 ' + (x + rx) + ' ' + (-y - 1) + 'V' + (-y - t) + 'Z'); f.line(g ? f.mix(c.leaf, 'ink', 0.25) : M.edge, 'M' + (x - rx) + ' ' + (-y - 0.5) + 'A' + rx + ' ' + ry + ' 0 0 0 ' + (x + rx) + ' ' + (-y - 0.5), f.small ? 3 : 1.4); }
		f.oval(c.up ? c.leafTop : M.side, x, -y0 - N * t, rx, ry); if (c.down) cage(f, c, x - rx, y0 + N * t, rx * 2, N * t * c.down); f.oval(M.rim, -4, -21, 16); f.oval(M.side, -5, -21.6, 14); f.oval(M.front, -5, -21.6, f.small ? 9 : 10.5); if (!f.small) f.oval(null, -5, -21.6, 7, 7, M.rim, 1.6);
	}
	function hallFlat(f, o) {
		var c = Hue(f, o), n = !c.hid && o.n ? Math.max(1, Math.round(o.n)) : 0, A = f.small ? 3 : n ? Math.max(5, Math.min(7, n)) : 5, h = f.small ? 46 : 42, H = f.small ? 88 : 80, lv = level(H, H, c.up), i, j, W = 48, pane = c.plain ? c.blind : c.pane, arch = Pic.arc(0, 0, 1, 0, PI, 20), lo = c.plain ? c.stone : c.ochre;
		function bow(k) { return arch.map(function (q) { return [q[0] * (W - k), h + q[1] * (H - h - k)]; }); }
		if (c.gone) return f.line(c.steel, 'M-48 0V-42A48 38 0 0 1 48 -42V0M-48 -42H48M-16 0V-42M16 0V-42', f.small ? 5 : 3);
		if (!f.small) { f.line(c.steel, 'M0 -' + (H + 10) + 'v-10', 1.8); area(f, c.plain ? c.stone : f.c('gold'), [[0.5, H + 20], [10, H + 17], [0.5, H + 14]]); f.rect(c.up ? c.leafPane : pane, -8, -H - 5, 16, 7); area(f, c.up ? c.leaf : lo, [[-11, H + 4], [11, H + 4], [0, H + 12]]); }
		area2(f, bow(0), lv, f.small ? lo : c.white, c.leaf); area2(f, bow(f.small ? 7 : 4), lv, pane, c.leafPane); [0.25, 0.5, 0.75].concat(f.small ? [] : [0.125, 0.875]).forEach(function (t) { var q = [Math.cos(t * PI) * (W - 3), h + Math.sin(t * PI) * (H - h - 3)]; f.line(q[1] > lv ? c.leaf : f.small ? lo : 'white', 'M0 -' + h + 'L' + r1(q[0]) + ' ' + r1(-q[1]), f.small ? 4 : 2); });
		if (!f.small) f.path('white', 'M-13 -' + h + 'a13 10 0 0 1 26 0z'); area2(f, [[-W, 0], [W, 0], [W, h], [-W, h]], lv, lo, c.leaf); f.rect('white', -W - 2, -h - 2, W * 2 + 4, f.small ? 5 : 4, 1);
		var w = (W * 2 - 4) / A, e = w * (f.small ? 0.86 : 0.8), B = f.small ? 3 : 5, top = f.small ? 38 : 35, deep = f.small ? 15 : 10;
		for (i = 0; i < A; i++) {
			var x = -W + 2 + w * (i + 0.5), open = !n || i < n || f.small; f.path(open ? (f.night ? pane : 'ink') : c.stone, 'M' + r1(x - e * 0.44) + ' 0V-' + (top - 8) + 'a' + r1(e * 0.44) + ' ' + r1(e * 0.4) + ' 0 0 1 ' + r1(e * 0.88) + ' 0V0z'); if (!open) continue;
			if (n || f.small) { f.rect(c.straw, x - e * 0.44, -10, e * 0.88, 10, 1); if (!f.small) [-1, 0, 1].forEach(function (s) { f.rect(s ? c.rust : 'gold', x + s * e * 0.28 - e * 0.12, -14 - (s ? 0 : 2), e * 0.24, 5 + (s ? 0 : 2), 0.8); }); }
			for (j = 0; j < B; j++) { var a = x - e / 2 + e * j / B, b = a + e / B, g = function (q) { return x + (q - x) * 1.14; }; area(f, j % 2 ? c.white : c.plain ? c.blind : c.rust, [[a, top], [b, top], [g(b), top - deep], [g(a), top - deep]]); f.path(j % 2 ? 'white' : c.plain ? c.blind : c.rust, 'M' + r1(g(a)) + ' ' + r1(-top + deep - 0.3) + 'h' + r1(g(b) - g(a)) + 'a' + r1((g(b) - g(a)) / 2) + ' 3 0 0 1 ' + r1(g(a) - g(b)) + ' 0z'); }
		}
		if (c.down) cage(f, c, -W, H, W * 2, H * c.down);
	}

	function caseFlat(f, o) {
		var c = Hue(f, o), small = f.small, n = small ? 3 : held(c, o), h = small ? 52 : 50, H = small ? 46 : 43, span = small ? 72 : 78, step = Math.min(small ? 24 : 18, span / n), w = step * (small ? 0.76 : 0.72), s = small ? 0 : w * 0.22, hue = c.plain ? [f.c('white'), c.stone] : [c.ochre, small ? c.blind || c.pane : f.night ? c.wall : f.c('white'), f.c('gold')], i;
		for (i = 0; i < n; i++) {
			var x = (i - (n - 1) / 2) * step - w / 2 + (small ? 0 : 1), t = TALL[small ? [0, 3, 4][i] : i] * H, y1 = h + t, lv = level(y1, t, c.up), col = hue[i % hue.length];
			if (c.gone) { cage(f, c, x, h, w, t); continue; }
			area2(f, [[x, h - 4], [x + w, h - 4], [x + w, y1], [x, y1]], lv, f.mix(col, 'tone-deep', small ? 0 : 0.1), c.leaf); if (s) { area2(f, [[x, h - 4], [x, y1], [x - s, y1 + s * 0.4], [x - s, h - 4]], lv, f.mix(col, 'white', 0.3), c.leafTop); area(f, c.up ? c.leafTop : f.mix(col, 'white', 0.45), [[x, y1], [x + w, y1], [x + w - s, y1 + s * 0.4], [x - s, y1 + s * 0.4]]); }
			if (c.down) cage(f, c, x - s * 0.5, y1, w, t * c.down);
		}
		if (!small) f.path(f.mix(c.ochre, 'white', 0.2), 'M-44 -' + (h - 1) + 'L-49 -' + (h + 1) + 'Q-50 -' + h + ' -50 -' + (h - 6) + 'V-9Q-50 -5 -46 -4L-40 0Z');
		var W = small ? 50 : 46, x0 = small ? -50 : -44, x1 = 50, m = (x0 + x1) / 2; f.rect(c.rust, x0, -h, x1 - x0, h, small ? 9 : 7);
		f.path(c.ochre, 'M' + (x0 - (small ? 0 : 1)) + ' -' + (h + 1) + 'H' + x1 + 'V-' + (h * 0.56) + 'L' + (x1 - 8) + ' -' + (h * 0.4) + 'H' + (x0 + 8) + 'L' + (x0 - (small ? 0 : 1)) + ' -' + (h * 0.56) + 'Z'); if (!small) f.rect(f.mix(c.ochre, 'white', 0.35), x0 - 1, -h - 2, x1 - x0 + 1, 3.6, 1.5);
		[-0.28, 0.28].forEach(function (k) { var x = m + k * W * 2; f.rect(c.deep, x - 4.5, -h + 2, 9, h * 0.72, 1); f.rect('gold', x - (small ? 8 : 7), -h * 0.55, small ? 16 : 14, small ? 13 : 10, 2); if (!small) f.rect(c.deep, x - 2.6, -h * 0.55 + 3.2, 5.2, 3.6, 0.8); });
		f.line(c.deep, 'M' + (m - 15) + ' -' + (h + 1) + 'C' + (m - 15) + ' -' + (h + 18) + ' ' + (m + 15) + ' -' + (h + 18) + ' ' + (m + 15) + ' -' + (h + 1), small ? 7 : 5);
	}

	function pieLow(p, C, o) { var q = Say(C, o), f = p.sub([0, 1.28, 0]), a = Math.max(0, Math.min(1, q.up)); function slice(x0, x1, col, top) { if (x1 - x0 > 0.01) f.cut([[0, 0]].concat(Pic.arc(0, 0, 0.86, PI / 2 - x0 * PI * 2, PI / 2 - x1 * PI * 2, Math.max(2, Math.round((x1 - x0) * 9)))).reverse(), 0.24, { col: col, top: top }); } slice(0, a, q.leaf, q.leafTop); slice(a, a + (1 - a) * 0.58, q.plain ? q.stone : q.ochre); slice(a + (1 - a) * 0.58, 1, q.plain ? C.pale : C.deep); p.box(0.12, 0.4, 0.12, { at: [0, 0.1, 0], col: C.gold }).box(0.9, 0.12, 0.7, { col: C.deep }); }
	function eased(fn, on) { return function (a, b, c) { return c ? fn(a, b, c, on) : fn(a, Object.assign({}, b, { easel: on })); }; }

	Things.add('share', 'a', { say: 'An office tower with its price board beside it.', draw: tower, low: towerLow, flat: roomy(towerFlat, 94) });
	Things.add('share', 'b', { say: 'A price chart of candles on a stand.', draw: candles, low: candlesLow, flat: roomy(candlesFlat, 96) });
	Things.add('mutual_fund', 'a', { say: 'A basket holding many small company buildings.', draw: basket, low: basketLow, flat: basketFlat });
	Things.add('mutual_fund', 'b', { say: 'A pie chart cut in slices, on a stand.', draw: eased(pie, false), low: pieLow, flat: eased(pieFlat, false) });
	Things.add('oeic', 'a', { say: 'A wicker hamper, its lid open, full of small company buildings.', draw: hamper, low: hamperLow, flat: hamperFlat });
	Things.add('oeic', 'b', { say: 'A pie chart cut in slices, on an easel.', draw: eased(pie, true), low: pieLow, flat: eased(pieFlat, true) });
	Things.add('etf', 'a', { say: 'A whole city skyline on one tray.', draw: tray, low: trayLow, flat: roomy(trayFlat, 90) });
	Things.add('commodity', 'a', { say: 'Bars of metal stacked in a pyramid.', draw: bars, low: barsLow, flat: roomy(barsFlat, 72) });
	Things.add('commodity', 'b', { say: 'Two bars of metal beside a stack of coins.', draw: coins, low: coinsLow, flat: roomy(coinsFlat, 74) });
	Things.add('investment_account', 'a', { say: 'A leather briefcase with a bar standing in it for each thing it holds.', draw: caseOf, low: caseLow, flat: roomy(caseFlat, 96) });
	Things.add('investment_account', 'b', { say: 'A market hall with a stall for each thing it holds.', draw: hall, low: hallLow, flat: roomy(hallFlat, 90) });
})();
