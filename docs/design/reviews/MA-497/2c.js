/* MA-497, option 2c, The house in the sky: what both pages share. window.I holds it.
   The first half is the family's own hand, carried over from MA-496's 1b (its nodes, words, islands, rock, chains, stones, clouds and pop-up).
   The second half is this option's: I.house (the house cut open, in real depth), I.art (what stands in a room), I.ballast (what is owed).
*/
(function () {
	'use strict';
	var NS = 'http://www.w3.org/2000/svg', I = (window.I = { hidden: false }), inside = document.getElementById('device'), hides = [];
	I.low = function () { return innerWidth < 760; };
	I.sv = function (name, at, kids) { var n = document.createElementNS(NS, name); Object.keys(at || {}).forEach(function (k) { n.setAttribute(k, at[k]); }); (kids || []).forEach(function (k) { n.appendChild(k); }); return n; };
	var sv = I.sv;

	/* ---- words, icons, nodes ---- */
	var IC = {
		home: ['M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8', 'M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z'], clock: ['M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Z', 'M12 6v6l4 2'],
		sprout: ['M7 20h10', 'M10 20c5.500-2.500.8-6.400 3-10', 'M9.500 9.400c1.100.8 1.800 2.200 2.300 3.700-2 .4-3.500.4-4.800-.3-1.200-.6-2.300-1.900-3-4.200 2.800-.5 4.400 0 5.500.8z', 'M14.100 6a7 7 0 0 0-1.100 4c1.900-.1 3.300-.6 4.300-1.400 1-1 1.600-2.300 1.700-4.600-2.700.1-4 1-4.900 2z'],
		drawers: ['M3 3h18a1 1 0 0 1 1 1v3a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z', 'M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8', 'M10 12h4'], drop: ['M12 22a7 7 0 0 0 7-7c0-2-1-3.900-3-5.500s-3.500-4-4-6.500c-.5 2.500-2 4.900-4 6.500C6 11.100 5 13 5 15a7 7 0 0 0 7 7z'],
		lock: ['M5 11h14a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2z', 'M7 11V7a5 5 0 0 1 10 0v4'], shelf: ['M3 21V3', 'M21 21V3', 'M3 10h18', 'M3 18h18', 'M7 10V6h4v4', 'M13 18v-4h4v4'], search: ['m21 21-4.340-4.340', 'M19 11a8 8 0 1 1-16 0 8 8 0 0 1 16 0z'], wall: ['M3 3h18v18H3z', 'M3 9h18', 'M3 15h18', 'M12 3v6', 'M8 9v6', 'M16 9v6', 'M12 15v6'], turn: ['M21 12a9 9 0 1 1-9-9c2.520 0 4.930 1 6.740 2.740L21 8', 'M21 3v5h-5'],
		weight: ['M4 10h16l1 10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z', 'M12 10V3', 'M9.500 5.500 12 3l2.500 2.500'],
		right: ['m9 18 6-6-6-6'], left: ['m15 18-6-6 6-6'], down: ['m6 9 6 6 6-6'], x: ['M18 6 6 18', 'm6 6 12 12'], check: ['M20 6 9 17l-5-5'], up: ['m18 15-6-6-6 6'],
		pencil: ['M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z', 'm15 5 4 4'],
		update: ['M12 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7', 'M18.375 2.625a1 1 0 0 1 3 3l-9.013 9.014a2 2 0 0 1-.853.505l-2.873.84a.5.5 0 0 1-.62-.62l.84-2.873a2 2 0 0 1 .506-.852z'],
		info: ['M12 16v-4', 'M12 8h.01', 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Z'], done: ['M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Z', 'm9 12 2 2 4-4'],
		bell: ['M10.268 21a2 2 0 0 0 3.464 0', 'M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326'],
		calendar: ['M8 2v4', 'M16 2v4', 'M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z', 'M3 10h18'],
		clip: ['m16 6-8.414 8.586a2 2 0 0 0 2.829 2.829l8.414-8.586a4 4 0 1 0-5.657-5.657l-8.379 8.551a6 6 0 1 0 8.485 8.485l8.379-8.551'],
		today: ['M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.740L3 8', 'M3 3v5h5'], list: ['M8 6h13', 'M8 12h13', 'M8 18h13', 'M3 6h.01', 'M3 12h.01', 'M3 18h.01'], link: ['M9 17H7A5 5 0 0 1 7 7h2', 'M15 7h2a5 5 0 1 1 0 10h-2', 'M8 12h8'],
		grip: ['m9 7-5 5 5 5', 'm15 7 5 5-5 5'], rise: ['m5 12 7-7 7 7', 'M12 19V5'], overpaid: ['M12 17V3', 'm6 11 6 6 6-6', 'M19 21H5'], flag: ['M4 22V4a1 1 0 0 1 .4-.8A6 6 0 0 1 8 2c3 0 5 2 7.333 2q2 0 3.067-.8A1 1 0 0 1 20 4v10a1 1 0 0 1-.4.8A6 6 0 0 1 16 16c-3 0-5-2-8-2a6 6 0 0 0-4 1.528']
	};
	I.icon = function (name, cls) { return sv('svg', { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true', 'class': 'i-ic ' + (cls || '') }, IC[name].map(function (d) { return sv('path', { d: d }); })); };
	/* words into a node: while amounts are hidden every amount and share in them goes behind the app's own mask */
	var MONEY = /([₹£$€][\d,]+(?:\.\d+)?(?:k| Cr)?|\d+(?:\.\d+)?%)/;
	I.dots = function (t) { return String(t).replace(/ · /g, '\u00a0· ').replace(/\b(Mon|Tue|Wed|Thu|Fri|Sat|Sun) (?=\d)/g, '$1\u00a0').replace(/(\d) (?=(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\b)/g, '$1\u00a0'); };
	I.words = function (n, t) {
		I.dots(t).split(MONEY).forEach(function (w, i) {
			if (i % 2 && I.hidden) { var m = document.createElement('span'); m.className = 'mp-mask'; m.dataset.ccy = { '₹': 'INR', '£': 'GBP', '$': 'USD', '€': 'EUR' }[w[0]] || 'none'; n.appendChild(m); }
			else if (w) n.appendChild(document.createTextNode(w));
		}); return n;
	};
	I.plain = function (t) { return I.hidden ? String(t).replace(/[₹£$€][\d,]+(?:\.\d+)?(?:k| Cr)?|\d+(?:\.\d+)?%/g, 'hidden') : String(t); };
	I.empty = function (n) { while (n && n.firstChild) n.firstChild.remove(); return n; };
	I.put = function (n, t) { return I.words(I.empty(n), t); };
	I.el = function (tag, cls, kids, at) {
		var n = document.createElement(tag); if (cls) n.className = cls;
		[].concat(kids == null ? [] : kids).forEach(function (k) { if (typeof k === 'string') I.words(n, k); else if (k) n.appendChild(k); });
		Object.keys(at || {}).forEach(function (k) { if (k === 'css') n.style.cssText = at.css; else if (k === 'go') n.addEventListener('click', at.go); else if (at[k] != null) n.setAttribute(k, at[k]); });
		return n;
	};
	var el = I.el;
	I.host = function (name) { return document.querySelector('[data-host="' + name + '"]'); };
	/* the header's own Hide amounts, wherever the header is; go draws the page again */
	I.eye = function (go) { hides.push(go); };
	function still() { document.documentElement.classList.toggle('still', K.reduced()); } still(); window.addEventListener('hashchange', still);
	I.eye(function () { var s = I.host('status'); if (s) s.textContent = I.hidden ? 'Amounts are hidden.' : 'Amounts are shown.'; });
	var eye = document.querySelector('[data-testid="mp.head.hide"]') || (inside && inside.shadowRoot && inside.shadowRoot.querySelector('[aria-label="Hide amounts"]'));
	if (eye) eye.addEventListener('click', function () { I.hidden = !I.hidden; eye.setAttribute('aria-pressed', I.hidden); K.stop(); hides.forEach(function (go) { go(); }); });
	/* the page's own heading, too */
	Array.prototype.forEach.call(document.querySelectorAll('.mp-pagehead h1, .mp-pagehead p'), function (h) { Array.prototype.forEach.call(h.childNodes, function (n) { if (n.nodeType === 3) n.textContent = I.dots(n.textContent); }); });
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
	};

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
	/* I.isle('house', {w: 240, tone: 'k-c2', seed: 1}) -> an svg; its ring is at .hook(x, y) from its own top left */
	I.isle = function (what, o) {
		o = o || {}; var s = (o.w || 112) / VB[2], svg = sv('svg', { 'class': 'i-isle i-k ' + (o.tone || ''), viewBox: VB.join(' '), width: VB[2] * s, height: VB[3] * s, 'aria-hidden': 'true' }), names = Object.keys(THINGS);
		var was = G; G = svg; into({ 'class': 'rk' }, function () { rock((o.seed || 0) + names.indexOf(what) * 7 + 3); }); turf(); into({ 'class': 'th' }, function () { (THINGS[what] || THINGS.house)(); }); G = was;
		svg.hook = [-VB[0] * s, (HOOK + 5 - VB[1]) * s]; svg.up = (o.w || 112) / VB[2]; return svg;
	};
	I.tile = function (what, tone, w) { var s = I.isle(what, { w: w || 52, tone: tone }); return el('span', 'i-tile i-field on-k i-k ' + tone, s, { 'aria-hidden': 'true' }); };

	/* I.chain(n, pitch) -> an svg whose 0,0 is the top of the stone; link i (0 is the one at the stone) goes up from there. .links[i] */
	I.chain = function (n, pitch, o) {
		o = o || {}; var w = pitch * (o.wide || 1.05), s = sv('svg', { 'class': 'i-chain', width: 1, height: 1, 'aria-hidden': 'true' }); s.links = [];
		for (var i = 0; i < n; i++) {
			var y = -(i + 0.5) * pitch, h = pitch * 1.52, g = sv('g', { 'class': 'ln' });
			g.appendChild(i % 2 ? sv('rect', { 'class': 'edge', x: -w * 0.17, y: y - h / 2, width: w * 0.34, height: h, rx: w * 0.17 }) : sv('rect', { 'class': 'face', x: -w / 2, y: y - h / 2, width: w, height: h, rx: w / 2, 'stroke-width': w * 0.29 }));
			g.style.transformOrigin = '0 ' + y + 'px'; s.links.push(g);
		}
		s.links.forEach(function (g, i) { if (i % 2) s.appendChild(g); }); s.links.forEach(function (g, i) { if (!(i % 2)) s.appendChild(g); }); s.pitch = pitch; return s;
	};
	I.ready = function (go) { var done = false, run = function () { if (!done) { done = true; go(); } }; if (!document.fonts || document.fonts.status === 'loaded') return run(); document.fonts.ready.then(run); setTimeout(run, 100); };

	/* I.stone({left, of, scale, tone}) -> the block. The area of its face is `left`, at `scale` square pixels a pound. When the record knows
	   what was borrowed (`of`), the block is drawn that size in outline and what is repaid is gone from its top. .level(left) wears it down. */
	I.RATIO = 1.6;
	I.size = function (n, scale) { var h = Math.sqrt(n * scale / I.RATIO); return [h * I.RATIO, h]; };
	I.stone = function (o) {
		var whole = o.of || o.left, wh = I.size(whole, o.scale), w = wh[0], h = wh[1], dx = Math.min(14, w * 0.13), dy = dx * 0.55, now = h * o.left / whole, box = el('div', 'i-stone i-k ' + (o.tone || ''), null, { css: 'width:' + w + 'px;height:' + h + 'px' });
		var cut = el('div', 'cut', null, { css: 'left:0;top:' + (-dy - 6) + 'px;width:' + (w + dx) + 'px;height:' + (h + dy + 6) + 'px;clip-path:polygon(0 0,100% 0,100% ' + (h + 6) + 'px,' + w + 'px 100%,0 100%)' }), T = dy + 6, was = G;
		/* the broken top: ledges above and below the true height that cancel out, so the area of the face stays what is owed */
		var amp = o.of ? Math.min(o.rough == null ? 5 : o.rough, h * 0.1) : 0, r = rnd(Math.round(whole) % 997), pts = [[0, 0]], area = 0, i, x = 0, run;
		if (amp) { pts = []; while (x < w - 0.01) { run = Math.min(w - x, r(w * 0.05, w * 0.17)); if (w - x - run < w * 0.05) run = w - x; var y0 = r(-amp, amp); pts.push([x + (x ? Math.min(3, run / 4) : 0), y0]); pts.push([x + run, y0 + r(-amp, amp) * 0.3]); x += run; } } else pts.push([w, 0]);
		for (i = 1; i < pts.length; i++) area += (pts[i][0] - pts[i - 1][0]) * (pts[i][1] + pts[i - 1][1]) / 2; pts.forEach(function (q) { q[1] -= area / w; });
		var top = pts.map(function (q) { return [q[0], T + q[1]]; }), line = top.map(function (q) { return q[0].toFixed(2) + ' ' + q[1].toFixed(2); }), back = top.slice().reverse().map(function (q) { return (q[0] + dx).toFixed(2) + ' ' + (q[1] - dy).toFixed(2); }), low = T + h * 1.02 + 20, k = line.length - 1;
		var svg = sv('svg', { 'class': 'mass', width: w + dx, height: low, viewBox: '0 0 ' + (w + dx) + ' ' + low }); G = svg;
		for (i = k; i > 0; i--) P(top[i][1] > top[i - 1][1] + 1 && top[i][0] - top[i - 1][0] < 4 ? 'i0' : 'i2', 'M' + line[i - 1] + 'L' + line[i] + 'l' + dx + ' ' + -dy + 'L' + back[k - i + 1] + 'Z');
		P('i0', 'M' + line[k] + 'L' + back[0] + 'V' + (low - dy) + 'L' + w + ' ' + low + 'Z'); P('i1', 'M' + line.join('L') + 'V' + low + 'H0Z');
		if (w > 24) {
			var q = rnd(Math.round(w)), c = '', d = '', n = Math.round(w * now / 900); P('i2', 'M0 ' + (T + 3) + 'l2.600 2V' + low + 'H0Z');
			for (i = 0; i < n; i++) { var cx = q(8, w - 14), cy = T + q(10, Math.max(12, h - 12)); d += 'M' + cx.toFixed(1) + ' ' + cy.toFixed(1) + 'l' + q(4, 8).toFixed(1) + ' ' + q(-3, -1).toFixed(1); }
			for (i = 0; i < Math.round(w / 60); i++) { var lx = w * (i + q(0.3, 0.7)) / Math.round(w / 60); c += 'M' + lx.toFixed(1) + ' ' + (T + 3) + 'l' + q(-6, 6).toFixed(1) + ' ' + (now * 0.16).toFixed(1) + 'l' + q(-7, 7).toFixed(1) + ' ' + (now * 0.11).toFixed(1) + 'l' + q(-4, 4).toFixed(1) + ' ' + (now * 0.14).toFixed(1); }
			P('lt', d, 1.6); P('l0', c, 1.3); P('lt', 'M' + line.join('L'), 1.4);
		}
		G = was; cut.appendChild(svg);
		if (o.of) { var gone = sv('svg', { 'class': 'gone', width: w, height: h }); gone.appendChild(sv('rect', { x: 0.75, y: 0.75, width: w - 1.5, height: h - 1.5, rx: 2 })); box.appendChild(gone); }
		box.appendChild(cut); box.w = w; box.h = h; box.now = now;
		box.level = function (left) { box.now = h * left / whole; svg.style.transform = 'translateY(' + (h - box.now) + 'px)'; return box.now; }; box.level(o.left); return box;
	};

	/* ---- clouds: a flat foot, a heaped head ---- */
	var CL = ['M4 40 Q-4 26 14 24 Q14 8 34 10 Q44 -6 64 4 Q84 -4 92 14 Q112 12 112 28 Q126 30 120 40Z', 'M2 30 Q0 16 18 17 Q22 2 42 7 Q58 -2 68 10 Q88 6 90 20 Q104 20 100 30Z', 'M2 22 Q2 10 18 12 Q28 0 44 7 Q60 2 64 13 Q78 12 76 22Z'];
	var SH = ['M4 40 Q0 32 8 28 Q20 34 34 29 Q50 36 66 28 Q86 35 100 28 Q114 32 120 40Z', 'M2 30 Q1 23 9 21 Q22 27 38 21 Q56 28 70 21 Q86 27 101 26 L100 30Z', 'M2 22 Q3 16 12 17 Q28 21 42 16 Q58 21 76 18Z'];
	I.cloud = function (i, w) { var W = [122, 104, 80][i % 3], H = [41, 31, 23][i % 3], s = sv('svg', { 'class': 'i-cloud', viewBox: '-2 -4 ' + W + ' ' + (H + 4), width: w, height: w * (H + 4) / W, 'aria-hidden': 'true' }); s.appendChild(sv('path', { 'class': 'cl', d: CL[i % 3] })); s.appendChild(sv('path', { 'class': 'cs', d: SH[i % 3] })); return s; };
	/* the night, seen only in the dark theme: a new moon and a few stars; they say nothing */
	I.night = function (w, h, mx, my) { var s = sv('svg', { 'class': 'i-night', width: w, height: h, 'aria-hidden': 'true' }), r = rnd(11); s.appendChild(sv('path', { d: 'M' + mx + ' ' + my + 'a19 19 0 1 0 17 27a15 15 0 0 1 -17 -27Z' })); for (var i = 0; i < Math.round(w / 34); i++) s.appendChild(sv('circle', { cx: r(8, w - 8), cy: r(6, h * 0.62), r: r(0.7, 1.5) })); return s; };
	/* a ground: rolling, its top edge at y = lift from the top of the svg */
	I.land = function (w, h, cls, bend) { var s = sv('svg', { 'class': 'i-land ' + (cls || ''), width: w, height: h + 14, viewBox: '0 0 ' + w + ' ' + (h + 14), 'aria-hidden': 'true' }), b = bend || 1; s.appendChild(sv('path', { d: 'M0 ' + (8 + 4 * b) + ' C' + w * 0.18 + ' ' + (8 - 7 * b) + ' ' + w * 0.36 + ' ' + (8 + 6 * b) + ' ' + w * 0.55 + ' 8 S' + w * 0.86 + ' ' + (8 - 7 * b) + ' ' + w + ' ' + (8 + 2 * b) + ' V' + (h + 14) + ' H0Z' })); return s; };

	/* ---- the pop-up: from the bottom on a phone, in the middle on a laptop; Esc, the cross and the ground close it ---- */
	var dlg = null, from = null, box = null, fly = null, last = null, out = null;
	document.addEventListener('click', function (e) { last = e.target.closest && e.target.closest('button, a, [data-row]'); }, true); document.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') last = document.activeElement; }, true);
	/* n as it is when it is only as big as what was pressed, there, and as itself: moved and clipped, so no word is ever squashed */
	I.grow = function (n, r, round) { var b = n.getBoundingClientRect(), y = Math.max(0, (b.height - r.height) / 2), x = Math.max(0, (b.width - r.width) / 2); return [{ transform: 'translate(' + (r.left + r.width / 2 - b.left - b.width / 2) + 'px,' + (r.top + r.height / 2 - b.top - b.height / 2) + 'px)', clipPath: 'inset(' + y + 'px ' + x + 'px round 14px)' }, { transform: 'none', clipPath: 'inset(-1px round ' + (round || 24) + 'px)' }]; };
	/* the picture that was pressed becomes the picture of what opens: a copy goes from one to the other, over everything */
	function travel(a, node, back) {
		if (!a || !a.width || K.reduced() || !node) return Promise.resolve(); var b = node.getBoundingClientRect(), c = node.cloneNode(true), at = function (r) { return 'translate(' + r.left + 'px,' + r.top + 'px) scale(' + r.width / b.width + ')'; };
		c.classList.add('k-over'); c.style.cssText = 'transform-origin:0 0;margin:0;max-width:none;width:' + b.width + 'px;height:' + b.height + 'px'; dlg.appendChild(c); node.style.visibility = 'hidden';
		return K.play(c, back ? [{ transform: at(b) }, { transform: at(a) }] : [{ transform: at(a) }, { transform: at(b) }], back ? 260 : 360, { easing: back ? K.ease.smooth : K.ease.sheet, fill: 'both' }).then(function () { c.remove(); if (!back) node.style.visibility = ''; });
	}
	/* o: sub, tone and pic (its head wears the kind's colour and carries the island), big and alt (the figure in that head), fly (the picture pressed), clear, focus, over */
	I.sheet = function (title, body, o) {
		o = o || {}; if (!dlg) {
			dlg = el('dialog', 'i-dlg mp', null, { 'aria-labelledby': 'i-dt' }); box = el('div', 'box'); dlg.appendChild(box); document.body.appendChild(dlg);
			dlg.addEventListener('cancel', function (e) { e.preventDefault(); I.shut(); }); dlg.addEventListener('click', function (e) { if (e.target === dlg) I.shut(); });
			dlg.addEventListener('close', function () { var f = from; from = null; if (dlg.over) { var go = dlg.over; dlg.over = null; go(); } if (f && f.isConnected) f.focus({ preventScroll: true }); });
		}
		var was = o.fly && o.fly.getBoundingClientRect(), first = !dlg.open; if (first) out = last && last.isConnected && !dlg.contains(last) ? last : null; var pic = o.pic ? I.isle(o.pic, { w: 158, tone: o.tone }) : o.art || null; fly = o.fly || null; if (pic) pic.classList.add('dl-p');
		if (!dlg.open) from = document.activeElement; dlg.over = o.over || null; dlg.classList.toggle('clear', !!o.clear);
		I.empty(box).appendChild(el('div', 'dl-h' + (o.tone ? ' i-field on-k i-k ' + o.tone : ''), [el('div', 'tt', [el('h2', 'mp-t3', title, { id: 'i-dt' }), o.sub ? el('p', 'mp-foot', o.sub) : null, o.big ? el('p', 'dl-n', [el('b', '', o.big), o.alt ? el('span', 'mp-sub', o.alt) : null]) : null]), pic, el('button', 'i-icb', I.icon('x'), { type: 'button', 'aria-label': 'Close', go: I.shut })])); box.appendChild(el('div', 'dl-b', body, { tabindex: '-1' }));
		if (first) { dlg.showModal(); if (I.low()) K.play(box, [{ transform: 'translateY(100%)' }, { transform: 'none' }], 340, { easing: K.ease.sheet }); else { var r0 = out && out.getBoundingClientRect(); K.play(box, r0 && r0.width ? I.grow(box, r0) : [{ transform: 'translateY(18px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 320, { easing: K.ease.sheet }); } }
		if (was && pic) { var t = box.getAnimations(); t.forEach(function (x) { x.pause(); }); var now = box.style.transform; t.forEach(function (x) { x.currentTime = x.effect.getComputedTiming().endTime; }); box.style.transform = now; travel(was, pic); t.forEach(function (x) { x.currentTime = 0; x.play(); }); }
		var f = o.focus || K.$('button', dlg); f.focus({ preventScroll: true }); if (f.select) f.select(); return dlg;
	};
	I.shut = function () {
		if (!dlg || !dlg.open) return; var low = I.low(), over = function () { if (dlg.open) dlg.close(); }, pic = K.$('.dl-p', box); if (K.reduced()) return over();
		if (fly && fly.isConnected && pic) travel(fly.getBoundingClientRect(), pic, true);
		var r0 = !low && out && out.isConnected ? out.getBoundingClientRect() : null, seen = r0 && r0.width && r0.bottom > 0 && r0.top < innerHeight;
		K.play(box, low ? [{ transform: 'none' }, { transform: 'translateY(100%)' }] : seen ? I.grow(box, r0).reverse() : [{ opacity: 1 }, { opacity: 0 }], low || seen ? 240 : 200, { easing: seen ? K.ease.sheet : K.ease.out, fill: 'forwards' }).then(function () { over(); box.getAnimations().forEach(function (a) { a.cancel(); }); K.$$('.k-over', dlg).forEach(function (n) { n.remove(); }); });
	};
	I.shutNow = function () { if (dlg && dlg.open) dlg.close(); };

	I.head = function (title, aside) { return el('div', 'i-head', [el('h2', 'mp-hl', title), aside ? (typeof aside === 'string' ? el('span', 'mp-foot mp-ink2', aside) : aside) : null]); };
	I.more = function (label, go) { return el('button', 'i-more', [label, I.icon('right')], { type: 'button', go: go }); };
	/* a slider that answers a finger, a mouse and the arrow keys. o: {max, marks: [{at, tone}], label, say(v), on(v, how)} -> node with .set(v) */
	I.slider = function (o) {
		var knob = el('i', 'knob', I.icon('grip')), fill = el('i', 'fill'), rail = el('div', 'rail', [fill].concat((o.marks || []).map(function (m) { return el('i', 'mk i-k ' + m.tone, null, { css: 'left:' + 100 * m.at / o.max + '%' }); })).concat(knob)), n = el('div', 'i-slider', rail, { role: 'slider', tabindex: '0', 'aria-label': o.label, 'aria-valuemin': 0, 'aria-valuemax': o.max }), v = 0, down = false;
		n.set = function (x) { v = Math.max(0, Math.min(o.max, x)); fill.style.transform = 'scaleX(' + v / o.max + ')'; knob.style.left = 100 * v / o.max + '%'; n.setAttribute('aria-valuenow', v); n.setAttribute('aria-valuetext', I.plain(o.say(v))); };
		function to(x) { x = Math.max(0, Math.min(o.max, x)); if (x === v) return; n.set(x); o.on(x, 'drag'); }
		function at(e) { var r = rail.getBoundingClientRect(); to(Math.round(o.max * (e.clientX - r.left) / r.width)); }
		n.addEventListener('pointerdown', function (e) { down = true; if (n.setPointerCapture) try { n.setPointerCapture(e.pointerId); } catch (x) { /* a made-up pointer */ } at(e); }); n.addEventListener('pointermove', function (e) { if (down) at(e); }); ['pointerup', 'pointercancel'].forEach(function (k) { n.addEventListener(k, function () { down = false; }); });
		n.addEventListener('keydown', function (e) { var s = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 12, PageDown: -12 }[e.key]; if (s) { e.preventDefault(); to(v + s); } else if (e.key === 'Home') { e.preventDefault(); to(0); } else if (e.key === 'End') { e.preventDefault(); to(o.max); } });
		n.set(0); return n;
	};
	I.MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
	I.month = function (iso) { var p = iso.split('-'); return I.MONTHS[p[1] - 1] + ' ' + p[0]; };
	/* =====================================================================================================================
	   The house. Its front is cut away, and the cut is the chart: every floor is as wide as the next and as tall as its part of the
	   whole, in one plane, from zero. Going up is getting to it sooner: homes, pensions, deposits, investments, cash.
	   Real planes in CSS 3D; the drawings on them are svg. x to the right, y down, z towards us; 0,0,0 is the middle of its foot. */
	var KIND = (I.KIND = { property: { tone: 'k-c1', icon: 'home', up: 0 }, pensions: { tone: 'k-c2', icon: 'clock', up: 1 }, deposits: { tone: 'k-c5', icon: 'drawers', up: 2 }, investments: { tone: 'k-c4', icon: 'sprout', up: 3 }, cash: { tone: 'k-c3', icon: 'drop', up: 4 } });
	I.byReach = function (a, b) { return KIND[a.id].up - KIND[b.id].up; };
	var REST = (I.REST = -27), PITCH = -9, FAR = 2200;
	I.flat = function () { return location.hash.indexOf('flat') > 0 || !(window.CSS && CSS.supports && CSS.supports('transform-style', 'preserve-3d')); };

	/* ---- figures ---- */
	var SIGN = { GBP: '\u00a3', INR: '\u20b9', USD: '$', EUR: '\u20ac' };
	I.n = function (f) { return f ? +f.amount : 0; };
	I.money = function (f, n) { var v = n == null ? +f.amount : n; return (v < 0 ? '\u2212' : '') + (SIGN[f.currency] || f.currency + ' ') + Math.round(Math.abs(v)).toLocaleString(f.currency === 'INR' ? 'en-IN' : 'en-GB'); };
	I.short = function (f) { return f.currency === 'INR' && +f.amount >= 1e7 ? '\u20b9' + (+f.amount / 1e7).toFixed(2) + ' Cr' : I.money(f); };
	/* a record's worth in pounds: its own figure, or the one beside it */
	I.pounds = function (r) { return r.alt && r.alt.currency === 'GBP' ? +r.alt.amount : +r.fig.amount; };
	/* words with no amount in them that the mask must leave alone: a rate, a name */
	I.raw = function (t) { return document.createTextNode(I.dots(t)); };
	/* a sentence the server sends in pieces */
	I.said = function (parts) { return parts.map(function (p) { return p.text != null ? p.text : I.money(p.fig); }).join(''); };
	/* a figure that lights up: the app's own, with its arrow */
	I.lit = function (c, o) {
		o = o || {}; var n = el('span', 'lit' + (c.way === 'down' ? ' down' : '') + (c.good ? '' : ' bad'), null, { 'data-size': o.size || c.size || 'small' }); n.appendChild(sv('svg', { 'class': 'lit-ar', viewBox: '0 0 14 15.200', 'aria-hidden': 'true' }, [sv('path', { d: 'M7 13V2.500M2 7l5 -4.800l5 4.800' })]));
		n.appendChild(el('span', '', I.money(c.fig))); if (o.words) n.appendChild(el('span', 'lit-t', o.words)); n.insertBefore(el('span', 'sr-only', c.way === 'down' ? 'down ' : 'up '), n.firstChild); return n;
	};

	/* ---- what stands in a room. Each is drawn at one size of its own; how big it is shown is its amount ---- */
	function pic(vb, w, tone, draw) { var s = w / vb[2], n = sv('svg', { 'class': 'i-art i-k ' + (tone || ''), viewBox: vb.join(' '), width: (vb[2] * s).toFixed(1), height: (vb[3] * s).toFixed(1), 'aria-hidden': 'true' }), was = G; G = n; draw(); G = was; return n; }
	function T(c, x, y, size, say) { var n = sv('text', { 'class': c, x: x, y: y, 'font-size': size, 'text-anchor': 'middle' }); n.textContent = say; G.appendChild(n); return n; }
	function lock(x, y, s, a, b) { into({ transform: 'translate(' + x + ' ' + y + ') scale(' + s + ')' }, function () { var p = P(b, 'M-6 -8 v-5 a6 6 0 0 1 12 0 v5', 3.400); p.setAttribute('fill', 'none'); R(a, -9.500, -8.500, 19, 15.500, 3); O('i0', 0, -2.500, 2.300); P('l0', 'M0 -2v4.500', 2); }); }
	var ART = {
		/* a long-case clock: it opens at an age, and the lock is its weight */
		clock: { vb: [-34, -134, 68, 138], draw: function (r) {
			P('i0', 'M20 2 L29 -6 V-96 L20 -92Z'); P('i0', 'M25 -90 L33 -96 V-122 L25 -122Z');
			P('i1', 'M-22 2 V-90 H20 V2Z'); R('i2', -26, -15, 50, 17, 2); R('i1', -21, -11, 40, 9, 1.500); R('i0', -13, -80, 25, 58, 3); R('i4', -11, -78, 21, 54, 2); P('l1', 'M-0.500 -78V-52', 1.600); lock(-0.500, -36, 0.86, 'i1', 'l0');
			P('i2', 'M-28 -86 V-116 Q-28 -120 -24 -120 Q-14 -121 -12 -128 Q-9 -134 -1 -134 Q7 -134 10 -128 Q12 -121 22 -120 Q26 -120 26 -116 V-86Z'); R('i0', -30, -89, 58, 4.500, 1.500); O('i0', -1, -106, 16.500); O('i4', -1, -106, 14); T('t0', -1, -100.500, 15.500, r.age || '');
			P('l3', 'M-19 -84V-20', 1.400); R('i0', -24, 1, 8, 3); R('i0', 14, 1, 8, 3);
		} },
		/* a drawer with a date on it; one that will not open before its day has a lock */
		drawer: { vb: [-46, -62, 92, 64], draw: function (r) {
			P('i0', 'M-45 -48 L-36 -58 H45 L45 -48Z'); P('i4', 'M-32 -48 L-27 -60 L6 -62 L10 -48Z'); P('i3', 'M4 -48 L9 -59 L36 -57 L38 -48Z'); P('l2', 'M-24 -56h24M-26 -52h28', 1.300);
			R('i1', -46, -48, 91, 50, 4); P('i2', 'M-46 -44 q0 -4 4 -4 h83 q4 0 4 4 v1.500 H-46Z'); R('l0', -39, -40, 77, 36, 3).setAttribute('stroke-width', 1.600);
			R('i4', -27, -35, 53, 13, 2); P('l1', 'M-21 -28.500h41', 2.400); if (r.locked) lock(0, -8, 0.82, 'i4', 'l3'); else { R('i0', -13, -16, 26, 6, 3); R('i4', -11, -16.500, 22, 3, 1.500); }
		} },
		/* a jar of what is ready now */
		jar: { vb: [-30, -84, 60, 86], draw: function () {
			R('i0', -17, -84, 34, 10, 3); R('i3', -15, -75, 30, 5); P('i3', 'M-20 -70 H20 Q28 -66 28 -56 V-6 Q28 2 20 2 H-20 Q-28 2 -28 -6 V-56 Q-28 -66 -20 -70Z'); P('i1', 'M-25 -58 Q-12 -62 0 -58 T25 -58 V-6 Q25 -1 19 -1 H-19 Q-25 -1 -25 -6Z'); P('i2', 'M-25 -58 Q-12 -62 0 -58 T25 -58 Q12 -54 0 -56 T-25 -58Z');
			P('l3', 'M-19 -46V-14', 3); P('l0', 'M-20 -70 H20 Q28 -66 28 -56 V-6 Q28 2 20 2 H-20 Q-28 2 -28 -6 V-56 Q-28 -66 -20 -70Z', 1.800);
		} },
		/* the pot is what was put in, what stands above it is what it grew. Under a cloth: what went in is not on record. The dashes are what was lost */
		plant: { vb: [-31, -101, 62, 103], draw: function (r) {
			if (r.put == null) { P('i4', 'M-27 1 L-29 -58 Q-27 -80 -9 -88 L-14 -99 Q0 -103 14 -99 L9 -88 Q27 -80 29 -58 L27 1Z'); P('i3', 'M9 -88 Q27 -80 29 -58 L27 1 H8 Q16 -40 4 -86Z'); P('l0', 'M-27 1 L-29 -58 Q-27 -80 -9 -88 L-14 -99 Q0 -103 14 -99 L9 -88 Q27 -80 29 -58 L27 1Z', 1.800); P('l0', 'M-11 -88Q0 -84 11 -88M9 -87l9 6M9 -87l4 9', 2.200); P('l1', 'M-12 -78Q-19 -40 -17 -6M2 -78Q8 -40 4 -4', 1.300); return; }
			var h = Math.max(3, 100 * r.put), k = Math.min(9, h * 0.32), t = 24 - 3 * (1 - Math.min(1, h / 60)), b = Math.max(14, t - 9 * Math.min(1, h / 60)), i, y;
			if (h < 99) { P('l0', 'M0 ' + (-h) + 'V-94', 3); var m = Math.max(1, Math.round((100 - h) / 17)), step = (100 - h) / (m + 0.35); for (i = 0; i < m; i++) { y = -h - step * (i + 0.12); var l = 27 * (1 - 0.35 * i / m), z = Math.min(15, step * 0.95); P(i % 2 ? 'i2' : 'i1', 'M0 ' + y + ' q' + -l * 0.35 + ' ' + -z * 1.250 + ' ' + -l + ' ' + -z + ' q' + l * 0.2 + ' ' + z * 0.95 + ' ' + l + ' ' + z + 'Z'); P(i % 2 ? 'i1' : 'i0', 'M0 ' + (y - step * 0.3) + ' q' + l * 0.35 + ' ' + -z * 1.250 + ' ' + l + ' ' + -z + ' q' + -l * 0.2 + ' ' + z * 0.95 + ' ' + -l + ' ' + z + 'Z'); } P('i1', 'M0 -100 q9 9 0 19 q-9 -10 0 -19Z'); }
			P('i1', 'M' + -t + ' ' + -h + ' H' + t + ' L' + b + ' 1 H' + -b + 'Z'); P('i0', 'M' + t * 0.4 + ' ' + -h + ' H' + t + ' L' + b + ' 1 H' + b * 0.4 + 'Z'); if (h > 8) { R('i2', -t - 3, -h, 2 * t + 6, k, 1.500); R('i1', t * 0.4, -h, t * 0.6 + 3, k, 1.500); } if (h > 40) P('l2', 'M' + (-t + 5) + ' ' + (-h + k + 5) + 'L' + (-b + 4) + ' -8', 2);
			if (r.lost) { var u = 100 * r.lost; P('l0', 'M-27 -101v' + -u + 'H27v' + u, 1.800).setAttribute('stroke-dasharray', '4 3'); P('l0', 'M-3 -100 q-2 -14 9 -13 q9 2 8 11', 1.800); }
		} }
	};
	/* I.art('plant', rec, {w, tone}) -> an svg; I.shape(rec) says which drawing a record is and what it must know */
	I.art = function (what, r, o) { if (THINGS[what]) { var is = I.isle(what, { w: o.w, tone: o.tone, seed: o.seed }); is.querySelectorAll('.lk').forEach(function (n) { n.remove(); }); return is; } if (I.hidden && what === 'plant') r = { put: 0.55 }; var a = ART[what], vb = a.vb.slice(); if (what === 'plant' && r.lost) { var u = 100 * Math.min(0.6, r.lost); vb[1] -= u; vb[3] += u; } return pic(vb, o.w, o.tone, function () { a.draw(I.hidden && what === 'plant' ? { put: 0.55 } : r); }); };
	I.aspect = function (what) { return THINGS[what] ? 224 / 226 : ART[what].vb[2] / ART[what].vb[3]; };
	I.shape = function (r, kind, i) {
		var s = { id: r.id, kind: kind, tone: KIND[kind].tone, n: I.pounds(r), rec: r }, c = r.change, back = c && c.fig.currency !== 'GBP' ? s.n / (+r.fig.amount || 1) : 1;
		if (kind === 'property') s.what = /under construction/i.test(r.name) ? 'scaffold' : ['house', 'arches', 'flats', 'door'][(i || 0) % 4];
		else if (kind === 'pensions') { s.what = 'clock'; s.age = ((r.tags.when || '').match(/\d+$/) || [''])[0]; }
		else if (kind === 'deposits') { s.what = 'drawer'; s.locked = r.tags.liquidity === 'locked_in'; s.when = r.when || ''; }
		else if (kind === 'investments') { s.what = 'plant'; if (c) { var worth = +r.fig.amount, put = c.way === 'up' ? worth - +c.fig.amount : worth; s.put = worth ? put / worth : 1; if (c.way === 'down') s.lost = worth ? +c.fig.amount / worth : 0; } }
		else s.what = 'jar';
		return s;
	};

	/* ---- planes ---- */
	function pl(w, h, t, cls, kid) { var n = el('div', 'p ' + (cls || ''), kid || null); n.style.width = w + 'px'; n.style.height = h + 'px'; n.style.transform = t; return n; }
	function face(w, h, draw) { var n = sv('svg', { width: w, height: h, viewBox: '0 0 ' + w + ' ' + h, 'aria-hidden': 'true', preserveAspectRatio: 'none' }), was = G; G = n; draw(); G = was; return n; }
	function at3(x, y, z, r) { return 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,' + z.toFixed(1) + 'px)' + (r || ''); }
	/* a box: x,y,z is the left, top, front corner; faces are classes: [front, right, top, left, back] */
	function cube(w, h, d, x, y, z, c) { var g = el('div', 'g3'); [[w, h, at3(0, 0, 0)], [d, h, at3(w, 0, 0, ' rotateY(90deg)')], [w, d, at3(0, 0, -d, ' rotateX(90deg)')], [d, h, at3(0, 0, -d, ' rotateY(-90deg)')], [w, h, at3(w, 0, -d, ' rotateY(180deg)')]].forEach(function (f, i) { if (c[i]) g.appendChild(pl(f[0], f[1], f[2], 'pf ' + c[i])); }); g.style.transform = at3(x, y, z); return g; }
	/* amounts laid out as tiles that fill a wall, each tile's area its amount */
	function tiles(ns, w, h) {
		var sum = ns.reduce(function (a, b) { return a + b; }, 0) || 1, k = w * h / sum, out = [], i = 0, x = 0;
		while (i < ns.length) { var best = 1e9, j = i, col = 0, keep = i; for (; j < ns.length; j++) { col += ns[j] * k; var cw = col / h, worst = 0; for (var q = i; q <= j; q++) { var hh = ns[q] * k / cw; worst = Math.max(worst, Math.max(cw / (hh * 1.7), hh * 1.7 / cw)); } if (worst <= best) { best = worst; keep = j; } else break; } var c = 0, y = 0; for (q = i; q <= keep; q++) c += ns[q] * k; for (q = i; q <= keep; q++) { var th = ns[q] * k / (c / h); out.push([x, y, c / h, th]); y += th; } x += c / h; i = keep + 1; }
		return out;
	}

	/* ---- the rooms as the house shows them, small. f: {id, tone, recs}; w, d, h in pixels. Returns the back wall, the left wall, the floor and what stands inside */
	var ROOM = {
		property: function (f, w, h, d) {
			var out = { back: function () { R('i2', 0, 0, w, h); P('i3', 'M0 ' + h * 0.36 + 'Q' + w * 0.3 + ' ' + h * 0.28 + ' ' + w * 0.55 + ' ' + h * 0.36 + 'T' + w + ' ' + h * 0.32 + 'V' + h + 'H0Z'); P('i1', 'M0 ' + h * 0.8 + 'Q' + w * 0.28 + ' ' + h * 0.62 + ' ' + w * 0.6 + ' ' + h * 0.76 + 'T' + w + ' ' + h * 0.7 + 'V' + h + 'H0Z'); P('i5', 'M0 ' + h * 0.9 + 'Q' + w * 0.4 + ' ' + h * 0.76 + ' ' + w + ' ' + h * 0.88 + 'V' + h + 'H0Z'); }, left: function () { R('i5', 0, 0, d, h); var n = Math.max(1, Math.round(h / 74)); for (var i = 0; i < n; i++) { var y = 12 + i * (h - 20) / n, wh = (h - 20) / n - 14; for (var q = 0; q < 3; q++) R('w', d * (0.12 + q * 0.28), y, d * 0.2, wh, 2); } }, floor: 'i1', things: [] };
			var recs = f.recs.slice(0, 6), top = Math.max.apply(null, recs.map(function (r) { return r.n; }).concat(1)), bw = Math.min(w * 0.66, h * 0.86), spots = [[0.02, 0], [0.66, 0.46], [0.03, 0.66], [0.72, 0.76], [0.4, 0.78], [0.7, 0.12]];
			recs.forEach(function (r, i) { var s = I.hidden ? 0.42 : Math.sqrt(r.n / top), aw = Math.max(6, bw * s), a = I.art(r.what, r, { w: aw, tone: f.tone, seed: i }), ah = aw / I.aspect(r.what), sp = I.hidden ? [0.04 + (i % 2) * 0.48, 0.02 + Math.floor(i / 2) * 0.32] : spots[i]; out.things.push({ n: a, id: r.id, x: -w / 2 + Math.min(w - aw - 2, sp[0] * w), y: -Math.min(h - 4, Math.max(ah, sp[1] * h + ah) + 2), z: 0, w: aw, h: ah }); });
			out.things.push({ n: face(w, 20, function () { for (var i = 0; i < 7; i++) bush(10 + i * w / 6.4, 21, 7 + (i % 3) * 2, i % 2 ? 'i1' : 'i5', 'i2'); }), x: -w / 2, y: -20, z: d / 2 - 8, w: w, h: 20 });
			return out;
		},
		pensions: function (f, w, h, d) {
			var out = { back: function () { R('i1', 0, 0, w, h); O('l2', w * 0.5, h * 0.62, h * 0.52, h * 0.52); O('l2', w * 0.5, h * 0.62, h * 0.36, h * 0.36); P('l2', 'M' + w * 0.5 + ' ' + h * 0.1 + 'V' + h + 'M' + (w * 0.5 - h * 0.5) + ' ' + h * 0.62 + 'h' + h + 'M' + (w * 0.5 - h * 0.36) + ' ' + h * 0.26 + 'l' + h * 0.72 + ' ' + h * 0.72, 0.8); [[0.3, 0.3], [0.42, 0.16], [0.61, 0.24], [0.7, 0.44], [0.55, 0.5]].forEach(function (p) { O('w', w * p[0], h * p[1], 1.6); });
				var r = rnd(5); [0, 1].forEach(function (side) { var x0 = side ? w * 0.8 : 0, sw = w * 0.2, rows = Math.max(1, Math.round(h / 24)); R('i5', x0, 0, sw, h); for (var q = 0; q < rows; q++) { var y = (q + 1) * h / rows, x = x0 + 2; while (x < x0 + sw - 4) { var bw = r(2.2, 4.4), bh = (h / rows) * r(0.5, 0.78); R(['i2', 'i3', 'i4', 'i0', 'w'][Math.floor(r(0, 4.9))], x, y - 2 - bh, bw, bh); x += bw + 0.7; } R('i0', x0, y - 2, sw, 2); } }); }, left: function () { R('i5', 0, 0, d, h); R('i0', d * 0.3, h * 0.16, d * 0.42, h * 0.84); P('w', 'M' + d * 0.35 + ' ' + h + 'V' + h * 0.4 + 'Q' + d * 0.51 + ' ' + h * 0.12 + ' ' + d * 0.67 + ' ' + h * 0.4 + 'V' + h + 'Z'); }, floor: 'i2', things: [] };
			row(out, f, w, h, 0.94, 0.94); return out;
		},
		deposits: function (f, w, h, d) {
			var out = { back: function () { R('i0', 0, 0, w, h); }, left: function () { R('i0', 0, 0, d, h); }, floor: 'i2', things: [], drawers: {} }, m = 4, z = d / 2 - 14, recs = f.recs.slice(0, 40), t = tiles(recs.map(function (r) { return I.hidden ? 1 : Math.max(r.n, 1); }), w - 2 * m, h - 3);
			recs.forEach(function (r, i) {
				var q = t[i], dw = q[2], dh = q[3], n = el('div', 'g3 dr'); n.style.transform = at3(-w / 2 + m + q[0], -h + 2 + q[1], z);
				var in3 = el('div', 'g3 dr-in', [pl(dw - 1, dh - 1, '', 'dr-f' + (r.locked ? ' shut' : ''), face(dw - 1, dh - 1, function () { R(i % 3 === 1 ? 'i2' : 'i1', 0, 0, dw - 1, dh - 1, Math.min(2, dh / 5)); if (dw > 9 && dh > 8) { var a = Math.min(dw * 0.5, 16), b = Math.min(3.4, dh * 0.2); R('i4', (dw - 1 - a) / 2, dh * 0.3, a, b, 1); if (dh > 13) R(i % 3 === 1 ? 'i0' : 'i5', (dw - 1 - a * 0.6) / 2, dh * 0.62, a * 0.6, 1.8, 0.9); } })), pl(dw - 1, 15, at3(0, 0, -15, ' rotateX(90deg)'), 'dr-t'), pl(15, dh - 1, at3(dw - 1, 0, 0, ' rotateY(90deg)'), 'dr-s')]);
				n.appendChild(in3); out.drawers[r.id] = n; n.when = r.when; out.things.push({ own: n });
			});
			return out;
		},
		investments: function (f, w, h, d) {
			var out = { back: function () { R('i3', 0, 0, w, h); P('i2', 'M0 ' + h * 0.74 + 'Q' + w * 0.25 + ' ' + h * 0.5 + ' ' + w * 0.5 + ' ' + h * 0.7 + 'T' + w + ' ' + h * 0.62 + 'V' + h + 'H0Z'); var n = Math.round(w / 30), s = ''; for (var i = 0; i <= n; i++) s += 'M' + i * w / n + ' 0V' + h; P('l3', s, 2.4); P('l3', 'M0 ' + h * 0.34 + 'H' + w, 2.4); }, left: function () { R('i2', 0, 0, d, h); var s = ''; for (var i = 0; i <= 5; i++) s += 'M' + i * d / 5 + ' 0V' + h; P('l3', s + 'M0 ' + h * 0.34 + 'H' + d, 2.4); }, floor: 'i2', things: [] };
			row(out, f, w, h, 0.97, 0.96); return out;
		},
		cash: function (f, w, h, d) { return { back: function () { R('i0', 0, 0, w, h); }, left: function () { R('i0', 0, 0, d, h); }, floor: 'i0', things: [], pool: true }; }
	};
	/* things that stand in one row, in one plane, each as big as its amount; the biggest reaches the ceiling */
	function row(out, f, w, h, high, wide) {
		var recs = f.recs.filter(function (r) { return r.n > 0; }).slice(0, 16); if (!recs.length) return; var top = Math.max.apply(null, recs.map(function (r) { return r.n; })), asp = I.aspect(recs[0].what), size = function (r) { return I.hidden ? 0.6 : Math.sqrt(r.n / top); }, sum = recs.reduce(function (a, r) { return a + size(r); }, 0), bh = Math.min(h * high, w * wide / sum / asp * 1.12), x = -w / 2 + 5, gap = Math.max(-6, (w - 10 - bh * asp * sum) / Math.max(1, recs.length - 1)); gap = Math.min(gap, 9);
		var used = bh * asp * sum + gap * (recs.length - 1); x = -used / 2;
		recs.forEach(function (r) { var hh = Math.max(3, bh * size(r)), ww = hh * asp, a = I.art(r.what, r, { w: ww, tone: f.tone }); out.things.push({ n: a, id: r.id, x: x, y: -hh, z: 4, w: ww, h: hh }); x += ww + gap; });
	}

	/* the same room, big: what is painted on its back wall */
	I.paper = function (kind, w, h) { var f = kind && ROOM[kind] ? ROOM[kind]({ recs: [], tone: KIND[kind].tone }, w, h, 10).back : function () { R('i3', 0, 0, w, h); var s = ''; for (var i = 1; i < 9; i++) s += 'M' + i * w / 9 + ' 0V' + h; P('l2', s, 2); }; var n = face(w, h, f); n.setAttribute('class', 'i-k ' + (kind ? KIND[kind].tone : 'k-land')); return n; };

	/* I.house({W, H, D, floors: [{id, n, of, recs}], roof, walls}) -> {node, floors, turn, yaw, paint, ...}. H is the height of the whole of it */
	I.house = function (o) {
		var W = o.W, H = o.H, D = o.D || Math.round(W * 0.78), flat = I.flat(), sum = o.floors.reduce(function (a, f) { return a + f.n; }, 0) || 1, world = el('div', 'g3 h-world'), view = el('div', 'h-view' + (flat ? ' flat' : ''), world, { 'aria-hidden': 'true' }), me = { node: view, world: world, W: W, H: H, D: D, floors: {}, drawers: {}, now: flat ? 0 : REST }, y = 0;
		if (!flat) view.style.perspective = FAR + 'px';
		var shown = o.floors.filter(function (f) { return f.n > 0; }).sort(I.byReach);
		shown.forEach(function (f, i) {
			var h = I.hidden ? H / shown.length : Math.max(1.5, H * f.n / sum), tone = KIND[f.id].tone, F = { id: f.id, y: y, h: h, tone: tone }, g = (F.node = el('div', 'g3 fl i-k ' + tone, null, { 'data-floor': f.id })), r = ROOM[f.id]({ id: f.id, tone: tone, recs: f.recs || [] }, W, h, D); g.style.transform = at3(0, -y, 0);
			if (!flat) g.appendChild(pl(D, h, at3(-W / 2, -h, D / 2, ' rotateY(90deg)'), 'pf in l', face(D, h, r.left)));
			g.appendChild(pl(W, h, at3(-W / 2, -h, -D / 2), 'pf in b', face(W, h, r.back)));
			if (!flat) { g.appendChild(pl(W, D, at3(-W / 2, 0, -D / 2, ' rotateX(90deg)'), 'pf in s f-' + r.floor)); g.appendChild(pl(D, h, at3(W / 2, -h, -D / 2, ' rotateY(-90deg)'), 'pf in l f-i5')); }
			r.things.forEach(function (t) { if (t.own) return g.appendChild(t.own); var n = pl(t.w, t.h, at3(t.x, t.y, t.z), 'th', t.n); if (t.id) n.dataset.rec = t.id; g.appendChild(n); });
			Object.keys(r.drawers || {}).forEach(function (k) { me.drawers[k] = r.drawers[k]; });
			if (r.pool || i === shown.length - 1) { if (!flat) g.appendChild(pl(W, D, at3(-W / 2, -h, -D / 2, ' rotateX(90deg)'), 'pf lid' + (r.pool ? ' pool' : ''), r.pool ? face(W, D, function () { R('i2', 0, 0, W, D); P('l3', 'M' + W * 0.12 + ' ' + D * 0.3 + 'q9 -6 18 0t18 0M' + W * 0.55 + ' ' + D * 0.22 + 'q9 -6 18 0t18 0M' + W * 0.3 + ' ' + D * 0.6 + 'q9 -6 18 0t18 0M' + W * 0.68 + ' ' + D * 0.72 + 'q9 -6 18 0t18 0', 2.4); }) : null)); if (r.pool) { g.appendChild(pl(W, h, at3(-W / 2, -h, D / 2 - 1), 'water', face(W, h, function () { R('i1', 0, 0, W, h); }))); if (!flat) { g.appendChild(pl(20, 30, at3(W * 0.2, -h - 19, -D * 0.2), 'th', face(20, 30, function () { P('l3', 'M4 30V6q0 -5 5 -5M14 30V6q0 -5 5 -5M4 14h10M4 21h10', 2.4); }))); } } }
			/* the walls outside: right, back, left. Each says whose it is */
			F.walls = flat ? { r: pl(W, h, at3(-W / 2, -h, D / 2), 'ow r') } : { r: pl(D, h, at3(W / 2, -h, D / 2, ' rotateY(90deg)'), 'pf ow r'), b: pl(W, h, at3(W / 2, -h, -D / 2, ' rotateY(180deg)'), 'pf ow b'), l: pl(D, h, at3(-W / 2, -h, -D / 2, ' rotateY(-90deg)'), 'pf ow l') };
			Object.keys(F.walls).forEach(function (k) { g.appendChild(F.walls[k]); });
			F.front = pl(W, h, at3(-W / 2, -h, D / 2), 'fcut' + (h < 12 ? ' thin' : '')); g.appendChild(F.front); me.floors[f.id] = F; world.appendChild(g); y += h;
		});
		me.top = y;
		if (o.roof !== false) {
			var lap = W * 0.05, w2 = W + 2 * lap, d2 = D + 2 * lap, rh = Math.round(W * 0.3), L = Math.hypot(w2 / 2, rh), phi = Math.atan2(rh, w2 / 2) * 180 / Math.PI, roof = (me.roof = el('div', 'g3 roof i-k k-roof')), gap = (me.gap = o.gap == null ? Math.round(W * 0.075) : o.gap);
			function slates(w, h) { return face(w, h, function () { R('i1', 0, 0, w, h); var s = ''; for (var i = 1; i < 6; i++) s += 'M' + i * w / 6 + ' 0V' + h; P('l0', s, 1.4); var r = rnd(3), t = ''; for (var q = 0; q < 26; q++) { var c = Math.floor(r(0, 6)); t += 'M' + c * w / 6 + ' ' + r(4, h - 4).toFixed(0) + 'h' + w / 6; } P('l0', t, 1); }); }
			if (!flat) { roof.appendChild(pl(L, d2, at3(-w2 / 2, 0, -d2 / 2, ' rotateZ(' + -phi + 'deg) rotateX(90deg)'), 'pf', slates(L, d2))); roof.appendChild(pl(L, d2, at3(0, -rh, -d2 / 2, ' rotateZ(' + phi + 'deg) rotateX(90deg)'), 'pf dusk', slates(L, d2))); }
			var gable = function () { return face(w2, rh + 6, function () { P('i4', 'M' + lap + ' ' + rh + 'L' + w2 / 2 + ' ' + rh * 0.1 + 'L' + (w2 - lap) + ' ' + rh + 'Z'); var s = ''; for (var i = 1; i < 6; i++) s += 'M' + lap + ' ' + (rh - i * rh * 0.14) + 'H' + (w2 - lap); into({ 'clip-path': 'polygon(0 0,0 0)' }, function () {}); P('l3s', 'M' + w2 * 0.3 + ' ' + rh * 0.8 + 'H' + w2 * 0.7 + 'M' + w2 * 0.36 + ' ' + rh * 0.62 + 'H' + w2 * 0.64, 1.2); P('i0', 'M0 ' + (rh + 5) + 'L' + w2 / 2 + ' 0L' + w2 + ' ' + (rh + 5) + 'H' + (w2 - lap * 1.5) + 'L' + w2 / 2 + ' ' + rh * 0.2 + 'L' + lap * 1.5 + ' ' + (rh + 5) + 'Z'); O('i0', w2 / 2, rh * 0.6, rh * 0.18, rh * 0.18); O('w', w2 / 2, rh * 0.6, rh * 0.13, rh * 0.13); P('l0', 'M' + w2 / 2 + ' ' + rh * 0.46 + 'V' + rh * 0.74 + 'M' + (w2 / 2 - rh * 0.14) + ' ' + rh * 0.6 + 'h' + rh * 0.28, 1.4); }); };
			roof.appendChild(pl(w2, rh + 6, at3(-w2 / 2, -rh, D / 2 + 1), 'pf', gable())); if (!flat) roof.appendChild(pl(w2, rh + 6, at3(w2 / 2, -rh, -D / 2 - 1, ' rotateY(180deg)'), 'pf', gable()));
			var cw = Math.max(9, W * 0.075); roof.insertBefore(cube(cw, rh * 0.72, cw, W * 0.2, -rh * 1.06, -D * 0.1, ['f-i4', 'f-i2', 'f-i3', 'f-i2', 'f-i4']), roof.firstChild); roof.insertBefore(cube(cw + 4, 4, cw + 4, W * 0.2 - 2, -rh * 1.06 - 4, -D * 0.1 + 2, ['f-i1', 'f-i0', 'f-i2', 'f-i0', 'f-i1']), roof.firstChild);
			roof.style.transform = at3(0, -y - gap, 0); world.appendChild(roof); me.up = y + gap + rh * 1.06 + 6;
		} else me.up = y + D * 0.16;

		/* the walls are painted: on each floor the painted part of the wall is their part of that floor. e: {label, pct, parts: {kind: 0..1}} */
		me.paint = function (side, e) {
			var big = Object.keys(me.floors).map(function (k) { return me.floors[k]; }).sort(function (a, b) { return b.h - a.h; })[0];
			Object.keys(me.floors).forEach(function (k) {
				var F = me.floors[k], n = F.walls[side]; if (!n) return; var w = parseFloat(n.style.width), h = F.h, part = I.hidden || !e ? 0 : e.parts[k] || 0; I.empty(n);
				n.appendChild(face(w, h, function () {
					R('wall', 0, 0, w, h); if (part) R('i1', 0, 0, w * part, h); var cols = Math.max(3, Math.round(w / 30)), cw = w / cols, rows = Math.floor((h - 4) / 30), head = F === big && e ? Math.min(h * 0.4, 54) : 0; if (head) rows = Math.max(1, Math.floor((h - 8 - head) / 32));
					if (h > 22) for (var r = 0; r < Math.max(1, rows); r++) for (var c = 0; c < cols; c++) { var x = c * cw + cw * 0.28, ph = (h - head) / Math.max(1, rows), yy = head + r * ph + ph * 0.24, wh = Math.min(17, ph * 0.52), on = x + cw * 0.22 < w * part; R(on ? 'i0' : 'wl', x - 1.5, yy - 1.5, cw * 0.44 + 3, wh + 3, 1); R(on ? 'w' : 'wp', x, yy, cw * 0.44, wh); }
					if (head) { var fs = Math.min(head * 0.5, (w - 18) / (e.label.length * 0.58)); R('sign', 7, 7, w - 14, head - 6, 6); var t = T('ts', w / 2, 7 + (head - 6) / 2 + fs * 0.36, fs, e.label); t.setAttribute('font-weight', 800); }
				})); n.appendChild(el('div', 'sh'));
			});
		};
		/* one light, from the upper left: a wall is darker the further it looks away from it */
		me.yaw = function (t) {
			me.now = t; if (flat) return; var a = t * Math.PI / 180, s = Math.sin(a), c = Math.cos(a), dim = function (x, z) { return (0.4 * (1 - Math.max(0, -0.5 * x + 0.86 * z))).toFixed(3); };
			world.style.transform = 'rotateX(' + PITCH + 'deg) rotateY(' + t.toFixed(2) + 'deg)'; world.style.setProperty('--sr', dim(c, -s)); world.style.setProperty('--sb', dim(-s, -c)); world.style.setProperty('--sl', dim(-c, s)); if (o.onYaw) o.onYaw(t);
		};
		var spin = null;
		/* one move to a side and it stops; a finger can always take over */
		me.turn = function (t, ms, done) {
			if (spin) spin.off = true; var from = me.now, me2 = (spin = { off: false }); if (K.reduced() || !ms) { me.yaw(t); if (done) done(); return; } var t0 = performance.now();
			(function step(n) { if (me2.off) return; var p = Math.min(1, Math.max(0, (n - t0) / ms)), e = 1 - Math.pow(1 - p, 3.4); me.yaw(from + (t - from) * e); if (p < 1) requestAnimationFrame(step); else { me.yaw(t); if (done) done(); } })(t0);
		};
		me.stop = function () { if (spin) spin.off = true; };
		/* the floors come in from the ground up, the heavy ones slower, and the roof last */
		me.build = function (more) {
			var i = 0; shown.forEach(function (f) { var F = me.floors[f.id], t = function (dy) { return at3(0, -F.y - dy, 0); }; K.play(F.node, [{ transform: t(150 + i * 14), opacity: 0 }, { opacity: 1, offset: 0.3 }, { transform: t(0) }], 380 + F.h * 0.45, { delay: 40 + i * 70, easing: K.ease.spring }); i++; });
			if (me.roof) K.play(me.roof, [{ transform: at3(0, -me.top - me.gap - 120, 0), opacity: 0 }, { opacity: 1, offset: 0.35 }, { transform: at3(0, -me.top - me.gap, 0) }], 520, { delay: 90 + i * 70, easing: K.ease.spring }); if (more) more(i);
		};
		/* a floor taken out slides towards us, and back when another is */
		me.out = function (ids, play) { shown.forEach(function (f) { var F = me.floors[f.id], on = ids.indexOf(f.id) >= 0; if (F.isOut === on) return; F.isOut = on; var a = at3(0, -F.y, 0), b = at3(0, -F.y, D * 0.62), was = F.node.style.transform || a, to = on ? b : a; F.node.style.transform = to; F.node.classList.toggle('is-out', on); if (play) K.play(F.node, [{ transform: was }, { transform: to }], 420, { easing: K.ease.sheet }); }); };
		me.yaw(me.now); return me;
	};

	/* the ground it stands on: a round of turf that the house turns on, and the rock beneath it */
	I.plot = function (w, tone) {
		var s = w / 224, n = sv('svg', { 'class': 'i-plot i-k ' + (tone || 'k-land'), viewBox: '-112 -34 224 112', width: w, height: 112 * s, 'aria-hidden': 'true' }), was = G; G = n; into({ 'class': 'rk' }, function () { rock(4); }); var peb = n.querySelector('.peb'); if (peb) peb.remove();
		var d = 'M-107 1 C-106 -19 -58 -31 0 -31 C58 -31 106 -19 107 1 C106 15 66 27 0 27 C-66 27 -106 15 -107 1Z'; P('i3', d); var x = [101, 92, 84, 73, 62, 52, 40, 29, 17, 6, -6, -18, -28, -41, -51, -63, -73, -84, -93, -101], out = 'M-107 1 C-106 15 -66 27 0 27 C66 27 106 15 107 1'; x.forEach(function (a, i) { var y = 27 * Math.sqrt(Math.max(0, 1 - a * a / 11500)) + (i % 2 ? 11 : 4); out += 'L' + a + ' ' + y.toFixed(1); }); P('i2', out + 'Z');
		tree(-92, -6, 0.8, 'i1', 'i2'); tree(94, -10, 0.62, 'i0', 'i1'); bush(-76, 8, 8, 'i1', 'i2'); bush(80, 10, 7, 'i0', 'i1'); G = was; n.up = s; return n;
	};
	I.plotFront = function (w, tone) { var s = w / 224, n = sv('svg', { 'class': 'i-plot i-k ' + (tone || 'k-land'), viewBox: '-112 -34 224 112', width: w, height: 112 * s, 'aria-hidden': 'true' }), was = G; G = n; P('i4', 'M-16 14 Q-4 20 2 26 H26 Q14 19 6 12Z'); bush(-52, 21, 7, 'i1', 'i2'); bush(-38, 24, 6, 'i0', 'i1'); bush(56, 21, 6, 'i1', 'i2'); G = was; return n; };

	/* ---- what is owed: stones that hang under it. A stone's face is on the same scale as a floor's front ----
	   o: {loans: [{id, n, label, say}], scale (square pixels a pound), half (how far it may reach each side), under(x) (where the rock is)} */
	I.ballast = function (o) {
		var g = el('div', 'h-ball', null, { 'aria-hidden': 'true' }), me = { node: g, stones: {}, h: 0 }, list = o.loans.filter(function (l) { return l.n > 0; }).sort(function (a, b) { return b.n - a.n; }), p = o.pitch || 7, reach = {};
		if (!list.length) return me; var sz = function (l) { return I.hidden ? I.size(1, o.same * o.same / I.RATIO) : I.size(l.n, o.scale); }, big = list[0], bs = sz(big), side = [[], []], room = o.half - bs[0] / 2 - 12, wide = room > 34;
		function hang(l, x, top) {
			var s = sz(l), st = I.stone({ left: I.hidden ? 1 : l.n, scale: I.hidden ? o.same * o.same / I.RATIO : o.scale, tone: 'k-stone' }), from = o.under(x), n = Math.max(2, Math.ceil((top - from) / p) + 1), ch = I.chain(n, p), hold = el('div', 'st', [ch, el('div', 'st-s', st)], { css: 'transform:translate(' + x.toFixed(1) + 'px,' + top.toFixed(1) + 'px)', 'data-loan': l.id });
			st.style.left = -s[0] / 2 + 'px'; g.insertBefore(hold, g.firstChild); me.stones[l.id] = { node: hold, s: hold.lastChild, ch: ch, x: x, top: top, w: s[0], h: s[1], l: l, on: true }; me.h = Math.max(me.h, top + s[1]);
		}
		hang(big, 0, o.under(0) + 2.4 * p); if (o.plate && bs[0] > 104) { var b = me.stones[big.id]; b.plate = el('div', 'st-pl', [el('span', '', big.label), el('b', '', big.say)]); b.plate.style.transform = 'translate(-50%,-50%) translate(0,' + (bs[1] / 2 + 2) + 'px)'; b.node.appendChild(b.plate); }
		if (!wide) list.slice(1).forEach(function (l, i) { var s = sz(l); hang(l, (i % 2 ? 1 : -1) * (o.half * 0.8), o.under(o.half) + 20 + Math.floor(i / 2) * 34); });
		else list.slice(1).forEach(function (l, i) { side[i % 2].push(l); });
		side.forEach(function (ls, k) {
			var x = 0, tier = 0, y = 0, tall = 0; ls.forEach(function (l) { var s = sz(l); if (x && x + s[0] > room) { x = 0; tier++; y += tall + 3.2 * p; tall = 0; } var cx = (k ? 1 : -1) * (bs[0] / 2 + 14 + x + s[0] / 2 + (tier ? 7 : 0)), top = Math.max(o.under(cx) + 2.4 * p, 0) + y; if (tier) top = Math.max(top, y + 3 * p); hang(l, cx, top); x += s[0] + 9; tall = Math.max(tall, s[1]); });
		});
		/* how much is left of each at a month: a stone gets smaller where it hangs; at nothing its chain lets go */
		me.level = function (left, play) {
			var fell = []; Object.keys(me.stones).forEach(function (id) {
				var q = me.stones[id], v = left(id), on = v > 0, s = I.hidden ? 1 : Math.sqrt(v / q.l.n); if (on) q.s.style.transform = 'scale(' + s.toFixed(4) + ')'; if (q.plate) { q.plate.style.opacity = on && q.w * s > 104 ? 1 : 0; q.plate.style.transform = 'translate(-50%,-50%) translate(0,' + (q.h * s / 2 + 2).toFixed(1) + 'px)'; if (on) I.put(q.plate.lastChild, I.money({ currency: 'GBP' }, v)); }
				if (on === q.on) return; q.on = on; q.node.getAnimations().forEach(function (a) { a.cancel(); }); var t = 'translate(' + q.x + 'px,' + q.top + 'px)'; if (!on) fell.push(id); q.node.classList.toggle('gone', !on);
				if (play && !on) K.play(q.node, [{ transform: t, visibility: 'visible', easing: 'cubic-bezier(0.45, 0, 0.85, 0.55)' }, { transform: 'translate(' + (q.x * 1.12) + 'px,' + (q.top + 420) + 'px) rotate(' + (q.x < 0 ? -26 : 26) + 'deg)', visibility: 'visible' }], 620, { easing: 'linear', fill: 'none' }); else if (play) K.play(q.node, [{ transform: 'translate(' + q.x + 'px,' + (q.top + 260) + 'px)', opacity: 0 }, { transform: t, opacity: 1 }], 420);
			}); return fell;
		};
		return me;
	};

	/* ---- the sky it climbs through ---- */
	I.sky = function (host, W, H, o) {
		o = o || {}; I.empty(host); var far = [], put = function (n, x, y, k, cls) { n.style.left = x + 'px'; n.style.top = y + 'px'; var c = el('div', 'sk ' + (cls || ''), n); c.k = k; host.appendChild(c); far.push(c); return c; };
		host.appendChild(I.night(W, H, o.moon ? o.moon[0] : W * 0.5, o.moon ? o.moon[1] : 24));
		if (o.land !== false) { put(I.land(W, H * 0.4, '', 1), 0, H - 74, 0.5); put(I.land(W, H * 0.4, 'b', -0.8), 0, H - 34, 0.72); }
		(o.clouds || []).forEach(function (c) { put(I.cloud(c[2], c[3]), c[0] * W, c[1] * H, c[4]); });
		return { rise: function (px) { far.forEach(function (c) { c.style.transform = 'translateY(' + (px * c.k).toFixed(1) + 'px)'; }); }, drift: function (dx) { far.forEach(function (c) { c.style.translate = (dx * c.k * c.k).toFixed(1) + 'px 0'; }); } };
	};

	/* ---- a finger or the mouse on the scene: it leans with you and goes back, or, past a third of the way, turns to the next side ---- */
	I.reach = function (zone, h, o) {
		var x0 = 0, y0 = 0, from = 0, on = false, moved = false, lean = 0;
		zone.addEventListener('pointerdown', function (e) { if (e.button) return; on = true; moved = false; x0 = e.clientX; y0 = e.clientY; from = h.now; });
		zone.addEventListener('pointermove', function (e) {
			if (I.flat()) return; if (!on) { if (e.pointerType !== 'mouse' || K.reduced()) return; var r = zone.getBoundingClientRect(), t = ((e.clientX - r.left) / r.width - 0.5) * -8; if (Math.abs(t - lean) < 0.4) return; lean = t; h.turn(o.rest() + lean, 260); return; }
			var dx = e.clientX - x0; if (!moved && Math.abs(dx) < 7) return; if (!moved) { moved = true; h.stop(); try { zone.setPointerCapture(e.pointerId); } catch (q) { /* a made-up pointer */ } } h.yaw(from + dx * 0.36);
		});
		function end() { if (!on) return; on = false; if (moved) { zone.dataset.dragged = '1'; setTimeout(function () { delete zone.dataset.dragged; }, 60); var d = h.now - from; if (o.next && Math.abs(d) > 30) o.next(d < 0 ? 1 : -1); else h.turn(o.rest(), 520); } }
		zone.addEventListener('pointerup', end); zone.addEventListener('pointercancel', end); zone.addEventListener('pointerleave', function () { if (!on && lean) { lean = 0; h.turn(o.rest(), 420); } });
	};
	/* what flies from one place to another over the page: a slip in the kind's colour */
	I.slip = function (a, b, tone, say) {
		if (K.reduced() || !a || !b || !a.width) return Promise.resolve(); var n = el('span', 'k-over i-slip i-field i-k ' + tone, say, { 'aria-hidden': 'true' }); document.body.appendChild(n); var w = n.offsetWidth, h = n.offsetHeight, x0 = a.left + a.width / 2 - w / 2, y0 = a.top + a.height / 2 - h / 2, x1 = b.left + b.width / 2 - w / 2, y1 = b.top + b.height / 2 - h / 2, my = Math.min(y0, y1) - 46;
		return K.play(n, [{ transform: 'translate(' + x0 + 'px,' + y0 + 'px) scale(0.4)', opacity: 0 }, { transform: 'translate(' + (x0 + (x1 - x0) * 0.2) + 'px,' + my + 'px) scale(1)', opacity: 1, offset: 0.34 }, { transform: 'translate(' + x1 + 'px,' + y1 + 'px) scale(0.7)', opacity: 1, offset: 0.94 }, { transform: 'translate(' + x1 + 'px,' + y1 + 'px) scale(0.6)', opacity: 0 }], 720, { easing: 'cubic-bezier(0.4, 0, 0.2, 1)' }).then(function () { n.remove(); });
	};
	/* a calendar leaf: the day on its face, how long there is to wait on its back */
	I.cal = function (iso, back, tone) {
		var p = iso.split('-'), now = p[0] === '2026'; return el('span', 'lfc i-k ' + (tone || ''), [el('span', 'lfc-in', [el('span', 'lfc-f', [el('b', '', I.MONTHS[p[1] - 1] + (now ? '' : ' ' + p[0])), el('i', '', String(+p[2]))]), el('span', 'lfc-k', [el('i', '', back[0]), el('b', '', back[1])])])], { 'aria-hidden': 'true' });
	};
	/* the way from one page to the other, carrying what the hash carries */
	I.link = function (page, kind) { var h = location.hash; return location.pathname.replace(/-(home|assets)-/, '-' + page + '-') + '#' + (h.indexOf('dark') > 0 ? 'dark' : 'light') + (h.indexOf('calm') > 0 ? '&calm' : '') + (h.indexOf('flat') > 0 ? '&flat' : '') + (kind ? '&at=' + kind : ''); };
})();
