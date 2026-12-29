/* MA-497, 2d: Home, the station hall. The months are the page's one state (st.i), and whose part is looked at the other (st.pick) */
(function () {
	'use strict';
	var K = window.K, TK = window.TK, $ = K.$, $$ = K.$$, h = TK.h, s = TK.s, money = TK.money;
	var A = K.data, D = A.page, rec = $('#rec'), hall = $('.hall', rec), stg = $('.stg', rec), cam = $('.cam', rec), months = D.months, last = months.length - 1, loans = D.loans || [], total = +D.total.figs[0].fig.amount, owed0 = +months[0].owed.amount;
	var st = { i: 0, pos: 0, pick: 'all', open: null }, U = {}, tilt = null, sizes = {}, SH = null;
	/* the page's parts, held here because on a phone some of them stand in the sheet and not on the page */
	var E = { trk: $('.trk', hall), key: $('.key', hall), gate: $('.gate', rec), duo: $('.duo', rec), arr: $('.arr', rec), dep: $('.dep', rec), lar: $('.lar', rec), hft: $('.hft', rec) }, first = h('div', 'say'), pile = h('div', 'pile');
	/* on a phone the hall is the page, and what is said about it stands in a sheet over it: what goes next and the months are its first line, always in reach of a thumb */
	function sheet() {
		var on = !Sheet.wide(); rec.classList.toggle('low', on); if (on === !!SH) return;
		if (!on) { SH.free(); SH = null; hall.insertBefore(E.trk, E.key); E.duo.appendChild(E.arr); E.duo.appendChild(E.dep); rec.insertBefore(E.lar, E.hft); rec.style.marginBottom = rec.style.paddingBottom = ''; return; }
		[E.arr, E.dep, E.lar].forEach(function (n) { pile.appendChild(n); }); E.trk.dataset.hold = '';
		SH = Sheet.stand({ into: rec, label: 'What goes next, what arrives, and what departs', head: [first, E.trk], body: pile, at: 'low', half: 0.56, onswipe: function (d) { hop(d); }, onheight: function () { room(); } }); room();
	}
	function room() { if (!SH) return; var pad = K.device === 'iphone' ? 150 : 104; rec.style.paddingBottom = '12px'; rec.style.marginBottom = Math.max(16, Math.round(SH.px('low') + 14 - pad)) + 'px'; }
	/* the months wear down the stone, so the page comes up until the last train can be seen above the sheet */
	function follow() { if (!SH || SH.height !== 'low') return; var by = stg.getBoundingClientRect().bottom - (innerHeight - SH.px('low')) + 4; if (by > 4) K.scroller.scrollBy({ top: by, behavior: K.reduced() ? 'auto' : 'smooth' }); }
	/* the next loan to end, or the one before: what a sweep of the first line goes to */
	function hop(d) { var at = Object.keys(loans.reduce(function (m, l) { if (l.atMonth <= last) m[l.atMonth] = 1; return m; }, { 0: 1 })).map(Number).sort(function (a, b) { return a - b; }), to = d > 0 ? at.filter(function (m) { return m > st.i; })[0] : at.filter(function (m) { return m < st.i; }).pop(); if (to != null) { follow(); ride(to); } }
	function kindOf(id) { return id.split(':')[1]; }
	function pick(id) { return D.picks.filter(function (p) { return p.id === id; })[0] || D.picks[0]; }
	function left(l, i) { return i < l.atMonth ? +l.left[Math.min(i, l.left.length - 1)].fig.amount : 0; }
	/* a loan's name as the Debts page writes it */
	function said(l) { var p = l.name.split(' · '); return p.length === 1 ? l.name : /^Mortgage/.test(p[0]) ? 'Mortgage, ' + p[1] : p[1].replace(', pre-EMI', '') + (/^Home/.test(p[0]) ? '' : ', ' + p[0].replace(' loan', '').toLowerCase()); }
	function loanIcon(l) { return /^mortgage/.test(l.id) ? 'house' : /^Home/.test(l.name) ? 'building-2' : /^Car/.test(l.name) ? 'car' : /^Personal/.test(l.name) ? 'hand-coins' : /[Pp]hone/.test(l.name) ? 'smartphone' : 'landmark'; }

	/* ---------- the hall ---------- */
	function build() {
		var kinds = D.picks[0].own.kinds, W = rec.clientWidth - (K.device === 'iphone' ? 32 : 0), wide = W >= 820, n = kinds.length, owe = owed0 > 0, back = K.flat();
		W = hall.clientWidth; var x0 = wide ? 222 : 12, room = W - x0 - (wide ? 34 : 26), big = Math.max(owed0, Math.max.apply(null, kinds.map(function (k) { return +k.fig.amount; }))), px = room / big, step = TK.step(px), sw = step * px;
		if (TK.hidden) { sw = wide ? 33 : 24; step = 1; }
		var tight = !!SH, th = wide ? 34 : 25, pitch = wide ? 55 : tight ? 54 : 60, up = wide ? 304 : (tight ? 108 : 120) + th + 24, bdW = wide ? (W < 1000 ? 392 : 414) : 0;
		var rail = function (i) { return up + i * pitch; }, goodsY = rail(n - 1) + (wide ? 70 : tight ? 64 : 68), H = (owe ? goodsY : rail(n - 1)) + (wide ? 24 : 16), hz = up - th - (wide ? 2 : 26);
		sizes = { W: W, H: H, cx: 0, px: px, wide: wide, x0: x0, th: th, sw: sw };
		TK.empty(cam); $$('.brd, .say', hall).forEach(function (x) { x.remove(); }); stg.style.height = H + 'px'; var r = wide ? Math.min(hz - 34, (W - bdW - 40) / 2) : hz - 10, cx = wide ? bdW + 28 + r : W - r - 14;
		stg.style.setProperty('--ox', Math.round(wide ? cx - 60 : W / 2) + 'px'); stg.style.setProperty('--oy', Math.round(hz * 0.8) + 'px');
		sizes.cx = cx; U = { hand: TK.hall(cam, { w: W, hh: H, cx: cx, hz: hz, r: r, clock: true }).hand, tr: [], bl: [] };
		var B = 170, deep = wide ? 12 : 9, base = function (g, y, foot, i) { var a = x0 - Math.ceil((x0 + B) / sw) * sw, q = 30 + 70 * (i + 1) / n, far = 'var(--v1)'; TK.bridge(g, { x: a, n: Math.ceil((W + B - a) / sw), sw: sw, y: y, foot: foot, vx: cx, deep: deep, c: { wall: 'color-mix(in oklab, var(--ln-w) ' + q + '%, ' + far + ')', side: 'color-mix(in oklab, var(--ln-s) ' + q + '%, var(--v2))', sky: 'color-mix(in oklab, var(--fl) ' + (50 + q / 2) + '%, var(--v0))', deck: 'color-mix(in oklab, var(--deck2) ' + (60 + q * 0.4) + '%, ' + far + ')', edge: 'var(--deck)', ln: 'var(--ln-w)' } }); };
		function svg() { var g = s('svg', { width: W + 2 * B, height: H + 40, viewBox: -B + ' 0 ' + (W + 2 * B) + ' ' + (H + 40), 'aria-hidden': 'true' }); g.style.left = -B + 'px'; g.style.top = 0; return g; }
		kinds.forEach(function (k, i) {
			var y = rail(i), id = kindOf(k.id), g = svg(), w = TK.hidden ? room * 0.7 : +k.fig.amount * px; base(g, y, y + pitch + 34, i);
			if (i === n - 1) TK.clouds(g, y + pitch * 0.62, -B, W + B, wide ? 17 : 13, 71, { fill: 'var(--fl)', line: 'var(--ln-w)', to: H + 40 });
			var so = h('div', 'trs', TK.train(w, th, sw, i)), gh = h('div', 'trg', TK.train(w, th, sw, i)), tr = h('div', 'trb', [gh, so]); tr.style.left = x0 + 'px'; tr.style.top = (wide ? 8 : 22) - Math.round(deep * 0.45) + 'px';
			var amt = h('b', '', money(k.fig)), pc = h('span', 'pct', TK.hidden ? '' : k.pct), plate = h('span', 'plt', [TK.tile(id, wide ? 18 : 14), h('span', 'nme', k.label), amt, pc]);
			var a = h('a', 'row', [plate, tr], { href: TK.to('assets', id), 'aria-label': TK.plain(k.label + ', ' + money(k.fig) + ', ' + k.pct + ' of what we have. Open its tickets') }); TK.dress(a, { k: id, v: 0 });
			a.style.top = y - th - (wide ? 8 : 22) + 'px'; a.style.height = (wide ? pitch : th + 26) + 'px'; plate.style.top = wide ? th + 8 - 41 + 'px' : '-4px';
			a.addEventListener('click', function (e) { e.preventDefault(); if (tilt && tilt.moved) return; away(a, id); }); a.addEventListener('dragstart', function (e) { e.preventDefault(); });
			cam.appendChild(TK.plane(-46 * (owe ? n - i : n - 1 - i), 'tier', [g, a])); U.tr.push({ id: k.id, row: a, box: tr, so: so, amt: amt, pc: pc, w: w });
		});
		if (owe) goods(goodsY, svg());
		if (wide) { board(h('div', 'brd')); U.bd.style.cssText = 'left:20px;top:24px;width:' + bdW + 'px'; cam.appendChild(TK.plane(34, 'pb', U.bd)); say(); if (W < 1000) { U.say.node.classList.add('mid'); hall.insertBefore(U.say.node, E.trk); } else { U.say.node.style.cssText = 'right:18px;top:24px;max-width:' + (W - cx - 82) + 'px'; stg.appendChild(U.say.node); } }
		else { board(h('div', 'brd')); hall.insertBefore(U.bd, stg); say(); if (!SH) hall.insertBefore(U.say.node, stg); }
		if (!tilt) { tilt = TK.tilt(stg, cam, { end: function (moved) { tilt.moved = moved; setTimeout(function () { tilt.moved = false; }, 0); } }); } tilt.still();
		track(wide);
		var key = E.key; TK.empty(key); key.appendChild(h('span', '', TK.hidden ? 'Amounts are hidden, so every train is drawn the same length.' : 'Each arch is ' + K.pounds(step) + '. A train is as long as what it is worth' + (owe ? ', and the stone is what we owe.' : '.'))); if (wide && last) key.appendChild(h('span', '', 'What we have stays at today’s value; the loans fall as they are paid.'));
	}
	/* the goods train: a block of stone for each loan, the last to end next to the plate */
	function goods(y, g) {
		var W = sizes.W, x0 = sizes.x0, wide = sizes.wide, hh = wide ? 42 : 30, B = 170, sw = sizes.sw, a = x0 - Math.ceil((x0 + B) / sw) * sw, c = Math.ceil((W + B - a) / sw);
		TK.bridge(g, { x: a, n: c, sw: sw, y: y, foot: y + 60, vx: sizes.cx, deep: wide ? 14 : 10, c: { wall: 'var(--st-w)', side: 'var(--st-s)', sky: 'var(--fl)', deck: 'var(--st-d)', edge: 'var(--st-e)', ln: 'var(--st-w)' } });
		var list = loans.slice().sort(function (p, q) { return q.atMonth - p.atMonth; }), box = h('div', 'goods'); box.style.cssText = 'left:' + x0 + 'px;top:' + (y - hh - 14) + 'px;height:' + (hh + 9) + 'px'; TK.dress(box, { k: 'stone', v: 0 });
		var full = 0, each = (W - x0 - 60) * 0.6 / list.length; list.forEach(function (l) { l._w = TK.hidden ? each : Math.max(2, left(l, 0) * sizes.px); full += l._w; });
		var bed = s('svg', { width: Math.ceil(full), height: 9, 'class': 'bed', 'aria-hidden': 'true' }), wh = ''; TK.R(bed, 0, 0, full, 4, 't0', 1); for (var x = 6; x < full - 4; x += 15) wh += TK.ring(x, 5.6, 2.8); TK.P(bed, wh, 't0', 't4', 1); box.appendChild(bed); U.bed = bed; U.full = full;
		list.forEach(function (l, j) {
			var b = h('div', 'blk'), w = l._w; b.style.width = w + 'px'; b.style.height = hh + 'px'; b.appendChild(h('i', 'tp')); var v = s('svg', { width: Math.ceil(w), height: hh, 'aria-hidden': 'true' }), q = TK.rng(l.id.length * 7 + j), d = '';
			for (var yy = 6; yy < hh; yy += wide ? 7 : 6) { var o = q() * 6, pts = []; for (var xx = 0; xx <= w + 8; xx += 8) pts.push([xx, yy + Math.sin(xx / (17 + o * 3) + yy + o) * 1.5]); d += TK.line(pts); } TK.P(v, d, null, 't2', 0.9); b.appendChild(v);
			if (w > (wide ? 150 : 104)) b.appendChild(h('span', '', wide ? said(l) : l.short)); box.appendChild(b); U.bl.push({ l: l, n: b, w: w });
		});
		U.gone = h('div', 'wgn', h('span', '')); box.appendChild(U.gone);
		var amt = h('b', '', money(months[0].owed)), pc = h('span', 'pct'), plate = h('span', 'plt', [TK.dress(h('span', 'ktl', TK.icon('landmark', wide ? 18 : 14)), { k: 'stone', v: 0 }), h('span', 'nme', 'We owe'), amt, pc]);
		var row = h('a', 'row', [plate], { href: '#' }), top = hh + 9; TK.dress(row, { k: 'stone', v: 0 }); row.style.top = y - top - (wide ? 4 : 20) + 'px'; row.style.height = top + (wide ? 12 : 22) + 'px'; plate.style.top = wide ? top + 4 - 45 + 'px' : '-6px'; U.owe = { row: row, amt: amt, pc: pc };
		cam.appendChild(TK.plane(0, 'tier', [g, box, row]));
	}
	/* ---------- the board ---------- */
	function board(n) {
		U.bd = n; var T = D.total, us = h('i', 'us'), ow = h('i', 'ow'), more = T.figs.slice(1);
		U.mon = h('span', 'bd-mon'); U.us = us; U.ow = ow; U.ours = h('b', 'fl-l'); U.owed = h('b', 'fl-l'); U.lu = h('span', ''); U.lo = h('span', ''); U.pu = h('span', ''); U.po = h('span', '');
		n.appendChild(h('div', 'brd-h', [h('h2', 'mp-foot', 'What we have · Household'), U.mon])); n.appendChild(h('span', 'bd-big', money(T.figs[0].fig)));
		n.appendChild(h('div', 'bd-then', [more.map(function (f) { return money(f.fig); }).join(' · ')].concat(more.length ? [TK.info('Exchange rates', 'In other currencies', more.map(function (f) { return money(f.fig) + ' at ' + f.rate + '.'; }).concat([A.rate]))] : [])));
		n.appendChild(h('div', 'spl' + (TK.hidden ? ' eq' : ''), [us, ow], { 'aria-hidden': 'true' }));
		n.appendChild(h('div', 'pair', [h('div', '', [h('span', 'mp-foot', [h('i'), 'Ours ', U.pu]), U.ours, U.lu]), h('div', '', [h('span', 'mp-foot', [h('i'), owed0 ? 'Owed ' : 'Nothing owed', U.po]), U.owed, U.lo])]));
		n.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
	}
	function say() { var b = h('b', '', ''), t = h('span', '', ''), go = h('button', 'tk-home', SH ? 'Today' : 'Back to today', { 'aria-label': 'Back to today', type: 'button', go: function () { ride(0); if (SH) K.scroller.scrollTo({ top: 0, behavior: K.reduced() ? 'auto' : 'smooth' }); } }), n = SH ? TK.empty(first) : h('div', 'plt say'); n.appendChild(h('div', '', [b, t])); n.appendChild(go); if (!SH) n.addEventListener('pointerdown', function (e) { e.stopPropagation(); }); U.say = { node: n, set: function (a, c, back) { TK.empty(b); TK.words(b, a); TK.empty(t); TK.words(t, c || ''); go.hidden = !back; } }; }
	/* ---------- the months ---------- */
	function track(wide) {
		var box = E.trk; TK.empty(box); box.hidden = !last || !owed0; if (box.hidden) return;
		var e = h('button', 'yrb', TK.icon('chevron-left', 22), { type: 'button', 'aria-label': 'A year earlier', go: function () { follow(); ride(st.i - 12); } }), l = h('button', 'yrb', TK.icon('chevron-right', 22), { type: 'button', 'aria-label': 'A year later', go: function () { follow(); ride(st.i + 12); } }), ln = h('div', 'ln'); box.appendChild(e); box.appendChild(ln); box.appendChild(l); U.e = e; U.l = l; U.ln = ln;
		var w = ln.clientWidth, a = 46, z = w - 22, g = s('svg', { width: w, height: 60, 'aria-hidden': 'true' }), d = ''; U.a = a; U.z = z;
		for (var x = a; x <= z; x += 9) d += 'M' + TK.f1(x) + ' 32v6'; TK.P(g, d, null, 'var(--mp-line)', 3); TK.P(g, 'M' + (a - 8) + ' 32H' + (z + 8) + 'M' + (a - 8) + ' 38H' + (z + 8), null, 'var(--mp-ink-2)', 1.6);
		var seen = {}; loans.forEach(function (q) { seen[q.atMonth] = 1; }); Object.keys(seen).forEach(function (m) { var X = at(+m); TK.P(g, 'M' + TK.f1(X) + ' 22v18', null, 'var(--mp-ink)', 2); TK.R(g, X - 4, 17, 8, 7, 'var(--mp-ink)', 1.5); }); ln.appendChild(g);
		var lastX = -99; D.line.xs.forEach(function (x, i) { var X = a + x.at * (z - a), y = h('span', 'yrl', x.label); if (!i) X = a - 8; else if (X - lastX < (lastX === a - 8 ? 62 : 42)) return; lastX = X; y.style.left = X + 'px'; ln.appendChild(y); });
		var t = s('svg', { width: 56, height: 24, viewBox: '0 0 56 24', 'aria-hidden': 'true' }); TK.P(t, 'M0 5q0 -3 3 -3H34C45 2 51 10 53 18q0 2 -2 2H1q-1 0 -1 -1z', 'var(--mp-coral)'); TK.P(t, 'M3 7h6v6h-6zM13 7h6v6h-6zM23 7h6v6h-6zM34 7c5 0 8 3 10 6h-10z', 'var(--mp-surface)'); TK.P(t, 'M0 17.500H52', null, 'var(--mp-hero)', 2); TK.P(t, TK.ring(10, 21, 2.6) + TK.ring(26, 21, 2.6) + TK.ring(42, 21, 2.6), 'var(--mp-hero)');
		U.eng = h('div', 'hnd', t, { role: 'slider', tabindex: '0', 'aria-label': 'Month', 'aria-valuemin': 0, 'aria-valuemax': last }); ln.appendChild(U.eng);
		box.onkeydown = function (ev) { var m = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 12, PageDown: -12 }[ev.key]; if (ev.key === 'Home') go(0); else if (ev.key === 'End') ride(last); else if (m) go(st.i + m); else if (ev.key === 'Escape' && st.i) ride(0); else return; ev.preventDefault(); ev.stopPropagation(); };
		ln.addEventListener('pointerdown', follow); TK.drag(ln, function (x) { go(find(x)); }, function (moved, x, y, dx, off) { if (!moved && !off) { var p = find(x), near = Object.keys(seen).filter(function (m) { return Math.abs(at(+m) - at(p)) < 12; })[0]; ride(near ? +near : p); } });
	}
	function at(p) { return U.a + p / last * (U.z - U.a); }
	function find(x) { var r = U.ln.getBoundingClientRect(); return Math.max(0, Math.min(last, (x - r.left - U.a) / (U.z - U.a) * last)); }
	function ride(to) { to = Math.max(0, Math.min(last, to)); var from = st.pos; if (from === to) return; TK.ride(function (p) { go(from + (to - from) * p); }, Math.min(1500, 420 + Math.abs(to - from) * 9)); }
	/* the page at one month: everything that follows the slider is set here and nowhere else */
	function go(pos) {
		pos = Math.max(0, Math.min(last, pos)); var i = Math.round(pos), was = st.i, m = months[i], owe = +m.owed.amount; st.pos = pos; st.i = i;
		if (U.eng) { U.eng.style.transform = 'translateX(' + TK.f1(at(pos)) + 'px)'; U.eng.setAttribute('aria-valuenow', i); U.eng.setAttribute('aria-valuetext', TK.plain(m.label + ': ours ' + money(m.net) + ', owed ' + money(m.owed))); U.e.setAttribute('aria-disabled', i === 0); U.l.setAttribute('aria-disabled', i === last); }
		if (U.hand) { var s0 = 11, y = /(\w{3}) (\d{4})/.exec((months[1] || {}).label || ''); if (y) s0 = ('JanFebMarAprMayJunJulAugSepOctNovDec'.indexOf(y[1]) / 3 + 11) % 12; U.hand.style.transform = 'rotate(' + TK.f1((s0 + pos) * 30) + 'deg)'; }
		TK.flaps(U.mon, m.label); TK.flaps(U.ours, money(m.net)); TK.flaps(U.owed, money(m.owed)); U.owed.hidden = !owed0; U.pu.textContent = TK.hidden ? '' : m.oursPct; U.po.textContent = TK.hidden || !owed0 ? '' : m.owedPct;
		var q = total > 0 ? Math.max(0, Math.min(1, m.owedShare)) : 1; U.us.style.width = '100%'; U.us.style.marginRight = '-100%'; U.ow.style.width = '100%'; U.us.style.transform = 'scaleX(' + Math.max(0, 1 - q - (q ? 0.006 : 0)) + ')'; U.ow.style.transform = 'scaleX(' + q + ')';
		TK.empty(U.lu); TK.empty(U.lo); if (owed0) { var tail = i ? '' : ' by ' + months[last].label; if (m.netChange) U.lu.appendChild(TK.lit(m.netChange, i ? 'more' : 'more' + tail)); if (m.owedChange) U.lo.appendChild(TK.lit(m.owedChange, i ? 'less' : 'less')); }
		/* the stone: each block is worn down, and moves up as the ones before it shrink */
		var x = 0, paid = []; U.bl.forEach(function (b) { var v = left(b.l, i), w = TK.hidden ? (v ? b.w : 0) : v ? Math.max(2, b.w * v / Math.max(1, left(b.l, 0))) : 0; b.n.style.transform = 'translateX(' + TK.f1(x) + 'px)'; b.n.style.clipPath = 'inset(0 ' + TK.f1(b.w - w) + 'px 0 0)'; b.n.style.visibility = w ? 'visible' : 'hidden'; x += w; if (i !== was && i >= b.l.atMonth && was < b.l.atMonth) paid.push(b.l); });
		if (U.bed) U.bed.style.clipPath = 'inset(0 ' + TK.f1(U.full - x) + 'px 0 0)'; if (U.owe) { TK.empty(U.owe.amt); TK.words(U.owe.amt, money(m.owed)); U.owe.pc.textContent = TK.hidden ? '' : m.owedPct; }
		if (paid.length && U.gone) { var t = U.gone.firstChild; TK.empty(t); t.appendChild(TK.icon('check', 16)); TK.words(t, paid.length > 1 ? paid.length + ' loans paid off' : said(paid[0]) + ' paid off'); var from = Math.min(x + 8, sizes.W - sizes.x0 - 230), far = sizes.W - sizes.x0 + 40; K.play(U.gone, [{ transform: 'translateX(' + from + 'px)', opacity: 1 }, { transform: 'translateX(' + (from + 26) + 'px)', opacity: 1, offset: 0.5 }, { transform: 'translateX(' + far + 'px)', opacity: 1 }], 1100, { easing: 'cubic-bezier(0.5,0,0.8,0.4)', fill: 'none' }); }
		U.bl.length && U.owe.row.setAttribute('aria-label', TK.plain('We owe ' + money(m.owed) + ' on ' + loans.filter(function (l) { return i < l.atMonth; }).length + ' loans, ' + m.label + '. Open Debts'));
		words(i, m, owe); deps(i); leaves(i);
	}
	function words(i, m, owe) {
		var open = loans.filter(function (l) { return i < l.atMonth; }).sort(function (a, b) { return a.atMonth - b.atMonth; }), nx = open[0], gone = loans.length - open.length;
		if (!owed0) { U.say.set('Nothing is owed', 'All of it is ours'); return; }
		if (!nx) { U.say.set(D.line.clearText || 'Everything is paid off', 'From then on, all of it is ours', true); return; }
		var same = open.filter(function (l) { return l.atMonth === nx.atMonth; });
		if (!i) U.say.set((same.length > 1 ? same.length + ' loans go next' : said(nx) + ' goes next') + ', in ' + nx.endLabel, nx.payment && same.length === 1 ? 'That gives you ' + money(nx.payment) + ' a month back' : nx.stays || '');
		else if (SH) U.say.set(m.label + ': ' + money(m.owed) + ' owed', (gone ? gone + ' of ' + loans.length + ' paid off. ' : '') + (same.length > 1 ? same.length + ' loans go' : said(nx) + ' goes') + ' next, ' + nx.endLabel, true);
		else U.say.set(gone ? gone + ' of ' + loans.length + ' loans are paid off' : m.label + ': ' + money(m.owedChange.fig) + ' less owed', (same.length > 1 ? same.length + ' loans go next' : said(nx) + ' goes next') + ', in ' + nx.endLabel, true);
	}
	/* ---------- whose, and where ---------- */
	function gates() {
		var n = E.gate, all = D.picks[0], list = [{ id: 'all', label: 'Everyone', fig: all.own.fig, pct: '' }].concat(all.whose.members || [], all.whose.countries || []); TK.empty(n); n.hidden = list.length < 3;
		list.forEach(function (x) { n.appendChild(h('button', 'gat', [h('span', '', x.label), h('b', '', [money(x.fig), x.pct && !TK.hidden ? h('span', 'gpc', x.pct) : null])], { type: 'button', 'aria-pressed': st.pick === x.id, go: function () { choose(st.pick === x.id ? 'all' : x.id); } })); });
		n._list = list;
	}
	function choose(id) {
		st.pick = id; var p = pick(id), by = {}; p.own.kinds.forEach(function (k) { by[k.id] = k; }); $$('.gat', rec).forEach(function (b, i) { b.setAttribute('aria-pressed', E.gate._list[i].id === id); }); hall.classList.toggle('pick', id !== 'all' && !TK.hidden);
		U.tr.forEach(function (t) { var k = by[t.id], v = k ? +k.fig.amount : 0; t.so.style.setProperty('--w', TK.f1(v * sizes.px)); TK.empty(t.amt); TK.words(t.amt, k ? money(k.fig) : '£0'); t.pc.textContent = TK.hidden || !k ? '' : id === 'all' ? k.pct : ''; });
		largest(p);
	}
	function largest(p) {
		var n = E.lar, L = p.largest, was = $('.lar-r', n); TK.empty(n); if (!L || !L.rows.length) { n.hidden = true; return; } n.hidden = false;
		n.appendChild(h('div', 'tk-hd', [h('h2', 'mp-hl', L.title, { id: 'h-lar' }), h('a', 'lnk', ['All ' + K.all.assets.head.replace(/ .*/, '') + ' records', TK.icon('chevron-right', 18)], { href: TK.to('assets') })])); var row = h('div', 'lar-r', null, { 'data-scrolls': '' }), seen = {};
		L.rows.forEach(function (r) { var k = TK.TONE[r.tone] || 'cash', v = seen[k] = (seen[k] == null ? -1 : seen[k]) + 1; row.appendChild(h('div', 'cs-w', TK.stub({ k: k, v: v % 3, top: [TK.icon(TK.KIND[k], 18), money(r.fig)], name: r.name, note: r.note, href: TK.to('assets', k + '-' + r.id), label: r.name + ', ' + money(r.fig) + ', ' + r.note }))); }); n.appendChild(row);
		if (was) $$('.cs-w', row).slice(0, 8).forEach(function (c, i) { K.play(c, [{ transform: 'translateY(14px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 340, { delay: i * 30 }); });
	}
	/* ---------- arrivals ---------- */
	function arrivals() {
		var n = E.arr, P = D.payouts; TK.empty(n); U.lf = []; if (!P || !P.items.length) { n.appendChild(h('div', 'tk-hd', h('h2', 'mp-hl', 'Arrivals', { id: 'h-arr' }))); n.appendChild(h('p', 'mp-sub mp-ink2', 'No deposit on record pays out on a date.')); return; }
		var count = P.items.length + (P.more || 0); n.appendChild(h('div', 'tk-hd', [h('h2', 'mp-hl', 'Arrivals', { id: 'h-arr' }), h('button', 'lnk', ['All ' + count, TK.icon('chevron-right', 18)], { type: 'button', 'aria-haspopup': 'dialog', 'aria-label': 'All ' + count + ' payouts', go: allPays })]));
		var days = [], row = h('div', 'days', null, { 'data-scrolls': '' }); P.items.forEach(function (p) { var d = days[days.length - 1]; if (d && d[0].on === p.on) d.push(p); else days.push([p]); });
		days.forEach(function (d) {
			var tg = (P.together || []).filter(function (t) { return t.on === d[0].on; })[0], p0 = d[0], num = p0.day.split(' ')[0], rest = p0.day.slice(num.length + 1), c = TK.dress(h('div', 'day', [h('div', 'dy-t', [h('b', '', num), h('span', '', d.length > 1 ? rest + ', ' + p0.wait : rest), tg ? h('span', 'tgt', money(tg.gets) + ' together') : null])]), { k: 'deposits', v: 0 }), b = h('div', 'dy-b'); c.style.cssText = 'flex:' + d.length + ' 1 0;--days:' + d.length;
			d.forEach(function (p) {
				var q = p.story || {}, bk = [], f = h('span', 'lf-f', [h('b', '', money(p.gets)), h('span', 'cs-n', p.name.replace(' · ', ', ')), h('span', 'mp-foot mp-ink2', p.whose + (d.length > 1 ? '' : ', ' + p.wait))]);
				if (q.put) bk.push(['Put in', money(q.put)]); if (q.earned) bk.push(['Earned', money(q.earned)]); if (q.rate) bk.push(['Rate', q.rate]); if (q.opened) bk.push(['since', q.opened]);
				var k = h('span', 'lf-k', bk.map(function (x) { return h('div', '', x[0] === 'since' ? [TK.icon('calendar-days', 16), h('b', '', x[1])] : [h('span', '', x[0]), h('b', '', x[1])]); }).concat(q.says ? [h('span', '', q.says)] : [], q.gone == null ? [] : [h('span', 'gon', h('i', '', null, { css: 'transform:scaleX(' + (TK.hidden ? 1 : q.gone) + ')' }))])); k.setAttribute('aria-hidden', 'true');
				var l = h('button', 'lf', h('span', 'lf-i', [f, k]), { type: 'button', 'aria-expanded': 'false', 'data-id': p.id, go: function () { turn(p.id); } }); b.appendChild(l); U.lf.push({ p: p, n: l, f: f, k: k, say: TK.plain(p.name + ', ' + p.whose + ', pays ' + money(p.gets) + ' on ' + p.day), tale: TK.plain(bk.map(function (x) { return x.join(' '); }).join(', ') + (q.says ? '. ' + q.says : '')) }); l.setAttribute('aria-label', U.lf[U.lf.length - 1].say);
			}); c.appendChild(b); row.appendChild(c);
		}); n.appendChild(row);
		var bar = TK.dress(h('span', 'nx' + (TK.hidden ? ' eq' : ''), P.items.map(function (p) { var i = h('i'); i.style.flex = (TK.hidden ? 1 : p.share) + ' 1 0'; return i; }), { 'aria-hidden': 'true' }), { k: 'deposits', v: 0 }), so = h('b', '', money(P.total)), sl = h('span', 'mp-foot mp-ink2', 'the next ' + P.items.length); U.nx = bar; U.so = so; U.sl = sl;
		n.appendChild(h('div', 'smr', [h('div', '', [so, bar, sl])].concat(D.total.stats.map(function (x) { return h('div', 'r', [h('b', '', money(x.fig)), h('span', 'mp-foot', x.label), h('span', 'mp-foot mp-ink2', x.id === 'to_come' && x.change ? 'deposits, ' + x.change.words : x.note)]); }))));
	}
	/* one payout opens in place; what it brings lifts off and lands on its part of the total. Pressed again, it goes back */
	function turn(id) {
		var was = st.open; st.open = was === id ? null : id; var hit = null; U.lf.forEach(function (x, i) { var on = x.p.id === st.open; x.n.setAttribute('aria-expanded', on); x.k.setAttribute('aria-hidden', !on); x.n.setAttribute('aria-label', on ? x.say + '. ' + x.tale : x.say); U.nx.children[i].className = on ? 'on' : ''; if (x.p.id === id) hit = { x: x, seg: U.nx.children[i], on: on }; });
		U.nx.classList.toggle('lit-on', !!st.open); if (!hit || K.reduced()) return;
		var a = K.$('b', hit.x.f).getBoundingClientRect(), z = hit.seg.getBoundingClientRect(), f = h('div', 'k-over fly', money(hit.x.p.gets), { 'aria-hidden': 'true' }); (K.device === 'iphone' ? rec : document.body).appendChild(f); if (K.device === 'iphone') f.style.position = 'fixed';
		var w = f.offsetWidth, up = 'translate(' + (a.left - 9) + 'px,' + (a.top - 3) + 'px)', dn = 'translate(' + (z.left + z.width / 2 - w / 2) + 'px,' + (z.top - 8) + 'px) scale(0.5)', keys = [{ transform: up, opacity: 1 }, { transform: up + ' translateY(-22px) scale(1.12)', opacity: 1, offset: 0.25 }, { transform: dn, opacity: 1, offset: 0.92 }, { transform: dn, opacity: 0 }]; if (!hit.on) keys = [{ transform: dn, opacity: 0 }, { transform: up, opacity: 1, offset: 0.85 }, { transform: up, opacity: 0 }];
		K.play(f, keys, 620, { easing: 'cubic-bezier(0.4,0,0.2,1)', fill: 'both' }).then(function () { f.remove(); });
	}
	function leaves(i) { if (!U.so) return; var P = D.payouts, got = P.items.filter(function (p) { return p.atMonth <= i; }), k = got.length; TK.empty(U.so); TK.words(U.so, k ? money(got[k - 1].soFar) : money(P.total)); U.sl.textContent = k ? 'arrived by ' + months[i].label : 'the next ' + P.items.length; U.lf.forEach(function (x) { var on = x.p.atMonth <= i, c = K.$('.stp', x.f); if (on && !c) x.f.appendChild(h('span', 'stp', TK.tile('deposits', 0) && TK.dress(h('span', 'ktl', TK.icon('check', 16), { css: 'width:24px;height:24px' }), { k: 'deposits', v: 0 }))); else if (!on && c) c.remove(); }); }
	function allPays() { var M = K.all.assets.summary.maturing; TK.sheet('Every payout', M.rows.length + ' to come, the soonest first', [TK.rows(M.rows.map(function (r) { return [r.title.replace(' · ', ', '), r.note.split(' · ').slice(0, 2).join(' ' + r.under + ', '), r.sub ? money(r.sub) : money(r.fig)]; })), h('p', 'mp-foot mp-ink2', M.foot)]); }
	/* ---------- departures ---------- */
	function departures() {
		var n = E.dep, list = loans.slice().sort(function (a, b) { return a.atMonth - b.atMonth || left(a, 0) - left(b, 0); }), few = sizes.W >= 700 ? 10 : 5; TK.empty(n); U.dr = []; n.hidden = !list.length; if (!list.length) return;
		n.appendChild(h('div', 'dep-h', [h('h2', 'mp-hl', 'Departures', { id: 'h-dep' }), h(list.length > few ? 'button' : 'a', 'lnk', [list.length > few ? 'All ' + list.length : 'Debts', TK.icon('chevron-right', 18)], list.length > few ? { type: 'button', 'aria-haspopup': 'dialog', 'aria-label': 'All ' + list.length + ' loans', go: function () { TK.sheet('Every loan, by the month it ends', money(months[st.i].owed) + ' owed, ' + months[st.i].label, TK.rows(list.map(function (l) { return [l.name.replace(' · ', ', '), l.ends + (l.payment ? ', ' + money(l.payment) + ' a month' : ', ' + (l.stays || '').toLowerCase()), st.i < l.atMonth ? money({ amount: left(l, st.i), currency: 'GBP' }) : 'Paid off']; }))); } } : { href: '#' })]));
		var ul = h('ul', ''); list.slice(0, few).forEach(function (l) { var f = h('span', ''), b = h('b', ''), a = h('a', 'dr', [f, h('span', 'ktl', TK.icon(loanIcon(l), 14), { 'aria-hidden': 'true' }), h('span', 'n', said(l)), b], { href: '#' }); ul.appendChild(h('li', '', a)); U.dr.push({ l: l, a: a, f: f, b: b }); }); n.appendChild(ul);
	}
	function deps(i) { (U.dr || []).forEach(function (r) { var off = i >= r.l.atMonth; TK.flaps(r.f, off ? 'Paid off' : r.l.endLabel); TK.empty(r.b); TK.words(r.b, off ? '£0' : money({ amount: left(r.l, i), currency: 'GBP' })); r.a.classList.toggle('off', off); r.a.setAttribute('aria-label', TK.plain(said(r.l) + ', ' + (off ? 'paid off in ' + r.l.endLabel : money({ amount: left(r.l, i), currency: 'GBP' }) + ' left, ends ' + r.l.endLabel + (r.l.payment ? ', ' + money(r.l.payment) + ' a month' : '')))); }); }

	/* ---------- moving ---------- */
	/* to a kind's tickets: the camera goes down to its platform, and Assets opens on the same wallet already on its way up */
	function away(row, id) {
		var url = TK.to('assets', id); if (K.reduced() || K.flat()) { location.href = url; return; }
		var t = U.tr.filter(function (x) { return x.row === row; })[0], y = row.offsetTop + row.offsetHeight / 2, r = stg.getBoundingClientRect(), x = sizes.x0 + Math.min(t.w, sizes.W * 0.5) / 2; stg.style.overflow = 'clip'; if (!r.width) return;
		K.play(t.box, [{ transform: 'none' }, { transform: 'translateX(' + sizes.W + 'px)' }], 560, { easing: 'cubic-bezier(0.6,0,0.9,0.5)', fill: 'forwards' });
		K.play(cam, [{ transform: 'none', opacity: 1 }, { opacity: 1, offset: 0.7 }, { transform: 'translate3d(' + (sizes.W / 2 - x) * 0.9 + 'px,' + (sizes.H / 2 - y) * 0.9 + 'px,560px)', opacity: 0 }], 560, { easing: 'cubic-bezier(0.5,0,0.75,0.2)', fill: 'forwards' }).then(function () { location.href = url; });
	}
	function arrive() {
		if (K.reduced()) return; var W = sizes.W;
		if (!K.flat()) K.play(cam, [{ transform: 'translate3d(' + (sizes.wide ? 52 : 0) + 'px,-8px,' + (sizes.wide ? 84 : 190) + 'px) rotateX(-5deg)' }, { transform: 'none' }], 860, { easing: K.ease.smooth });
		U.tr.forEach(function (t, i) { K.play(t.box, [{ transform: 'translateX(-' + Math.round(t.w + sizes.x0 + 40) + 'px)' }, { transform: 'none' }], 640, { delay: i * 45, easing: 'cubic-bezier(0.16,0.84,0.3,1)' }); });
		var gd = $('.goods', cam); if (gd) K.play(gd, [{ transform: 'translateX(' + W + 'px)' }, { transform: 'none' }], 700, { delay: 180, easing: 'cubic-bezier(0.16,0.84,0.3,1)' });
		K.play(U.hand, [{ transform: 'rotate(' + 90 + 'deg)' }, { transform: U.hand.style.transform }], 820, {});
	}
	function draw() { sizes = {}; TK.empty(E.hft); sheet(); build(); gates(); arrivals(); departures(); choose(st.pick); var o = st.open; st.open = null; go(st.pos); if (o) { var c = K.reduced; K.reduced = function () { return true; }; turn(o); K.reduced = c; } room(); var f = E.hft; f.appendChild(h('span', '', A.rate)); f.appendChild(h('span', '', A.foot)); }
	TK.onDraw(draw); TK.onWidth(rec, draw); arrive();
	K.onPlay(function () { st = { i: 0, pos: 0, pick: 'all', open: null }; draw(); arrive(); });
	/* the round's page can ask for a moment: #at37 opens on that month, #member:akash on a part */
	var am = /at(\d+)/.exec(location.hash); if (am) go(+am[1]);
})();
