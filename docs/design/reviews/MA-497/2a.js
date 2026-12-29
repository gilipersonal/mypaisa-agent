/* MA-497, option 2a, The archipelago: what both pages share. window.A holds it. The words, the pop-up, the clouds, the chain and four of the houses are
   the Floating islands' own (MA-496, 1b.js), so the two pages belong to the same world. The islands, what stands on them, the stone, the space they
   hang in and the figures are this option's. */
(function () {
	'use strict';
	var NS = 'http://www.w3.org/2000/svg', A = (window.A = { hidden: false }), inside = document.getElementById('device'), hides = [];
	A.low = function () { return innerWidth < 760; };
	A.sv = function (name, at, kids) { var n = document.createElementNS(NS, name); Object.keys(at || {}).forEach(function (k) { n.setAttribute(k, at[k]); }); (kids || []).forEach(function (k) { n.appendChild(k); }); return n; };
	var sv = A.sv;

	/* ---- words, icons, nodes ---- */
	var IC = {
		right: ['m9 18 6-6-6-6'], left: ['m15 18-6-6 6-6'], down: ['m6 9 6 6 6-6'], x: ['M18 6 6 18', 'm6 6 12 12'], check: ['M20 6 9 17l-5-5'], up: ['m18 15-6-6-6 6'],
		pencil: ['M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z', 'm15 5 4 4'],
		update: ['M12 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7', 'M18.375 2.625a1 1 0 0 1 3 3l-9.013 9.014a2 2 0 0 1-.853.505l-2.873.84a.5.5 0 0 1-.62-.62l.84-2.873a2 2 0 0 1 .506-.852z'],
		info: ['M12 16v-4', 'M12 8h.01', 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Z'], done: ['M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Z', 'm9 12 2 2 4-4'],
		bell: ['M10.268 21a2 2 0 0 0 3.464 0', 'M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326'],
		calendar: ['M8 2v4', 'M16 2v4', 'M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z', 'M3 10h18'],
		clip: ['m16 6-8.414 8.586a2 2 0 0 0 2.829 2.829l8.414-8.586a4 4 0 1 0-5.657-5.657l-8.379 8.551a6 6 0 1 0 8.485 8.485l8.379-8.551'],
		today: ['M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.740L3 8', 'M3 3v5h5'], list: ['M8 6h13', 'M8 12h13', 'M8 18h13', 'M3 6h.01', 'M3 12h.01', 'M3 18h.01'], link: ['M9 17H7A5 5 0 0 1 7 7h2', 'M15 7h2a5 5 0 1 1 0 10h-2', 'M8 12h8'],
		search: ['m21 21-4.340-4.340', 'M19 11a8 8 0 1 1-16 0 8 8 0 0 1 16 0Z'], globe: ['M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Z', 'M12 2a14.500 14.500 0 0 0 0 20 14.500 14.500 0 0 0 0-20', 'M2 12h20'], filter: ['M3 6h18', 'M7 12h10', 'M10 18h4'], clock: ['M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Z', 'M12 6v6l4 2'], house: ['M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8', 'M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z'],
		grip: ['m9 7-5 5 5 5', 'm15 7 5 5-5 5'], rise: ['m5 12 7-7 7 7', 'M12 19V5'], overpaid: ['M12 17V3', 'm6 11 6 6 6-6', 'M19 21H5'], flag: ['M4 22V4a1 1 0 0 1 .4-.8A6 6 0 0 1 8 2c3 0 5 2 7.333 2q2 0 3.067-.8A1 1 0 0 1 20 4v10a1 1 0 0 1-.4.8A6 6 0 0 1 16 16c-3 0-5-2-8-2a6 6 0 0 0-4 1.528']
	};
	A.icon = function (name, cls) { return sv('svg', { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true', 'class': 'i-ic ' + (cls || '') }, IC[name].map(function (d) { return sv('path', { d: d }); })); };
	/* words into a node: while amounts are hidden every amount and share in them goes behind the app's own mask */
	var MONEY = /([₹£$€][\d,.]+(?: Cr|k)?|\d+(?:\.\d+)?%)/;
	A.dots = function (t) { return String(t).replace(/ · /g, '\u00a0· ').replace(/\b(Mon|Tue|Wed|Thu|Fri|Sat|Sun) (?=\d)/g, '$1\u00a0').replace(/(\d) (?=(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\b)/g, '$1\u00a0'); };
	A.words = function (n, t) {
		A.dots(t).split(MONEY).forEach(function (w, i) {
			if (i % 2 && A.hidden) { var m = document.createElement('span'); m.className = 'mp-mask'; m.dataset.ccy = w[0] === '₹' ? 'INR' : w[0] === '£' ? 'GBP' : 'none'; n.appendChild(m); }
			else if (w) n.appendChild(document.createTextNode(w));
		}); return n;
	};
	A.plain = function (t) { return A.hidden ? String(t).replace(/[₹£$€][\d,.]+(?: Cr|k)?|\d+(?:\.\d+)?%/g, 'hidden') : String(t); };
	A.empty = function (n) { while (n && n.firstChild) n.firstChild.remove(); return n; };
	A.put = function (n, t) { return A.words(A.empty(n), t); };
	A.el = function (tag, cls, kids, at) {
		var n = document.createElement(tag); if (cls) n.className = cls;
		[].concat(kids == null ? [] : kids).forEach(function (k) { if (typeof k === 'string') A.words(n, k); else if (k) n.appendChild(k); });
		Object.keys(at || {}).forEach(function (k) { if (k === 'css') n.style.cssText = at.css; else if (k === 'go') n.addEventListener('click', at.go); else if (at[k] != null) n.setAttribute(k, at[k]); });
		return n;
	};
	var el = A.el;
	A.host = function (name) { return document.querySelector('[data-host="' + name + '"]'); };
	/* the header's own Hide amounts, wherever the header is; go draws the page again */
	A.eye = function (go) { hides.push(go); };
	var eye = document.querySelector('[data-testid="mp.head.hide"]') || (inside && inside.shadowRoot && inside.shadowRoot.querySelector('[aria-label="Hide amounts"]'));
	if (eye) eye.addEventListener('click', function () { A.hidden = !A.hidden; eye.setAttribute('aria-pressed', A.hidden); K.stop(); hides.forEach(function (go) { go(); }); });
	/* the page's own heading, too */
	Array.prototype.forEach.call(document.querySelectorAll('.mp-pagehead h1, .mp-pagehead p'), function (h) { Array.prototype.forEach.call(h.childNodes, function (n) { if (n.nodeType === 3) n.textContent = A.dots(n.textContent); }); });
	function calm() { document.documentElement.classList.toggle('i-calm', K.reduced()); } addEventListener('hashchange', calm); calm();

	/* ================= the drawing =================
	   An island is drawn in units: 0,0 is the middle of its turf, y up is negative; the turf is 208 wide and the ring its chain
	   hangs from is at 0,HOOK. Shades: i0 deep, i1 the kind's own colour, i2, i3, i4 paper; w = a window that is lit at night. */
	var HOOK = 74, VB = [-112, -146, 224, 226], G;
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
	/* A.chain(n, pitch) -> an svg whose 0,0 is the top of the stone; link i (0 is the one at the stone) goes up from there. .links[i] */
	A.chain = function (n, pitch, o) {
		o = o || {}; var w = pitch * (o.wide || 1.05), s = sv('svg', { 'class': 'i-chain', width: 1, height: 1, 'aria-hidden': 'true' }); s.links = [];
		for (var i = 0; i < n; i++) {
			var y = -(i + 0.5) * pitch, h = pitch * 1.52, g = sv('g', { 'class': 'ln' });
			g.appendChild(i % 2 ? sv('rect', { 'class': 'edge', x: -w * 0.17, y: y - h / 2, width: w * 0.34, height: h, rx: w * 0.17 }) : sv('rect', { 'class': 'face', x: -w / 2, y: y - h / 2, width: w, height: h, rx: w / 2, 'stroke-width': w * 0.29 }));
			g.style.transformOrigin = '0 ' + y + 'px'; s.links.push(g);
		}
		s.links.forEach(function (g, i) { if (i % 2) s.appendChild(g); }); s.links.forEach(function (g, i) { if (!(i % 2)) s.appendChild(g); }); s.pitch = pitch; return s;
	};

	/* what comes loose falls: faster the further it has to go, one small bounce, then it lies there. a and b are {x, y, r}; b is where it is drawn at rest */
	A.G = 'cubic-bezier(0.45, 0, 0.85, 0.55)';
	A.tof = function (y) { return 110 + 17 * Math.sqrt(Math.abs(y)); };
	A.at = function (q) { return 'translate(' + q.x.toFixed(1) + 'px,' + q.y.toFixed(1) + 'px) rotate(' + (q.r || 0) + 'deg) scale(' + (q.s || 1) + ')'; };
	A.fall = function (n, a, b, delay) {
		var t = A.tof(b.y - a.y), up = Math.min(7, Math.abs(b.y - a.y) * 0.07), all = t + 150, at = function (q, dy) { return A.at({ x: q.x, y: q.y - (dy || 0), r: q.r, s: q.s }); };
		return K.play(n, [{ transform: at(a), easing: A.G }, { transform: at(b), offset: t / all, easing: 'cubic-bezier(0.2, 0.7, 0.6, 1)' }, { transform: at(b, up), offset: (t + 70) / all, easing: 'cubic-bezier(0.5, 0, 0.9, 0.6)' }, { transform: at(b) }], all, { delay: delay || 0, easing: 'linear' });
	};
	/* the page is drawn, then its arrival plays: once the type is in, or a tenth of a second later without it */
	A.ready = function (go) { var done = false, run = function () { if (!done) { done = true; go(); } }; if (!document.fonts || document.fonts.status === 'loaded') return run(); document.fonts.ready.then(run); setTimeout(run, 100); };

	/* ---- clouds: a flat foot, a heaped head ---- */
	var CL = ['M4 40 Q-4 26 14 24 Q14 8 34 10 Q44 -6 64 4 Q84 -4 92 14 Q112 12 112 28 Q126 30 120 40Z', 'M2 30 Q0 16 18 17 Q22 2 42 7 Q58 -2 68 10 Q88 6 90 20 Q104 20 100 30Z', 'M2 22 Q2 10 18 12 Q28 0 44 7 Q60 2 64 13 Q78 12 76 22Z'];
	var SH = ['M4 40 Q0 32 8 28 Q20 34 34 29 Q50 36 66 28 Q86 35 100 28 Q114 32 120 40Z', 'M2 30 Q1 23 9 21 Q22 27 38 21 Q56 28 70 21 Q86 27 101 26 L100 30Z', 'M2 22 Q3 16 12 17 Q28 21 42 16 Q58 21 76 18Z'];
	A.cloud = function (i, w) { var W = [122, 104, 80][i % 3], H = [41, 31, 23][i % 3], s = sv('svg', { 'class': 'i-cloud', viewBox: '-2 -4 ' + W + ' ' + (H + 4), width: w, height: w * (H + 4) / W, 'aria-hidden': 'true' }); s.appendChild(sv('path', { 'class': 'cl', d: CL[i % 3] })); s.appendChild(sv('path', { 'class': 'cs', d: SH[i % 3] })); return s; };
	/* the night, seen only in the dark theme: a new moon and a few stars; they say nothing */
	A.night = function (w, h, mx, my) { var s = sv('svg', { 'class': 'i-night', width: w, height: h, 'aria-hidden': 'true' }), r = rnd(11); s.appendChild(sv('path', { d: 'M' + mx + ' ' + my + 'a19 19 0 1 0 17 27a15 15 0 0 1 -17 -27Z' })); for (var i = 0; i < Math.round(w / 34); i++) s.appendChild(sv('circle', { cx: r(8, w - 8), cy: r(6, h * 0.62), r: r(0.7, 1.5) })); return s; };
	/* a ground: rolling, its top edge at y = lift from the top of the svg */
	A.land = function (w, h, cls, bend) { var s = sv('svg', { 'class': 'i-land ' + (cls || ''), width: w, height: h + 14, viewBox: '0 0 ' + w + ' ' + (h + 14), 'aria-hidden': 'true' }), b = bend || 1; s.appendChild(sv('path', { d: 'M0 ' + (8 + 4 * b) + ' C' + w * 0.18 + ' ' + (8 - 7 * b) + ' ' + w * 0.36 + ' ' + (8 + 6 * b) + ' ' + w * 0.55 + ' 8 S' + w * 0.86 + ' ' + (8 - 7 * b) + ' ' + w + ' ' + (8 + 2 * b) + ' V' + (h + 14) + ' H0Z' })); return s; };

	/* ---- the pop-up: from the bottom on a phone, in the middle on a laptop; Esc, the cross and the ground close it ---- */
	var dlg = null, from = null, box = null, fly = null, last = null, out = null;
	document.addEventListener('click', function (e) { last = e.target.closest && e.target.closest('button, a, [data-row]'); }, true); document.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') last = document.activeElement; }, true);
	/* n as it is when it is only as big as what was pressed, there, and as itself: moved and clipped, so no word is ever squashed */
	A.grow = function (n, r, round) { var b = n.getBoundingClientRect(), y = Math.max(0, (b.height - r.height) / 2), x = Math.max(0, (b.width - r.width) / 2); return [{ transform: 'translate(' + (r.left + r.width / 2 - b.left - b.width / 2) + 'px,' + (r.top + r.height / 2 - b.top - b.height / 2) + 'px)', clipPath: 'inset(' + y + 'px ' + x + 'px round 14px)' }, { transform: 'none', clipPath: 'inset(-1px round ' + (round || 24) + 'px)' }]; };
	/* the picture that was pressed becomes the picture of what opens: a copy goes from one to the other, over everything */
	function travel(a, node, back) {
		if (!a || !a.width || K.reduced() || !node) return Promise.resolve(); var b = node.getBoundingClientRect(), c = node.cloneNode(true), at = function (r) { return 'translate(' + r.left + 'px,' + r.top + 'px) scale(' + r.width / b.width + ')'; };
		c.classList.add('k-over'); c.style.cssText = 'transform-origin:0 0;margin:0;max-width:none;width:' + b.width + 'px;height:' + b.height + 'px'; dlg.appendChild(c); node.style.visibility = 'hidden';
		return K.play(c, back ? [{ transform: at(b) }, { transform: at(a) }] : [{ transform: at(a) }, { transform: at(b) }], back ? 260 : 360, { easing: back ? K.ease.smooth : K.ease.sheet, fill: 'both' }).then(function () { c.remove(); if (!back) node.style.visibility = ''; });
	}
	/* o: sub, tone and pic (its head wears the kind's colour and carries the island), big and alt (the figure in that head), fly (the picture pressed), clear, focus, over */
	A.sheet = function (title, body, o) {
		o = o || {}; if (!dlg) {
			dlg = el('dialog', 'i-dlg mp', null, { 'aria-labelledby': 'i-dt' }); box = el('div', 'box'); dlg.appendChild(box); document.body.appendChild(dlg);
			dlg.addEventListener('cancel', function (e) { e.preventDefault(); A.shut(); }); dlg.addEventListener('click', function (e) { if (e.target === dlg) A.shut(); });
			dlg.addEventListener('close', function () { var f = from; from = null; if (dlg.over) { var go = dlg.over; dlg.over = null; go(); } if (f && f.isConnected) f.focus({ preventScroll: true }); });
		}
		var was = o.fly && o.fly.getBoundingClientRect(), first = !dlg.open; if (first) out = last && last.isConnected && !dlg.contains(last) ? last : null; var pic = o.pic ? A.isle(o.pic, { w: 158, tone: o.tone }) : o.art || null; fly = o.fly || null; if (pic) pic.classList.add('dl-p');
		if (!dlg.open) from = document.activeElement; dlg.over = o.over || null; dlg.classList.toggle('clear', !!o.clear);
		A.empty(box).appendChild(el('div', 'dl-h' + (o.tone ? ' i-field on-k i-k ' + o.tone : ''), [el('div', 'tt', [el('h2', 'mp-t3', title, { id: 'i-dt' }), o.sub ? el('p', 'mp-foot', o.sub) : null, o.big ? el('p', 'dl-n', [el('b', '', o.big), o.alt ? el('span', 'mp-sub', o.alt) : null]) : null]), pic, el('button', 'i-icb', A.icon('x'), { type: 'button', 'aria-label': 'Close', go: A.shut })])); box.appendChild(el('div', 'dl-b', body, { tabindex: '-1' }));
		if (first) { dlg.showModal(); if (A.low()) K.play(box, [{ transform: 'translateY(100%)' }, { transform: 'none' }], 340, { easing: K.ease.sheet }); else { var r0 = out && out.getBoundingClientRect(); K.play(box, r0 && r0.width ? A.grow(box, r0) : [{ transform: 'translateY(18px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 320, { easing: K.ease.sheet }); } }
		if (was && pic) { var t = box.getAnimations(); t.forEach(function (x) { x.pause(); }); var now = box.style.transform; t.forEach(function (x) { x.currentTime = x.effect.getComputedTiming().endTime; }); box.style.transform = now; travel(was, pic); t.forEach(function (x) { x.currentTime = 0; x.play(); }); }
		var f = o.focus || K.$('button', dlg); f.focus({ preventScroll: true }); if (f.select) f.select(); return dlg;
	};
	A.shut = function () {
		if (!dlg || !dlg.open) return; var low = A.low(), over = function () { if (dlg.open) dlg.close(); }, pic = K.$('.dl-p', box); if (K.reduced()) return over();
		if (fly && fly.isConnected && pic) travel(fly.getBoundingClientRect(), pic, true);
		var r0 = !low && out && out.isConnected ? out.getBoundingClientRect() : null, seen = r0 && r0.width && r0.bottom > 0 && r0.top < innerHeight;
		K.play(box, low ? [{ transform: 'none' }, { transform: 'translateY(100%)' }] : seen ? A.grow(box, r0).reverse() : [{ opacity: 1 }, { opacity: 0 }], low || seen ? 240 : 200, { easing: seen ? K.ease.sheet : K.ease.out, fill: 'forwards' }).then(function () { over(); box.getAnimations().forEach(function (a) { a.cancel(); }); K.$$('.k-over', dlg).forEach(function (n) { n.remove(); }); });
	};
	A.shutNow = function () { if (dlg && dlg.open) dlg.close(); };

	/* ---- the parts of a card ---- */
	A.head = function (title, aside) { return el('div', 'i-head', [el('h2', 'mp-hl', title), aside ? (typeof aside === 'string' ? el('span', 'mp-foot mp-ink2', aside) : aside) : null]); };
	A.more = function (label, go) { return el('button', 'i-more', [label, A.icon('right')], { type: 'button', go: go }); };
	/* a leaf off the calendar: '5 Dec' in the kind's colour */
	A.leaf = function (day, month, tone) { return el('span', 'i-leaf i-k ' + (tone || ''), [el('b', '', month), el('i', '', day)], { 'aria-hidden': 'true' }); };
	A.MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
	A.month = function (iso) { var p = iso.split('-'); return A.MONTHS[p[1] - 1] + ' ' + p[0]; };
	A.count = function (iso) { var p = iso.split('-'); return p[0] * 12 + +p[1]; };

	/* ================= the islands =================
	   Units: 0,0 is the middle of an island's top, which is 210 wide; y up is negative. One rule for every picture on both pages:
	   the thing's own area is its amount. A.isle works out how wide an island must be for its whole face (top and rock) to be k square pixels a pound. */
	var TOP = 20, BASE = [[[-105, 1], [-97, 15], [-83, 20], [-74, 34], [-57, 39], [-47, 52], [-30, 56], [-18, 67], [0, 74]], [[105, 1], [99, 13], [85, 21], [71, 31], [59, 42], [42, 48], [31, 59], [15, 66], [0, 74]]];
	var CUT = { property: [84, 5], pensions: [96, 12], investments: [72, 23], deposits: [82, 34], cash: [64, 47] }, outline = {};
	function edge(kind) {
		if (outline[kind]) return outline[kind]; var c = CUT[kind] || CUT.property, q = c[0] / 74, r = rnd(c[1]);
		return (outline[kind] = BASE.map(function (s) { return s.map(function (p, i) { return i === 0 ? p : i === s.length - 1 ? [0, c[0]] : [p[0] + r(-4, 4), p[1] * q + r(-3, 3)]; }); }));
	}
	/* the area of an island's face in square units: its rock and the half of its top that shows above the rim */
	A.face = function (kind) { var e = edge(kind), p = e[0].concat(e[1].slice().reverse()), a = 0; p.forEach(function (q, i) { var n = p[(i + 1) % p.length]; a += q[0] * n[1] - n[0] * q[1]; }); return Math.abs(a) / 2 + Math.PI / 2 * 105 * TOP; };
	/* how wide the top of an island worth `amount` is, at k square pixels a pound */
	A.wide = function (kind, amount, k) { return 210 * Math.sqrt(k * Math.max(0, amount) / A.face(kind)); };
	A.root = function (kind) { return (CUT[kind] || CUT.property)[0]; };
	/* how far down the rock is at x, for what hangs from its shoulder */
	A.under = function (kind, x) { var s = edge(kind)[x < 0 ? 0 : 1]; for (var i = 1; i < s.length; i++) if (Math.abs(s[i][0]) <= Math.abs(x)) { var a = s[i - 1], b = s[i], t = (Math.abs(x) - Math.abs(a[0])) / ((Math.abs(b[0]) - Math.abs(a[0])) || 1); return a[1] + (b[1] - a[1]) * t; } return 0; };
	function at(p) { return p[0].toFixed(1) + ' ' + p[1].toFixed(1); }
	function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; }
	/* the rock, cut in facets. It is drawn twice, lit from the left and lit from the right, and the page's hour (--p) says how much of each shows */
	function rock(kind) {
		var e = edge(kind), L = e[0], Q = e[1], D = A.root(kind), r = rnd((CUT[kind] || CUT.property)[1] + 3), n = L.length, c = [4, D * 0.2];
		P('i1', 'M' + L.map(at).join('L') + 'L' + Q.slice().reverse().map(at).join('L') + 'Z');
		var inL = L.map(function (p, i) { return mix(p, c, i === 0 ? 0.3 : 0.34 + r(-0.05, 0.08)); }), inQ = Q.map(function (p, i) { return mix(p, c, i === 0 ? 0.3 : 0.34 + r(-0.05, 0.08)); });
		var side1 = function (S, N, lit) { for (var i = 0; i < n - 1; i++) { var f = lit ? (i % 3 === 0 ? 'i2' : i % 3 === 1 ? 'ib' : 'i1') : (i % 2 ? 'i0' : 'ia'); P(f, 'M' + at(S[i]) + 'L' + at(S[i + 1]) + 'L' + at(N[i + 1]) + 'L' + at(N[i]) + 'Z'); } };
		var heart = function (S, f) { P(f, 'M' + at([c[0], 4]) + 'L' + at(S[0]) + 'L' + S.slice(1).map(at).join('L') + 'L' + at([c[0] + r(-6, 6), D * 0.5]) + 'Z'); };
		into({ 'class': 'lA' }, function () { side1(L, inL, true); heart(inQ, 'ia'); side1(Q, inQ, false); });
		into({ 'class': 'lB' }, function () { heart(inL, 'ia'); side1(L, inL, false); side1(Q, inQ, true); });
		P('l0', 'M-62 20l9 8l-3 12l11 9M-22 24l5 13l-8 9l6 14M-86 15l8 7M26 26l-4 12l7 10M58 22l-6 10', 1);
		P('l0', 'M-90 16q-6 13 0 24M-60 ' + D * 0.5 + 'q-4 11 2 20M74 ' + D * 0.36 + 'q6 11 -1 21M92 15q4 9 0 17M20 ' + D * 0.78 + 'q4 9 0 17M-22 ' + D * 0.82 + 'q-3 7 1 14', 1.1);
		into({ 'class': 'peb' }, function () { P('ib', 'M-73 ' + D * 0.8 + 'l8 -3l4 6l-7 5Z'); P('i0', 'M58 ' + D * 0.88 + 'l7 -4l5 5l-4 6l-7 -2Z'); P('i1', 'M-36 ' + D * 1.0 + 'l5 -2l2 4l-5 2Z'); P('ia', 'M31 ' + D * 1.04 + 'l4 -2l3 4l-5 2Z'); });
	}
	function lawn(kind) {
		P('i3', 'M-105 1 C-104 -13 -58 -20 0 -20 C58 -20 104 -13 105 1 C104 11 66 21 0 21 C-66 21 -104 11 -105 1Z');
		var x = [101, 92, 84, 73, 62, 52, 40, 29, 17, 6, -6, -18, -28, -41, -51, -63, -73, -84, -93, -101], out = 'M-105 1 C-104 11 -66 21 0 21 C66 21 104 11 105 1';
		x.forEach(function (a, i) { var y = 21 * Math.sqrt(Math.max(0, 1 - a * a / 11200)) + (i % 2 ? 11 : 4); out += 'L' + a + ' ' + y.toFixed(1); }); P('i2', out + 'Z');
		if (kind === 'property') { P('i4', 'M-22 6 Q0 10 18 15 L30 20 L6 21 Q-10 13 -30 9Z'); P('l1', 'M-94 2l2 -5l2 5M-60 12l2 -5l2 5M66 12l2 -5l2 5M94 4l2 -5l2 5', 1.1); }
		if (kind === 'investments') P('l2', 'M-86 -6Q0 -17 86 -6M-97 2Q0 -9 97 2M-88 10Q0 1 88 10M-60 17Q0 10 60 17', 1.4);
		if (kind === 'pensions') P('i2', 'M-60 -14q20 -5 44 -4q-10 5 -26 6zM40 14q22 -2 36 -7q-6 9 -30 10z');
	}
	/* ---- what stands on them ---- */
	/* its own size in units, and the area it covers, so that the area drawn is the amount whichever drawing it wears */
	var SIZE = { house: [134, 108, 9800], flats: [106, 138, 11200], arches: [116, 98, 9400], scaffold: [120, 140, 9000], bungalow: [104, 66, 4700], tower: [40, 122, 2900], hedge: [30, 40, 1080], jar: [20, 26, 400], boat: [44, 46, 900] };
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
		if (o.up && o.share < 1) { var hh = h * (1 - o.share), id = 'h' + (hedge.n = (hedge.n || 0) + 1), cp = sv('clipPath', { id: id }); cp.appendChild(sv('rect', { x: -w / 2, y: y0, width: w, height: h, rx: rr })); G.appendChild(cp); var g = sv('g', { 'clip-path': 'url(#' + id + ')' }); g.appendChild(sv('rect', { 'class': 'rose', x: -w / 2, y: y0, width: w, height: hh })); g.appendChild(sv('path', { 'class': 'rose2', d: 'M' + -w / 2 + ' ' + y0 + 'h' + w * 0.42 + 'v' + hh + 'h' + -w * 0.42 + 'Z' })); G.appendChild(g); }
		P('sd', 'M' + (w / 2 - 9) + ' ' + y0 + 'q9 1 9 ' + rr + 'V' + (-6 - rr) + 'q0 ' + rr + ' -9 ' + rr + 'q3 -' + h / 2 + ' 0 -' + h + 'Z');
		if (!o.known) P('l1', 'M-11 -15l9 -9M-11 -26l12 -12M-3 -10l14 -14M6 -9l6 -6', 1.6); else P('l2', 'M-9 -13l4 -2M-7 -20l4 -2M2 -15l4 -2', 1.3);
	}
	/* a sealed jar: it fills as its term goes by; a lock while it cannot be opened, a leaf with its day when it can */
	function jar(o) {
		var id = 'j' + (jar.n = (jar.n || 0) + 1), body = 'M-5.500 -20 C-12 -17 -12 -5 -6.500 0 H6.500 C12 -5 12 -17 5.500 -20Z', cp = sv('clipPath', { id: id }); cp.appendChild(sv('path', { d: body })); G.appendChild(cp);
		P('i2', body); if (o.gone != null) { var g = sv('g', { 'clip-path': 'url(#' + id + ')' }); g.appendChild(sv('rect', { 'class': 'i1', x: -12, y: -20 * o.gone, width: 24, height: 21 })); g.appendChild(sv('rect', { 'class': 'i4', x: -12, y: -20 * o.gone - 0.6, width: 24, height: 1.3 })); G.appendChild(g); }
		P('sd', 'M3 -20 C9 -17 9 -5 4 0 H6.500 C12 -5 12 -17 5.500 -20Z'); P('i4', 'M-7 -20 q-1 -5 2 -6 q5 -2 10 0 q3 1 2 6 q-7 2 -14 0Z'); P('l0', 'M-6.300 -21.500q6 1.800 12.600 0', 1.4);
		if (o.lock) { R('i0', -4, -12, 8, 6.500, 1.300); P('l0', 'M-2.300 -12v-2.200q0 -2.300 2.300 -2.300t2.300 2.300v2.200', 1.4); O('i4', 0, -8.900, 1); }
	}
	/* a small boat at its mooring */
	function boat() {
		P('l0', 'M0 -6V-44', 1.6); P('i4', 'M1.500 -42 Q17 -28 17 -10 H1.500Z'); P('i3', 'M-1.500 -37 Q-13 -24 -14 -10 H-1.500Z'); P('sd', 'M8 -34 Q17 -24 17 -10 H10 Q12 -24 8 -34Z'); P('i1', 'M0 -44l9 2.500l-9 3Z');
		P('i1', 'M-21 -7 H22 Q19 3 11 4 H-12 Q-19 2 -21 -7Z'); P('i0', 'M9 -7 H22 Q19 3 11 4 H5 Q10 -1 9 -7Z'); P('i4', 'M-21 -8.500H22v2.500H-21Z');
	}
	/* one record as a thing: which drawing, how big (s, against its own size), what it says about itself */
	function thing(r, kind, i) {
		var p = r.pic || {}, t = r.tags || {};
		if (kind === 'property') return { d: p.kind === 'floors' ? 'scaffold' : /home|house/i.test(r.name) ? 'house' : /flat/i.test(r.name) ? (i % 2 ? 'arches' : 'flats') : 'bungalow' };
		if (kind === 'pensions') return { d: 'tower' }; if (kind === 'cash') return { d: 'boat', go: boat };
		if (kind === 'investments') return { d: 'hedge', go: function () { hedge({ known: p.kind === 'block', share: p.share, up: p.up, gone: p.kind === 'block' && !p.up, left: p.share, r: [9, 14, 5][i % 3] }); } };
		return { d: 'jar', go: function () { jar({ gone: p.kind === 'steps' ? p.share : null, lock: t.liquidity === 'locked_in' }); } };
	}
	A.worth = function (r) { return A.hidden ? 1 : +((r.alt || r.fig).amount); };
	/* the steps a deposit's day puts it on, the soonest lowest */
	A.steps = function (rows, now) {
		var y0 = +now.slice(0, 4), bag = [[], [], [], [], [], []], span = [[], [], [], [], [], []]; rows.forEach(function (r) { var y = r.when ? +r.when.slice(0, 4) : null, i = y == null ? 5 : y <= y0 ? 0 : y === y0 + 1 ? 1 : y === y0 + 2 ? 2 : y <= y0 + 5 ? 3 : 4; bag[i].push(r); if (y) span[i].push(y); });
		return bag.map(function (b, i) { var s = span[i], a = Math.min.apply(null, s), z = Math.max.apply(null, s); return { rows: b, label: i === 5 ? 'No date' : i === 0 ? 'This month' : a === z ? String(a) : a + ' to ' + z }; }).filter(function (b) { return b.rows.length; });
	};
	/* puts a row of things side by side, the biggest in the middle, inside half a width */
	function row(list, half, gap) {
		var s = list.slice().sort(function (a, b) { return b.w - a.w; }), o = []; s.forEach(function (x, i) { if (i % 2) o.push(x); else o.unshift(x); }); var sum = o.reduce(function (a, x) { return a + x.w; }, 0), g = Math.min(gap, o.length > 1 ? (half * 2 - sum) / (o.length - 1) : 0), x = -(sum + g * (o.length - 1)) / 2;
		o.forEach(function (q) { q.x = x + q.w / 2; x += q.w + g; });
	}
	/* A.isle(kind, {w, recs, max, now}) -> a node made of planes that stand one behind another. .things[id] = {x, y, w, h, g} in px from the middle of its top */
	A.isle = function (kind, o) {
		var node = el('div', 'isle i-k ' + A.TONE[kind] + ' is-' + kind), u = o.w / 210, recs = (o.recs || []).filter(function (r) { return A.worth(r) > 0 || kind === 'investments'; }).sort(function (a, b) { return A.worth(b) - A.worth(a); }).slice(0, o.max || 99), T = (node.things = {}), was = G; node.u = u; node.kind = kind;
		function plane(z, go, cls) { var s = sv('svg', { width: 1, height: 1, 'aria-hidden': 'true' }), g = sv('g', { transform: 'scale(' + u.toFixed(4) + ')' }), d = el('div', 'pl ' + (cls || ''), s, { css: 'transform:translateZ(' + (z * Math.min(u, 2.2)).toFixed(1) + 'px)' }); s.appendChild(g); G = g; go(g); G = was; node.appendChild(d); return d; }
		function stand(x) { var g = into({ 'class': 'thing', transform: 'translate(' + x.x.toFixed(1) + ' ' + x.y.toFixed(1) + ') scale(' + x.s.toFixed(3) + ')' }, x.go || THINGS[x.d]); T[x.r.id] = { g: g, x: x.x * u, y: x.y * u, w: SIZE[x.d][0] * x.s * u, h: SIZE[x.d][1] * x.s * u, r: x.r, at: G }; }
		/* everything of one kind to one scale: the largest is `big` times its own size */
		function sized(big) { var top = recs.length ? A.worth(recs[0]) : 1, all = recs.map(function (r, i) { var t = thing(r, kind, i); t.r = r; return t; }), a0 = all.length ? SIZE[all[0].d][2] : 1; all.forEach(function (t) { t.s = big * Math.sqrt(A.worth(t.r) / top * a0 / SIZE[t.d][2]); if (kind === 'investments' && !A.worth(t.r)) t.s = big * Math.sqrt(A.lost(t.r) / top); t.w = SIZE[t.d][0] * t.s; }); return all; }
		if (kind === 'property') {
			var P0 = sized(recs.length === 1 ? 0.98 : 0.84), slot = [[-18, 6, 1], [66, -7, 0], [-83, -5, 0], [60, 11, 2], [91, 3, 1], [-58, 13, 2], [20, -12, 0]]; if (A.hidden) { P0.forEach(function (t) { t.s *= 0.5; }); slot = [[-52, 6, 1], [0, -8, 0], [52, 4, 1], [-10, 13, 2], [84, -2, 0]]; }
			P0 = P0.slice(0, slot.length); P0.forEach(function (t, i) { t.x = slot[i][0]; t.y = slot[i][1]; t.z = slot[i][2]; });
			plane(0, function () { rock(kind); lawn(kind); }, 'base'); [[-16, 0], [0, 1], [20, 2]].forEach(function (l) { plane(l[0], function () { P0.forEach(function (t) { if (t.z === l[1]) stand(t); }); }); });
		} else if (kind === 'pensions') {
			var T0 = sized(0.94), sl = [[-34, -3, 1], [24, -8, 0], [68, 3, 1], [-80, 2, 1], [0, 13, 2], [92, -2, 0], [-58, 13, 2]]; T0 = T0.slice(0, 7); T0.forEach(function (t, i) { t.x = sl[i][0]; t.y = sl[i][1]; t.z = sl[i][2]; });
			plane(0, function () { rock(kind); lawn(kind); }, 'base'); [[-14, 0], [0, 1], [18, 2]].forEach(function (l) { plane(l[0], function () { T0.forEach(function (t) { if (t.z === l[1]) { if (t === T0[0]) into({ 'class': 'beam' }, function () { P('bm', 'M' + (t.x - 4) + ' ' + (t.y - 98 * t.s) + 'L' + (t.x - 150) + ' ' + (t.y - 128 * t.s) + 'V' + (t.y - 62 * t.s) + 'Z'); }); stand(t); } }); }); });
		} else if (kind === 'investments') {
			var H = sized(1), rows3 = [[], [], []], sum = [0, 0, 0], half = [84, 96, 82], many = H.length > 14; H.forEach(function (t, i) { var k = many ? (i < 3 ? i % 3 : sum[0] / half[0] <= sum[1] / half[1] && sum[0] / half[0] <= sum[2] / half[2] ? 0 : sum[1] / half[1] <= sum[2] / half[2] ? 1 : 2) : i % 2; if (many && i === 0) k = 0; rows3[k].push(t); sum[k] += t.w; });
			var fit = Math.min(1.5, Math.min.apply(null, sum.map(function (s, i) { return s ? half[i] * 2 * 0.86 / s : 9; }))); H.forEach(function (t) { t.s *= fit; t.w *= fit; });
			plane(0, function () { rock(kind); lawn(kind); }, 'base'); rows3.forEach(function (l, i) { row(l, half[i], 14); l.forEach(function (t) { t.y = [-9, 3, 14][i] + 3 * Math.pow(t.x / half[i], 2) * (i === 0 ? 1 : -1); }); plane([-16, 0, 18][i], function () { l.forEach(stand); }); });
		} else if (kind === 'deposits') {
			var J = sized(1), byId = {}, st = (node.steps = A.steps(recs, o.now || '2026-12-02')), n = st.length, HW = [103, 91, 79, 66, 53, 40], up = 15; J.forEach(function (t) { byId[t.r.id] = t; });
			var need = Math.min.apply(null, st.map(function (g, i) { return HW[i] * 2 * 0.84 / g.rows.reduce(function (a, r) { return a + byId[r.id].w; }, 0.01); }).concat(1.32)); J.forEach(function (t) { t.s *= need; t.w *= need; });
			plane(0, function () { rock(kind); lawn(kind); }, 'base');
			st.forEach(function (g, i) { g.up = -i * up + (n > 4 ? 4 : 0); g.y = g.up * u; g.half = HW[i] * u; });
			plane(2, function () { st.forEach(function (g, i) { var y = g.up, w = HW[i], ry = 19 * w / 103; if (i) { P(i % 2 ? 'i1' : 'ib', 'M' + -w + ' ' + y + 'C' + -w + ' ' + (y + ry * 0.9) + ' ' + -w * 0.6 + ' ' + (y + ry) + ' 0 ' + (y + ry) + 'S' + w + ' ' + (y + ry * 0.9) + ' ' + w + ' ' + y + 'v' + up * 0.86 + 'C' + w + ' ' + (y + up * 0.86 + ry * 0.9) + ' ' + w * 0.6 + ' ' + (y + up * 0.86 + ry) + ' 0 ' + (y + up * 0.86 + ry) + 'S' + -w + ' ' + (y + up * 0.86 + ry * 0.9) + ' ' + -w + ' ' + (y + up * 0.86) + 'Z'); O('i3', 0, y, w, ry); P('l2', 'M' + -w * 0.93 + ' ' + (y + ry * 0.34) + 'Q0 ' + (y + ry * 1.5) + ' ' + w * 0.93 + ' ' + (y + ry * 0.34), 1); } }); });
			st.slice().reverse().forEach(function (g, q) { var i = n - 1 - q, y = g.up, w = HW[i], ry = 19 * w / 103; plane(4 + q * 3, function () { var L2 = g.rows.map(function (r) { return byId[r.id]; }); row(L2, w * 0.86, 7); L2.forEach(function (t) { t.y = y + ry * 0.78 * Math.sqrt(Math.max(0.05, 1 - Math.pow(t.x / w, 2))) + (i === n - 1 ? -2 : 0); stand(t); }); }); });
		} else {
			var B = sized(1), r3 = [[], [], []], sm = [0, 0, 0], hf = [58, 76, 62]; B.forEach(function (t) { var k = sm.map(function (s, i) { return s / hf[i]; }), m = k.indexOf(Math.min.apply(null, k)); if (B.length < 6) m = 1; r3[m].push(t); sm[m] += t.w; }); var ft = Math.min(1.25, Math.min.apply(null, sm.map(function (s, i) { return s ? hf[i] * 2 * 0.86 / s : 9; }))); B.forEach(function (t) { t.s *= ft; t.w *= ft; });
			plane(0, function () { rock(kind); lawn(kind); O('i0', 0, 0.6, 91, 15.500); O('wa', 0, 2, 89, 14.500); P('wl', 'M-60 -3h22M-20 -7h30M34 -2h26M-44 8h28M8 11h32', 1.2); into({ 'class': 'fall' }, function () { P('wa', 'M-40 14 Q-36 22 -38 44 L-41 60 H-22 L-20 40 Q-20 24 -16 16Z'); P('wl', 'M-34 18q2 14 -1 38M-27 19q1 16 -2 36', 1.6); P('cl', 'M-54 66 q-2 -8 7 -8 q3 -7 12 -5 q8 -5 13 2 q9 0 9 8 q4 0 4 5Z'); }); }, 'base');
			r3.forEach(function (l, i) { row(l, hf[i], 12); l.forEach(function (t) { t.y = [-3, 6, 14][i]; }); plane([-10, 2, 16][i], function () { l.forEach(stand); }); });
			plane(12, function () { P('i4', 'M62 -5 L100 3 L98 8 L60 0Z'); P('l0', 'M66 -3v11M78 0v11M90 3v10', 2); });
		}
		return node;
	};
	/* a record's own thing, alone, `px` high at the most */
	A.glyph = function (kind, r, i, px) { var t = thing(r, kind, i), z = SIZE[t.d], f = Math.min(px / z[1], px * 1.3 / (z[0] * 1.2)), s = sv('svg', { width: Math.round(z[0] * f), height: px, viewBox: -z[0] / 2 + ' ' + -px / f * 0.94 + ' ' + z[0] + ' ' + px / f, 'aria-hidden': 'true', 'class': 'glyph' }), was = G; G = s; (t.go || THINGS[t.d])(); G = was; return s; };
	/* what went into a record that is worth nothing now: its ghost is drawn that big */
	A.lost = function (r) { var m = (r.moved || []).filter(function (x) { return x.way === 'in'; })[0]; return m ? +m.fig.amount : 1; };

	/* what is owed: a block of stone. Its face is w by h; it hangs from a ring or lies on the ground, and shrinks in place as it is paid */
	A.block = function (w, h, ring) {
		var s = sv('svg', { width: 1, height: 1, 'aria-hidden': 'true', 'class': 'blk' }), was = G, dx = Math.min(13, w * 0.13), dy = dx * 0.5, r = rnd(Math.round(w * 7) % 991), i, c = '', d = ''; G = s;
		P('i0', 'M' + w / 2 + ' 0l' + dx + ' ' + -dy + 'v' + h + 'l' + -dx + ' ' + dy + 'Z'); P('i2', 'M' + -w / 2 + ' 0l' + dx + ' ' + -dy + 'h' + w + 'l' + -dx + ' ' + dy + 'Z'); R('i1', -w / 2, 0, w, h);
		if (w > 26) { P('ib', 'M' + -w / 2 + ' 0h' + w * 0.1 + 'l' + -w * 0.05 + ' ' + h * 0.5 + 'l' + w * 0.03 + ' ' + h * 0.5 + 'h' + -w * 0.08 + 'Z'); for (i = 0; i < Math.round(w * h / 620); i++) d += 'M' + r(-w / 2 + 6, w / 2 - 12).toFixed(1) + ' ' + r(8, h - 6).toFixed(1) + 'l' + r(4, 7).toFixed(1) + ' ' + r(-3, -1).toFixed(1); P('l2', d, 1.3); }
		if (w > 60) { [0.24, 0.68].forEach(function (f) { c += 'M' + (-w / 2 + w * f).toFixed(1) + ' 1l' + r(-5, 5).toFixed(1) + ' ' + (h * 0.2).toFixed(1) + 'l' + r(-7, 7).toFixed(1) + ' ' + (h * 0.13).toFixed(1); }); P('l0', c, 1.3); }
		G = was; return s;
	};
	/* a chain that hangs from 0,0: .links[0] is the one at the stone */
	A.hang = function (n, pitch) { var c = A.chain(n, pitch, { wide: 1.02 }); c.style.top = n * pitch + 'px'; return c; };

	/* ================= the space =================
	   A stage looks at a world from P px away. A plane at depth z is made as much bigger as the distance makes it smaller, so with the view at rest
	   everything is on the glass at the size it was given: depth never carries an amount. Turn the view and near planes slide past far ones. */
	A.P = 1300;
	A.flat = function () { return location.hash.indexOf('flat') > 0 || !(window.CSS && CSS.supports && CSS.supports('transform-style', 'preserve-3d')); };
	A.space = function (stage, o) {
		o = o || {}; var W = {}, world = (W.node = el('div', 'world')), flat = A.flat(), rx = 0, ry = 0, tx = 0, ty = 0, raf = 0, down = null, max = o.max || 11; stage.classList.toggle('is-flat', flat); stage.appendChild(world);
		W.size = function (w, h) { W.w = w; W.h = h; W.ox = w * 0.5; W.oy = h * 0.46; stage.style.perspectiveOrigin = W.ox + 'px ' + W.oy + 'px'; world.style.transformOrigin = W.ox + 'px ' + W.oy + 'px -160px'; };
		W.at = function (x, y, z) { if (flat) return 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)'; var f = (A.P - z) / A.P; return 'translate3d(' + (W.ox + (x - W.ox) * f).toFixed(2) + 'px,' + (W.oy + (y - W.oy) * f).toFixed(2) + 'px,' + z + 'px) scale(' + f.toFixed(4) + ')'; };
		W.add = function (kids, x, y, z, cls) { var d = el('div', 'at ' + (cls || ''), kids, { css: 'transform:' + W.at(x, y, z) }); d.pos = [x, y, z]; world.appendChild(d); return d; };
		W.move = function (d, x, y, z) { d.pos = [x, y, z]; d.style.transform = W.at(x, y, z); };
		function tick() { rx += (tx - rx) * 0.14; ry += (ty - ry) * 0.14; if (Math.abs(tx - rx) + Math.abs(ty - ry) < 0.03) { rx = tx; ry = ty; raf = 0; } else raf = requestAnimationFrame(tick); world.style.transform = rx || ry ? 'rotateX(' + ry.toFixed(2) + 'deg) rotateY(' + rx.toFixed(2) + 'deg)' : ''; if (o.on) o.on(rx, ry); }
		W.turn = function (x, y) { if (flat || K.reduced()) return; tx = Math.max(-max, Math.min(max, x)); ty = Math.max(-4, Math.min(4, y)); if (!raf) raf = requestAnimationFrame(tick); };
		stage.addEventListener('pointerdown', function (e) { if (e.target.closest('[role=slider],.keep')) return; down = { x: e.clientX, y: e.clientY, id: e.pointerId, far: 0 }; });
		stage.addEventListener('pointermove', function (e) { var r = stage.getBoundingClientRect(); if (down) { var dx = e.clientX - down.x; down.far = Math.max(down.far, Math.abs(dx)); if (down.far > 6 && !down.held) { down.held = true; stage.classList.add('held'); try { stage.setPointerCapture(e.pointerId); } catch (x) { /* a made-up pointer */ } } if (down.held) W.turn(dx / r.width * 26, -(e.clientY - down.y) / r.height * 8); } else if (e.pointerType === 'mouse') W.turn(((e.clientX - r.left) / r.width - 0.5) * 8, -((e.clientY - r.top) / r.height - 0.5) * 3); });
		function up() { if (down && down.held) { stage.addEventListener('click', stop, true); setTimeout(function () { stage.removeEventListener('click', stop, true); }, 30); } down = null; stage.classList.remove('held'); W.turn(0, 0); } function stop(e) { e.stopPropagation(); e.preventDefault(); }
		['pointerup', 'pointercancel', 'pointerleave'].forEach(function (k) { stage.addEventListener(k, up); }); return W;
	};

	/* ---- figures ---- */
	A.TONE = { property: 'k-c1', pensions: 'k-c2', cash: 'k-c3', investments: 'k-c4', deposits: 'k-c5' };
	A.TONES = { c1: 'k-c1', c2: 'k-c2', c3: 'k-c3', c4: 'k-c4', c5: 'k-c5' };
	var SIGN = { GBP: '\u00a3', INR: '\u20b9', USD: '$', EUR: '\u20ac' };
	A.money = function (f) { if (!f) return ''; var n = Math.round(Math.abs(+f.amount)); return (+f.amount < 0 ? '\u2212' : '') + (SIGN[f.currency] || f.currency + ' ') + n.toLocaleString(f.currency === 'INR' ? 'en-IN' : 'en-GB') + (f.post || ''); };
	A.note = function (n) { return !n ? '' : typeof n === 'string' ? n : n.map(function (p) { return p.fig ? A.money(p.fig) : p.text; }).join(''); };
	/* a lit figure, as the app draws it: arrow, amount, words */
	A.lit = function (c, words, size) {
		if (!c) return null; var ar = sv('svg', { 'class': 'lit-ar', viewBox: '4 2.6 16 18.8', 'aria-hidden': 'true' }, [sv('path', { d: 'M12 19.8V4.6M5.6 11 12 4.6 18.4 11' })]);
		return el('span', 'lit ' + (c.way === 'down' ? 'down ' : '') + (c.good === false ? 'bad' : ''), [el('span', 'sr-only', (c.way === 'down' ? 'down ' : 'up ')), ar, el('span', 'lit-f', A.money(c.fig)), words ? el('span', 'lit-t', words) : null], { 'data-size': size || c.size });
	};
	/* the sky's own things */
	A.sky = function (W, w, h, clouds, stars) { clouds.forEach(function (c) { var k = A.cloud(c[2], c[3]); W.add(k, c[0] * w, c[1] * h, c[4], 'cloud'); }); if (stars) { var s = A.night(w * 1.24, h, w * 2, -90); s.style.left = -w * 0.12 + 'px'; W.add(s, 0, 0, -560, 'stars'); } };
	A.go = function (page, hash) { var dark = document.documentElement.classList.contains('t-dark'), f = location.hash; location.href = '2a-' + page + '-' + K.device + '.html#' + (dark ? 'dark' : 'light') + (f.indexOf('calm') > 0 ? ',calm' : '') + (f.indexOf('flat') > 0 ? ',flat' : '') + (hash ? ',' + hash : ''); };
})();
