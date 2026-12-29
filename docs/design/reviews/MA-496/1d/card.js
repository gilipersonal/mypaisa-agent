/* MA-496, option 1d, The range and the islands: the credit card's own page. A card is not a loan: it has no end, so it has no mountain. It stands on its raft on the sea at the foot of
   the range. A statement is a wave as high as what it asks, standing over its own days, from the one it came to the one it was paid; paid, it goes down and the paper boat rides over it.
   One mover (step) holds everything that moves: which statement is in front (pan), the boat's day, how far the wave stands, and how the card is held. */
(function () {
	'use strict';
	var D = window.D, R = K.data, el = D.el, sv = D.sv, H = D.host, stage = H('stage'), DAY = 864e5, st = {}, ev = {};
	R.stats.rows.forEach(function (r) { st[r.id] = r; }); R.events.rows.forEach(function (r) { ev[r.id] = r; });

	/* ---------- the record: two statements, the one that was paid and the one to come ---------- */
	var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
	/* "Sun 1 Nov" is a day of the year this page is read in; one that would fall before the first of them is next year's */
	var year = +K.all.debts.today.split(' ').pop(), first = 0;
	function date(s) { var p = String(s).match(/(\d+) (\w{3})/), t = Date.UTC(year, MON.indexOf(p[2]), +p[1]); if (!first) first = t; else if (t < first) t = Date.UTC(year + 1, MON.indexOf(p[2]), +p[1]); return t; }
	function num(s) { return +String(s).replace(/[^\d.]/g, ''); }
	var T = [{ id: 'last', came: date(st.statement.note), due: date(st.minimum.note), paid: date(st.paid.note), asks: num(st.statement.say) }, { id: 'next', came: date(st.next.say), due: date(st.next.note), paid: 0, asks: 0 }], today = date(K.all.debts.today);
	T.forEach(function (w) { w.from = Math.round((w.came - T[0].came) / DAY); w.days = Math.round((w.due - w.came) / DAY); w.fall = w.paid ? Math.round((w.paid - w.came) / DAY) : w.days; w.rest = w.paid ? w.fall : Math.max(0, Math.min(w.days, Math.round((today - w.came) / DAY))); w.at = w.rest; });
	var MOST = Math.max.apply(null, T.map(function (w) { return w.asks; })), front = 0;
	function day(w, j) { return new Date(w.came + j * DAY); }
	function say(w, j) { var d = day(w, j); return WD[d.getUTCDay()] + ' ' + d.getUTCDate() + ' ' + MON[d.getUTCMonth()]; }
	function short(w, j) { return say(w, j).slice(4); }
	function many(n) { return n + (n === 1 ? ' day' : ' days'); }
	/* what is true on a day, in one sentence */
	function tell(w, j) {
		if (!w.paid) return 'What it asks is not known yet. ' + ev.next.note.split('; ')[1];
		if (j >= w.fall) return 'Nothing is owed and no interest is charged.';
		return 'On ' + say(w, j) + ': ' + st.statement.say + ' to pay, or ' + st.minimum.say + ' at the least, by ' + say(w, w.days) + '.';
	}

	/* ---------- the wave, in units: 0 to 1000 is the day it came to the day it was paid, 0 its crest and 560 the water ---------- */
	var OUT = [[-310, 572], [-214, 560], [-158, 330], [-100, 150], [-66, 48], [-22, 2], [60, 0], [260, -6], [480, -2], [640, 14], [800, 32], [935, 92], [992, 226]];
	var INN = [[1016, 572], [838, 566], [704, 506], [668, 402], [634, 302], [660, 214], [742, 180], [792, 160], [836, 156], [874, 160], [926, 168], [968, 190], [992, 226]];
	function f(a) { return Math.round(a * 10) / 10; }
	function nest(k) { return OUT.map(function (p, i) { return [p[0] + (INN[i][0] - p[0]) * k, p[1] + (INN[i][1] - p[1]) * k]; }); }
	function curve(p) { var d = 'M' + f(p[0][0]) + ' ' + f(p[0][1]), i; for (i = 1; i < p.length; i += 3) d += 'C' + [p[i], p[i + 1], p[i + 2]].map(function (q) { return f(q[0]) + ' ' + f(q[1]); }).join(' '); return d; }
	function shape(k) { var b = INN.slice().reverse(); return curve(nest(k)) + curve(b).replace(/^M[^C]*/, '') + 'Z'; }
	/* points along its crest, with the way down from each */
	var CREST = (function () { var a = [], s, q; for (s = 0; s < 4; s++) for (q = 0; q < 30; q++) { var p = OUT.slice(s * 3, s * 3 + 4), t = q / 30, u = 1 - t, x = 0, y = 0, dx = 0, dy = 0, B = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t], C = [-3 * u * u, 3 * u * u - 6 * u * t, 6 * u * t - 3 * t * t, 3 * t * t]; p.forEach(function (c, i) { x += c[0] * B[i]; y += c[1] * B[i]; dx += c[0] * C[i]; dy += c[1] * C[i]; }); var l = Math.hypot(dx, dy) || 1; a.push([x, y, -dy / l, dx / l, dx / l, dy / l]); } a.push([992, 226, -1, 0, 0, 1]); return a; })();
	function crest(x) { var i = 1; while (i < CREST.length - 1 && CREST[i][0] < x) i++; var a = CREST[i - 1], b = CREST[i], k = Math.max(0, Math.min(1, (x - a[0]) / Math.max(1e-6, b[0] - a[0]))); return { y: a[1] + (b[1] - a[1]) * k, lean: Math.atan2(b[1] - a[1], b[0] - a[0]) }; }
	/* its foam: paper cut along the crest, with fingers that grow towards the lip */
	function foam() {
		var a = CREST.slice(34), n = a.length - 1, top = 'M' + f(a[0][0]) + ' ' + f(a[0][1]), i, low = [], d;
		for (i = 2; i <= n; i += 2) top += 'L' + f(a[i][0]) + ' ' + f(a[i][1]);
		function at(s) { var i = Math.min(n, Math.round(s * n)), p = a[i], w = 16 + 46 * Math.sin(Math.min(1, s * 1.05) * Math.PI * 0.62) * (s > 0.86 ? 1 - (s - 0.86) * 5.4 : 1); return [p[0] + p[2] * w, p[1] + p[3] * w, p]; }
		for (i = 17; i >= 0; i--) low.push(i / 17); d = top; var was = [a[n][0], a[n][1]];
		low.forEach(function (s, k) { if (!k) return; var q = at(s), mid = at(s + 0.5 / 17), long = 14 + 64 * Math.pow(s, 2.2), tip = [mid[0] + mid[2][2] * long + mid[2][4] * long * 0.34, mid[1] + mid[2][3] * long + mid[2][5] * long * 0.34]; d += 'Q' + f((was[0] + tip[0]) / 2 + mid[2][4] * 9) + ' ' + f((was[1] + tip[1]) / 2 + mid[2][5] * 9) + ' ' + f(tip[0]) + ' ' + f(tip[1]) + 'Q' + f((q[0] + tip[0]) / 2 + mid[2][4] * 12) + ' ' + f((q[1] + tip[1]) / 2 + mid[2][5] * 12) + ' ' + f(q[0]) + ' ' + f(q[1]); was = q; });
		return d + 'Z';
	}
	function waveArt(kind) {
		var g = sv('svg', { viewBox: '-330 -60 1400 640', preserveAspectRatio: 'none', 'aria-hidden': 'true', 'class': 'k-w k-w-' + kind });
		if (kind === 'to') { [[0.34, 'c'], [0.56, 'b'], [0.8, 'a']].forEach(function (q) { var y = 566 - 560 * q[0]; g.appendChild(sv('path', { 'class': 't-' + q[1], d: 'M-240 572C-40 566 60 ' + y + ' 470 ' + y + 'S960 566 1160 572Z' })); }); return g; }
		if (kind === 'was') { g.appendChild(sv('path', { 'class': 'was-f', d: shape(0) })); g.appendChild(sv('path', { 'class': 'was-i', d: shape(0.46) })); g.appendChild(sv('path', { 'class': 'was-c', d: foam() })); g.appendChild(sv('path', { 'class': 'was-l', d: shape(0) })); return g; }
		[0, 0.13, 0.26, 0.37, 0.5, 0.61, 0.74, 0.87].forEach(function (k, i) { g.appendChild(sv('path', { 'class': 'b' + i, d: shape(k) })); });
		g.appendChild(sv('path', { 'class': 'fo', d: foam() })); [[1014, 206, 9], [1036, 246, 6], [1012, 262, 5], [968, 60, 7], [1000, 104, 6], [884, 14, 5], [1046, 196, 4]].forEach(function (c) { g.appendChild(sv('ellipse', { 'class': 'dr', cx: c[0], cy: c[1], rx: c[2], ry: c[2] })); });
		return g;
	}

	/* ---------- where everything stands ---------- */
	var G = {}, side = null, phone = !Sheet.wide();
	function measure() {
		phone = !Sheet.wide(); D.above(phone); var s = K.scroller;
		if (phone && s) { var b = s.getBoundingClientRect(), at0 = Math.round(stage.getBoundingClientRect().top - b.top + s.scrollTop); stage.style.marginBottom = '0px'; stage.style.height = Math.max(376 + (side ? side.px('low') : 80), s.clientHeight - at0) + 'px'; stage.style.marginBottom = Math.min(0, at0 + stage.offsetHeight - s.scrollHeight) + 'px'; }
		else stage.style.height = stage.style.marginBottom = '';
		var W = stage.clientWidth, V = stage.clientHeight, cover = phone ? (side ? side.px('low') : 190) - (s ? Math.max(0, s.getBoundingClientRect().bottom - stage.getBoundingClientRect().bottom) : 0) : 0, F = phone ? W : W - H('side').offsetWidth - 32, see = V - cover, big = F > 560;
		G = { W: W, V: V, F: F, see: see, big: big };
		if (big) { G.wide = Math.min(254, F * 0.345); G.x0 = F - 134 - G.wide; G.hor = Math.round(see * 0.6); G.tall = Math.min(212, G.hor - 150); G.cw = Math.min(304, F * 0.4); G.cx = 24; G.ct = G.hor - 58; }
		else { var top = phone ? 14 : 66; G.wide = Math.min(260, F * 0.565); G.x0 = Math.round((F - G.wide) * 0.33); G.cw = Math.max(210, Math.min(292, F - 108, (see - 250) * 1.35)); var ch = G.cw / 1.586; G.hor = Math.round(see - ch - (phone ? 80 : 124)); G.tall = Math.max(72, Math.min(phone ? 170 : 216, G.hor - top - 74)); G.cx = Math.round((F - G.cw) / 2) - 4; G.ct = G.hor + 43; }
		G.ch = G.cw / 1.5852; stage.style.setProperty('--turn', f(G.ct + G.ch * 0.26) + 'px'); G.step = G.wide / T[0].days; /* on a laptop the card stands before the first days: the one to come is brought out from behind it */ G.off = G.big ? Math.max(0, (G.cx + G.cw + 74 - G.x0) / G.step - T[1].rest) : 0; G.span = T[1].from - G.off; G.sun = [G.x0 + G.wide * (big ? 0.93 : 0.96), G.hor - (big ? 4 : 2), big ? 70 : 46]; G.h = function (w) { return D.hidden ? G.tall : G.tall * w.asks / MOST; };
	}

	/* ---------- the drawing ---------- */
	function sky() {
		var W = G.W, V = G.V, s = G.sun, g = sv('svg', { width: W, height: V, 'aria-hidden': 'true' }), r, n = 0, far = Math.hypot(Math.max(s[0], W - s[0]), s[1]) + 20, id = 'kfade';
		for (r = far; r > s[2] * 1.5; r *= 0.79) { g.appendChild(sv('circle', { cx: f(s[0]), cy: s[1], r: f(r), 'class': 'ring', style: '--p:' + Math.round(100 * Math.min(1, n / 7)) + '%' })); n++; }
		
		var stars = sv('g', { 'class': 'stars' }), i, a = 7; function die() { a = (a * 16807) % 2147483647; return a / 2147483647; } for (i = 0; i < (G.big ? 34 : 16); i++) stars.appendChild(sv('circle', { cx: f(die() * G.F), cy: f(die() * G.hor * 0.55), r: f(0.7 + die() * 1.1) })); g.appendChild(stars);
		var c = function (x, y, k) { return sv('path', { 'class': 'cloud', transform: 'translate(' + f(x) + ' ' + f(y) + ') scale(' + k + ')', d: 'M0 14a7 7 0 0 1 0-14h34a7 7 0 0 1 7-7h70a7 7 0 0 1 0 14h22a7 7 0 0 1 0 14h-30a7 7 0 0 1-7 7H40a7 7 0 0 1 0-14Z' }); };
		if (G.big) { g.appendChild(c(G.F * 0.27, 74, 1)); g.appendChild(c(G.F * 0.68, 118, 0.8)); g.appendChild(c(G.F * 0.05, 196, 0.62)); } else g.appendChild(c(G.F * 0.52, G.hor - G.tall - 26, 0.62));
		/* one gull */
		var gx = G.big ? G.F * 0.5 : G.F * 0.8, gy = G.big ? 58 : G.hor - G.tall - 56; g.appendChild(sv('path', { 'class': 'gull', transform: 'translate(' + f(gx) + ' ' + f(gy) + ') scale(' + (G.big ? 1 : 0.8) + ')', d: 'M0 0C6-10 15-13 21-5 27-14 38-14 46-5 37-9 28-6 22 3 16-4 8-5 0 0Z' }));
		var over = sv('svg', { width: W, height: V, 'aria-hidden': 'true' }, [sv('circle', { cx: f(s[0]), cy: s[1], r: s[2] * 1.32, 'class': 'glow' }), sv('circle', { cx: f(s[0]), cy: s[1], r: s[2], 'class': 'sun' })]); D.empty(H('sky')).append(g, el('i', 'cool'), over);
	}
	/* the foot of the range, far off: one sheet of paper that comes down to the water */
	function far() {
		var w = G.big ? G.x0 + 40 : G.F * 0.62, h = G.big ? 138 : 74, g = sv('svg', { width: f(w), height: h + 4, viewBox: '0 0 400 140', preserveAspectRatio: 'none', 'aria-hidden': 'true' });
		[['r0', 'M-10 142V30L22 8 52 40 84 22 128 62 160 50 214 90 246 82 300 116 336 112 396 141Z'], ['s0', 'M22 8L52 40 44 46 34 34 26 46 14 30-10 46V30ZM84 22L108 44 98 50 88 40 78 48 66 32ZM160 50L180 65 170 68 160 62 148 66 142 56Z'], ['r1', 'M22 8L52 40 60 76 40 142H-10V60ZM84 22L128 62 120 96 142 142H70L76 80ZM160 50L214 90 206 118 226 142H160L170 100Z'], ['r2', 'M-10 142V96L40 84 92 112 136 100 196 124 240 118 330 141Z'], ['e0', 'M-10 30L22 8 52 40 84 22 128 62 160 50 214 90 246 82 300 116 336 112 396 141']].forEach(function (p) { g.appendChild(sv('path', { 'class': p[0], d: p[1] })); });
		var n = D.empty(H('far')); n.style.top = G.hor - h + 'px'; n.appendChild(g);
	}
	function waves() {
		var n = D.empty(H('strip')); T.forEach(function (w) {
			var x = G.x0 + w.from * G.step, wide = w.fall * G.step, h = w.paid ? G.h(w) : G.tall * 0.9, box = { left: x - 0.33 * wide, top: G.hor - h * 616 / 560 + (h * 6) / 560, width: 1.4 * wide, height: h * 640 / 560 }, css = Object.keys(box).map(function (k) { return k + ':' + f(box[k]) + 'px'; }).join(';');
			if (!w.paid) { w.to = el('div', 'k-wave to', waveArt('to'), { css: css }); n.appendChild(w.to); return; }
			w.was = el('div', 'k-wave was', waveArt('was'), { css: css }); w.up = el('div', 'k-wave up', waveArt('up'), { css: css }); w.deep = box.height; n.appendChild(w.was); n.appendChild(w.up);
		});
	}
	/* the sea in front of it all: four sheets of paper, each with its own swell */
	var beds = []; function sea() {
		var n = D.empty(H('sea')), deep = G.V - G.hor; beds = [];
		(G.big ? [[0, 44, 5, 0.42], [30, 62, 7, 0.58], [74, 88, 10, 0.78], [146, 120, 13, 1]] : [[0, 34, 4, 0.42], [24, 48, 6, 0.58], [72, 72, 8, 0.78], [150, 96, 10, 1]]).forEach(function (l, i) {
			var W = G.W + l[1] * 2, d = 'M0 ' + l[2], x = 0; while (x < W) { d += 'q' + l[1] / 4 + ' ' + -l[2] * 1.6 + ' ' + l[1] / 2 + ' 0t' + l[1] / 2 + ' 0'; x += l[1]; } var H0 = deep - l[0] + 14;
			var s = sv('svg', { 'class': 'bed b' + i, width: x, height: H0, viewBox: '0 0 ' + x + ' ' + H0, style: 'left:' + -l[1] + 'px;top:' + (l[0] - l[2] - 1) + 'px', 'aria-hidden': 'true' }, [sv('path', { d: d + 'V' + H0 + 'H0Z' })]); n.appendChild(s); beds.push({ n: s, w: l[1], k: l[3], y: l[0] });
			/* the sun, laid on each sheet in turn */
			if (i < 3) { var r = G.sun[2], q = [[1.75, 1.3], [1.3, 0.86], [0.6, 0.34]][i], y = (G.big ? [11, 42, 90] : [9, 33, 82])[i], gl = sv('svg', { 'class': 'glint', width: r * 2.4, height: 24, style: 'left:' + f(G.sun[0] - r * 1.2) + 'px;top:' + y + 'px', 'aria-hidden': 'true' }, q.map(function (k, j) { return sv('rect', { x: f(r * (1.2 - k / 2) + (j ? r * 0.1 : 0)), y: j * 13, width: f(r * k), height: 4.4, rx: 2.2 }); })); n.appendChild(gl); }
		});
		n.style.top = G.hor + 'px';
	}
	/* the days, on the water: one mark for each, and the boat's own day in a plate under it */
	var pill = null, marks = []; function rail() {
		var n = D.empty(H('rail')), end = T[1].from + T[1].days, i; marks = []; n.style.top = G.hor + 'px';
		for (i = 0; i <= end; i++) { var w = i >= T[1].from ? T[1] : T[0], j = i - w.from, on = j <= w.days, m = el('i', (on ? (j === 0 || j === w.fall || j === w.days ? 'big' : '') : 'no') + (w.paid ? '' : ' to'), null, { css: 'left:' + f(G.x0 + i * G.step) + 'px' }); marks.push(m); n.appendChild(m); }
	}

	/* the card: 85.6 by 54, on a raft at its mooring */
	var card = null, shine = null, foil = null, turnOver = null;
	function contactless() { return sv('svg', { 'class': 'near', viewBox: '0 0 24 26', 'aria-hidden': 'true' }, [sv('path', { d: 'M4 9q3.600 4 0 8M9 6q6.200 7 0 14M14 3q8.800 10 0 20' })]); }
	function chip() { return sv('svg', { 'class': 'chip', viewBox: '0 0 46 36', 'aria-hidden': 'true' }, [sv('rect', { x: 0.8, y: 0.8, width: 44.4, height: 34.4, rx: 6.5, 'class': 'c0' }), sv('path', { 'class': 'c2', d: 'M.8 12h15V.8h14V12h15.400V6.500Q45.200.8 38.700.8H7.300Q.8.8.8 6.500Z' }), sv('path', { 'class': 'c1', d: 'M.8 12H16M.8 24H16M45.200 12H30M45.200 24H30M16 .8V12Q12 18 16 24V35.200M30 .8V12Q34 18 30 24V35.200M16 12H30M16 24H30' })]); }
	function face() {
		var a = sv('svg', { 'class': 'art', viewBox: '0 0 856 540', 'aria-hidden': 'true' }), i, d = '';
		for (i = 0; i < 15; i++) d += 'M' + (470 + i * 26) + ' -10Q' + (560 + i * 30) + ' ' + (150 + i * 8) + ' ' + (870) + ' ' + (190 + i * 17); foil = sv('g', { 'class': 'foil' }, [sv('path', { d: d }), sv('path', { d: d, transform: 'translate(856 0) scale(-1 1) translate(-300 -40)' })]); a.appendChild(foil);
		a.appendChild(sv('path', { 'class': 'a1', d: 'M0 372Q130 296 292 344T606 330 856 262V540H0Z' })); a.appendChild(sv('path', { 'class': 'a2', d: 'M0 420Q150 350 330 398T650 384 856 330V540H0Z' })); a.appendChild(sv('path', { 'class': 'a3', d: 'M0 478Q170 420 352 462T668 450 856 408V540H0Z' })); a.appendChild(sv('path', { 'class': 'a4', d: 'M0 512Q180 470 372 502T690 492 856 462V540H0Z' }));
		/* the card's own mark: the sun on the water */
		a.appendChild(sv('g', { 'class': 'mark', transform: 'translate(742 330)' }, [sv('path', { 'class': 'm0', d: 'M-46 0A46 46 0 0 1 46 0Z' }), sv('path', { 'class': 'm1', d: 'M-58 14q14.500-12 29 0t29 0 29 0 29 0' })]));
		return a;
	}
	function raft() {
		var n = D.empty(H('raft')), w = G.cw, h = G.ch, s = w / 330, who = R.over.split(' · ').pop().replace(/’s$/, ''), W = w + 64 * s, i, g;
		n.style.left = G.cx + 'px'; n.style.top = G.ct + 'px'; n.style.width = w + 'px'; n.style.height = h + 'px'; n.style.setProperty('--s', s);
		/* the still water gives it back */
		g = el('div', 'k-again', el('div', 'k-face', [face()]), { css: 'top:' + f(h + 40 * s) + 'px;height:' + f(Math.min(h * 0.62, G.V - G.ct - h - 40 * s)) + 'px', 'aria-hidden': 'true' }); g.firstChild.style.height = h + 'px'; n.appendChild(g);
		/* the raft: logs, their ends to us, two lashings, and the post it is moored to */
		var top = sv('svg', { 'class': 'logs', width: f(W), height: f(74 * s), viewBox: '0 0 394 74', style: 'left:' + f(-32 * s) + 'px;top:' + f(h - 20 * s) + 'px', 'aria-hidden': 'true' }), p = function (c, d) { top.appendChild(sv('path', { 'class': c, d: d })); };
		p('beam', 'M6 34H388V60H6Z'); p('l0', 'M30 4H364L392 34H2Z'); for (i = 1; i < 11; i++) p('l1', 'M' + f(30 + i * 30.4) + ' 4L' + f(2 + i * 35.5) + ' 34'); p('lsh', 'M44 8H350L372 27H22Z');
		for (i = 0; i < 11; i++) { var x = 19.7 + i * 35.45, oct = function (r, q) { return 'M' + [[-0.42, -1], [0.42, -1], [1, -0.42], [1, 0.42], [0.42, 1], [-0.42, 1], [-1, 0.42], [-1, -0.42]].map(function (c) { return f(x + c[0] * r) + ' ' + f(50 + q + c[1] * r); }).join('L') + 'Z'; }; p('e2', oct(17.9, 0)); p(i % 2 ? 'e1' : 'e0', oct(16.2, -1)); p('e3', oct(10.4, -1)); p('e4', oct(5, -1)); }
		[70, 306].forEach(function (x) { p('rope', 'M' + (x + 4) + ' 5L' + x + ' 34V66M' + (x + 12) + ' 5L' + (x + 8) + ' 34V66'); }); p('w0', 'M58 16h46l5 13H50ZM290 16h46l8 13h-59Z'); n.appendChild(top);
		/* the card itself */
		shine = el('i', 'shine'); var a = el('div', 'k-face fr', [face(), el('b', 'nm', R.title), contactless(), chip(), el('span', 'who', who), shine]), b = el('div', 'k-face bk', [el('i', 'stripe'), el('span', 'sign', who), el('span', 'fine', K.all.debts.card.foot, { raw: 1 })]);
		card = el('button', 'k-card', [el('i', 'edge e1'), el('i', 'edge e2'), a, b], { type: 'button', 'aria-pressed': 'false', 'aria-label': 'The ' + R.title + ', ' + who + '’s. Turn it over', css: 'width:' + w + 'px;height:' + h + 'px' });
		n.appendChild(el('div', 'k-stand', card)); n.appendChild(sv('svg', { 'class': 'wedge', width: f(W), height: f(74 * s), viewBox: '0 0 394 74', style: 'left:' + f(-32 * s) + 'px;top:' + f(h - 20 * s) + 'px', 'aria-hidden': 'true' }, [sv('path', { 'class': 'w1', d: 'M50 29h59v7H50ZM285 29h59v7h-59Z' }), sv('path', { 'class': 'w2', d: 'M54 17h50l5 12H50ZM290 17h50l4 12h-59Z' })]));
		var post = sv('svg', { 'class': 'post', width: f(60 * s), height: f(150 * s), viewBox: '0 0 60 150', style: 'left:' + f(w + 20 * s) + 'px;top:' + f(h - 82 * s) + 'px', 'aria-hidden': 'true' }); [['q3', 'M-6 104Q10 122 24 74'], ['q0', 'M22 18H42V150H22Z'], ['q1', 'M34 18H42V150H34Z'], ['q2', 'M18 18L22 8H42L46 18Z'], ['q4', 'M20 62h24M20 68h24M20 74h24'], ['q5', 'M22 30H7M11 30V38'], ['lamp', 'M5 40H17V56H5Z'], ['q6', 'M3 40L7 36H15L19 40ZM3 56H19V59H3Z']].forEach(function (q) { post.appendChild(sv('path', { 'class': q[0], d: q[1] })); }); n.appendChild(post);
		n.appendChild(sv('svg', { 'class': 'lap', width: f(W + 30), height: 16, viewBox: '0 0 ' + f(W + 30) + ' 16', style: 'left:' + f(-32 * s - 12) + 'px;top:' + f(h + 40 * s) + 'px', 'aria-hidden': 'true' }, [sv('path', { d: (function () { var d = 'M2 8', x = 2; while (x < W + 14) { d += 'q6-7 12 0t12 0'; x += 24; } return d; })() })])); hold();
	}

	/* the paper boat, with the walker of the range in it and the lantern */
	var boat = null, hull = null; function vessel() {
		var p = function (d, c) { return sv('path', { d: d, 'class': c }); }, k = G.big ? 1.12 : 0.86;
		hull = sv('svg', { width: 100 * k, height: 92 * k, viewBox: '-48 -74 96 88', 'aria-hidden': 'true' }, [p('M-3.500-50C-10-51.500-14-47-23-49.500L-20-43.500C-13-42-9-45.500-3.500-45.500Z', 'v-sc'), p('M-5.400-50C-9-41-12-27-13-10H11C10-27 8-41 5.600-50Z', 'v-co'), p('M-5.400-50C-9-41-12-27-13-10H-4C-4-26-2.600-40-.6-50Z', 'v-fo'), sv('circle', { cx: 1.4, cy: -56, r: 5.4, 'class': 'v-sk' }), p('M-9-58.600L12.200-60.400 11.400-62.200H7.200L5.400-70.400-3.800-69.400-4.800-61.400-9.200-60.400Z', 'v-ha'), p('M-4.800-61.800L7.200-62.900 6.600-65.400-4.500-64.400Z', 'v-sc'), p('M-6-53L7-52.400 7.400-47.400-6.400-46.800Z', 'v-sc'), sv('circle', { cx: 18, cy: -25, r: 17, 'class': 'v-gl' }), p('M18-37.600V-33.400', 'v-wi'), p('M13-31L15-34H21L23-31ZM12.800-20H23.200V-18H12.800Z', 'v-ha'), sv('rect', { x: 13.8, y: -31, width: 8.4, height: 11, 'class': 'v-pa' }), p('M18-29C20.600-25.600 20.400-22 18-21.400 15.600-22 15.400-25.600 18-29Z', 'v-fi'), p('M.6-46.600L5.600-47 18.400-40 16.800-35.800 2-39Z', 'v-ar'), p('M-40-14L-20-6 0-19 20-6 40-14 27 10H-27Z', 'v-b0'), p('M-20-6L0 10H-27L-40-14Z', 'v-b1'), p('M20-6L0 10H27L40-14Z', 'v-b2'), p('M-20-6L0 10 20-6M0-19V10', 'v-cr')]);
		var old = H('boat'), n = el('button', 'k-boat', hull, { type: 'button', role: 'slider', 'data-host': 'boat', 'aria-label': 'Sail through the days of the statement', 'aria-valuemin': 0, 'data-hold': '1' }); n.style.width = 100 * k + 'px'; n.style.height = 92 * k + 'px'; G.bw = 100 * k; G.bh = 92 * k * 78 / 88; old.replaceWith(n); boat = n; boat.addEventListener('keydown', keys);
		pill = el('b', 'k-pill'); H('rail').appendChild(pill);
	}

	/* ---------- the plates: what the wave asked, the day it was paid; what is to come ---------- */
	function plate(cls, a, b, x, y, go, ic) { return el('button', 'k-plate ' + cls, [ic ? D.icon(ic, 's') : null, el('span', '', [el('b', '', a), el('span', '', b)])], { type: 'button', css: 'left:' + f(x) + 'px;top:' + f(y) + 'px', 'aria-label': a + ', ' + b, go: go }); }
	function plates() {
		var n = D.empty(H('tags')); T.forEach(function (w, i) {
			var x = G.x0 + w.from * G.step, h = w.paid ? G.h(w) : G.tall * 0.8, r = x + w.fall * G.step;
			w.a = plate(w.paid ? 'on' : 'on to', w.paid ? st.statement.say : ev.next.say[0].toUpperCase() + ev.next.say.slice(1), (w.paid ? 'came ' : '') + say(w, 0), x + w.fall * G.step * (w.paid ? 0.4 : 0.36), G.hor - (G.big ? 60 : 54), function () { sail(i, 0); });
			w.b = plate('fl', w.paid ? 'Paid in full' : 'Due', say(w, w.fall), 0, 0, function () { sail(i, w.fall); }, w.paid && G.big ? 'check' : null); n.appendChild(w.a); n.appendChild(w.b);
			w.a.style.transform = 'translateX(-50%)'; if (G.big) w.a.style.left = f(Math.max(parseFloat(w.a.style.left), G.cx + G.cw + 14 + w.a.offsetWidth / 2 + (i ? G.span * G.step : 0))) + 'px'; var bw = w.b.offsetWidth, px = r + (G.big ? 34 : 26), lift = G.big ? 86 : 70, bx = Math.min(px, G.F - bw - 8); if (!w.paid) bx = Math.min(px, G.F - 8 - bw + G.span * G.step);
			w.b.style.left = f(bx) + 'px'; w.b.style.top = f(G.hor - lift - 48) + 'px'; n.appendChild(w.pole = el('i', 'k-pole', null, { css: 'left:' + f(Math.max(bx + 5, Math.min(px, bx + bw - 6))) + 'px;top:' + f(G.hor - lift) + 'px;height:' + (lift + 8) + 'px' }));
		});
	}

	/* ---------- the mover ---------- */
	var M = { pan: { x: 0, v: 0, to: 0 }, day: { x: T[0].at, v: 0, to: T[0].at }, up: { x: 0, v: 0, to: 0 }, rx: { x: 0, v: 0, to: 0 }, ry: { x: 0, v: 0, to: 0 }, turn: { x: 0, v: 0, to: 0 }, bob: { x: 0, v: 0, to: 0 } }, STIFF = { pan: 150, day: 130, up: 120, rx: 190, ry: 190, turn: 90, bob: 70 }, DAMP = { pan: 0.92, day: 1, up: 0.86, rx: 0.8, ry: 0.8, turn: 0.86, bob: 0.34 }, spin = 0, then = 0, held = '', sent = -1;
	function wake() { if (K.reduced()) { Object.keys(M).forEach(function (k) { if (held !== k) M[k].x = M[k].to; M[k].v = 0; }); paint(); return; } if (!spin) { then = 0; spin = requestAnimationFrame(step); } }
	function step(t) {
		var q = then ? Math.min(0.034, (t - then) / 1000) : 0.016, live = !!held, i, k, m, s; then = t;
		for (i = 0; i < 2; i++) for (k in M) { m = M[k]; if (held === k) continue; s = STIFF[k]; m.v += (-s * (m.x - m.to) - 2 * DAMP[k] * Math.sqrt(s) * m.v) * q / 2; m.x += m.v * q / 2; }
		for (k in M) { m = M[k]; if (held !== k && Math.abs(m.x - m.to) < 0.0015 && Math.abs(m.v) < 0.01) { m.x = m.to; m.v = 0; } else live = true; }
		paint(); spin = live ? requestAnimationFrame(step) : 0;
	}
	/* the wave stands while the boat is on its days, and goes down on the day it was paid */
	function paint() {
		var i = M.pan.x, cam = i * G.span, w0 = T[0], w1 = T[1], near = T[front], j = M.day.x, over = front ? 1 - i : i, other = T[front ? 0 : 1], here = near.from + j, there = other.from + other.at, bx = here + (there - here) * Math.max(0, Math.min(1, over)), sx = -cam * G.step, X = G.x0 + (bx - cam) * G.step;
		var want = w0.at === undefined ? 0 : front === 0 ? (j < w0.fall - 0.5 ? 1 : 0) : 0; if (M.up.to !== want) { M.up.to = want; if (!want) { M.bob.v += 1.5; land(X); } if (!spin && !K.reduced()) wake(); if (K.reduced()) M.up.x = want; }
		var t = 'translate3d(' + f(sx) + 'px,0,0)'; H('strip').style.transform = H('tags').style.transform = H('rail').style.transform = t; H('far').style.transform = 'translate3d(' + f(-i * 16) + 'px,0,0)';
		var u = Math.max(0, Math.min(1.06, M.up.x)); w0.up.style.transform = 'translate3d(' + f((1 - u) * 26) + 'px,' + f((1 - Math.min(1, u)) * (w0.deep + 6)) + 'px,0)'; w0.up.style.visibility = u < 0.004 ? 'hidden' : ''; w0.was.style.opacity = f(100 * Math.max(0, 1 - u * 1.6)) / 100; w1.to.style.opacity = f(30 + 70 * Math.max(0, Math.min(1, i))) / 100; K.$('.cool', H('sky')).style.opacity = f(Math.min(1, u) * 100) / 100;
		/* the boat: on the crest, or level on the water */
		var c = crest(1000 * (bx - w0.from) / w0.fall), high = (560 - c.y) / 560 * G.h(w0) * Math.max(0, Math.min(1, u)); if (bx < -2 || c.y > 570) high = 0; var lean = Math.max(-0.35, Math.min(0.42, c.lean * G.h(w0) / (560) * 1000 / (w0.fall * G.step))) * Math.min(1, u) * 0.8, rock = M.bob.x * 7;
		boat.style.transform = 'translate3d(' + f(X - G.bw / 2) + 'px,' + f(G.hor - high - G.bh + 5 * (1 - Math.min(1, u))) + 'px,0) rotate(' + f(lean * 57.3 + rock) + 'deg)';
		var d = Math.round(j); pill.style.transform = 'translate3d(' + f(G.x0 + bx * G.step) + 'px,0,0) translateX(-50%)';
		beds.forEach(function (b) { b.n.style.transform = 'translate3d(' + f(-(((cam * G.step * b.k + bx * 3 * b.k) % b.w) + b.w) % b.w + b.w * 0) + 'px,' + f(Math.sin(M.bob.x * 3 + b.y) * 0 + M.bob.x * 3 * b.k) + 'px,0)'; });
		H('raft').style.transform = 'translate3d(0,' + f(M.bob.x * 5) + 'px,0) rotate(' + f(M.bob.x * 0.9) + 'deg)';
		var flip = M.turn.x * 180; card.style.transform = 'rotateX(' + f(3 + M.rx.x) + 'deg) rotateY(' + f(-9 * Math.cos(flip / 57.3) + M.ry.x + flip) + 'deg)'; shine.style.transform = 'translate3d(' + f(46 + M.ry.x * 7.5 - M.rx.x * 2) + '%,0,0)'; foil.style.transform = 'translate(' + f(M.ry.x * 1.6) + 'px,' + f(M.rx.x * -1.2) + 'px)';
		var key = front * 100 + d; if (key !== sent) { sent = key; follow(d); }
	}
	/* it comes down once: two rings go out over the water, and the flag has its tick */
	var rings = null; function land(x) {
		if (K.reduced() || !boat) return; if (!rings || !rings.isConnected) { rings = sv('svg', { 'class': 'k-rings', width: 200, height: 40, viewBox: '-100 -20 200 40', 'aria-hidden': 'true' }, [sv('ellipse', { rx: 92, ry: 13 }), sv('ellipse', { rx: 92, ry: 13 })]); stage.appendChild(rings); }
		rings.style.left = x - 100 + 'px'; rings.style.top = G.hor - 12 + 'px'; K.$$('ellipse', rings).forEach(function (n, i) { K.play(n, [{ transform: 'scale(0.3)', opacity: 0 }, { opacity: 1, offset: 0.25 }, { transform: 'scale(1)', opacity: 0 }], 900, { delay: 170 + i * 150, easing: 'ease-out' }); });
		var t = K.$('.p-ic', T[0].b); if (t) K.play(t, [{ transform: 'scale(0.2)' }, { transform: 'none' }], 460, { delay: 180, easing: K.ease.spring });
	}
	/* what the days say, everywhere they are said */
	var was = null; function follow(j) {
		var w = T[front], owes = w.paid && j < w.fall, left = Math.max(0, w.days - j); D.put(pill, !w.paid && j === w.rest ? 'Today, ' + short(w, j) : short(w, j)); boat.setAttribute('aria-valuemax', w.days); boat.setAttribute('aria-valuenow', j); boat.setAttribute('aria-valuetext', D.plain((owes ? '' : say(w, j) + '. ') + tell(w, j)));
		marks.forEach(function (m, i) { m.classList.toggle('done', i <= w.from + j && i >= w.from); }); head(owes, j, left); body(owes, j, left); T.forEach(function (q, i) { [q.a, q.b, q.pole].forEach(function (n) { n.classList.toggle('mute', i !== front); }); }); w.b.classList.toggle('wait', !!owes); if (owes && G.x0 + (j + 0.5) * G.step + G.bw * 0.45 > parseFloat(w.b.style.left)) { w.b.classList.add('mute'); w.pole.classList.add('mute'); }
		if (owes) { if (w.paid) D.put(K.$('b', w.b), 'Due'); } else D.put(K.$('b', w.b), w.paid ? 'Paid in full' : 'Due');
	}

	/* ---------- the card at the side, and the sheet that stands on a phone ---------- */
	var P = {}; function panel() {
		var who = R.over; P.fig = el('b', 'fig', R.value.say); P.nt = el('span', 'nt', R.valueNote); P.sub = el('span', 'sub'); P.chip = el('span', 'k-chip');
		function upd(cls) { return el('button', cls, [D.icon('update', 's'), el('span', '', 'Update'), el('span', 'sr-only', R.update.replace('Update', ''))], { type: 'button', 'aria-haspopup': 'dialog', go: function (e) { D.pop(R.update, 'From its statement', el('p', 'p-say', R.stats.note), e.currentTarget, 'hero'); } }); }
		phone = !Sheet.wide(); var h = el('div', 'k-hd', [el('span', 'ov', who), el('h2', 'nm', R.title), P.sub, el('span', 'am', [P.fig, P.nt]), P.chip, phone ? null : upd('r-btn k-up')]);
		P.line = el('p', 'k-tell'); P.tabs = el('div', 'k-tabs', T.map(function (w, i) { return el('button', 'k-tab', [mini(w), el('span', '', [el('span', '', MON[day(w, 0).getUTCMonth()] + ' statement'), el('b', '', w.paid ? st.statement.say : ev.next.say)])], { type: 'button', role: 'tab', 'data-tab': i, go: function () { to(i); } }); }), { role: 'tablist', 'aria-label': 'The statements' });
		P.tabs.addEventListener('keydown', function (e) { var d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); to(Math.max(0, Math.min(T.length - 1, front + d))); K.$('[data-tab="' + front + '"]', P.tabs).focus({ preventScroll: true }); } });
		P.leaves = el('div', 'k-leaves', ['Minimum', 'Due', 'Days left'].map(function (n) { return el('div', 'k-leaf', [el('i', '', n), el('b'), el('span')]); }));
		P.evs = el('div', 'k-evs', [['statement', 0, 0], ['paid', 0, T[0].fall], ['next', 1, T[1].rest]].map(function (q) { var e = ev[q[0]], p = e.title.split(' · '); return el('button', 'k-ev', [el('span', 'mp-icontile tl', D.icon(D.EVIC[q[0]] || 'calendar', 's')), el('b', 'nm', p[0]), el('span', 'v', e.say), el('span', 'no', q[0] === 'statement' ? p[1] : p[1] + (q[0] === 'next' ? ', ' : ' · ') + e.note.split('; ')[0])], { type: 'button', 'data-ev': q[0], 'data-front': q[1], 'data-day': q[2], go: function () { sail(q[1], q[2]); } }); }));
		var b = el('div', 'k-bd', [P.line, P.tabs, P.leaves, P.evs, D.details(R), phone ? upd('k-upd') : null]); var stood = side && side.wide !== phone ? side.height : phone ? 'low' : 'half', again = !!side; if (side) side.free(); D.empty(H('side'));
		side = Sheet.stand({ into: H('side'), head: h, body: b, heights: ['low', 'half', 'full'], at: stood, still: again, label: R.title, onswipe: function (d) { var n = Math.max(0, Math.min(T.length - 1, front + d)); if (n !== front) to(n); } }); side.node.classList.add('k-sh'); side.node.dataset.tone = 'hero';
	}
	function mini(w) { var g = sv('svg', { 'class': 'mini', viewBox: '0 0 40 30', 'aria-hidden': 'true' }); if (w.paid) { var s = sv('svg', { x: 0, y: 1, width: 40, height: 23, viewBox: '-330 -60 1400 640', preserveAspectRatio: 'none' }, [sv('path', { 'class': 'm-b', d: shape(0) }), sv('path', { 'class': 'm-c', d: shape(0.4) }), sv('path', { 'class': 'm-f', d: foam() })]); g.appendChild(s); } else g.appendChild(sv('path', { 'class': 'm-t', d: 'M4 23C10 22 13 11 20 11S30 22 36 23' })); g.appendChild(sv('path', { 'class': 'm-s', d: 'M0 25q3.300-3 6.700 0t6.700 0 6.700 0 6.700 0 6.700 0 6.700 0V30H0Z' })); return g; }
	function head(owes, j, left) {
		var w = T[front]; var n = owes ? T[0].asks : R.value.n; if (D.hidden) D.put(P.fig, R.value.say); else if (was !== null && was !== n) K.roll(P.fig, was, n, K.pounds, 420); else P.fig.textContent = owes ? st.statement.say : R.value.say; was = n;
		D.put(P.nt, owes ? 'to pay' : R.valueNote); D.put(P.sub, owes ? (left ? many(left) + ' left, due ' : 'due ') + say(w, w.days) : w.paid ? 'Paid in full, ' + say(w, w.fall) : 'Next statement ' + say(w, 0)); D.empty(P.chip).appendChild(owes ? D.chip('Due ' + say(w, w.days), 'neutral', 'calendar') : D.chip(R.chips[0].text, R.chips[0].tone, 'check'));
	}
	function leaf(i, big, foot) { var n = P.leaves.children[i], b = n.children[1], old = b.textContent; D.put(b, big); D.put(n.children[2], foot); if (old && old !== b.textContent) K.play(b, [{ transform: 'perspective(200px) rotateX(-72deg)', transformOrigin: '50% 0' }, { transform: 'none', transformOrigin: '50% 0' }], 200); }
	function body(owes, j, left) {
		var w = T[front]; D.put(P.line, tell(w, j)); K.$$('.k-tab', P.tabs).forEach(function (n, i) { n.setAttribute('aria-selected', i === front); n.tabIndex = i === front ? 0 : -1; });
		leaf(0, w.paid ? st.minimum.say : 'Not yet', w.paid ? 'at the least' : 'known'); leaf(1, short(w, w.days), LONG[day(w, w.days).getUTCDay()]); leaf(2, String(left), w.paid ? (owes ? 'from ' + short(w, j) : 'paid that day') : j === w.rest ? 'from today' : 'from ' + short(w, j));
		K.$$('.k-ev', P.evs).forEach(function (n) { n.classList.toggle('p-on', +n.dataset.front === front && (front === 1 || +n.dataset.day === j)); });
	}

	/* ---------- the hand ---------- */
	function to(i, day) { if (i === front && day === M.day.to && !K.reduced()) M.bob.v += 0.7; /* it is there already: the boat nods */ if (i !== front) { T[front].at = T[front].rest; front = i; M.day.x = T[i].at; M.day.v = 0; M.day.to = T[i].at; M.pan.to = i; M.bob.v += 0.7; sent = -1; D.say(tell(T[i], T[i].at)); turns(); } if (day != null) { T[i].at = day; M.day.to = day; } wake(); }
	function sail(i, j) { to(i, j); D.say(say(T[i], j) + '. ' + tell(T[i], j)); }
	function keys(e) { var w = T[front], j = Math.round(M.day.to), n = { ArrowRight: j + 1, ArrowUp: j + 1, ArrowLeft: j - 1, ArrowDown: j - 1, PageUp: j + 7, PageDown: j - 7, Home: 0, End: w.days }[e.key]; if (n == null) return; e.preventDefault(); n = Math.max(0, Math.min(w.days, n)); w.at = n; M.day.to = n; wake(); }
	function turns() { var n = D.empty(H('turn')); [[-1, 'left', 'The statement before'], [1, 'right', 'The next statement']].forEach(function (q) { var b = el('button', 'k-go', D.icon(q[1]), { type: 'button', 'data-go': q[0], 'aria-label': q[2], go: function () { to(front + q[0]); var a = K.$('[data-go="' + q[0] + '"]', H('turn')); if (a.disabled) a = K.$('[data-go="' + -q[0] + '"]', H('turn')); a.focus({ preventScroll: true }); } }); b.disabled = !T[front + q[0]]; n.appendChild(b); }); }
	function hold() {
		/* the card tilts under the finger, and is turned over by a press */
		var c = card, dn = null; function lean(e) { var r = H('raft').getBoundingClientRect(); M.ry.to = Math.max(-1, Math.min(1, (e.clientX - r.left - r.width / 2) / (r.width / 2))) * 13; M.rx.to = -Math.max(-1, Math.min(1, (e.clientY - r.top - r.height / 2) / (r.height / 2))) * 8; wake(); } function level() { M.rx.to = M.ry.to = 0; wake(); }
		c.addEventListener('pointerenter', function (e) { if (e.pointerType !== 'touch') lean(e); }); c.addEventListener('pointermove', lean); c.addEventListener('pointerdown', function (e) { dn = [e.clientX, e.clientY]; lean(e); }); ['pointerleave', 'pointerup', 'pointercancel'].forEach(function (k) { c.addEventListener(k, function (e) { if (k !== 'pointerup' || e.pointerType === 'touch') level(); }); });
		c.addEventListener('click', function (e) { if (dn && Math.hypot(e.clientX - dn[0], e.clientY - dn[1]) > 9 && e.detail) return; M.turn.to = M.turn.to ? 0 : 1; c.setAttribute('aria-pressed', !!M.turn.to); c.classList.toggle('over', !!M.turn.to); D.say(M.turn.to ? K.all.debts.card.foot : R.title); wake(); });
	}
	/* across the sky: from statement to statement; across the wave and the water: from day to day. Under 8 px it is a press */
	var g = null; stage.addEventListener('pointerdown', function (e) {
		if (e.button || g || (e.target.closest('button,a,.k-side') && !e.target.closest('.k-boat'))) return; var r = stage.getBoundingClientRect(), y = e.clientY - r.top; g = { id: e.pointerId, x: e.clientX, y: e.clientY, kind: e.target.closest('.k-boat') || y > G.hor - G.tall - 8 ? 'day' : 'pan', far: false, at: [[e.timeStamp, e.clientX]], from: 0, l: r.left };
	});
	addEventListener('pointermove', function (e) {
		if (!g || e.pointerId !== g.id) return; var dx = e.clientX - g.x; if (!g.far) { if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(e.clientY - g.y)) return; g.far = true; g.x = e.clientX; g.from = M[g.kind].x; M[g.kind].v = 0; held = g.kind; stage.classList.add('drag'); try { stage.setPointerCapture(g.id); } catch (x) { /* a made-up pointer */ } dx = 0; }
		g.at.push([e.timeStamp, e.clientX]); if (g.at.length > 6) g.at.shift(); if (g.kind === 'day') { var w = T[front]; M.day.x = M.day.to = Math.max(0, Math.min(w.days, g.from + dx / G.step)); } else { var p = g.from - dx / (G.span * G.step), n = T.length - 1; M.pan.x = p < 0 ? p * 0.35 : p > n ? n + (p - n) * 0.35 : p; } wake();
	});
	['pointerup', 'pointercancel'].forEach(function (k) { addEventListener(k, function (e) {
		if (!g || e.pointerId !== g.id) return; var q = g, a = q.at[0], z = q.at[q.at.length - 1], v = z[0] - a[0] > 4 && e.timeStamp - z[0] < 80 ? (z[1] - a[1]) / (z[0] - a[0]) : 0, w = T[front]; g = null; held = ''; stage.classList.remove('drag');
		if (!q.far) { if (k === 'pointerup' && q.kind === 'day' && !(e.target.closest && e.target.closest('button'))) { var j = Math.round((e.clientX - q.l - G.x0) / G.step); if (j >= -1 && j <= w.days + 1) sail(front, Math.max(0, Math.min(w.days, j))); } return; }
		stage.addEventListener('click', quiet, { capture: true, once: true }); setTimeout(function () { stage.removeEventListener('click', quiet, true); }, 60);
		if (q.kind === 'day') { M.day.v = v * 1000 / G.step * 0.4; w.at = M.day.to = Math.max(0, Math.min(w.days, Math.round(M.day.x + v * 90 / G.step))); D.say(say(w, w.at) + '. ' + tell(w, w.at)); }
		else { M.pan.v = -v * 1000 / (G.span * G.step); var by = M.pan.x - v * 0.42, n = Math.max(0, Math.min(T.length - 1, by - front > 0.14 ? front + 1 : by - front < -0.14 ? front - 1 : front)); if (n !== front) to(n); else M.pan.to = front; } wake();
	}); }); function quiet(e) { e.stopPropagation(); e.preventDefault(); }

	/* ---------- the page ---------- */
	function build() {
		D.put(H('words'), R.title + '. ' + R.over + '. ' + R.value.say + ' ' + R.valueNote + '. ' + R.line);
		D.empty(H('back')).appendChild(el('a', 'r-back', [D.icon('left'), el('span', '', 'All debts')], { href: D.href('debts') })); panel(); measure(); sky(); far(); waves(); sea(); rail(); vessel(); raft(); plates(); turns();
		D.put(H('key'), D.hidden ? 'While amounts are hidden, the wave’s height says nothing.' : 'A wave is as high as its statement. Drag the boat through its days.'); stage.classList.toggle('big', G.big); sent = -1; was = null; M.day.x = M.day.to = T[front].at; M.pan.x = M.pan.to = front; M.up.x = M.up.to = 0; paint();
	}
	/* the arrival: the statement comes in and the wave stands; it is paid, the wave goes down, and the sea is calm */
	function arrive() { if (K.reduced() || front || document.hidden) return; var w = T[0]; w.at = w.fall; M.day.x = w.fall * 0.42; M.day.v = 0; M.day.to = M.day.x; M.up.x = 0.2; M.up.to = 1; M.up.v = 4; sent = -1; was = null; wake(); K.later(function () { if (front || g) return; M.day.to = w.fall; wake(); }, 420); }
	D.draw(function (go, why) { build(); }); arrive();
	K.onPlay(function () { front = 0; T.forEach(function (w) { w.at = w.rest; }); if (M.turn.to) card.click(); build(); arrive(); });
})();
