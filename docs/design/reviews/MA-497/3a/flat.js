/* MA-497, option 3a: the turning islands drawn on paper. WorldFlat(o) keeps World's whole contract (kit/blend.md) without WebGL: it is what shows while the 3D loads,
   on a device that has none, and under #flat. The houses, lighthouses, trees, jars, boats, rock, chains and clouds are option 2a's own drawings. Each island is a few
   sheets of paper standing one behind another in CSS 3D; the ring, the camera and the hand are worked out here and written once a frame. It needs nothing but the
   page's --mp- colours; K.reduced, if there is a K, is asked for Reduce Motion. At rest nothing runs. */
(function () {
	'use strict';
	var NS = 'http://www.w3.org/2000/svg', G = null, uid = 0;
	/* every class drawn here is f- something, so no page's css can touch the picture */
	function sv(name, at, kids) { var n = document.createElementNS(NS, name); Object.keys(at || {}).forEach(function (k) { n.setAttribute(k, k === 'class' ? 'f-' + at[k] : at[k]); }); (kids || []).forEach(function (k) { n.appendChild(k); }); return n; }
	function box(cls, css) { var n = document.createElement('div'); n.className = cls; if (css) n.style.cssText = css; return n; }

	/* ================= the drawings: units, 0,0 the foot, y up is negative. i0 deep, i1 the kind's own colour, i2 to i4 paler, w a window that is lit at night ================= */
	function P(c, d, w) { var n = sv('path', { 'class': c, d: d }); if (w) n.setAttribute('stroke-width', w); G.appendChild(n); return n; }
	function R(c, x, y, w, h, r) { var n = sv('rect', { 'class': c, x: x, y: y, width: w, height: h }); if (r) n.setAttribute('rx', r); G.appendChild(n); return n; }
	function O(c, x, y, rx, ry) { G.appendChild(sv('ellipse', { 'class': c, cx: x, cy: y, rx: rx, ry: ry == null ? rx : ry })); }
	function into(at, go) { var was = G, g = sv('g', at); G.appendChild(g); G = g; go(); G = was; return g; }
	/* a wall that goes back to the right: inside go, x runs along its depth and y up it */
	function side(x, y, go) { into({ transform: 'matrix(1 -0.42 0 1 ' + x + ' ' + y + ')' }, go); }
	function rnd(seed) { var s = seed * 9301 + 49297; return function (a, b) { s = (s * 9301 + 49297) % 233280; return a + (b - a) * s / 233280; }; }
	function tree(x, y, s, a, b) { into({ transform: 'translate(' + x + ' ' + y + ') scale(' + s + ')' }, function () { P('i0', 'M-3 0 L-2 -20 L-9 -28 L-7 -30 L-1 -24 L0 -34 L3 -34 L2.5 -23 L9 -29 L10.5 -27 L3 -18 L4 0Z'); P(a, 'M-24 -34 q-8 -12 4 -18 q0 -14 15 -14 q10 -9 20 0 q15 2 12 16 q9 10 -2 17 q-8 7 -19 2 q-9 7 -18 1 q-9 2 -12 -4Z'); P(b, 'M-19 -40 q-4 -9 5 -12 q1 -10 12 -9 q7 -5 13 0 q-9 2 -9 8 q-9 0 -9 8 q-7 -1 -12 5Z'); }); }
	function bush(x, y, w, a, b) { P(a, 'M' + (x - w) + ' ' + y + ' q-1 -' + w * 0.7 + ' ' + w * 0.6 + ' -' + w * 0.7 + ' q' + w * 0.3 + ' -' + w * 0.5 + ' ' + w * 0.8 + ' -' + w * 0.1 + ' q' + w * 0.7 + ' 0 ' + w * 0.6 + ' ' + w * 0.8 + 'Z'); P(b, 'M' + (x - w * 0.8) + ' ' + (y - w * 0.3) + ' q0 -' + w * 0.4 + ' ' + w * 0.5 + ' -' + w * 0.4 + ' q-' + w * 0.1 + ' ' + w * 0.3 + ' -' + w * 0.5 + ' ' + w * 0.4 + 'Z'); }
	function win(x, y, w, h, bar) { R('i0', x - 1.2, y - 1.2, w + 2.4, h + 2.4); R('w', x, y, w, h); if (bar !== 0) { P('l0', 'M' + (x + w / 2) + ' ' + y + 'V' + (y + h) + 'M' + x + ' ' + (y + h * 0.45) + 'H' + (x + w), 1); } R('i4', x - 2, y + h + 1, w + 4, 2); }
	function rail(x, y, w, h, n) { var d = ''; for (var i = 0; i <= n; i++) d += 'M' + (x + w * i / n) + ' ' + y + 'v' + h; P('l0', d, 0.9); P('l0', 'M' + (x - 1) + ' ' + y + 'h' + (w + 2), 1.8); }
	var THINGS = {
		house: function () {
			/* the far garden */
			tree(-86, -8, 0.95, 'i1', 'i2'); tree(88, -10, 0.72, 'i0', 'i1');
			/* the main wing, its side wall and its roof */
			P('i2', 'M58 1 L74 -6 L74 -56 L66 -80 L58 -50Z'); R('i4', -10, -50, 68, 52); P('i3', 'M-10 -50H58V-44H-10Z');
			side(58, 1, function () { win(4, -38, 8, 13, 0); win(4, -17, 8, 11, 0); });
			P('i1', 'M-14 -47 L62 -47 L69 -83 L-4 -83Z'); P('l0', 'M-11 -55H63.600M-9 -64H65.500M-7 -73H67.500', 1.1); P('i0', 'M62 -47 L69 -83 L78 -57 L75 -54 L68.500 -75 L64 -44Z'); P('i0', 'M-14 -47 H62 v3.500 H-14Z');
			/* the chimney */
			P('i0', 'M50 -98 l7 -3 v24 l-7 3Z'); R('i2', 38, -98, 12, 26); R('i1', 36, -102, 16, 5); R('i0', 39, -108, 4, 6); R('i0', 45, -108, 4, 6); P('l1', 'M38 -90h12M38 -84h12', 0.9);
			win(8, -40, 15, 17); win(33, -40, 15, 17); win(33, -17, 17, 13);
			/* the front gable */
			P('i2', 'M-9 7 L0 3 L0 -56 L-9 -50Z'); P('i4', 'M-61 7 V-50 L-35 -89 L-9 -50 V7Z'); P('i3', 'M-61 -47 L-35 -86 L-9 -47 V-50 L-35 -89 L-61 -50Z');
			P('i1', 'M-35 -97 L-20 -102 L10 -56 L-4 -46Z'); P('l0', 'M-27 -85 L-13 -90M-19 -73 L-4 -79M-12 -60 L3 -67', 1.1); P('i0', 'M-35 -97 L-67 -48 L-62 -45 L-35 -87 L-8 -45 L-3 -48Z');
			win(-45, -44, 20, 17); P('l0', 'M-38.300 -44v17M-31.600 -44v17', 1); O('i1', -35, -66, 5); O('w', -35, -66, 3.300);
			/* the bay */
			P('i2', 'M-56 -20 H-16 L-20 -26 H-52Z'); P('i0', 'M-57 -20H-15v2.500H-57Z'); R('i3', -54, -17.500, 36, 22); [-52, -41, -30].forEach(function (x) { R('w', x, -15, 9.500, 13); R('l0', x, -15, 9.500, 13); }); R('i4', -56, -1, 40, 3);
			/* the door and its porch */
			P('i0', 'M6 -26 L28 -26 L25 -31 H9Z'); R('i1', 10, -24, 14, 26); R('i2', 12.500, -21, 9, 8); R('i2', 12.500, -10, 9, 9); O('i4', 21, -9, 1.200); R('i3', 7, 2, 20, 3); R('i4', 5, 5, 24, 3.500); P('l1', 'M7.500 -24V2M26.500 -24V2', 1.6);
			/* the path, the hedge, the fence, the post box */
			P('i4', 'M7 8.500 H28 Q34 14 50 17 L26 20 Q14 14 7 8.500Z'); P('l2', 'M12 11.500h18M20 15h20', 1);
			bush(-68, 9, 9, 'i1', 'i2'); bush(-50, 14, 8, 'i0', 'i1'); bush(-30, 16, 8, 'i1', 'i2'); bush(-10, 17, 7, 'i0', 'i1');
			P('l0', 'M46 9 H92', 1.5); P('l0', 'M46 3 H92', 1.5); for (var i = 0; i < 9; i++) P('i4', 'M' + (46 + i * 5.500) + ' 12v-13l1.700 -2.500l1.700 2.500v13Z'); P('l0', 'M37 17V2', 2); P('i1', 'M31 3 v-5 q0 -4 4 -4h7v9Z'); R('i4', 33, -2, 5, 1.500);
			/* washing on a line, at the side of the house */
			P('l0', 'M66 -4V-26M96 -6V-25M66 -25Q81 -20 96 -24', 1.1); P('i4', 'M71 -23.500l7 1.500v11l-7 -1.500Z'); P('i2', 'M81 -21.500h8v7h-8Z');
		},
		flats: function () {
			tree(-82, 0, 0.82, 'i0', 'i1');
			R('i3', -48, -112, 74, 118); side(26, 6, function () { R('i1', 0, -118, 30, 118); for (var f = 0; f < 5; f++) { R('w', 5, -112 + f * 21, 7, 11); R('w', 17, -112 + f * 21, 7, 11); P('l0', 'M0 ' + (-97 + f * 21) + 'h30', 1); } });
			P('i2', 'M-48 -112 L-18 -124.600 H56 L26 -112Z'); R('i4', -50, -115, 78, 5); P('i0', 'M28 -115 L58 -127.600 V-122.600 L28 -110Z');
			/* the tank, the dish */
			R('i1', -8, -138, 20, 17, 2); O('i2', 2, -138, 10, 3); P('l0', 'M-5 -121v5M9 -121v4', 2); P('l0', 'M34 -120v-12', 1.6); P('i4', 'M29 -138 q10 -2 12 8 q-9 1 -12 -8Z');
			for (var f = 0; f < 5; f++) { var y = -108 + f * 21; R('i0', -44, y, 30, 15); R('w', -42, y + 1.500, 12, 13.500); R('i2', -29, y + 1.500, 13, 13.500); R('i4', -46, y + 14, 34, 3.500); rail(-45, y + 7, 32, 8, 8); win(-6, y + 2, 11, 10, 0); win(11, y + 2, 11, 10, 0); }
			R('i4', -48, -3, 74, 9); P('i0', 'M-8 6v-14h15v14Z'); R('w', -6, -6, 5, 12); R('w', 1, -6, 4.500, 12); P('i1', 'M-14 -8 H12 L16 -13 H-10Z'); P('i4', 'M-9 6 H8 L18 16 H-16Z');
			R('i4', -78, 5, 58, 7); P('l1', 'M-78 5h58M-70 5v7M-60 5v7M-50 5v7M-40 5v7M-30 5v7', 1); bush(66, 10, 11, 'i0', 'i1'); bush(84, 5, 8, 'i1', 'i2'); bush(44, 14, 8, 'i1', 'i2');
			P('l0', 'M60 12V-28q0 -5 6 -5h4', 1.8); P('w', 'M67 -34h9l-2 4h-5Z');
		},
		scaffold: function () {
			/* the lake the flat will look at */
			O('i1', 70, 3, 32, 9); O('i4', 70, 3, 29, 7.200); P('l2', 'M52 1h16M66 5h22M78 0h10', 1.3); P('l0', 'M97 4l3 -13M93 6l1 -15M101 4l4 -9', 1.2);
			/* the crane behind */
			P('l0', 'M44 -4 V-128M52 -6V-128', 1.6); P('l0', 'M44 -8l8 -10l-8 -10l8 -10l-8 -10l8 -10l-8 -10l8 -10l-8 -10l8 -10l-8 -10l8 -10l-8 -10', 0.9); P('i1', 'M41 -134h14v9h-14Z'); P('i4', 'M50 -132h5v5h-5Z');
			P('l0', 'M-74 -132H86M-74 -127H42', 1.5); P('l0', 'M-74 -132l8 5l8 -5l8 5l8 -5l8 5l8 -5l8 5l8 -5l8 5l8 -5l8 5l8 -5l8 5l8 -5', 0.8); P('l0', 'M48 -134L48 -144L-50 -132M48 -144L82 -132', 1); R('i0', 72, -132, 13, 11);
			P('l0', 'M-62 -127V-104', 1); P('l0', 'M-62 -104l-9 7M-62 -104l9 7', 1); R('i1', -74, -97, 24, 6);
			/* the frame: two floors walled, three still open */
			R('i3', -40, -36, 68, 42); side(28, 6, function () { R('i1', 0, -42, 26, 42); R('i0', 6, -36, 12, 11); R('i0', 6, -15, 12, 11); });
			[-15, -36, -57, -78, -99].forEach(function (y, i) { P('i2', 'M-43 ' + y + 'L-17 ' + (y - 11) + 'H57L31 ' + y + 'Z'); R('i4', -43, y, 74, 4); P('i0', 'M31 ' + y + 'L57 ' + (y - 11) + 'v4L31 ' + (y + 4) + 'Z'); if (i > 1) [-40, -18, 4, 25].forEach(function (x) { R('i1', x, y + 4, 4.500, 17); }); });
			P('l0', 'M-38 -99v-9M-34 -99v-7M-16 -99v-9M-12 -99v-7M6 -99v-9M10 -99v-7M27 -99v-9', 1.2);
			[-34, -13, 8].forEach(function (x) { R('i0', x, -31, 13, 13); R('i0', x, -9, 13, 11); });
			/* the scaffolding */
			var d = '', b = ''; [-52, -30, -8, 14, 36].forEach(function (x) { d += 'M' + x + ' 12V-90'; }); [-12, -34, -56, -78].forEach(function (y, i) { d += 'M-55 ' + y + 'H40'; b += i % 2 ? 'M-52 ' + (y + 22) + 'L-30 ' + y + 'M14 ' + (y + 22) + 'L36 ' + y : 'M-30 ' + (y + 22) + 'L-8 ' + y + 'M-52 ' + y + 'l22 22'; });
			P('l0', d, 1.5); P('l0', b, 0.9); [-12, -34, -56].forEach(function (y) { R('i2', -54, y - 2.500, 92, 2.500); });
			/* a hoarding and a pile of bricks */
			R('i4', -92, -8, 34, 15); P('l1', 'M-92 -8h34v15h-34Z', 1.4); P('l2', 'M-87 -3h24M-87 2h16', 1.5); P('l0', 'M-88 7v6M-62 7v6', 1.6); [0, 1, 2].forEach(function (r) { for (var i = 0; i < 4 - r; i++) R('i1', 8 + r * 4 + i * 8, 11 - r * 4, 7, 3.200); });
		},
		arches: function () {
			/* an old block with a banyan beside it */
			R('i3', -72, -74, 92, 80); side(20, 6, function () { R('i1', 0, -80, 26, 80); [0, 1, 2].forEach(function (f) { P('w', 'M8 ' + (-58 + f * 26) + 'v-10q5 -8 10 0v10Z'); }); });
			P('i2', 'M-72 -74 L-46 -85 H46 L20 -74Z'); R('i4', -76, -79, 100, 6); P('i0', 'M24 -79 L50 -90 V-84 L24 -73Z'); P('i4', 'M-46 -79 q0 -14 20 -16 q20 2 20 16Z'); P('l1', 'M-46 -79q0 -14 20 -16q20 2 20 16', 1.6); O('i1', -26, -86, 4.500); [-74, -60, 8, 20].forEach(function (x) { P('i4', 'M' + x + ' -79v-6h4v6Z'); });
			[0, 1, 2].forEach(function (f) { var y = -70 + f * 26; for (var i = 0; i < 4; i++) { var x = -69 + i * 22; P('i0', 'M' + x + ' ' + (y + 20) + 'v-11q9.500 -13 19 0v11Z'); P('w', 'M' + (x + 5) + ' ' + (y + 20) + 'v-9q4.500 -6 9 0v9Z'); if (f < 2) rail(x, y + 13, 19, 7, 6); } R('i4', -74, y + 20, 96, 3.500); });
			R('i2', -40, 4, 26, 4); R('i4', -44, 8, 34, 4);
			/* the banyan: its roots come down from its branches */
			P('i0', 'M58 8 q4 -20 0 -34 l-12 -14 l4 -2 l12 10 l2 -20 h5 l0 18 l14 -12 l3 3 l-13 16 q-2 18 4 35Z'); P('l0', 'M44 6V-34M50 9V-30M84 5V-34M92 3V-32M98 1V-36M78 9V-30', 1.5);
			P('i1', 'M34 -34 q-8 -12 4 -20 q-1 -16 15 -18 q6 -13 21 -8 q16 -4 19 9 q15 3 12 18 q10 10 0 19 q-9 8 -18 2 q-9 7 -19 1 q-10 6 -18 0 q-10 4 -16 -3Z'); P('i2', 'M38 -42 q-4 -9 6 -14 q0 -13 13 -14 q6 -9 17 -5 q-6 4 -6 10 q-11 0 -12 10 q-12 0 -18 13Z');
			bush(-86, 8, 9, 'i0', 'i1');
		},
	};
	THINGS.bungalow = function () {
		P('i0', 'M42 2 L58 -5 V-34 L42 -30Z'); R('i4', -46, -32, 88, 35); P('i1', 'M-56 -30 L-34 -58 H40 L62 -36 L58 -33 L46 -30Z'); P('i0', 'M40 -58 L62 -36 L58 -31 L38 -52Z'); P('l0', 'M-49 -39H52M-41 -48H48', 1.1); R('i0', -56, -31, 104, 3.500);
		win(-38, -22, 14, 13); win(-18, -22, 14, 13); R('i0', 4, -24, 13, 27); R('i2', 6.500, -21, 8, 10); win(24, -22, 13, 13); P('l1', 'M-52 -28V4M-2 -28V3M44 -28V4', 2.2); R('i2', -58, 3, 108, 4); tree(-70, 2, 0.62, 'i1', 'i2'); bush(66, 6, 9, 'i0', 'i1');
	};
	THINGS.tower = function () {
		P('i0', 'M-24 4 l7 -9 l10 3 l9 -4 l12 5 l8 -2 l5 8Z'); P('i4', 'M-14 0 L-9 -86 H9 L14 0Z'); P('i1', 'M-12.600 -24 L-11.400 -44 H11.400 L12.600 -24Z'); P('i1', 'M-10.300 -64 L-9 -86 H9 L10.300 -64Z');
		P('sd', 'M3 0 L2.500 -86 H9 L14 0Z'); R('w', -3, -57, 5, 8, 2.500); R('w', -2, -36, 5, 8, 2.500); P('i0', 'M-6 0 v-11 q0 -6 5.500 -6 t5.500 6 v11Z'); P('i2', 'M-4 0 v-10 q0 -4.500 3.500 -4.500 t3.500 4.500 v10Z');
		R('i0', -13, -90, 26, 4.500, 1); P('l0', 'M-13 -90v-7M-7 -90v-7M0 -90v-7M7 -90v-7M13 -90v-7M-13.500 -97h27', 1); R('w', -7, -106, 14, 16); P('l0', 'M-7 -106v16M0 -106v16M7 -106v16', 1.1); P('i1', 'M-10 -106 Q-7 -117 0 -118 Q7 -117 10 -106Z'); P('i0', 'M2 -106 Q3 -116 0 -118 Q7 -117 10 -106Z'); P('l0', 'M0 -118v-5', 1.4);
		bush(20, 5, 5, 'i1', 'i2');
	};
	/* a clipped tree: what went in is the tree, what it rose by is the fresh green at its top; what it fell by is the ghost over it; not known is left hatched */
	function hedge(o) {
		var h = 34, w = 30, y0 = -6 - h, rr = o.r || 9; P('i0', 'M-2.600 1 V-9 H2.600 V1Z');
		if (o.gone) { var q = Math.sqrt(1 / Math.max(0.02, o.left)), W = o.left ? w * q : w, H = o.left ? h * q : h; G.appendChild(sv('rect', { 'class': 'lost', x: -W / 2, y: -6 - H, width: W, height: H, rx: rr * (o.left ? q : 1) })); if (!o.left) { P('i0', 'M-4 1V-8H4V1Z'); return; } }
		R(o.known ? 'i1' : 'i2', -w / 2, y0, w, h, rr);
		if (o.up && o.share < 1) { var hh = h * (1 - o.share), id = 'wfh' + (++uid), cp = sv('clipPath', { id: id }); cp.appendChild(sv('rect', { x: -w / 2, y: y0, width: w, height: h, rx: rr })); G.appendChild(cp); var g = sv('g', { 'clip-path': 'url(#' + id + ')' }); g.appendChild(sv('rect', { 'class': 'rose', x: -w / 2, y: y0, width: w, height: hh })); g.appendChild(sv('path', { 'class': 'rose2', d: 'M' + -w / 2 + ' ' + y0 + 'h' + w * 0.42 + 'v' + hh + 'h' + -w * 0.42 + 'Z' })); G.appendChild(g); }
		P('sd', 'M' + (w / 2 - 9) + ' ' + y0 + 'q9 1 9 ' + rr + 'V' + (-6 - rr) + 'q0 ' + rr + ' -9 ' + rr + 'q3 -' + h / 2 + ' 0 -' + h + 'Z');
		if (!o.known) P('l1', 'M-11 -15l9 -9M-11 -26l12 -12M-3 -10l14 -14M6 -9l6 -6', 1.6); else P('l2', 'M-9 -13l4 -2M-7 -20l4 -2M2 -15l4 -2', 1.3);
	}
	/* a sealed jar: it fills as its term goes by; a lock while it cannot be opened, a leaf with its day when it can */
	function jar(o) {
		var id = 'wfj' + (++uid), body = 'M-5.500 -20 C-12 -17 -12 -5 -6.500 0 H6.500 C12 -5 12 -17 5.500 -20Z', cp = sv('clipPath', { id: id }); cp.appendChild(sv('path', { d: body })); G.appendChild(cp);
		P('i2', body); if (o.gone != null) { var g = sv('g', { 'clip-path': 'url(#' + id + ')' }); g.appendChild(sv('rect', { 'class': 'i1', x: -12, y: -20 * o.gone, width: 24, height: 21 })); g.appendChild(sv('rect', { 'class': 'i4', x: -12, y: -20 * o.gone - 0.6, width: 24, height: 1.3 })); G.appendChild(g); }
		P('sd', 'M3 -20 C9 -17 9 -5 4 0 H6.500 C12 -5 12 -17 5.500 -20Z'); P('i4', 'M-7 -20 q-1 -5 2 -6 q5 -2 10 0 q3 1 2 6 q-7 2 -14 0Z'); P('l0', 'M-6.300 -21.500q6 1.800 12.600 0', 1.4);
		if (o.lock) { R('i0', -4, -12, 8, 6.500, 1.300); P('l0', 'M-2.300 -12v-2.200q0 -2.300 2.300 -2.300t2.300 2.300v2.200', 1.4); O('i4', 0, -8.900, 1); }
	}
	/* a small boat at its mooring */
	function boat() {
		P('l0', 'M0 -6V-44', 1.6); P('i4', 'M1.500 -42 Q17 -28 17 -10 H1.500Z'); P('i3', 'M-1.500 -37 Q-13 -24 -14 -10 H-1.500Z'); P('sd', 'M8 -34 Q17 -24 17 -10 H10 Q12 -24 8 -34Z'); P('i1', 'M0 -44l9 2.500l-9 3Z');
		P('i1', 'M-21 -7 H22 Q19 3 11 4 H-12 Q-19 2 -21 -7Z'); P('i0', 'M9 -7 H22 Q19 3 11 4 H5 Q10 -1 9 -7Z'); P('i4', 'M-21 -8.500H22v2.500H-21Z');
	}

	/* ================= an island: its top is 210 units wide, 0,0 the middle of its turf. The area of its whole face is its amount ================= */
	var TOP = 20, BASE = [[[-105, 1], [-97, 15], [-83, 20], [-74, 34], [-57, 39], [-47, 52], [-30, 56], [-18, 67], [0, 74]], [[105, 1], [99, 13], [85, 21], [71, 31], [59, 42], [42, 48], [31, 59], [15, 66], [0, 74]]];
	var CUT = { property: [84, 5], pensions: [96, 12], investments: [72, 23], deposits: [82, 34], cash: [64, 47] }, outline = {}, NEAR = '2026-12-02';
	function cut(k) { return CUT[k] || CUT.property; }
	function edge(kind) { if (outline[kind]) return outline[kind]; var c = cut(kind), q = c[0] / 74, r = rnd(c[1]); return (outline[kind] = BASE.map(function (s) { return s.map(function (p, i) { return i === 0 ? p : i === s.length - 1 ? [0, c[0]] : [p[0] + r(-4, 4), p[1] * q + r(-3, 3)]; }); })); }
	function face(kind) { var e = edge(kind), p = e[0].concat(e[1].slice().reverse()), a = 0; p.forEach(function (q, i) { var n = p[(i + 1) % p.length]; a += q[0] * n[1] - n[0] * q[1]; }); return Math.abs(a) / 2 + Math.PI / 2 * 105 * TOP; }
	function under(kind, x) { var s = edge(kind)[x < 0 ? 0 : 1]; for (var i = 1; i < s.length; i++) if (Math.abs(s[i][0]) <= Math.abs(x)) { var a = s[i - 1], b = s[i], t = (Math.abs(x) - Math.abs(a[0])) / ((Math.abs(b[0]) - Math.abs(a[0])) || 1); return a[1] + (b[1] - a[1]) * t; } return 0; }
	function at(p) { return p[0].toFixed(1) + ' ' + p[1].toFixed(1); }
	function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; }
	/* the rock, cut in facets, twice: lit from the left (lit 0) and from the right (1). The second sheet lies over the first and the hour says how much of it shows */
	function rock(kind, lit) {
		var e = edge(kind), A = e[0], Q = e[1], D = cut(kind)[0], r = rnd(cut(kind)[1] + 3), n = A.length, c = [4, D * 0.2];
		var inA = A.map(function (p, i) { return mix(p, c, i === 0 ? 0.3 : 0.34 + r(-0.05, 0.08)); }), inQ = Q.map(function (p, i) { return mix(p, c, i === 0 ? 0.3 : 0.34 + r(-0.05, 0.08)); }), h1 = r(-6, 6);
		P(lit ? 'ia' : 'i1', 'M' + A.map(at).join('L') + 'L' + Q.slice().reverse().map(at).join('L') + 'Z');
		function wall(S, N, on) { for (var i = 0; i < n - 1; i++) P(on ? (i % 3 === 0 ? 'i2' : i % 3 === 1 ? 'ib' : 'i1') : (i % 2 ? 'i0' : 'ia'), 'M' + at(S[i]) + 'L' + at(S[i + 1]) + 'L' + at(N[i + 1]) + 'L' + at(N[i]) + 'Z'); }
		function heart(S, f) { P(f, 'M' + at([c[0], 4]) + 'L' + at(S[0]) + 'L' + S.slice(1).map(at).join('L') + 'L' + at([c[0] + h1, D * 0.5]) + 'Z'); }
		if (lit) { heart(inQ, 'i1'); heart(inA, 'ia'); wall(A, inA, false); wall(Q, inQ, true); } else { heart(inA, 'i1'); wall(A, inA, true); heart(inQ, 'ia'); wall(Q, inQ, false); }
	}
	function roots(kind) {
		var D = cut(kind)[0];
		P('l0', 'M-62 20l9 8l-3 12l11 9M-22 24l5 13l-8 9l6 14M-86 15l8 7M26 26l-4 12l7 10M58 22l-6 10', 1);
		P('l0', 'M-90 16q-6 13 0 24M-60 ' + D * 0.5 + 'q-4 11 2 20M74 ' + D * 0.36 + 'q6 11 -1 21M92 15q4 9 0 17M20 ' + D * 0.78 + 'q4 9 0 17M-22 ' + D * 0.82 + 'q-3 7 1 14', 1.1);
	}
	function lawn(kind) {
		var x = [101, 92, 84, 73, 62, 52, 40, 29, 17, 6, -6, -18, -28, -41, -51, -63, -73, -84, -93, -101], out = 'M-105 1 C-104 11 -66 21 0 21 C66 21 104 11 105 1', low = 'M-88 10L0 22L88 10';
		x.forEach(function (a, i) { var y = 21 * Math.sqrt(Math.max(0, 1 - a * a / 11200)) + (i % 2 ? 11 : 4); out += 'L' + a + ' ' + y.toFixed(1); if (Math.abs(a) < 94) low += 'L' + (a * 0.9).toFixed(1) + ' ' + (y + 6).toFixed(1); });
		P('sd', low + 'Z'); P('i3', 'M-105 1 C-104 -13 -58 -20 0 -20 C58 -20 104 -13 105 1 C104 11 66 21 0 21 C-66 21 -104 11 -105 1Z'); P('i2', out + 'Z');
		if (kind === 'property') { P('i4', 'M-22 6 Q0 10 18 15 L30 20 L6 21 Q-10 13 -30 9Z'); P('l1', 'M-94 2l2 -5l2 5M-60 12l2 -5l2 5M66 12l2 -5l2 5M94 4l2 -5l2 5', 1.1); }
		if (kind === 'investments') P('l2', 'M-86 -6Q0 -17 86 -6M-97 2Q0 -9 97 2M-88 10Q0 1 88 10M-60 17Q0 10 60 17', 1.4);
		if (kind === 'pensions') P('i2', 'M-60 -14q20 -5 44 -4q-10 5 -26 6zM40 14q22 -2 36 -7q-6 9 -30 10z');
		if (kind === 'cash') { O('i0', 0, 0.6, 91, 15.5); O('wa', 0, 2, 89, 14.5); P('wl', 'M-60 -3h22M-20 -7h30M34 -2h26M-44 8h28M8 11h32', 1.2); P('wa', 'M-40 14 Q-36 22 -38 44 L-41 60 H-22 L-20 40 Q-20 24 -16 16Z'); P('wl', 'M-34 18q2 14 -1 38M-27 19q1 16 -2 36', 1.6); P('cl', 'M-54 66 q-2 -8 7 -8 q3 -7 12 -5 q8 -5 13 2 q9 0 9 8 q4 0 4 5Z'); }
	}
	/* its own size in units, and the area it covers, so that the area drawn is the amount whichever drawing it wears */
	var SIZE = { house: [134, 108, 9800], flats: [106, 138, 11200], arches: [116, 98, 9400], scaffold: [120, 140, 9000], bungalow: [104, 66, 4700], tower: [40, 122, 2900], hedge: [30, 40, 1080], jar: [20, 26, 400], boat: [44, 46, 900] };
	function thing(r, kind, i) {
		if (kind === 'property') return { d: r.built === false ? 'scaffold' : /home|house/i.test(r.name || '') ? 'house' : /flat|apart/i.test(r.name || '') ? (i % 2 ? 'arches' : 'flats') : 'bungalow' };
		if (kind === 'pensions') return { d: 'tower' }; if (kind === 'cash') return { d: 'boat', go: boat };
		if (kind === 'investments') { var gone = !!r.down, left = gone ? Math.max(0, 1 - r.down) : 0; return { d: 'hedge', go: function () { hedge({ known: r.up != null || r.down != null, share: 1 - (r.up || 0), up: !!r.up, gone: gone, left: left, r: [9, 14, 5][i % 3] }); } }; }
		return { d: 'jar', go: function () { jar({ gone: r.full == null ? null : r.full, lock: r.lock }); } };
	}
	/* the steps a deposit's day puts it on, the soonest lowest: three single years, the next three, the rest, and those with no day */
	function steps(list) {
		var ys = list.map(function (t) { return t.r.when ? +String(t.r.when).slice(0, 4) : 0; }), all = ys.filter(function (y, i) { return y && ys.indexOf(y) === i; }).sort(function (a, b) { return a - b; }), bag = [[], [], [], [], [], []];
		list.forEach(function (t, i) { var y = ys[i], k = all.indexOf(y); bag[!y ? 5 : k < 3 ? k : y <= all[2] + 3 ? 3 : 4].push(t); }); return bag.filter(function (b) { return b.length; });
	}
	/* a row of things side by side, the biggest in the middle, inside half a width */
	function row(list, half, gap) {
		var s = list.slice().sort(function (a, b) { return b.w - a.w; }), o = []; s.forEach(function (x, i) { if (i % 2) o.push(x); else o.unshift(x); }); var sum = o.reduce(function (a, x) { return a + x.w; }, 0), g = Math.min(gap, o.length > 1 ? (half * 2 - sum) / (o.length - 1) : 0), x = -(sum + g * (o.length - 1)) / 2;
		o.forEach(function (q) { q.x = x + q.w / 2; x += q.w + g; });
	}
	/* isle(kind, recs, hidden) -> { node, turner, planes, things, top }: sheets that stand one behind another, each with a depth. Seen from the front everything is just where it
	   was drawn; when the island turns, the whole of it swings in perspective and its sheets slide past each other, the near ones with the turn, the far ones against it */
	var U = 2, EYE = 980, beams = 0;
	/* while amounts are hidden things stand in an order that says nothing, and how far one rose or fell is not drawn */
	function mixed(id) { var h = 7, i, s = String(id); for (i = 0; i < s.length; i++) h = (h * 131 + s.charCodeAt(i)) % 65521; return h; }
	function veiled(r) { return Object.assign({}, r, { size: 1, up: null, down: null, pic: r.pic && r.pic.kind === 'block' ? null : r.pic }); }
	function isle(kd, recs, hidden) {
		if (hidden) recs = recs.map(veiled).sort(function (a, b) { return mixed(a.id) - mixed(b.id); });
		var kind = kd.id, I = { id: kind, planes: [], things: {}, q: 0 }, was = G, n = (I.node = box('wf-isle f-k f-' + kd.tone)), tn = (I.turner = box('wf-turn')); n.appendChild(tn);
		var list = recs.map(function (r, i) { var t = thing(r, kind, i); t.r = r; t.a = hidden ? 1 : Math.max(0, r.size || 0); return t; }).sort(function (a, b) { return b.a - a.a; });
		function sheet(z, go, cls) { var s = sv('svg', { width: 1, height: 1, 'aria-hidden': 'true' }), g = sv('g', {}), d = box('wf-pl ' + (cls || '')), p = { d: d, g: g, z: z * U }; s.appendChild(g); d.appendChild(s); G = g; go(g); G = was; tn.appendChild(d); I.planes.push(p); return p; }
		function stand(x) { x.g = into({ 'class': 'thing', transform: 'translate(' + x.x.toFixed(1) + ' ' + x.y.toFixed(1) + ') scale(' + Math.max(0.04, x.s).toFixed(3) + ')' }, x.go || THINGS[x.d]); }
		function keep(x, z) { I.things[x.r.id] = { r: x.r, d: x.d, g: x.g, x: x.x, y: x.y, z: z * U, w: SIZE[x.d][0] * x.s, h: SIZE[x.d][1] * x.s }; }
		function layer(z, l) { if (l.length) { sheet(z, function () { l.forEach(stand); }); l.forEach(function (x) { keep(x, z); }); } }
		function shades(l) { l.forEach(function (t) { var w = t.w * (t.d === 'house' || t.d === 'arches' || t.d === 'flats' || t.d === 'scaffold' ? 0.52 : t.d === 'bungalow' ? 0.56 : 0.5); O('sh', t.x, t.y + 1.5 * t.s, w, Math.max(1.6, Math.min(7, w * 0.17))); }); }
		function sized(big) { var a0 = list.length ? SIZE[list[0].d][2] : 1; list.forEach(function (t) { t.s = big * Math.max(t.a, kind === 'investments' && !t.a ? 0.12 : 0) * Math.sqrt(a0 / SIZE[t.d][2]); t.w = SIZE[t.d][0] * t.s; }); }
		function ground() { sheet(0, function () { rock(kind, 0); }); I.other = sheet(0, function () { rock(kind, 1); }, 'wf-hour'); sheet(0, function () { roots(kind); lawn(kind); }); }
		if (kind === 'property' || kind === 'pensions') {
			var slot = kind === 'pensions' ? [[-34, -3, 1], [24, -8, 0], [68, 3, 1], [-80, 2, 1], [0, 13, 2], [92, -2, 0], [-58, 13, 2]] : [[-18, 6, 1], [66, -7, 0], [-83, -5, 0], [60, 11, 2], [91, 3, 1], [-58, 13, 2], [20, -12, 0]];
			sized(kind === 'pensions' ? 0.94 : list.length === 1 ? 0.98 : 0.84); if (hidden) { list.forEach(function (t) { t.s *= kind === 'pensions' ? 0.72 : 0.5; t.w = SIZE[t.d][0] * t.s; }); if (kind === 'property') slot = [[-52, 6, 1], [0, -8, 0], [52, 4, 1], [-10, 13, 2], [84, -2, 0], [-86, -4, 0], [36, 14, 2]]; }
			var few = list.slice(0, slot.length), more = list.slice(slot.length); few.forEach(function (t, i) { t.x = slot[i][0]; t.y = slot[i][1]; t.z = slot[i][2]; });
			/* a household with more of them: the small ones stand round the edge, before and behind */
			more.forEach(function (t, i) { var m = Math.ceil(more.length / 2), k = i % m, back = i >= m, f = m > 1 ? k / (m - 1) * 2 - 1 : 0; t.s = Math.min(t.s, 0.2); t.w = SIZE[t.d][0] * t.s; t.x = f * (back ? 84 : 78); t.y = back ? -9 - 6 * (1 - f * f) : 11 + 6 * (1 - f * f); t.z = back ? 0 : 2; });
			ground(); I.shade = sheet(0, function () { shades(list); }, 'wf-cast');
			var Z = [-24, 0, 26]; [0, 1, 2].forEach(function (l) { var on = list.filter(function (t) { return t.z === l; }).sort(function (a, b) { return a.y - b.y; }); if (kind === 'pensions' && list[0] && list[0].z === l) sheet(Z[l] - 1, function () { var t = list[0]; var id = 'wf-beam' + (++beams), a = t.x - 3, y = t.y - 98 * t.s, gr = sv('linearGradient', { id: id, gradientUnits: 'userSpaceOnUse', x1: a, y1: y, x2: a - 150, y2: y }); G.appendChild(gr); [[0, 0.5], [0.35, 0.2], [1, 0]].forEach(function (q) { gr.appendChild(sv('stop', { offset: q[0], 'stop-opacity': q[1], 'class': 'bm' })); }); G.appendChild(sv('path', { d: 'M' + a + ' ' + (y - 1.5) + 'L' + (a - 150) + ' ' + (y - 30 * t.s) + 'V' + (y + 36 * t.s) + 'L' + a + ' ' + (y + 1.5) + 'Z', fill: 'url(#' + id + ')' })); }, 'wf-night-only'); layer(Z[l], on); });
		} else if (kind === 'investments' || kind === 'cash') {
			var cash = kind === 'cash', wood = !cash && list.length > 40 ? Math.min(8, Math.round(Math.sqrt(list.length / 3.2))) : 0, rows3 = [], sum = [], half = cash ? [58, 76, 62] : [84, 96, 82], ys = [-9, 3, 14]; if (wood) { half = []; ys = []; for (var j = 0; j < wood; j++) { ys.push(-15 + 31 * j / (wood - 1)); half.push(99 * Math.sqrt(1 - Math.pow(ys[j] / 20, 2))); } } half.forEach(function () { rows3.push([]); sum.push(0); }); sized(1);
			list.forEach(function (t, i) { var f = sum.map(function (s, j) { return s / half[j]; }), k = f.indexOf(Math.min.apply(null, f)); if (wood) { if (i < 3) k = [1, wood >> 1, 0][i]; } else if (list.length < 6) k = 1; else if (!cash && i === 0) k = 0; else if (!cash && list.length <= 14) k = i % 2; rows3[k].push(t); sum[k] += t.w; });
			var fit = Math.min(cash ? 1.25 : 1.5, Math.min.apply(null, sum.map(function (s, i) { return s ? half[i] * 2 * (wood ? 1.3 : 0.86) / s : 9; }))); list.forEach(function (t) { t.s *= fit; t.w *= fit; });
			rows3.forEach(function (l, i) { row(l, half[i], cash ? 12 : 14); l.forEach(function (t) { t.y = cash ? [-3, 6, 14][i] : ys[i] + (wood ? 0 : 3 * Math.pow(t.x / half[i], 2) * (i === 0 ? 1 : -1)); }); });
			ground(); if (!cash) I.shade = sheet(0, function () { shades(list); }, 'wf-cast'); rows3.forEach(function (l, i) { layer(lerp(-22, 24, i / (rows3.length - 1)), l); });
			if (cash) sheet(20, function () { P('i4', 'M62 -5 L100 3 L98 8 L60 0Z'); P('l0', 'M66 -3v11M78 0v11M90 3v10', 2); });
		} else {
			sized(1); var st = steps(list), m = st.length, HW = [103, 91, 79, 66, 53, 40], up = 15, need = Math.min.apply(null, st.map(function (g, i) { return HW[i] * 2 * 0.84 / g.reduce(function (a, t) { return a + t.w; }, 0.01); }).concat(list.length < 5 ? 2.1 : 1.32)); list.forEach(function (t) { t.s *= need; t.w *= need; });
			ground(); st.forEach(function (g, i) { var y = -i * up + (m > 4 ? 4 : 0), w = HW[i], ry = 19 * w / 103; row(g, w * 0.86, 7); if (g.length === 1 && m > 1) g[0].x = [-0.3, 0.34, -0.14, 0.4, -0.5, 0][i] * w; g.y0 = y; g.forEach(function (t) { t.y = y + ry * 0.78 * Math.sqrt(Math.max(0.05, 1 - Math.pow(t.x / w, 2))) + (i === m - 1 ? -2 : 0); }); });
			/* a step and the jars on it stand on one sheet; the higher, the further back */
			st.forEach(function (g, i) { var w = HW[i], ry = 19 * w / 103, y = g.y0, z = 16 - i * 7, y1 = y + up * 0.86, e = function (a) { return (y + ry * a).toFixed(1); };
				sheet(z, function () { if (i) { P(i % 2 ? 'i1' : 'ib', 'M' + -w + ' ' + y + 'C' + -w + ' ' + e(0.9) + ' ' + -w * 0.6 + ' ' + e(1) + ' 0 ' + e(1) + 'S' + w + ' ' + e(0.9) + ' ' + w + ' ' + y + 'V' + y1 + 'C' + w + ' ' + (y1 + ry * 0.9) + ' ' + w * 0.6 + ' ' + (y1 + ry) + ' 0 ' + (y1 + ry) + 'S' + -w + ' ' + (y1 + ry * 0.9) + ' ' + -w + ' ' + y1 + 'Z'); O('i3', 0, y, w, ry); P('l2', 'M' + -w * 0.93 + ' ' + e(0.34) + 'Q0 ' + e(1.5) + ' ' + w * 0.93 + ' ' + e(0.34), 1); } shades(g); if (i < m - 1) O('sh', 0, y - up * 0.02 + 1, HW[i + 1] * 1.03, ry * 0.86); }); });
			/* highest first, so that the lower steps' jars stand before the higher steps */
			st.slice().reverse().forEach(function (g, i) { layer(17 - (m - 1 - i) * 7, g); });
		}
		sheet(34, function () { var D = cut(kind)[0]; P('ib', 'M-73 ' + D * 0.8 + 'l8 -3l4 6l-7 5Z'); P('i0', 'M58 ' + D * 0.88 + 'l7 -4l5 5l-4 6l-7 -2Z'); P('i1', 'M-36 ' + D * 1.0 + 'l5 -2l2 4l-5 2Z'); P('ia', 'M31 ' + D * 1.04 + 'l4 -2l3 4l-5 2Z'); });
		I.wide = Math.max.apply(null, [106].concat(Object.keys(I.things).map(function (k) { var t = I.things[k]; return Math.abs(t.x) + t.w * (/scaffold/.test(t.d) && t.x > 0 ? 0.92 : 0.54); }))); I.root = cut(kind)[0]; I.top = Math.max.apply(null, [24].concat(Object.keys(I.things).map(function (k) { return I.things[k].h - I.things[k].y; }))); I.list = list.map(function (t) { return t.r.id; });
		/* its sheets drawn again for the size they are now seen at, so that close to nothing is soft */
		I.cut = function (q) { if (Math.abs(q / (I.q || 0.01) - 1) < 0.12) return; I.q = q; I.planes.forEach(function (p) { p.g.setAttribute('transform', 'scale(' + (U * q).toFixed(3) + ')'); }); };
		return I;
	}
	/* a block of stone, w by h units, its top edge at 0; and the chain above it, n links, its foot at 0 */
	function block(w, h) {
		var dx = Math.min(13, w * 0.13), dy = dx * 0.5, r = rnd(Math.round(w * 7) % 991), i, c = '', d = '';
		P('i0', 'M' + w / 2 + ' 0l' + dx + ' ' + -dy + 'v' + h + 'l' + -dx + ' ' + dy + 'Z'); P('i2', 'M' + -w / 2 + ' 0l' + dx + ' ' + -dy + 'h' + w + 'l' + -dx + ' ' + dy + 'Z'); R('i1', -w / 2, 0, w, h);
		if (w > 26) { P('ib', 'M' + -w / 2 + ' 0h' + w * 0.1 + 'l' + -w * 0.05 + ' ' + h * 0.5 + 'l' + w * 0.03 + ' ' + h * 0.5 + 'h' + -w * 0.08 + 'Z'); for (i = 0; i < Math.round(w * h / 420); i++) d += 'M' + r(-w / 2 + 6, w / 2 - 12).toFixed(1) + ' ' + r(6, h - 5).toFixed(1) + 'l' + r(4, 7).toFixed(1) + ' ' + r(-3, -1).toFixed(1); P('l2', d, 1.1); }
		if (w > 50) { [0.24, 0.68].forEach(function (f) { c += 'M' + (-w / 2 + w * f).toFixed(1) + ' 1l' + r(-5, 5).toFixed(1) + ' ' + (h * 0.2).toFixed(1) + 'l' + r(-7, 7).toFixed(1) + ' ' + (h * 0.13).toFixed(1); }); P('l0', c, 1.1); }
	}
	function chain(n, p) { for (var j = 1; j >= 0; j--) for (var i = 0; i < n; i++) if (i % 2 === j) { var y = -(i + 0.5) * p, h = p * 1.52, w = p * 1.02; G.appendChild(i % 2 ? sv('rect', { 'class': 'edge', x: -w * 0.17, y: y - h / 2, width: w * 0.34, height: h, rx: w * 0.17 }) : sv('rect', { 'class': 'face', x: -w / 2, y: y - h / 2, width: w, height: h, rx: w / 2, 'stroke-width': w * 0.29 })); } }

	/* ---- the sky ---- */
	var CL = ['M4 40 Q-4 26 14 24 Q14 8 34 10 Q44 -6 64 4 Q84 -4 92 14 Q112 12 112 28 Q126 30 120 40Z', 'M2 30 Q0 16 18 17 Q22 2 42 7 Q58 -2 68 10 Q88 6 90 20 Q104 20 100 30Z', 'M2 22 Q2 10 18 12 Q28 0 44 7 Q60 2 64 13 Q78 12 76 22Z'];
	var SH = ['M4 40 Q0 32 8 28 Q20 34 34 29 Q50 36 66 28 Q86 35 100 28 Q114 32 120 40Z', 'M2 30 Q1 23 9 21 Q22 27 38 21 Q56 28 70 21 Q86 27 101 26 L100 30Z', 'M2 22 Q3 16 12 17 Q28 21 42 16 Q58 21 76 18Z'];
	var CW = [122, 104, 80], CH = [41, 31, 23];
	function cloud(i, w) { var s = sv('svg', { viewBox: '-2 -4 ' + CW[i] + ' ' + (CH[i] + 4), width: w, height: w * (CH[i] + 4) / CW[i], 'aria-hidden': 'true' }); s.appendChild(sv('path', { 'class': 'cl', d: CL[i] })); s.appendChild(sv('path', { 'class': 'cs', d: SH[i] })); return s; }
	/* hills of folded paper that repeat every w: each has a lit side and a side in shade */
	function hills(w, h, seed, cls) {
		var r = rnd(seed), n = Math.max(3, Math.round(w / 210)), s = sv('svg', { width: w * 2, height: h + 40, 'aria-hidden': 'true', 'class': cls }), pts = [], i, k; for (i = 0; i < n; i++) pts.push({ x: (i + 0.5 + r(-0.2, 0.2)) * w / n, h: h * r(0.5, 1), a: w / n * r(0.72, 0.95), b: w / n * r(0.72, 0.95), f: r(-0.12, 0.2) });
		for (k = -1; k < 3; k++) pts.forEach(function (p) { var x = p.x + k * w, y = h - p.h; s.appendChild(sv('path', { 'class': 'h1', d: 'M' + (x - p.a) + ' ' + (h + 40) + 'V' + h + 'Q' + (x - p.a * 0.42) + ' ' + (y + p.h * 0.24) + ' ' + x + ' ' + y + 'Q' + (x + p.b * 0.4) + ' ' + (y + p.h * 0.2) + ' ' + (x + p.b) + ' ' + h + 'V' + (h + 40) + 'Z' })); s.appendChild(sv('path', { 'class': 'h2', d: 'M' + x + ' ' + y + 'Q' + (x + p.b * 0.4) + ' ' + (y + p.h * 0.2) + ' ' + (x + p.b) + ' ' + h + 'H' + (x + p.b * p.f) + 'Q' + (x + p.b * 0.16) + ' ' + (y + p.h * 0.5) + ' ' + x + ' ' + y + 'Z' })); });
		s.appendChild(sv('rect', { 'class': 'h1', x: 0, y: h - 1, width: w * 2, height: 41 })); return s;
	}
	function dune(w, h, cls, b) { var s = sv('svg', { width: w, height: h, 'aria-hidden': 'true', 'class': cls }); s.appendChild(sv('path', { d: 'M0 ' + (8 + 4 * b) + ' C' + w * 0.18 + ' ' + (8 - 7 * b) + ' ' + w * 0.36 + ' ' + (8 + 6 * b) + ' ' + w * 0.55 + ' 8 S' + w * 0.86 + ' ' + (8 - 7 * b) + ' ' + w + ' ' + (8 + 2 * b) + ' V' + h + ' H0Z' })); return s; }

	/* ---- movement ---- */
	function bez(a, b, c, d) { return function (x) { if (x <= 0) return 0; if (x >= 1) return 1; var lo = 0, hi = 1, t = x, i, v; for (i = 0; i < 18; i++) { v = 3 * a * t * (1 - t) * (1 - t) + 3 * c * t * t * (1 - t) + t * t * t; if (v < x) lo = t; else hi = t; t = (lo + hi) / 2; } return 3 * b * t * (1 - t) * (1 - t) + 3 * d * t * t * (1 - t) + t * t * t; }; }
	var FLY = bez(0.45, 0.05, 0.12, 1), OUT = bez(0.22, 1, 0.36, 1), DROP = function (x) { return x * x; };
	function lerp(a, b, t) { return a + (b - a) * t; } function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); } function soft(x) { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }
	/* ================= its own css: the colours are 2a's, mixed from the page's tokens. Written once, everything under .wf ================= */
	var CSS = [
		'.wf { position: absolute; inset: 0; overflow: hidden; pointer-events: none; user-select: none; -webkit-user-select: none; background: var(--f-sky-b); contain: strict;',
		'--f-sky-a: color-mix(in srgb, var(--mp-chart-2) 42%, var(--mp-hero-ink)); --f-sky-b: color-mix(in srgb, var(--mp-coral) 22%, var(--mp-hero-ink)); --f-land: color-mix(in srgb, var(--mp-chart-4) 20%, var(--mp-hero-ink)); --f-land-2: color-mix(in srgb, var(--mp-chart-4) 28%, var(--mp-hero-ink)); --f-cl: var(--mp-hero-ink); --f-cs: color-mix(in srgb, var(--mp-chart-2) 14%, var(--mp-hero-ink)); --f-iron: var(--mp-hero); --f-shade: color-mix(in srgb, var(--mp-chart-4) 52%, var(--mp-hero)); --f-stone: color-mix(in srgb, var(--mp-hero-2) 80%, var(--mp-hero-ink)); --f-water: color-mix(in srgb, var(--mp-chart-2) 26%, color-mix(in srgb, var(--mp-chart-3) 24%, var(--mp-hero-ink)));',
		'--f-air: color-mix(in srgb, var(--f-sky-a) 55%, var(--f-sky-b)); --f-h1: color-mix(in srgb, var(--mp-chart-2) 13%, var(--f-air)); --f-h2: color-mix(in srgb, var(--mp-chart-2) 22%, var(--f-air)); --f-g1: color-mix(in srgb, var(--mp-coral) 12%, color-mix(in srgb, var(--mp-chart-5) 16%, var(--f-sky-b))); --f-g2: color-mix(in srgb, var(--mp-coral) 16%, color-mix(in srgb, var(--mp-chart-5) 25%, var(--f-sky-b))); --f-sun: color-mix(in srgb, var(--mp-chart-4) 30%, var(--mp-pause-bg)); --f-sun-2: var(--mp-hero-ink);',
		'--f-dusk-a: color-mix(in srgb, var(--mp-chart-5) 36%, var(--mp-hero-ink)); --f-dusk-b: color-mix(in srgb, var(--mp-coral) 48%, var(--mp-pause-bg)); --f-tint: var(--mp-coral); }',
		'.wf.wf-night { --n: oklch(19% 0.24 none); --f-sky-a: color-mix(in srgb, var(--mp-hero) 62%, var(--mp-bg)); --f-sky-b: color-mix(in srgb, var(--mp-chart-5) 26%, var(--mp-hero)); --f-land: color-mix(in srgb, var(--mp-hero-2) 55%, var(--mp-bg)); --f-land-2: color-mix(in srgb, var(--mp-hero-2) 36%, var(--mp-bg)); --f-cl: color-mix(in srgb, var(--mp-chart-2) 24%, var(--mp-hero)); --f-cs: color-mix(in srgb, var(--mp-chart-2) 14%, var(--mp-hero)); --f-iron: var(--mp-hero-ink-2); --f-shade: var(--mp-bg); --f-water: color-mix(in srgb, var(--mp-chart-3) 42%, var(--mp-hero));',
		'--f-h1: color-mix(in srgb, var(--mp-chart-2) 9%, var(--f-air)); --f-h2: color-mix(in srgb, var(--mp-bg) 34%, var(--f-air)); --f-g1: color-mix(in srgb, var(--mp-chart-5) 7%, color-mix(in srgb, var(--mp-bg) 18%, var(--mp-hero-2))); --f-g2: color-mix(in srgb, var(--mp-bg) 34%, var(--mp-hero-2)); --f-sun: var(--mp-hero-ink); --f-sun-2: color-mix(in srgb, var(--mp-chart-2) 60%, var(--mp-hero-ink));',
		'--f-dusk-a: color-mix(in srgb, var(--mp-chart-5) 34%, var(--mp-hero)); --f-dusk-b: color-mix(in srgb, var(--mp-coral) 42%, var(--mp-hero)); --f-tint: var(--mp-chart-5); }',
		'.f-c1 { --k: var(--mp-chart-line); } .f-c2 { --k: var(--mp-chart-2); } .f-c3 { --k: var(--mp-chart-3); } .f-c4 { --k: var(--mp-chart-4); } .f-c5 { --k: var(--mp-chart-5); }',
		'.wf .f-k { --i0: color-mix(in srgb, var(--k) 52%, var(--mp-hero)); --i1: var(--k); --i2: color-mix(in srgb, var(--k) 58%, var(--mp-hero-ink)); --i3: color-mix(in srgb, var(--k) 30%, var(--mp-hero-ink)); --i4: color-mix(in srgb, var(--k) 7%, var(--mp-hero-ink)); --iw: color-mix(in srgb, var(--k) 38%, var(--mp-hero-ink)); }',
		'.wf .f-k.f-c4 { --i2: color-mix(in srgb, var(--k) 48%, var(--mp-pause-bg)); --i3: color-mix(in srgb, var(--k) 20%, var(--mp-pause-bg)); --i4: color-mix(in srgb, var(--mp-pause-bg) 55%, var(--mp-hero-ink)); --iw: var(--mp-pause-bg); }',
		'.wf-night .f-c3 { --n: oklch(20% 0.11 none); } .wf-night .f-c4 { --n: oklch(29% 0.1 none); } .wf-night .f-c1 { --n: oklch(29% 0.19 none); } .wf-night .f-c5 { --n: oklch(20% 0.25 none); }',
		'.wf.wf-night .f-k, .wf.wf-night .f-k.f-c4 { --i0: color-mix(in oklch, var(--k) 24%, oklch(20% 0.1 none)); --i1: color-mix(in oklch, var(--k) 60%, var(--n)); --i2: color-mix(in oklch, var(--k) 84%, var(--n)); --i3: color-mix(in srgb, var(--k) 78%, var(--mp-hero-ink)); --i4: color-mix(in srgb, var(--k) 34%, var(--mp-hero-ink)); --iw: var(--mp-chart-4); }',
		'.wf.wf-night .f-k.f-c4 { --iw: color-mix(in srgb, var(--mp-chart-4) 25%, var(--mp-hero-ink)); }',
		'.wf .f-stone { --i0: color-mix(in srgb, var(--mp-hero-2) 96%, var(--mp-hero-ink)); --i1: var(--f-stone); --i2: color-mix(in srgb, var(--mp-hero-2) 52%, var(--mp-hero-ink)); --i3: color-mix(in srgb, var(--mp-hero-2) 34%, var(--mp-hero-ink)); --i4: var(--mp-hero-ink); }',
		'.wf.wf-night .f-stone { --i0: color-mix(in srgb, var(--mp-hero-2) 74%, var(--mp-hero-ink)); --i1: color-mix(in srgb, var(--mp-hero-2) 32%, var(--mp-hero-ink)); --i2: color-mix(in srgb, var(--mp-hero-2) 16%, var(--mp-hero-ink)); }',
		'.wf .f-i0 { fill: var(--i0); } .wf .f-i1 { fill: var(--i1); } .wf .f-i2 { fill: var(--i2); } .wf .f-i3 { fill: var(--i3); } .wf .f-i4 { fill: var(--i4); } .wf .f-w { fill: var(--iw); } .wf .f-ia { fill: color-mix(in srgb, var(--i0) 52%, var(--i1)); } .wf .f-ib { fill: color-mix(in srgb, var(--i1) 62%, var(--i2)); } .wf .f-sd { fill: var(--mp-hero); opacity: 0.2; } .wf .f-sh { fill: var(--i0); opacity: 0.34; } .wf-night .f-sh { fill: var(--mp-hero); opacity: 0.5; }',
		'.wf :is(.f-l0, .f-l1, .f-l2) { fill: none; stroke-linejoin: round; stroke-linecap: round; } .wf .f-l0 { stroke: var(--i0); } .wf .f-l1 { stroke: var(--i1); } .wf .f-l2 { stroke: var(--i2); }',
		'.wf .f-cl { fill: var(--f-cl); } .wf .f-cs { fill: var(--f-cs); } .wf .f-face { fill: none; stroke: var(--f-iron); } .wf .f-edge { fill: var(--f-iron); } .wf .f-wa { fill: var(--f-water); } .wf .f-wl { fill: none; stroke: var(--f-cl); stroke-linecap: round; opacity: 0.8; } .wf-night .f-wl { stroke: var(--i3); opacity: 0.6; }',
		'.wf .f-rose { fill: var(--rose); } .wf .f-rose2 { fill: var(--rose2); } .wf .f-lost { fill: none; stroke: var(--mp-down); stroke-width: 1.8; stroke-dasharray: 3.5 2.5; } .wf .f-bm { stop-color: var(--mp-chart-4); }',
		'.wf .f-k { --rose: var(--mp-up); --rose2: color-mix(in srgb, var(--mp-up) 70%, var(--mp-hero-ink)); --quiet: var(--i3); --q: 34%; --q0: color-mix(in srgb, var(--i0) var(--q), var(--quiet)); --q1: color-mix(in srgb, var(--i1) var(--q), var(--quiet)); --q2: color-mix(in srgb, var(--i2) var(--q), var(--quiet)); --q3: color-mix(in srgb, var(--i3) var(--q), var(--quiet)); --q4: color-mix(in srgb, var(--i4) var(--q), var(--quiet)); --qr: color-mix(in srgb, var(--rose) var(--q), var(--quiet)); --qs: color-mix(in srgb, var(--rose2) var(--q), var(--quiet)); } .wf.wf-night .f-k { --rose: color-mix(in srgb, var(--mp-up) 72%, var(--mp-hero)); --rose2: var(--mp-up); --quiet: color-mix(in srgb, var(--i0) 40%, var(--mp-hero)); --q: 34%; }',
		'.wf .f-thing.wf-out, .wf-one .f-thing:not(.wf-on) { --i0: var(--q0); --i1: var(--q1); --i2: var(--q2); --i3: var(--q3); --i4: var(--q4); --iw: var(--q2); --rose: var(--qr); --rose2: var(--qs); } .wf .f-thing.wf-out { opacity: 0.62; } .wf .f-thing.wf-out .f-sd, .wf-one .f-thing:not(.wf-on) .f-sd { opacity: 0.08; } .wf .f-thing * { transition: fill 180ms linear, stroke 180ms linear; } .wf.wf-calm .f-thing * { transition: none; }',
		'.wf svg { display: block; overflow: visible; position: absolute; left: 0; top: 0; } .wf > div, .wf-isle, .wf-turn, .wf-pl, .wf-st, .wf-st > div { position: absolute; left: 0; top: 0; } .wf-isle, .wf-turn, .wf-pl, .wf-st, .wf-st > div, .wf-cloud, .wf-sun { width: 0; height: 0; } .wf-isle, .wf-turn, .wf-pl, .wf-cloud, .wf-sun, .wf-hill, .wf-land, .wf-st, .wf-st > div { transform-origin: 0 0; will-change: transform; } .wf-isle { will-change: transform, opacity; }',
		'.wf-pl.wf-hour { will-change: transform, opacity; } .wf:not(.wf-night) .wf-night-only { display: none; }',
		'.wf > .wf-fill { width: 100%; height: 100%; } .wf-noon { background: linear-gradient(var(--f-sky-a), var(--f-air) 46%, var(--f-sky-b) 82%); } .wf-dusk { background: linear-gradient(var(--f-dusk-a), color-mix(in srgb, var(--f-dusk-a) 40%, var(--f-dusk-b)) 44%, var(--f-dusk-b) 82%); opacity: 0; } .wf-tint { background: linear-gradient(transparent 30%, var(--f-tint)); opacity: 0; }',
		'.wf .f-a .f-h1 { fill: var(--f-h1); } .wf .f-a .f-h2 { fill: var(--f-h2); } .wf .f-b .f-h1 { fill: var(--f-g1); } .wf .f-b .f-h2 { fill: var(--f-g2); } .wf .f-d1 path { fill: var(--f-land); } .wf .f-d2 path { fill: var(--f-land-2); }',
		'.wf-cast2 { border-radius: 50%; background: radial-gradient(closest-side, color-mix(in srgb, var(--f-shade) 60%, transparent), color-mix(in srgb, var(--f-shade) 26%, transparent) 55%, transparent); width: 200px; height: 200px; margin: -100px; transform-origin: 100px 100px; will-change: transform, opacity; }',
		'.wf .f-disc { fill: var(--f-sun); } .wf .f-halo { fill: var(--f-sun-2); opacity: 0.2; } .wf .f-ray { fill: var(--f-sun-2); opacity: 0.16; } .wf-night .f-halo { opacity: 0.1; } .wf-night .f-ray { opacity: 0.06; } .wf .f-pit { fill: color-mix(in srgb, var(--mp-hero-ink) 86%, var(--mp-hero-2)); } .wf .f-star { fill: var(--mp-hero-ink-2); }',
		'@keyframes wf-in { from { opacity: 0; } } .wf-step { animation: wf-in 260ms linear; filter: drop-shadow(0 3px 7px color-mix(in srgb, var(--i0) 46%, transparent)); } .wf-night .wf-step { filter: drop-shadow(0 0 9px color-mix(in srgb, var(--mp-chart-4) 62%, transparent)); } .wf-calm .wf-step { animation: none; }'
	].join('\n');

	/* =====================================================================================================================================================
	   the world
	   ===================================================================================================================================================== */
	window.WorldFlat = function (o) {
		var host = o.host, kinds = o.kinds.slice(), N = kinds.length, wrap = N > 2, STEP = N > 2 ? Math.PI * 2 / N : 1.75, night = !!o.night, hidden = !!o.hidden, root = document.documentElement;
		var calm = !!o.calm || !!(window.K && K.reduced && K.reduced());
		var w = { front: N ? kinds[0].id : null, level: 0, thing: null, real: false }, ears = {}, W = 0, H = 0, raf = 0, last = 0, seen = true, dead = false, moved = false, ready = false;
		var V = { turn: 0, zoom: 0, dive: 0, above: 0, at: 0, fx: 0, fy: 0, fu: 0, ax: 0, ay: 0, aw: 1, ah: 1, rise: 1, hx: 0, hy: 0, dim: 0, swing: 0 }, T = {}, spin = null, pad = { top: 0, right: 0, bottom: 0, left: 0 }, off = { fn: null };
		var isles = {}, stones = {}, clouds = [], el = {}, shares = null, vTurn = 0;
		if (!document.getElementById('wf-css') && !(host.getRootNode().getElementById && host.getRootNode().getElementById('wf-css'))) { var st = document.createElement('style'); st.id = 'wf-css'; st.textContent = CSS; (host.getRootNode().head || document.head).appendChild(st); if (host.getRootNode() !== document && host.getRootNode().appendChild) host.getRootNode().appendChild(st); }
		if (getComputedStyle(host).position === 'static') host.style.position = 'relative'; if (!host.style.touchAction) host.style.touchAction = 'pan-y';
		var view = box('wf' + (night ? ' wf-night' : '') + (calm ? ' wf-calm' : '')); view.setAttribute('aria-hidden', 'true'); host.insertBefore(view, host.firstChild);
		function say(k, v) { (ears[k] || []).slice().forEach(function (f) { f(v); }); }
		function idx(id) { for (var i = 0; i < N; i++) if (kinds[i].id === id) return i; return -1; }
		function mod(i) { return ((Math.round(i) % N) + N) % N; }
		/* how far island i is from the front, in islands, the short way round */
		function gap(i, t) { var d = i - (t == null ? V.turn : t); return wrap ? ((d + N / 2) % N + N) % N - N / 2 : d; }

		/* ---- building ---- */
		function build() {
			while (view.firstChild) view.firstChild.remove(); isles = {}; stones = {}; clouds = []; el = {}; ahead = null;
			function add(k, n, z) { n.style.zIndex = z; view.appendChild(n); el[k] = n; return n; }
			add('noon', box('wf-fill wf-noon'), 0); add('dusk', box('wf-fill wf-dusk'), 0); add('stars', box('wf-fill'), 1); add('sun', box('wf-sun'), 3); add('hillA', box('wf-hill'), 4); add('hillB', box('wf-hill'), 5); add('landA', box('wf-land'), 6); add('landB', box('wf-land'), 7); add('tint', box('wf-fill wf-tint'), 9);
			if (o.sun === false) el.sun.style.display = 'none'; drawSun(); [[0.10, 0.20, 1, 96, -1.0, 2], [0.66, 0.13, 2, 84, -1.1, 2], [0.93, 0.34, 0, 150, -0.75, 2], [0.36, 0.40, 2, 96, -0.7, 2], [0.80, 0.60, 1, 124, 0.35, 32], [0.02, 0.66, 0, 158, 0.5, 34], [0.40, 0.84, 2, 104, 0.8, 36]].forEach(function (c, i) { var n = box('wf-cloud'), k = { n: n, x: c[0], y: c[1], w: c[3], z: c[4] }; n.appendChild(cloud(c[2], c[3])); add('c' + i, n, c[5]); clouds.push(k); });
			kinds.forEach(function (kd) {
				var I = isle(kd, kd.recs || [], hidden); I.kd = kd; I.amt = hidden ? 1 : Math.max(0, +kd.total || 0); I.ru = Math.sqrt(I.amt / face(kd.id)); isles[kd.id] = I; I.cast = box('wf-cast2'); I.cast.style.zIndex = 8; view.appendChild(I.cast); view.appendChild(I.node);
				if (V['part:' + kd.id] == null) V['part:' + kd.id] = 1; if (V['lift:' + kd.id] == null) V['lift:' + kd.id] = 0; I.bot = I.root * 0.92; hang(I);
			});
			loose(); lit(); W = 0;
		}
		function drawSun() {
			var s = sv('svg', { width: 1, height: 1 }), r = 23, i, a, d = ''; el.rays = sv('g', { 'class': 'rays' }); for (i = 0; i < 11; i++) { a = i * Math.PI * 2 / 11 + 0.1; d += 'M' + (Math.cos(a) * 60).toFixed(0) + ' ' + (Math.sin(a) * 60).toFixed(0) + 'L' + (Math.cos(a - 0.1) * 1500).toFixed(0) + ' ' + (Math.sin(a - 0.1) * 1500).toFixed(0) + 'L' + (Math.cos(a + 0.1) * 1500).toFixed(0) + ' ' + (Math.sin(a + 0.1) * 1500).toFixed(0) + 'Z'; }
			el.rays.appendChild(sv('path', { 'class': 'ray', d: d })); s.appendChild(el.rays); s.appendChild(sv('circle', { 'class': 'halo', r: r * 2.5 })); s.appendChild(sv('circle', { 'class': 'halo', r: r * 1.6 })); s.appendChild(sv('circle', { 'class': 'disc', r: r }));
			if (night) { s.appendChild(sv('circle', { 'class': 'pit', cx: -7, cy: -5, r: 4.5 })); s.appendChild(sv('circle', { 'class': 'pit', cx: 8, cy: 3, r: 6 })); s.appendChild(sv('circle', { 'class': 'pit', cx: -4, cy: 11, r: 3 })); } el.sun.appendChild(s);
		}
		/* what is owed on an island hangs from it: the largest from its root, the others from its shoulders, to the island's own scale, so land and stone compare */
		function hang(I) {
			var mine = (o.stones || []).filter(function (s) { return s.on === I.id && +s.amount > 0; }).sort(function (a, b) { return hidden ? mixed(a.id) - mixed(b.id) : b.amount - a.amount; }), xs = [0, -68, 62, 92, -92, 34, -34], told = mine.some(function (s) { return s.links; }), p = told ? clamp(52 / Math.max.apply(null, mine.map(function (s) { return s.links || 1; })), 4.4, 7.4) : 7.4, f = face(I.id), took = []; I.hung = [];
			mine.slice(0, xs.length).forEach(function (s, i) {
				var a = hidden ? f * 0.05 : f * s.amount / I.amt, h = Math.sqrt(a / 1.6), q = h * 1.6, n = s.links ? clamp(Math.round(s.links), 1, 40) : i ? 3 + (i % 2) : 5, x = xs[i], y = under(I.id, x) - 3;
				/* no two stones side by side touch: one that would moves out along the shoulder */
				for (var k = 0; k < 14 && i && took.some(function (r) { return Math.abs(r[0] - x) < (r[2] + q) / 2 + 9 && Math.abs(r[1] - (y + n * p + h / 2)) < (r[3] + h) / 2 + 5; }); k++) { x += x < 0 ? -4 : 4; if (Math.abs(x) > 101) { x = clamp(x, -101, 101); n++; } y = under(I.id, x) - 3; } took.push([x, y + n * p + h / 2, q, h]); var d = box('wf-st f-stone'), ch = box('wf-ch'), bl = box('wf-bl'), c = sv('svg', { width: 1, height: 1 }), b = sv('svg', { width: 1, height: 1 }), z = (stones[s.id] = { s: s, I: I, w: q, h: h, x: x, y: y, n: n, len: n * p, ch: ch, bl: bl, d: d, big: i === 0 });
				z.gc = sv('g', {}); z.gb = sv('g', {}); c.appendChild(z.gc); b.appendChild(z.gb); G = z.gc; chain(n, p); G = z.gb; block(q, h); G = null; ch.appendChild(c); bl.appendChild(b); d.appendChild(ch); d.appendChild(bl); if (i === 0) I.turner.insertBefore(d, I.turner.firstChild); else I.turner.appendChild(d); I.hung.push(z); put(s); I.bot = Math.max(I.bot, y + z.len + h * (i === 0 ? 0.9 : 0.5));
			});
		}
		/* the rest lies on the ground, the largest nearest the middle */
		function loose() {
			var rest = (o.stones || []).filter(function (s) { return !stones[s.id] && +s.amount > 0; }).sort(function (a, b) { return hidden ? mixed(a.id) - mixed(b.id) : b.amount - a.amount; }); el.lie = [];
			rest.slice(0, 12).forEach(function (s, i) { var a = hidden ? 0.06 : +s.amount, h = Math.sqrt(a / 1.6), d = box('wf-st f-stone'), b = sv('svg', { width: 1, height: 1 }), sh = box('wf-cast2'), z = (stones[s.id] = { s: s, w: h * 1.6, h: h, lie: true, i: i, d: d, sh: sh }); z.gb = sv('g', {}); b.appendChild(z.gb); d.appendChild(b); sh.style.zIndex = 11; d.style.zIndex = 12; view.appendChild(sh); view.appendChild(d); el.lie.push(z); put(s); });
		}
		function put(s) { if (V['st:' + s.id] == null) { V['st:' + s.id] = 1; V['gone:' + s.id] = 0; } }

		/* ---- the size of the sky: only when it changes ---- */
		function measure() {
			var a = host.clientWidth, b = host.clientHeight, x; if (!a || !b || (a === W && b === H)) return false; W = a; H = b; el.period = Math.max(720, W);
			['hillA', 'hillB', 'landA', 'landB', 'stars'].forEach(function (k) { while (el[k].firstChild) el[k].firstChild.remove(); });
			el.hh = Math.min(170, H * 0.24); el.hillA.appendChild(hills(el.period, el.hh, 7, 'a')); el.hillB.appendChild(hills(el.period, el.hh * 0.56, 19, 'b')); el.landA.appendChild(dune(W * 1.4, H, 'd1', 1)); el.landB.appendChild(dune(W * 1.4, H, 'd2', -0.8));
			if (night) { var s = sv('svg', { width: W, height: H }), r = rnd(11); for (x = 0; x < Math.round(W / 24); x++) s.appendChild(sv('circle', { 'class': 'star', cx: r(4, W - 4).toFixed(0), cy: r(4, H * 0.6).toFixed(0), r: r(0.6, 1.5).toFixed(1) })); el.stars.appendChild(s); }
			return true;
		}
		function area() { return { ax: pad.left, ay: pad.top, aw: Math.max(80, W - pad.left - pad.right), ah: Math.max(80, H - pad.top - pad.bottom) }; }

		/* ---- the shape of the picture, worked out afresh each frame from V ---- */
		var F = {};
		function shape() {
			var aw = V.aw, ah = V.ah, low = aw < 520, m = 0, sky = clamp(ah * 0.12, 26, 78), base = clamp(ah * 0.05, 10, 30), s0 = 1e9, tall = 0; F.low = low; F.gy = V.ay + ah - clamp(ah * 0.15, 34, 96);
			/* one scale for land and stone: the largest at which each island fits in the middle of the sky with what hangs from it */
			kinds.forEach(function (k) { var I = isles[k.id]; if (!I.ru) return; s0 = Math.min(s0, aw * (low ? 0.68 : 0.56) / (212 * I.ru), (ah - sky - base) / ((I.top + I.bot) * I.ru)); }); if (s0 > 1e8) s0 = 1;
			kinds.forEach(function (k) { var I = isles[k.id]; m = Math.max(m, I.top * I.ru); tall = Math.max(tall, (I.top + I.bot) * I.ru); }); F.s0 = s0; F.y0 = V.ay + sky + (ah - sky - base - tall * s0) * 0.5 + m * s0; F.rx0 = Math.min(aw * (low ? 0.43 : 0.42), 460); F.up0 = Math.min(ah * 0.13, 84);
			F.rx1 = Math.max(aw * 0.62, 230); F.cx = V.ax + aw / 2; F.cy = V.ay + ah * (low ? 0.55 : 0.54);
			/* seen side by side: rows of all five on one plane, to one scale */
			if (V.above > 0) {
				var ks = kinds.slice().sort(function (a, b) { return isles[b.id].ru - isles[a.id].ru; }), tot = kinds.reduce(function (a, k) { return a + isles[k.id].ru; }, 0), room = ah * 0.94, best = null;
				[1, 2, 3].forEach(function (rows) {
					var cut2 = [], acc = 0, sc = 1e9; ks.forEach(function (k) { var r = Math.min(rows - 1, Math.floor(acc / tot * rows + 0.001)); (cut2[r] = cut2[r] || []).push(k); acc += isles[k.id].ru; }); cut2 = cut2.filter(Boolean);
					var hs = cut2.map(function (r) { sc = Math.min(sc, (aw - 14 * (r.length + 1)) / r.reduce(function (a, k) { return a + 212 * isles[k.id].ru; }, 0)); return [Math.max.apply(null, r.map(function (k) { return isles[k.id].top * isles[k.id].ru; })), Math.max.apply(null, r.map(function (k) { return isles[k.id].root * 1.06 * isles[k.id].ru; }))]; }), sum = hs.reduce(function (a, q) { return a + q[0] + q[1]; }, 0); sc = Math.min(sc, (room - 46 * hs.length) / sum); if (!best || sc > best.sc * 1.05) best = { sc: sc, rows: cut2, hs: hs, sum: sum };
				});
				F.sa = Math.max(0.001, best.sc); F.flat = {}; var y = V.ay + Math.max(30, (room - best.sum * F.sa - 46 * (best.rows.length - 1)) / 2);
				best.rows.forEach(function (r, i) { var ws = r.reduce(function (a, k) { return a + 212 * isles[k.id].ru * F.sa; }, 0), g = (aw - ws) / (r.length + 1), x = V.ax + g; r.forEach(function (k) { var q = 212 * isles[k.id].ru * F.sa; F.flat[k.id] = [x + q / 2, y + best.hs[i][0] * F.sa]; x += q + g; }); y += (best.hs[i][0] + best.hs[i][1]) * F.sa + 46; });
			}
			/* close to: an island fills what is left of the sky under the row of those that wait */
			kinds.forEach(function (k) { var I = isles[k.id], room = ah * (low ? 0.92 : 0.85) - sky * 0.4; I.u1 = Math.min(aw * 0.97 / (2 * I.wide), room / (I.top + I.root * 0.92), low ? 3 : 4); I.fy = (I.root * 0.92 - I.top) / 2; });
		}
		function place(I, i) {
			var d = gap(i), a = d * STEP, sn = Math.sin(a), dz = 1 - Math.cos(a), part = Math.sqrt(Math.max(0, V['part:' + I.id])), fr = soft(1 - Math.abs(d)), z = V.zoom, up = clamp(V.ah * 0.07, 14, 46) * V['lift:' + I.id];
			var p0 = 1 / (1 + dz * 0.27), u0 = F.s0 * I.ru * p0, x0 = F.cx + sn * F.rx0 * (0.86 + 0.14 * p0), y0 = Math.max(F.y0 - dz * F.up0 + I.bob * F.up0, V.ay + 8 + I.top * u0 + Math.max(0, up - 8)) - up; /* the room above it is the page's: no roof goes up into it */
			var u1 = Math.exp(lerp(Math.log(Math.max(0.001, F.s0 * I.ru * 0.46)), Math.log(I.u1), fr)), x1 = F.cx + sn * F.rx1, y1 = lerp(Math.max(V.ay + clamp(V.ah * 0.17, 40, 120) - dz * 8 + I.bob * 14, V.ay + 4 + I.top * F.s0 * I.ru * 0.46), F.cy - I.fy * I.u1, fr);
			var u = u0, x = x0, y = y0; I.yaw = calm ? 0 : (26 * sn + V.hx * (0.6 + 0.4 * fr)) * (1 - V.above); I.fade = 1 - lerp(0.15, 0.3, z) * dz;
			if (z > 0) { u = Math.exp(lerp(Math.log(Math.max(0.001, u0)), Math.log(u1), z)); x = lerp(x0, x1, z); y = lerp(y0, y1, z); }
			if (V.dive > 0) { var q = V.dive, U2 = Math.exp(V.fu), uu = Math.exp(lerp(Math.log(u), Math.log(U2), q)); if (Math.abs(d) < 0.5) { I.yaw += -clamp(V.fx / 9, -13, 13) * q; var r = Math.sin(I.yaw * Math.PI / 180) * V.fz, tx = x + (F.cx - (V.fx + r) * U2 - x) * (uu - u || 1e-6) / ((U2 - u) || 1e-6), ty = y + (V.ay + V.ah * 0.52 - V.fy * U2 - y) * (uu - u || 1e-6) / ((U2 - u) || 1e-6); x = tx; y = ty; u = uu; } else { x -= V.fx * q * 0.5; y -= 26 * q; I.fade *= 1 - 0.5 * q; } }
			if (V.above > 0) { var k = V.above; u = Math.exp(lerp(Math.log(Math.max(0.001, u)), Math.log(Math.max(0.001, F.sa * I.ru)), k)); x = lerp(x, F.flat[I.id][0], k); y = lerp(y, F.flat[I.id][1], k); I.fade = lerp(I.fade, 1, k); }
			if (V.rise < 1) { var e = soft(clamp(V.rise * 1.7 - Math.abs(d) * 0.22, 0, 1)), sp = 1 + Math.sin(e * Math.PI) * 0.03; y += (1 - e) * V.ah * 0.16; u *= (0.8 + 0.2 * e) * sp; I.fade *= e; }
			I.x = x; I.y = y; I.u = Math.max(0.0004, u * part); I.s = I.u / U; I.dz = dz; I.d = d; I.fade *= part < 0.02 ? 0 : 1; I.z = 10 + Math.round((2 - dz) * 24);
		}
		/* a point of an island, in units and at the depth of its sheet, on the glass */
		function proj(I, x, y, z) { var t = I.yaw * Math.PI / 180, x1 = x * U + (z || 0) * Math.sin(t), g = EYE / (EYE + x1 * Math.tan(t)); return [I.x + I.s * x1 * g, I.y + I.s * y * U * g]; }

		/* ---- one frame ---- */
		function draw() {
			var h = V.at, i, n; shape(); el.dusk.style.opacity = (h * 0.85).toFixed(3); var up = Math.round(h * 85); if (up !== w.top) { w.top = up; say('sky', 'color-mix(in srgb, color-mix(in srgb, var(--mp-chart-5) ' + (night ? '34%, var(--mp-hero)' : '36%, var(--mp-hero-ink)') + ') ' + up + '%, color-mix(in srgb, ' + (night ? 'var(--mp-hero) 62%, var(--mp-bg)' : 'var(--mp-chart-2) 42%, var(--mp-hero-ink)') + '))'); } el.tint.style.opacity = (h * (night ? 0.1 : 0.13)).toFixed(3);
			/* the sun, or the moon, on its way over: today at the left, the last day at the right */
			var sx = F.sunx = V.ax + V.aw * lerp(0.1, 0.9, h), sy = F.suny = V.ay + clamp(V.ah * 0.13, 40, 92) - 4 * h * (1 - h) * clamp(V.ah * 0.07, 14, 44), ss = clamp(V.ah / 520, 0.72, 1.15), zz = V.zoom * (1 - V.above);
			/* close to, it stands large and low behind the island, and lights its edge */
			sx = F.sunx = lerp(sx, F.cx - V.aw * 0.16 + h * V.aw * 0.32 - V.hx * 1.5, zz); sy = F.suny = lerp(sy, V.ay + V.ah * (0.3 - 0.05 * V.dive), zz); ss = lerp(ss, clamp(Math.min(V.ah / 190, V.aw / 150), 1.5, 3.4), zz); el.sun.style.transform = 'translate(' + sx.toFixed(1) + 'px,' + sy.toFixed(1) + 'px) scale(' + ss.toFixed(3) + ')'; el.rays.style.opacity = clamp((h - 0.9) * 10, 0, 1).toFixed(2);
			var orbit = V.turn * STEP, big = 1 + V.zoom * 0.35 + V.dive * 0.25, gy = F.gy + V.zoom * V.ah * 0.2 + V.dive * V.ah * 0.18 - V.above * -V.ah * 0.06, wx = V.hx * 1.6;
			/* the further away, the more it goes with the back of the ring; what is near goes with its front */
			clouds.forEach(function (c) { var room = W + c.w * 2.4, x = (c.x * W + orbit * c.z * 90 + wx * c.z) % room; if (x < -c.w * 1.2) x += room; if (x > W + c.w * 1.2) x -= room; var y = V.ay * 0.5 + c.y * (F.gy - V.ay * 0.5), k = c.z > 0 ? 1 + V.zoom * 0.5 + V.dive * 0.5 : 1 + V.zoom * 0.12; c.n.style.transform = 'translate(' + (F.cx + (x - F.cx) * k - c.w * k / 2).toFixed(1) + 'px,' + (F.cy + (y - F.cy) * k).toFixed(1) + 'px) scale(' + k.toFixed(3) + ')'; });
			var pa = -((orbit * 70 + wx * 0.5) % el.period), pb = -((orbit * 105 + wx * 0.8) % el.period); if (pa > 0) pa -= el.period; if (pb > 0) pb -= el.period;
			el.hillA.style.transform = 'translate(' + pa.toFixed(1) + 'px,' + (gy - el.hh + 8 + V.zoom * 6).toFixed(1) + 'px)'; el.hillB.style.transform = 'translate(' + pb.toFixed(1) + 'px,' + (gy - el.hh * 0.56 + 12 + V.zoom * 14).toFixed(1) + 'px)'; el.landA.style.transform = 'translate(' + (-W * 0.2).toFixed(1) + 'px,' + (gy - 8).toFixed(1) + 'px)'; el.landB.style.transform = 'translate(' + (-W * 0.2).toFixed(1) + 'px,' + (gy + (V.ay + V.ah - F.gy) * 0.42).toFixed(1) + 'px)';
			for (i = 0; i < N; i++) {
				var I = isles[kinds[i].id]; place(I, i); n = I.node.style; n.transform = 'translate(' + I.x.toFixed(2) + 'px,' + I.y.toFixed(2) + 'px) scale(' + I.s.toFixed(5) + ')'; n.opacity = I.fade > 0.995 ? 1 : I.fade.toFixed(3); n.zIndex = I.z; n.visibility = I.fade < 0.01 ? 'hidden' : '';
				if (I.wasYaw !== I.yaw.toFixed(2)) { I.wasYaw = I.yaw.toFixed(2); var t = I.yaw * Math.PI / 180, sn = Math.sin(t); I.turner.style.transform = I.yaw ? 'perspective(' + EYE + 'px) rotateY(' + I.yaw.toFixed(2) + 'deg) scaleX(' + (1 / Math.cos(t)).toFixed(4) + ')' : ''; I.sn = sn; I.stale = true; }
				if (I.wasHour !== h) { I.wasHour = h; I.other.d.style.opacity = h.toFixed(3); I.other.d.style.display = h < 0.004 ? 'none' : ''; I.stale = true; }
				if (I.stale) { I.stale = false; I.planes.forEach(function (p) { var dx = p.z * I.sn + (p === I.shade ? (0.42 - h) * 15 : 0); p.d.style.transform = 'translateX(' + dx.toFixed(2) + 'px) scale(' + (1 / I.q).toFixed(5) + ')'; }); }
				var cs = I.u * 212 / 200 * 0.82, far = 1 - 0.6 * V.zoom; I.cast.style.transform = 'translate(' + (I.x + (h - 0.42) * 26).toFixed(1) + 'px,' + (gy + 16 + (1 - I.dz * 0.5) * (V.ay + V.ah - F.gy) * 0.4).toFixed(1) + 'px) scale(' + cs.toFixed(3) + ',' + (cs * 0.12).toFixed(3) + ')'; I.cast.style.opacity = (I.fade * far * (1 - I.dz * 0.25) * (1 - V.above) * 0.8).toFixed(3);
				I.hung.forEach(stoneOn);
			}
			(el.lie || []).forEach(lieAt);
			say('frame');
		}
		function stoneOn(z) {
			var f = V['st:' + z.s.id], g = V['gone:' + z.s.id], I = z.I, len = z.len * (1 - g * 0.8) * (1 - 0.12 * (1 - f)); z.d.style.transform = 'translate(' + ((z.x) * U + 14 * (I.sn || 0)).toFixed(1) + 'px,' + (z.y * U).toFixed(1) + 'px) rotate(' + (V.swing * (z.big ? 1 : 0.7)).toFixed(2) + 'deg)';
			z.ch.style.transform = 'translateY(' + (len * U).toFixed(1) + 'px) scale(' + (1 / I.q).toFixed(5) + ',' + (len / z.len / I.q).toFixed(5) + ')'; z.ch.style.opacity = (1 - g).toFixed(2); z.bl.style.transform = 'translateY(' + ((z.len * (1 - 0.12 * (1 - f)) + g * g * 190) * U).toFixed(1) + 'px) rotate(' + (g * (z.x < 0 ? -9 : 7)).toFixed(1) + 'deg) scale(' + (Math.max(0.001, f) / I.q).toFixed(5) + ')'; z.bl.style.opacity = clamp((1 - g) * 2.4, 0, 1).toFixed(2);
			z.d.style.opacity = ((1 - V.dim * 0.86) * (1 - V.above)).toFixed(2); z.d.style.visibility = g > 0.99 || V.above > 0.99 ? 'hidden' : ''; z.f = f; z.g = g; z.len1 = z.len * (1 - 0.12 * (1 - f));
		}
		/* on the ground: half to the left of what hangs, half to the right, each with room for its name */
		function lieAt(z) {
			var n = el.lie.length, f = V['st:' + z.s.id], g = V['gone:' + z.s.id], left = z.i % 2 === 0, k = Math.floor(z.i / 2), m = left ? Math.ceil(n / 2) : Math.floor(n / 2), s = F.s0 * (1 + V.zoom * 0.5), wide = V.aw, mid = Math.min(wide * 0.17, 104), room = wide / 2 - mid - 6, x = F.cx + (left ? -1 : 1) * (mid + room * (k + 0.5) / Math.max(1, m)) * (1 + V.zoom * 0.5), y = V.ay + V.ah - clamp(V.ah * 0.075, 14, 40) + V.zoom * V.ah * 0.26 + V.dive * 60, h = z.h * s * f;
			if (z.q !== s && (!z.q || Math.abs(s / z.q - 1) > 0.1)) { while (z.gb.firstChild) z.gb.firstChild.remove(); G = z.gb; block(z.w * s, z.h * s); G = null; z.q = s; } z.d.style.transform = 'translate(' + x.toFixed(1) + 'px,' + (y - h + (1 - g) * 0).toFixed(1) + 'px) scale(' + (f * s / z.q * (1 - g)).toFixed(4) + ',' + (f * s / z.q * (1 - g * 0.9)).toFixed(4) + ')';
			var o2 = (1 - V.dim * 0.86) * (1 - g) * (1 - V.zoom) * (1 - V.above); z.d.style.opacity = o2.toFixed(2); z.sh.style.transform = 'translate(' + (x + (0.5 - V.at) * 6).toFixed(1) + 'px,' + (y + 1).toFixed(1) + 'px) scale(' + ((z.w * s * f + 12) * 1.25 / 200).toFixed(3) + ',' + (Math.max(8, h * 0.3) / 200).toFixed(3) + ')'; z.sh.style.opacity = (o2 * 0.9).toFixed(2); z.px = x; z.py = y; z.ph = h; z.pw = z.w * s * f; z.o = o2;
		}

		/* ---- the clock: runs only while something moves ---- */
		function need() { moved = true; if (!raf && seen && !dead) { last = 0; raf = requestAnimationFrame(tick); } }
		function tween(k, to, ms, ease, wait) { if (calm || !ms) { V[k] = to; delete T[k]; } else if (V[k] !== to || T[k]) T[k] = { a: V[k], b: to, t: -(wait || 0), ms: ms, e: ease || OUT }; need(); }
		function tick(now) {
			raf = 0; if (dead) return; var dt = last ? Math.min(40, now - last) : 16, busy = false; last = now;
			Object.keys(T).forEach(function (k) { var q = T[k]; q.t += dt; if (q.t < 0) { busy = true; return; } var p = Math.min(1, q.t / q.ms); V[k] = q.a + (q.b - q.a) * q.e(p); if (p === 1) { V[k] = q.b; delete T[k]; } else busy = true; });
			var was = V.turn; if (spin) { var s = spin, left = dt / 1000, c; while (left > 0) { c = Math.min(left, 0.004); s.v += (-s.w * s.w * (V.turn - s.to) - 2 * s.z * s.w * s.v) * c; V.turn += s.v * c; left -= c; } if (Math.abs(V.turn - s.to) < 0.0006 && Math.abs(s.v) < 0.01) { V.turn = s.to; spin = null; } else busy = true; }
			/* what hangs lags behind a turn, and comes to rest after it */
			vTurn = down && down.held ? vTurn * 0.8 : spin ? spin.v : (V.turn - was) / dt * 1000; var sw = calm ? 0 : clamp(vTurn * 3.2, -7, 7); V.swing += (sw - V.swing) * Math.min(1, dt / 110); if (Math.abs(sw - V.swing) > 0.03) busy = true; else V.swing = sw;
			if (hov.on || V.hx !== hov.x) { V.hx += (hov.x - V.hx) * Math.min(1, dt / 130); if (Math.abs(hov.x - V.hx) < 0.02) V.hx = hov.x; else busy = true; hov.on = false; }
			face2(); draw(); if (busy || (down && down.held)) raf = requestAnimationFrame(tick); else if (moved) { moved = false; rest(); say('settle'); }
		}
		/* everything has stopped: the sheets that are now seen larger or much smaller are drawn again at that size, once */
		function rest() { kinds.forEach(function (k) { var I = isles[k.id], want = Math.max(I.s, F.s0 * I.ru / U * (V.zoom < 0.5 ? 1 : 0.46), 0.08); want = Math.min(want, 2.6); if (want / I.q > 1.14 || want / I.q < 0.55) { I.cut(want); recut(I); I.stale = true; } }); draw(); }
		function recut(I) { I.hung.forEach(function (z) { z.gc.setAttribute('transform', 'scale(' + (U * I.q).toFixed(3) + ')'); z.gb.setAttribute('transform', 'scale(' + (U * I.q).toFixed(3) + ')'); }); }
		function first() { shape(); kinds.forEach(function (k) { var I = isles[k.id]; I.cut(clamp(F.s0 * I.ru / U, 0.08, 2.6)); recut(I); I.stale = true; }); }
		/* which island is in front changes as it passes the half way */
		function face2() { if (!N) return; var id = kinds[mod(wrap ? V.turn : clamp(V.turn, 0, N - 1))].id; if (id !== w.front) { w.front = id; if (w.thing && !isles[id].things[w.thing]) { w.thing = null; mark(); } say('front', id); } }

		/* ---- where to ---- */
		function aim(to, v, ms) { if (!wrap) to = clamp(to, 0, N - 1); if (calm || ms === 0) { V.turn = to; spin = null; face2(); need(); return; } spin = { to: to, v: v || 0, w: 6200 / (ms || 660), z: 0.84 }; need(); }
		function level(n) { if (w.level !== n) { w.level = n; say('level', n); } }
		/* the thing in front steps out before what stood in its way: a copy of it on the nearest sheet, the rest gone quiet */
		var ahead = null;
		function step(I, t) {
			if (ahead && ahead.g0 === (t && t.g)) return; if (ahead) { ahead.I.planes.splice(ahead.I.planes.indexOf(ahead), 1); ahead.d.remove(); ahead = null; } if (!t) return; var s = sv('svg', { width: 1, height: 1, 'aria-hidden': 'true' }), g = sv('g', { transform: 'scale(' + (U * I.q).toFixed(3) + ')' }), d = box('wf-pl wf-step'); g.appendChild(t.g.cloneNode(true)); g.firstChild.setAttribute('class', 'f-thing wf-on'); s.appendChild(g); d.appendChild(s); I.turner.appendChild(d); ahead = { d: d, g: g, z: t.z, I: I, g0: t.g }; I.planes.push(ahead); I.stale = true;
		}
		function mark() { var F1 = w.thing && isles[w.front]; view.classList.toggle('wf-one', !!w.thing); step(F1, F1 && F1.things[w.thing]); kinds.forEach(function (k) { var t = isles[k.id].things; Object.keys(t).forEach(function (id) { t[id].g.classList.toggle('wf-on', id === w.thing); }); }); }
		/* the things of an island in the order the finger meets them, left to right */
		function along(I, all) { return I.list.filter(function (id) { return all || !off.fn || off.fn(id, I.id); }).sort(function (a, b) { return I.things[a].x - I.things[b].x; }); }
		function focus(id, ms) {
			var I = isles[w.front], t = I.things[id], u = clamp(Math.min(V.ah * 0.5 / t.h, V.aw * 0.62 / t.w), I.u1 * 1.22, I.u1 * 2.7), here = V.dive > 0.01, m = ms == null ? 640 : ms; var was = w.thing; w.thing = id; mark();
			var set = { fx: t.x, fy: t.y - t.h * 0.5, fz: t.z / U, fu: Math.log(u) }; V.fz = set.fz; ['fx', 'fy', 'fu'].forEach(function (k) { if (here) tween(k, set[k], m, OUT); else { delete T[k]; V[k] = set[k]; } }); tween('dive', 1, m, FLY); tween('zoom', 1, m, FLY); need(); if (was !== id) { if (w.level === 2) say('front', w.front); say('thing', id); }
		}
		w.on = function (k, f) { (ears[k] = ears[k] || []).push(f); if (k === 'ready' && ready) f(); return w; };
		w.go = function (to, x) {
			var ms = x && x.ms; if (!N) return w;
			if (typeof to === 'number' && w.level === 2 && w.thing) { var l = along(isles[w.front]), i = l.indexOf(w.thing); if (l.length) { focus(l[((i + to) % l.length + l.length) % l.length], ms == null ? 560 : ms); } return w; }
			var from = spin ? spin.to : V.turn, i2 = typeof to === 'number' ? Math.round(from) + to : -1; if (typeof to !== 'number') { i2 = idx(to); if (i2 < 0) return w; i2 = Math.round(from + gap(i2, from)); }
			if (w.level === 2) { w.thing = null; mark(); tween('dive', 0, ms == null ? 520 : ms, FLY); level(1); } aim(i2, spin ? spin.v : 0, ms); return w;
		};
		w.near = function (to, x) {
			var ms = x && x.ms != null ? x.ms : 760, id = to && (to.kind || (typeof to === 'string' ? to : null)), rec = to && to.record; if (rec && !id) kinds.forEach(function (k) { if (isles[k.id].things[rec]) id = k.id; });
			if (!id) { w.thing = null; mark(); tween('dive', 0, ms, FLY); tween('zoom', 0, ms, FLY); level(0); return w; }
			var i = idx(id); if (i < 0) return w; if (id !== w.front || spin) { var f = spin ? spin.to : V.turn, d = gap(i, f); if (rec) { /* straight to a thing on another island: that island is at the front from now on */ if (Math.abs(d) > 0.01 || spin) { aim(Math.round(f + d), 0, ms === 0 ? 0 : 520); if (w.front !== id) { w.front = id; say('front', id); } } } else aim(Math.round(f + d), 0, ms === 0 ? 0 : ms * 0.9); }
			if (rec && isles[id].things[rec]) { w.front = id; var fresh = w.level !== 2; focus(rec, ms); if (fresh) level(2); } else { w.thing = null; mark(); tween('dive', 0, ms, FLY); tween('zoom', 1, ms, FLY); level(1); } return w;
		};
		w.month = function (m, ms) {
			ms = ms == null ? 160 : ms; m = m || {}; if (m.at != null) tween('at', clamp(m.at, 0, 1), ms, OUT); Object.keys(m.lift || {}).forEach(function (k) { if (isles[k]) tween('lift:' + k, clamp(m.lift[k], 0, 1), ms, OUT); });
			Object.keys(m.stones || {}).forEach(function (id) { var z = stones[id]; if (!z) return; var n = Math.max(0, +m.stones[id] || 0), g = n > 0 ? 0 : 1, had = z.to; z.to = g; if (g) { if (had !== 1) tween('gone:' + id, 1, ms ? 420 : 0, z.lie ? OUT : DROP); } else { if (had === 1) tween('gone:' + id, 0, ms ? 220 : 0, OUT); tween('st:' + id, hidden ? 1 : Math.sqrt(n / +z.s.amount), ms, OUT); } }); return w;
		};
		w.part = function (p, ms) { shares = p; ms = ms == null ? 460 : ms; kinds.forEach(function (k) { var s = p ? Math.max(0, +p[k.id] || 0) : 1; tween('part:' + k.id, hidden ? (s ? 1 : 0) : s, ms, OUT); }); tween('dim', p ? 1 : 0, ms, OUT); return w; };
		function lit() { kinds.forEach(function (k) { var t = isles[k.id].things; Object.keys(t).forEach(function (id) { t[id].g.classList.toggle('wf-out', !!off.fn && !off.fn(id, k.id)); }); }); }
		w.light = function (f) { off.fn = f || null; lit(); return w; };
		w.above = function (on, ms) { if (on && !V.above) { V.above = 1e-6; } tween('above', on ? 1 : 0, ms == null ? 700 : ms, FLY); if (on && w.level) w.near(null); return w; };
		w.hide = function (on) { hidden = !!on; o.hidden = hidden; Object.keys(V).forEach(function (k) { if (/^st:/.test(k) && hidden) V[k] = 1; if (/^part:/.test(k) && hidden && V[k] > 0) V[k] = 1; }); again(); return w; };
		function again() { build(); bobs(); measure(); first(); if (w.thing) { if (isles[w.front].things[w.thing]) focus(w.thing, 0); else w.near(w.front, { ms: 0 }); } mark(); need(); }
		w.pad = function (p, ms) { Object.assign(pad, p || {}); var a = area(); ms = ms == null ? 340 : ms; ['ax', 'ay', 'aw', 'ah'].forEach(function (k) { tween(k, a[k], ms, OUT); }); return w; };
		/* x, y: the middle of its top, where a label's foot goes; low: its foot, or the tip of its rock; box and size (half its width): what it covers. seen: in the picture and with no nearer
		   island before it */
		function told(x, y, foot, wide, seen2, front) { return { x: x, y: y, w: wide, h: foot - y, foot: foot, low: { x: x, y: foot }, box: { l: x - wide / 2, t: y, r: x + wide / 2, b: foot }, size: wide / 2, seen: !!seen2 && x > 4 && x < W - 4 && foot > 0 && y < H - 4, front: !!front }; }
		function hid(I, x, y) { return V.above < 0.5 && kinds.some(function (k) { var B = isles[k.id]; return B !== I && B.z > I.z && B.fade > 0.05 && Math.abs(x - B.x) < 88 * B.u && y > B.y - B.top * B.u * 0.8 && y < B.y + B.root * B.u * 0.5; }); }
		w.at = function (id) {
			var I = isles[id], z = stones[id], p, q, k; if (id === 'sun') return told(F.sunx, F.suny - 23, F.suny + 23, 46, o.sun !== false, false);
			if (I) { p = proj(I, 0, -I.top, 0); q = proj(I, 0, I.root, 0); return told(p[0], p[1], q[1], 212 * I.u, I.fade > 0.05 && (id === w.front || !hid(I, I.x, (p[1] + q[1]) / 2)), id === w.front && Math.abs(I.d) < 0.5); }
			if (z && z.lie) return told(z.px, z.py - z.ph, z.py, z.pw, z.o > 0.4 && !(V['gone:' + id] > 0.5), V.zoom < 0.5);
			if (z) { p = proj(z.I, z.x, z.y + z.len1, 7); k = z.f * z.I.u; return told(p[0], p[1], p[1] + z.h * k, z.w * k, z.g < 0.5 && V.above < 0.5 && V.dim < 0.5 && z.I.fade > 0.05 && V.dive < 0.5 && (z.I.id === w.front || !hid(z.I, p[0], p[1])), z.I.id === w.front); }
			for (k in isles) if (isles[k].things[id]) { I = isles[k]; var t = I.things[id]; p = proj(I, t.x, t.y - t.h, t.z); q = proj(I, t.x, t.y, t.z); return told(p[0], p[1], q[1], t.w * I.u, k === w.front && Math.abs(I.d) < 0.5 && V.zoom > 0.4 && !(off.fn && !off.fn(id, k)), w.level === 2 ? w.thing === id : k === w.front); }
			return told(V.ax + V.aw / 2, V.ay + V.ah / 2, V.ay + V.ah / 2, 0, false, false);
		};
		w.arc = function (t) { t = clamp(t, 0, 1); return { x: V.ax + V.aw * lerp(0.1, 0.9, t), y: V.ay + clamp(V.ah * 0.13, 40, 92) - 4 * t * (1 - t) * clamp(V.ah * 0.07, 14, 44) }; }; w.sun = function () { return { x: F.sunx, y: F.suny }; };
		w.order = function (k) { return isles[k] ? along(isles[k], true) : []; };
		/* the ring comes round and the islands rise into it, the one in front first */
		w.arrive = function () { if (calm || !N) return w; V.rise = 0; tween('rise', 1, 950, OUT); if (wrap && !w.level) { var to = Math.round(spin ? spin.to : V.turn); V.turn = to - 0.45; aim(to, 0, 1000); } return w; };
		w.night = function (on) { if (!!on === night) return w; night = o.night = !!on; view.classList.toggle('wf-night', night); again(); return w; };
		w.fit = function () { if (dead) return w; if (measure()) { Object.assign(V, area()); ['ax', 'ay', 'aw', 'ah'].forEach(function (k) { delete T[k]; }); first(); if (w.thing) focus(w.thing, 0); } need(); return w; };

		/* ---- the hand ---- */
		var down = null, hov = { x: 0, on: false };
		function spot(e) { var r = host.getBoundingClientRect(); return [(e.clientX - r.left) * W / (r.width || 1), (e.clientY - r.top) * H / (r.height || 1)]; }
		/* what is under a point: a stone, then a thing on the island close to, then an island, the nearest first. Small things answer up to 22 px round them */
		function hit(p) {
			var best = null, far = 1e9, near = w.level > 0; function test(a, more, give) { if (!a.seen) return; var hw = Math.max(a.w / 2, 22), hh = Math.max((a.foot - a.y) / 2, 22), cy = (a.y + a.foot) / 2, dx = Math.max(0, Math.abs(p[0] - a.x) - hw), dy = Math.max(0, Math.abs(p[1] - cy) - hh); if (dx || dy) return; var d = Math.hypot((p[0] - a.x) / hw, (p[1] - cy) / hh) + (more || 0); if (d < far) { far = d; best = give; } }
			if (!near) Object.keys(stones).forEach(function (id) { test(w.at(id), -1, { kind: stones[id].I ? stones[id].I.id : null, record: null, stone: id }); }); if (best) return best;
			if (near) { var I = isles[w.front]; I.list.forEach(function (id) { test(w.at(id), 0, { kind: I.id, record: id, stone: null }); }); if (best) return best; }
			kinds.map(function (k) { return isles[k.id]; }).sort(function (a, b) { return a.dz - b.dz; }).some(function (I) { var a = w.at(I.id); if (I.fade < 0.05) return false; var hw = Math.max(a.w / 2, 24), hh = Math.max(a.h / 2, 24); if (Math.abs(p[0] - a.x) < hw && Math.abs(p[1] - (a.y + a.foot) / 2) < hh) { best = { kind: I.id, record: null, stone: null }; return true; } return false; }); return best;
		}
		function px() { return Math.max(60, lerp(F.rx0, F.rx1, V.zoom) * STEP); }
		function pd(e) { if (e.button || (e.target.closest && e.target.closest('input, select, textarea, [role=slider], [data-still]'))) return; down = { id: e.pointerId, x: e.clientX, y: e.clientY, t: V.turn, f: V.fx, far: 0, own: !!(e.target.closest && e.target.closest('button, a')), log: [[performance.now(), e.clientX]] }; }
		function pm(e) {
			if (!down || e.pointerId !== down.id) { if (!down && e.pointerType === 'mouse' && !calm && W) { var p = spot(e), n = clamp((p[0] / W - 0.5) * 9, -4.5, 4.5), h; if (Math.abs(n - hov.x) > 0.05) { hov.x = n; hov.on = true; need(); } h = !(e.target.closest && e.target.closest('button, a')) && hit(p); host.style.cursor = h ? 'pointer' : 'grab'; } return; }
			var dx = e.clientX - down.x, k = host.clientWidth / (host.getBoundingClientRect().width || 1); down.far = Math.max(down.far, Math.abs(dx), Math.abs(e.clientY - down.y)); if (!down.held) { if (V.above > 0.5 || Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(e.clientY - down.y)) return; down.held = true; down.x = e.clientX; dx = 0; spin = null; down.t = V.turn; down.f = V.fx; ['fx'].forEach(function (q) { delete T[q]; }); host.style.cursor = 'grabbing'; try { host.setPointerCapture(e.pointerId); } catch (x) { /* a made-up pointer */ } }
			down.log.push([performance.now(), e.clientX]); if (down.log.length > 8) down.log.shift();
			if (w.level === 2 && w.thing) V.fx = down.f - dx * k / Math.exp(V.fu); else { var t = down.t - dx * k / px(); if (!wrap) t = t < 0 ? t * 0.3 : t > N - 1 ? N - 1 + (t - N + 1) * 0.3 : t; vTurn = vTurn * 0.6 + (t - V.turn) * 60 * 0.4; V.turn = t; } need();
		}
		function pu(e) {
			if (!down || e.pointerId !== down.id) return; var d = down, a = d.log[0], z = d.log[d.log.length - 1], v = z[0] > a[0] && performance.now() - z[0] < 80 ? (z[1] - a[1]) / (z[0] - a[0]) * 1000 : 0; down = null; host.style.cursor = '';
			if (!d.held) { if (e.type === 'pointerup' && d.far < 8 && !d.own) { var h = hit(spot(e)); if (h) say('pick', h); } return; }
			host.addEventListener('click', stop, true); setTimeout(function () { host.removeEventListener('click', stop, true); }, 40);
			if (w.level === 2 && w.thing) { var I = isles[w.front], l = along(I), dx = e.clientX - d.x, me = l.indexOf(w.thing), go = Math.abs(dx) > V.aw * 0.18 || Math.abs(v) > 320 ? (dx < 0 ? 1 : -1) : 0; if (go && l.length > 1) { w.go(go); } else focus(w.thing, 360); return; }
			var vt = -v / px(), to = Math.round(V.turn + clamp(vt * 0.2, -1.4, 1.4)); if (Math.abs(vt) > 0.7 && to === Math.round(d.t)) to += vt > 0 ? 1 : -1; aim(to, clamp(vt, -7, 7), 700);
		}
		function stop(e) { e.stopPropagation(); e.preventDefault(); }
		function out() { if (!down && hov.x) { hov.x = 0; hov.on = true; need(); } }
		var rolled = 0, lock = 0; function wheel(e) { if (Math.abs(e.deltaX) <= Math.abs(e.deltaY) || !e.deltaX) return; e.preventDefault(); var n = performance.now(); if (n < lock) return; if (n > lock + 400) rolled = Math.abs(rolled) > 200 ? 0 : rolled; rolled += e.deltaX; if (Math.abs(rolled) > 46) { w.go(rolled > 0 ? 1 : -1); rolled = 0; lock = n + 480; } }
		function key(e) { if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || (e.target.closest && e.target.closest('input, select, textarea, [role=slider], [data-still]'))) return; var d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); w.go(d); } else if (e.key === 'Escape' && w.level) { e.preventDefault(); e.stopPropagation(); w.near(w.level === 2 ? w.front : null); } }
		var HEAR = [['pointerdown', pd], ['pointermove', pm], ['pointerup', pu], ['pointercancel', pu], ['pointerleave', out], ['wheel', wheel], ['keydown', key]]; HEAR.forEach(function (x) { host.addEventListener(x[0], x[1], x[0] === 'wheel' ? { passive: false } : undefined); });
		var ro = window.ResizeObserver && new ResizeObserver(function () { w.fit(); }), io = window.IntersectionObserver && new IntersectionObserver(function (l) { seen = l[l.length - 1].isIntersecting; if (seen && moved) need(); }, { rootMargin: '60px' });
		w.free = function () { dead = true; cancelAnimationFrame(raf); if (ro) ro.disconnect(); if (io) io.disconnect(); HEAR.forEach(function (x) { host.removeEventListener(x[0], x[1]); }); host.style.cursor = ''; view.remove(); ears = {}; isles = {}; stones = {}; };
		/* no two islands ride at quite the same height */
		function bobs() { kinds.forEach(function (k, i) { isles[k.id].bob = N > 2 ? [0, 0.16, -0.22, 0.12, -0.3][i % 5] : 0; }); }

		build(); bobs(); if (measure()) { Object.assign(V, area()); first(); } if (o.arrive !== false) w.arrive(); if (W) draw(); need(); if (ro) ro.observe(host); if (io) io.observe(host); setTimeout(function () { if (!dead) { ready = true; say('ready'); } }, 0); return w;
	};
})();
