/* MA-496, option 1b, Floating islands: what every page of the option shares. window.I holds it.
   Drawing: I.isle (an island and what it carries), I.chain (its links), I.stone (what is owed), I.clouds, I.card (the credit card).
   Page: I.el, I.icon, I.words, I.sheet, I.edit, I.stats, I.event, I.details, I.slider, I.leaf, I.eye. */
(function () {
	'use strict';
	var NS = 'http://www.w3.org/2000/svg', I = (window.I = { hidden: false }), inside = document.getElementById('device'), hides = [];
	I.low = function () { return innerWidth < 760; };
	I.sv = function (name, at, kids) { var n = document.createElementNS(NS, name); Object.keys(at || {}).forEach(function (k) { n.setAttribute(k, at[k]); }); (kids || []).forEach(function (k) { n.appendChild(k); }); return n; };
	var sv = I.sv;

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
		grip: ['m9 7-5 5 5 5', 'm15 7 5 5-5 5'], rise: ['m5 12 7-7 7 7', 'M12 19V5'], overpaid: ['M12 17V3', 'm6 11 6 6 6-6', 'M19 21H5'], flag: ['M4 22V4a1 1 0 0 1 .4-.8A6 6 0 0 1 8 2c3 0 5 2 7.333 2q2 0 3.067-.8A1 1 0 0 1 20 4v10a1 1 0 0 1-.4.8A6 6 0 0 1 16 16c-3 0-5-2-8-2a6 6 0 0 0-4 1.528']
	};
	I.icon = function (name, cls) { return sv('svg', { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true', 'class': 'i-ic ' + (cls || '') }, IC[name].map(function (d) { return sv('path', { d: d }); })); };
	/* words into a node: while amounts are hidden every amount and share in them goes behind the app's own mask */
	var MONEY = /([₹£][\d,]+k?|\d+(?:\.\d+)?%)/;
	I.dots = function (t) { return String(t).replace(/ · /g, '\u00a0· ').replace(/\b(Mon|Tue|Wed|Thu|Fri|Sat|Sun) (?=\d)/g, '$1\u00a0').replace(/(\d) (?=(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\b)/g, '$1\u00a0'); };
	I.words = function (n, t) {
		I.dots(t).split(MONEY).forEach(function (w, i) {
			if (i % 2 && I.hidden) { var m = document.createElement('span'); m.className = 'mp-mask'; m.dataset.ccy = w[0] === '₹' ? 'INR' : w[0] === '£' ? 'GBP' : 'none'; n.appendChild(m); }
			else if (w) n.appendChild(document.createTextNode(w));
		}); return n;
	};
	I.plain = function (t) { return I.hidden ? String(t).replace(/[₹£][\d,]+k?|\d+(?:\.\d+)?%/g, 'hidden') : String(t); };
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
	var eye = document.querySelector('[data-testid="mp.head.hide"]') || (inside && inside.shadowRoot && inside.shadowRoot.querySelector('[aria-label="Hide amounts"]'));
	if (eye) eye.addEventListener('click', function () { I.hidden = !I.hidden; eye.setAttribute('aria-pressed', I.hidden); K.stop(); hides.forEach(function (go) { go(); }); });
	/* the page's own heading, too */
	Array.prototype.forEach.call(document.querySelectorAll('.mp-pagehead h1, .mp-pagehead p'), function (h) { Array.prototype.forEach.call(h.childNodes, function (n) { if (n.nodeType === 3) n.textContent = I.dots(n.textContent); }); });
	function calm() { document.documentElement.classList.toggle('i-calm', K.reduced()); } addEventListener('hashchange', calm); calm();

	/* ---- what a debt is: its colour, its drawing, its short name ---- */
	I.tone = function (kind) { return { Mortgage: 'k-c2', 'Home loan': 'k-c5', 'Car loan': 'k-c4', 'Personal loan': 'k-c3', 'Buy now, pay later': 'k-c1' }[kind] || 'k-hero'; };
	/* two of one kind never share a drawing while there are two to choose from; a loan still being drawn (pre-EMI) is always the one in scaffolding */
	I.things = function (debts) {
		var used = {}, PICK = { Mortgage: ['house'], 'Home loan': ['flats', 'arches'], 'Car loan': ['hatch', 'estate'], 'Personal loan': ['letter', 'door'], 'Buy now, pay later': ['phone'] }, out = {};
		debts.forEach(function (d) {
			if (/pre-EMI/.test(d.name)) { out[d.id] = 'scaffold'; return; }
			var p = PICK[d.kind] || ['letter'], i = used[d.kind] || 0; used[d.kind] = i + 1; out[d.id] = p[i % p.length];
		}); return out;
	};
	I.short = function (d) { if (d.kind === 'Mortgage') return 'Mortgage'; var m = d.name.match(/\(([^,)]+)/); if (m) return m[1]; if (d.kind === 'Car loan') return d.name.split(' · ')[0]; return d.name.split(' · ').pop(); };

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
	/* I.isle('house', {w: 240, tone: 'k-c2', seed: 1}) -> an svg; its ring is at .hook(x, y) from its own top left */
	I.isle = function (what, o) {
		o = o || {}; var s = (o.w || 112) / VB[2], svg = sv('svg', { 'class': 'i-isle i-k ' + (o.tone || ''), viewBox: VB.join(' '), width: VB[2] * s, height: VB[3] * s, 'aria-hidden': 'true' }), names = Object.keys(THINGS);
		var was = G; G = svg; into({ 'class': 'rk' }, function () { rock((o.seed || 0) + names.indexOf(what) * 7 + 3); }); turf(); into({ 'class': 'th' }, function () { (THINGS[what] || THINGS.letter)(); }); G = was;
		svg.hook = [-VB[0] * s, (HOOK + 5 - VB[1]) * s]; svg.up = (o.w || 112) / VB[2]; return svg;
	};
	/* the island's picture alone, small, for a row: half: true cuts it down the middle (half of a joint debt) */
	I.tile = function (what, tone, w) { var s = I.isle(what, { w: w || 52, tone: tone }); return el('span', 'i-tile i-field on-k i-k ' + tone, s, { 'aria-hidden': 'true' }); };
	I.mini = function (what, tone, w, half) { var s = I.isle(what, { w: w || 60, tone: tone }); if (half) s.classList.add('half'); return el('span', 'i-mini', s, { 'aria-hidden': 'true', css: 'width:' + (w || 60) + 'px' }); };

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

	/* what comes loose falls: faster the further it has to go, one small bounce, then it lies there. a and b are {x, y, r}; b is where it is drawn at rest */
	I.G = 'cubic-bezier(0.45, 0, 0.85, 0.55)';
	I.tof = function (y) { return 110 + 17 * Math.sqrt(Math.abs(y)); };
	I.at = function (q) { return 'translate(' + q.x.toFixed(1) + 'px,' + q.y.toFixed(1) + 'px) rotate(' + (q.r || 0) + 'deg) scale(' + (q.s || 1) + ')'; };
	I.fall = function (n, a, b, delay) {
		var t = I.tof(b.y - a.y), up = Math.min(7, Math.abs(b.y - a.y) * 0.07), all = t + 150, at = function (q, dy) { return I.at({ x: q.x, y: q.y - (dy || 0), r: q.r, s: q.s }); };
		return K.play(n, [{ transform: at(a), easing: I.G }, { transform: at(b), offset: t / all, easing: 'cubic-bezier(0.2, 0.7, 0.6, 1)' }, { transform: at(b, up), offset: (t + 70) / all, easing: 'cubic-bezier(0.5, 0, 0.9, 0.6)' }, { transform: at(b) }], all, { delay: delay || 0, easing: 'linear' });
	};
	/* let go: it starts up, settles once, and stands where it is to stay (up is how far, tilt how it leans) */
	I.lift = function (n, up, tilt, delay, z) { var t = function (y, r) { return 'translateY(' + y + 'px) rotate(' + r + 'deg)'; }; return K.play(n, [{ transform: z || t(0, 0), easing: 'cubic-bezier(0.2, 0.6, 0.4, 1)' }, { transform: t(-up - 12, tilt * 1.6), offset: 0.36, easing: 'cubic-bezier(0.4, 0, 0.6, 1)' }, { transform: t(-up + 4, tilt * 0.6), offset: 0.68, easing: 'cubic-bezier(0.4, 0, 0.6, 1)' }, { transform: t(-up, tilt) }], 780, { delay: delay || 0, easing: 'linear' }); };
	/* one debt paid off, on its own page. S: links, lie(i) where each ends up, isle, up, lock and lockTo. The stone goes, the lock or the last link gives, the
	   chain comes down, the island bobs up. Back again, everything goes home the way it came */
	I.loose = function (S, free, play) {
		if (!!S.free === !!free) return; S.free = free; if (!free) S.links.concat(S.isle, S.lock || []).forEach(function (n) { n.getAnimations().forEach(function (a) { a.cancel(); }); });
		S.links.forEach(function (g, i) { var b = S.lie(i); g.style.transform = free ? I.at(b) : ''; if (free && play) I.fall(g, { x: 0, y: 0, r: 0 }, b, 130 + (S.links.length - 1 - i) * 6); });
		if (S.lock) { S.lock.style.transform = free ? I.at(S.lockTo) : ''; if (free && play) I.fall(S.lock, { x: 0, y: 0, r: 0 }, S.lockTo, 150); }
		S.isle.style.transform = free ? 'translateY(' + -S.up + 'px) rotate(0deg)' : ''; if (free && play) I.lift(S.isle, S.up, 0.01, 120);
	};
	/* one line on the ground that says how to read the picture: [[mark, words], ...] */
	I.key = function (marks) { return el('p', 'm-key mp-foot', marks.map(function (m) { return el('span', '', [el('i', m[0], null, { 'aria-hidden': 'true' }), m[1]]); })); };
	/* the page is drawn, then its arrival plays: once the type is in, or a tenth of a second later without it */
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
	/* the credit card itself */
	I.card = function (o) {
		var chip = sv('svg', { 'class': 'chip', viewBox: '0 0 34 26', width: 34, height: 26, 'aria-hidden': 'true' }); chip.appendChild(sv('rect', { x: 1, y: 1, width: 32, height: 24, rx: 5 })); chip.appendChild(sv('path', { d: 'M1 9h10v8H1M33 9H23v8h10M11 9q0 -4 4 -4h4q4 0 4 4M11 17q0 4 4 4h4q4 0 4 -4M17 1v4M17 21v4' }));
		var wave = sv('svg', { 'class': 'wave', viewBox: '0 0 20 24', width: 17, height: 20, 'aria-hidden': 'true' }); wave.appendChild(sv('path', { d: 'M3 7q4 5 0 10M8 4q6 8 0 16M13 1q9 11 0 22' }));
		var art = sv('svg', { 'class': 'art', viewBox: '0 0 200 126', preserveAspectRatio: 'none', 'aria-hidden': 'true' }); art.appendChild(sv('path', { d: 'M0 92 Q40 70 84 86 T200 66 V126 H0Z' })); art.appendChild(sv('path', { 'class': 'b', d: 'M0 108 Q54 90 104 106 T200 92 V126 H0Z' }));
		return el('span', 'i-card ' + (o.cls || ''), [art, el('span', 'nm', o.name), chip, wave, el('span', 'who', o.who), el('span', 'amt', o.owes)]);
	};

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
	I.edit = function (label, was) {
		var i = el('input', '', null, { type: 'text', 'aria-label': label, autocomplete: 'off' }); i.value = I.hidden ? '' : was || '';
		var f = el('form', 'i-form', [i, el('p', 'mp-foot mp-ink2', 'The change is kept in the log, with who made it.'), el('div', 'acts', [el('button', 'mp-btn mp-btn-tinted', 'Cancel', { type: 'button', go: I.shut }), el('button', 'mp-btn mp-btn-primary', 'Save', { type: 'submit' })])]);
		f.addEventListener('submit', function (e) { e.preventDefault(); I.shut(); }); I.sheet((was ? 'Correct ' : 'Add ') + label.charAt(0).toLowerCase() + label.slice(1), f, { focus: i });
	};

	/* ---- the parts of a card ---- */
	I.head = function (title, aside) { return el('div', 'i-head', [el('h2', 'mp-hl', title), aside ? (typeof aside === 'string' ? el('span', 'mp-foot mp-ink2', aside) : aside) : null]); };
	I.more = function (label, go) { return el('button', 'i-more', [label, I.icon('right')], { type: 'button', go: go }); };
	/* a leaf off the calendar: '5 Dec' in the kind's colour */
	I.leaf = function (day, month, tone) { return el('span', 'i-leaf i-k ' + (tone || ''), [el('b', '', month), el('i', '', day)], { 'aria-hidden': 'true' }); };
	/* the stats: rows of {label, say, note, edit}; one block, hairlines for joints */
	I.stats = function (rows) { return el('div', 'i-stats', rows.map(function (s) { return el('div', 'st', [el('span', 'mp-foot mp-ink2', s.label), s.edit ? el('button', 'ed', [el('b', '', s.say), I.icon('pencil', 's')], { type: 'button', 'aria-label': 'Correct ' + s.label.toLowerCase() + ', ' + I.plain(s.say), go: function () { I.edit(s.label, s.say); } }) : el('b', '', s.say), el('span', 'mp-foot mp-ink2', s.note)], { 'data-stat': s.id }); })); };
	/* one row of what happened or is to come: mark is a leaf, an icon's name or a node */
	I.event = function (o) { var m = typeof o.mark === 'string' ? el('span', 'i-mark', I.icon(o.mark)) : o.mark, kids = [m, el('span', 'tx', [el('span', 'mp-sub', o.title), el('span', 'mp-foot mp-ink2', o.note)]), el('span', 'am', [o.tag ? el('span', 'i-tag', o.tag) : null, el('b', '', o.say)])]; return el(o.go ? 'button' : 'div', 'i-row', kids, o.go ? { type: 'button', go: o.go } : {}); };
	/* the two lines under a record: details (how many are on record, how many are not), files */
	/* o.events: {n, go} makes the events a third door, for a phone; o.say: a last word on the record itself */
	I.details = function (D, o) {
		o = o || {}; var on = D.details_on_record, off = D.details_not_on_record, line = function (d, say) { return el(d.edit ? 'button' : 'div', 'i-line', [el('span', '', d.label), say ? el('b', '', say) : el('span', 'mp-ink2', d.edit ? 'Add' : 'not on record'), d.edit ? I.icon('pencil', 's') : el('span', 'gap')], d.edit ? { type: 'button', 'aria-label': (say ? 'Correct ' : 'Add ') + d.label.toLowerCase(), go: function () { I.edit(d.label, say); } } : {}); };
		function all() { I.sheet('Key details', [el('div', 'i-lines', on.map(function (d) { return line(d, d.say); }).concat(off.map(function (d) { return line(d); }))), el('p', 'mp-foot mp-ink2 i-note', D.details_note), o.say ? el('p', 'mp-foot mp-ink2', o.say) : null]); }
		function files() { I.sheet('Files', [el('p', 'mp-sub', D.files.empty)]); }
		function door(icon, name, say, go) { return el('button', 'i-door', [I.icon(icon), el('span', 'tx', [el('b', '', name), el('span', 'mp-foot mp-ink2', say)]), I.icon('right')], { type: 'button', go: go }); }
		var short = I.low(), none = off.length + (short ? ' empty' : ' not' + (on.length ? '' : ' on record')), kept = D.files.rows.length;
		return el('div', 'i-two' + (short ? ' i-three' : ''), [short && o.events ? door('flag', 'Events', String(o.events.n), o.events.go) : null, door('list', short ? 'Details' : 'Key details', (on.length ? on.length + (short ? ' kept, ' : ' on record, ') : '') + none, all), door('clip', 'Files', kept ? kept + ' kept' : 'none yet', files)]);
	};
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
	I.count = function (iso) { var p = iso.split('-'); return p[0] * 12 + +p[1]; };
})();
