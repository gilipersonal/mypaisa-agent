/* MA-497, 2d: Assets, the ticket hall. st.k is the wallet that is open, st.at the ticket in front, st.turn whether it is turned over, st.f the part looked at */
(function () {
	'use strict';
	var K = window.K, TK = window.TK, $ = K.$, $$ = K.$$, h = TK.h, s = TK.s, money = TK.money;
	var A = K.data, S = A.summary, H = K.all.home.page, rec = $('#rec'), hall = $('.hall', rec), stg = $('.stg', rec), cam = $('.cam', rec), groups = A.groups.filter(function (g) { return g.rows.length; }), byKind = {}; groups.forEach(function (g) { byKind[g.id] = g; });
	var most = Math.max.apply(null, groups.map(function (g) { return +g.total.amount; })), ANY = { id: 'all', label: 'Everyone' };
	var st = { k: groups[0] && groups[0].id, at: 0, turn: false, f: ANY }, U = {}, Z = {}, tilt = null, cards = {}, pos = 0, SH = null, first = h('div', 'fst'), about = h('div', 'abt'), told = null, rows = null;
	document.documentElement.classList.toggle('is-flat', K.flat());

	/* ---------- a record, read for its ticket ---------- */
	function pounds(r) { return r.alt || r.fig; }
	function said(r) { return r.name.replace(' · ', ', '); }
	function whose(r) { var a = (r.about || '').split(' · ')[0]; return a === 'Joint' || H.picks.some(function (p) { return p.id === 'member:' + a.toLowerCase(); }) ? a : null; }
	function where(r) { return /India|Being built/.test(r.about || '') || r.fig.currency === 'INR' ? 'India' : 'UK'; }
	function paid(r) { var i = (r.moved || []).filter(function (m) { return m.way === 'in'; })[0], n = r.change && r.change.note.filter(function (x) { return x.fig; })[1]; return i ? i.fig : n ? n.fig : null; }
	function day(iso) { var d = iso.split('-'), M = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']; return +d[2] + ' ' + M[+d[1] - 1] + ' ' + d[0]; }
	/* the far end of its journey: a date where the record has one, and plain words where it has none */
	function ends(r) { var t = r.tags || {}, w = (t.when || '').replace(/^until /, ''); if (r.when) return ['Arrives', day(r.when)]; if (/^\d+$/.test(w)) return ['Opens', 'at ' + w]; return { liquid: ['Yours', 'any day'], marketable: ['Yours', 'when sold'], illiquid: ['Yours', 'when sold'] }[t.liquidity] || ['No date', 'on record']; }
	function due(r) { if (r.when) return r.when <= '2027-12-02' ? 'year' : r.when <= '2031-12-02' ? 'five' : 'later'; return (r.tags || {}).liquidity === 'locked_in' && /until \d+$/.test(r.tags.when || '') ? 'later' : 'none'; }
	/* the server's sum for one member of one kind, and whether some of it is their part of what is joint */
	function part(g) { var p = H.picks.filter(function (x) { return x.id === st.f.id; })[0]; return p && p.own.kinds.filter(function (x) { return x.id === 'kind:' + g.id; })[0]; }
	function shares(g) { var q = part(g), own = 0; g.rows.forEach(function (r) { if (whose(r) === st.f.label) own += +pounds(r).amount; }); return !!q && +q.fig.amount - own > 1.5; }
	function fits(r, g) { var f = st.f, t = f.id.split(':'); if (f.id === 'all') return true; if (t[0] === 'member') return whose(r) === f.label || (whose(r) === 'Joint' && shares(g)); if (t[0] === 'country') return (t[1] === 'IN' ? 'India' : 'UK') === where(r); if (t[0] === 'due') return due(r) === t[1]; var q = (r.tags || {}).liquidity; return t[1] === 'liquid' ? /^(liquid|marketable)$/.test(q) : t[1] === 'fixed' ? q === 'fixed_term' : /^(locked_in|illiquid)$/.test(q); }
	function hand(k) { return within(byKind[k || st.k]); }
	function within(g) { return g.rows.filter(function (r) { return fits(r, g); }); }
	/* what a wallet holds of the part looked at: the server's own sum where it sends one, a count where it does not */
	function holds(g) {
		var f = st.f, t = f.id.split(':'), n = within(g).length; if (f.id === 'all') return { fig: g.total, n: n, share: g.shareText }; if (t[0] === 'due') return { n: n, all: g.count };
		if (t[0] === 'tag') { var ids = { liquid: ['liquid', 'marketable'], fixed: ['fixed_term'], locked: ['locked_in', 'illiquid'] }[t[1]], sp = (g.split || []).filter(function (x) { return ids.indexOf(x.id) >= 0; }); return { n: n, fig: { amount: sp.reduce(function (a, x) { return a + +x.fig.amount; }, 0), currency: 'GBP' }, all: g.count }; }
		var q = part(g); return { n: q && +q.fig.amount ? Math.max(n, 1) : 0, fig: q ? q.fig : { amount: 0, currency: 'GBP' }, all: g.count };
	}

	/* ---------- on a phone: the ticket in front stays whole and large, and what is said about it stands in a sheet; its wallet's list is there at full height ---------- */
	function sheet() {
		var on = !Sheet.wide(); rec.classList.toggle('low', on); if (on === !!SH) return; if (!on) { SH.free(); SH = null; rec.style.marginBottom = rec.style.paddingBottom = ''; return; }
		var up = TK.above(function () { return SH; }, function () { return U.fan; }), at = 0, slid = false;
		SH = Sheet.stand({ into: rec, label: 'About the ticket in front', head: first, body: about, at: 'low', half: 0.5, onheight: room, onmove: up,
			onswipe: function (d) { if (slid) return; to(st.at + d); },
			/* the first line and the tickets go sideways together, under one finger */
			onslide: function (dx, v, end) { if (!slid) { slid = true; TK.hold(); at = pos; } if (!end) { drift(at - dx / 110); return; } settle(dx, v, 110); setTimeout(function () { slid = false; }, 0); } }); room();
	}
	function room() { if (!SH) return; rec.style.paddingBottom = '12px'; rec.style.marginBottom = Math.max(16, Math.round(SH.px('low') + 14 - (K.device === 'iphone' ? 150 : 104))) + 'px'; }
	/* its first line: the name, the worth and the place in the wallet, with the one before and the next beside a thumb */
	function line() {
		TK.empty(first); U.nm = h('b', ''); U.wo = h('span', 'fw'); U.now = h('span', '', '', { 'aria-live': 'polite' }); U.pv = h('button', 't-pv', TK.icon('chevron-left', 22), { type: 'button', 'aria-label': 'The ticket before', go: function () { to(st.at - 1); } }); U.nxb = h('button', 't-nx', TK.icon('chevron-right', 22), { type: 'button', 'aria-label': 'The next ticket', go: function () { to(st.at + 1); } });
		first.appendChild(h('div', '', [U.nm, h('span', 'fs', [U.wo, U.now])])); first.appendChild(U.pv); first.appendChild(U.nxb); told = rows = null;
	}
	function pair(a, b, c) { return h('div', '', [h('dt', '', a), h('dd', '', [b, c ? h('small', '', c) : null])]); }
	function speak(i) {
		var l = hand(), x = l[i], g = byKind[st.k], key = st.k + st.f.id + i + TK.hidden; if (!SH || !x || told === key) return; told = key; var c = x.change, e = ends(x), p = paid(x), w = whose(x);
		TK.words(TK.empty(U.nm), said(x)); TK.words(TK.empty(U.wo), money(pounds(x))); if (rows !== st.k + st.f.id + TK.hidden) { rows = st.k + st.f.id + TK.hidden; wallet(g, l); }
		TK.dress(about, { k: st.k, v: i % 3 }); var n = TK.empty(U.ab); if (c) n.appendChild(h('p', 'up', [TK.lit(c, c.pct), h('span', 'mp-ink2', TK.note(c.note))]));
		n.appendChild(h('dl', 'abd', [w ? pair('Whose', w) : null, p ? pair(/paid/.test((c && c.note[2] || {}).text || '') ? 'Paid' : 'Put in', money(p)) : null, pair(e[0], e[1].charAt(0).toUpperCase() + e[1].slice(1))].concat(facts(x).filter(function (f) { return !c || !/^(Rose|Fell)$/.test(f[0]); }).map(function (f) { return pair(f[0], f[1], f[2]); })).filter(Boolean))); n.appendChild(h('a', 'pgo', ['Open its page', TK.icon('chevron-right', 18)], { href: '#', go: function (ev) { if (ev && ev.preventDefault) ev.preventDefault(); } }));
		$$('.lsr', about).forEach(function (b) { if (+b.dataset.i === i) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
	}
	/* the wallet the ticket came from: what it holds, and every ticket in it */
	function wallet(g, l) { TK.empty(about); U.ab = h('div', 'abt-t'); var ul = h('ul', ''), find = finder(ul, l, function (i) { SH.to('half'); to(i); }), n = h('div', 'abt-w', [U.tell]); if (find) n.appendChild(find); n.appendChild(ul); about.appendChild(U.ab); about.appendChild(n); }
	/* moved by a finger, the tickets keep the speed they were thrown with and settle once, as the ring of islands does */
	function drift(p) { var n = hand().length - 1; if (p < 0) p *= 0.3; if (p > n) p = n + (p - n) * 0.3; st.turn = false; pos = p; lay(); }
	function settle(dx, v, w) { var n = hand().length - 1, go = -(v || 0) * 170 / w, t = Math.round(pos + Math.max(-3, Math.min(3, go))); if (t === st.at && Math.abs(dx) > 40 && Math.abs(dx + (v || 0) * 120) > 40) t = st.at + (dx < 0 ? 1 : -1); t = Math.max(0, Math.min(n, t)); land(t, -(v || 0) / w); }
	function land(t, v) { st.at = t; speak(t); TK.glide(function (p, done) { pos = p; lay(); if (done) K.later(near, 30); }, pos, t, v); }

	/* ---------- the hall ---------- */
	function build() {
		var W = hall.clientWidth, wide = W >= 820, low = !!SH, mid = wide && W < 1000, bdW = wide ? (mid ? 372 : 414) : 0, tw = wide ? (mid ? 302 : Math.min(412, W - bdW - 150)) : low ? Math.min(340, W - 44) : Math.min(302, W - 56), th = wide ? 296 : low ? 224 : 292, top = wide ? 28 : low ? 60 : 18, fx = wide ? bdW + 20 + (W - bdW - 20) / 2 : W / 2, wh = wide ? 168 : 48 * groups.length + 5, wy = wide ? 396 : low ? top + th + 20 : 374, HH = wy + wh + (wide ? 22 : 0);
		hall.classList.toggle('slim', tw < 380 && !low); hall.classList.toggle('lone', low); Z = { low: low, W: W, H: HH, wide: wide, step: !wide ? 13 : mid ? 21 : 38, out: !wide ? 15 : mid ? 58 : 100, lean: !wide ? 74 : mid ? 80 : 72, slim: tw < 380 && !low, tw: tw, th: th, x: fx - tw / 2, y: top, fx: fx, wy: wy }; TK.empty(cam); $$('.brd, .tell, .wls, .tctl, .pls', hall).forEach(function (n) { n.remove(); }); cards = {}; stg.style.height = HH + 'px'; stg.style.setProperty('--ox', Math.round(fx) + 'px'); stg.style.setProperty('--oy', (wide ? 190 : low ? 170 : 180) + 'px');
		var hz = wide ? 352 : low ? top + th - 18 : 330, r = wide ? Math.min(300, (W - bdW) / 2 - 20) : 178; TK.hall(cam, { w: W, hh: HH, cx: fx, hz: hz, r: r }); U = {}; if (low) line();
		/* the counter the wallets stand on, its boards running to the window */
		var B = 170, g = s('svg', { width: W + 2 * B, height: HH - hz + 30, viewBox: -B + ' ' + hz + ' ' + (W + 2 * B) + ' ' + (HH - hz + 30), 'aria-hidden': 'true' }), d = ''; g.style.left = -B + 'px'; g.style.top = hz + 'px'; TK.R(g, -B, hz, W + 2 * B, HH - hz + 30, 'var(--floor)'); for (var x = -16; x <= 16; x++) d += 'M' + TK.f1(fx + x * 34) + ' ' + hz + 'L' + TK.f1(fx + x * 128) + ' ' + (HH + 30); [0, 9, 24, 48, 86, 142, 220].forEach(function (y) { d += 'M' + -B + ' ' + (hz + y) + 'H' + (W + B); }); TK.P(g, d, null, 'var(--ln-w)', 1.1); TK.P(g, 'M' + -B + ' ' + hz + 'H' + (W + B), null, 'var(--v-ln)', 5); cam.appendChild(TK.plane(-120, '', g));
		U.fan = h('div', 'fan', null, { role: 'group' }); U.fan.style.cssText = 'left:' + Z.x + 'px;top:' + top + 'px;width:' + tw + 'px;height:' + th + 'px'; var pl = TK.plane(0, '', U.fan); pl.style.transformStyle = 'preserve-3d'; cam.appendChild(pl);
		board(wide, bdW); wallets(wide); if (low) pills(); else control(wide);
		if (!tilt) { tilt = TK.tilt(stg, cam, { still: true }); drags(); stg.addEventListener('keydown', keys); } tilt.still();
		var key = $('.key', hall); TK.empty(key); key.appendChild(h('span', '', TK.hidden ? 'Amounts are hidden, so every bar is drawn the same.' : wide ? (groups.length > 1 ? 'The bar on each wallet is what it holds; all ' + groups.length + ' are on one scale.' : 'The bar on the wallet is what it holds.') : 'Each bar is what a wallet holds, on one scale.' + (low ? ' Liquid now is ' + S.hero.parts.map(function (p) { return (/^\d+/.exec(p.note) || [byLock()])[0] + (p.id === 'liquid' ? ' records' : ''); }).join(', ').replace(/, (\d+), (\d+)$/, ', fixed term $1, and locked $2.') : ''))); if (wide) { var rl = h('span'); rl.textContent = S.hero.line; key.appendChild(rl); }
	}
	function board(wide, w) {
		var n = h('div', 'brd'), P = S.hero, tot = +P.total.amount || 1, bar = h('div', 'spl', null, { 'aria-hidden': 'true' }), row = h('div', 'sts'), T = H.total.figs.slice(1);
		n.appendChild(h('div', 'brd-h', [h('h2', 'mp-foot', 'What we have · Household'), h('span', 'mp-foot', P.aside)])); n.appendChild(h('span', 'bd-big', money(P.total))); n.appendChild(h('div', 'bd-then', [T.map(function (f) { return money(f.fig); }).join(' · ')].concat(T.length ? [TK.info('Exchange rates', 'In other currencies', T.map(function (f) { return money(f.fig) + ' at ' + f.rate + '.'; }).concat([P.line]))] : [])));
		P.parts.forEach(function (p) { bar.appendChild(h('i', 's-' + p.id, null, { css: 'flex:' + (TK.hidden ? 1 : Math.max(0.004, +p.fig.amount / tot)) + ' 1 0' })); var id = 'tag:' + p.id; row.appendChild(h('button', 'st', [h('span', '', [h('i', 's-' + p.id), p.label]), h('b', '', money(p.fig)), h('span', '', /^\d+ records$/.test(p.note) ? p.note : p.id === 'fixed' ? p.note.replace(/ pay out.*/, ' records') : (byLock() + ' records'))], { type: 'button', 'aria-pressed': 'false', 'data-f': id, 'aria-label': TK.plain(p.label + ', ' + money(p.fig) + ', ' + p.note), go: function () { look(st.f.id === id ? ANY : { id: id, label: p.label }); } })); });
		n.appendChild(bar); n.appendChild(row); U.bd = n; if (wide) { n.style.cssText = 'left:20px;top:24px;width:' + w + 'px'; cam.appendChild(TK.plane(34, 'pb', n)); } else hall.insertBefore(n, stg);
		U.tell = h('div', SH ? 'tell' : 'plt tell'); if (wide) { U.tell.style.cssText = 'left:20px;top:290px;width:' + w + 'px;height:86px'; stg.appendChild(U.tell); } else if (!SH) hall.insertBefore(U.tell, stg);
	}
	function byLock() { var n = 0; groups.forEach(function (g) { (g.split || []).forEach(function (x) { if (/locked_in|illiquid/.test(x.id)) n += x.count; }); }); return n; }
	/* ---------- the wallets ---------- */
	function wallets(wide) {
		var box = h('div', 'wls', null, { role: 'group', 'aria-label': 'A wallet for each kind' }); box.style.setProperty('--nw', groups.length); box.style.cssText += ';left:' + (wide ? 20 : 0) + 'px;right:' + (wide ? 20 : 0) + 'px;top:' + Z.wy + 'px'; U.wl = {};
		groups.forEach(function (g) {
			var f = h('span', 'wl-f'), wv = s('svg', { width: 260, height: 70, 'aria-hidden': 'true' }); if (wide) { TK.weave(wv, 0, 260, 48, 15, Math.round(+g.total.amount / 7) % 97, 't2', 0.8); f.appendChild(wv); }
			var amt = h('b', ''), meta = h('span', 'wl-m'), bar = h('i'), c = h('span', 'c'), w = h('button', 'wl', [h('span', 'wl-b')].concat(wide ? [0, 1, 2].slice(0, Math.min(3, g.count)).map(function (i) { return h('span', 'wl-t', null, { css: 'top:' + (4 + i * 9) + 'px' }); }) : [], f), { type: 'button', 'aria-pressed': 'false', go: function () { open(g.id, 0); } });
			f.appendChild(h('span', 'wl-h', [TK.icon(TK.KIND[g.id], 18), g.name, c])); f.appendChild(amt); f.appendChild(meta); f.appendChild(h('span', 'wl-w', bar)); TK.dress(w, { k: g.id, v: 0 }); box.appendChild(w); U.wl[g.id] = { g: g, n: w, amt: amt, meta: meta, bar: bar, c: c };
		}); stg.appendChild(box); U.box = box;
	}
	/* the five wallets as five clasps over the tickets, the open one with its name on */
	function pills() { var box = h('div', 'pls', null, { role: 'group', 'aria-label': 'Which wallet' }); groups.forEach(function (g) { var b = h('button', 'pl', [TK.icon(TK.KIND[g.id], 20), h('span', '', g.name)], { type: 'button', go: function () { open(g.id, 0); } }); TK.dress(b, { k: g.id, v: 0 }); box.appendChild(b); U.wl[g.id].p = b; }); stg.insertBefore(box, U.box); }
	function fill() {
		groups.forEach(function (g) { var u = U.wl[g.id], q = holds(g), on = g.id === st.k; TK.empty(u.amt); TK.words(u.amt, q.fig ? money(q.fig) : q.n + ' of ' + q.all); TK.empty(u.meta); TK.words(u.meta, q.fig ? (q.share ? q.share + ' of the total' : q.n ? 'of ' + money(g.total) : 'nothing here') : q.n ? 'records' : 'nothing here'); u.c.textContent = st.f.id === 'all' ? g.count : ''; u.bar.style.transform = 'scaleX(' + (TK.hidden ? 1 : q.fig ? Math.max(0, +q.fig.amount / most) : q.n / q.all) + ')'; u.n.setAttribute('aria-pressed', on); u.n.disabled = !q.n; if (u.p) { u.p.setAttribute('aria-pressed', on); u.p.disabled = !q.n; } u.n.setAttribute('aria-label', TK.plain(g.name + ', ' + (q.fig ? money(q.fig) + ', ' : '') + q.n + ' ' + (q.n === 1 ? g.noun.one : g.noun.many))); });
		groups.forEach(function (g) { var u = U.wl[g.id]; if (u.p) u.p.setAttribute('aria-label', u.n.getAttribute('aria-label')); }); $$('.st', hall).forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.f === st.f.id); });
	}
	/* ---------- a ticket ---------- */
	var SCENE = { property: ['viaduct', 'lake', 'banyan'], pensions: ['light', 'train'], investments: ['sky', 'harbour'], deposits: ['gate', 'train'], cash: ['river'] };
	/* a ticket is an edge until it is near the front: its face and its back are engraved the first time they are wanted */
	function ticket(r, i) {
		var n = h('div', 'tc'), k = st.k, seed = Math.round(+pounds(r).amount / 7) + i * 101 + 3, eg = h('span', 'tc-eg', null, { 'aria-hidden': 'true' }), ev = s('svg', { width: Z.tw, height: Z.th });
		[0.16, 0.5, 0.84].forEach(function (f) { TK.weave(ev, 0, Z.th, Z.tw * f, Z.tw * 0.12, seed, 't2', 1.6, true); }); eg.appendChild(ev); [0, 1].forEach(function () { var ic = TK.icon(TK.KIND[k], 20); ic.setAttribute('width', 58); ic.setAttribute('preserveAspectRatio', 'none'); eg.appendChild(h('i', '', ic)); });
		n._eg = eg; n._sh = h('span', 'tc-sh'); n._f = h('div', 'tc-f', [eg, n._sh]); n._in = h('div', 'tc-i', [h('i', 'tc-e'), h('i', 'tc-e'), n._f]); n._b = h('button', 'thit', '', { type: 'button' }); n.appendChild(n._b); n.appendChild(n._in); n._r = r; n._k = facts(r); n._n = [i, seed, k];
		n.addEventListener('click', function (e) { if (U.moved || e.target.closest('.opn')) return; if (Math.round(pos) !== i) to(i); else if (SH) SH.to(SH.height === 'low' ? 'half' : 'low'); else turn(); }); n.style.width = Z.tw + 'px'; n.style.height = Z.th + 'px'; return TK.dress(n, { k: k, v: i % 3 });
	}
	function facts(r) {
		var t = r.tags || {}, c = r.change, l = []; if (r.alt) l.push(['In rupees', money(r.fig)]); if (r.chip) l.push(['Next', r.chip.text]); if (c) l.push([c.way === 'down' ? 'Fell' : 'Rose', c.pct, TK.note(c.note)]); if (r.xirr) l.push(['Return', r.xirr.text.replace(' · ', ', ')]);
		if (t.liquidity) l.push([TK.TAG[t.liquidity][0], t.says || TK.TAG[t.liquidity][1], t.says && t.liquidity === 'fixed_term' ? 'Taking it early usually costs some of the interest.' : null]); if (t.nature) l.push([TK.TAG[t.nature][0], TK.TAG[t.nature][1]]); return l;
	}
	function engrave(n) {
		if (n._done) return; n._done = true; var r = n._r, i = n._n[0], seed = n._n[1], k = n._n[2], t = r.tags || {}, w = Z.slim || Z.low ? Z.tw : Z.tw - 120, e = ends(r), p = paid(r), c = r.change, l = n._k;
		var ph = (Z.low ? Z.th - 142 : Z.slim ? 76 : 134) - (said(r).length > (Z.low ? 30 : 25) ? 20 : 0), zz = Z.low ? 0.56 : 1, art = TK.scene(SCENE[k][i % SCENE[k].length], Math.round(w / zz), Math.round(ph / zz), seed), pic = h('div', 'tc-p', art, { 'aria-hidden': 'true' }), rail = h('div', 'tc-k', null, { 'aria-hidden': 'true' }), eng = s('svg', { width: 34, height: 14, viewBox: '0 0 34 14' }); TK.P(eng, 'M0 3q0 -2 2 -2H22c6 0 9 5 11 9q0 1 -1 1H1q-1 0 -1 -1z', 'on'); TK.P(eng, 'M3 4h4v3h-4zM9 4h4v3h-4zM15 4h4v3h-4z', 't1'); TK.P(eng, TK.ring(7, 12, 1.8) + TK.ring(17, 12, 1.8) + TK.ring(27, 12, 1.8), 'on'); rail.appendChild(eng);
		var bits = [/^Being/.test(r.about || '') ? ['Handover', (/\d{4}/.exec(r.about) || ['Not known'])[0]] : ['Whose', whose(r) || 'Not on record'], [p && /paid/.test((c && c.note[2] || {}).text || '') ? 'Paid' : 'Put in', p ? money(p) : 'Not known']], mv = (r.moved || []).filter(function (m) { return m.way === 'up' || m.way === 'down'; })[0]; if (c) bits.push([c.way === 'down' ? 'Fell' : 'Grew', money(mv ? mv.fig : c.fig)]); else if (k === 'cash') { bits[1] = ['Where', where(r)]; if (r.alt) bits.push(['In rupees', money(r.fig)]); } else bits.push(['Where', where(r)]);
		var rz = s('svg', { width: 148, height: 148, viewBox: '0 0 148 148', 'aria-hidden': 'true' }); TK.rosette(rz, 74, 74, 70, seed, 't3', 0.7);
		n._f.insertBefore(h('div', 'tc-l', [pic, h('div', 'tc-t', [h('div', 'tc-h', [h('h3', 'tc-n', said(r)), r.gain && !TK.hidden ? gain(r.gain) : null]), h('div', 'tc-j', [h('div', '', [h('span', 'mp-foot', 'Worth today'), h('b', '', money(pounds(r)))]), h('div', 'end', [h('span', 'mp-foot', e[0]), h('b', '', e[1])])]), rail, h('dl', 'tc-d', bits.map(function (b) { return h('div', '', [h('dt', '', b[0]), h('dd', '', b[1])]); }))])]), n._eg);
		art.setAttribute('width', Math.round(w)); art.setAttribute('height', ph); if (Z.low) { n._f.firstChild.insertBefore(h('span', 'stm', TK.stamp(t)), n._f.firstChild.lastChild); return; }
		n._f.insertBefore(h('div', 'tc-s', [rz, h('span', 'stm', TK.stamp(t)), h('b', '', (TK.TAG[t.liquidity] || [''])[0]), h('span', '', (TK.TAG[t.nature] || [''])[0])]), n._eg);
		n._in.appendChild(h('div', 'tc-f tc-b', h('div', 'bk', [h('h3', 'tc-n', said(r)), h('dl', '', l.slice(0, Z.slim ? 5 : 6).map(function (f) { return h('div', '', [h('dt', '', f[0]), h('dd', '', [f[1], f[2] && l.length < 5 ? h('small', '', f[2]) : null])]); })), h('a', 'opn', ['Open its page', TK.icon('chevron-right', 18)], { href: '#', go: function (e) { if (e && e.stopPropagation) e.stopPropagation(); } })])));
	}
	function near() { var c = Math.round(pos), list = [cards[c + 1], cards[c - 1]].filter(function (n) { return n && !n._done; }); if (list.length) { engrave(list[0]); K.later(near, 60); } }
	/* where a ticket stands: the one in front faces us, the rest wait on edge to each side, each a step further away */
	function gain(g) { return TK.lit({ way: g.up ? 'up' : 'down', fig: g.pct }, '', 'small'); }

	/* how many wait on each side: four in all where there is room, so a hand at its start or its end spreads to one side */
	function caps() { var n = hand().length - 1, L = Math.max(0, pos), R = Math.max(0, n - pos), m = Z.wide ? 4 : 3, k = Z.wide ? 2 : 1; return { l: Math.min(L, m - Math.min(k, R)), r: Math.min(R, m - Math.min(k, L)) }; }
	function stand(d, q0) {
		var wide = Z.wide, cap = d < 0 ? q0.l : q0.r, a = Math.min(Math.abs(d), Math.max(1, cap)), q = Math.min(1, a), sg = d < 0 ? -1 : 1, more = Math.max(0, a - 1), th = Z.lean * q, c = Math.cos(th * Math.PI / 180), gap = Z.step, side = function (m) { return Math.min(1, m) * Z.out + Math.max(0, m - 1) * gap; }, mid = (side(q0.l) - side(q0.r)) / 2;
		if (K.flat()) return 'translate(' + TK.f1(mid + sg * (q * (wide ? 40 : 14) + more * (wide ? 34 : 9))) + 'px,0) scale(' + TK.f1((1 - q * 0.07 - more * 0.05) * 100) / 100 + ')';
		return 'translate3d(' + TK.f1(mid + sg * q * (Z.tw / 2 + (wide ? 7 : 2) + more * gap * 1.12 + Z.tw / 2 * c) * q) + 'px,0,' + TK.f1(-(Z.tw / 2) * Math.sin(th * Math.PI / 180) - more * 14) + 'px) rotateY(' + TK.f1(sg * th) + 'deg)';
	}
	function reach() { return Z.wide ? 5 : 4; }
	function lay() {
		var list = hand(), n = list.length, c = Math.round(pos), rr = reach(); Object.keys(cards).forEach(function (i) { if (Math.abs(i - pos) > rr + 0.6 || !list[i]) { cards[i].remove(); delete cards[i]; } });
		for (var i = Math.max(0, c - rr); i <= Math.min(n - 1, c + rr); i++) if (!cards[i]) { cards[i] = ticket(list[i], i); U.fan.appendChild(cards[i]); }
		var q0 = caps(); Object.keys(cards).forEach(function (i) { var d = i - pos, a = Math.abs(d), x = cards[i], on = +i === c, cap = d < 0 ? q0.l : q0.r; x.style.transform = stand(d, q0); if (a < 0.9) engrave(x); x._eg.style.opacity = Math.max(0, Math.min(1, (a - 0.3) * 2.2)); x._eg.classList.toggle('lf', d < 0); x.style.zIndex = 50 - Math.round(a * 4); x._sh.style.opacity = Math.min(0.3, a * 0.08); x.classList.toggle('on', on); x.classList.toggle('cov', a > 0.8); x.classList.toggle('turn', on && st.turn); x.style.visibility = a > cap + 0.55 ? 'hidden' : ''; if (on && U.keep && document.activeElement !== x._b) x._b.focus({ preventScroll: true }); x._b.tabIndex = on ? 0 : -1; x._b.setAttribute('aria-hidden', !on); if (on) x._b.setAttribute('aria-label', tale(x._r, x._k, i)); });
		U.now.textContent = (c + 1) + ' of ' + n; U.pv.setAttribute('aria-disabled', c <= 0); U.nxb.setAttribute('aria-disabled', c >= n - 1); U.fan.setAttribute('aria-label', byKind[st.k].name + ', ticket ' + (c + 1) + ' of ' + n);
	}
	function tale(r, f, i) { var e = ends(r); return TK.plain(said(r) + ', ' + money(pounds(r)) + ', ' + (whose(r) || '') + '. ' + (st.turn ? f.map(function (x) { return x[0] + ': ' + x[1]; }).join('. ') : TK.stamp(r.tags || {}) + ', ' + e.join(' ') + (SH ? '. Read about it' : '. Turn it over'))); }
	function turn() { st.turn = !st.turn; lay(); if (K.flat() || K.reduced()) $$('.tc-i', U.fan).forEach(function () {}); }
	function to(i) { var n = hand().length; i = Math.max(0, Math.min(n - 1, i)); st.turn = false; if (pos === i) { st.at = i; speak(i); lay(); return; } land(i, 0); }
	/* a wallet opens: the tickets in hand drop back into theirs, and its own rise out and spread */
	function open(k, at, quick) {
		var same = k === st.k && !quick, was = st.k; K.stop(); if (same && at === Math.round(pos)) at = 0; var old = Object.keys(cards).map(function (i) { return cards[i]; });
		if (k !== was || quick) { old.forEach(function (c) { if (K.reduced() || quick) c.remove(); else { var o = c.style.transform; c.classList.remove('turn'); K.play(c, [{ transform: o, opacity: 1 }, { transform: mouth(was), opacity: 1, offset: 0.9 }, { transform: mouth(was), opacity: 0 }], 260, { easing: 'cubic-bezier(0.5,0,0.8,0.4)', fill: 'forwards' }).then(function () { c.remove(); }); } }); cards = {}; }
		st.k = k; st.turn = false; st.at = pos = Math.min(at || 0, Math.max(0, hand(k).length - 1)); fill(); tell(); lay(); speak(st.at); how(); if (k !== was || quick) rise(); K.later(near, 760);
	}
	function mouth(k) { var b = U.wl[k] && U.wl[k].n, f = U.fan, bx = b ? U.box.offsetLeft + b.offsetLeft + b.offsetWidth / 2 : Z.W / 2, by = b ? Z.wy + b.offsetTop + 40 : Z.H; return 'translate3d(' + Math.round(bx - Z.fx) + 'px,' + Math.round(by - (Z.y + Z.th / 2)) + 'px,-20px) scale(' + (Z.wide ? 0.4 : 0.9) + ',' + (Z.wide ? 0.3 : 0.14) + ')'; }
	function rise() { if (K.reduced()) return; var c = Math.round(pos), m = mouth(st.k); Object.keys(cards).forEach(function (i) { var x = cards[i], d = Math.abs(i - c); K.play(x, [{ transform: m, opacity: 0 }, { opacity: 1, offset: 0.12 }, { transform: 'translate3d(' + (i - c) * (Z.wide ? 44 : 16) + 'px,' + (d ? 6 : -14) + 'px,' + (40 - d * 90) + 'px) rotateZ(' + (i - c) * 2 + 'deg)', offset: 0.55, easing: 'cubic-bezier(0.3,0,0.3,1)' }, { transform: x.style.transform, opacity: 1 }], 620, { delay: 60 + d * 45, easing: 'cubic-bezier(0.2,0.7,0.3,1)' }); }); }
	/* ---------- the words beside it, and the way through ---------- */
	function tell() {
		var g = byKind[st.k], q = holds(g), n = U.tell, all = st.f.id === 'all', ups = all ? (g.changes || []) : []; TK.empty(n); var head = all ? g.name + (ups.length ? '' : ', ' + money(g.total)) : st.f.label + ': ' + (q.fig ? money(q.fig) + ' in ' + g.name.toLowerCase() : q.n + ' of ' + q.all + ' ' + g.noun.many);
		n.appendChild(h('b', '', head)); if (ups.length) n.appendChild(h('span', 'ups', ups.map(function (c) { return TK.lit(c, '', 'small'); }))); n.appendChild(h('span', 'ln2', all ? (ups[0] ? TK.note(ups[0].note).replace(/^/, '') : g.line) : st.f.sub ? st.f.sub.charAt(0).toUpperCase() + st.f.sub.slice(1) : q.n + ' of its ' + q.all + ' records' + (/^member/.test(st.f.id) && shares(g) ? '; joint ones are at their full worth' : '')));
	}
	function control(wide) {
		U.pv = h('button', '', TK.icon('chevron-left', 20), { type: 'button', 'aria-label': 'The ticket before', go: function () { to(Math.round(pos) - 1); } }); U.nxb = h('button', '', TK.icon('chevron-right', 20), { type: 'button', 'aria-label': 'The next ticket', go: function () { to(Math.round(pos) + 1); } }); U.now = h('span', '', '', { 'aria-live': 'polite' }); U.all = h('button', 'all', 'See them all', { type: 'button', 'aria-haspopup': 'dialog', go: list });
		var n = h('div', 'plt tctl', [U.pv, U.now, U.nxb, U.all]); n.style.cssText = 'left:' + Z.fx + 'px;top:' + (Z.y + Z.th + (wide ? 12 : 10)) + 'px;transform:translateX(-50%)'; stg.appendChild(n);
	}
	function drags() {
		var from = 0, w = 1; stg.addEventListener('pointerdown', function (e) { if (e.target.closest('.pls, .wls, .tctl')) return; TK.hold(); from = pos; U.moved = Math.abs(pos - Math.round(pos)) > 0.05; w = Z.wide ? 150 : 110; });
		TK.drag(stg, function (x, y, dx) { if (!U.moved) { U.moved = true; K.stop(); from = pos; } drift(from - dx / w); }, function (moved, x, y, dx, off, v) { if (moved) settle(dx, v, w); else if (Math.abs(pos - Math.round(pos)) > 0.001) land(Math.round(pos), 0); setTimeout(function () { U.moved = false; }, 0); });
	}
	function keys(e) { var on = e.target.closest('.fan, .tctl'); if (!on) return; if (/^Arrow[LR]/.test(e.key) && e.target.closest('.fan')) { U.keep = true; K.later(function () { U.keep = false; }, 700); } if (e.key === 'ArrowRight') to(Math.round(pos) + 1); else if (e.key === 'ArrowLeft') to(Math.round(pos) - 1); else if (e.key === 'Escape' && st.turn) turn(); else return; e.preventDefault(); }
	/* ---------- the whole of a wallet, in a pop-up ---------- */
	function finder(ul, rows, go) {
		var find = h('input', '', null, { type: 'search', placeholder: 'Find one by name', 'aria-label': 'Find one by name' });
		function put(q) { TK.empty(ul); var n = 0; rows.forEach(function (r, i) { if (q && (r.name + ' ' + r.note).toLowerCase().indexOf(q) < 0) return; n++; ul.appendChild(h('li', '', h('button', 'lsr', [h('span', '', said(r)), h('b', '', money(pounds(r))), h('span', 'mp-foot', [r.note, ' · ' + (TK.TAG[(r.tags || {}).liquidity] || [''])[0]]), h('span', 'r', r.change ? TK.lit(r.change, r.change.pct, 'small') : r.alt ? h('span', 'mp-foot', money(r.fig)) : '')], { type: 'button', 'data-i': i, 'aria-current': i === st.at ? 'true' : null, go: function () { go(i); } }))); }); if (!n) ul.appendChild(h('li', 'mp-sub mp-ink2', 'None of them is called that.')); }
		put(''); find.addEventListener('input', function () { put(find.value.trim().toLowerCase()); }); return rows.length > 8 ? h('label', 'fnd', [TK.icon('search', 18), find]) : null;
	}
	function list() { var g = byKind[st.k], rows = hand(), ul = h('ul', ''), sh, find = finder(ul, rows, function (i) { sh.close(); to(i); }); sh = TK.sheet(g.name, rows.length + (rows.length < g.count ? ' of ' + g.count : '') + ' ' + (rows.length === 1 ? g.noun.one : g.noun.many) + ', the largest first', [find, ul].filter(Boolean), null, st.k); }
	/* ---------- the gates: whose, where and when ---------- */
	function gates() {
		var n = $('.gate', rec), all = H.picks[0], li = [{ id: 'all', label: 'Everyone', fig: all.own.fig }].concat(all.whose.members || [], all.whose.countries || []); TK.empty(n);
		li.forEach(function (x) { n.appendChild(h('button', 'gat', [h('span', '', x.label), h('b', '', [money(x.fig), x.pct && !TK.hidden ? h('span', 'gpc', x.pct) : null])], { type: 'button', 'aria-pressed': st.f.id === x.id, 'data-f': x.id, go: function () { look(st.f.id === x.id || x.id === 'all' ? ANY : { id: x.id, label: x.label }); } })); });
		var M = A.menus.filter(function (m) { return m.id === 'matures'; })[0]; if (!M) return; U.due = h('b', '', 'Any time'); n.appendChild(h('button', 'gat', [h('span', 'rowi', ['Matures', TK.icon('chevron-right', 16)]), U.due], { type: 'button', 'aria-pressed': 'false', 'aria-haspopup': 'dialog', 'data-f': 'due', go: function () { var sh = TK.sheet(M.heading, null, [h('div', '', M.options.map(function (o) { var id = o.id === 'any' ? 'all' : 'due:' + o.id; return h('button', 'opt', [h('span', '', [o.title, o.sub ? h('span', 'mp-foot mp-ink2', o.sub) : null]), h('span', 'mp-ink2', String(o.count)), h('span', '', st.f.id === id ? TK.icon('check', 18) : null, { css: 'width:18px' })], { type: 'button', 'aria-pressed': st.f.id === id, go: function () { sh.close(); look(id === 'all' ? ANY : { id: id, label: o.title, sub: o.sub }); } }); })), h('p', 'mp-foot mp-ink2', M.footer)]); } }));
	}
	function look(f) {
		st.f = f; $$('.gat', rec).forEach(function (b) { var due = b.dataset.f === 'due'; b.setAttribute('aria-pressed', due ? /^due/.test(f.id) : b.dataset.f === f.id); }); if (U.due) U.due.textContent = /^due/.test(f.id) ? f.label : 'Any time';
		var k = st.k; if (!hand(k).length) { var g = groups.filter(function (x) { return within(x).length; })[0]; k = g ? g.id : k; } $$('.tc', U.fan).forEach(function (c) { c.remove(); }); cards = {}; open(k, 0, true);
	}
	/* ---------- how it got here ---------- */
	function how() {
		var n = $('.how', rec), g = byKind[st.k], T = st.f.id === 'all' && g.trail ? g.trail : A.trail, box, x = 0, top = 0, now; if (!T) { n.hidden = true; return; } if (n._t === T && n._h === TK.hidden) return; n._t = T; n._h = TK.hidden; TK.empty(n); n.appendChild(h('div', 'tk-hd', [h('h2', 'mp-hl', T === A.trail ? 'How it got to ' + money(T.title[T.title.length - 1].fig) : TK.note(T.title), { id: 'a-how' }), h('span', 'mp-foot mp-ink2', T === A.trail ? 'investments and deposits' : T.aside)])); box = h('div', 'wf', null, { role: 'list' });
		T.steps.forEach(function (q) { var v = +q.fig.amount, sg = q.way === 'out' || q.way === 'down' ? -1 : 1; q._a = q.way === 'now' ? 0 : sg > 0 ? x : x - v; q._w = v; if (q.way === 'now') now = v; else x += sg * v; top = Math.max(top, q._a + v); });
		T.steps.forEach(function (q, i) { var b = h('i', 'w-' + q.way); b.style.left = (TK.hidden ? 0 : q._a / top * 100) + '%'; b.style.width = (TK.hidden ? 60 : q._w / top * 100) + '%'; var sg = q.way === 'out' || q.way === 'down' ? TK.MIN : q.way === 'now' || q.way === 'in' ? '' : '+'; box.appendChild(h('span', 't', q.label)); box.appendChild(h('span', 'bx', b, { 'data-drawn': '', 'aria-hidden': 'true' })); box.appendChild(h('span', 'v' + (q.way === 'now' ? ' now' : ''), (TK.hidden ? '' : sg) + money(q.fig))); if (U.up) K.play(b, [{ transform: 'scaleX(0)' }, { transform: 'none' }], 340, { delay: i * 45 }); }); n.appendChild(box); U.up = true;
	}
	/* ---------- a look, and what is next ---------- */
	function record(id) { var k = null, i = 0; groups.forEach(function (g) { g.rows.forEach(function (r, j) { if (r.id === id) { k = g.id; i = j; } }); }); if (!k) return; if (st.f.id !== 'all') look(ANY); var go = function () { open(k, i); }; if (K.scroller.scrollTop > 40) { K.scroller.scrollTo({ top: 0, behavior: K.reduced() ? 'auto' : 'smooth' }); K.later(go, 240); } else go(); }
	function rest() {
		var n = $('.lok', rec), M = S.maturing, x = $('.nxt', rec), f = $('.hft', rec); TK.empty(n); TK.empty(x); TK.empty(f); n.hidden = !S.look.length; n.appendChild(h('div', 'tk-hd', h('h2', 'mp-hl', S.look.length + ' need a look', { id: 'a-look' }))); n.appendChild(h('ul', '', S.look.map(function (q) { var k = q.to.kind || null; if (!k) groups.forEach(function (g) { if (g.rows.some(function (r) { return r.id === q.to.record; })) k = g.id; }); return h('li', '', h('button', 'lkr', [TK.tile(k, 18), h('b', '', q.title), h('span', 'mp-foot mp-ink2', q.note.split(' · ')[0]), TK.icon('chevron-right', 18)], { type: 'button', go: function () { if (q.to.record) record(q.to.record); else { if (st.f.id !== 'all') look(ANY); K.scroller.scrollTo({ top: 0 }); open(q.to.kind, soonest(q.to.kind)); } } })); })));
		x.hidden = !M.rows.length; x.appendChild(h('div', 'tk-hd', [h('h2', 'mp-hl', 'Next to arrive', { id: 'a-nxt' }), h('button', 'lnk', ['All ' + M.rows.length, TK.icon('chevron-right', 18)], { type: 'button', 'aria-haspopup': 'dialog', 'aria-label': 'All ' + M.rows.length + ' that mature', go: function () { TK.sheet('Every payout', M.rows.length + ' to come, the soonest first', [TK.rows(M.rows.map(function (r) { return [r.title.replace(' · ', ', '), r.note.split(' · ').slice(0, 2).join(' ' + r.under + ', '), r.sub ? money(r.sub) : money(r.fig)]; })), h('p', 'mp-foot mp-ink2', M.foot)]); } })]));
		x.appendChild(h('div', 'nx-r', M.rows.slice(0, 7).map(function (r, i) { var b = r.note.split(' · '), d = /(\d+) (\w+)/.exec(b[0]) || [0, '', b[0]], a = money(r.sub || r.fig); return h('div', 'cs-w', TK.stub({ k: 'deposits', v: i % 3, top: [h('b', '', d[1]), d[2] + ' ' + r.under], big: a, name: r.title.split(' · ')[0], note: (r.title.split(' · ')[1] ? r.title.split(' · ')[1] + ', ' : '') + b[1], label: r.title + ', ' + a + ' on ' + b[0] + ' ' + r.under, go: function () { record(r.id); } })); }), { 'data-scrolls': '' }));
		f.appendChild(h('span', 'wd', 'MyPaisa asks on the day a deposit matures. Prices at the Tue 1 Dec close.')); f.appendChild(h('button', 'lnk', [S.methods.title, TK.icon('chevron-right', 18)], { type: 'button', 'aria-haspopup': 'dialog', go: function () { TK.sheet(S.methods.title, S.methods.aside, [TK.rows(S.methods.rows.map(function (r) { return [r.label, r.note, r.count]; })), h('p', 'mp-foot mp-ink2', S.methods.foot)]); } }));
	}
	function soonest(k) { var l = hand(k), m = 0; l.forEach(function (r, i) { if (r.when && (!l[m].when || r.when < l[m].when)) m = i; }); return m; }
	function draw() { if (!groups.length) { TK.empty(rec); rec.appendChild(h('p', 'tk-card mp-sub', 'Nothing is on record yet.')); return; } var at = Math.round(pos), t = st.turn; sheet(); build(); gates(); $$('.gat', rec).forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.f === 'due' ? /^due/.test(st.f.id) : b.dataset.f === st.f.id); }); if (U.due && /^due/.test(st.f.id)) U.due.textContent = st.f.label; pos = at; st.turn = t; fill(); tell(); lay(); speak(at); how(); rest(); room(); K.later(near, 1000); }
	function arrive(near) {
		if (K.reduced()) return; if (!K.flat()) K.play(cam, near ? [{ transform: 'translate3d(0,60px,240px)' }, { transform: 'none' }] : [{ transform: 'translate3d(' + (Z.wide ? 58 : 0) + 'px,0,' + (Z.wide ? 80 : 150) + 'px) rotateX(-4deg)' }, { transform: 'none' }], 820, { easing: K.ease.smooth }); rise();
		if (!near) groups.forEach(function (g, i) { K.play(U.wl[g.id].p || U.wl[g.id].n, [{ transform: 'translateY(' + (SH ? 24 : 60) + 'px)' }, { transform: 'none' }], 480, { delay: i * 45, easing: K.ease.spring }); });
	}
	/* Home sends you here with a kind, and a record of it: #dark-property, #light-pensions-pension_akash */
	function asked() { var hs = decodeURIComponent(location.hash), hit = false; groups.forEach(function (g) { var a = hs.indexOf('-' + g.id); if (a < 0) return; hit = true; st.k = g.id; var id = hs.slice(a + g.id.length + 2); g.rows.forEach(function (r, i) { if (r.id === id) pos = st.at = i; }); }); return hit; }
	var from = asked(); TK.onDraw(draw); TK.onWidth(rec, draw); arrive(from);
	K.onPlay(function () { st = { k: groups[0].id, at: 0, turn: false, f: ANY }; pos = 0; draw(); arrive(false); });
})();
