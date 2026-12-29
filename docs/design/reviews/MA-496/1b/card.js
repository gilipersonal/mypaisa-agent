/* MA-496, option 1b: the credit card's own page. The card is the island. A statement is a stone, and its chain has a link for each day to
   the day it is due; paid in full, the top link snaps, the chain lies down along its own days and the card floats free. */
(function () {
	'use strict';
	var D = K.data, el = I.el, sv = I.sv, H = I.host, scene = H('scene'), pic = H('pic'), TONE = 'k-hero', st = {}, ev = {}, S = null, OWES = D.value.n > 0;
	D.stats.rows.forEach(function (r) { st[r.id] = r; }); D.events.rows.forEach(function (e) { ev[e.id] = e; });
	var REST = OWES ? 0 : 1, step = REST, BILL = num(st.statement.say), LEAST = num(st.minimum.say);
	function num(s) { return +String(s).replace(/[^\d.]/g, ''); }
	/* 'Sun 1 Nov' -> its day in the year, for the lengths along the ground */
	function day(s) { var p = String(s).match(/(\d+) (\w{3})/), c = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334], i = I.MONTHS.indexOf(p[2]); return { n: c[i] + +p[1], d: p[1], m: p[2], say: p[1] + ' ' + p[2] }; }
	function gap(a, b) { return (b.n - a.n + 365) % 365; }
	var A = day(st.statement.note), B = day(st.minimum.note), C = day(st.next.say), E = day(st.next.note), N1 = gap(A, B), N2 = gap(C, E), ALL = gap(A, E), P = day(st.paid.note);

	/* ---- the harbour on the card's top edge, and the rock under its foot; 0,0 is the middle of the edge, the card is 302 wide ---- */
	function p(g, c, d, w) { var n = sv('path', { 'class': c, d: d }); if (w) n.setAttribute('stroke-width', w); g.appendChild(n); }
	function harbour(cw) {
		var s = cw / 302, g = sv('svg', { 'class': 'i-k ' + TONE, viewBox: '-205 -90 410 110', width: 410 * s, height: 110 * s, 'aria-hidden': 'true' });
		/* the jetty runs out over nothing, and a boat is moored to it in the air */
		p(g, 'l0', 'M-158 0V14M-172 -1V12M-144 1V12', 2.6); p(g, 'i0', 'M-180 -5H-120V1H-180Z'); p(g, 'i3', 'M-180 -8H-120V-4H-180Z'); p(g, 'l0', 'M-176 -8v-7M-160 -8v-7M-144 -8v-7', 2.2); p(g, 'l0', 'M-176 -13Q-186 -2 -190 0', 1.1);
		/* the ground: turf over the card's edge */
		p(g, 'i3', 'M-147 3C-146 -8 -84 -13 0 -13C84 -13 146 -8 147 3Z');
		var d = 'M-147 0C-120 -1 120 -1 147 0', x = 147, i = 0; for (; x > -147; x -= 9.8, i++) d += 'L' + x.toFixed(1) + ' ' + (i % 2 ? 11 - (i % 3) * 2 : 4); p(g, 'i2', d + 'Z');
		/* a tree bent by the wind, bushes */
		p(g, 'i0', 'M-101 -5L-98 -24L-108 -33L-105 -35L-96 -28L-93 -40H-90L-92 -25L-94 -5Z'); p(g, 'i1', 'M-121 -36q-6 -10 5 -14q2 -13 16 -12q11 -8 20 2q14 2 10 14q6 9 -5 13q-8 6 -17 1q-10 7 -18 0q-9 2 -11 -4Z'); p(g, 'i2', 'M-116 -41q-2 -7 6 -9q2 -9 13 -8q7 -5 13 1q-8 1 -9 7q-9 0 -10 7q-8 -2 -13 2Z');
		p(g, 'i1', 'M-74 -4q-1 -8 7 -8q4 -7 11 -2q9 -1 8 10Z'); p(g, 'i0', 'M-52 -3q0 -6 6 -6q5 -5 10 0q6 0 6 6Z');
		/* a keeper's cottage with a washing line of nets */
		p(g, 'i2', 'M60 -4L70 -8V-27L64 -36L57 -26Z'); p(g, 'i4', 'M20 -4V-26H60V-4Z'); p(g, 'i1', 'M16 -25L26 -42H64L60 -25Z'); p(g, 'i0', 'M60 -25L64 -42L74 -27L71 -25L65 -34L62 -23Z'); p(g, 'l0', 'M20 -31H61M23 -36.500H62', 0.9); p(g, 'i0', 'M30 -41v-9h7v9Z'); p(g, 'i1', 'M36 -4V-19h9V-4Z'); p(g, 'i0', 'M23.500 -20.500h9v9h-9ZM48.500 -20.500h9v9h-9Z'); p(g, 'w', 'M24.700 -19.300h6.600v6.600h-6.600ZM49.700 -19.300h6.600v6.600h-6.600Z'); p(g, 'l0', 'M28 -19.300v6.600M53 -19.300v6.600', 0.9);
		p(g, 'l0', 'M-22 -5V-22M10 -6V-22M-22 -21Q-6 -15 10 -21', 1.2); p(g, 'l1', 'M-18 -19.500V-9M-12 -18V-7M-6 -17.500V-7M0 -17.700V-7M5 -19V-9M-18 -14L-12 -12L-6 -12L0 -12L5 -14M-18 -9L-12 -7H0L5 -9', 0.9);
		/* the lighthouse */
		p(g, 'i4', 'M93 -4L98 -61H114L119 -4Z'); p(g, 'i2', 'M107 -61H114L119 -4H109Z'); p(g, 'i1', 'M94.200 -18L95.500 -32H116.500L117.800 -18ZM96.800 -47L98 -61H114L115.200 -47Z'); p(g, 'i0', 'M107.500 -61H114L115.200 -47H108.200ZM108.600 -32H116.500L117.800 -18H109Z'); p(g, 'i0', 'M93 -65H119V-61H93Z'); p(g, 'l0', 'M94 -65v-6M100 -65v-6M112 -65v-6M118 -65v-6M93 -71H119', 1.2); p(g, 'i0', 'M100 -80H112V-65H100Z'); p(g, 'w', 'M101.500 -78.500H105.200V-66H101.500ZM106.800 -78.500H110.500V-66H106.800Z'); p(g, 'i1', 'M97 -79Q99 -88 106 -88T115 -79Z'); p(g, 'l0', 'M106 -88V-91', 2); p(g, 'i0', 'M102 -4V-11q4 -6 8 0V-4Z'); p(g, 'w', 'M104 -43h4v6h-4Z');
		p(g, 'i1', 'M120 -4q0 -7 7 -7q4 -5 9 0q6 1 6 8Z');
		return g;
	}
	/* the boat rides level in the air whatever the card does */
	function boat(w) { var g = sv('svg', { 'class': 'i-k ' + TONE, viewBox: '-26 -52 52 66', width: w, height: w * 66 / 52, 'aria-hidden': 'true' }); p(g, 'l0', 'M0 0V-50', 2); p(g, 'i4', 'M2 -47Q22 -26 21 -6H2Z'); p(g, 'i2', 'M2 -14Q14 -13 20.500 -14Q21.500 -10 21 -6H2Z'); p(g, 'i3', 'M-2 -40Q-14 -22 -17 -6H-2Z'); p(g, 'i1', 'M-24 -2H25Q21 10 12 12H-12Q-21 9 -24 -2Z'); p(g, 'i0', 'M-21 5H23Q19 11 12 12H-12Q-18 10 -21 5Z'); p(g, 'i4', 'M-24 -3H25V-0.500H-24Z'); p(g, 'i1', 'M0 -52l9 3l-9 3Z'); return g; }
	function rock(cw, rh) {
		var g = sv('svg', { 'class': 'i-k ' + TONE, viewBox: '-151 -12 302 62', width: cw, height: rh * 62 / 50, preserveAspectRatio: 'none', 'aria-hidden': 'true' });
		p(g, 'i1', 'M-143 -12L-136 6L-118 9L-107 21L-84 23L-68 33L-46 35L-27 44L0 47L22 43L46 38L66 29L90 26L108 13L130 9L143 -12Z');
		p(g, 'i0', 'M34 -12L24 8L36 18L18 30L8 47L22 43L46 38L66 29L90 26L108 13L130 9L143 -12Z');
		p(g, 'i2', 'M-143 -12L-136 6L-118 9L-100 -2L-92 -12ZM-92 4L-107 21L-84 23L-64 10ZM-52 14L-68 33L-46 35L-30 20ZM-18 24L-27 44L-4 46L0 32Z'); p(g, 'i1', 'M74 -4L90 26L108 13L100 -6ZM48 16L46 38L66 29L62 14Z');
		p(g, 'l0', 'M-60 2l9 8l-5 9M-24 0l7 11l-6 9l5 8M-120 -2l8 7', 1.2); p(g, 'l0', 'M-128 9q-4 9 1 17M-88 24q-3 9 2 15M-56 36q-2 6 1 11M78 29q4 8 0 14M118 13q4 7 0 14M34 42q3 6 1 10', 1.3);
		p(g, 'i1', 'M-112 36l9 -3l4 7l-8 4ZM-78 47l5 -2l2 4l-5 2Z'); p(g, 'i0', 'M96 38l7 -4l6 5l-5 6l-7 -2Z');
		return g;
	}
	/* thin turning lines, as on a real card */
	function guilloche() { var g = sv('svg', { 'class': 'guil', viewBox: '0 0 302 190', preserveAspectRatio: 'none', 'aria-hidden': 'true' }), d = '', i; for (i = 0; i < 13; i++) d += 'M' + (302 - i * 9) + ' 0Q' + (170 + i * 9) + ' ' + (52 + i * 5) + ' 302 ' + (70 + i * 7); g.appendChild(sv('path', { d: d })); return g; }

	/* ---- the picture ---- */
	function draw() {
		var wide = K.$('.m-top').offsetWidth >= 940, W = pic.offsetWidth, o0 = wide ? 0 : Math.max(0, Math.round((W - 460) / 2)), hid = I.hidden; S = { wide: wide }; I.empty(scene); scene.className = 'm-scene' + (wide ? ' wide' : ''); scene.appendChild(I.night(W, 420, wide ? 34 : W - 26, wide ? 30 : 118));
		var h = wide ? Math.max(690, Math.ceil(K.$('.m-rest').lastElementChild.getBoundingClientRect().bottom - K.$('.m-head').getBoundingClientRect().top) + 16) : 0, cw = wide ? 268 : 172, ch = cw / 1.586, q = wide ? 1 : 0.66, cx = W / 2 + Math.min(W, wide ? 9999 : 460) * 0.06, u = Math.min((W - (wide ? 110 : 44)) / ALL, wide ? 8 : 5.9), ax = (W - u * ALL) / 2;
		var sw = wide ? 124 : 108, sh = sw / I.RATIO, scale = sw * sh / BILL, len = N1 * u * q, rock1 = wide ? 42 : 27, up = wide ? 14 : 8; if (!wide) h = Math.round(up + 7 + 90 * cw / 302 + ch + rock1 + len + sh + 118); var axis = h - (wide ? 90 : 82), base = h - (wide ? 130 : 118), stoneTop = base - sh, ringHeld = stoneTop - len, cardTop = ringHeld - rock1 - ch; S.u = u; S.q = q; S.axis = axis; S.up = up; S.stoneTop = stoneTop; S.cx = cx; scene.style.height = h + 'px';
		(wide ? [[0.02, 0.13, 0, 150], [0.82, 0.05, 1, 130], [0.7, 0.47, 0, 200], [-0.05, 0.4, 1, 120]] : [[-0.1, 0.13, 0, 110], [0.8, 0.03, 2, 86], [0.02, 0.5, 1, 90], [0.8, 0.44, 2, 90]]).forEach(function (c) { var k = I.cloud(c[2], c[3]); k.style.left = c[0] * W + 'px'; k.style.top = c[1] * h + 'px'; scene.appendChild(k); });
		[[base - (wide ? 40 : 34), 'a', 1], [base + 12, 'b', -0.6]].forEach(function (l) { var g = I.land(W, h - l[0], l[1], l[2]); g.style.top = l[0] - 8 + 'px'; scene.appendChild(g); });
		/* the days: a path with a notch a day, a pin at each date */
		var path = sv('svg', { 'class': 'c-path', width: W, height: h, 'aria-hidden': 'true' }), at = function (n) { return ax + u * n; }, d = '', i; path.appendChild(sv('path', { 'class': 'bed', d: 'M' + at(0) + ' ' + axis + 'H' + at(ALL) })); for (i = 1; i < ALL; i++) if (i > N1 && i < gap(A, C)) d += 'M' + at(i) + ' ' + (axis - 3) + 'v6'; path.appendChild(sv('path', { 'class': 'day', d: d })); [0, N1, gap(A, C), ALL].forEach(function (n) { path.appendChild(sv('path', { 'class': 'pin', d: 'M' + at(n) + ' ' + (axis - 10) + 'v20' })); }); scene.appendChild(path);
		/* where the statement's stone stood: its outline, the least that was asked for in its corner, and the stone */
		scene.appendChild(el('i', 'm-shade', null, { css: 'left:' + (cx - sw * 0.6) + 'px;top:' + (base - 7) + 'px;width:' + sw * 1.24 + 'px' }));
		S.was = el('i', 'c-was', null, { css: 'left:' + (cx - sw / 2) + 'px;top:' + stoneTop + 'px;width:' + sw + 'px;height:' + sh + 'px' }); scene.appendChild(S.was);
		S.st = I.stone({ left: BILL, scale: scale, tone: TONE }); S.st.style.left = cx - sw / 2 + 'px'; S.st.style.top = stoneTop + 'px'; scene.appendChild(S.st);
		var ms = I.size(LEAST, scale); if (!hid) scene.appendChild(el('i', 'c-min', null, { css: 'left:' + (cx - sw / 2) + 'px;top:' + (base - ms[1]) + 'px;width:' + ms[0] + 'px;height:' + ms[1] + 'px' }));
		S.plate = el('div', 'm-plate', null, { css: 'left:' + (cx + 6) + 'px;top:' + (stoneTop + sh * 0.44) + 'px' }); scene.appendChild(S.plate);
		/* the card, its harbour and its rock; its own 0,0 is the ring */
		S.isle = el('div', 'c-isle', null, { css: 'left:' + cx + 'px;top:' + ringHeld + 'px' }); var rk = rock(cw, rock1), hb = harbour(cw), t = -rock1 - ch, s = cw / 302, bt = boat(38 * s + (wide ? 6 : 4)), face = I.card({ cls: 'c-face', name: D.title, who: D.over.split(' · ').pop().replace(/’s$/, ''), owes: D.value.say + ' owed' }), slab = el('i', 'c-slab', null, { css: 'left:' + (-cw / 2 + 5) + 'px;top:' + (t + 4) + 'px;width:' + cw + 'px;height:' + ch + 'px' });
		rk.style.left = -cw / 2 + 'px'; rk.style.top = -rock1 * 62 / 50 + 'px'; hb.style.left = -205 * s + 'px'; hb.style.top = t - 90 * s + 'px'; face.style.left = -cw / 2 + 'px'; face.style.top = t + 'px'; face.style.setProperty('--cw', cw + 'px'); face.style.setProperty('--chh', ch + 'px'); face.insertBefore(guilloche(), face.children[1]); bt.style.left = -207 * s - 19 * s + 'px'; bt.style.top = t - 44 * s + 'px';
		var ring = sv('svg', { width: 20, height: 20, viewBox: '-10 -10 20 20', 'aria-hidden': 'true' }, [sv('circle', { r: 5.5, fill: 'none', stroke: 'var(--iron)', 'stroke-width': 3.4 })]); ring.style.left = '-10px'; ring.style.top = '-12px';
		[rk, slab, face, hb, bt, ring].forEach(function (n) { S.isle.appendChild(n); }); scene.appendChild(S.isle); S.face = face;
		/* two chains: the one that was, and the one not made yet */
		function chain(n, cls, from) { var c = I.chain(n, u, { wide: 1.45 }), box = el('div', 'm-ch ' + cls, null, { css: 'left:' + cx + 'px;top:' + stoneTop + 'px' }); box.appendChild(c); scene.appendChild(box); c.box = box; c.from = from; return c; }
		S.old = chain(N1, '', at(0)); S.next = chain(N2, 'c-faint', at(gap(A, C)));
		/* the last link, on the day it was paid, is the one that broke */
		var top = S.old.links[N1 - 1], y = -(N1 - 0.5) * u, r = u * 0.62, snap = sv('g', { 'class': 'c-snap' }, [sv('path', { d: 'M' + r + ' ' + (y + 2) + 'V' + (y + r * 0.7) + 'a' + r + ' ' + r + ' 0 0 1 ' + -2 * r + ' 0V' + (y - 1) + 'M' + (r + 1.5) + ' ' + (y - 4) + 'q1 ' + -r + ' ' + -r * 0.9 + ' ' + -r * 1.1, 'stroke-width': u * 0.4 })]); K.$$('rect', top).forEach(function (n) { n.classList.add('c-last'); }); top.appendChild(snap);
		/* the tags */
		var lines = sv('svg', { 'class': 'm-ties', width: W, height: h, 'aria-hidden': 'true' }); scene.appendChild(lines);
		function tag(o) { var b = el('div', 'm-tag c-tie', [el('b', '', o.a), el('span', '', o.b)], { css: (o.right != null ? 'right:' + o.right : 'left:' + o.x) + 'px;top:' + o.y + 'px' }); scene.appendChild(b); var bx = b.offsetLeft, bw = b.offsetWidth, l = bx + bw / 2 < o.to[0], g = sv('g', { 'class': 'c-tie' }, [sv('path', { d: 'M' + (l ? bx + bw : bx) + ' ' + (o.y + 22) + 'L' + o.to[0] + ' ' + o.to[1] }), sv('circle', { cx: o.to[0], cy: o.to[1], r: 3 })]); lines.appendChild(g); return [b, g]; }
		if (!hid) tag({ a: st.minimum.say + ' minimum', b: 'the least to pay', x: wide ? 14 : 8 + o0, y: base - (wide ? 36 : 50), to: [cx - sw / 2 + ms[0] / 2, base - ms[1] / 2] }).forEach(function (n) { n.classList.add('c-m'); });
		S.paid = tag({ a: st.paid.say + ' paid', b: 'in full, ' + P.say, right: wide ? 20 : 8 + o0, y: stoneTop - (wide ? 34 : 46), to: [cx + sw / 2 - 8, stoneTop + 1] });
		/* the dates are the buttons */
		S.dates = [[0, at(0), at(N1 * 0.5), [[at(0), A.say, 'statement', true]]], [1, at(N1 * 0.5), (at(N1) + at(gap(A, C))) / 2, [[at(N1), P.say, 'paid', true]]], [2, (at(N1) + at(gap(A, C))) / 2, at(ALL), [[at(gap(A, C)), C.say, 'statement', true], [at(ALL), E.say, 'due', false]]]].map(function (o) {
			var l = o[0] ? o[1] : 0, r2 = o[0] === 2 ? W : o[2], b = el('button', 'c-date', null, { type: 'button', 'data-date': o[0], 'aria-label': I.plain(tell(o[0]).join(': ')), css: 'left:' + l + 'px;width:' + (r2 - l) + 'px;top:' + (axis - 14) + 'px;height:' + (h - axis - 8) + 'px', go: function () { choose(o[0]); } }); scene.appendChild(b);
			o[3].forEach(function (x) { var n = el('span', x[3] ? 'k' : '', [el('b', '', x[1]), x[2]]); b.appendChild(n); var w = n.offsetWidth; n.style.left = Math.max(4, Math.min(W - 4 - w, x[0] - w / 2)) - l + 'px'; }); return b;
		});
		scene.appendChild(I.key([['kl', 'A link: a day'], ['kd', 'Dotted: the next one']]));
		scene.setAttribute('role', 'group'); scene.setAttribute('aria-label', I.plain('The ' + D.title + ', as wide as an island, with a harbour along its top edge. ' + (OWES ? 'A chain of ' + N1 + ' links, one a day to ' + B.say + ', holds it to a stone of ' + D.value.say + '.' : 'It floats free: ' + D.value.say + ' is owed. The chain of the ' + A.say + ' statement, ' + N1 + ' links for ' + N1 + ' days, lies broken on the ground. The next one, from ' + C.say + ' to ' + E.say + ', is only dotted.')));
		var tall = 0, was = step; for (step = 0; step < 3; step++) { read(); tall = Math.max(tall, H('read').offsetHeight); } step = was; read(); mark(); H('read').style.top = wide ? Math.min(ringHeld + 4, base - 48 - tall) + 'px' : '';
	}

	/* ---- the three days ---- */
	/* a chain on the ground along its own days, or standing (closer together on a phone, where there is less sky) */
	function lie(c, down, y, drop) { c.links.forEach(function (g, i) { var n = c.links.length, b = down ? { x: c.from + (i + 0.5) * S.u - S.cx, y: y - S.stoneTop + (i + 0.5) * S.u, r: 90 } : { x: 0, y: c.lift + (i + 0.5) * S.u * (1 - S.q), s: S.q }; g.style.setProperty('--w', (down ? (n - 1 - i) * 10 : i * 8) + 'ms'); g.style.transform = I.at(b); if (drop) I.fall(g, { x: 0, y: (i + 0.5) * S.u * (1 - S.q), r: 0, s: S.q }, b, drop + (n - 1 - i) * 7); }); }
	function choose(i) { K.stop(); step = i; mark(true); read(); }
	function mark(play, wait) {
		var held = step === 0, snap = play && !held && !S.off && !K.reduced(), tilt = S.wide ? -3 : -2.5; wait = wait || 60; S.off = !held; if (held) S.isle.getAnimations().forEach(function (a) { a.cancel(); }); scene.classList.toggle('free', !held); S.isle.style.transform = held ? '' : 'translateY(' + -S.up + 'px) rotate(' + tilt + 'deg)'; if (snap) I.lift(S.isle, S.up, tilt, wait);
		S.old.lift = 0; S.next.lift = -S.up; lie(S.old, !held, S.axis, snap ? wait : 0); lie(S.next, step !== 2, S.axis); S.next.box.classList.toggle('up', step === 2); S.st.level(held ? BILL : 0);
		K.$$('.c-m', scene).forEach(function (n) { n.classList.toggle('c-hide', step === 2); }); S.paid.forEach(function (n) { n.classList.toggle('c-hide', step !== 1); }); S.was.classList.toggle('c-hide', step === 2); K.$$('.c-min', scene).forEach(function (n) { n.classList.toggle('c-hide', step === 2); });
		I.empty(S.plate); (held ? [el('b', '', st.statement.say), el('span', '', 'owed on ' + A.say)] : step === 1 ? [el('b', '', D.value.say), el('span', '', D.valueNote)] : [el('b', '', 'to come'), el('span', '', C.say + ' statement')]).forEach(function (n) { S.plate.appendChild(n); });
		I.put(K.$('.amt', S.face), (held ? st.statement.say : D.value.say) + ' owed');
		S.dates.concat(K.$$('.c-step', H('steps'))).forEach(function (b) { b.setAttribute('aria-pressed', +(b.dataset.date || b.dataset.go) === step); });
	}
	function tell(i) {
		return [[st.statement.say + ' owed on ' + A.say, 'To pay by ' + B.say + ', ' + N1 + ' days on: a link for each. ' + st.minimum.say + ' was the least to pay.'],
			[st.paid.say + ' paid in full on ' + P.say, 'Nothing is owed and no interest is charged. The next statement comes on ' + D.stats.rows[3].say + ', due ' + st.next.note.replace(/^due /, '') + '.'],
			['Next statement on ' + C.say, 'Due ' + E.say + ', ' + N2 + ' days on. MyPaisa asks then: in full, the minimum, or part?']][i];
	}
	function read() {
		var t = tell(step), r = I.empty(H('read')), go = function (d, label, key) { return el('button', 'i-icb', I.icon(d < 0 ? 'left' : 'right'), { type: 'button', 'aria-label': label, 'data-step': key, go: function () { choose(step + d); } }); }, prev = go(-1, 'The step before', 'prev'), next = go(1, 'The step after', 'next'); prev.disabled = step === 0; next.disabled = step === 2;
		r.appendChild(el('div', 'rh', [el('b', 'mp-hl', t[0]), el('span', 'st', [prev, next])])); r.appendChild(el('p', 'mp-foot', t[1]));
		if (document.activeElement === document.body && read.key) { var b = K.$('[data-step="' + read.key + '"]', r); if (b && b.disabled) b = b === next ? prev : next; if (b) b.focus({ preventScroll: true }); }
	}
	H('read').addEventListener('click', function (e) { var b = e.target.closest('button'); read.key = b && b.dataset.step; }, true);

	function show() {
		H('over').textContent = I.dots(D.over); H('title').textContent = I.dots(D.title); I.put(H('value'), D.value.say); I.put(H('vnote'), D.valueNote); I.put(H('line'), OWES ? D.line : 'Nothing is owed and no interest is charged.');
		var c = I.empty(H('chips')); D.chips.filter(function (x) { return x.text.indexOf('Next statement') < 0; }).forEach(function (x) { c.appendChild(el('span', 'mp-chip mp-' + x.tone, [I.icon(x.tone === 'add' ? 'done' : 'calendar', 's'), x.text])); });
		var box = I.empty(H('steps')); [['statement', A], ['paid', P], ['next', C]].forEach(function (o, i) { var e = ev[o[0]]; if (!e) return; box.appendChild(el('button', 'c-step', [I.leaf(o[1].d, o[1].m, TONE), el('span', 'tx', [el('b', '', I.low() ? e.title.split(' · ')[0] : e.title), el('span', 'mp-foot mp-ink2', I.low() ? e.note.split('; ')[0] : e.note)]), el('span', 'am', [e.next ? el('span', 'i-tag', 'Next') : null, el(e.next ? 'span' : 'b', e.next ? 'mp-sub' : '', e.say)])], { type: 'button', 'data-go': i, go: function () { choose(i); } })); });
		H('note').textContent = D.stats.note; H('note').hidden = I.low(); I.empty(H('details')).appendChild(I.details(D, { say: I.low() ? D.stats.note : '' })); draw();
	}
	/* the arrival: the card is held for a breath as the statement left it, then the chain snaps and it floats free */
	function arrive() {
		if (K.reduced() || OWES) return; document.documentElement.classList.add('i-calm'); step = 0; mark(); void scene.offsetWidth; document.documentElement.classList.remove('i-calm'); step = REST; mark(true, 170);
	}
	I.eye(show); show(); I.ready(function () { K.stop(); draw(); arrive(); });
	var w = pic.offsetWidth; new ResizeObserver(function () { if (Math.abs(pic.offsetWidth - w) > 1) { w = pic.offsetWidth; K.stop(); draw(); } }).observe(pic);
	K.onPlay(function () { I.shutNow(); step = REST; mark(); read(); K.scroller.scrollTop = 0; arrive(); });
	/* what the switch between the looks carries to the other one */
	if (window.LOOK) LOOK.page({ get: function () { return step === REST ? '' : String(step + 1); }, set: function (m) { if (+m >= 1 && +m <= 3) { step = +m - 1; mark(); read(); } }, parts: function () { return { sum: [H('value')], card: [S.face] }; } });
})();
