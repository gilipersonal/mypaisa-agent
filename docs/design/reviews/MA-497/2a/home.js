/* MA-497, option 2a: Home, the chain of islands from afar. Everything in it is K.all.home; what stands on the islands is K.all.assets. */
(function () {
	'use strict';
	var D = K.data, P = D.page, AS = K.all.assets, M = P.months, MAX = M.length - 1, el = A.el, sv = A.sv, H = A.host, stage = H('stage'), sky = H('sky'), money = A.money;
	var ALL = P.picks[0], now = 0, view = 'all', N = {}, L = null, W = null, mode = '', sun = null, isles = [];
	function pickOf(id) { return P.picks.filter(function (p) { return p.id === id; })[0]; }
	function kindsOf(p) { return p.own.kinds.map(function (k) { return { id: k.id.split(':')[1], label: k.label, n: +k.fig.amount, fig: k.fig, pct: k.pct }; }); }
	function group(id) { return AS.groups.filter(function (g) { return g.id === id; })[0] || { rows: [], count: 0 }; }
	/* what is owed against a home hangs under Property; the rest is owed against nothing here, and lies on the ground */
	function held(l) { return /mortgage|home loan/i.test(l.name); }
	function short(l) { if (/^mortgage/i.test(l.name)) return 'Mortgage'; var m = l.name.match(/\(([^,)]+)/); if (m) return m[1]; var p = l.name.split(' \u00b7 '); return /car/i.test(p[0]) || p.length < 2 ? p[0] : p[p.length - 1]; }
	function left(l, v) { var x = l.left[v]; return x ? +x.fig.amount : 0; }
	function links(l, v) { var n = Math.max(0, Math.ceil((l.atMonth - v) / 24)); return n && A.hidden && N[l.id] && N[l.id].low ? n + Math.ceil(46 / L.pitch) : n; }
	var loans = P.loans.slice(), ends = [];
	loans.forEach(function (l) { var e = ends.filter(function (x) { return x.v === l.atMonth; })[0]; if (e) e.ids.push(l); else ends.push({ v: l.atMonth, say: l.endLabel, ids: [l] }); }); ends.sort(function (a, b) { return a.v - b.v; });
	function names(list) { var n = list.map(short); return n.length > 2 ? n.slice(0, 2).join(', ') + ' and ' + (n.length - 2) + ' more' : n.join(' and '); }

	/* ---- where everything stands ----
	   The biggest kind is nearest, then left, middle, right, far. The scale is one for land and stone: the most square pixels a pound that lets each fit its place. */
	var WIDE = { w: 1116, h: 660, slot: [[718, 300, 30, 408], [150, 432, -70, 262], [440, 360, -210, 236], [1006, 462, -30, 200], [1052, 236, -440, 118]], haze: [0, 4, 14, 3, 22], arc: [462, 1060, 92, 34], hang: [0, -66, 60, 92], pitch: 7.6, stone: [210, 128], ground: 600, lay: [30, 560], far: 562, one: 214 };
	var LOW = { w: 358, h: 638, slot: [[214, 220, 30, 248], [76, 380, -60, 150], [284, 490, -20, 140], [78, 512, -40, 116], [42, 142, -420, 70]], haze: [0, 4, 6, 4, 20], arc: [30, 326, 44, 14], hang: [0, -84, 58, 91], pitch: 5.2, stone: [140, 88], ground: 592, lay: [0, 358], far: 566, one: 130 };
	var MID = { w: 724, h: 614, slot: [[392, 262, 30, 300], [104, 226, -70, 176], [206, 424, -20, 166], [622, 420, -30, 142], [650, 214, -440, 72]], haze: [0, 4, 6, 3, 22], arc: [54, 670, 60, 18], hang: [0, -80, 64, 104], pitch: 6.4, stone: [140, 88], ground: 542, lay: [20, 704], far: 508, one: 164 };
	function plan() {
		var w = sky.offsetWidth; mode = w >= 1000 ? 'wide' : w >= 600 ? 'mid' : 'low'; var B = mode === 'low' ? LOW : mode === 'mid' ? MID : WIDE, s = w / B.w, list = kindsOf(ALL).filter(function (k) { return k.n > 0; }).sort(function (a, b) { return b.n - a.n; }), k = A.hidden ? 1e9 : 9;
		var tall = B.h * s + (s < 1 ? (1 - s) * 190 : 0); L = { B: B, s: s, w: w, h: Math.round(tall), list: list };
		list.forEach(function (q, i) { var m = B.slot[i] && (A.hidden ? Math.max(B.slot[i][3], B.one) : B.slot[i][3]) * s; if (m) k = Math.min(k, m * m * A.face(q.id) / (44100 * (A.hidden ? 1 : q.n))); });
		var most = Math.max.apply(null, loans.map(function (l) { return left(l, 0); }).concat(1)); if (!A.hidden) k = Math.min(k, B.stone[0] * B.stone[1] * s * s / most); L.k = k; return L;
	}
	function area(n) { return (A.hidden ? 1 : n) * L.k; }

	/* ---- the picture ---- */
	function draw() {
		var B, s, w, h; plan(); B = L.B; s = L.s; w = L.w; h = L.h; N = {}; isles = []; sky.className = 'h-sky ' + mode; A.empty(stage); stage.style.height = h + 'px';
		stage.appendChild(el('div', 'light', [el('i', 'noon'), el('i', 'dusk'), dawn(w, h)], { 'aria-hidden': 'true' }));
		W = A.space(stage, { max: 11 }); W.size(w, h);
		A.sky(W, w, h, mode === 'low' ? [[-0.1, 0.33, 1, 90, -500], [0.72, 0.2, 2, 80, -560], [0.6, 0.56, 0, 130, -340], [-0.12, 0.62, 2, 96, -260], [0.36, 0.66, 1, 80, -120]] : [[0.4, 0.27, 0, 150, -620], [0.86, 0.52, 0, 210, -380], [0.27, 0.47, 1, 150, -480], [0.62, 0.62, 2, 130, -330], [-0.05, 0.6, 0, 200, -240], [0.29, 0.76, 1, 120, -160], [0.9, 0.18, 2, 90, -600]], true);
		[[B.far * s, 'a', 1, -430], [B.ground * s, 'b', -0.8, -80]].forEach(function (l) { var g = A.land(w * 1.4, h - l[0] + 60, l[1], l[2]); g.style.left = -w * 0.2 + 'px'; W.add(g, 0, l[0] - 8, l[3], 'land'); });
		L.list.forEach(function (q, i) { if (B.slot[i]) isle(q, i); });
		loose(); track(); who(); foot(); set(now, 0);
		stage.setAttribute('role', 'group');
		stage.setAttribute('aria-label', A.plain(L.list.length + ' islands in one sky, one for each kind of thing we own, the largest is ' + (L.list[0] ? L.list[0].label : 'none') + '. ' + (loans.length ? loans.length + ' stones are what is owed: those against homes hang under Property, the rest lie on the ground. Land and stone are drawn to one scale by area.' : 'Nothing is owed.')));
	}
	function isle(q, i) {
		var B = L.B, s = L.s, c = B.slot[i], w = A.wide(q.id, A.hidden ? 1 : q.n, L.k), u = w / 210, root = A.root(q.id) * u, x = A.hidden ? Math.max(w / 2 + 4, Math.min(L.w - w / 2 - 4, c[0] * s)) : c[0] * s, y = c[1] * s, o = (N[q.id] = { q: q, w: w, u: u }), big = i === 0;
		o.pic = A.isle(q.id, { w: w, recs: group(q.id).rows, max: w < 90 ? 6 : 99 }); o.pic.style.setProperty('--hz', B.haze[i] + '%');
		o.lab = el('span', 'lab i-k ' + A.TONE[q.id] + (big ? ' big' : ''), mode === 'low' && (!big || s < 0.95 || A.hidden) ? [el('span', '', [q.label + ' ', o.pct = el('i', '', q.pct)]), o.amt = el('b', '', money(q.fig))] : [el('span', '', q.label), o.amt = el('b', '', money(q.fig)), o.pct = el('i', '', q.pct)]);
		var tall = { property: 104, pensions: 118, investments: 60, deposits: 96, cash: 40 }[q.id] * u, hw = Math.max(w, 48), top = -Math.max(tall, 20), bottom = big ? root : root * 0.74 + 60;
		o.hit = el('button', 'hit', null, { type: 'button', 'data-kind': q.id, 'aria-label': A.plain(q.label + ', ' + money(q.fig) + ', ' + q.pct + ' of what we own. Go to it'), css: 'left:' + -hw / 2 + 'px;width:' + hw + 'px;top:' + top + 'px;height:' + (bottom - top) + 'px', go: function () { fly(q.id); } });
		o.tag = el('span', 'tie', o.lab, { css: 'top:' + (o.top = big ? root * 0.3 + 6 : root * 0.74).toFixed(1) + 'px' });
		o.grow = el('div', 'grow', o.pic); o.ride = el('div', 'ride', [o.grow, o.hit, o.tag]); o.at = W.add(o.ride, x, y, c[2], 'k-' + q.id); o.x = x; o.y = y; isles.push(o);
		if (q.id === 'property' || (big && !L.list.some(function (k) { return k.id === 'property'; }))) hang(o);
	}
	/* the stones that hang: the largest from the root, the others from the shoulders, each on a chain with a link for every two years left */
	function hang(o) {
		var B = L.B, s = L.s, half = o.lab.offsetWidth / 2, tight = !A.hidden && B.hang[2] * o.u < half + { low: -4, mid: 26, wide: 34 }[mode], mine = loans.filter(held).sort(function (a, b) { return left(b, 0) - left(a, 0); }).slice(0, tight ? 3 : B.hang.length), p = L.pitch = B.pitch * Math.max(0.8, s);
		mine.forEach(function (l, i) {
			var a = area(left(l, 0)) * (A.hidden ? 0.03 : 1), hh = Math.sqrt(a / 1.6), ww = hh * 1.6, ux = A.hidden && i ? (i === 1 ? -1 : 1) * 101 * (mode === 'low' ? 1.1 : 1) : tight && i ? (i === 1 ? -1 : 1) * Math.min(104, (half + Math.max(ww / 2 + 4, mode === 'low' ? 36 : 50)) / o.u) : B.hang[i], x = ux * o.u, y = Math.max(A.under(o.q.id, ux) * o.u - 2, i ? 0 : o.top + (o.lab.offsetHeight || 60) - 8), z = (N[l.id] = { l: l, w: ww, h: hh, low: i === 2 }), n = z.n = links(l, 0);
			z.chain = A.hang(n, p); z.st = el('div', 'st i-k k-stone', A.block(ww, hh)); z.pull = el('div', 'pull', [z.st], { css: 'transform:translateY(' + (n * p + 1) + 'px)' }); z.hang = el('div', 'hangs i-k k-stone', [z.chain, z.pull], { css: 'left:' + x + 'px;top:' + y + 'px' });
			var small = i > 0 && mode === 'low'; z.lab = el('span', 'stag', [small ? null : el('span', '', short(l)), z.amt = el('b', small && A.hidden ? 'gone-b' : '', money(l.left[0].fig)), i === 0 ? z.end = el('span', 'e', 'to ' + l.endLabel) : null]);
			var bw = Math.max(46, i === 0 ? ww : ww + 14), bh = Math.max(46, hh + (small ? 14 : 0)); z.hit = el('button', 'hit' + (i === 0 ? ' first' : '') + (small ? ' bare' : ''), z.lab, { type: 'button', 'data-loan': l.id, css: 'left:' + (x - bw / 2) + 'px;top:' + (y + n * p + hh / 2 - bh / 2) + 'px;width:' + bw + 'px;height:' + bh + 'px', go: function () { loan(l, z); } });
			o.ride.appendChild(z.hang); o.ride.appendChild(z.hit); if (z.lab) z.lab.style.top = (i === 0 ? bh / 2 - 30 : bh / 2 + hh / 2 + 4) + 'px'; z.y = y; z.stone = mine;
		});
		o.held = mine;
	}
	/* the stones that lie: on the ground, soonest gone first */
	function loose() {
		var B = L.B, s = L.s, rest = loans.filter(function (l) { return !N[l.id]; }).sort(function (a, b) { return a.atMonth - b.atMonth || left(a, 0) - left(b, 0); }), max = mode === 'low' ? 5 : 6, extra = rest.length > max ? rest.splice(max - 1) : []; if (!rest.length) return;
		var x0 = B.lay[0] * s, chars = rest.map(function (l) { return Math.max(7, short(l).length) + (mode === 'low' ? 0 : 3); }), room = extra.length ? 72 : 0, each = (B.lay[1] * s - room - x0) / chars.reduce(function (a, b) { return a + b; }, 0), cw = 0, xs = x0, y = (B.ground + (mode === 'low' ? 6 : 14)) * s, at = W.add([], 0, 0, -20, 'lie');
		rest.forEach(function (l, i) {
			var a = area(left(l, 0)) * (A.hidden ? 0.03 : 1), hh = Math.sqrt(a / 1.6), ww = hh * 1.6, x = xs + (cw = chars[i] * each) / 2, z = (N[l.id] = { l: l, w: ww, h: hh, loose: true });
			z.st = el('div', 'st i-k k-stone', A.block(ww, hh), { css: 'left:' + x + 'px;top:' + (y - hh) + 'px' }); z.st.style.transformOrigin = '0 ' + hh + 'px'; z.sh = el('i', 'shade', null, { css: 'left:' + (x - ww * 0.7 - 4) + 'px;top:' + (y - 4) + 'px;width:' + (ww * 1.6 + 8) + 'px' });
			z.lab = el('span', 'gtag', [el('span', '', short(l)), z.amt = el('b', '', money(l.left[0].fig))]); z.hit = el('button', 'hit lies', z.lab, { type: 'button', 'data-loan': l.id, css: 'left:' + (x - cw / 2) + 'px;width:' + cw + 'px;top:' + (y - Math.max(hh, 10) - 4) + 'px;height:' + (Math.max(hh, 10) + 44) + 'px', go: function () { loan(l, z); } });
			xs += cw; at.appendChild(z.sh); at.appendChild(z.st); at.appendChild(z.hit);
		});
		if (extra.length) at.appendChild(el('button', 'hit lies', el('span', 'gtag', [el('span', '', 'and'), el('b', '', extra.length + ' more')]), { type: 'button', 'aria-label': extra.length + ' more things owed', css: 'left:' + (B.lay[1] * s - room) + 'px;width:' + room + 'px;top:' + (y - 14) + 'px;height:54px', go: function () { A.sheet('Also owed', [el('div', 'i-rows', extra.map(function (l) { return el('div', 'l-row', [el('span', 'tx', [el('b', '', l.name), el('span', 'mp-foot mp-ink2', 'to ' + l.endLabel)]), el('b', 'amt', money(l.left[now].fig))]); }))], { sub: 'left to pay' }); } }));
	}
	/* the last day: the light comes up behind the hills, as it does on the Debts page */
	function dawn(w, h) {
		var y = L.B.far * L.s + 6, cx = w * (mode === 'low' ? 0.5 : 0.36), R = mode === 'low' ? 48 : 74, s = sv('svg', { width: w, height: h }), g = sv('g', { 'class': 'sun' }), i, a, b, far = w + h;
		for (i = 0; i < 9; i++) { a = Math.PI * (1.03 + i * 0.108); b = a + 0.15; s.appendChild(sv('path', { 'class': 'ray', d: 'M' + cx + ' ' + y + 'L' + (cx + far * Math.cos(a)).toFixed(0) + ' ' + (y + far * Math.sin(a)).toFixed(0) + 'L' + (cx + far * Math.cos(b)).toFixed(0) + ' ' + (y + far * Math.sin(b)).toFixed(0) + 'Z' })); }
		s.appendChild(g); return el('i', 'last', s);
	}

	/* ---- the sun on its way: drag it across the sky and the months go by ---- */
	function track() {
		var B = L.B, s = L.s, a = B.arc, x0 = a[0] * s, x1 = a[1] * s, y0 = a[2] * (mode === 'low' ? 1 : s), y1 = a[3] * (mode === 'low' ? 1 : s), f = function (t) { return [x0 + (x1 - x0) * t, y0 - (y0 - y1) * 4 * t * (1 - t)]; }, w = L.w, mid = 2 * y1 - y0;
		var d = 'M' + x0 + ' ' + y0 + 'Q' + (x0 + x1) / 2 + ' ' + mid + ' ' + x1 + ' ' + y0, tk = sv('svg', { width: w, height: 150, 'aria-hidden': 'true' }), gone = sv('path', { 'class': 'gone', d: d, pathLength: 1 }); tk.appendChild(sv('path', { 'class': 'grab', d: d })); tk.appendChild(sv('path', { 'class': 'way', d: d })); tk.appendChild(gone);
		ends.forEach(function (e) { var p = f(e.v / MAX), q = f(Math.min(1, e.v / MAX + 0.01)), z = f(Math.max(0, e.v / MAX - 0.01)), an = Math.atan2(q[1] - z[1], q[0] - z[0]) + Math.PI / 2; tk.appendChild(sv('path', { 'class': 'nick', d: 'M' + (p[0] - 7 * Math.cos(an)).toFixed(1) + ' ' + (p[1] - 7 * Math.sin(an)).toFixed(1) + 'L' + (p[0] + 7 * Math.cos(an)).toFixed(1) + ' ' + (p[1] + 7 * Math.sin(an)).toFixed(1) })); });
		var yrs = P.line.xs.filter(function (q) { return q.at > 0.08 && q.at < 0.9; }).map(function (q) { var p = f(q.at); return el('span', 'yr', q.label, { css: 'left:' + p[0] + 'px;top:' + (p[1] + 13) + 'px', 'data-at': q.at }); }); yrs.push(el('span', 'yr end', M[MAX].label, { css: 'left:' + Math.min(w - (mode === 'low' ? 36 : 40), x1) + 'px;top:' + (y0 + 13) + 'px', 'data-at': 1 }));
		var rays = sv('svg', { width: 56, height: 56, viewBox: '-28 -28 56 56', 'class': 'rays', 'aria-hidden': 'true' }); for (var i = 0; i < 12; i++) rays.appendChild(sv('path', { transform: 'rotate(' + i * 30 + ')', d: 'M-3 -21.500L0 -27L3 -21.500Z' }));
		var orb = el('span', 'orb', [rays, el('i', 'disc', A.icon('grip'))]), mon = el('span', 'mon', 'Today'), knob = el('span', 'knob', [orb, mon]);
		sun = el('div', 'track keep', [tk].concat(yrs, knob), { role: 'slider', tabindex: '0', 'aria-label': 'Slide along the months', 'aria-valuemin': 0, 'aria-valuemax': MAX }); if (!MAX) sun.hidden = true;
		sun.set = function (v) { var p = f(v / MAX); knob.style.transform = 'translate(' + p[0].toFixed(1) + 'px,' + p[1].toFixed(1) + 'px)'; gone.style.strokeDasharray = v / MAX + ' 2'; mon.textContent = M[v].label; var hw = 42; mon.style.transform = 'translateX(' + (Math.max(hw + 2 - p[0], Math.min(w - hw - 2 - p[0], 0))).toFixed(1) + 'px) translateX(-50%)'; yrs.forEach(function (y) { y.classList.toggle('off', Math.abs(f(+y.dataset.at)[0] - p[0]) < 74); }); sun.setAttribute('aria-valuenow', v); sun.setAttribute('aria-valuetext', A.plain(M[v].label + ', ' + money(M[v].owed) + ' owed, ' + money(M[v].net) + ' ours')); };
		var down = false, to = function (v) { v = Math.max(0, Math.min(MAX, v)); if (v !== now) run(v, 'drag'); }, atX = function (e) { var r = sun.getBoundingClientRect(); to(Math.round(MAX * (e.clientX - r.left - x0) / (x1 - x0))); };
		sun.addEventListener('pointerdown', function (e) { var r = sun.getBoundingClientRect(), p = f(now / MAX), t = (e.clientX - r.left - x0) / (x1 - x0), y = f(Math.max(0, Math.min(1, t)))[1], near = Math.hypot(e.clientX - r.left - p[0], e.clientY - r.top - p[1]) < 34; if (!near && Math.abs(e.clientY - r.top - y) > 30) return; down = true; sky.classList.add('drags'); try { sun.setPointerCapture(e.pointerId); } catch (x) { /* a made-up pointer */ } if (!near) atX(e); });
		sun.addEventListener('pointermove', function (e) { if (down) atX(e); }); ['pointerup', 'pointercancel'].forEach(function (k) { sun.addEventListener(k, function () { down = false; sky.classList.remove('drags'); }); });
		sun.addEventListener('keydown', function (e) { var s2 = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 12, PageDown: -12 }[e.key]; if (s2) { e.preventDefault(); to(now + s2); } else if (e.key === 'Home') { e.preventDefault(); to(0); } else if (e.key === 'End') { e.preventDefault(); to(MAX); } });
		stage.appendChild(sun);
	}

	/* ---- a month ---- */
	function set(v, ms, how) {
		var was = now, x = 0; now = v; var last = v === MAX && MAX > 0; sky.style.setProperty('--p', (v / Math.max(1, MAX)).toFixed(3)); sky.style.setProperty('--t', (ms == null ? 160 : ms) + 'ms'); sky.classList.toggle('all', last); sky.classList.toggle('ran', v > 0); sun.set(v);
		loans.forEach(function (l) {
			var z = N[l.id]; if (!z) return; var n = left(l, v), n0 = left(l, 0) || 1, f = Math.sqrt(A.hidden ? (n ? 1 : 0) : n / n0), gone = !n, off = gone && !z.gone && how && v > was, k = links(l, v), p = L.pitch, y0 = z.k == null ? z.n : z.k;
			z.hit.setAttribute('aria-label', A.plain(l.name + ', ' + (gone ? 'nothing left' : money(l.left[v].fig) + ' owed') + (l.payment ? ', ' + money(l.payment) : '') + ', ' + l.ends.toLowerCase()));
			if (z.lab) { z.lab.classList.toggle('done', gone); A.put(z.amt, gone ? 'gone' : money(l.left[v].fig)); if (z.end) z.end.textContent = (gone ? 'in ' : 'to ') + l.endLabel; }
			if (z.loose) { z.st.style.transform = 'scale(' + (gone ? 0.001 : f).toFixed(3) + ')'; z.sh.style.opacity = gone ? 0 : ''; if (off) K.play(z.st, [{ transform: 'scale(1) translateY(0)' }, { transform: 'scale(1.06,0.7)', offset: 0.3 }, { transform: 'scale(0.9,0.02)' }], 320, { delay: x++ * 80, easing: 'cubic-bezier(0.4, 0, 0.8, 0.6)' }); }
			else {
				z.pull.style.transform = 'translateY(' + (k * p + 1) + 'px)'; z.chain.style.top = k * p + 'px'; z.chain.links.forEach(function (g, i) { g.classList.toggle('off', i >= k); }); z.st.style.transform = 'scale(' + (gone ? 0.001 : f).toFixed(3) + ')'; z.k = k;
				if (off) { var h = L.h - 40, t = A.tof(h), c = el('div', 'st i-k k-stone drop', A.block(z.w * z.f, z.h * z.f)); z.hang.appendChild(c); K.play(c, [{ transform: 'translateY(' + (y0 * p + 1) + 'px)', easing: A.G }, { transform: 'translateY(' + h + 'px) rotate(' + (x % 2 ? 9 : -7) + 'deg)' }], t, { delay: x++ * 90, easing: 'linear', fill: 'both' }).then(function () { c.remove(); }); if (K.reduced()) c.remove(); }
			}
			if (gone !== z.gone && z.lab && off) K.play(z.lab, [{ scale: '1' }, { scale: '1.14', offset: 0.4 }, { scale: '1' }], 320, { delay: 120 }); z.gone = gone; if (!gone) z.f = f;
		});
		/* an island rides as high as what it held down has been paid */
		isles.forEach(function (o) { if (!o.held) return; var a = 0, b = 0; o.held.forEach(function (l) { a += left(l, 0); b += left(l, v); }); var y = a ? -LIFT() * (a - b) / a : 0; o.ride.style.transform = 'translateY(' + y.toFixed(1) + 'px)'; if (how && x) K.play(o.grow, [{ transform: 'none' }, { transform: 'translateY(-9px) rotate(0.5deg)', offset: 0.35 }, { transform: 'translateY(2px)', offset: 0.7 }, { transform: 'none' }], 620, { delay: 60, easing: 'ease-in-out' }); });
		total(v, ms > 300 ? ms : 0); foot(); if (window.H2A && window.H2A.month) window.H2A.month(v);
	}
	function LIFT() { return (mode === 'low' ? 26 : 44) * (mode === 'mid' ? L.s : 1); }
	var lastN = { owed: null, net: null };
	function total(v, ms) {
		var p = pickOf(view), all = view === 'all', two = A.empty(H('two')); H('title').textContent = all ? P.total.label : p.own.title; H('cur').hidden = !all; ready(all ? null : p); A.put(H('sum'), money(p.own.fig));
		if (all) {
			var m = M[v], cell = function (label, f, pct, ch, id) { var b = el('b', '', money(f)); if (ms && !A.hidden) K.roll(b, lastN[id] == null ? +f.amount : lastN[id], +f.amount, function (n) { return K.pounds(n); }, ms); lastN[id] = +f.amount; return el('div', 'c-' + id, [el('span', 'mp-foot', [label, el('i', '', pct)]), b, A.lit(ch, null, 'small'), ch ? el('span', 'mp-foot wd', ch.words) : null]); };
			two.appendChild(cell(P.netLabel, m.net, m.oursPct + ' ours', m.netChange, 'net')); two.appendChild(cell(P.owedLabel, m.owed, m.owedPct + ' owed', m.owedChange, 'owed'));
		} else {
			var list = /^country/.test(view) ? p.whose.members : p.whose.countries; list.forEach(function (c) { if (+c.fig.amount) two.appendChild(el('div', '', [el('span', 'mp-foot', [c.label, el('i', '', c.pct)]), el('b', '', money(c.fig))])); }); two.classList.toggle('three', two.children.length > 2);
		}
		two.classList.toggle('three', two.children.length > 2);
	}
	var jumped = false;
	function run(v, how) {
		if (view !== 'all') look('all'); var jump = how === 'jump'; if (jump || jumped) K.stop(); jumped = jump; if (jump && !K.reduced()) glide(now, v); set(v, jump ? 700 : 120, how); if (jump) sun.set(v);
		var e = ends.filter(function (x) { return x.v === v; })[0]; if (e) H('status').textContent = A.plain(e.say + ': ' + names(e.ids) + ' paid off. ' + money(M[v].owed) + ' owed.');
	}
	/* a jump: the sun goes along its way, not straight through the sky */
	function glide(a, b) { var knob = K.$('.knob', sun), g = K.$('.gone', sun), n = 14, keys = [], B = L.B, i; for (i = 0; i <= n; i++) { sun.set(Math.round(a + (b - a) * i / n)); keys.push({ transform: knob.style.transform }); } K.play(knob, keys, 700, { easing: K.ease.smooth }); K.play(g, [{ strokeDasharray: a / MAX + ' 2' }, { strokeDasharray: b / MAX + ' 2' }], 700, { easing: K.ease.smooth }); }

	/* ---- the ledge you stand on: the next to go, whose, and how to read it ---- */
	function foot() {
		var e = ends.filter(function (x) { return x.v > now; })[0], b = A.empty(H('ctl')); if (!ends.length) { b.appendChild(el('p', 'none mp-sub', 'Nothing is owed.')); return; } var one = e && e.ids.length === 1 && e.ids[0].payment, back = el('button', 'h-back', [A.icon('today'), 'Today'], { type: 'button', 'aria-label': 'Back to today', go: function () { run(0, 'jump'); sun.focus({ preventScroll: true }); } });
		if (now && e) b.appendChild(back);
		b.appendChild(el('button', 'h-go', [el('span', 'tx', e ? [el('span', '', 'Next gone, ' + e.say), el('b', '', names(e.ids) + (one ? ', ' + money(one) : ''))] : [el('span', '', P.line.clearText), el('b', '', 'Back to today')]), A.icon(e ? 'right' : 'left')], { type: 'button', 'data-next': '', go: function () { run(e ? e.v : 0, 'jump'); } }));
	}
	function who() {
		var w = ALL.whose, box = A.empty(H('who')), set2 = function (list, name) { return el('div', 'grp', list.map(function (m) { var on = view === m.id; return el('button', 'w' + (on ? ' on' : ''), [el('span', 'nm', m.label), el('b', '', money(m.fig)), el('span', 'pc', m.pct), el('i', 'bar', el('i', '', null, { css: 'transform:scaleX(' + (A.hidden ? 1 : m.share) + ')' }))], { type: 'button', 'aria-pressed': String(on), 'data-view': m.id, go: function () { look(view === m.id ? 'all' : m.id); } }); }), { role: 'group', 'aria-label': name }); };
		if (w.members.length > 1) box.appendChild(set2(w.members, 'Whose')); if (w.countries.length > 1) box.appendChild(set2(w.countries, 'Where'));
		key();
	}
	function key() {
		A.empty(H('key')); [['ks', mode === 'low' ? 'Size is the amount, one scale' : 'Land and stone: the size is the amount, all on one scale'], loans.length ? ['kl', mode === 'low' ? 'Link: 2 years' : 'Link: two years left to pay'] : null].filter(Boolean).concat(mode === 'low' || !loans.length ? [] : [['kh', view === 'all' ? 'An island rides higher as what hangs from it is paid' : 'What is owed is shown for the whole household only']]).forEach(function (k) { H('key').appendChild(el('span', '', [el('i', k[0], null, { 'aria-hidden': 'true' }), k[1]])); }); if (A.hidden) A.empty(H('key')).appendChild(el('span', '', 'Everything is drawn one size while amounts are hidden'));
	}
	/* one member's part, or one country's: every island goes to the size of that part */
	function look(id) {
		if (id !== 'all' && now) { K.stop(); set(0, 200); } view = id; var p = pickOf(id), ks = kindsOf(p); sky.classList.toggle('part', id !== 'all');
		isles.forEach(function (o) { var q = ks.filter(function (k) { return k.id === o.q.id; })[0], f = q && !A.hidden ? Math.sqrt(q.n / o.q.n) : q && q.n ? 1 : 0; o.grow.style.transform = 'scale(' + Math.max(0.001, f).toFixed(4) + ')'; o.tag.style.translate = '0 ' + (Math.min(0, o.top * (f - 1)) + (f && f < 1 ? 6 : 0)).toFixed(1) + 'px'; o.at.classList.toggle('nil', !f); A.put(o.amt, money(q ? q.fig : { amount: 0, currency: 'GBP' })); o.pct.textContent = ''; A.put(o.pct, q ? q.pct : '0%'); });
		key(); K.$$('.w', H('who')).forEach(function (b) { var on = b.dataset.view === id; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }); total(now, 0); large(); H('status').textContent = A.plain(p.own.title + ', ' + money(p.own.fig));
	}

	/* ---- a stone pressed: its card ---- */
	function loan(l, z) {
		var n = l.left[now] || null, c = n && n.change; if (z.st) K.play(z.st, [{ scale: '1' }, { scale: '1.12' }, { scale: '1' }], 260);
		A.sheet(l.name, [el('div', 'facts', [['Each month', l.payment ? money(l.payment).replace(' a month', '') : 'None', l.payment ? 'its payment' : 'no payment on record'], ['Paid off', l.endLabel, 'if every payment is made'], ['Of what we owe', A.hidden ? '\u2022\u2022' : (Math.round(l.part * 1000) / 10).toFixed(1) + '%', 'today'], ['Held under', held(l) ? 'Property' : 'Nothing here', held(l) ? 'it is owed on a home' : 'it lies on the ground']].map(function (f) { return el('div', '', [el('span', '', f[0]), el('b', '', f[1]), el('span', '', f[2])]); })), c ? el('p', 'mp-sub', [A.lit(c, c.words), ' ', A.note(c.note)]) : null, el('a', 'mp-btn mp-btn-tinted', ['Open in Debts', A.icon('right')], { href: '#' })], { tone: 'k-stone', big: n ? money(n.fig) : money({ amount: 0, currency: 'GBP' }), sub: now ? 'left in ' + M[now].label : 'left to pay today' });
	}

	/* ---- fly nearer: into the island, and on to Assets ---- */
	function fly(kind) {
		var o = N[kind]; if (K.reduced() || A.flat() || !o) return A.go('assets', 'kind-' + kind); sky.classList.add('goes'); var dx = L.w / 2 - o.x, dy = L.h * 0.55 - o.y, s = Math.min(3.4, L.w * 0.72 / o.w);
		K.play(W.node, [{ transform: 'none' }, { transform: 'translate3d(' + (dx * s * 0.55).toFixed(0) + 'px,' + (dy * s * 0.5).toFixed(0) + 'px,' + Math.round(A.P * (1 - 1 / Math.min(2.2, s))) + 'px)' }], 460, { easing: 'cubic-bezier(0.5, 0, 0.75, 0.4)', fill: 'forwards' }).then(function () { A.go('assets', 'kind-' + kind + ',fly'); });
	}

	/* ---- the other cards ---- */
	function large() {
		var p = pickOf(view), rows = p.largest.rows, cut = mode === 'low' ? 3 : 7, box = A.empty(H('large')), mk = function (r) { return el('a', 'l-row', [el('i', 'l-dot i-k ' + (A.TONES[r.tone] || ''), glyph(r)), el('span', 'tx', [el('b', '', r.name), r.note ? el('span', 'mp-foot mp-ink2', r.note) : null]), el('b', 'am', money(r.fig))], { href: '#', go: function (e) { e.preventDefault(); A.go('assets', 'rec-' + r.id); } }); };
		H('largeT').textContent = p.largest.title; rows.slice(0, cut).forEach(function (r) { box.appendChild(mk(r)); }); var m = A.empty(H('largeMore')); if (rows.length > cut) m.appendChild(A.more('Show the largest ' + rows.length, function () { A.sheet(p.largest.title, el('div', 'i-rows', rows.map(mk)), { sub: p.own.note }); }));
	}
	/* a record's own thing, small, beside its name */
	function glyph(r) { var g = AS.groups.filter(function (x) { return x.rows.some(function (q) { return q.id === r.id; }); })[0]; return g ? A.glyph(g.id, g.rows.filter(function (q) { return q.id === r.id; })[0], g.rows.map(function (q) { return q.id; }).indexOf(r.id), 34) : null; }

	function curs() { A.put(H('cur'), P.total.figs.slice(1).map(function (f) { return f.currency === 'INR' && !A.hidden ? '\u20b9' + (+f.fig.amount / 1e7).toFixed(2) + ' Cr' : money(f.fig); }).join('  ')); } curs(); A.eye(curs); H('cur').setAttribute('aria-label', 'In other currencies');
	H('cur').addEventListener('click', function () { A.sheet('In other currencies', [el('div', 'i-rows', P.total.figs.map(function (f) { return el('div', 'l-row', [el('span', 'tx', [el('b', '', money(f.fig)), el('span', 'mp-foot mp-ink2', f.rate || 'pounds')])]); })), el('p', 'mp-foot mp-ink2', D.rate)]); });
	/* ready to spend is cash and investments; for one part of the whole it is that part's two figures added up */
	function ready(p) { var r = P.total.stats[0]; A.empty(H('ready')); if (!r) return; var f = r.fig; if (p) f = { currency: 'GBP', amount: kindsOf(p).filter(function (k) { return k.id === 'cash' || k.id === 'investments'; }).reduce(function (a, k) { return a + k.n; }, 0) }; H('ready').appendChild(el('span', '', [r.label, el('i', '', r.note)])); H('ready').appendChild(el('b', '', money(f))); }
	function words() { ready(view === 'all' ? null : pickOf(view)); var a = A.empty(H('allas')); a.appendChild(document.createTextNode('Assets')); a.appendChild(A.icon('right')); H('end').textContent = (MAX ? 'Later months are ' + P.total.kept.replace(' value', ' values') + '. ' : '') + D.foot; }
	H('allas').addEventListener('click', function (e) { e.preventDefault(); A.go('assets'); });

	/* ================= boats: what pays out next ================= */
	var PO = P.payouts, days = [], quay = H('quay'), sel = 0, inn = 0, sails = 0; PO.items.forEach(function (i) { var d = days[days.length - 1]; if (d && d.on === i.on) d.items.push(i); else days.push({ on: i.on, items: [i] }); });
	days.forEach(function (d) { var l = d.items[d.items.length - 1], t = PO.together.filter(function (x) { return x.on === d.on; })[0]; d.gets = t ? t.gets : d.items[0].gets; d.soFar = l.soFar; d.at = l.atMonth; d.days = l.days; d.wait = l.wait; d.day = l.day; d.who = d.items.map(function (i) { return i.whose; }).filter(function (w, i, a) { return a.indexOf(w) === i; }).join(', '); d.story = t ? t.story : d.items[0].story; });
	function boats() {
		A.empty(quay); if (!days.length) { quay.hidden = true; A.empty(H('story')).appendChild(el('p', 'mp-sub mp-ink2', 'No deposit has a day to pay out yet.')); return; } var w = quay.offsetWidth, low = mode === 'low', show = days.slice(0, low ? 3 : 5), most = Math.max.apply(null, PO.items.map(function (i) { return +i.gets.amount; })), least = Math.min.apply(null, PO.items.map(function (i) { return +i.gets.amount; })), far = Math.max.apply(null, show.map(function (d) { return d.days; })), HI = low ? 52 : 80, hidden = A.hidden;
		var k = Math.min((low ? 80 * 96 : 84 * 101) / most, 1), wd = function (n) { return hidden ? 58 : Math.max(26, Math.sqrt(n * k / 1.2)); }, grid = [];
		[[0.62, 0, 90, 34], [0.05, 1, 80, 70], [0.86, 2, 90, 112]].forEach(function (c) { var q = A.cloud(c[1], c[2]); q.style.cssText = 'position:absolute;left:' + c[0] * w + 'px;top:' + c[3] + 'px'; quay.appendChild(q); });
		quay.appendChild(el('div', 'quay i-k k-c5')); var box = el('div', 'quays'); quay.appendChild(box);
		show.forEach(function (d, i) {
			var ws = d.items.map(function (x) { return wd(+x.gets.amount); }), over = low ? 25 : 0, span = ws.reduce(function (a, x) { return a + x; }, 0) + (d.items.length - 1) * 6; if (low && ws.length > 1) span = ws[ws.length - 1] + over * (ws.length - 1); grid.push(Math.max(span, 84));
			var hw = span / 2 + 8, hull = sv('svg', { 'class': 'hull', width: 1, height: 1, 'aria-hidden': 'true' }), x = -span / 2; hull.appendChild(sv('path', { 'class': 'i0', d: 'M' + -hw + ' -16H' + (hw + 6) + 'Q' + (hw + 2) + ' -3 ' + (hw - 10) + ' 0H' + (-hw + 10) + 'Q' + (-hw + 1) + ' -4 ' + -hw + ' -16Z' })); hull.appendChild(sv('path', { 'class': 'i4', d: 'M' + (-hw - 1) + ' -18H' + (hw + 8) + 'v4H' + (-hw - 1) + 'Z' }));
			var sl = d.items.map(function (it, j) { var W1 = ws[j], h = W1 * 1.2, p = it.day.split(' '), peek = low && j < d.items.length - 1, tot = low && d.items.length > 1, s = el('span', 'sail', peek ? [el('span', 'leaf', el('span', 'mo'))] : [el('span', 'leaf', [el('span', 'mo', p[1]), el('b', 'dy', p[0]), h > 62 ? el('span', 'yr', p[2]) : null]), el('span', 'leaf back', [el('b', '', money(tot ? d.gets : it.gets)), el('span', '', it.whose)])], { css: '--w:' + W1.toFixed(1) + 'px;width:' + W1.toFixed(1) + 'px;height:' + h.toFixed(1) + 'px;left:' + x.toFixed(1) + 'px' }); x += low && ws.length > 1 ? over : W1 + 6; hull.appendChild(sv('path', { 'class': 'l0', d: 'M' + (x - (low && ws.length > 1 ? over : W1 + 6) + W1 / 2) + ' -16v-6', 'stroke-width': 3 })); return s; });
			d.up = d.days / far * HI; d.wl = el('i', 'wait', null, { css: 'height:' + d.up.toFixed(0) + 'px;transform:translateY(' + d.up.toFixed(0) + 'px)' }); d.craft = el('span', 'craft i-k k-c5', [d.wl, hull].concat(sl), { 'aria-hidden': 'true' });
			d.b = el('button', 'berth i-k k-c5', [d.craft, el('span', 'say', [el('b', '', money(d.gets)), el('span', '', d.who + ', ' + (low ? d.wait.replace(/^in /, '') : d.wait))])], { type: 'button', 'data-boat': d.on, 'aria-label': A.plain(d.day + ', ' + d.wait + ': ' + money(d.gets) + ' to ' + d.who + (d.items.length > 1 ? ', ' + d.items.length + ' deposits' : ', ' + d.items[0].name)), go: function () { var was = inn > i && sel === i; sel = i; berth(was ? i : i + 1); story(); } }); box.appendChild(d.b);
		});
		box.style.gridTemplateColumns = grid.map(function (g) { return 'minmax(max-content,' + g.toFixed(0) + 'fr)'; }).join(' '); sails = show.length; quay.appendChild(el('div', 'sign', [el('span', '', 'In so far'), el('b', '', '')], { hidden: '' })); quay.appendChild(el('p', 'how', low ? 'The higher, the later' : 'The higher a boat, the longer the wait')); berth(inn); story();
	}
	/* the first n days have come: their boats are on the quay, their leaves turned over */
	function berth(n) {
		inn = n; days.slice(0, sails).forEach(function (d, i) { var on = i < n; d.b.classList.toggle('in', on); d.craft.style.transform = 'translateY(' + (on ? 0 : -d.up).toFixed(1) + 'px)'; d.wl.style.opacity = on ? 0 : 1; }); var s = K.$('.sign', quay); if (!s) return; s.hidden = !n; H('paysum').nextElementSibling.style.display = n && mode === 'low' ? 'none' : ''; A.put(H('paysum'), money(n && mode === 'low' ? days[n - 1].soFar : PO.total)); var io = K.$('.in-by'); if (io) io.remove(); if (n && mode === 'low') H('paysum').parentNode.appendChild(el('span', 'in-by', 'in by ' + days[n - 1].day)); if (n) A.put(s.children[1], money(days[n - 1].soFar)), s.children[0].textContent = 'In by ' + days[n - 1].day;
	}
	function story() {
		var d = days[sel], s = d.story || {}, one = d.items[0], box = A.empty(H('story')), many = d.items.length > 1; days.slice(0, sails).forEach(function (x, i) { x.b.classList.toggle('on', i === sel); x.b.setAttribute('aria-pressed', i === sel); }); 
		box.appendChild(el('div', 'hd', [el('span', '', many ? d.items.length + ' deposits at ' + one.place + ', ' + d.day : one.name), mode === 'low' ? null : el('span', 'mp-foot', s.rate ? s.rate + ' a year' : many ? 'one day, one place' : '')]));
		var g = +d.gets.amount, p = s.put && +s.put.amount; box.appendChild(el('div', 'flow i-k k-c5', p ? [el('span', 'put', [el('span', '', 'Put in'), el('b', '', money(s.put))], { css: 'flex:' + (A.hidden ? 1 : p / g) + ' 0 0' }), el('span', 'got', [el('span', '', mode === 'low' && s.rate ? 'Earned, ' + s.rate : 'Earned'), el('b', '', money(s.earned))], { css: 'flex:' + (A.hidden ? 1 : (g - p) / g) + ' 0 92px' })] : [el('span', 'not', [el('span', '', s.says || 'What was put in is not on record.'), el('b', '', money(d.gets) + ' pays out' + (s.rate && mode === 'low' ? ', ' + s.rate + ' a year' : ''))])]));
		if (s.opened) box.appendChild(el('div', 'term i-k k-c5', [el('span', '', 'Opened ' + s.opened), el('span', 'ln', el('i', '', null, { css: 'transform:scaleX(' + s.gone + ')' }), { css: '--g:' + s.gone, 'aria-hidden': 'true' }), el('span', '', Math.round(s.gone * 100) + '% of the way')]));
	}
	function later() { var b = A.empty(H('later')), t = P.total.stats[2], m = P.total.stats[1]; if (t) b.appendChild(el('div', '', [el('span', 'mp-foot', t.label + ' ' + t.note), el('b', '', money(t.fig)), el('span', 'mp-foot', t.change.words)])); if (m) b.appendChild(el('div', '', [el('span', 'mp-foot', m.label), el('b', '', money(m.fig)), el('span', 'mp-foot', m.note)])); A.put(H('paysum'), money(PO.total)); H('payn').textContent = PO.items.length; var a = A.empty(H('alldep')); a.appendChild(document.createTextNode('All ' + (PO.items.length + PO.more))); a.appendChild(A.icon('right')); }
	H('alldep').addEventListener('click', function (e) { e.preventDefault(); A.go('assets', 'kind-deposits,next'); });
	window.H2A = { draw: function () { inn = 0; sel = 0; boats(); later(); }, month: function (v) { if (!sails) return; var n = days.filter(function (d) { return d.at <= v; }).length; if (n !== inn && (n || inn)) { berth(Math.min(n, sails)); } }, arrive: function () { if (K.reduced()) return; days.slice(0, sails).forEach(function (d, i) { K.play(K.$('.hull', d.craft), [{ opacity: 0 }, { opacity: 1 }], 160, { delay: 200 + i * 45 }); }); } };

	/* the arrival: land comes up out of the depth, near to far, then the stones run out their chains */
	function arrive() {
		if (K.reduced()) return; isles.forEach(function (o, i) { K.play(o.grow, [{ transform: 'translate3d(0,' + (70 + i * 14) + 'px,-260px) scale(0.82)', opacity: 0 }, { transform: 'none', opacity: 1 }], 620 + (4 - i) * 26, { delay: i * 45, easing: K.ease.spring }); K.play(o.tag, [{ opacity: 0 }, { opacity: 1 }], 200, { delay: 280 + i * 45, easing: 'linear' }); });
		var i = 0; loans.forEach(function (l) { var z = N[l.id]; if (!z) return; if (z.loose) K.play(z.st, [{ transform: 'translateY(-46px)', opacity: 0 }, { transform: 'translateY(0)', opacity: 1, offset: 0.7 }, { transform: 'translateY(-3px)', offset: 0.84 }, { transform: 'none' }], 420, { delay: 260 + i++ * 45, easing: 'cubic-bezier(0.5, 0, 0.8, 0.6)' }); else { K.play(z.pull, [{ transform: 'translateY(0) ' }, { transform: 'translateY(' + (z.n * L.pitch + 7) + 'px)', offset: 0.72 }, { transform: 'translateY(' + (z.n * L.pitch + 1) + 'px)' }], 460, { delay: 330 + i * 30, easing: 'cubic-bezier(0.4, 0, 0.6, 1)' }); z.chain.links.forEach(function (g, k) { K.play(g, [{ opacity: 0 }, { opacity: 1 }], 60, { delay: 330 + i * 30 + (z.n - k) * 26, easing: 'linear' }); }); i++; } if (z.lab) K.play(z.lab, [{ opacity: 0 }, { opacity: 1 }], 180, { delay: 620, easing: 'linear' }); });
		K.play(K.$('.knob .orb', sun), [{ transform: 'scale(0.4) rotate(-50deg)' }, { transform: 'none' }], 520, { delay: 120, easing: K.ease.spring }); var way = K.$('.way', sun); way.setAttribute('pathLength', 1); K.play(way, [{ strokeDasharray: '0 2' }, { strokeDasharray: '1 2' }], 700, { delay: 100 });
	}
	function all() { draw(); words(); large(); if (window.H2A && window.H2A.draw) window.H2A.draw(); if (view !== 'all') look(view); }
	A.ready(function () { all(); arrive(); if (window.H2A && window.H2A.arrive) window.H2A.arrive(); }); K.onPlay(function () { now = 0; view = 'all'; all(); arrive(); if (window.H2A && window.H2A.arrive) window.H2A.arrive(); }); A.eye(all);
	var wd = 0; new ResizeObserver(function () { var w = sky.offsetWidth; if (w && w !== wd) { if (wd) { K.stop(); all(); } wd = w; } }).observe(sky);
	window.H1 = { run: run };
})();
