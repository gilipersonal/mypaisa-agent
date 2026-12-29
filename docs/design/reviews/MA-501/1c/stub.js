/* MA-501, option 1c: stands in for 1c/cut.js (the cut island) and kit/facts.js until they are there, and steps aside by itself once they are. Plain on purpose. */
(function () {
	'use strict';
	var NS = 'http://www.w3.org/2000/svg';
	function sv(n, a) { var e = document.createElementNS(NS, n); Object.keys(a || {}).forEach(function (k) { e.setAttribute(k, a[k]); }); return e; }
	function n(s) { return +String(s).replace(/[^\d.]/g, ''); }
	function month(iso) { return iso ? D.month(iso) : null; }

	/* ---------- the layers of a record, from the ground up ---------- */
	function layers(R, by) {
		var out = [], at = 0;
		function add(id, say, tone, v, m, more) { out.push(Object.assign({ id: id, say: say, tone: tone, v: v, from: at, to: at += v, m: m, done: true, owed: false }, more || {})); }
		if (R.values) {
			var V = R.values, last = V[V.length - 1];
			if (by !== 'years' && R.loan) { var L = n(R.loan.left); add('owed', 'The mortgage', 'c2', L, null, { owed: true }); if (by === 'parts') { add('paid', 'Your part of the price', 'c1', V[0].n - L, month(V[0].iso)); add('rose', 'Rose since', 'up', last.n - V[0].n, month(last.iso)); return out; } add('paid', 'Your part of the price', 'c1', V[0].n - L, month(V[0].iso)); }
			else if (by !== 'years') { add('paid', 'What you paid', 'c1', V[0].n, month(V[0].iso)); if (by === 'parts') { add('rose', 'Rose since', 'up', last.n - V[0].n, month(last.iso)); return out; } }
			else add('bought', 'Bought', 'c1', V[0].n, month(V[0].iso));
			V.slice(1).forEach(function (q, i) { add('v' + (i + 1), 'Rose by ' + D.sayMonth(month(q.iso)), 'up', q.n - V[i].n, month(q.iso)); });
		} else if (R.quarters) {
			add('in', 'Put in', 'c5', R.put_in_n, D.readMonth(R.opened)); var Q = R.quarters;
			if (by === 'parts') { add('had', 'Interest so far', 'up', n(R.interest_so_far), month('2026-11-05')); add('due', 'Still to come', 'up', R.at_maturity_n - n(R.value), D.readMonth(R.matures), { done: false }); }
			else if (by === 'years') { var y = {}; Q.forEach(function (q) { var k = q.iso.slice(0, 4) + (q.done ? '' : '+'); y[k] = y[k] || { v: 0, q: q }; y[k].v += q.added_n; y[k].q = q; }); Object.keys(y).sort().forEach(function (k) { add('y' + k, 'Interest in ' + k.slice(0, 4), 'up', y[k].v, month(y[k].q.iso), { done: y[k].q.done }); }); }
			else Q.forEach(function (q, i) { add('q' + i, 'Interest, ' + q.day.replace(/^\w+ /, ''), 'up', q.added_n, month(q.iso), { done: q.done }); });
		} else if (R.app) {
			if (by === 'parts') { add('in', 'Put in', 'c4', 22500, D.month('2023-07')); add('rose', 'Rose', 'up', 4560, D.month('2026-12')); }
			else { [['2023', 6000], ['2024', 6000], ['2025', 4500], ['2026', 6000]].forEach(function (q) { add('y' + q[0], 'Put in, ' + q[0], 'c4', q[1], D.month(q[0] + '-12')); }); add('rose', 'Rose', 'up', 4560, D.month('2026-12')); }
		} else add('all', 'In the account', 'c3', n(R.value), D.readMonth(R.as_of || ''));
		return out;
	}

	if (!window.Cut) window.Cut = function (o) {
		var host = o.host, on = {}, c = { stub: true, lifted: null }, svg = sv('svg', { 'aria-hidden': 'true', style: 'position:absolute;inset:0;width:100%;height:100%' }), pad = { top: 0, right: 0, bottom: 0, left: 0 }, G = {}, by = 'parts', real = null, hid = false, turn = 0, raf = 0, slide = {}, shut = 0, seen = null, lit = null;
		host.appendChild(svg);
		function say(k, x) { (on[k] || []).forEach(function (f) { f(x); }); }
		function col(l) { return l.tone === 'up' ? 'var(--mp-add)' : l.tone === 'down' ? 'var(--mp-drop)' : 'var(--k' + (l.tone || 'c1')[1] + ')'; }
		function build() { c.layers = layers(o.record, by); draw(); }
		function geo() {
			var W = host.clientWidth, H = host.clientHeight, w = Math.max(80, W - pad.left - pad.right), h = Math.max(120, H - pad.top - pad.bottom), top = pad.top + h * 0.36, tall = h * 0.56, bw = Math.min(w * 0.74, 420), x = pad.left + (w - bw) / 2;
			return { W: W, H: H, x: x + turn * 60, w: bw, base: top + tall, tall: tall, top: top };
		}
		function draw() {
			var g = (G.g = geo()), L = c.layers, sum = L[L.length - 1].to, k = g.tall / Math.max(sum, real || 0, hid ? L.length : 0), i = 0;
			while (svg.firstChild) svg.firstChild.remove();
			svg.appendChild(sv('path', { d: 'M' + (g.x - 34) + ' ' + g.top + ' l' + 46 + ' -34 h' + g.w + ' l22 34 Z', fill: 'color-mix(in oklab, var(--c) 34%, #fff)' }));
			svg.appendChild(sv('path', { d: 'M' + (g.x - 34) + ' ' + g.top + ' h34 v' + (g.tall + 8) + ' l-22 -30 Z', fill: 'color-mix(in oklab, var(--c) 62%, #13213A)' }));
			svg.appendChild(sv('path', { d: 'M' + (g.x + g.w * 0.3) + ' ' + (g.top - 20) + ' v-60 l54 -46 l54 46 v60 Z', fill: 'color-mix(in oklab, var(--c) 14%, #fff)' }));
			svg.appendChild(sv('path', { d: 'M' + (g.x + g.w * 0.3 - 12) + ' ' + (g.top - 76) + ' l66 -56 l66 56 Z', fill: 'var(--c)' }));
			L.forEach(function (l) {
				var to = real != null && l === L[L.length - 1] ? Math.max(l.from, real) : l.to, a = hid ? g.tall * i / L.length : l.from * k, b = hid ? g.tall * (i + 1) / L.length : to * k, dx = (slide[l.id] || 0) * -34, y0 = g.base - a * (1 - shut) - shut * 0, y1 = g.base - b; i++;
				l.box = { x0: g.x + dx, x1: g.x + g.w + dx, top: y1, bottom: y0 }; l.box.top = y1;
				svg.appendChild(sv('rect', { x: g.x + dx, y: y1, width: g.w, height: Math.max(1, y0 - y1), fill: l.done ? col(l) : 'color-mix(in oklab, ' + col(l) + ' 30%, #fff)', opacity: c.lifted && c.lifted !== l.id ? 0.45 : 1, stroke: '#fff', 'stroke-width': 1.5, 'stroke-dasharray': l.done ? '' : '5 4' }));
			});
			svg.appendChild(sv('path', { d: 'M' + (g.x - 20) + ' ' + (g.base) + ' h' + (g.w + 24) + ' l-60 46 l-80 30 l-90 -22 Z', fill: 'color-mix(in oklab, var(--c) 70%, #13213A)' }));
			say('frame');
		}
		function run(ms, step) { var t0 = performance.now(); cancelAnimationFrame(raf); if (!ms || o.calm) { step(1); draw(); return Promise.resolve(); } return new Promise(function (ok) { (function f(t) { var p = Math.min(1, Math.max(0, (t - t0) / ms)); step(1 - Math.pow(1 - p, 3)); draw(); if (p < 1) raf = requestAnimationFrame(f); else ok(); })(t0); }); }
		c.lift = function (id, ms) { var was = Object.assign({}, slide); c.lifted = id; return run(ms == null ? 320 : ms, function (p) { c.layers.forEach(function (l) { var a = was[l.id] || 0, b = l.id === id ? 1 : 0; slide[l.id] = a + (b - a) * p; }); }).then(function () { say('move'); }); };
		c.open = c.close = function () { return Promise.resolve(); };
		c.group = function (g) { by = g; slide = {}; c.lifted = null; build(); return Promise.resolve(); };
		c.look = function (a, ms) { var was = turn; return run(ms, function (p) { turn = was + (a - was) * p; }); };
		c.near = function () { return Promise.resolve(); };
		c.at = function (id) { var l = c.layers.filter(function (q) { return q.id === id; })[0]; if (!l || !l.box) return null; return { x: l.box.x1, y: (l.box.top + l.box.bottom) / 2, top: l.box.top, bottom: l.box.bottom, side: 'right' }; };
		c.scale = function (v) { real = v; draw(); }; c.fit = function (p) { pad = Object.assign({ top: 0, right: 0, bottom: 0, left: 0 }, p); draw(); }; c.night = function () { draw(); }; c.hide = function (x) { hid = x; draw(); }; c.light = function (ids) { lit = ids; };
		c.arrive = function (ms) { return Promise.resolve(); }; c.free = function () { cancelAnimationFrame(raf); svg.remove(); };
		c.on = function (k, f) { (on[k] = on[k] || []).push(f); }; build(); return c;
	};

	if (!window.Facts) window.Facts = function (R) {
		var el = D.el, F = {}, on = {}, KIND = { home: ['c1', 'Property'], deposit: ['c5', 'Deposits'], account: ['c4', 'Investments'], savings: ['c3', 'Cash'] }[K.page] || ['c1', ''];
		function box(name, say) { return el('div', 'p-say', [el('b', '', name), say ? el('p', '', say) : null], { css: 'padding:14px 20px', 'data-stub': name }); }
		F.story = { kind: KIND[1], tone: KIND[0], shape: R.quarters ? 'fixed' : R.values || R.app ? 'dated' : 'one', stops: [], parts: [], now: D.month('2026-12'), end: null };
		F.at = function () { return { name: 'Today', say: '', line: '', pairs: [] }; };
		F.figure = el('span', 'fig', R.value);
		F.lead = function () { return el('div', 'f-lead', [el('p', 'p-lab', R.over), el('h2', 'r-ttl', R.title), el('div', 'figs', [F.figure, R.alt ? el('span', 'fig2', R.alt) : null]), el('p', 'p-lab', R.valued ? 'valued ' + R.valued : R.as_of || R.alt_note || ''), el('div', 'r-chips', R.chips.map(function (x) { return D.chip(x[0], 'pause', 'calendar'); }))]); };
		F.strip = function () { return el('div', 'p-fld', [box('The strip of facts')], { css: 'min-height:100px' }); }; F.light = function () {};
		F.events = function () { return box('Events'); }; F.history = function () { return R.app ? box('History') : null; }; F.inside = function () { return R.app ? box('Inside') : null; }; F.returns = function () { return R.app ? box('Returns') : null; };
		F.whatif = function (go) { return R.what_if ? box(R.what_if.label) : null; }; F.notes = function () { return null; }; F.details = function () { return box('Key details'); }; F.files = function () { return box('Files'); };
		F.actions = function () { return el('div', 'p-acts', [el('button', 'r-btn', [D.icon('update'), el('span', '', 'Update')], { type: 'button' })]); };
		F.on = function (k, f) { (on[k] = on[k] || []).push(f); }; return F;
	};
})();
