/* MA-501, option 1b, The island through time. The thing itself, on its own island, large, is the page. Turn the island and time turns with it: its rim is a dial of dates.
   Through(o) builds one record's page. The island is Grow (1b/grow.js), the lists are Facts (kit/facts.js); here are the sky, whose hour and season are the date's, the figure in
   it, the ruler of dates, the words of the date in front, the sheet on a phone, and the arrival.
   A place on the dial is a stop's number, from 0; between two stops it is a fraction, and the nearest stop is the one that is told: between two dates on record nothing is known.
   o.line(q, i), o.pairs(q, i)   the sentence and the pairs of a date, where the page has better words than the record's own
   o.near(id, q)                 what a part of the thing tells when it is pressed: { name, say, n, line, link }
   o.plates(q, i)                the plates on the picture: [{ id, part, text, sub, side, near }]
   o.under()                     the facts under the scene, column by column    o.share   a record with one date: { of, mine, rest, words } in the dial's place */
(function () {
	'use strict';
	var el = D.el, sv = D.sv, H = D.host, root = document.documentElement;
	function clamp(a, x, b) { return Math.max(a, Math.min(b, x)); }
	function soft(x) { x = clamp(0, x, 1); return x * x * (3 - 2 * x); }
	/* the gold of the evening is the night theme's own amber, read once, as 1d.js reads the day's colours */
	(function () { var q = document.body.appendChild(document.createElement('i')); q.className = 't-dark'; q.hidden = true; root.style.setProperty('--gold', getComputedStyle(q).getPropertyValue('--mp-pause').trim()); q.remove(); })();
	(function () { var a = K.$('.askp-t'), n = K.$('.mp-pagehead .pp'); if (n && /^Valued/.test(n.textContent)) n.textContent = K.data.over; if (a && /this (loan|card)/.test(a.textContent)) a.textContent = 'Ask about this'; })();

	/* ---------- the figure: each digit is a reel that turns to its next place; a comma stands still. Read out once, by the page, when it has stopped ---------- */
	function Reel(cls) {
		var box = el('span', 'reel ' + (cls || ''), null, { 'aria-hidden': 'true' }), cells = {}, now = null, r = { node: box };
		function cell(ch) { var d = /\d/.test(ch), n = document.createElement('i'), s = null, k; if (d) { s = n.appendChild(document.createElement('span')); for (k = 0; k < 10; k++) s.appendChild(document.createElement('b')).textContent = k; } else n.className = 'c'; return { n: n, s: s, d: d }; }
		r.set = function (text, still) {
			text = String(text); var words = !/\d/.test(text), key = text + '|' + D.hidden; if (key === now) return; now = key; box.classList.toggle('words', words);
			if (D.hidden || words) { D.put(box, text); cells = {}; return; }
			if (!Object.keys(cells).length) D.empty(box); box.classList.toggle('still', !!still);
			var a = text.split(''), seen = {};
			a.forEach(function (ch, i) {
				var id = a.length - i, c = cells[id]; if (c && c.d !== /\d/.test(ch)) { c.n.remove(); c = null; } if (!c) { c = cells[id] = cell(ch); c.fresh = true; } seen[id] = true;
				if (box.children[i] !== c.n) box.insertBefore(c.n, box.children[i] || null);
				if (c.d) { c.s.style.transitionDelay = Math.min(id, 7) * 14 + 'ms'; c.s.style.transform = 'translate3d(0,' + -10 * ch + '%,0)'; } else c.n.textContent = ch === ' ' ? '\u00a0' : ch;
				if (c.fresh && !still) K.play(c.n, [{ opacity: 0 }, { opacity: 1 }], 240); c.fresh = false;
			});
			Object.keys(cells).forEach(function (id) { if (!seen[id]) { cells[id].n.remove(); delete cells[id]; } });
			if (still) { void box.offsetWidth; box.classList.remove('still'); }
		};
		return r;
	}

	/* ---------- the sky: three hours of the day over one another, the sun on its way, two clouds, and the edge of a small world, in the season of the date ---------- */
	var PEAK = [[0, 128], [84, 78], [170, 132], [268, 54], [392, 138], [486, 96], [590, 146], [716, 112], [838, 156], [948, 122], [1074, 160], [1200, 116]];
	function far() {
		var shade = '', d = 'M' + PEAK.map(function (p) { return p.join(' '); }).join(' L') + ' V240 H0 Z', i;
		for (i = 1; i < PEAK.length - 1; i += 2) { var p = PEAK[i], v = PEAK[i + 1]; shade += 'M' + p.join(' ') + ' L' + v.join(' ') + ' L' + (p[0] + (v[0] - p[0]) * 0.22) + ' 240 L' + (p[0] - 8) + ' 190 Z '; }
		return sv('svg', { 'class': 't-far', viewBox: '0 0 1200 240', preserveAspectRatio: 'none' }, [sv('path', { d: d, 'class': 'h0' }), sv('path', { d: shade, 'class': 'h1' }), sv('path', { d: 'M0 190 C150 150 260 176 400 196 S700 214 860 184 S1100 168 1200 188 V240 H0 Z', 'class': 'h2' })]);
	}
	function cloud(cls) { return sv('svg', { 'class': 't-cloud ' + cls, viewBox: '0 0 160 56', width: 160, height: 56 }, [sv('path', { d: 'M18 50 a16 16 0 0 1 3-31 a25 25 0 0 1 47-5 a19 19 0 0 1 32 7 a15 15 0 0 1 28 9 a10 10 0 0 1 8 20 Z', 'class': 'a' }), sv('path', { d: 'M18 50 a16 16 0 0 1-13-11 c18 6 34-4 50 1 s40 2 56-2 s24 2 33-3 a10 10 0 0 1-8 15 Z', 'class': 'b' })]); }
	/* a few trees on the world's edge, cut from paper in two tones; the season gives them their colour, and winter takes the leaves and leaves the firs */
	function trees(season) {
		var list = [[2.6, 1.12, 0], [6.2, 0.74, 1], [10.6, 0.92, 0], [94.6, 0.76, 1], [97.6, 1.08, 0]], fir = season === 'winter';
		return list.map(function (t) {
			var c = fir || t[2] ? ['M0 0 h4 v9 h-4 z', 'M2 -46 L18 2 H-14 Z', 'M2 -46 L18 2 H4 Z'] : ['M0 -8 h4 v17 h-4 z', 'M2 -48 L17 -38 L20 -20 L10 -5 H-7 L-16 -20 L-12 -38 Z', 'M2 -48 L17 -38 L20 -20 L10 -5 H3 L6 -24 Z'];
			return sv('svg', { 'class': 't-tree', viewBox: '-20 -50 44 60', width: 44 * t[1], height: 60 * t[1], 'data-at': t[0], style: 'left:' + t[0] + '%' }, [sv('path', { d: c[0], 'class': 'k' }), sv('path', { d: c[1], 'class': 'l' }), sv('path', { d: c[2], 'class': 's' })]);
		});
	}
	var SEASON = ['winter', 'spring', 'summer', 'autumn'];
	function seasonOf(m) { return Math.floor((((m % 12) + 13) % 12) / 3); } /* Dec, Jan, Feb are 0 */
	function Sky(host, front) {
		var s = {}, hours = {}, land = [], quiet = [], sun = el('div', 't-sun', [el('i', 'glow'), el('i', 'day'), el('i', 'eve')]), a = cloud('one'), b = cloud('two'), globe = el('div', 't-globe'), stars = sv('svg', { 'class': 't-stars', width: '100%', height: '100%' }), k, die = 7;
		function rnd() { die = (die * 16807) % 2147483647; return die / 2147483647; }
		for (k = 0; k < 46; k++) stars.appendChild(sv('circle', { cx: (rnd() * 100).toFixed(1) + '%', cy: (rnd() * 52).toFixed(1) + '%', r: (0.7 + rnd() * 1).toFixed(2), opacity: (0.4 + rnd() * 0.5).toFixed(2) }));
		['noon', 'dawn', 'gold'].forEach(function (h) { hours[h] = host.appendChild(el('div', 't-h ' + h, el('div', 't-land', far()))); }); host.insertBefore(stars, hours.noon.nextSibling); D.empty(host);
		[hours.noon, hours.dawn, hours.gold, stars, sun, a, b].forEach(function (n) { host.appendChild(n); });
		/* the far land stands in front of the sun, so that it rises and sets behind it */
		var lands = ['noon', 'dawn', 'gold'].map(function (h) { var n = K.$('.t-land', hours[h]); n.classList.add(h); host.appendChild(n); return n; });
		/* on a laptop the words stand on one quiet ground: the hour's own colour, plain from top to foot, with the sky running into it as haze */
		['noon', 'dawn', 'gold'].forEach(function (h, i) { quiet[i] = host.appendChild(el('i', 't-quiet ' + h)); }); (front || host).appendChild(globe); SEASON.forEach(function (n) { var g = el('div', 't-season ' + n, el('i', 'soil')); trees(n).forEach(function (t) { g.appendChild(t); }); land.push(globe.appendChild(g)); });
		/* the edge of the world: how far under its top it is at x */
		s.sag = 26; s.edge = function (x) { var A = s.w * 0.9, B = s.sag / (1 - Math.sqrt(1 - 0.25 / 0.81)); return B * (1 - Math.sqrt(Math.max(0, 1 - Math.pow((x - s.w / 2) / A, 2)))); };
		s.size = function (w, h, ground, way) {
			s.w = w; s.h = h; s.way = way; s.sag = Math.min(26, 8 + w * 0.017); var A = w * 0.9, B = s.sag / (1 - Math.sqrt(1 - 0.25 / 0.81));
			globe.style.height = ground + 'px'; K.$$('.soil', globe).forEach(function (n) { n.style.cssText = 'left:' + (w / 2 - A) + 'px;width:' + 2 * A + 'px;height:' + Math.max(2 * B, ground * 2) + 'px;border-radius:' + A + 'px/' + B + 'px'; });
			K.$$('.t-tree', globe).forEach(function (n) { var x = w * n.dataset.at / 100, th = +n.getAttribute('height'); n.style.top = s.edge(x + 10) - th * 0.86 + 'px'; });
			lands.forEach(function (n) { n.style.bottom = ground - s.sag - 2 + 'px'; });
		};
		/* no star behind a word */
		s.clear = function (boxes) { K.$$('circle', stars).forEach(function (c) { var x = parseFloat(c.getAttribute('cx')) / 100 * s.w, y = parseFloat(c.getAttribute('cy')) / 100 * s.h; c.style.display = boxes.some(function (b) { return x > b.l - 10 && x < b.r + 10 && y > b.t - 8 && y < b.b + 8; }) ? 'none' : ''; }); };
		/* t: the hour, 0 the first day, 0.4 today, 1 the last. from, to, f: the season it comes from, the one it goes to, and how far; p: how far along the dial, for the clouds */
		s.set = function (t, from, to, f, p) {
			var dawn = 1 - soft(t / 0.36), gold = soft((t - 0.42) / 0.5), q = s.way(t); hours.dawn.style.opacity = lands[1].style.opacity = quiet[1].style.opacity = dawn.toFixed(3); hours.gold.style.opacity = lands[2].style.opacity = quiet[2].style.opacity = gold.toFixed(3); sun.lastChild.style.opacity = Math.max(gold, dawn * 0.5).toFixed(3);
			sun.style.transform = 'translate3d(' + q.x.toFixed(1) + 'px,' + q.y.toFixed(1) + 'px,0)'; a.style.transform = 'translate3d(' + (s.w * 0.04 - p * 26).toFixed(1) + 'px,' + s.h * 0.3 + 'px,0)'; b.style.transform = 'translate3d(' + (s.w * (s.w < 940 ? 0.72 : 0.4) - p * 30).toFixed(1) + 'px,' + s.h * (s.w < 940 ? 0.56 : 0.1) + 'px,0) scale(0.7)';
			var hi = Math.max(from, to), lo = Math.min(from, to); land.forEach(function (n, i) { n.style.opacity = i === lo && lo !== hi ? 1 : i === hi ? (lo === hi ? 1 : (hi === to ? f : 1 - f).toFixed(3)) : 0; });
		};
		return s;
	}

	/* ---------- the ruler of dates, along the edge of the world: a slider with a mark for everything that happened ---------- */
	function Ruler(host, S, o) {
		var X = S.stops.map(function (q) { return q.x; }), n = X.length, today = o.today, x0 = Math.min(X[0], S.flows.length ? S.flows[0].x : X[0]), x1 = Math.max(X[n - 1], today), W = 0, r = { pos: 0 }, down = null, last = -1;
		var svg = sv('svg', { 'aria-hidden': 'true' }), knob = el('i', 't-knob', D.icon('grip'), { 'aria-hidden': 'true' }), rail = el('div', 't-rail', [svg, knob], { role: 'slider', tabindex: '0', 'aria-label': 'Turn to another date', 'aria-valuemin': 0, 'aria-valuemax': n - 1, 'data-hold': '1' });
		host.appendChild(rail);
		function px(x) { return r.pad + (W - 2 * r.pad) * (x - x0) / (x1 - x0); }
		function xOf(p) { p = clamp(0, p, n - 1); var i = Math.min(n - 2, Math.floor(p)); return X[i] + (X[i + 1] - X[i]) * (p - i); }
		function posOf(px0) { var x = x0 + (x1 - x0) * (px0 - r.pad) / (W - 2 * r.pad), i = 0; if (x <= X[0]) return 0; if (x >= X[n - 1]) return n - 1; while (x > X[i + 1]) i++; return i + (x - X[i]) / (X[i + 1] - X[i]); }
		function y(x) { return r.top + o.edge(x) - o.edge(W / 2); }
		function arc(a, b) { var d = '', i, k = 24; for (i = 0; i <= k; i++) { var x = a + (b - a) * i / k; d += (i ? 'L' : 'M') + x.toFixed(1) + ' ' + y(x).toFixed(1); } return d; }
		function mark(x, a, b) { return 'M' + x.toFixed(1) + ' ' + (y(x) + a).toFixed(1) + ' v' + (b - a); }
		r.size = function (w, pad, big) {
			W = w; r.pad = pad; r.top = 34; var t = px(today), done = '', next = '', paid = '', out = '', words = [], end = px(x1), room = [], a; D.empty(svg); svg.setAttribute('width', w); svg.setAttribute('height', 104); svg.setAttribute('class', !big && n > 8 ? 'many' : '');
			S.stops.forEach(function (q) { if (q.done) done += mark(px(q.x), -8, 8); else next += mark(px(q.x), -8, 8); }); S.flows.forEach(function (f) { if (f.way === 'in') paid += big ? mark(px(f.x), 5, 11) : ''; else out += mark(px(f.x), -13, -2); });
			svg.appendChild(sv('path', { d: arc(px(x0), Math.min(t, end)), 'class': 'line' })); if (end > t + 1) svg.appendChild(sv('path', { d: arc(t, end), 'class': 'line to' }));
			if (S.flows.length > 1) { svg.appendChild(sv('path', { d: paid, 'class': 'pay' })); svg.appendChild(sv('path', { d: out, 'class': 'pay out' })); } svg.appendChild(sv('path', { d: next, 'class': 'tick to' })); svg.appendChild(sv('path', { d: next, 'class': 'tick in' })); svg.appendChild(sv('path', { d: done, 'class': 'tick' }));
			/* today's own flag stands above the line; the dates lie under it, the first and the last before the rest, and none so near that two touch */
			var right = t > w - 100; svg.appendChild(sv('path', { d: mark(t, Math.min(-30, y(t + (right ? -52 : 52)) - y(t) - 31), 0), 'class': 'now' })); a = sv('text', { x: (t + (right ? -6 : 6)).toFixed(1), y: (Math.min(y(t), y(t + (right ? -52 : 52))) - 19).toFixed(1), 'text-anchor': right ? 'end' : 'start', 'class': 'td' }); a.textContent = 'Today'; svg.appendChild(a);
			function put(x, text, sub, weight) { var c = px(x), half = Math.max(text.length, (sub || '').length) * (big ? 3.7 : 4), side = big ? 4 : 60, l = clamp(half + side, c, w - half - side); words.push({ c: l, l: l - half, r: l + half, t: text, s: sub, w: weight }); }
			var few = n <= 5; S.stops.forEach(function (q, i) { put(q.x, few ? o.name(q) : q.short, few && big ? q.short : '', i === 0 || i === n - 1 ? 3 : few ? 2 : i % 4 === 0 ? 1.5 : 1); });
			words.sort(function (p, q) { return q.w - p.w; }).forEach(function (z) { if (room.some(function (k) { return z.l < k.r + 12 && k.l < z.r + 12; })) return; room.push(z); [z.t, z.s].forEach(function (s, i) { if (!s) return; var n = sv('text', { x: z.c.toFixed(1), y: (y(z.c) + 34 + i * 17).toFixed(1), 'text-anchor': 'middle', 'class': i ? 'sub' : '' }); n.textContent = s; svg.appendChild(n); }); });
			r.set(r.pos);
		};
		r.set = function (p) { r.pos = p; if (!W) return; var x = px(xOf(p)); knob.style.transform = 'translate3d(' + (x - 16).toFixed(1) + 'px,' + (y(x) - 16).toFixed(1) + 'px,0)'; var i = Math.round(clamp(0, p, n - 1)); if (i !== last) { last = i; rail.setAttribute('aria-valuenow', i); rail.setAttribute('aria-valuetext', D.plain(o.say(i))); } };
		r.redo = function () { last = -1; r.set(r.pos); };
		function at(e) { return posOf(e.clientX - rail.getBoundingClientRect().left); }
		rail.addEventListener('pointerdown', function (e) { if (e.button) return; down = { x: e.clientX, far: false }; try { rail.setPointerCapture(e.pointerId); } catch (x) { /* a made-up pointer */ } o.go(Math.round(at(e)), 260); });
		rail.addEventListener('pointermove', function (e) { if (!down || (!down.far && Math.abs(e.clientX - down.x) < 5)) return; down.far = true; o.go(at(e), 0); });
		['pointerup', 'pointercancel'].forEach(function (k) { rail.addEventListener(k, function () { if (down && down.far) o.go(Math.round(r.pos), 240); down = null; }); });
		rail.addEventListener('keydown', function (e) { var i = Math.round(r.pos), t = { ArrowRight: i + 1, ArrowUp: i + 1, ArrowLeft: i - 1, ArrowDown: i - 1, PageUp: i + 4, PageDown: i - 4, Home: 0, End: n - 1 }[e.key]; if (t == null) return; e.preventDefault(); o.go(clamp(0, t, n - 1), 340); });
		r.node = rail; return r;
	}

	/* ---------- one date: in the ruler's place, this record's own share of the cash it is part of, along the same edge ---------- */
	function Share(host, o) {
		var svg = sv('svg', { 'aria-hidden': 'true' }), box = el('div', 't-share', [svg]), a = el('p', 'mine'), b = el('p', 'rest'), W = 0, s = { node: box }; host.appendChild(box); box.appendChild(a); box.appendChild(b);
		s.size = function (w, pad) {
			W = w; D.empty(svg); svg.setAttribute('width', w); svg.setAttribute('height', 60); function y(x) { return 24 + o.edge(x) - o.edge(w / 2); } function arc(p, q) { var d = '', i; for (i = 0; i <= 30; i++) { var x = p + (q - p) * i / 30; d += (i ? 'L' : 'M') + x.toFixed(1) + ' ' + y(x).toFixed(1); } return d; }
			var x0 = pad, x1 = w - pad, cut = x0 + (x1 - x0) * o.part, all = sv('path', { d: arc(x0, x1), 'class': 'edge' }); svg.appendChild(all); svg.appendChild(sv('path', { d: arc(x0, x1), 'class': D.hidden ? 'all hid' : 'all' })); if (!D.hidden) { svg.appendChild(sv('path', { d: arc(x0, cut), 'class': 'edge' })); s.bar = svg.appendChild(sv('path', { d: arc(x0, cut), 'class': 'own', pathLength: 1 })); }
			var few = w < 600; D.empty(a).appendChild(el('span', '', few && o.mine[2] || o.mine[0])); a.appendChild(el('b', '', o.mine[1])); D.empty(b).appendChild(el('span', '', few && o.rest[2] || o.rest[0])); b.appendChild(el('b', '', o.rest[1])); a.style.left = pad - 10 + 'px'; b.style.right = pad - 10 + 'px';
		};
		s.set = s.redo = function () {}; return s;
	}

	/* ================= the page ================= */
	window.Through = function (o) {
		var R = K.data, F = window.Facts(R), S = F.story, n = S.stops.length, one = n < 2, hereI = Math.max(0, S.stops.findIndex(function (q) { return q.id === S.here; })), TODAY = K.all.today, todayX = D.month(TODAY) + (+TODAY.slice(8, 10) - 1) / 31;
		var stage = H('stage'), tellBox = H('tell'), dialBox = H('dial'), scene = H('scene'), plateBox = H('plates'), side = H('side'), under = H('under'), g = null, L = null, sh = null, idx = hereI, pos = hereI, nearId = null, trying = null, phone = false, tall = false, up = 'low', busy = 0;
		o = Object.assign({ line: function (q) { return q.line; }, pairs: function (q) { return q.pairs; }, plates: function () { return []; }, near: function () { return null; }, under: function () { return [[F.events(4)], [F.whatif(tryIt), F.notes()], [F.details(), F.files()]]; } }, o(F, { tryIt: tryIt, open: open }));

		/* ---------- the words of the date in front ---------- */
		var name = el('h3', 't-name'), reel = Reel('t-fig'), line = el('p', 't-line'), pairs = el('div', 't-pairs'), acts = el('div', 't-acts'), aloud = el('p', 'sr-only'), link = el('div', 't-link');
		var home = el('button', 't-home', [D.icon('today', 's'), el('span', '', 'Latest')], { type: 'button', 'aria-label': 'Back to the latest figure on record', go: function () { away(); reset(); go(hereI, 560); } }), back = el('button', 't-home', [D.icon('left', 's'), el('span', '', 'All of it')], { type: 'button', 'aria-label': 'Back to all of it', go: function () { away(); } });
		var prev = turn('left', -1), next = turn('right', 1), who = el('div', 't-who', [el('p', 't-over', R.over), el('h2', 't-title', R.title)]), words = el('div', 't-words', [el('p', 't-sum', [reel.node, aloud]), el('div', 't-when', [name, home, back]), line]), tags = el('div', 't-tags'), paper = el('i', 't-paper', null, { 'aria-hidden': 'true' }), all = el('a', 'r-back t-all', [D.icon('left', 's'), el('span', '', 'All assets')], { href: '#' });
		function turn(ic, by) { return el('button', 't-turn', D.icon(ic), { type: 'button', 'data-turn': by, go: function () { away(); reset(); go(clamp(0, Math.round(pos) + by, n - 1), 340); } }); }
		function title(q) { return q.name + (q.day && !/^(Today|The keys)$/.test(q.name) ? ' · ' + q.day : ''); }
		function spoken(i) { var q = F.at(S.stops[i].id); return title(q) + ', ' + q.say; }
		function pair(p) { var tone = /^(owed|own|whole|in|grew)$/.test(p[2]) ? p[2] : '', way = p[2] === 'up' || p[2] === 'down' ? p[2] : ''; return el('div', 't-pair' + (tone ? ' has' : ''), [tone ? el('i', 'sw' + (p[3] ? ' owed' : ''), null, { css: 'background:var(--f-' + tone + ')' }) : null, el('span', 'l', p[0]), el('b', way, [way ? el('i', 'ar', way === 'up' ? '\u25b2' : '\u25bc', { 'aria-hidden': 'true' }) : null, p[1]], { raw: p[4] ? 1 : null })]); }
		function fill(q, still) {
			D.put(name, q.name0); reel.set(q.say, still); D.put(line, q.line || ''); line.hidden = !q.line; D.empty(pairs); (q.pairs || []).slice(0, 3).forEach(function (p) { pairs.appendChild(pair(p)); }); pairs.hidden = !(q.pairs || []).length; pairs.style.setProperty('--n', Math.min(3, (q.pairs || []).length)); D.empty(link); if (q.link) link.appendChild(q.link); link.hidden = !q.link; aloud.textContent = D.plain(q.say);
		}
		function tell(still) {
			var q = F.at(S.stops[idx].id), r;
			if (nearId && (r = o.near(nearId, q, idx))) fill({ name0: r.name, say: r.say, line: D.hidden && o.hid || r.line, link: r.link, pairs: r.pairs }, still);
			else if (trying) { r = trying.n != null ? F.money(trying.n) : trying.say; fill({ name0: F.tries.label + ' ' + (D.plain(trying.say) === D.plain(r) ? 'this' : trying.say), say: r, line: o.trying || 'Only to look at. The record has not changed.', pairs: trying.outs.filter(function (x) { return x[1] !== r; }).map(function (x) { return [x[0], x[1], x[2]]; }) }, still); }
			else fill({ name0: title(q), say: q.say, line: D.hidden && o.hid || o.line(q, idx), pairs: o.pairs(q, idx).concat(idx === hereI && R.alt ? [[{ '\u20b9': 'In rupees', '\u00a3': 'In pounds' }[R.alt.charAt(0)] || 'In your currency', R.alt, '']] : []) }, still);
			home.hidden = one || !!nearId || (idx === hereI && !trying); back.hidden = !nearId; stage.classList.toggle('is-next', !q.done); stage.classList.toggle('is-near', !!nearId); stage.classList.toggle('is-try', !!trying);
			prev.disabled = idx === 0; next.disabled = idx === n - 1; label(prev, idx - 1, 'Back to '); label(next, idx + 1, 'On to ');
		}
		function label(b, i, w) { b.setAttribute('aria-label', S.stops[i] ? w + title(F.at(S.stops[i].id)) : w === 'On to ' ? 'This is the last date' : 'This is the first date'); }

		/* ---------- time: the island, the ruler, the sky and the words go together, whoever turns ---------- */
		function hour(p) { return hereI ? (p <= hereI ? 0.4 * p / hereI : 0.4 + 0.6 * (p - hereI) / (n - 1 - hereI)) : n > 1 ? 0.4 + 0.6 * p / (n - 1) : 0.4; }
		var front = el('div', 't-front', null, { 'aria-hidden': 'true' }); stage.insertBefore(front, plateBox); var sky = Sky(H('sky'), front), dial = null, SE = S.stops.map(function (q) { return seasonOf(q.m); });
		var shone = 0.12; /* a page of one date: the sun goes where the finger takes it, in the picture and in the sky, and comes back */
		function follow(p) {
			p = place(p == null ? g.pos == null ? g.here : g.pos : p); pos = p; var c = clamp(0, p, n - 1), a = Math.min(Math.floor(c), n - 1), b = Math.min(a + 1, n - 1), i = Math.round(c); sky.set(clamp(0, one && g ? shone < 0.12 ? 0.4 * (shone + 0.35) / 0.47 : 0.4 + 0.6 * (shone - 0.12) / 0.88 : hour(c), 1), SE[a], SE[b], soft((c - a - 0.2) / 0.6), c); dial.set(c); if (i !== idx && !coming) { idx = i; if (nearId) away(true); tell(); } draw();
		}
		function place(h) { if (typeof h === 'number') return h; if (h && typeof h === 'object') return h.pos != null ? h.pos : h.i != null ? h.i : place(h.id); var i = S.stops.findIndex(function (q) { return q.id === h; }); return i < 0 ? idx : i; }
		function go(p, ms) { if (!g || one) return Promise.resolve(); var my = ++busy; return Promise.resolve(g.go(p % 1 ? p : S.stops[p].id, K.reduced() ? 0 : ms || 110)).then(function () { if (my === busy) settle(); }); }
		var told = ''; function settle() { var q = F.at(S.stops[idx].id), key = idx + '|' + nearId + '|' + (trying ? trying.say : ''); var nr = nearId && o.near(nearId, q, idx); F.light(nr ? nr.light || null : trying ? null : [q.keys, S.stops[idx].id].join(' ')); if (key === told) return; if (told) D.say(name.textContent + '. ' + aloud.textContent + '. ' + line.textContent); told = key; }
		function reset() { if (!trying) return; trying = null; if (g.what) g.what(null, K.reduced() ? 0 : 260); tell(); }
		/* What if: the figure in the sky answers, and the island goes to the date the answer is for */
		var tried = 0; function tryIt(s) { var was = trying; trying = s; if (nearId) away(true); if (s && !was) tried = idx; var to = s ? S.stops.findIndex(function (q) { return q.id === s.id; }) : tried; if (g.what) g.what(s && !s.id ? s.n : null, K.reduced() ? 0 : 260); tell(); if (to >= 0 && to !== idx) go(to, 420); else settle(); }

		function open(words) { return el('a', 't-go', [el('span', '', words), D.icon('right', 's')], { href: '#', go: function (e) { e.preventDefault(); D.say(words); } }); }

		/* ---------- nearer, and away again ---------- */
		function near(id) { if (!o.near(id, F.at(S.stops[idx].id), idx)) return; reset(); nearId = id; if (g.light) g.light(id); g.near(id, K.reduced() ? 0 : 340); if (one && g.fall) g.fall(620); tell(); swap(1); draw(); settle(); if (phone && sh && sh.height !== 'low') sh.to('low'); back.focus({ preventScroll: true }); }
		function away(quiet) { if (!nearId) return; nearId = null; if (g.light) g.light(null); g.near(null, K.reduced() ? 0 : 300); if (quiet) return; var had = document.activeElement === back; tell(); swap(-1); draw(); settle(); if (had) (one ? K.$('button', acts) || back : dial.node).focus({ preventScroll: true }); }
		function swap(by) { [name, line, pairs, link].forEach(function (x, i) { K.play(x, [{ opacity: 0, transform: 'translateX(' + by * 18 + 'px)' }, { opacity: 1, transform: 'none' }], 260, { delay: i * 30 }); }); }

		/* the keyboard of a phone: what is over the page goes up by as much as it takes */
		if (window.visualViewport) ['resize', 'scroll'].forEach(function (e) { visualViewport.addEventListener(e, function () { var v = visualViewport, k = Math.round(innerHeight - v.height - v.offsetTop); document.documentElement.style.setProperty('--t-keys', (k > 80 && v.scale < 1.05 ? k : 0) + 'px'); }); });

		/* ---------- the plates on the picture ---------- */
		var due = 0, coming = false; function draw() { if (due) return; due = requestAnimationFrame(function () { due = 0; if (L && g) L.put(list()); }); }
		function list() { if (nearId || trying || (up !== 'low' && stage.classList.contains('short'))) return []; return o.plates(F.at(S.stops[idx].id), idx, phone).map(function (p) { var a = g.at(p.part), f; if (!a || a.front === false) return null; if (p.dx != null) { f = g.foot(); a = { x: f.x + p.dx * f.r, y: a.y }; } if (phone) a = { x: a.x, y: Math.max(a.y, tellBox.offsetTop + words.offsetTop + words.offsetHeight + 34) }; return { id: p.id || p.part, text: p.text, sub: p.sub, x: a.x, y: a.y, r: p.r || 6, side: p.side || 'left', only: p.only, tone: p.tone, go: p.still ? null : function () { near(p.id && o.near(p.id, F.at(S.stops[idx].id), idx) ? p.id : p.part); }, label: p.text + (p.sub ? ', ' + p.sub : '') + (p.still ? '' : '. Go nearer') }; }).filter(Boolean).map(function (p, i, all) { var b = all[i - 1]; if (phone && b && p.side === b.side) p.y = Math.max(p.y, b.y + (b.sub ? 54 : 48)); return p; }); }
		function kept() { var b = plateBox.getBoundingClientRect(); return [words, dialBox, side].concat(phone ? [] : [all, who, pairs, acts, tags]).map(function (x) { var c = x.getBoundingClientRect(); return c.width && c.height && c.top < b.bottom ? { l: c.left - b.left, r: c.right - b.left, t: c.top - b.top, b: c.bottom - b.top } : null; }).filter(Boolean); }

		/* ---------- the room each part has ---------- */
		var at0 = 0, low = 0, GROUND = 104, tail = 0, later = 0;
		function pad() { var w = scene.clientWidth, over = tellBox.offsetTop + words.offsetTop + words.offsetHeight + 12, sunk = phone ? clamp(0, 210 - (scene.clientHeight - GROUND - over), 58) : 0; /* where there is little room the rock goes down behind the near ground, so that what stands on it stays large */ return tall ? { top: over, right: 10, bottom: GROUND + (phone ? 26 : 34) - 12 - sunk, left: 10 } : { top: 18, right: w - tellBox.offsetLeft + 6, bottom: GROUND - 14, left: Math.max(10, w * 0.055) }; }
		function size() {
			phone = !Sheet.wide(); tall = phone || D.rec.clientWidth < 940; stage.classList.toggle('tall', tall); var s = K.scroller; stage.style.height = stage.style.marginBottom = scene.style.height = '';
			if (phone && s) { at0 = Math.round(stage.getBoundingClientRect().top - s.getBoundingClientRect().top + s.scrollTop); low = sh ? sh.px('low') : 170; var view = s.clientHeight; stage.style.height = view + 'px'; tail = Math.min(0, at0 + stage.offsetHeight - s.scrollHeight); frame(Math.max(340, view - at0 - low + 30)); room(up); } else frame(stage.clientHeight);
		}
		/* everything that stands in the picture, for a picture h high */
		function frame(h) {
			var w = stage.clientWidth, foot = phone ? 26 : 0; GROUND = (phone ? (one ? 100 : 86) : one ? 86 : 112) + foot; [scene, H('sky'), front, plateBox].forEach(function (x) { x.style.height = h + 'px'; }); dialBox.style.top = h - GROUND + (one ? 0 : 1) + 'px'; stage.classList.remove('short'); fit(w); if (phone && h - GROUND - tellBox.offsetTop - words.offsetTop - words.offsetHeight < 170) stage.classList.add('short');
			sky.size(w, h, GROUND, tall ? function (t) { return { x: w * (0.04 + 0.84 * t), y: h * 0.66 - Math.sin(Math.PI * clamp(0, 0.04 + t * 1.08, 1)) * h * 0.2 }; } : function (t) { return { x: w * (0.02 + 0.42 * t), y: h * 0.72 - Math.sin(Math.PI * clamp(0, 0.05 + t * 1.12, 1)) * h * 0.66 }; });
			sky.clear(tall ? kept() : [{ l: tellBox.offsetLeft, r: w, t: 0, b: h }]); dial.size(w, phone ? (one ? 30 : 66) : 96, !tall); if (g) { g.fit(pad()); follow(pos); }
		}
		/* the figure as large as its place allows, for the longest figure it will ever show here */
		function fit(w) { var long = S.stops.reduce(function (a, q) { return q.say.length > a.length ? q.say : a; }, ''), probe = el('span', 't-probe', long, { raw: 1 }); probe.textContent = long; stage.appendChild(probe); var k = probe.offsetWidth / 100; probe.remove(); var wide = tall ? w - 32 - (phone ? 0 : 60) : tellBox.clientWidth, most = phone ? (K.scroller && up !== 'low' ? 48 : 66) : tall ? 88 : 104; stage.style.setProperty('--fig', Math.floor(Math.min(most, wide / k)) + 'px'); }
		function room(h) { if (!phone) return; var view = K.scroller.clientHeight; clearTimeout(later); stage.style.height = (h === 'low' || K.device === 'iphone' ? view - at0 : view) + 'px'; stage.style.marginBottom = tail + 'px'; }
		/* the sheet at half: the page goes up under its head by as much, and the picture stands on the sheet's edge as before */
		function lift(h) {
			if (!phone || !K.scroller || h === 'full') return; var s = K.scroller, high = h !== 'low', y; at0 = Math.round(stage.getBoundingClientRect().top - s.getBoundingClientRect().top + s.scrollTop); y = high && K.device !== 'iphone' ? at0 - 6 : 0; var was = scene.offsetHeight, now = Math.max(300, s.clientHeight - at0 + y - sh.px(h) + 30); up = h; clearTimeout(later); if (high) room(h); else later = setTimeout(function () { room('low'); }, K.reduced() ? 0 : 480);
			if (Math.abs(now - was) > 2) { frame(now); if (!K.reduced()) [scene, H('sky'), front, dialBox, plateBox].forEach(function (x) { K.play(x, [{ transform: 'translateY(' + (was - now) + 'px)' }, { transform: 'none' }], 420, { easing: K.ease.sheet }); }); } if (Math.abs(s.scrollTop - y) > 1) s.scrollTo({ top: y, behavior: K.reduced() ? 'auto' : 'smooth' });
		}

		/* ---------- where everything stands: on a laptop in the sky and under it, on a phone in the standing sheet ---------- */
		var strip = null, cols = null;
		function facts() { if (strip) return; strip = F.strip(); tags.appendChild(F.lead({ plain: true })); cols = o.under().map(function (c) { return c.filter(Boolean); }).filter(function (c) { return c.length; }); acts.appendChild(F.actions()); }
		function stand() {
			facts(); if (sh) sh.free(); sh = null; phone = !Sheet.wide(); D.empty(tellBox); D.empty(under); (phone ? words : tellBox).appendChild(paper); if (!phone) { tellBox.appendChild(all); tellBox.appendChild(who); } tellBox.appendChild(words); var grid = el('div', 't-cols', cols.map(function (c) { return el('div', 't-col', c); }), { css: '--n:' + cols.length });
			if (phone) {
				var fig = el('b', 't-hf', R.value), head = el('div', 't-hd', [el('span', 'nm', R.title), fig, el('span', 'ov', R.over), el('span', 'dy', F.at(S.here).short)]), body = el('div', 't-bd', [pairs, link, acts, tags, strip, grid]);
				sh = Sheet.stand({ into: side, head: head, body: body, at: 'low', half: 0.5, label: R.title, onswipe: one ? null : function (by) { reset(); go(clamp(0, Math.round(pos) + by, n - 1), 340); }, onheight: function (h) { lift(h); } }); sh.node.classList.add('t-sht'); F.field(sh.node); sh.node.dataset.tone = S.tone; sh.node.style.setProperty('--hd', head.offsetHeight + 34 + 'px');
			} else { [pairs, link, tags, acts].forEach(function (x) { tellBox.appendChild(x); }); under.appendChild(strip); under.appendChild(grid); }
		}

		/* ---------- drawn at once, and again when the width, the light or the hiding changes ---------- */
		var wasPhone = null;
		function paint(first) {
			D.above(!Sheet.wide()); if (first) build(); if (wasPhone !== !Sheet.wide()) { stand(); wasPhone = phone; } if (sh) { var f = K.$('.t-hf', sh.node); if (f) D.put(f, R.value); } tell(true); size(); if (g) { if (g.hide) g.hide(D.hidden); } dial.redo(); draw();
		}
		function build() {
			if (one) dial = Share(dialBox, Object.assign({ edge: sky_edge }, o.share)); else { dial = Ruler(dialBox, S, { today: todayX, edge: sky_edge, say: spoken, name: function (q) { return F.at(q.id).name; }, go: function (p, ms) { away(); reset(); go(p, ms); } }); dialBox.insertBefore(prev, dial.node); dialBox.appendChild(next); }
			function sky_edge(x) { return sky.edge(x); }
			dial.pos = pos; stage.classList.toggle('one', one); F.on('stop', function (id) { var i = S.stops.findIndex(function (q) { return q.id === id; }); if (i < 0) return; away(); reset(); if (phone && sh.height === 'full') sh.to('half'); up2(); go(i, 560); });
			function up2() { if (!phone && K.scroller && K.scroller.scrollTop > 60) K.scroller.scrollTo({ top: 0, behavior: K.reduced() ? 'auto' : 'smooth' }); }
			/* a fact in the strip: the island goes to its date, or nearer to its part */
			F.on('press', function (key) { var to = (o.press || {})[key]; if (!to) return; away(); reset(); if (phone && sh.height !== 'low') sh.to('low'); up2(); go(to.at == null ? hereI : place(to.at), 480).then(function () { if (to.near) near(to.near); }); });
		}
		D.draw(paint);
		g = window.Grow({ host: scene, record: R, story: S, night: D.dark(), calm: K.reduced() }); g.hide && g.hide(D.hidden); L = D.labels(plateBox, [], { avoid: kept }); g.fit(pad());
		g.on('move', follow); g.on('stop', function () { settle(); }); g.on('part', function (id) { id = id && id.id || id; if (id) near(id); else away(); }); g.on('frame', function () { draw(); if (one && Math.abs(g.sun - shone) > 0.002) { shone = g.sun; follow(pos); } }); follow(pos); settle();
		document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !Sheet.now()) { if (nearId) { e.preventDefault(); away(); } else if (trying) { e.preventDefault(); reset(); } } });
		var dark = D.dark(); addEventListener('hashchange', function () { if (D.dark() === dark) return; dark = D.dark(); if (g.night) g.night(dark); follow(pos); });

		/* ---------- the arrival: the island is large in the middle, as it was on Assets, and takes its place while the rest comes round it. Its way through time is the island's own ---------- */
		function rest() { return [dialBox, plateBox].concat(phone ? side : under); }
		function forward(ms) { var p = pad(), dx = scene.clientWidth / 2 - (p.left + (scene.clientWidth - p.left - p.right) / 2); return K.play(scene, [{ transform: 'none' }, { transform: 'translate(' + (tall ? 0 : dx * 0.8) + 'px,' + (tall ? 26 : 10) + 'px) scale(1.2)' }], ms, { easing: K.ease.sheet, fill: 'both' }); }
		/* the figure is there from the first moment, on paper, and stays today's while time runs up to it */
		function arrive() {
			scene.getAnimations().forEach(function (q) { q.cancel(); });
			if (K.reduced()) { stage.classList.remove('is-come'); return; } var t0 = performance.now(); stage.classList.add('is-come'); coming = true; rest().forEach(function (x) { K.play(x, [{ opacity: 0 }, { opacity: 0 }], 2600, { fill: 'both' }); });
			(function wait() { if (!g.drawn && !g.flat && performance.now() - t0 < 2400) return requestAnimationFrame(wait); var over = false, end = function () { if (over) return; over = true; coming = false; follow(); settle(); }; K.later(function () { stage.classList.remove('is-come'); }, 440); if (g.arrive) { Promise.resolve(g.arrive(880)).then(end); K.later(end, 2600); } else K.later(end, 900);
				rest().forEach(function (x, i) { x.getAnimations().forEach(function (q) { q.cancel(); }); K.play(x, [{ opacity: 0, transform: x === side ? 'translateY(40px)' : 'translateY(10px)' }, { opacity: 1, transform: 'none' }], 320, { delay: 330 + i * 45, fill: 'backwards' }); }); if (one && dial.bar) K.play(dial.bar, [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], 560, { delay: 360 }); })();
		}
		/* back to Assets: the rest goes, the island comes forward to the middle; there is no page behind it here, so it then arrives again */
		function leave() { if (K.reduced()) return; rest().forEach(function (x) { K.play(x, [{ opacity: 1 }, { opacity: 0 }], 180, { fill: 'both' }); }); stage.classList.add('is-come'); forward(420).then(function () { K.later(function () { K.stop(); arrive(); }, 260); }); }
		K.$$('.mp-pagehead .crumb').concat(all).forEach(function (a) { a.addEventListener('click', function (e) { e.preventDefault(); leave(); }); });
		K.onPlay(function () { away(); reset(); if (idx !== hereI) go(hereI, 0); arrive(); }); arrive(); Through.page = { F: F, g: g, go: go, near: near, away: away, sheet: function () { return sh; } };
	};
})();
