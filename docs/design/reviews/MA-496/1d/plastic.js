/* MA-496, option 1d: Isle. A thing on its island (Models.debt) as a small see-through picture, still or live, for anything that wants one: the sky's row, the picker, a card, a row.

   Isle.live({ what, tone, night, size, hour, angle }) -> { node, turn(angle), sun(hour), night(on), px(size), hook, free() }
       node is a canvas, size by size px. turn(0) is its best side; a whole turn is 2 * Math.PI. sun(0) is today, high at the right; sun(1) the last day, low and gold at the right.
       hook is { x, y } as shares of the box (0..1): where the chain is fixed. It does not move when the island turns. drawn is true once the thing itself is there.
       It draws only when told, once for all that was said in the same moment, before that frame is shown.
   Isle.picture(what, tone, size, { night, on, hour }) -> a canvas with the same thing, still, filling its box. It follows the page's light and dark by itself.
       on: true draws it in the pale shades of its kind, for a card that wears the kind's own colour. Left out, it looks for itself: inside a .p-fld it is pale.
   Isle.ready   a promise, true with 3D and false without     Isle.real   3D is up     Isle.cost   what it has drawn, for whoever measures

   One renderer draws for all, off screen, and what it drew is copied. Before 3D is here the box is empty, and the thing fades in when it comes; after half a second 1b's flat drawing stands in; that stays wherever 3D cannot be had. */
(function () {
	'use strict';
	var HERE = (document.currentScript && document.currentScript.src) || location.href, root = document.documentElement, TAU = Math.PI * 2;
	var LENS = 20, HALF = 3.8, PITCH = 0.25, EYE = 0.94, mode = 'wait', T = null, ren = null, big = 0, cam = null, worlds = {}, lives = [], stills = [], kept = {}, queue = [], urgent = [], busy = false, cost = { draws: 0, built: 0, buildMs: 0, drawMs: 0, first: 0 }, say, slow = false;
	/* the side each shows when nobody turns it: its front to the light, one shoulder in the shade */
	var SIDE = { house: 0.42, flats: 0.46, frame: 0.36, tower: 0.5, car: -0.36, van: -0.36, door: -0.14, letter: 0.34, phone: 0.4, parcel: 0.42, raft: 0.26 };
	function dark() { return root.classList.contains('t-dark'); }
	function thin() { return Math.min(2, Math.max(1, window.devicePixelRatio || 1)); }
	function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
	function plain(t, what) { return String(t || (what === 'raft' ? 'hero' : 'c1')).replace('k-', '').replace('navy', 'hero'); }

	/* ================= colours for the flat drawing, from the app's tokens ================= */
	var DAY = { c1: '#C2381F', c2: '#2453C9', c3: '#1D7A3E', c4: '#8A5300', c5: '#6B3FB8', hero: '#1C2E4D' }, DARK = { c1: '#FF7A5E', c2: '#8FB2FF', c3: '#5BDB8B', c4: '#F6BC4F', c5: '#B79CFF', hero: '#3A527F' }, NAVY = '#13213A', INK = '#FFFFFF';
	function mix(a, b, t) { return '#' + [1, 3, 5].map(function (i) { var x = parseInt(a.slice(i, i + 2), 16), y = parseInt(b.slice(i, i + 2), 16); return ('0' + Math.round(x + (y - x) * t).toString(16)).slice(-2); }).join(''); }
	function own(tone, night) { return (night ? DARK : DAY)[tone] || (/^#[0-9a-f]{6}$/i.test(tone) ? tone : DAY.hero); }
	function shades(tone, night, on) {
		var k = own(tone, night), p = tone === 'c4' ? '#FFF1D6' : INK;
		if (on) { var d = own(tone, false); return { i0: mix(NAVY, d, 0.42), i1: mix(INK, d, 0.46), i2: mix(INK, d, 0.28), i3: mix(INK, d, 0.15), i4: INK, w: mix(INK, d, 0.62), ink: NAVY, lk: INK, sky: mix(INK, DAY.c2, 0.42), cl: INK }; }
		return night ? { i0: mix(NAVY, k, 0.3), i1: mix(NAVY, k, 0.6), i2: mix(NAVY, k, 0.8), i3: mix(INK, k, 0.78), i4: mix(INK, k, 0.34), w: '#F6BC4F', ink: '#0B1224', lk: '#B9C6E2', sky: mix(NAVY, DARK.c2, 0.88), cl: INK }
			: { i0: mix(NAVY, k, 0.52), i1: k, i2: mix(p, k, 0.55), i3: mix(p, k, 0.28), i4: mix(p, k, 0.07), w: mix(p, k, 0.36), ink: NAVY, lk: NAVY, sky: mix(INK, DAY.c2, 0.42), cl: INK };
	}

	/* ================= 1b's drawings, for where there is no 3D: the same words, kept as a list of strokes and fills =================
	   0,0 is the middle of the turf, y up is negative; the turf is 208 wide and the ring its chain hangs from is at 0,HOOK */
	var HOOK = 74, G = null, M = null;
	function put(c, d, w) { var q = { c: c, d: d, w: w || 1, m: M }; G.push(q); return { setAttribute: function (k, v) { if (k === 'stroke-dasharray') q.dash = v.split(' ').map(Number); } }; }
	function P(c, d, w) { return put(c, d, w); }
	function R(c, x, y, w, h, r) { r = Math.min(r || 0, w / 2, h / 2); return put(c, r ? 'M' + (x + r) + ' ' + y + 'h' + (w - 2 * r) + 'a' + r + ' ' + r + ' 0 0 1 ' + r + ' ' + r + 'v' + (h - 2 * r) + 'a' + r + ' ' + r + ' 0 0 1 ' + -r + ' ' + r + 'h' + (2 * r - w) + 'a' + r + ' ' + r + ' 0 0 1 ' + -r + ' ' + -r + 'v' + (2 * r - h) + 'a' + r + ' ' + r + ' 0 0 1 ' + r + ' ' + -r + 'Z' : 'M' + x + ' ' + y + 'h' + w + 'v' + h + 'h' + -w + 'Z'); }
	function O(c, x, y, rx, ry) { ry = ry == null ? rx : ry; put(c, 'M' + (x - rx) + ' ' + y + 'a' + rx + ' ' + ry + ' 0 1 0 ' + 2 * rx + ' 0a' + rx + ' ' + ry + ' 0 1 0 ' + -2 * rx + ' 0Z'); }
	function into(at, go) { var was = M; if (at.transform) M = new DOMMatrix(was || undefined).multiply(new DOMMatrix(at.transform.replace(/matrix\(([^)]*)\)/, function (x, n) { return 'matrix(' + n.trim().split(/\s+/).join(',') + ')'; }).replace(/translate\((\S+) (\S+)\)/, 'translate($1px,$2px)').replace(/rotate\((\S+) (\S+) (\S+)\)/, 'translate($2px,$3px) rotate($1deg) translate(-$2px,-$3px)'))); go(); M = was; }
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
		hatch: function () {
			into({}, road); P('l0', 'M-82 0V-66q0 -8 9 -8h8', 2.4); P('w', 'M-68 -76h14l-3 6h-8Z'); tree(84, -6, 0.86, 'i1', 'i2');
			O('i0', 2, 4, 66, 5);
			P('i0', 'M-62 -4 h124 v5 h-124Z'); P('i1', 'M-64 -4 L-66 -25 Q-66 -34 -58 -37 L-52 -39 Q-44 -64 -26 -66 L12 -66 Q26 -65 41 -42 L58 -37 Q68 -33 68 -22 V-8 Q68 -4 63 -4Z');
			P('i2', 'M-52 -39 Q-44 -64 -26 -66 L12 -66 Q17 -65.600 22 -62 L-22 -61 Q-38 -59 -45 -39Z'); P('i0', 'M-44 -40 Q-38 -59 -24 -60 L-6 -60 V-40Z'); P('i0', 'M-1 -60 H12 Q22 -59 33 -41 L31 -40 H-1Z'); P('w', 'M-41 -42 Q-36 -57 -24 -58 L-13 -58 L-21 -42Z'); P('w', 'M2 -58 H11 Q14 -58 17 -55 L11 -42 H2Z');
			P('l0', 'M-6 -39V-7M33 -40 Q30 -20 32 -10M-46 -30H64', 1.2); R('i4', -20, -35, 9, 2.400, 1); R('i4', 14, -35, 9, 2.400, 1); P('i4', 'M58 -33 q9 2 9 9 h-9Z'); P('i4', 'M-65 -30 h6 v8 h-7Z'); P('i4', 'M50 -14h17v3h-17Z'); P('i2', 'M30 -43 l7 -5 l3 1 v5Z'); wheel(-38); wheel(42);
		},
		estate: function () {
			into({}, road); tree(-84, -6, 0.8, 'i0', 'i1'); P('l0', 'M88 2V-44', 2.4); P('i4', 'M76 -60h24v15h-24Z'); P('l0', 'M76 -60h24v15h-24Z', 1.6); P('l1', 'M81 -52.500h12M89 -56l4 3.500l-4 3.500', 1.8);
			O('i0', 0, 4, 74, 5);
			P('i0', 'M-68 -4 h136 v5 h-136Z'); P('i4', 'M-70 -4 V-40 Q-70 -62 -58 -64 L10 -64 Q18 -64 24 -57 L38 -41 L62 -37 Q72 -34 72 -22 V-8 Q72 -4 67 -4Z'); P('i1', 'M-70 -4 V-27 H72 V-8 Q72 -4 67 -4Z');
			P('i0', 'M-65 -41 V-46 Q-64 -58 -56 -59 H-40 V-41Z'); P('i0', 'M-36 -59 H-14 V-41 H-36Z'); P('i0', 'M-10 -59 H9 Q15 -59 20 -53 L30 -41 H-10Z'); P('w', 'M-62 -43 V-46 Q-61 -56 -55 -57 H-49 L-55 -43Z'); P('w', 'M-34 -57 H-24 L-30 -43 H-34Z'); P('w', 'M-8 -57 H4 L-2 -43 H-8Z');
			P('l0', 'M-62 -69H4M-58 -69v5M0 -69v5', 2); R('i1', -48, -83, 40, 14, 3); P('l0', 'M-48 -76h40M-38 -83v14M-18 -83v14', 1.2); P('l0', 'M-38 -40V-7M-12 -40V-7M33 -40Q29 -22 31 -9', 1.2); R('i0', -33, -35, 9, 2.400, 1); R('i0', -7, -35, 9, 2.400, 1); P('w', 'M63 -34q8 2 8.500 9h-8.500Z'); R('i0', -70, -38, 5, 10); R('i4', 56, -14, 16, 3); wheel(-42); wheel(46);
		},
		phone: function () {
			tree(80, -8, 0.72, 'i0', 'i1');
			/* the handset stands like a house, and its screen is a hole into another sky */
			P('i0', 'M32 -124 q8 0 12 -4 q8 2 8 10 V-10 q0 8 -8 10 L26 9Z'); R('i1', -38, -124, 74, 132, 11); R('i0', -34, -120, 66, 124, 8); R('sky', -31.500, -117.500, 61, 119, 6);
			P('cl', 'M-24 -76 q-2 -8 7 -9 q2 -9 12 -7 q8 -6 13 3 q9 0 8 8 q4 1 3 5Z'); P('cl', 'M-6 -46 q0 -7 7 -7 q3 -7 11 -4 q7 0 7 6 q5 0 5 5Z');
			P('i2', 'M-31.500 -18 Q-14 -32 4 -20 T29.500 -24 V-4 q0 5.500 -6 5.500 H-25.500 q-6 0 -6 -6Z'); P('i1', 'M-31.500 -8 Q-10 -18 8 -8 T29.500 -10 V-4 q0 5.500 -6 5.500 H-25.500 q-6 0 -6 -6Z'); R('i4', 4, -30, 9, 11); P('i0', 'M2 -30l6.500 -6l6.500 6Z'); R('i0', -11, -114, 21, 5.500, 2.700); R('i4', -12, -5, 23, 2.200, 1.100);
			/* a ladder up to it, a gate out of it */
			P('l0', 'M-76 13 L-42 -66M-66 14 L-34 -62', 2.2); var d = ''; for (var i = 1; i < 9; i++) d += 'M' + (-76 + i * 3.780) + ' ' + (13 - i * 8.780) + 'L' + (-66 + i * 3.560) + ' ' + (14 - i * 8.440); P('l0', d, 1.6);
			bush(62, 10, 10, 'i1', 'i2'); bush(-86, 6, 8, 'i0', 'i1'); P('i4', 'M-22 8 H20 L30 17 H-32Z');
		},
		letter: function () {
			bush(-86, 4, 9, 'i0', 'i1');
			/* a signed letter as big as a house, out of its envelope */
			P('i0', 'M54 -52 L68 -58 V-2 L54 8Z'); P('i1', 'M-66 -52 L-6 -92 L54 -52Z'); P('i0', 'M-62 -52H50V0H-62Z');
			P('i2', 'M42 -126 l8 -4 v80 l-8 6Z'); P('i4', 'M-54 -126 H42 V-30 H-54Z'); P('i3', 'M42 -126 V-112 L28 -126Z'); P('i2', 'M28 -126 L42 -112 H28Z');
			P('l1', 'M-46 -117h30M-46 -110h22', 2.4); P('l2', 'M-46 -99H32M-46 -92H34M-46 -85H28M-46 -78H33M-46 -71H12', 1.8);
			P('l0', 'M-10 -58 q6 -14 10 -6 q2 6 -5 9 q8 -10 13 -6 q-1 6 4 3 q4 -8 8 -4 q0 6 5 3 q7 -6 13 -2', 2); P('l1', 'M-12 -52H36', 1);
			P('i3', 'M-66 -52 L-6 -14 L54 -52 V8 H-66Z'); P('i2', 'M-66 8 L-16 -26 L-6 -20 L4 -26 L54 8Z'); P('l1', 'M-66 -52 L-6 -14 L54 -52M-66 8L-17 -26M54 8L5 -26', 1.6);
			P('i1', 'M-6 -24 q8 -1 8 5 q5 4 0 9 q-3 7 -9 4 q-8 1 -8 -6 q-4 -6 1 -9 q3 -5 8 -3Z'); P('l3', 'M-9 -11 l3 -8 l3 8M-10 -14h8', 1.3);
			/* the pen that signed it, planted like a mast */
			into({ transform: 'rotate(9 82 6)' }, function () { P('i0', 'M78 -14 L82 8 L86 -14Z'); R('i4', 77, -20, 10, 7); R('i1', 76, -74, 12, 54, 2); R('i0', 76, -80, 12, 7); P('i2', 'M77 -72h3v50h-3Z'); R('i1', 77, -102, 10, 22, 4); P('l0', 'M89 -98V-70', 2); });
		},
		door: function () {
			/* a door with no house: it opens on sky */
			P('i0', 'M-46 -119 H38 L50 -124 V-2 L34 6 H-42Z'); R('i2', -44, -112, 76, 118); R('i4', -50, -121, 88, 10); R('i1', -47, -112, 82, 3.500); P('i4', 'M-22 -121 L-6 -134 L10 -121Z'); P('l1', 'M-22 -121 L-6 -134 L10 -121Z', 1.5);
			R('i0', -34, -102, 56, 108); R('sky', -31, -99, 50, 104); P('cl', 'M-26 -62 q-1 -8 7 -8 q3 -9 12 -6 q8 -4 11 4 q8 0 8 7 q3 0 3 3Z'); P('cl', 'M-31 -24 q3 -9 11 -6 q5 -8 14 -3 q9 -3 11 5 q8 -1 14 4 V5 H-31Z');
			P('l0', 'M-44 -30h7M-44 -80h7M26 -30h6M26 -80h6', 1);
			/* the leaf, open towards us */
			P('i0', 'M19 -99 L60 -112 V22 L56 22 L19 5Z'); P('i1', 'M19 -99 L56 -110 V22 L19 5Z'); P('i2', 'M25 -90 L49 -97 V-54 L25 -52Z'); P('i2', 'M25 -43 L49 -43 V8 L25 -1Z'); P('i1', 'M29 -84 L45 -89 V-60 L29 -58Z'); P('i1', 'M29 -37 L45 -37 V1 L29 -5Z'); O('i4', 51, -45, 2.600, 3.400);
			/* two steps, a mat, two pots */
			P('i4', 'M-36 5 H22 L26 11 H-40Z'); P('i3', 'M-40 11 H26 V14 H-40Z'); P('i4', 'M-44 14 H30 L34 19 H-48Z'); [[-72, 8], [84, 6]].forEach(function (t) { into({ transform: 'translate(' + t[0] + ' ' + t[1] + ')' }, function () { P('i1', 'M-9 -14h18l-3 14h-12Z'); R('i0', -10.500, -16, 21, 4); P('l0', 'M0 -16V-34', 2); O('i0', 0, -40, 12); O('i1', -2, -42, 9); O('i0', 0, -58, 8); O('i1', -1.500, -59.500, 5.500); }); });
		}
		,
		raft: function () {
			[0, 1, 2, 3].forEach(function (i) { R(i % 2 ? 's1' : 's0', -98 + i * 3, 24 + i * 7, 192, 9, 4.500); }); R('s1', -66, 20, 9, 34, 2); R('s1', 56, 20, 9, 34, 2);
			into({ transform: 'rotate(-4 0 20)' }, function () { R('i1', -72, -76, 148, 96, 9); P('i2', 'M-72 -26 Q-40 -44 -6 -28 T76 -40 V11 q0 9 -9 9 H-63 q-9 0 -9 -9Z'); P('co', 'M-72 0 Q-36 -14 4 0 T76 -6 V11 q0 9 -9 9 H-63 q-9 0 -9 -9Z'); R('go', -58, -60, 24, 18, 4); P('l3', 'M-24 -57q6 6 0 12M-18 -60q9 9 0 18M-12 -63q12 12 0 24', 2.4); });
			R('s1', -92, -34, 9, 76, 4); R('co', -94, -38, 13, 7, 3); P('l3', 'M-92 -12h9M-92 -8h9M-88 -10Q-80 10 -62 22', 2.6);
		},
		parcel: function () {
			tree(82, -6, 0.8, 'i0', 'i1'); P('i2', 'M46 -78 L70 -88 V-6 L46 6Z'); R('i3', -62, -78, 108, 86, 2); P('i4', 'M-62 -78 L-38 -88 H70 L46 -78Z'); R('i1', -18, -78, 18, 86); P('i1', 'M-18 -78 L6 -88 H24 L0 -78Z'); R('i4', 10, -28, 28, 22, 2); P('l1', 'M15 -20h18M15 -14h12', 2);
			R('i1', -44, -122, 66, 38, 2); P('i0', 'M22 -122 L38 -129 V-92 L22 -84Z'); P('i2', 'M-44 -122 L-28 -129 H38 L22 -122Z'); R('i4', -16, -122, 9, 38); P('l3', 'M-12 -124q-18 -16 -20 -4q2 8 20 4q18 -16 20 -4q-2 8 -20 4', 3); bush(-84, 6, 9, 'i0', 'i1');
		}
	};
	function road() { P('i1', 'M-102 -1 Q-60 -9 0 -9 T102 -1 Q80 12 0 14 Q-80 12 -102 -1Z'); P('l3', 'M-86 7Q0 15 86 7', 1.8).setAttribute('stroke-dasharray', '9 7'); }
	function wheel(x) { P('i0', 'M' + (x - 17) + ' -4 q0 -17 17 -17 t17 17Z'); O('ink', x, -5, 12.500); O('i4', x, -5, 7.200); O('i1', x, -5, 5); P('l3', 'M' + x + ' -11v12M' + (x - 6) + ' -5h12M' + (x - 4.200) + ' -9.200l8.400 8.400M' + (x + 4.200) + ' -9.200l-8.400 8.400', 1); O('i4', x, -5, 1.800); }

	/* the rock under the turf: lit from the left, darker to the right, never twice the same */
	function rock(seed) {
		var r = rnd(seed), L = [[-101, 3], [-93, 17], [-78, 21], [-70, 35], [-53, 40], [-45, 53], [-28, 57], [-18, 68], [0, HOOK - 4]], Q = [[101, 3], [95, 15], [80, 23], [67, 32], [56, 43], [40, 49], [30, 60], [14, 66], [0, HOOK - 4]];
		function j(p, i, a) { return i === 0 || i === a.length - 1 ? p : [p[0] + r(-4, 4), p[1] + r(-3, 3)]; } L = L.map(j); Q = Q.map(j);
		var at = function (p) { return p[0].toFixed(1) + ' ' + p[1].toFixed(1); };
		P('i1', 'M' + L.map(at).join('L') + 'L' + Q.slice().reverse().map(at).join('L') + 'Z');
		var m = [[18, 12], [26, 24], [12, 36], [16, 50], [2, 60]].map(function (p) { return [p[0] + r(-7, 7), p[1]]; });
		P('i0', 'M30 4L' + m.map(at).join('L') + 'L' + Q.slice().reverse().map(at).join('L') + 'Z');
		P('i2', 'M' + at(L[0]) + 'L' + at(L[1]) + 'L' + at(L[2]) + 'L-60 12Z'); P('i2', 'M-52 14L' + at(L[3]) + 'L' + at(L[4]) + 'L-34 26Z'); P('i2', 'M-28 34L' + at(L[5]) + 'L' + at(L[6]) + 'L-14 46Z'); P('i1', 'M58 12L' + at(Q[2]) + 'L' + at(Q[3]) + 'L44 26Z'); P('i1', 'M34 34L' + at(Q[5]) + 'L' + at(Q[6]) + 'L22 46Z');
		P('l0', 'M-44 16l10 9l-4 11l12 9M-8 14l6 12l-7 9l5 13M-76 12l9 7', 1.2); P('l0', 'M-88 14q-5 12 1 22M-58 32q-4 10 2 19M72 26q5 10 -1 19M90 14q4 8 0 15M20 58q4 8 1 14', 1.3);
		into({ 'class': 'peb' }, function () { P('i1', 'M' + (-70 + r(-6, 6)) + ' 56l9 -3l4 7l-8 4Z'); P('i0', 'M' + (56 + r(-6, 6)) + ' 62l7 -4l6 5l-5 6l-7 -2Z'); P('i1', 'M' + (-36 + r(-6, 6)) + ' 72l5 -2l2 4l-5 2Z'); });
		P('l0', 'M0 ' + (HOOK - 6) + 'v4', 5); P('lk', 'M-4 ' + (HOOK + 1) + 'a4 4 0 1 0 8 0a4 4 0 1 0 -8 0', 2.4);
	}
	function turf() {
		P('i3', 'M-105 1 C-104 -13 -58 -20 0 -20 C58 -20 104 -13 105 1 C104 11 66 21 0 21 C-66 21 -104 11 -105 1Z');
		var d = 'M-105 1 C-104 11 -66 21 0 21 C66 21 104 11 105 1', x = [101, 92, 84, 73, 62, 52, 40, 29, 17, 6, -6, -18, -28, -41, -51, -63, -73, -84, -93, -101], out = d;
		x.forEach(function (a, i) { var y = 21 * Math.sqrt(Math.max(0, 1 - a * a / 11200)) + (i % 2 ? 11 : 4); out += 'L' + a + ' ' + y.toFixed(1); }); P('i2', out + 'Z');
		P('l1', 'M-80 -4l2 -5l2 5M-24 13l2 -5l2 5M58 -8l2 -5l2 5M36 14l2 -5l2 5M92 3l2 -5l2 5', 1.2);
	}
	var FLAT = { house: 'house', flats: 'flats', frame: 'scaffold', tower: 'arches', car: 'hatch', van: 'estate', door: 'door', letter: 'letter', phone: 'phone', raft: 'raft', parcel: 'parcel' }, lists = {}, paths = {};
	/* the flat island is laid so that its turf is as wide as the solid one's; tight fills the box */
	function flatAt(tight) { var s = tight ? 0.97 / 226 : 0.82 / 208; return { s: s, x: 0.5, y: tight ? 0.985 - 80 * s : 0.5 + (0.92 - 0.5) - 80 * s }; }
	function list(what) {
		if (lists[what]) return lists[what]; var name = FLAT[what] || 'parcel', was = G; G = []; M = null;
		if (what !== 'raft') { rock(Object.keys(FLAT).indexOf(what) * 7 + 3); turf(); } THINGS[name](); lists[what] = G; G = was; return lists[what];
	}
	function flatInto(c, q, tight) {
		var x = c.getContext('2d'), n = c.width, at = flatAt(tight), k = shades(q.tone, q.night, q.on), wood = q.night ? '#7D6A55' : '#C9A36A'; x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, n, n); x.lineCap = x.lineJoin = 'round';
		k.s0 = wood; k.s1 = mix(wood, NAVY, 0.35); k.co = own('c1', q.night); k.go = q.night ? '#F6BC4F' : '#E0A43A'; if (q.what === 'raft') { k.i1 = q.night ? '#3A527F' : '#1C2E4D'; k.i2 = q.night ? '#5C77AC' : '#33507F'; k.i4 = INK; }
		list(q.what).forEach(function (e) {
			x.setTransform(n * at.s, 0, 0, n * at.s, n * at.x, n * at.y); if (e.m) x.transform(e.m.a, e.m.b, e.m.c, e.m.d, e.m.e, e.m.f); var p = paths[e.d] || (paths[e.d] = new Path2D(e.d));
			if (/^l/.test(e.c)) { x.strokeStyle = e.c === 'lk' ? k.lk : k[{ l0: 'i0', l1: 'i1', l2: 'i2', l3: 'i4' }[e.c]]; x.lineWidth = e.w; x.setLineDash(e.dash || []); x.stroke(p); } else { x.fillStyle = k[e.c]; x.fill(p); }
		});
	}
	/* nothing yet, rather than something that is not it; and the first time it is there it comes in softly */
	function blank(c) { var x = c.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, c.width, c.height); c.bare = true; }
	function come(c) { if (!c.bare) return; c.bare = false; if (window.K && window.K.play && c.isConnected) window.K.play(c, [{ opacity: 0 }, { opacity: 1 }], 220); }

	/* ================= the solid ones ================= */
	function world(night) {
		var w = worlds[night]; if (w) return w; w = worlds[night] = { S: window.Stuff(T, night), scene: new T.Scene(), made: {}, on: null, hour: -1 };
		var sun = w.sun = new T.DirectionalLight(0xffffff, 1), C = sun.shadow.camera, r = 5.1; sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.radius = 3; sun.shadow.normalBias = 0.025; sun.shadow.bias = -0.0006; C.left = C.bottom = -r; C.right = C.top = r; C.near = 4; C.far = 28;
		w.sky = new T.HemisphereLight(0xffffff, 0xffffff, 1); w.fill = new T.DirectionalLight(0xffffff, 1); w.fill.position.set(-7, 2.4, 5); sun.target.position.set(0, 0.6, 0); w.scene.add(sun, sun.target, w.sky, w.fill); return w;
	}
	/* one sun, low at the right, as in the paper: high and clear today, lower and gold at the end. Blue comes back from the left, the paper's own warmth from below */
	function light(w, night, h) {
		if (w.hour === h) return; w.hour = h; var a = 0.86 + h * 0.36, up = (night ? 0.72 : 0.74) - h * 0.36, one = new T.Color();
		w.sun.position.set(Math.sin(a) * Math.cos(up), Math.sin(up), Math.cos(a) * Math.cos(up)).multiplyScalar(15).add(w.sun.target.position);
		w.sun.color.set(night ? '#D3DCFF' : '#FFF0D8').lerp(one.set(night ? '#FFDDB8' : '#FFB873'), h * (night ? 0.45 : 0.85)); w.sun.intensity = night ? 2.5 : 3.1 + h * 1.5;
		w.sky.color.set(night ? '#A9B7EE' : '#D6E1FF').lerp(one.set(night ? '#A596E0' : '#D9C6F2'), h); w.sky.groundColor.set(night ? '#5A5C9C' : '#EFC0A8').lerp(one.set(night ? '#5A4478' : '#F3A98E'), h); w.sky.intensity = night ? 2.25 : 1.75 + h * 0.1;
		w.fill.color.set(night ? '#5B78E8' : '#86A6FF'); w.fill.intensity = night ? 0.7 : 0.75;
	}
	function made(q) {
		var w = world(q.night), key = q.what + '|' + q.tone + (q.on ? '|on' : ''); if (w.made[key]) return w.made[key]; var t = performance.now(), tone = q.tone;
		if (q.on) { tone = own(q.tone === 'hero' ? 'c2' : q.tone, false); tone = mix(tone, INK, 0.56); }
		var m = window.Models.debt(w.S, { what: q.what, tone: tone }), hold = new T.Group(); hold.add(m.node); hold.visible = false; w.scene.add(hold); w.made[key] = { hold: hold, m: m, crop: {} }; cost.built++; cost.buildMs += performance.now() - t; return w.made[key];
	}
	function eye() { var d = HALF / Math.tan(LENS / 2 * Math.PI / 180); cam.position.set(0, EYE + Math.sin(PITCH) * d, Math.cos(PITCH) * d); cam.near = d - 9; cam.far = d + 9; cam.lookAt(0, EYE, 0); cam.updateMatrixWorld(true); cam.updateProjectionMatrix(); }
	/* a still fills its box: the smallest square of the picture that holds every corner of the thing at that angle */
	function crop(k, a) {
		var id = a.toFixed(3); if (k.crop[id]) return k.crop[id]; var v = new T.Vector3(), b = [9, -9, 9, -9]; cam.clearViewOffset(); k.hold.rotation.y = a; k.hold.updateMatrixWorld(true);
		k.hold.traverse(function (m) { var p = m.geometry && m.geometry.attributes.position; if (p) for (var i = 0; i < p.count; i += 2) { v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld).project(cam); if (v.x < b[0]) b[0] = v.x; if (v.x > b[1]) b[1] = v.x; if (v.y < b[2]) b[2] = v.y; if (v.y > b[3]) b[3] = v.y; } });
		var s = Math.max(b[1] - b[0], b[3] - b[2]) * 1.035, cx = (b[0] + b[1]) / 2, cy = (b[2] + b[3]) / 2; return (k.crop[id] = [(cx - s / 2 + 1) * 500, (1 - cy - s / 2) * 500, s * 500]);
	}
	/* draws one thing into one canvas. Small ones are drawn larger and drawn down, so that a crane or a window bar stays a clean line */
	function solidInto(c, q, tight) {
		var t = performance.now(), k = made(q), w = worlds[q.night], n = c.width, px = Math.min(1600, Math.round(n * (n <= 200 ? 3 : n <= 420 ? 2 : n <= 640 ? 1.5 : 1)));
		if (px > big) { big = Math.min(1600, Math.ceil(px / 128) * 128); ren.setSize(big, big, false); }
		if (w.on !== k) { if (w.on) w.on.hold.visible = false; k.hold.visible = true; w.on = k; } light(w, q.night, Math.round(q.hour * 200) / 200); k.hold.rotation.y = (SIDE[q.what] || 0) + q.turn;
		if (tight) { var b = crop(k, k.hold.rotation.y); cam.setViewOffset(1000, 1000, b[0], b[1], b[2], b[2]); } else cam.clearViewOffset();
		ren.setViewport(0, 0, px, px); ren.setScissor(0, 0, px, px); ren.setScissorTest(true); ren.render(w.scene, cam); if (ren.getContext().isContextLost()) throw new Error('the graphics were lost');
		var x = c.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'copy'; x.imageSmoothingEnabled = px !== n; x.imageSmoothingQuality = 'high'; x.drawImage(ren.domElement, 0, big - px, px, px, 0, 0, n, n); x.globalCompositeOperation = 'source-over';
		t = performance.now() - t; if (!cost.draws) cost.first = t; else cost.drawMs += t; cost.draws++;
	}

	/* ================= who draws what, and when ================= */
	function paint(c, q, tight) {
		if (mode === '3d') { try { solidInto(c, q, tight); come(c); return true; } catch (e) { if (window.console) console.warn('Isle: 3D gave way, the flat drawing takes over', e); lost(); } }
		if (mode === 'flat' || slow) { flatInto(c, q, tight); come(c); return mode === 'flat'; } blank(c); return false;
	}
	function sized(c, size) { var n = Math.max(1, Math.round(size * thin())); if (c.width !== n || c.height !== n) { c.width = n; c.height = n; } c.style.width = c.style.height = size + 'px'; }
	function sheet(size, what) { var c = document.createElement('canvas'); c.setAttribute('aria-hidden', 'true'); c.setAttribute('data-what', what); c.style.display = 'block'; c.style.pointerEvents = 'none'; c.className = 'isle'; sized(c, size); return c; }
	/* what has never been built waits its turn, a few milliseconds a go, so a page with ten of them never stands still */
	function later(go, first) { (first ? urgent : queue).push(go); if (!busy) { busy = true; setTimeout(work, 0); } }
	function work() { var t = performance.now(); while (urgent.length + queue.length && performance.now() - t < 9) (urgent.shift() || queue.shift())(); if (urgent.length + queue.length) setTimeout(work, 0); else busy = false; }

	function live(o) {
		var q = { what: SIDE[o.what] === undefined ? 'parcel' : o.what, tone: plain(o.tone, o.what), night: o.night === undefined ? dark() : !!o.night, turn: o.angle || 0, hour: clamp(o.hour || 0, 0, 1), on: !!o.on }, size = o.size || 200, c = sheet(size, q.what), dirty = false, gone = false, me;
		function draw() { dirty = false; if (gone) return; sized(c, size); me.drawn = paint(c, q, false); hook(); }
		function ask() { if (dirty || gone) return; dirty = true; if (mode === '3d' && !ready(q)) later(draw, true); else queueMicrotask(draw); }
		function hook() { var h = mode === '3d' ? grip(q) : { x: 0.5, y: 0.92 }; me.hook.x = h.x; me.hook.y = h.y; }
		me = { node: c, drawn: false, hook: { x: 0.5, y: 0.92 }, turn: function (a) { if (a !== q.turn) { q.turn = a; ask(); } return me; }, sun: function (h) { h = clamp(+h || 0, 0, 1); if (Math.abs(h - q.hour) > 0.004 || (h !== q.hour && (h === 0 || h === 1))) { q.hour = h; ask(); } return me; },
			night: function (on) { on = !!on; if (on !== q.night) { q.night = on; ask(); } return me; }, px: function (s) { if (s !== size) { size = s; c.style.width = c.style.height = s + 'px'; ask(); } return me; }, again: ask, free: function () { gone = true; lives = lives.filter(function (l) { return l !== me; }); c.remove(); c.width = c.height = 1; } };
		lives.push(me); if (mode === '3d') ask(); else draw(); return me;
	}
	function ready(q) { return !!(worlds[q.night] && worlds[q.night].made[q.what + '|' + q.tone + (q.on ? '|on' : '')]); }
	/* the ring under the island, in shares of the box: the same for every island, wherever it is turned to */
	function grip(q) { cam.clearViewOffset(); var v = new T.Vector3(0, q.what === 'raft' ? -0.35 : -2.51, 0).project(cam); return { x: (v.x + 1) / 2, y: (1 - v.y) / 2 }; }

	function picture(what, tone, size, o) {
		o = o || {}; what = SIDE[what] === undefined ? 'parcel' : what; var c = sheet(size || 64, what), s = { ref: window.WeakRef ? new WeakRef(c) : { deref: function () { return c; } }, what: what, tone: plain(tone, what), night: o.night, on: o.on, hour: o.hour === undefined ? 0.25 : o.hour, size: size || 64 }; stills.push(s); still(s);
		/* it is put on the page after it is made: only then can it be seen whether it stands on its kind's own colour */
		if (o.on === undefined) setTimeout(function () { if (field(c) !== s.pale) still(s); }, 0); return c;
	}
	function field(c) { return !!(c.closest && c.closest('.p-fld')); }
	function still(s) {
		var c = s.ref.deref(); if (!c) return false; var on = s.pale = s.on === undefined ? field(c) : !!s.on, q = { what: s.what, tone: s.tone, night: !on && (s.night === undefined ? dark() : !!s.night), on: on, hour: s.hour, turn: 0 }, key = [q.what, q.tone, q.night, q.on, q.hour, c.width].join('|');
		function copy() { var x = c.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'copy'; x.drawImage(kept[key], 0, 0); x.globalCompositeOperation = 'source-over'; }
		if (kept[key]) { copy(); return true; } if (mode !== '3d') { paint(c, q, true); return true; }
		if (!c.dataset.drawn) blank(c); later(function () { if (s.pale !== on) return; if (!kept[key]) { var k = document.createElement('canvas'); k.width = k.height = c.width; if (!paint(k, q, true)) return; if (mode === '3d') kept[key] = k; } if (kept[key]) copy(); else flatInto(c, q, true); come(c); c.dataset.drawn = '1'; }); return true;
	}
	function all() { lives.forEach(function (l) { l.again(); }); stills = stills.filter(still); }

	/* ================= beginning, and giving way ================= */
	function lost() { if (mode === 'flat') return; mode = 'flat'; kept = {}; queue = []; urgent = []; Isle.real = false; if (ren) { try { ren.dispose(); } catch (e) {} ren = null; } worlds = {}; say(false); setTimeout(all, 0); }
	function begin(m) {
		T = m; if (!window.Stuff || !window.Models || !window.Models.debt) throw new Error('Stuff or Models.debt is not here');
		ren = new T.WebGLRenderer({ antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: 'high-performance' }); ren.setPixelRatio(1); ren.setClearColor(0x000000, 0); ren.shadowMap.enabled = true; ren.shadowMap.type = T.PCFShadowMap;
		ren.domElement.addEventListener('webglcontextlost', function (e) { e.preventDefault(); lost(); }); cam = new T.PerspectiveCamera(LENS, 1, 1, 100); eye(); mode = '3d'; Isle.real = true; say(true); all();
	}
	var Isle = window.Isle = { live: live, picture: picture, cost: cost, real: false, all: Object.keys(SIDE), ready: new Promise(function (ok) { say = ok; }) };
	new MutationObserver(function () { var d = dark(); if (d !== was) { was = d; stills = stills.filter(still); } }).observe(root, { attributes: true, attributeFilter: ['class'] }); var was = dark();
	if (window.K && window.K.flat ? window.K.flat() : /flat/.test(location.hash)) { mode = 'flat'; say(false); }
	else { setTimeout(function () { if (mode === 'wait') { slow = true; all(); } }, 500); import(window.THREE_URL || new URL('../../MA-497/kit/vendor/three.module.min.js', HERE).href).then(begin).catch(function (e) { if (window.console) console.warn('Isle: no 3D here, the flat drawings stand in', e); lost(); }); }
})();
