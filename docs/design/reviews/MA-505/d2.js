/* MA-505, option d2, The island through time, the twin of 1b. What a loan bought stands large on its rock, and the rock is the loan: its dark part is as much of it as is still owed. Turn the
   ground and the month turns; each payment turns a little more of the lender's stone into green ground of one's own, until the chain lets go.
   Held(make) builds one debt's page. The island is Hold (d2/hold.js, d2/paper.js without 3D); here are the sky and its season, the true range on the horizon, the figure, the ruler of dates, the
   words of the month in hand, the sheet on a phone, and the arrival. A place on the dial is a month's number, from 0, the day it was borrowed.
   make(P) -> { hold, tone, at(p) -> { name, say, line, pairs, key }, stops [{ at, id, name, short }], range, ruler, plates(p, phone), near { id: fn(p) }, acts, strip, cols, hid } */
(function () {
	'use strict';
	var el = D.el, sv = D.sv, H = D.host, root = document.documentElement;
	function clamp(a, x, b) { return Math.max(a, Math.min(b, x)); }
	function soft(x) { x = clamp(0, x, 1); return x * x * (3 - 2 * x); }
	/* the gold of the evening is the night theme's own amber, read once, as 1d.js reads the day's colours */
	(function () { var q = document.body.appendChild(document.createElement('i')); q.className = 't-dark'; q.hidden = true; root.style.setProperty('--gold', getComputedStyle(q).getPropertyValue('--mp-pause').trim()); q.remove(); })();

	(function () { var n = K.$('.mp-pagehead .pp'), a = K.$('.askp-t'), R = K.data; if (n && K.page !== 'mortgage' && /^On |^Paid|^Clear|ends/.test(n.textContent)) n.textContent = K.page === 'open' ? 'One balance, on ' + R.events.rows[0].title.split(' \u00b7 ')[1] : R.sub; if (a && /this (loan|card)/.test(a.textContent)) a.textContent = 'Ask about this'; })();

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
				if (c.d) { c.s.style.transitionDelay = Math.min(id, 7) * 14 + 'ms'; c.s.style.transform = 'translate3d(0,' + -10 * ch + '%,0)'; } else c.n.textContent = ch;
				if (c.fresh && !still) K.play(c.n, [{ opacity: 0 }, { opacity: 1 }], 240); c.fresh = false;
			});
			Object.keys(cells).forEach(function (id) { if (!seen[id]) { cells[id].n.remove(); delete cells[id]; } });
			if (still) { void box.offsetWidth; box.classList.remove('still'); }
		};
		return r;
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
	/* ---------- the sky: three hours of the day, the sun, two clouds, the range on the horizon, and the edge of a small world in the season of the month ---------- */
	var SEASON = ['winter', 'spring', 'summer', 'autumn'];
	function seasonOf(m) { return Math.floor((((m % 12) + 13) % 12) / 3); } /* Dec, Jan, Feb are 0 */
	function Sky(host, front, range) {
		var s = {}, hours = {}, land = [], sun = el('div', 't-sun', [el('i', 'glow'), el('i', 'day'), el('i', 'eve')]), a = cloud('one'), b = cloud('two'), globe = el('div', 't-globe'), stars = sv('svg', { 'class': 't-stars', width: '100%', height: '100%' }), k, die = 7, season = -1;
		function rnd() { die = (die * 16807) % 2147483647; return die / 2147483647; }
		for (k = 0; k < 46; k++) stars.appendChild(sv('circle', { cx: (rnd() * 100).toFixed(1) + '%', cy: (rnd() * 52).toFixed(1) + '%', r: (0.7 + rnd() * 1).toFixed(2), opacity: (0.4 + rnd() * 0.5).toFixed(2) }));
		D.empty(host); ['noon', 'dawn', 'gold'].forEach(function (h) { hours[h] = el('div', 't-h ' + h); });
		var lands = ['noon', 'dawn', 'gold'].map(function (h) { return el('div', 't-land ' + h); }), post = [sv('path', { 'class': 'p0' }), sv('path', { 'class': 'p1' }), sv('circle', { cx: 12, cy: 0, r: 5.5, 'class': 'd' })], mark = sv('svg', { 'class': 't-mark', width: 24 }, post);
		[hours.noon, hours.dawn, hours.gold, stars, sun, a, b].concat(lands).forEach(function (n) { host.appendChild(n); }); if (range) host.appendChild(mark);
		front.appendChild(globe); SEASON.forEach(function (n) { var g = el('div', 't-season ' + n, el('i', 'soil')); trees(n).forEach(function (t) { g.appendChild(t); }); land.push(globe.appendChild(g)); });
		/* the edge of the world: how far under its top it is at x */
		s.sag = 26; s.edge = function (x) { var A = s.w * 0.9, B = s.sag / (1 - Math.sqrt(1 - 0.25 / 0.81)); return B * (1 - Math.sqrt(Math.max(0, 1 - Math.pow((x - s.w / 2) / A, 2)))); };
		s.size = function (w, h, ground, way, tall, px) {
			s.w = w; s.h = h; s.way = way; s.ground = ground; s.sag = Math.min(26, 8 + w * 0.017); s.tall = tall; s.px = px; var A = w * 0.9, B = s.sag / (1 - Math.sqrt(1 - 0.25 / 0.81));
			globe.style.height = ground + 'px'; K.$$('.soil', globe).forEach(function (n) { n.style.cssText = 'left:' + (w / 2 - A) + 'px;width:' + 2 * A + 'px;height:' + Math.max(2 * B, ground * 2) + 'px;border-radius:' + A + 'px/' + B + 'px'; });
			K.$$('.t-tree', globe).forEach(function (n) { var x = w * n.dataset.at / 100, th = +n.getAttribute('height'); n.style.top = s.edge(x + 10) - th * 0.86 + 'px'; }); lands.forEach(function (n) { n.style.bottom = ground - s.sag - 2 + 'px'; n.style.height = tall + s.sag + 24 + 'px'; }); s.draw();
		};
		/* the range: a mountain of folded paper, as high at each month as what is left then, from the shore up, in one plane, over the ruler's own months. What has happened stands solid under a firm edge; what the
		   terms fix is thinner paper, its edge in dashes; the dots are the first plan. With amounts hidden it is level. Where the way down is not on record there is no mountain, only low cloud along the shore */
		s.y = function (p) { var q = range ? D.hidden ? 0.5 : range.left(p) : 0; return 20 + s.tall * (1 - q); };
		function path(l) { return 'M' + l.map(function (q) { return q[0].toFixed(1) + ' ' + q[1].toFixed(1); }).join('L'); }
		function edge(a, b) { var l = [], c = Math.max(2, Math.min(300, Math.round(b - a))), z; if (range.steps) l = range.steps.filter(function (q) { return q >= a && q <= b; }); else for (z = 0; z <= c; z++) l.push(a + (b - a) * z / c); return l.map(function (q) { return [s.px(q), s.y(q)]; }); }
		/* the folds of a part of it: from each crest a lit face under the edge, then a face in light and a face in shade down to the shore. The edge itself is never moved */
		function folds(g, a, b, base, id, cls) {
			var x0 = s.px(a), x1 = s.px(b), top = edge(a, b), step = clamp(13, s.tall * 0.3, 34), x = x0, l = [], f = ['', '', ''], i, d = 11, box = path(top.concat([[x1, base], [x0, base]])) + 'Z', n; if (x1 - x0 < 3) return; function die() { d = (d * 16807) % 2147483647; return d / 2147483647; }
			while (x < x1) { l.push([x, s.y(a + (b - a) * (x - x0) / (x1 - x0))]); x += step * (0.62 + die() * 0.76); } l.push([x1, s.y(b)]); var foot = l.map(function (q, k) { return k && k < l.length - 1 ? q[0] + (die() - 0.5) * step * 0.9 : q[0]; });
			for (i = 0; i < l.length - 1; i++) { var p = l[i], q = l[i + 1], h = base - (p[1] + q[1]) / 2, m = [p[0] + (q[0] - p[0]) * (0.3 + die() * 0.4), (p[1] + q[1]) / 2 + h * (0.2 + die() * 0.3)], u = [foot[i], base], v = [foot[i + 1], base]; if (h < 4) continue; f[0] += path([p, q, m]) + 'Z'; f[i % 2 ? 1 : 2] += path([p, m, u]) + 'Z'; f[1] += path([u, m, v]) + 'Z'; if (i % 3 === 0) f[2] += path([q, m, v]) + 'Z'; }
			n = sv('g', { 'class': cls }, [sv('clipPath', { id: id }, [sv('path', { d: box })]), sv('path', { d: box, 'class': 'h1' }), sv('g', { 'clip-path': 'url(#' + id + ')' }, [sv('path', { d: f[1], 'class': 'fm' }), sv('path', { d: f[2], 'class': 'fs' }), sv('path', { d: f[0], 'class': 'fl' })])]); g.appendChild(n);
		}
		/* low cloud along the shore, in two sheets */
		function bank(g, base, w) { var d = 29, k; function die() { d = (d * 16807) % 2147483647; return d / 2147483647; } for (k = 0; k < 2; k++) { var x = -20 - k * 14, r0 = s.tall * (k ? 0.3 : 0.44), t = 'M' + x + ' ' + (base + 4), y = base - s.tall * (k ? 0.02 : 0.3); t += 'V' + y.toFixed(1); while (x < w + 30) { var r = r0 * (0.6 + die() * 0.8); t += 'a' + r.toFixed(1) + ' ' + (r * 0.86).toFixed(1) + ' 0 0 1 ' + (r * 1.7).toFixed(1) + ' 0'; x += r * 1.7; } g.appendChild(sv('path', { d: t + 'V' + (base + 4) + 'Z', 'class': k ? 'm1' : 'm0' })); } }
		s.draw = function () {
			lands.forEach(function (n, k) {
				D.empty(n); var w = s.w, base = s.y0 = 20 + s.tall, g = sv('svg', { width: w, height: base + s.sag + 6 }), h, c; n.appendChild(g); if (!range) bank(g, base, w); g.appendChild(sv('path', { d: 'M0 ' + base + 'H' + w + 'V' + (base + s.sag + 6) + 'H0Z', 'class': 'h2' })); if (!range) return;
				if (range.ghost && !D.hidden && s.tall > 90) g.appendChild(sv('path', { d: path(range.ghost.map(function (q) { return [s.px(q[0]), 20 + s.tall * (1 - q[1])]; })), 'class': 'rg' }));
				/* its near end is a cliff, seen a little from the side */
				h = base - s.y(range.from); c = Math.min(24, h * 0.34); var x = s.px(range.from), y = base - h; g.appendChild(sv('path', { d: path([[x + 1, y], [x - c * 0.3, y + h * 0.16], [x - c * 0.5, y + h * 0.5], [x - c, base], [x + 1, base]]) + 'Z', 'class': 'hc' })); g.appendChild(sv('path', { d: path([[x - c * 0.3, y + h * 0.16], [x + 1, y + h * 0.42], [x - c * 0.3, base], [x - c, base], [x - c * 0.5, y + h * 0.5]]) + 'Z', 'class': 'hd' }));
				if (range.to > range.now) folds(g, range.now, range.to, base, 'd2-a' + k, 'next'); folds(g, range.from, range.now, base, 'd2-b' + k, 'done');
				if (range.to > range.now) g.appendChild(sv('path', { d: path(edge(range.now, range.to)), 'class': 'ra' })); if (range.now > range.from) g.appendChild(sv('path', { d: path(edge(range.from, range.now)), 'class': 're' }));
			}); if (s.at !== undefined) s.mark(s.at);
		};
		/* the month in hand: a post on the range, from the shore up to what is left then */
		s.mark = function (p) { s.at = p; if (!range || !s.px) return; var q = clamp(range.from, p, range.to), y = s.y(q), d = 'M12 ' + s.y0 + 'V' + y.toFixed(1); mark.setAttribute('height', s.y0 + 6); mark.style.transform = 'translate3d(' + (s.px(q) - 12).toFixed(1) + 'px,' + (s.h - s.ground + s.sag + 2 - (s.tall + s.sag + 24)).toFixed(1) + 'px,0)'; post[0].setAttribute('d', d); post[1].setAttribute('d', d); post[2].setAttribute('cy', y.toFixed(1)); };
		/* no star behind a word */
		s.clear = function (boxes) { K.$$('circle', stars).forEach(function (c) { var x = parseFloat(c.getAttribute('cx')) / 100 * s.w, y = parseFloat(c.getAttribute('cy')) / 100 * s.h; c.style.display = boxes.some(function (b) { return x > b.l - 10 && x < b.r + 10 && y > b.t - 8 && y < b.b + 8; }) ? 'none' : ''; }); };
		/* t: the hour, 0 the first day, 0.4 today, 1 the last; p how far along, 0..1, for the clouds */
		s.set = function (t, p) {
			var dawn = 1 - soft(t / 0.36), gold = soft((t - 0.42) / 0.5), q = s.way(t); hours.dawn.style.opacity = lands[1].style.opacity = dawn.toFixed(3); hours.gold.style.opacity = lands[2].style.opacity = gold.toFixed(3); sun.lastChild.style.opacity = Math.max(gold, dawn * 0.5).toFixed(3);
			sun.style.transform = 'translate3d(' + q.x.toFixed(1) + 'px,' + q.y.toFixed(1) + 'px,0)'; a.style.transform = 'translate3d(' + (s.w * 0.04 - p * 90).toFixed(1) + 'px,' + s.h * 0.3 + 'px,0)'; b.style.transform = 'translate3d(' + (s.w * 0.5 - p * 150).toFixed(1) + 'px,' + s.h * 0.56 + 'px,0) scale(0.7)';
		};
		/* the season changes only when the months go by slowly enough to be seen: a year that flies past does not flicker */
		s.season = function (i) { if (i === season) return; var was = land[season], n = land[i]; season = i; land.forEach(function (q) { q.classList.remove('on', 'was'); }); if (was) { was.classList.add('was'); setTimeout(function () { was.classList.remove('was'); }, 360); } globe.appendChild(n); void n.offsetWidth; n.classList.add('on'); };
		return s;
	}

	/* ---------- the ruler, along the edge of the world: a slider over every month, with a mark for everything that happened ---------- */
	function Ruler(host, o) {
		var W = 0, r = { pos: 0 }, down = null, last = null, svg = sv('svg', { 'aria-hidden': 'true' }), knob = el('i', 't-knob', D.icon('grip'), { 'aria-hidden': 'true' }), max = o.max;
		var rail = el('div', 't-rail', [svg, knob], { role: 'slider', tabindex: '0', 'aria-label': o.label, 'aria-valuemin': 0, 'aria-valuemax': max, 'data-hold': '1' }); host.appendChild(rail);
		r.px = function (p) { return r.pad + (W - 2 * r.pad) * (p - (o.from || 0)) / ((o.to || max) - (o.from || 0)); };
		function posOf(x) { return clamp(0, (o.from || 0) + ((o.to || max) - (o.from || 0)) * (x - r.pad) / (W - 2 * r.pad), max); }
		function y(x) { return r.top + o.edge(x) - o.edge(W / 2); } function arc(a, b) { var d = '', i, k = 24; for (i = 0; i <= k; i++) { var x = a + (b - a) * i / k; d += (i ? 'L' : 'M') + x.toFixed(1) + ' ' + y(x).toFixed(1); } return d; } function mark(x, a, b) { return 'M' + x.toFixed(1) + ' ' + (y(x) + a).toFixed(1) + ' v' + (b - a); }
		r.wide = function (w, pad) { W = w; r.pad = pad; };
		r.size = function (big) {
			r.top = 34; var t = r.px(o.today), end = r.px(o.to || max), done = '', next = '', words = [], room = [], a; D.empty(svg); svg.setAttribute('width', W); svg.setAttribute('height', 104);
			o.ticks.forEach(function (q) { if (q.at <= o.today) done += mark(r.px(q.at), -8, 8); else next += mark(r.px(q.at), -8, 8); }); svg.appendChild(sv('path', { d: arc(r.px(o.from || 0), t), 'class': o.blank ? 'line to' : 'line' })); if (end > t + 1) svg.appendChild(sv('path', { d: arc(t, end), 'class': 'line to' }));
			[['tick to', next], ['tick in', next], ['tick', done]].forEach(function (q) { if (q[1]) svg.appendChild(sv('path', { d: q[1], 'class': q[0] })); });
			var right = t > W - 100; svg.appendChild(sv('path', { d: mark(t, Math.min(-30, y(t + (right ? -52 : 52)) - y(t) - 31), 0), 'class': 'now' })); a = sv('text', { x: (t + (right ? -6 : 6)).toFixed(1), y: (Math.min(y(t), y(t + (right ? -52 : 52))) - 19).toFixed(1), 'text-anchor': right ? 'end' : 'start', 'class': 'td' }); a.textContent = 'Today'; svg.appendChild(a);
			o.ticks.forEach(function (q) { if (!q.short) return; var c = r.px(q.at), sub = big ? q.sub || '' : '', half = Math.max(q.short.length, sub.length) * (big ? 3.7 : 4), side = big ? 4 : 62, l = clamp(half + side, c, W - half - side); words.push({ c: l, l: l - half, r: l + half, t: q.short, s: sub, w: q.w || 1 }); });
			words.sort(function (p, q) { return q.w - p.w; }).forEach(function (z) { if (room.some(function (k) { return z.l < k.r + 12 && k.l < z.r + 12; })) return; room.push(z); [z.t, z.s].forEach(function (s, i) { if (!s) return; var n = sv('text', { x: z.c.toFixed(1), y: (y(z.c) + 34 + i * 17).toFixed(1), 'text-anchor': 'middle', 'class': i ? 'sub' : '' }); n.textContent = s; svg.appendChild(n); }); });
			r.set(r.pos);
		};
		r.set = function (p) { r.pos = p; if (!W) return; var x = r.px(clamp(0, p, max)); knob.style.transform = 'translate3d(' + (x - 16).toFixed(1) + 'px,' + (y(x) - 16).toFixed(1) + 'px,0)'; var i = Math.round(clamp(0, p, max)); if (i !== last) { last = i; rail.setAttribute('aria-valuenow', i); rail.setAttribute('aria-valuetext', D.plain(o.say(i))); } };
		r.redo = function () { last = null; r.set(r.pos); }; r.node = rail;
		function at(e) { return posOf(e.clientX - rail.getBoundingClientRect().left); } function snap(p) { var b = null, far = 13; o.ticks.forEach(function (q) { var l = Math.abs(r.px(q.at) - r.px(p)); if (l < far) { far = l; b = q.at; } }); return b === null ? Math.round(p) : b; }
		rail.addEventListener('pointerdown', function (e) { if (e.button) return; down = { x: e.clientX, far: false }; try { rail.setPointerCapture(e.pointerId); } catch (x) { /* a made-up pointer */ } o.go(snap(at(e)), 560); });
		rail.addEventListener('pointermove', function (e) { if (!down || (!down.far && Math.abs(e.clientX - down.x) < 5)) return; down.far = true; o.track(at(e)); });
		['pointerup', 'pointercancel'].forEach(function (k) { rail.addEventListener(k, function () { if (down && down.far) o.go(snap(r.pos), 240); down = null; }); });
		rail.addEventListener('keydown', function (e) { var i = Math.round(r.pos), j = o.jump || 12, t = { ArrowRight: i + 1, ArrowUp: i + 1, ArrowLeft: i - 1, ArrowDown: i - 1, PageUp: i + j, PageDown: i - j, Home: 0, End: max }[e.key]; if (t == null) return; e.preventDefault(); o.go(clamp(0, t, max), 340); });
		return r;
	}

	/* ---------- small parts every page uses ---------- */
	var P = {};
	P.sw = function (tone) { return el('i', 'sw ' + tone, null, { 'aria-hidden': 'true' }); };
	/* one bar, its parts from the left: [[tone, number], ...]. With amounts hidden there is no bar */
	P.bar = function (parts, of) { var all = of || parts.reduce(function (s, p) { return s + p[1]; }, 0) || 1; return D.hidden ? null : el('div', 'h-bar', parts.map(function (p) { return el('i', p[0], null, { css: 'width:' + 100 * p[1] / all + '%' }); }), { 'aria-hidden': 'true' }); };
	/* words in the chat: what would be sent is there to be read, finished and sent */
	P.chat = function (words, from, title, sub) {
		var i = el('input', 'p-in', null, { type: 'text', id: 'h-in', autocomplete: 'off', 'aria-label': 'Your message' }), f = el('form', 'p-form', [i, el('p', 'p-lab', sub || 'MyPaisa answers in the chat, and asks before it changes anything.'), el('div', 'p-acts', [el('button', 'mp-btn mp-btn-tinted', 'Cancel', { type: 'button', go: function () { D.shut(); } }), el('button', 'mp-btn p-save', 'Send', { type: 'submit' })])]);
		i.value = words; f.addEventListener('submit', function (e) { e.preventDefault(); D.shut(); }); D.pop(title || 'Say it in the chat', K.data.title, f, from); i.focus({ preventScroll: true }); try { i.setSelectionRange(words.length, words.length); } catch (x) { /* some fields have no caret */ }
	};
	P.button = function (ic, text, go, cls, at) { return el('button', 'fx-btn ' + (cls || ''), [ic ? (ic === 'turn' ? sv('svg', { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true', 'class': 'p-ic' }, ['M3 11a9 9 0 0 1 15-5.7L21 8', 'M21 3v5h-5', 'M21 13a9 9 0 0 1-15 5.7L3 16', 'M3 21v-5h5'].map(function (d) { return sv('path', { d: d }); })) : D.icon(ic)) : null, el('span', '', text)], Object.assign({ type: 'button', go: go }, at || {})); };
	P.update = function () { var R = K.data; return P.button('update', 'Update', function (e) { D.edit(R.valueNote[0].toUpperCase() + R.valueNote.slice(1), R.value.say, e.currentTarget); }, '', { 'aria-label': R.update, 'aria-haspopup': 'dialog' }); };
	P.ask = function () { var R = K.data; return P.button('info', 'Ask', function (e) { P.chat(R.ask + ': ', e.currentTarget, 'Ask about it'); }, '', { 'aria-label': R.ask, 'aria-haspopup': 'dialog' }); };
	/* events: each is a press that turns the island to its day */
	P.events = function (rows, go, all, aside) {
		return el('section', 'h-sec', [D.head('Events', all ? el('button', 'p-all', [el('span', '', all.text), D.icon('right')], { type: 'button', 'aria-haspopup': 'dialog', go: all.go }) : aside || null), el('ul', 'h-ev', rows.map(function (r) {
			var t = r.title.split(' \u00b7 '), kids = [el('span', 'mp-icontile tl', D.icon(r.ic || D.EVIC[r.id] || 'calendar', 's')), el('span', 'p-ev-t', [el('span', 'nm', r.title), r.note ? el('span', 'p-lab', r.note) : null]), el('span', 'p-ev-v', [r.next ? el('span', 'tinychip info', 'Next') : null, el('b', '', r.say)])];
			return el('li', '', r.at === undefined ? el('div', 'p-ev', kids) : el('button', 'p-ev', kids, { type: 'button', 'data-ev': r.id, 'aria-label': D.plain(r.title + ', ' + r.say + '. Turn the island to it'), go: function () { go(r.at); } }));
		}))], { 'aria-label': 'Events' });
	};
	P.details = function (note) { return el('section', 'h-sec', [D.head('Key details'), D.details(K.data), note ? el('p', 'h-note', [D.icon('info'), el('span', '', note, { raw: 1 })]) : null], { 'aria-label': 'Key details and files' }); };
	P.strip = function (label) { return el('section', 'h-strip p-fld', D.stats(K.data.stats.rows), { 'aria-label': label || K.data.stats.title }); };
	/* a list by years in a pop-up that scrolls: years [{ year, said, sub, rows: [{ on, what, say }] }] */
	P.years = function (title, sub, top, years, tone, from) {
		var out = [].concat(top || []), pop; if (years.length > 2) out.push(el('div', 'h-jump', years.map(function (y) { return el('button', '', y.year, { type: 'button', 'aria-label': 'Go to ' + y.year, go: function () { var b = pop.body, n = K.$('[data-year="' + y.year + '"]', b); if (pop.to) pop.to(1); b.scrollTo({ top: b.scrollTop + n.getBoundingClientRect().top - b.getBoundingClientRect().top, behavior: K.reduced() ? 'auto' : 'smooth' }); } }); })));
		years.forEach(function (y) { out.push(el('section', 'h-year', [el('h3', '', [el('span', '', y.year), el('span', 'p-lab', y.said)]), y.sub || null, el('ul', '', y.rows.map(function (r) { return el('li', r.what === 'Payment' ? '' : 'hot', [el('span', '', r.on), r.what === 'Payment' ? null : el('span', 'p-lab', r.what), el('b', '', r.say)]); }))], { 'data-year': y.year })); });
		pop = D.pop(title, sub, el('div', 'h-years', out), from, tone); return pop;
	};

	/* ================= the page ================= */
	window.Held = function (make) {
		var R = K.data, stage = H('stage'), tellBox = H('tell'), dialBox = H('dial'), scene = H('scene'), plateBox = H('plates'), side = H('side'), under = H('under'), g = null, L = null, sh = null, pos, at, nearId = null, phone = false, tall = false, up = 'low', busy = 0, coming = false;
		var o = make(Object.assign({ go: function (p, ms) { away(true); rise(); return go(p, ms || 620); }, near: function (id) { rise(); near(id); }, away: function () { away(); }, here: function () { return at; }, page: function () { return g; } }, P)), now = o.hold.now, max = o.hold.last, whole = !!o.hold.whole; pos = at = now;
		D.rec.style.setProperty('--c', D.paint(o.tone, 0)); D.rec.dataset.tone = o.tone; D.rec.classList.add('k-' + o.tone);
		function norm(p) { return o.norm ? o.norm(p) : p; }
		var closer = new Map(Object.entries(o.near)); function tale(id) { var f = closer.get(id); return typeof f === 'function' ? f(at, phone) : null; }

		/* ---------- the words of the month in hand ---------- */
		var name = el('h3', 't-name'), reel = Reel('t-fig'), line = el('p', 't-line'), pairs = el('div', 't-pairs'), extra = el('div', 't-extra'), acts = el('div', 't-acts', o.acts()), aloud = el('span', 'sr-only'), beside = el('div', 't-beside'), key = el('p', 't-key');
		var home = el('button', 't-home', [D.icon('today', 's'), el('span', '', 'Today')], { type: 'button', 'aria-label': 'Back to today', go: function () { away(true); go(whole ? g.to + (norm(Math.round(g.to)) === now ? 0 : 1) : now, 700); } }), back = el('button', 't-home t-back', [D.icon('away', 's'), el('span', '', 'All of it')], { type: 'button', 'aria-label': 'Back to all of it', go: function () { away(); } });
		var prev = turn('left', -1), next = turn('right', 1), who = el('div', 't-who', [el('p', 't-over', R.over + (/^On /.test(R.sub) ? ' \u00b7 on ' + R.sub.split(' \u00b7 ')[0].slice(3) : '')), el('h2', 't-title', R.title)]), chips = el('div', 't-chips', D.chips(R)), words = el('div', 't-words', [el('div', 't-sum', [el('p', '', [reel.node, aloud]), beside]), el('div', 't-when', [name, home, back]), line]), paper = el('i', 't-paper', null, { 'aria-hidden': 'true' }), all = el('a', 'r-back t-all', [D.icon('left', 's'), el('span', '', 'All debts')], { href: D.href('debts') });
		function turn(ic, by) { return el('button', 't-turn', D.icon(ic), { type: 'button', 'data-turn': by, go: function () { var t = step(by); if (t == null) return; if (nearId && !(nearId === 'pay')) away(true); go(t, nearId ? 380 : 620); } }); }
		/* one press goes to the next thing that happened; gone nearer to a payment, to the next month; a card turns over */
		function step(by) { if (whole) return Math.round(g ? g.to : 0) + by; if (nearId === 'pay') { var m = at + by; return m < 1 || m > max ? null : m; } var s = o.stops.filter(function (q) { return by > 0 ? q.at > at : q.at < at; }); return s.length ? (by > 0 ? s[0] : s[s.length - 1]).at : null; }
		function pair(p) { return el('div', 't-pair' + (p[2] ? ' has' : ''), [p[2] ? P.sw(p[2]) : null, el('span', 'l', p[0]), el('b', '', p[1], { raw: p[3] ? 1 : null })]); }
		function fill(q, still) {
			D.put(name, q.name); reel.set(q.say, still); D.put(line, D.hidden && q.hid || q.line || ''); line.hidden = !q.line; D.empty(pairs); (q.pairs || []).slice(0, 4).forEach(function (p) { pairs.appendChild(pair(p)); }); pairs.hidden = !(q.pairs || []).length; D.empty(extra); [].concat(q.extra || []).filter(Boolean).forEach(function (n) { extra.appendChild(n); }); extra.hidden = !extra.firstChild; aloud.textContent = D.plain(q.say);
		}
		var fast = false;
		function tell(still) {
			var q = nearId ? tale(nearId) : o.at(at, phone); if (!q) { nearId = null; if (g) g.near(null, K.reduced() ? 0 : 360); q = o.at(at, phone); } stage.classList.toggle('is-fast', fast); if (fast) { D.put(name, q.name); reel.set(q.say, true); return; } fill(q, still);
			/* nothing owed is a short figure: on a phone the one fact that explains it stands beside it */
			D.empty(beside); beside.hidden = !(phone && o.beside && at === now && !nearId); if (!beside.hidden) beside.appendChild(pair(o.beside));
			home.hidden = coming || !!nearId || at === now || !!o.still; back.hidden = !nearId; stage.classList.toggle('is-near', !!nearId); stage.classList.toggle('is-free', o.hold.rise !== null && o.hold.rise !== undefined && at >= o.hold.rise);
			[[prev, -1, 'Back to '], [next, 1, 'On to ']].forEach(function (b) { var t = step(b[1]); b[0].disabled = t == null; b[0].setAttribute('aria-label', t == null ? (b[1] > 0 ? 'This is the end' : 'This is the start') : whole ? 'Turn it over' : b[2] + (o.at(t).step || o.at(t).name)); });
		}
		function spoken(p) { var q = o.at(p); return q.name + '. ' + q.say; }

		/* ---------- time: the island, the ruler, the range, the sky and the words go together, whoever turns ---------- */
		var front = el('div', 't-front', null, { 'aria-hidden': 'true' }); stage.insertBefore(front, plateBox); var sky = Sky(H('sky'), front, o.range), dial = null, lastT = 0, lastP = 0;
		function follow(p) {
			if (typeof p !== 'number') p = pos; var q = norm(p), t = performance.now(), v = t > lastT ? Math.abs(p - lastP) / (t - lastT) * 1000 : 0, i; lastT = t; lastP = p; pos = p; i = norm(Math.round(p)); fast = v > (o.fast || 16) && !K.reduced(); var c = whole ? 0 : clamp(0, q, max);
			sky.set(o.hold.hour ? o.hour(q) : 0.4, max ? c / max : 0); if (!fast) sky.season(seasonOf(o.month(i))); sky.mark(o.ruler.at ? o.ruler.at(q) : q); if (dial) dial.set(o.slide ? o.slide(q) : q); if (i !== at && !coming) { at = i; tell(); } draw();
		}
		function go(p, ms) { if (!g) return Promise.resolve(); var my = ++busy; return Promise.resolve(g.go(p, K.reduced() ? 0 : ms || 460)).then(function () { if (my === busy) settle(); }); }
		var told = ''; function settle() { fast = false; at = norm(Math.round(pos)); sky.season(seasonOf(o.month(at))); tell(); var k = at + '|' + nearId; rings(); if (k === told) return; if (told) D.say(name.textContent + '. ' + aloud.textContent + '. ' + line.textContent); told = k; }
		function rings() { var l = (o.ring ? o.ring(at, nearId) : '').split(' '); K.$$('[data-stat],[data-ev]').forEach(function (n) { n.classList.toggle('p-on', l.indexOf(n.dataset.stat || n.dataset.ev) >= 0); }); }

		/* ---------- nearer, and away again ---------- */
		var opener = null;
		function near(id, focus) { if (!tale(id)) return; var was = nearId; if (!was) opener = document.activeElement; nearId = id; fast = false; g.near(id, K.reduced() ? 0 : 420); if (g.glow) g.glow(o.hold.sockets && o.hold.sockets.some(function (s) { return s.id === id; }) ? id : null); if (phone && sh && sh.height !== 'low') sh.to('low'); tell(); swap(was ? 0 : 1); if (phone) refit(); draw(); settle(); if (focus !== false) back.focus({ preventScroll: true }); }
		function away(quiet) { if (!nearId) return; var from = nearId; nearId = null; g.near(null, K.reduced() ? 0 : 360); if (g.glow) g.glow(null); var had = document.activeElement === back; tell(); if (phone) refit(); if (quiet) return; swap(-1); draw(); settle(); if (had) [opener, dial && dial.node].concat([].slice.call(stage.querySelectorAll('button.p-plate')), phone ? [] : [K.$('button', acts)], [stage]).some(function (n) { if (!n || n === document.body || !n.isConnected) return false; if (n === stage) n.tabIndex = -1; n.focus({ preventScroll: true }); return document.activeElement === n; });
			/* the plate that was pressed is made again with the next picture: the keyboard goes back to it */
			if (had) { var held = document.activeElement; requestAnimationFrame(function () { requestAnimationFrame(function () { var n = L && !nearId && L.node(from); if (n && n.tagName === 'BUTTON' && !n.inert && document.activeElement === held) n.focus({ preventScroll: true }); }); }); } }
		function swap(by) { [name, line, pairs, extra].forEach(function (x, i) { K.play(x, [{ opacity: 0, transform: 'translateX(' + by * 18 + 'px)' }, { opacity: 1, transform: 'none' }], 260, { delay: i * 30 }); }); }
		function rise() { if (phone && sh && sh.height !== 'low') sh.to('low'); if (!phone && K.scroller && K.scroller.scrollTop > 60) K.scroller.scrollTo({ top: 0, behavior: K.reduced() ? 'auto' : 'smooth' }); }

		/* ---------- the plates on the picture ---------- */
		var due = 0; function draw() { if (due) return; due = requestAnimationFrame(function () { due = 0; if (L && g) L.put(list()); }); }
		function list() { if (coming || (up !== 'low' && stage.classList.contains('short'))) return []; return (nearId ? (o.nearPlates ? o.nearPlates(nearId, at, phone) : []) : o.plates(at, phone, pos)).filter(function (p) { return p && (p.short || !stage.classList.contains('short')); }).map(function (p) { var a = g.at(p.part); if (!a || a.front === false) return null; return { id: p.id || p.part, text: p.text, sub: p.sub, x: phone && p.side === 'right' ? Math.min(a.x, stage.clientWidth - 118) : phone && p.room ? Math.max(a.x, p.room) : a.x, y: a.y + (p.dy || 0), r: p.r || 5, side: p.side || 'right', only: p.only || stage.classList.contains('short'), tone: p.tone, go: p.still ? null : p.go || function () { near(p.part); }, label: p.label || p.text + (p.sub ? ', ' + p.sub : '') + '. Go nearer' }; }).filter(Boolean); }
		function kept() { var b = plateBox.getBoundingClientRect(); return [words, dialBox, side].concat(phone ? [] : [all, who, pairs, acts, chips]).map(function (x) { var c = x.getBoundingClientRect(); return c.width && c.height && c.top < b.bottom ? { l: c.left - b.left, r: c.right - b.left, t: c.top - b.top, b: c.bottom - b.top } : null; }).filter(Boolean); }

		/* ---------- the room each part has ---------- */
		var at0 = 0, low = 0, GROUND = 104, RANGE = 90, tail = 0, later = 0;
		function pad() { var w = scene.clientWidth, foot = GROUND + (o.hold.rise === null && !o.hold.chained ? 8 : phone ? 17 : 30); return tall ? { top: tellBox.offsetTop + words.offsetTop + words.offsetHeight + (phone ? 6 : 12), right: 10, bottom: nearId ? GROUND - 6 : foot, left: 10 } : { top: nearId ? 30 : 16, right: w - tellBox.offsetLeft + 6, bottom: nearId ? GROUND - 10 : foot, left: Math.max(10, w * 0.045) }; }
		function size() {
			phone = !Sheet.wide(); tall = phone || D.rec.clientWidth < 940; stage.classList.toggle('tall', tall); var s = K.scroller; stage.style.height = stage.style.marginBottom = scene.style.height = '';
			if (phone && s) { at0 = Math.round(stage.getBoundingClientRect().top - s.getBoundingClientRect().top + s.scrollTop); low = sh ? sh.px('low') : 170; var view = s.clientHeight; stage.style.height = view + 'px'; tail = Math.min(0, at0 + stage.offsetHeight - s.scrollHeight); frame(Math.max(340, view - at0 - low + 30)); room(up); } else frame(stage.clientHeight);
		}
		/* everything that stands in the picture, for a picture h high */
		function frame(h) {
			var w = stage.clientWidth, foot = phone ? 26 : 0; GROUND = (phone ? 84 : 112) + foot; RANGE = phone ? Math.round(clamp(36, h * 0.16, o.range ? 78 : 40)) : o.range ? 132 : 76; [scene, H('sky'), front, plateBox].forEach(function (x) { x.style.height = h + 'px'; }); stage.classList.remove('short'); fit(w); if (phone && h - GROUND - tellBox.offsetTop - words.offsetTop - words.offsetHeight < 190) { stage.classList.add('short'); GROUND -= 4; RANGE = 30; fit(w); } dialBox.style.top = h - GROUND + 1 + 'px';
			dial.wide(w, phone ? 72 : 96); sky.size(w, h, GROUND, o.way ? function (t) { var q = o.way(t, tall); return { x: w * q[0], y: h * q[1] }; } : tall ? function (t) { return { x: w * (0.04 + 0.84 * t), y: h * 0.62 - Math.sin(Math.PI * clamp(0, 0.04 + t * 1.08, 1)) * h * 0.2 }; } : function (t) { return { x: w * (0.02 + 0.47 * t), y: h * 0.66 - Math.sin(Math.PI * clamp(0, 0.05 + t * 1.12, 1)) * h * 0.56 }; }, RANGE, dial.px);
			sky.clear(tall ? kept() : [{ l: tellBox.offsetLeft, r: w, t: 0, b: h }]); dial.size(!tall); if (g) { g.fit(pad()); follow(pos); }
		}
		function refit() { if (g) g.fit(pad(), K.reduced() ? 0 : 360); }
		/* the figure as large as its place allows, for the longest figure it will ever show here */
		function fit(w) { var probe = el('span', 't-probe', o.longest, { raw: 1 }); probe.textContent = o.longest; stage.appendChild(probe); var k = probe.offsetWidth / 100; probe.remove(); var wide = tall ? w - 32 - (phone ? (o.still ? 0 : 52) : 60) : tellBox.clientWidth, most = phone ? (stage.classList.contains('short') ? 46 : 64) : tall ? 88 : 104; stage.style.setProperty('--fig', Math.floor(Math.min(most, wide / k)) + 'px'); }
		function room(h) { if (!phone) return; var view = K.scroller.clientHeight; clearTimeout(later); stage.style.height = (h === 'low' || K.device === 'iphone' ? view - at0 : view) + 'px'; stage.style.marginBottom = tail + 'px'; }
		/* the sheet at half: the page goes up under its head by as much, and the picture stands on the sheet's edge as before */
		function lift(h) {
			if (!phone || !K.scroller || h === 'full') return; var s = K.scroller, high = h !== 'low', y; at0 = Math.round(stage.getBoundingClientRect().top - s.getBoundingClientRect().top + s.scrollTop); y = high && K.device !== 'iphone' ? at0 - 6 : 0; var was = scene.offsetHeight, now2 = Math.max(300, s.clientHeight - at0 + y - sh.px(h) + 30); up = h; clearTimeout(later); if (high) room(h); else later = setTimeout(function () { room('low'); }, K.reduced() ? 0 : 480);
			if (Math.abs(now2 - was) > 2) { frame(now2); if (!K.reduced()) [scene, H('sky'), front, dialBox, plateBox].forEach(function (x) { K.play(x, [{ transform: 'translateY(' + (was - now2) + 'px)' }, { transform: 'none' }], 420, { easing: K.ease.sheet }); }); } if (Math.abs(s.scrollTop - y) > 1) s.scrollTo({ top: y, behavior: K.reduced() ? 'auto' : 'smooth' });
		}

		/* ---------- where everything stands: on a laptop in the sky and under it, on a phone in the standing sheet ---------- */
		function stand() {
			if (sh) sh.free(); sh = null; phone = !Sheet.wide(); D.empty(tellBox); D.empty(under); (phone ? words : tellBox).appendChild(paper); if (!phone) { tellBox.appendChild(all); tellBox.appendChild(who); } tellBox.appendChild(words); var strip = o.strip(), cols = o.cols(), grid = el('div', 't-cols', cols.map(function (c) { return el('div', 't-col', c.filter(Boolean)); }), { css: '--n:' + cols.length });
			if (phone) {
				var fig = el('b', 't-hf', R.value.say), head = el('div', 't-hd', [el('span', 'nm', R.title), fig, el('span', 'ov', R.over), el('span', 'dy', o.headNote || R.valueNote)]), body = el('div', 't-bd', [pairs, acts, chips, strip, grid]);
				sh = Sheet.stand({ into: side, head: head, body: body, at: 'low', half: 0.5, label: R.title, onswipe: function (by) { var t = step(by); if (t != null) go(t, 560); }, onheight: function (h) { lift(h); } }); sh.node.classList.add('t-sht'); D.field(sh.node, o.tone, 0); sh.node.dataset.tone = o.tone; sh.node.style.setProperty('--hd', head.offsetHeight + 34 + 'px');
			} else { [pairs, extra, chips, acts].forEach(function (x) { tellBox.appendChild(x); }); under.appendChild(strip); under.appendChild(grid); } if (phone) words.appendChild(extra);
		}

		/* ---------- drawn at once, and again when the width, the light or the hiding changes ---------- */
		function paint(first) {
			D.above(!Sheet.wide()); if (first) build(); else if (D.hidden) D.say(''); /* what was read out last had its amounts in it */ stand(); tell(true); size(); if (g) g.hide(D.hidden); dial.redo(); draw(); rings();
		}
		function build() {
			dial = Ruler(dialBox, Object.assign({ edge: function (x) { return sky.edge(x); }, say: spoken, go: function (p, ms) { away(true); go(o.turned ? o.turned(p, g.to) : p, ms); }, track: function (p) { away(true); if (o.turned) { var t = Math.round(p); if (norm(Math.round(g.to)) !== t) go(o.turned(t, g.to), 420); } else { g.track ? g.track(p) : g.go(p, 0); } } }, o.ruler.set)); dialBox.insertBefore(prev, dial.node); dialBox.appendChild(next); dial.pos = pos; stage.classList.toggle('one', !!o.still);
			if (o.still) { dial.node.removeAttribute('role'); dial.node.removeAttribute('tabindex'); dial.node.setAttribute('aria-hidden', 'true'); dial.node.style.pointerEvents = 'none'; prev.hidden = next.hidden = true; }
		}
		D.draw(paint);
		g = window.Hold(Object.assign({ host: scene, tone: o.tone, night: D.dark(), hidden: D.hidden }, o.hold)); L = D.labels(plateBox, [], { avoid: kept }); g.fit(pad());
		g.on('move', follow); g.on('stop', function () { settle(); }); g.on('grab', function () { if (nearId && !(nearId === 'pay')) away(true); }); g.on('part', function (id) { if (id && typeof id === 'object') return go(id.at, 460); if (o.press && o.press(id, at)) return; if (closer.has(id)) near(id, false); else if (nearId) away(); }); g.on('frame', function () { cancelAnimationFrame(due); due = 0; if (L) L.put(list()); }); follow(pos); settle();
		document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !Sheet.now() && nearId) { e.preventDefault(); away(); } });
		var dark = D.dark(); addEventListener('hashchange', function () { if (D.dark() === dark) return; dark = D.dark(); g.night(dark); follow(pos); });
		D.eye(function () { g.faces(); });

		/* ---------- the arrival: the island is large in the middle, as it was on Debts, and takes its place while the months run up to today and the rest comes round it ---------- */
		function rest() { return [dialBox, plateBox].concat(phone ? side : under); }
		function middle(k) { var p = pad(), dx = scene.clientWidth / 2 - (p.left + (scene.clientWidth - p.left - p.right) / 2); return 'translate(' + (tall ? 0 : dx * 0.6 * k) + 'px,' + (tall ? 24 : 0) * k + 'px) scale(' + (1 + (tall ? 0.08 : 0.12) * k) + ')'; }
		function arrive() {
			scene.getAnimations().forEach(function (q) { q.cancel(); }); if (K.reduced()) return; var t0 = performance.now(); coming = true; stage.classList.add('is-coming'); tell(true); rest().forEach(function (x) { K.play(x, [{ opacity: 0 }, { opacity: 0 }], 2600, { fill: 'both' }); });
			(function wait() {
				if (!g.drawn && !g.flat && performance.now() - t0 < 2400) return requestAnimationFrame(wait); var over = false, end = function () { if (over) return; over = true; coming = false; K.later(function () { stage.classList.remove('is-coming'); }, 300); follow(); settle(); }; K.play(scene, [{ transform: middle(1) }, { transform: 'none' }], 700, { easing: K.ease.sheet }); Promise.resolve(g.arrive(600)).then(end); K.later(end, 2600);
				rest().forEach(function (x, i) { x.getAnimations().forEach(function (q) { q.cancel(); }); K.play(x, [{ opacity: 0, transform: x === side ? 'translateY(40px)' : 'translateY(10px)' }, { opacity: 1, transform: 'none' }], 300, { delay: 300 + i * 45, fill: 'backwards' }); });
			})();
		}
		/* back to Debts: the rest goes and the island comes forward to the middle, where the sky of Debts takes it */
		function leave(e) { if (K.reduced()) return; e.preventDefault(); var to = all.href; rest().forEach(function (x) { K.play(x, [{ opacity: 1 }, { opacity: 0 }], 180, { fill: 'both' }); }); K.play(scene, [{ transform: 'none' }, { transform: middle(1) }], 420, { easing: K.ease.sheet, fill: 'both' }).then(function () { if (/^(file|http)/.test(to) && window.LEAVE) location.href = to; else K.later(function () { K.stop(); arrive(); }, 260); }); }
		K.$$('.mp-pagehead .crumb').concat(all).forEach(function (a) { a.addEventListener('click', leave); });
		K.onPlay(function () { away(true); if (norm(Math.round(pos)) !== now) go(whole ? Math.round(g.to) + 1 : now, 0); arrive(); }); arrive(); Held.page = { g: g, go: go, near: near, away: away, sheet: function () { return sh; } };
	};
})();
