/* MA-497, option 2c: Home. The house is home.page.picks (by kind, by owner, by country), its stones are home.page.loans, and it runs along home.page.months. */
(function () {
	'use strict';
	var D = K.data, P = D.page, A = K.all.assets, el = I.el, H = I.host, M = P.months, MAX = M.length - 1, now = 0, pick = 'all', leaf = 0, wide = false, house = null, stones = null, sky = null, slide = null, facing = 0, stops = [];
	var picks = {}; P.picks.forEach(function (p) { picks[p.id] = p; }); var ALL = picks.all, total = P.total.figs[0].fig, GBP = { currency: total.currency };
	/* the records on each floor, from Assets: the server must send a drawing its sizes */
	var recs = {}; A.groups.forEach(function (g) { recs[g.id] = g.rows.map(function (r, i) { return I.shape(r, g.id, i); }); });
	var kinds = ALL.own.kinds.map(function (k) { var id = k.id.split(':')[1], g = A.groups.filter(function (x) { return x.id === id; })[0], c = A.summary.chart.switches[0].parts.filter(function (x) { return x.id === id; })[0]; return { id: id, label: k.label, n: I.n(k.fig), fig: k.fig, pct: k.pct, tone: I.KIND[id].tone, sub: c ? c.sub : g ? g.count + '' : '', recs: recs[id] || [] }; });
	/* the sides of the house: whose it is, and where. */
	var sides = [{ id: 'all', label: 'Everyone' }].concat(ALL.whose.members.map(function (m) { return { id: m.id, label: m.label, fig: m.fig, pct: m.pct }; }), ALL.whose.countries.map(function (m) { return { id: m.id, label: m.label, fig: m.fig, pct: m.pct, where: true }; }));
	var WALL = ['r', 'b', 'l'], TURN = [I.REST, -76, -166, -256];
	function wallOf(i) { var s = sides[i]; if (!i) return 0; var list = sides.filter(function (x) { return x !== sides[0] && !!x.where === !!s.where; }); return 1 + (list.indexOf(s) % 3); }
	/* the days a loan ends */
	P.loans.forEach(function (l) { var s = stops.filter(function (x) { return x.v === l.atMonth; })[0]; if (s) s.ids.push(l); else stops.push({ v: l.atMonth, ids: [l], label: l.endLabel }); }); stops.sort(function (a, b) { return a.v - b.v; });
	function left(l, v) { return l.left[v] ? I.n(l.left[v].fig) : 0; }
	function names(ls) { var n = ls.map(function (l) { return l.short || l.name; }); var a = (n[0] || '').split(' '), b = (n[1] || '').split(' '), end = []; while (n.length === 2 && a.length > 1 && b.length > 1 && a[a.length - 1] === b[b.length - 1]) { end.unshift(a.pop()); b.pop(); } if (end.length) return a.join(' ') + ' and ' + b.join(' ') + ' ' + end.join(' ') + (/loan$/.test(end[end.length - 1]) ? 's' : ''); return n.length > 2 ? n[0] + ' and ' + (n.length - 1) + ' more' : n.join(' and '); }

	/* ---- the picture ---- */
	function draw() {
		var host = H('stage'), scene = H('scene'), box = H('sky'); wide = box.offsetWidth >= 760; box.classList.toggle('wide', wide); box.classList.toggle('masked', I.hidden); if (wide) box.insertBefore(H('who'), K.$('.o-key')); else box.insertBefore(H('who'), H('time')); I.empty(host); box.classList.toggle('clear', !P.loans.length); H('payc').hidden = !P.payouts.items.length; H('loanc').hidden = !P.loans.length; K.$('.o-cards').style.setProperty('--c', K.$$('.o-cards > section').filter(function (n) { return !n.hidden; }).length); K.$('.o-cards').classList.toggle('clear', !P.loans.length); var W = scene.offsetWidth, Ht = scene.offsetHeight;
		var hh = wide ? 366 : 276, hw = wide ? 232 : 156, hd = wide ? 180 : 120, cx = wide ? W * 0.41 : 114, base = wide ? 478 : 346, rock0 = 76 * hw * 1.74 / 224, most = I.hidden ? 0 : Math.max.apply(null, [0].concat(P.loans.map(function (l) { return left(l, 0); }))), bs = most ? I.size(most, hw * hh / I.n(total) * Math.cos(I.REST * Math.PI / 180)) : [0, 0], f = Math.min(1, (Ht - (wide ? 22 : 16)) / (base + rock0 + bs[1]), (wide ? 330 : 172) / (bs[0] || 1)); var fw = H('flags').offsetWidth; f = Math.min(f, (W - fw - (wide ? 26 : 4)) / (wide ? 372 : 206)); hh *= f; hw *= f; hd *= f; base = base * f + (1 - f) * (wide ? 24 : 12); cx = wide ? (W < 640 ? 196 * f + 4 : cx) : W > 480 ? (W - fw) / 2 : 114 * f;
		var bg = H('bg'), BW = bg.offsetWidth, BH = bg.offsetHeight; sky = I.sky(bg, BW, BH, { moon: wide ? [BW * 0.655, 26] : [BW - 60, 168], clouds: wide ? [[0.345, 0.16, 0, 150, 1], [0.6, 0.3, 1, 120, 0.8], [0.33, 0.55, 1, 150, 1.1], [0.62, 0.62, 0, 190, 1.2], [0.36, 0.84, 2, 110, 0.9], [0.5, -0.12, 0, 170, 1], [0.38, -0.3, 1, 130, 1.1], [0.64, -0.2, 2, 110, 0.9], [0.6, 0.02, 2, 90, 0.7]] : [[-0.06, 0.16, 1, 92, 0.8], [0.74, 0.17, 2, 70, 0.9], [-0.1, 0.36, 2, 74, 1.1], [0.62, 0.5, 0, 120, 1.2], [0.1, -0.06, 1, 90, 1], [0.6, -0.12, 0, 110, 1.1], [0.42, 0.13, 2, 56, 0.7]] });
		house = I.house({ W: hw, H: hh, D: hd, floors: kinds, onYaw: function (t) { if (stones) stones.node.style.translate = ((t - TURN[facing]) * (wide ? 0.5 : 0.3)).toFixed(1) + 'px 0'; if (sky) sky.drift((t - TURN[facing]) * 0.9); } });
		var pw = hw * 1.74, up = pw / 224, plot = I.plot(pw), front = I.plotFront(pw), stage = el('div', 'o-air', null, { 'aria-hidden': 'true' }); [plot, front].forEach(function (n) { n.style.left = -pw / 2 + 'px'; n.style.top = -34 * up + 'px'; });
		var s = hw * hh / I.n(total) * Math.cos(I.REST * Math.PI / 180), rockH = 76 * up; stones = null;
		var under = function (x) { var u = Math.min(1, Math.abs(x) / (pw / 2)); return u >= 1 ? 6 : rockH * Math.pow(1 - u, 0.72); };
		var ball = P.loans.length ? I.ballast({ loans: P.loans.map(function (l) { return { id: l.id, n: left(l, 0), label: l.short || l.name, say: I.money(l.left[0].fig) }; }), scale: s, same: wide ? 46 : 34, half: Math.min((wide ? 206 : 94) * f, Math.max(60, W - fw - cx - 6)), under: under, pitch: wide ? 6.4 : 4.8, plate: true }) : null;
		var at = el('div', 'o-at', [ball ? ball.node : null, plot], { css: 'left:' + cx + 'px;top:' + base + 'px' }), over = el('div', 'o-at', front, { css: 'left:' + cx + 'px;top:' + base + 'px' });
		house.world.style.left = cx + 'px'; house.world.style.top = base + 'px'; house.node.style.perspectiveOrigin = cx + 'px ' + (base - hh * 0.5) + 'px';
		[at, house.node, over].forEach(function (n) { stage.appendChild(n); }); host.appendChild(stage); stones = ball; house.lift = stage;
		sides.forEach(function (x, i) { if (i && !x.where) house.paint(WALL[wallOf(i) - 1], wall(x)); });
		flags(); owedLine = null; lines(cx, base); unit(s / Math.cos(I.REST * Math.PI / 180)); month(now, false); if (pick !== 'all') { facing = wallOf(index(pick)); paintFor(index(pick)); house.yaw(TURN[facing]); }
	}
	function index(id) { for (var i = 0; i < sides.length; i++) if (sides[i].id === id) return i; return 0; }
	function wall(x) { var p = picks[x.id], parts = {}; p.own.kinds.forEach(function (k, i) { parts[k.id.split(':')[1]] = kinds[i] && kinds[i].n ? I.n(k.fig) / kinds[i].n : 0; }); return { label: x.label, pct: x.pct, parts: parts }; }
	function paintFor(i) { if (!i) return; var x = sides[i], like = sides.filter(function (s) { return s !== sides[0] && !!s.where === !!x.where; }); if (house.node.classList.contains('flat')) house.paint('r', wall(x)); else WALL.forEach(function (w, q) { house.paint(w, like[q] ? wall(like[q]) : null); }); }
	function unit(px) { var u = [1000, 10000, 100000, 1000000].filter(function (n) { return Math.sqrt(n * px) >= 13; })[0] || 1000000, side = Math.round(Math.sqrt(u * px)); H('unit').style.cssText = 'width:' + side + 'px;height:' + side + 'px'; I.empty(H('unitsay')).appendChild(document.createTextNode('This much of a floor’s front, or a stone’s face, is ')); I.words(H('unitsay'), '£' + u.toLocaleString('en-GB')); }

	/* ---- a flag to every floor, and one to the stones ---- */
	var F = {}, owedLine = null;
	function flags() {
		var host = I.empty(H('flags')); F = {}; var floors = kinds.filter(function (k) { return k.n > 0; }).sort(I.byReach).reverse();
		floors.forEach(function (k) {
			var am = el('b', 'fg-n', I.money(k.fig)), pc = el('span', 'fg-p', k.pct), su = el('span', 'fg-s', k.sub), n = el('a', 'fg i-field i-k ' + k.tone, [el('span', 'fg-t', [I.icon(I.KIND[k.id].icon), el('span', 'fg-l', k.label), pc]), el('span', 'fg-r', [am, su])], { href: I.link('assets', k.id), 'data-kind': k.id });
			n.addEventListener('click', function (e) { e.preventDefault(); go(k.id, n.href); }); n.addEventListener('pointerenter', function () { light(k.id); }); n.addEventListener('pointerleave', function () { light(null); }); n.addEventListener('focus', function () { light(k.id); }); n.addEventListener('blur', function () { light(null); });
			host.appendChild(n); F[k.id] = { n: n, am: am, pc: pc, su: su, k: k, v: k.n };
		});
		if (P.loans.length) { var b = el('b', 'fg-n', I.money(M[0].owed)), q = el('span', 'fg-p', M[0].owedPct), r = el('span', 'fg-s', P.loans.length + (P.loans.length === 1 ? ' loan' : ' loans')); var o = el('button', 'fg i-field i-k k-stone', [el('span', 'fg-t', [I.icon('weight'), el('span', 'fg-l', P.owedLabel), q]), el('span', 'fg-r', [b, r])], { type: 'button', 'data-kind': 'owed', go: function () { every(); } }); host.appendChild(o); F.owed = { n: o, am: b, pc: q, su: r }; }
	}
	function light(id) { Object.keys(house.floors).forEach(function (k) { house.floors[k].node.classList.toggle('dim', !!id && id !== k); }); }
	/* flags stand level with their floors as far as they fit, and a line runs from each to its floor */
	function lines(cx, base) {
		var scene = H('scene'), R = scene.getBoundingClientRect(), W = R.width, old = K.$('.o-lines', scene); if (old) old.remove(); var svg = I.sv('svg', { 'class': 'o-lines', width: W, height: R.height, 'aria-hidden': 'true' }), ids = Object.keys(F), fh = wide ? 58 : 47, gap = wide ? 6 : 4, want = ids.map(function (id) {
			if (id === 'owed') { var b = Object.keys(stones.stones).map(function (q) { return stones.stones[q]; }).sort(function (a, c) { return c.w - a.w; })[0], q = b.s.getBoundingClientRect(), st = b.s.firstChild.getBoundingClientRect(); return { id: id, y: st.top - R.top + st.height * 0.55, x: st.right - R.left - 2, q: q }; }
			var f = house.floors[id], n = (f.walls.r && !I.flat() ? f.walls.r : f.front).getBoundingClientRect(); return { id: id, y: n.top - R.top + n.height / 2, x: n.right - R.left };
		});
		var y = wide ? 12 : 4, ys = []; want.forEach(function (w, i) { ys[i] = Math.max(y, w.y - fh / 2); y = ys[i] + fh + gap; });
		/* pushed too low by the ones above: slide them all up together until they fit */
		var low = R.height - 6; for (var i = ids.length - 1; i >= 0; i--) { ys[i] = wide && ids[i] === 'owed' ? low - 6 - fh : Math.min(ys[i], low - fh); low = ys[i] - gap; }
		want.forEach(function (w, i) { var n = F[w.id].n, x = H('flags').offsetLeft, cy = ys[i] + fh / 2; n.style.top = ys[i].toFixed(1) + 'px'; n.style.height = fh + 'px'; var mid = x - (wide ? 16 : 7); var g = I.sv('g', {}); svg.appendChild(g); if (w.id === 'owed') owedLine = { g: g, x0: x + 2, cy: cy, mid: mid, y: w.y, x: w.x }; g.appendChild(I.sv('path', { 'class': 'ln-a', d: 'M' + (x + 2) + ' ' + cy.toFixed(1) + 'H' + mid + 'L' + Math.min(mid, w.x + 5).toFixed(1) + ' ' + w.y.toFixed(1) + 'H' + (w.x - 3).toFixed(1) })); g.appendChild(I.sv('rect', { 'class': 'ln-d', x: (w.x - 6).toFixed(1), y: (w.y - 3).toFixed(1), width: 6, height: 6, rx: 1.5 })); });
		scene.insertBefore(svg, H('flags'));
	}
	/* into a floor: the house comes nearer, and Assets opens there */
	function go(kind, href) {
		if (K.reduced() || I.flat()) { location.href = href; return; } var f = house.floors[kind], b = f.front.getBoundingClientRect(), s = H('scene').getBoundingClientRect(), st = house.lift, ox = b.left + b.width / 2 - s.left, oy = b.top + b.height / 2 - s.top; light(kind); st.style.transformOrigin = ox + 'px ' + oy + 'px';
		K.play(st, [{ transform: 'none' }, { transform: 'translate(' + (s.width * 0.5 - ox) * 0.5 + 'px,' + (s.height * 0.42 - oy) * 0.6 + 'px) scale(' + (wide ? 2.1 : 1.9) + ')' }], 460, { easing: 'cubic-bezier(0.5, 0, 0.7, 0.4)', fill: 'forwards' }).then(function () { location.href = href; });
	}

	/* ---- whose, and where: the house turns to the side that is theirs ---- */
	function who() {
		var host = I.empty(H('who')), one = el('div', 'wr'), two = el('div', 'wr where'); host.appendChild(el('p', 'wh mp-foot', 'Turn the house: a wall is one person’s share')); host.appendChild(one); host.appendChild(two); sides.forEach(function (s, i) { (s.where ? two : one).appendChild(el('button', 'wb', [el('span', 'wb-l', s.label), el('span', 'wb-p', s.pct || '100%'), el('span', 'wb-n', I.money(s.fig || total))], { type: 'button', 'data-side': s.id, 'aria-pressed': String(s.id === pick), go: function () { face(i); } })); });
	}
	function face(i, quiet) {
		var s = sides[i], was = facing; pick = s.id; facing = wallOf(i); paintFor(i); K.$$('.wb').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.side === pick)); });
		var t = TURN[facing], c = house.now; while (t - c > 180) t -= 360; while (c - t > 180) t += 360; if (house.node.classList.contains('flat')) house.node.classList.toggle('wall', !!i); else house.turn(t, 780, function () { house.yaw(TURN[facing]); });
		if (was === facing && i) house.turn(TURN[facing], 1); var p = picks[pick]; amounts(p); large(p); if (!quiet) H('status').textContent = i ? s.label + ': ' + I.plain(I.money(s.fig) + ', ' + s.pct) + ' of what we have.' : 'Inside the house: all of it.';
	}
	function amounts(p) {
		p.own.kinds.forEach(function (k) { var id = k.id.split(':')[1], f = F[id]; if (!f) return; var to = I.n(k.fig), all = f.k.n; if (I.hidden) I.put(f.am, I.money(k.fig)); else K.roll(f.am, f.v, to, function (v) { return I.money(GBP, v); }, 620); f.v = to; I.put(f.pc, p.id === 'all' ? f.k.pct : (all ? Math.round(100 * to / all) : 0) + '%'); I.put(f.su, p.id === 'all' ? f.k.sub : 'of the floor'); f.n.classList.toggle('none', !to); });
	}

	/* ---- the months ---- */
	var X = {};
	function time() {
		var host = I.empty(H('time')); X = {};
		X.back = el('button', 'tb', I.icon('left'), { type: 'button', 'aria-label': 'Back to when the last loan ended', go: function () { step(-1); } }); X.on = el('button', 'tb', I.icon('right'), { type: 'button', 'aria-label': 'On to when the next loan ends', go: function () { step(1); } }); X.at = el('button', 'tn', 'Today', { type: 'button', go: function () { glide(0); } }); X.say = el('span', 'ts-s');
		function fig(name, key) { X[key] = { n: el('b', 'tf-n', ''), p: el('span', 'tf-p', ''), l: el('div', 'tf-l'), v: null }; return el('div', 'tf ' + key, [el('span', 'tf-t', [el('span', '', name), X[key].p]), X[key].n, X[key].l]); }
		slide = I.slider({ max: MAX, label: 'Slide along the months', marks: stops.map(function (s) { return { at: s.v, tone: 'k-stone' }; }), say: function (v) { return M[v].label + ', ' + I.money(M[v].owed) + ' owed, net worth ' + I.money(M[v].net); }, on: function (v) { stop(); month(v, true); } });
		var ticks = el('div', 'tks', P.line.xs.map(function (x, i) { return el('span', i === 0 ? 'a' : i === P.line.xs.length - 1 ? 'z' : '', x.label, { css: 'left:' + 100 * x.at + '%' }); }), { 'aria-hidden': 'true' });
		host.appendChild(el('div', 'tf-2', [fig(P.netLabel, 'net'), fig(P.owedLabel, 'owed')])); if (!P.loans.length) return;
		host.appendChild(el('div', 'th', [X.back, X.at, X.on, X.say])); host.appendChild(el('div', 'trk', [slide, ticks]));
	}
	var run = null; function stop() { if (run) { run.off = true; run = null; } }
	/* an arrow slides there, so what happens on the way is seen */
	function glide(to) { stop(); var from = now; if (K.reduced() || from === to) { slide.set(to); month(to, true); return; } var me = (run = { off: false }), t0 = performance.now(), ms = Math.min(900, 300 + Math.abs(to - from) * 5); (function f(n) { if (me.off) return; var p = Math.min(1, Math.max(0, (n - t0) / ms)), e = p < 0.5 ? 2 * p * p : 1 - Math.pow(2 - 2 * p, 2) / 2, v = Math.round(from + (to - from) * e); if (v !== now || p === 1) { slide.set(v); month(v, true); } if (p < 1) requestAnimationFrame(f); else run = null; })(t0); }
	function step(d) { var s = d > 0 ? stops.filter(function (x) { return x.v > now; })[0] : stops.filter(function (x) { return x.v < now; }).pop(); glide(s ? s.v : d > 0 ? MAX : 0); }
	function month(v, play) {
		var m = M[v], was = now; now = v; I.put(X.net.n, I.money(m.net)); I.put(X.owed.n, I.money(m.owed)); I.put(X.net.p, I.n(m.net) < 0 ? 'more is owed' : m.oursPct + ' ours'); I.put(X.owed.p, m.owedPct); [['net', m.netChange], ['owed', m.owedChange]].forEach(function (c) { I.empty(X[c[0]].l); if (c[1]) X[c[0]].l.appendChild(I.lit(c[1], { size: 'medium', words: null })); if (c[1]) X[c[0]].l.appendChild(el('span', 'tf-w', c[1].words)); });
		if (X.at) { I.put(X.at, m.label); X.at.setAttribute('aria-label', v ? m.label + '. Back to today' : 'Today'); X.at.classList.toggle('on', v > 0); X.back.disabled = !v; X.on.disabled = v >= MAX; }
		var next = stops.filter(function (s) { return s.v > v; })[0], here = stops.filter(function (s) { return s.v === v; })[0]; I.empty(X.say); if (here && v) { X.say.appendChild(el('b', '', names(here.ids))); X.say.appendChild(document.createTextNode(here.ids.length > 1 ? ' are paid off' : ' is paid off')); } else if (next) { X.say.appendChild(el('b', '', names(next.ids))); X.say.appendChild(document.createTextNode((next.ids.length > 1 ? ' end next, ' : ' ends next, ') + next.label)); } else X.say.appendChild(document.createTextNode(P.line.clearShort));
		if (stones) { stones.node.style.setProperty('--t', play ? '120ms' : '0ms'); var fell = stones.level(function (id) { return left(P.loans.filter(function (l) { return l.id === id; })[0], v); }, play); if (fell.length && play && house.lift) K.play(house.lift, [{ transform: 'none' }, { transform: 'translateY(-9px)', offset: 0.4, easing: 'cubic-bezier(0.4, 0, 0.6, 1)' }, { transform: 'none' }], 620); }
		if (F.owed) { I.put(F.owed.am, I.money(m.owed)); I.put(F.owed.pc, m.owedPct); var on = P.loans.filter(function (l) { return left(l, v) > 0; }).length; I.put(F.owed.su, on ? on + (on === 1 ? ' loan' : ' loans') : 'all paid off'); }
		if (owedLine && stones) { var bg1 = Object.keys(stones.stones).map(function (q) { return stones.stones[q]; }).sort(function (a, b) { return b.w - a.w; })[0], q1 = bg1.on && !I.hidden ? Math.sqrt(left(P.loans.filter(function (l) { return l.id === bg1.l.id; })[0], v) / bg1.l.n) : bg1.on ? 1 : 0, dx = bg1.w * (1 - q1) * 0.5, dy = bg1.h * (1 - q1) * 0.55; owedLine.g.style.opacity = q1 ? 1 : 0; owedLine.g.firstChild.setAttribute('d', 'M' + owedLine.x0 + ' ' + owedLine.cy.toFixed(1) + 'H' + owedLine.mid + 'L' + Math.min(owedLine.mid, owedLine.x - dx + 5).toFixed(1) + ' ' + (owedLine.y - dy).toFixed(1) + 'H' + (owedLine.x - dx - 3).toFixed(1)); owedLine.g.lastChild.setAttribute('transform', 'translate(' + -dx.toFixed(1) + ' ' + -dy.toFixed(1) + ')'); }
		if (sky && !I.hidden) sky.rise((I.n(M[0].owed) - I.n(m.owed)) / I.n(total) * house.H);
		/* a drawer is open from the day it pays */
		var t = 24318 + v, iso = v ? (Math.floor((t - 1) / 12)) + '-' + ('0' + ((t - 1) % 12 + 1)).slice(-2) + '-31' : '0'; Object.keys(house.drawers).forEach(function (id) { var d = house.drawers[id]; d.classList.toggle('open', !!(d.when && v && d.when <= iso) || d.held === true); });
		loans(); K.$$('.lf').forEach(function (b, i) { var g = groups[i], on = v >= g.at && v > 0; b.classList.toggle('paid', on); I.put(b.querySelector('.lf-t > span'), on ? 'Paid out' : g.items.length > 1 ? g.items.length + ' deposits' : g.items[0].place); }); if (was !== v && play && (v === 0 || here)) H('status').textContent = m.label + '. ' + X.say.textContent + '. ' + I.plain(I.money(m.owed)) + ' owed.';
	}

	/* ---- the total, what is ready, the currencies ---- */
	function top() {
		I.put(H('sum'), I.money(total)); H('toall').href = I.link('assets'); if (!H('toall').querySelector('svg')) H('toall').appendChild(I.icon('right')); var c = I.empty(H('ccy')); P.total.figs.slice(1).forEach(function (f) { var n = el('span', 'cy', el('b', '', I.short(f.fig))); if (f.rate) n.appendChild(el('span', '', [I.raw(f.rate)])); c.appendChild(n); });
		var s = I.empty(H('stats')); P.total.stats.forEach(function (t) { s.appendChild(el('div', 'os', [el('span', 'os-l', t.label), t.change ? I.lit(t.change, { size: 'medium' }) : el('b', '', I.money(t.fig)), el('span', 'os-s', t.note + (t.change ? ' ' + t.change.words : ''))])); });
		I.put(H('foot'), D.foot); H('toassets').href = I.link('assets'); H('todep').href = I.link('assets', 'deposits'); ['toassets', 'todep', 'todebt'].forEach(function (n) { if (!H(n).querySelector('svg')) H(n).appendChild(I.icon('right', 's')); });
		H('allloans').hidden = P.loans.length <= 3; I.put(H('allloans'), 'Show all ' + P.loans.length); I.empty(H('told')).appendChild(document.createTextNode(I.plain('A house of ' + kinds.filter(function (k) { return k.n; }).length + ' floors, each as tall as its part of ' + I.money(total) + ': ' + kinds.map(function (k) { return k.label.toLowerCase() + ' ' + k.pct; }).join(', ') + '. ' + (P.loans.length ? P.loans.length + ' stones hang under it, ' + I.money(M[0].owed) + ' owed; as they are paid they drop away and it climbs.' : 'Nothing is owed.'))));
	}

	/* ---- paying out next: one leaf for each day; the pressed one turns over and tells its story ---- */
	var groups = []; P.payouts.items.forEach(function (i) { var g = groups.filter(function (x) { return x.on === i.on; })[0]; if (g) g.items.push(i); else groups.push({ on: i.on, items: [i], at: i.atMonth, wait: i.wait, days: i.days }); });
	groups.forEach(function (g) { var t = (P.payouts.together || []).filter(function (x) { return x.on === g.on; })[0]; g.gets = t ? t.gets : g.items[0].gets; g.story = t ? t.story : g.items[0].story; g.by = g.items[g.items.length - 1].soFar; g.day = g.items[0].day; });
	function pay() {
		var p = P.payouts, s = I.empty(H('paysum')), host = I.empty(H('leaves')); if (!groups.length) { s.appendChild(document.createTextNode('No deposit pays out from here.')); return; }
		s.appendChild(el('b', 'mp-num-l', I.money(p.total))); s.appendChild(el('span', 'mp-sub mp-ink2', 'from the next ' + p.items.length + ' deposits'));
		groups.forEach(function (g, i) { var w = g.wait.match(/^in (\d+) (\w+)$/) || [null, String(g.days), 'days']; host.appendChild(el('button', 'lf', [I.cal(g.on, [w[1], w[2]], 'k-c5'), el('span', 'lf-t', [el('b', '', I.money(g.gets)), el('span', '', g.items.length > 1 ? g.items.length + ' deposits' : g.items[0].place)])], { type: 'button', 'aria-pressed': String(i === leaf), 'aria-label': g.day + ', ' + I.plain(I.money(g.gets)) + ', ' + g.wait, go: function () { open(i); } })); }); story();
	}
	function open(i) {
		var was = leaf, g = groups[i]; leaf = i; K.$$('.lf').forEach(function (b, q) { b.setAttribute('aria-pressed', String(q === i)); }); story(groups[was]);
		Object.keys(house.drawers).forEach(function (id) { var d = house.drawers[id]; d.held = g.items.some(function (x) { return x.id === id; }); }); month(now, false);
		/* the money goes from its drawer to what has been paid by then */
		var d = house.drawers[g.items[0].id], a = d && d.querySelector('.dr-f').getBoundingClientRect(), port = K.device === 'iphone' ? 96 : 0; if (!a || a.bottom < port + 4 || a.top > innerHeight - 40) a = K.$$('.lf')[i].getBoundingClientRect(); if (!I.hidden) I.slip(a, K.$('.by b').getBoundingClientRect(), 'k-c5', I.money(g.gets));
		H('status').textContent = g.day + ': ' + I.plain(I.money(g.gets)) + ', ' + g.wait + '.';
	}
	function story(from) {
		var g = groups[leaf], t = g.story, host = I.empty(H('story')), put = t.put && I.n(t.put), got = t.earned && I.n(t.earned);
		host.appendChild(el('div', 'sline', [el('span', '', t.opened), el('span', 'sl-r', el('i', '', null, { css: 'transform:scaleX(' + (t.gone || 0) + ')' }), { role: 'img', 'aria-label': Math.round(100 * (t.gone || 0)) + '% of the way there' }), el('span', '', g.day)]));
		if (put) { var bar = el('div', 'sb', [el('span', 'sb-a', [el('b', '', I.money(t.put)), el('span', '', 'put in')], { css: I.hidden ? '' : 'flex-grow:' + put }), el('span', 'sb-b', null, { css: I.hidden ? '' : 'flex-grow:' + got })]); host.appendChild(bar); host.appendChild(el('p', 'sb-s', [el('span', '', 'Earned '), I.lit({ way: 'up', good: true, fig: t.earned }, { size: 'medium' }), t.rate ? el('span', '', [I.raw(' at ' + t.rate)]) : null])); } else host.appendChild(el('p', 'sb-s', [el('span', '', [I.raw(t.says || 'What was put in is not on record.')]), t.rate ? el('span', '', [I.raw(' It earns ' + t.rate + '.')]) : null]));
		if (g.items.length === 1) host.appendChild(el('p', 'sb-s si-1', [I.raw(g.items[0].what + ' · ' + g.items[0].whose)])); else host.appendChild(el('ul', 'si', g.items.map(function (x) { return el('li', '', [el('span', 'si-n', [el('b', '', x.place), el('span', '', [I.raw(x.what + ' · ' + x.whose)])]), el('b', 'si-a', I.money(x.gets))]); })));
		var b = el('b', 'mp-num', I.money(g.by)); host.appendChild(el('p', 'by', [el('span', '', 'Paid out by then'), b])); if (from && !I.hidden) K.roll(b, I.n(from.by), I.n(g.by), function (v) { return I.money(GBP, v); }, 420, 520);
	}

	/* ---- the loans ---- */
	function loanRow(l, v) { var n = left(l, v), pay = l.payment ? I.money(l.payment) + (l.payment.post || '') : l.stays || ''; return el('div', 'lr' + (n ? '' : ' done'), [el('span', 'lr-n', [el('b', '', [I.raw(l.name)]), el('span', '', pay)]), el('span', 'lr-a', [n ? el('b', '', I.money(GBP, n)) : el('b', 'dn', 'Paid off'), el('span', '', (n ? '' : 'since ') + (n ? l.ends : l.endLabel))])]); }
	function loans() {
		var host = I.empty(H('loans')), v = now, on = P.loans.slice().sort(function (a, b) { return a.atMonth - b.atMonth; }), go2 = on.filter(function (l) { return left(l, v) > 0; }), max = wide ? 5 : 4; if (!P.loans.length) { I.put(H('loansay'), 'Nothing is owed.'); return; }
		var few = go2.slice(0, max); if (few.length < max) few = on.slice(-max); few.forEach(function (l) { host.appendChild(loanRow(l, v)); }); I.put(H('loansay'), v ? M[v].label + (go2.length ? ': ' + go2.length + ' of ' + on.length + ' left, the next to end first' : ': every one is paid off') : 'The next to end first, if every payment is made'); if (!H('loansmore').firstChild && on.length > max && wide) H('loansmore').appendChild(I.more('Show all ' + on.length + ' loans', every));
	}
	function every() { I.sheet('What is left on each loan', [el('div', 'i-rows', P.loans.map(function (l) { return loanRow(l, now); })), el('a', 'i-more', ['Open Debts', I.icon('right')], { href: '#' })], { sub: M[now].label + ' · ' + I.money(M[now].owed) + ' owed · ' + P.line.clearShort }); }

	/* ---- the largest, of the side that faces us ---- */
	var big = null; H('allbig').addEventListener('click', function () { I.sheet(big.largest.title, el('div', 'i-rows', big.largest.rows.map(bigRow)), { sub: I.money(big.id === 'all' ? total : sides[index(big.id)].fig) + ' in all' }); });
	H('allloans').addEventListener('click', every);
	function large(p) {
		var g = p.largest, host = I.empty(H('large')); I.put(H('largetitle'), g.title); H('allbig').hidden = wide || g.rows.length <= 4; I.put(H('allbig'), 'Show all ' + g.rows.length); big = p; tab(); g.rows.slice(0, wide ? 7 : 4).forEach(function (r) { host.appendChild(bigRow(r)); });
	}
	/* on a phone the largest and the loans share one card */
	var show = 'large'; K.$$('.o-seg button').forEach(function (b) { b.addEventListener('click', function () { show = b.dataset.show; tab(); K.$('.o-' + show + ' .o-seg button[data-show=' + show + ']').focus({ preventScroll: true }); K.play(K.$('.o-' + show + ' .i-rows'), [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], 240); }); });
	function tab() { K.$('.o-large').classList.toggle('off', show !== 'large'); K.$('.o-loans').classList.toggle('off', show !== 'loans'); K.$$('.o-seg button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.show === show)); }); }
	function bigRow(r) {
		var id = r.id, t = null; Object.keys(recs).forEach(function (k) { recs[k].forEach(function (s) { if (s.id === id) t = s; }); }); var a = t ? I.art(t.what, t, { w: t.what === 'clock' ? 17 : t.what === 'plant' ? 22 : t.kind === 'property' ? 40 : 32, tone: t.tone }) : null; return el('a', 'gr', [el('span', 'gr-p i-k ' + (t ? t.tone : ''), a), el('span', 'gr-n', [el('b', '', [I.raw(r.name)]), el('span', '', [I.raw(r.note)])]), el('b', 'gr-a', I.money(r.fig))], { href: I.link('assets', t ? t.kind + '&rec=' + id : '') });
	}

	function all() { top(); who(); time(); pay(); draw(); amounts(picks[pick]); large(picks[pick]); if (slide) slide.set(now); }
	function arrive() {
		if (K.reduced()) return; if (!I.flat()) house.turn(house.now, 0); house.build(function (n) { if (stones) K.play(stones.node, [{ transform: 'translateY(-46px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 420, { delay: 180 + n * 60 }); });
		K.$$('.fg').reverse().forEach(function (n, i) { K.play(n, [{ transform: 'translateX(36px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 380, { delay: 90 + i * 60 }); }); K.$$('.o-at .i-plot').forEach(function (n) { K.play(n, [{ transform: 'translateY(26px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 380); }); var l = K.$('.o-lines'); K.play(l, [{ opacity: 0 }, { opacity: 1 }], 260, { delay: 560 });
	}
	all(); I.eye(function () { all(); });
	I.reach(H('stage'), { get now() { return house.now; }, yaw: function (t) { house.yaw(t); }, turn: function (t, ms, f) { house.turn(t, ms, f); }, stop: function () { house.stop(); } }, { rest: function () { return TURN[facing]; }, next: function (d) { var i = index(pick), list = sides.filter(function (s) { return !s.where; }), q = list.indexOf(sides[i]); if (q < 0) q = 0; face(sides.indexOf(list[(q + d + list.length) % list.length])); } });
	H('stage').addEventListener('click', function (e) { if (H('stage').dataset.dragged) return; var hit = null; Object.keys(house.floors).forEach(function (k) { var r = house.floors[k].front.getBoundingClientRect(); if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) hit = k; }); if (hit && !facing) go(hit, F[hit].n.href); });
	var W0 = H('sky').offsetWidth; addEventListener('resize', function () { var w = H('sky').offsetWidth; if (w !== W0) { W0 = w; draw(); amounts(picks[pick]); large(picks[pick]); } });
	addEventListener('pageshow', function (e) { if (e.persisted) { K.stop(); draw(); } });
	addEventListener('keydown', function (e) { if (e.key === 'Escape' && !K.$('dialog[open]') && pick !== 'all') face(0); });
	I.ready(function () { arrive(); }); K.onPlay(function () { now = 0; pick = 'all'; facing = 0; leaf = 0; all(); arrive(); });
})();
