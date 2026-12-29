/* MA-496, 1c: a home loan with one balance on record. An unfinished tower in a lake: its solid floors are what is drawn, its pencil ones the rest of
   what is sanctioned. A line leaves it at the height of what is owed, level, a lamp for each payment; in the payoff month all of it goes down at once. */
(function () {
	'use strict';
	var h = TK.h, s = TK.s, P = TK.P, R = TK.R, G = TK.G, f1 = TK.f1, D = K.data, S = K.all.debts.schedule, rec = document.getElementById('rec'), host = {}, stat = {}, ev = {};
	K.$$('[data-host]', rec).forEach(function (n) { host[n.dataset.host] = n; });
	D.stats.rows.forEach(function (r) { stat[r.id] = r; }); D.events.rows.forEach(function (e) { ev[e.id] = e; });
	/* its own ticket on the Debts page: the same shade, the same end */
	var T = TK.debts().filter(function (t) { return t.name === D.title; })[0] || { k: 'home', v: 0, endAt: null }; TK.dress(host.ticket, T); host.ticket.classList.add('hl');
	function num(t) { return Number(String(t || '').replace(/[^\d.]/g, '')); }
	var SAN = stat.sanctioned ? num(stat.sanctioned.say) : 0, PAY = stat.payment ? num(stat.payment.say) : 0, FLOOR = 500000, END = T.endAt || 0, FARES = PAY && stat.interest ? Math.round(num(stat.interest.say) / PAY) : 0;
	/* interest only: each payment is the same month's interest, so what is left stands level and the count of payments is the count of months */
	var seed = Math.round(D.value.n / 7) + 202, at = 0, on = null, A = null, box = null, fig = null, plate = null, stamp_ = null, est_ = null, tags = {}, train = null, cars = null, sink = null, sinkR = null, solid = null, pencil = null, sun = null, flag = null, lamps = [], fares = [], was = null, wasOn = null, down = false, uid = 'hl' + seed;
	function name(i) { return S[i].say; }
	function rupees(n) { return '₹' + Math.round(n).toLocaleString('en-IN'); }
	function money(n) { return D.value.in === 'INR' ? rupees(n) : K.pounds(n); }

	function top() {
		var n = TK.empty(host.top), nx = ev.next, est = D.chips.filter(function (c) { return /estimate/i.test(c.text); })[0], said = D.line.split('. '); if (said.length > 1 && said[0].indexOf(D.value.say) === 0) said.shift();
		var head = TK.head(Object.assign({}, D, { today: name(0), line: said.join('. ').replace('An estimate: drawn so far:', 'An estimate, drawn so far:'), chips: D.chips.filter(function (c) { return c !== est && !(ev.payoff && /^Ends /.test(c.text)); }) })); n.appendChild(head); fig = TK.figure(head);
		est_ = null; if (est) { est_ = h('span', 'hl-est', est.text); head.appendChild(est_); }
		box = h('div', 'box'); plate = TK.say(function () { on = null; mark(); ride(0, 700); }); stamp_ = TK.mark('PAID OFF', name(END));
		var small = rec.clientWidth < 700, key = TK.hidden ? 'Amounts are hidden, so these heights are only a picture.' : (SAN ? (small ? 'Each floor ₹5,00,000: solid is drawn, pencil not yet.' : 'Each floor is ₹5,00,000: solid is drawn, pencil is not yet. ') : 'Height is what is left. ') + (small ? '' : PAY ? 'An arch is a year, a lamp a payment.' : 'An arch is a year.');
		var pic = h('div', 'rc-pic hl-pic', [box, plate.node, stamp_, h('p', 'hl-key mp-foot', key)]); n.appendChild(pic);
		var st = nx ? TK.stub(seed, ['Next payment', nx.title.replace('Next: ', ''), nx.say, nx.note + (stat.rate && /interest only/.test(stat.rate.note) ? ', interest only' : '')]) : TK.stub(seed, ['One payment', name(END), D.value.say, 'all of it, as planned']); n.appendChild(st); st.draw(); draw(pic);
		var held = false; TK.drag(pic, function (x) { if (!held) { K.stop(); held = true; } on = null; mark(); put(month(x)); }, function (moved, x) { held = false; if (!moved) { on = null; mark(); ride(month(x), 420); } });
	}
	function month(x) { var r = box.getBoundingClientRect(); return Math.max(0, Math.min(END, Math.round((x - r.left - A.x0) / (A.x1 - A.x0) * END))); }

	function draw(pic) {
		var small = rec.clientWidth < 700, w = pic.clientWidth, hh = small ? 214 : TK.room(pic, plate.node), g = s('svg', { width: w, height: hh, viewBox: '0 0 ' + w + ' ' + hh, role: 'img', 'aria-label': TK.plain((SAN ? 'A half-built tower in a lake: ' + D.value.say + ' of its ' + stat.sanctioned.say + ' is drawn and solid, the rest is pencil. ' : '') + 'A railway stands level at ' + D.value.say + ' until ' + name(END) + ', when it all goes down at once') });
		TK.empty(box); box.style.height = hh + 'px'; box.style.position = 'relative'; box.classList.remove('cleared'); box.appendChild(g); down = false; was = null; tags = {}; lamps = [];
		var base = hh - (small ? 52 : Math.round(hh * 0.25)), H = base - (small ? 34 : 54), lv = TK.hidden ? 0.36 : SAN ? D.value.n / SAN : 0.36, dh = H * lv, y = base - dh, tx = small ? 14 : 28, tw = SAN ? (small ? 52 : 92) : -tx - 4, x0 = SAN ? tx + tw + (small ? 62 : 122) : (small ? 84 : 150), x1 = w - (small ? 56 : 98), fl = TK.hidden ? H / 10 : SAN ? H * FLOOR / SAN : 0;
		function X(i) { return x0 + (x1 - x0) * i / END; } A = { x0: x0, x1: x1, X: X, y: y, dh: dh, base: base };
		/* above the lake and below it: what sinks goes out of sight at the water */
		var defs = G(g), a = s('clipPath', { id: uid + 'a' }), b = s('clipPath', { id: uid + 'b' }); a.appendChild(s('rect', { x: 0, y: 0, width: w, height: base })); b.appendChild(s('rect', { x: 0, y: base, width: w, height: hh - base })); defs.appendChild(a); defs.appendChild(b);
		function above() { return G(g, { 'clip-path': 'url(#' + uid + 'a)' }); }
		/* sky, its ruled lines bent round the sun; the moon over the tower; hills */
		var sx = w - (small ? 40 : 66), sr = small ? 30 : 47; TK.sky(g, w, base, seed, small ? (est_ ? null : [w * 0.74, 30, 14]) : [w * 0.505, 112, 24], { step: 4.6 });
		sun = G(above()); TK.rosette(sun, sx, base - 6, sr * 2.1, seed, 't3', 0.8); P(sun, TK.ring(sx, base - 6, sr), 'lit'); P(sun, TK.relief(sx - sr, sx + sr - 5, base - sr * 0.62, base, 4.4, function () { return 0; }), null, 't1', 0.9, { 'clip-path': 'none' }); trim(sun, sx, base - 6, sr);
		P(g, TK.relief(0, w, base - (small ? 15 : 24), base, 3.4, function (q, yy) { return -Math.abs(Math.sin(q / 74 + 0.7)) * (small ? 9 : 17) * (1 - (base - yy) / 30); }), null, 't3', 0.8);
		/* the lake, and in it the tower as it will be: every floor of what is sanctioned */
		R(g, 0, base, w, hh - base, 't0'); var lake = G(g, { 'clip-path': 'url(#' + uid + 'b)' }), sq = (hh - base - (small ? 6 : 8)) / H, i, c, d = '', many = fl ? Math.ceil(H / fl - 0.02) : 0, cols = small ? 3 : 5;
		if (SAN) for (i = 0; i < many; i++) { var fh = Math.min(fl, H - i * fl) * sq; R(lake, tx + 1, base + 2 + i * fl * sq, tw - 2, Math.max(1, fh - 1.1), 't3'); if (fh > 3) for (c = 0; c < cols; c++) R(lake, tx + 5 + c * (tw - 6) / cols, base + 2.6 + i * fl * sq, (tw - 6) / cols - 4, Math.max(1, fh - 2.6), (i * 3 + c + seed) % 5 ? 't0' : 'lit'); }
		sinkR = G(lake); bridge(sinkR, base + 1 + dh * sq, base, true); P(lake, 'M' + (sx - sr) + ' ' + base + 'a' + sr + ' ' + f1(sr * 0.52) + ' 0 0 0 ' + 2 * sr + ' 0z', 'color-mix(in oklab, var(--lit) 62%, var(--t0))');
		P(lake, TK.relief(0, w, base + 4, hh + 3, 3.6, function (q, yy) { return Math.sin(q / 10 + yy) * 0.9; }), null, 't1', 1); d = ''; var rq = TK.rng(seed); for (i = 0; i < (small ? 12 : 26); i++) { var lx = rq() * w, ly = base + 5 + rq() * (hh - base - 9); d += 'M' + f1(lx) + ' ' + f1(ly) + 'h' + f1(6 + rq() * 20); } P(lake, d, null, 't4', 1.1, { 'stroke-linecap': 'round' });

		/* the tower */
		if (SAN) {
			var topY = base - H; pencil = G(g); d = ''; for (i = Math.ceil(lv * H / fl + 0.001); i < H / fl; i++) d += 'M' + tx + ' ' + f1(base - i * fl) + 'h' + tw; P(pencil, d, null, 't3', 1); d = ''; for (c = 1; c < cols; c++) d += 'M' + f1(tx + c * tw / cols) + ' ' + f1(y) + 'V' + f1(topY); P(pencil, d, null, 't2', 1); P(pencil, 'M' + tx + ' ' + f1(y) + 'V' + f1(topY) + 'h' + tw + 'V' + f1(y), null, 't5', 1.5, { 'stroke-dasharray': '6 3.500' });
			solid = G(above()); var cx = tx + tw * 0.5, cy = topY - (small ? 9 : 17); d = ''; for (i = y; i > cy + 6; i -= 7) d += 'M' + f1(cx - 3) + ' ' + f1(i) + 'L' + f1(cx + 3) + ' ' + f1(i - 7);
			P(solid, 'M' + f1(cx - 3) + ' ' + f1(y) + 'V' + f1(cy) + 'M' + f1(cx + 3) + ' ' + f1(y) + 'V' + f1(cy) + d + 'M' + (tx - 10) + ' ' + f1(cy) + 'H' + (tx + tw + 16) + 'M' + (tx - 10) + ' ' + f1(cy + 4) + 'H' + (tx + tw + 16) + 'M' + f1(cx) + ' ' + f1(cy - (small ? 8 : 13)) + 'L' + (tx + tw + 14) + ' ' + f1(cy) + 'M' + f1(cx) + ' ' + f1(cy - (small ? 8 : 13)) + 'L' + (tx - 8) + ' ' + f1(cy) + 'M' + f1(cx) + ' ' + f1(cy - (small ? 8 : 13)) + 'V' + f1(cy), null, 't5', small ? 1.1 : 1.4);
			R(solid, tx - 12, cy + 4, small ? 8 : 12, small ? 5 : 8, 't5'); if (!small) { var hk = tx + tw * 0.8; P(solid, 'M' + f1(hk) + ' ' + f1(cy + 4) + 'v' + f1((y - cy) * 0.42) + 'm-12 8l12 -8l12 8', null, 't5', 1.2); R(solid, hk - 14, cy + 12 + (y - cy) * 0.42, 28, 5, 't5'); }
			R(solid, tx, y, tw, dh, 't5'); d = ''; for (i = 0; i * fl < dh; i++) { var fy = base - (i + 1) * fl; if (fy >= y - 0.5) { for (c = 0; c < cols; c++) R(solid, tx + 5 + c * (tw - 6) / cols, fy + fl * 0.24, (tw - 6) / cols - 4, fl * 0.52, (i * 3 + c + seed) % 7 ? 't1' : 'lit', 0.6); } d += 'M' + tx + ' ' + f1(base - i * fl) + 'h' + tw; } P(solid, d, null, 't3', 1); R(solid, tx + tw - (small ? 4 : 7), y, small ? 4 : 7, dh, 't3'); d = ''; for (c = 0; c <= cols * 2; c++) d += 'M' + f1(tx + 2 + c * (tw - 4) / cols / 2) + ' ' + f1(y) + 'v-' + (c % 2 ? 4 : 7); P(solid, d, null, 't5', 1.4);
		}
		/* the line: the platform it stands at is solid, the months ahead are in outline. All of it is what is owed, so all of it goes down together */
		sink = G(above()); bridge(sink, y, base, false);
		function bridge(q, yy, foot, mirror) {
			var m = mirror ? -1 : 1, hy = Math.abs(foot - yy), i, path = 'M' + f1(X(0)) + ' ' + f1(yy) + 'H' + f1(x1) + 'V' + f1(foot) + 'H' + f1(X(0)) + 'Z', eyes = '', hatch = '', jan = []; for (i = 1; i <= END; i++) if (/^Jan/.test(name(i))) jan.push(i); if (jan[0] !== 1) jan.unshift(0); if (jan[jan.length - 1] !== END) jan.push(END);
			for (i = 0; i < jan.length - 1; i++) { var l = X(jan[i]) + 4, r = X(jan[i + 1]) - 4, rx = (r - l) / 2, ry = Math.min(rx, hy - (mirror ? 5 : 10)); path += 'M' + f1(l) + ' ' + f1(foot) + 'V' + f1(foot - m * (hy - (mirror ? 5 : 10) - ry)) + 'A' + f1(rx) + ' ' + f1(ry) + ' 0 0 ' + (mirror ? 0 : 1) + ' ' + f1(r) + ' ' + f1(foot - m * (hy - (mirror ? 5 : 10) - ry)) + 'V' + f1(foot) + 'Z'; if (!mirror) { if (i) eyes += TK.ring(X(jan[i]), yy + 13, small ? 3 : 5); hatch += 'M' + f1(l + 5) + ' ' + f1(foot) + 'A' + f1(rx - 5) + ' ' + f1(ry - 5) + ' 0 0 1 ' + f1(r - 5) + ' ' + f1(foot); } }
			P(q, path, mirror ? 't1' : 't2', mirror ? 't3' : 't4', 1.1, { 'fill-rule': 'evenodd' }); if (mirror) { R(q, SAN ? tx + tw : -4, foot, x0 - (SAN ? tx + tw : -4), hy, 't2'); return; }
			P(q, hatch, null, 't3', 0.9); P(q, eyes, 't1', 't4', 1.1); var p0 = SAN ? tx + tw : -4; TK.arcade(q, p0, x0, yy, foot, small ? 2 : 3, 't5', 't3', 7);
			P(q, 'M' + f1(x0) + ' ' + f1(yy) + 'H' + f1(x1), null, 't4', 3); P(q, 'M' + f1(p0) + ' ' + f1(yy) + 'H' + f1(x0), null, 't5', 5);
			/* a lamp for each month's payment */
			if (PAY) for (i = 1; i <= END; i++) { var L = G(q), hi = small ? 14 : 24; P(L, 'M' + f1(X(i)) + ' ' + f1(yy) + 'v-' + hi, null, 't3', 1); lamps.push(P(L, TK.ring(X(i), yy - hi, small ? 1.6 : 2.6), 't1', 't4', 1)); }
			/* the platform's roof, over the train that waits */
			if (!TK.hidden || SAN) { var ro = small ? 24 : 36, r0 = p0 + (small ? 3 : 8), r1 = x0 + (small ? 2 : 4); P(q, 'M' + f1(r0 + 6) + ' ' + f1(yy) + 'v-' + ro + 'M' + f1(r1 - 6) + ' ' + f1(yy) + 'v-' + ro, null, 't5', small ? 1.8 : 2.6); P(q, 'M' + f1(r0 - 3) + ' ' + f1(yy - ro) + 'H' + f1(r1 + 3) + 'l-5 -5H' + f1(r0 + 2) + 'z', 't5'); d = ''; for (i = r0; i < r1; i += 6) d += 'M' + f1(i) + ' ' + f1(yy - ro) + 'a3 3 0 0 0 6 0'; P(q, d, 't3'); }
			cars = TK.train(q, 0, 0, 1, small ? 1 : 2); cars.style.cssText = '--t0:var(--on);--t5:var(--mp-hero);--t4:var(--mp-coral);--t3:var(--mp-hero)';
			flag = G(q); P(flag, 'M' + f1(x1) + ' ' + f1(yy) + 'v-' + (small ? 22 : 34), null, 't5', 2.4); R(flag, x1, yy - (small ? 22 : 34), small ? 12 : 17, small ? 6 : 8, 'lit', 1);
		}
		/* the house on its shore, where the line will come down */
		TK.clouds(g, base + 3, w - (small ? 56 : 92), w + 10, small ? 8 : 12, 17, { fill: 't4', line: 't2' }); TK.house(g, w - (small ? 26 : 44), base - 1, small ? 0.86 : 1.35); if (!small) TK.clouds(g, base + 4, -6, 30, 10, 31, { fill: 't4', line: 't2' });

		function tag(k, cls, t, x, yy, mid) { var n = h('span', 'hl-tag ' + cls, t, { 'aria-hidden': 'true' }); box.appendChild(n); var l = Math.max(4, Math.min(w - n.offsetWidth - 4, x - (mid ? n.offsetWidth / 2 : 0))); n.style.transform = 'translate(' + f1(l) + 'px,' + f1(yy) + 'px)'; n.t = n.style.transform; tags[k] = n; return n; }
		if (SAN) { tag('san', 'pen', stat.sanctioned.say + ' sanctioned', tx + tw + (small ? 5 : 10), small ? base - H : Math.min(base - H + 34, y - 92)); tag('drawn', 'board', D.value.say + ' drawn', tx + tw + (small ? 5 : 10), y - (small ? 52 : 65)); }
		tag('new', 'new', name(END), w - 8, y - (small ? 53 : 74)); for (i = 1; i <= END; i++) if (/^Jan/.test(name(i)) && i < END - 6) tag('y' + i, 'yr', name(i).slice(4), (X(i) + X(Math.min(END, i + 12))) / 2, hh - (small ? 26 : 30), true);
		train = h('div', 'hl-train', null, { role: 'slider', tabindex: '0', 'aria-label': 'The train: what is left in any month', 'aria-valuemin': 0, 'aria-valuemax': END }); box.appendChild(train);
		train.addEventListener('keydown', function (e) { var d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 12, PageDown: -12 }[e.key], to = e.key === 'Home' ? 0 : e.key === 'End' ? END : d ? Math.round(at) + d : null; if (to == null) return; e.preventDefault(); on = null; mark(); ride(Math.max(0, Math.min(END, to)), 160); });
		put(at);
	}
	/* rubs the ruled lines of the sun back to its own disc */
	function trim(g, x, y, r) { var last = g.lastChild; last.remove(); var d = ''; for (var yy = y - r * 0.5; yy < y; yy += 4.4) { var c = Math.sqrt(Math.max(0, r * r - (yy - y) * (yy - y))) - 1.5; d += 'M' + f1(x - c) + ' ' + f1(yy) + 'H' + f1(x + c); } P(g, d, null, 't1', 1); }

	/* the whole line goes down into the lake (or comes back), and the sun comes up behind the house */
	function fall(y, quick) {
		if (y === down) return; down = y; var to = 'translateY(' + f1(A.dh) + 'px)', back = 'translateY(' + f1(-A.dh) + 'px)', up = 'translateY(' + f1(-A.dh * 0.42) + 'px)', ms = quick ? 0 : 520;
		[[sink, to], [sinkR, back], [sun, up]].forEach(function (p) { p[0].style.transform = y ? p[1] : 'none'; if (ms) K.play(p[0], [{ transform: y ? 'none' : p[1] }, { transform: y ? p[1] : 'none' }], ms, { easing: K.ease.sheet }); });
		box.classList.toggle('cleared', y); stamp_.classList.toggle('set', y); if (y && ms) { TK.thud(stamp_, host.ticket, { soft: true, delay: 330 }); K.play(tags.new, [{ transform: tags.new.t }, { transform: tags.new.t + ' scale(1.4) rotate(-6deg)', offset: 0.35 }, { transform: tags.new.t + ' scale(0.96)', offset: 0.75 }, { transform: tags.new.t }], 520, { delay: 380, fill: 'none' }); }
	}
	function put(i) {
		at = i; var small = rec.clientWidth < 700, n = Math.round(i), x = A.X(i), y = A.y - 2.5; cars.setAttribute('transform', 'translate(' + f1(x) + ' ' + f1(y) + ') scale(' + (small ? 0.7 : 1) + ')'); train.style.transform = 'translate(' + f1(Math.max(0, x - 70)) + 'px,' + f1(y - 44 + (n === END ? A.dh : 0)) + 'px)';
		if (was === n && wasOn === on) return; var first = was == null, gone = was; was = n; wasOn = on; fall(n === END && END > 0, first);
		lamps.forEach(function (l, k) { l.style.fill = k < n ? 'var(--t5)' : 'var(--t1)'; }); fares.forEach(function (l, k) { l.style.fill = k < n ? 'var(--k)' : 'none'; });
		fig.set(money(n === END ? 0 : D.value.n), name(n), n === 0 ? D.valueNote + (D.alt ? ', ' + D.alt.say : '') : n === END ? 'left; ' + D.value.say + ' today' : 'left, the same as today', first);
		var w = n === END ? ['The loan is cleared', 'All ' + D.value.say + ' of it at once'] : on === 'san' ? [money(SAN - D.value.n) + ' not drawn yet', stat.sanctioned.note + ', of ' + stat.sanctioned.say] : on === 'now' ? [D.one_balance.title, D.one_balance.text] : n === 0 ? (ev.payoff ? ['It is all paid off in ' + name(END), 'Until then it stays level'] : ['Ends in ' + name(END), '']) : PAY ? [n + (n === 1 ? ' payment' : ' payments') + ' on', 'All interest, nothing off the loan'] : ['Level until ' + name(END), ''], t = w.join('. ');
		plate.set(w[0], w[1], n > 0); train.setAttribute('aria-valuenow', n); train.setAttribute('aria-valuetext', TK.plain(name(n) + ', ' + money(n === END ? 0 : D.value.n) + ' left. ' + t)); if (gone != null && n === END) TK.empty(host.status).textContent = name(n) + ': what was left is cleared in one go.';
	}
	function ride(to, ms) { var from = at; TK.ride(function (p) { put(p === 1 ? to : from + (to - from) * p); }, ms || 800); }
	function mark() { K.$$('.rc-stop', rec).forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.id === on); }); }
	/* the tower goes up again, floor on floor, out of the lake */
	function rise(ms, delay) { if (solid) K.play(solid, [{ transform: 'translateY(' + f1(A.dh) + 'px)' }, { transform: 'none' }], ms, { delay: delay || 0 }); if (pencil) K.play(pencil, [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], ms * 0.6, { delay: (delay || 0) + ms * 0.5 }); if (tags.san) K.play(tags.san, [{ transform: tags.san.t + ' translateY(18px)', opacity: 0 }, { transform: tags.san.t, opacity: 1 }], 280, { delay: (delay || 0) + ms * 0.7, easing: K.ease.spring }); }

	function stops() {
		var list = []; if (D.one_balance) list.push(['now', 'Today', 'one balance']);
		if (SAN) list.push(['san', stat.sanctioned.label, rec.clientWidth < 700 ? 'the whole tower' : 'the whole tower, ' + money(SAN - D.value.n) + ' not drawn yet']);
		if (ev.payoff) { var p = ev.payoff.title.split(' · '); list.push(['end', p[0], p[1]]); }
		TK.stops(host.stops, list, function (id) { K.stop(); on = on === id ? null : id; mark(); if (on === 'san') { ride(0, at ? 500 : 1); rise(700); } else ride(on === 'end' ? END : 0, 900); });
	}

	/* the payments to come, by year: outlines, filled as the train passes; the last is the whole loan */
	function band() {
		var n = TK.empty(host.fares), Y = [], small = rec.clientWidth < 700, i; fares = []; n.hidden = !FARES; if (!FARES) return; for (i = 1; i <= END; i++) { var y = name(i).slice(4); if (!Y.length || Y[Y.length - 1].y !== y) Y.push({ y: y, m: [] }); Y[Y.length - 1].m.push(i); }
		n.className = 'rc-lead hl-lead'; n.style.setProperty('--n', Y.length); n.appendChild(h('div', 'rc-all', [h('b', '', FARES + ' payments to come'), h('span', '', small ? 'Each is interest only; the loan goes at the end.' : 'Each ' + stat.payment.say + ' is interest only. The loan itself is cleared at the end.')]));
		Y.forEach(function (o) {
			var last = o.m[o.m.length - 1] === END, across = small ? 4 : 6, gw = small ? 56 : 106, gh = small ? 50 : 32, g = s('svg', { width: gw, height: gh, viewBox: '0 0 ' + gw + ' ' + gh, 'aria-hidden': 'true' }), first = Number(MON.indexOf(name(o.m[0]).slice(0, 3)));
			o.m.forEach(function (m, k) { var z = k + first, x = (z % across) * (small ? 14 : 16) + 1, y = Math.floor(z / across) * 17 + 1; fares.push(P(g, 'M' + x + ' ' + (y + 13) + 'V' + (y + 3) + 'h4v-3h5v13h-3v-4h-2.500v4z', 'none', 'k', 1.3)); });
			/* the payoff: a tower, solid */
			if (last) { var bx = small ? 20 : 30; P(g, 'M' + bx + ' ' + (gh - 1) + 'V' + (gh - 21) + 'h9v-9h15v30h-8v-7h-6v7z', 'var(--mp-accent)'); var d = ''; for (var q = 0; q < 2; q++) d += 'M' + (bx + 12) + ' ' + (gh - 25 + q * 6) + 'h3m3 0h3'; P(g, d, null, 'var(--paper)', 2.4); }
			n.appendChild(h('button', 'rc-yr', [h('span', 'y', o.y), g, h('span', '', o.m.length + (o.m.length === 1 ? ' payment' : ' payments')), h('span', '', last ? [h('b', '', D.value.say), ' at once'] : money(0) + ' off the loan')], { type: 'button', 'aria-label': TK.plain('Ride to the end of ' + o.y + ': ' + o.m.length + (o.m.length === 1 ? ' payment' : ' payments') + (last ? ', and the whole ' + D.value.say : ', nothing off the loan')), go: function () { on = null; mark(); ride(o.m[o.m.length - 1], 700); } }));
		});
	}
	var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

	function facts() { var n = TK.empty(host.facts); D.stats.rows.forEach(function (r) { if (r.id !== 'ends' || !ev.payoff) n.appendChild(TK.fact(r)); }); var l = TK.smallprint(D); if (ev.payoff) l.push([ev.payoff.title.split(' · ')[0], ev.payoff.title.split(' · ')[1], null, function () { TK.sheet(ev.payoff.title, ev.payoff.say, h('p', 'mp-sub', ev.payoff.note.charAt(0).toUpperCase() + ev.payoff.note.slice(1) + '.')); }]); if (D.one_balance) l.unshift([D.one_balance.title, null, null, function () { TK.sheet(D.one_balance.title, null, h('p', 'mp-sub', D.one_balance.text)); }]); TK.small(host.details, l); }
	function all() { fares = []; top(); stops(); mark(); band(); facts(); was = null; put(at); }
	TK.onDraw(all); TK.onWidth(rec, all);
	/* the arrival: the tower comes up out of the lake to what is drawn and the line comes up with it; then the estimate is stamped */
	function arrive() {
		on = null; mark(); at = 0; put(0); TK.count(fig.b, D.value.n * 0.2, D.value.n, money, 750); if (K.reduced()) return;
		rise(640); var to = 'translateY(' + f1(A.dh) + 'px)'; K.play(sink, [{ transform: to }, { transform: 'none' }], 640, { delay: 90 }); K.play(sinkR, [{ transform: 'translateY(' + f1(-A.dh) + 'px)' }, { transform: 'none' }], 640, { delay: 90 }); K.play(cars, [{ translate: '-40px 0' }, { translate: '0 0' }], 760, { delay: 90 }); TK.turnOver(fig.m, null, 0); if (tags.drawn) K.play(tags.drawn, [{ transform: tags.drawn.t + ' translateY(' + f1(A.dh) + 'px)' }, { transform: tags.drawn.t }], 640); if (est_) TK.land(est_, rec.clientWidth < 700 ? 'rotate(-3deg)' : 'rotate(6deg)', 480);
	}
	K.onPlay(arrive); arrive();
	/* what the switch between the looks carries to the other one */
	function stamp(i) { var t = name(i); return t.slice(4) + ('0' + (MON.indexOf(t.slice(0, 3)) + 1)).slice(-2); }
	if (window.LOOK) LOOK.page({ get: function () { var n = Math.round(at); return n ? stamp(n) : ''; }, set: function (m) { for (var i = 1; i <= END; i++) if (stamp(i) === m) { on = i === END && ev.payoff ? 'end' : null; mark(); was = null; put(i); } }, parts: function () { return { sum: [fig.b] }; } });
})();
