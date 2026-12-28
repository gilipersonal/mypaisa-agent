/* MA-496, option 1b: the Debts page. The sky at its head is drawn from debts.debts and runs along debts.schedule. */
(function () {
	'use strict';
	var D = K.data, el = I.el, H = I.host, scene = H('scene'), sky = H('sky'), S = D.schedule, MAX = S.length, T0 = MAX ? I.count(S[0].month) : 0;
	var loans = D.debts.filter(function (d) { return d.last_month_owed; }).sort(function (a, b) { return a.last_month_owed < b.last_month_owed ? -1 : a.last_month_owed > b.last_month_owed ? 1 : a.owes.n - b.owes.n || 0; });
	/* the same month: the smaller stone first, so the picture climbs */
	loans.sort(function (a, b) { return a.last_month_owed === b.last_month_owed ? a.in_pounds.n - b.in_pounds.n : a.last_month_owed < b.last_month_owed ? -1 : 1; });
	var clear = D.debts.filter(function (d) { return !d.last_month_owed; }), thing = I.things(D.debts), by = {}, now = 0, sel = null, who = null, view = 'loan', wide = true, L = null, slide = null, facts = null;
	D.debts.forEach(function (d) { by[d.id] = d; });
	function links(d, v) { var last = I.count(d.last_month_owed), m = v ? I.count(S[v - 1].month) : T0; return Math.max(1, Math.ceil((last - m) / 6)); }
	function left(d, v) { if (!v) return d.in_pounds.n; return S[v - 1].loans[d.id] || 0; }
	function borrowed(d) { return d.repaid ? d.in_pounds.n / (1 - d.repaid.share) : null; }
	function ends(d) { var c = I.count(d.last_month_owed); return I.MONTHS[c % 12] + ' ' + Math.floor(c / 12); }
	function parts(d) { var p = d.note.split(' · '); return { who: p[0], pay: p.filter(function (x) { return / a month/.test(x); })[0], end: p.filter(function (x) { return /^(ends|to be paid)/.test(x); })[0], rest: p.slice(1).join(' · ') }; }
	var events = []; S.forEach(function (s, i) { if (s.note) { var before = i ? S[i - 1].loans : S[0].loans, ids = Object.keys(before).filter(function (id) { return by[id] && !s.loans[id]; }); if (ids.length) events.push({ v: i + 1, say: s.say, ids: ids }); } });
	function names(ids) { var n = ids.map(function (id) { return I.short(by[id]); }); return n.length > 2 ? n.slice(0, 2).join(', ') + ' and ' + (n.length - 2) + ' more' : n.join(' and '); }

	/* what a debt's end frees each month: only one debt at a time, and only where the record has its payment */
	function frees(ids) { var p = ids.length === 1 && parts(by[ids[0]]).pay; return p ? ' frees ' + p : ''; }

	/* ---- where everything stands ----
	   On a laptop one ground, near and far stones in turn; on a phone the ground is terraces, three islands to each, nearest free in front.
	   The one that lasts far longer than the rest has its own place at the right, its stone in front of everything. */
	function plan(W) {
		var hero = loans.length > 1 && links(loans[loans.length - 1], 0) >= 14 ? loans[loans.length - 1] : null, rest = hero ? loans.slice(0, -1) : loans.slice(), cap = wide ? 8 : 9, more = 0, out = { at: {}, lands: [], hero: hero };
		if (rest.length > cap) { var keep = rest.slice().sort(function (a, b) { return b.in_pounds.n - a.in_pounds.n; }).slice(0, cap); more = rest.length - cap; rest = rest.filter(function (d) { return keep.indexOf(d) >= 0; }); }
		out.more = more; var big = Math.max.apply(null, loans.map(function (d) { return borrowed(d) || d.in_pounds.n; }).concat(1)), most = Math.max.apply(null, loans.map(function (d) { return links(d, 0); }).concat(1));
		var w0 = wide ? 186 : 108; out.scale = w0 * w0 / I.RATIO / big;
		if (wide) {
			var h = out.h = D.debts.length ? 578 : 300, base = h - 72, hw = 236, hx = W - 122, x0 = 12, x1 = hero ? hx - 93 - 10 : W - 14, cw = Math.min(250, (x1 - x0) / Math.max(1, rest.length)), pad = ((x1 - x0) - cw * rest.length) / 2, iw = Math.min(210, Math.max(90, cw * 1.12)), up = function (i) { return 62 * i / Math.max(1, rest.length - 1); };
			out.pitch = Math.min(9, hero ? (h - 16 - w0 / I.RATIO * (left(hero, 0) / big) - 14 - hw * 0.86) / links(hero, 0) : 200 / most);
			out.lands = [[h - 152, 'a', 1], [h - 104, 'b', -0.8]];
			rest.forEach(function (d, i) { out.at[d.id] = { x: x0 + pad + cw * (i + 0.5), base: base - up(i), iw: iw, lx: x0 + pad + cw * i, lw: cw, ly: h - 62, z: 2, ground: 'var(--land-2)' }; });
			if (hero) out.at[hero.id] = { x: hx, base: I.hidden ? h - 96 : h - 15, iw: hw, lx: hx - 66, lw: 132, ly: h - 86, z: 4, hero: true };
			out.free = [404, 14, W - 262 - 404, 214]; out.card = [out.free[0] + out.free[2] * 0.55, 98];
		} else {
			var hz = hero ? 118 : 0, cols = 3, cx = (W - hz - 4) / cols, rows = Math.ceil(rest.length / cols), p = out.pitch = 4.9, iw2 = 84, y = 0, lines = [];
			for (var r = 0; r < rows; r++) { var mine = rest.slice(r * cols, r * cols + cols), sh = Math.max.apply(null, mine.map(function (d) { return I.size(borrowed(d) || d.in_pounds.n, out.scale)[1]; })), ln = Math.max.apply(null, mine.map(function (d) { return links(d, 0); })); lines.push({ mine: mine, up: Math.max(sh, 8) + ln * p + 71, lab: 40 }); }
			var tall = lines.reduce(function (a, l) { return a + l.up + l.lab; }, 0) + 8, need = hero ? 62 + w0 / I.RATIO + links(hero, 0) * p + 118 : 0; out.h = Math.round(Math.max(tall + (clear.length ? (hero ? 34 : rows && lines[rows - 1].mine.length > 2 ? 76 : 62) : 16), need, D.debts.length ? 0 : 200)); y = out.h - 4;
			lines.forEach(function (l, r) { var b = y - l.lab; out.lands.unshift([b - 11, 'abc'[Math.max(0, rows - 1 - r) % 3], r % 2 ? -0.7 : 0.7]); l.mine.forEach(function (d, i) { var cw2 = (W - hz - 4) / Math.min(cols, Math.max(l.mine.length, 1)); out.at[d.id] = { x: 2 + cw2 * (i + 0.5), base: b, iw: iw2, lx: 2 + cw2 * i, lw: cw2, ly: b + 3, z: 2 + rows - r, ground: 'var(--land' + ['', '-2', '-3'][Math.max(0, rows - 1 - r) % 3] + ')' }; }); y = b - l.up; });
			if (hero) out.at[hero.id] = { x: W - hz / 2 - 6, base: out.h - 62, iw: 138, ground: 'var(--land-3)', lx: W - hz - 2, lw: hz, ly: out.h - 58, z: 9, hero: true };
			out.free = [4, 6, W - hz - 30, 64]; out.card = hero ? [W - 62, 42] : [60, 44];
		}
		return out;
	}

	/* ---- the picture ---- */
	var N = {};
	function draw() {
		wide = sky.offsetWidth >= 760; sky.classList.toggle('wide', wide); var W = sky.offsetWidth; L = plan(W); N = {}; I.empty(scene); scene.style.height = L.h + 'px';
		[[0.33, 0.3, 0, 190], [0.7, 0.34, 0, 230], [0.02, 0.42, 1, 120], [0.42, 0.04, 1, 96], [0.55, 0.47, 2, 120], [0.93, 0.6, 1, 130], [0.17, 0.52, 2, 90], [0.66, 0.02, 2, 80]].forEach(function (c, i) { if (!wide && i > 4) return; var k = I.cloud(c[2], c[3] * (wide ? 1 : 0.62)); k.style.left = c[0] * W + 'px'; k.style.top = c[1] * L.h + 'px'; k.style.setProperty('--n', i); scene.appendChild(k); });
		scene.appendChild(I.night(W, L.h, wide ? W * 0.735 : W * 0.5, wide ? 22 : 14)); L.lands.forEach(function (l) { var g = I.land(W, L.h - l[0], l[1], l[2]); g.style.top = l[0] - 8 + 'px'; scene.appendChild(g); });
		loans.forEach(function (d) {
			var a = L.at[d.id]; if (!a) return; var n = links(d, 0), tone = I.tone(d.kind), same = I.hidden, st = I.stone({ left: same ? 1 : d.in_pounds.n, of: same ? null : borrowed(d), scale: same ? 34 * 34 / I.RATIO : L.scale, tone: tone }), o = (N[d.id] = { d: d, n: n, a: a, st: st });
			o.sh = el('i', 'd-shade', null, { css: 'left:' + (a.x - Math.max(st.w, 18) * 0.72) + 'px;top:' + (a.base - 5) + 'px;width:' + Math.max(st.w, 18) * 1.52 + 'px;z-index:' + a.z }); scene.appendChild(o.sh);
			st.style.left = a.x - st.w / 2 + 'px'; st.style.top = a.base - st.h + 'px'; st.style.zIndex = a.z; scene.appendChild(st);
			o.chain = el('div', 'd-ch', null, { css: 'left:' + a.x + 'px;top:' + a.base + 'px;z-index:' + a.z }); o.ln = I.chain(n, L.pitch, { wide: wide ? 1.02 : 1.05 }); o.chain.appendChild(o.ln); scene.appendChild(o.chain);
			o.isle = el('div', 'd-is', null, { css: 'left:' + a.x + 'px;top:' + a.base + 'px;z-index:' + (a.z + 1) }); o.pic = I.isle(thing[d.id], { w: a.iw, tone: tone, seed: loans.indexOf(d) }); o.pic.style.left = -o.pic.hook[0] + 'px'; o.pic.style.top = -o.pic.hook[1] + 'px'; o.pic.style.transformOrigin = o.pic.hook[0] + 'px ' + o.pic.hook[1] + 'px'; o.isle.appendChild(o.pic); scene.appendChild(o.isle);
			/* one button from the island's top to its name */
			var top = a.base - st.now - n * L.pitch - a.iw * 0.92; o.top = top; o.lab = el('span', 'lb i-k ' + tone + ' ' + (a.hero && wide ? 'plate' : ''), [el('span', '', I.short(d)), el('b', '', d.in_pounds.say), wide || a.hero ? el('span', 'e', 'to ' + ends(d)) : null], a.ground ? { css: '--ground:' + a.ground } : {});
			o.hit = el('button', 'd-hit' + (a.hero ? ' hero' : ''), o.lab, { type: 'button', 'data-debt': d.id, 'aria-expanded': 'false', 'aria-label': I.plain(d.name + ', ' + d.in_pounds.say + ' left to pay, ' + n + (n > 1 ? ' links' : ' link') + ', to ' + ends(d)), css: 'left:' + a.lx + 'px;width:' + a.lw + 'px;top:' + Math.max(0, a.hero ? a.ly : top) + 'px;height:' + ((a.hero && !wide ? 56 : a.hero ? 64 : a.ly + (wide ? 56 : 38) - Math.max(0, top))) + 'px;z-index:' + (a.z + 4), go: function () { pick(d.id); } });
			scene.appendChild(o.hit);
			if (a.hero) scene.appendChild(el('div', 'd-reach', null, { css: 'left:' + (a.x - a.iw / 2 + 6) + 'px;width:' + (a.iw - 12) + 'px;top:' + Math.max(0, top) + 'px;height:' + (a.base - Math.max(0, top)) + 'px;z-index:' + (a.z + 4), 'aria-hidden': 'true', go: function () { pick(d.id); } }));
		});
		clear.forEach(function (d, i) { if (i > 1) return; var b = el('button', 'd-float', I.card({ name: d.name, who: parts(d).who, owes: d.owes.say + ' owed' }), { type: 'button', 'data-debt': d.id, 'aria-expanded': 'false', 'aria-label': I.plain(d.name + ', ' + d.owes.say + ' owed: no chain'), css: 'left:' + (L.card[0] + i * 34) + 'px;top:' + (L.card[1] + i * 26) + 'px', go: function () { pick(d.id); } }); N[d.id] = { d: d, pic: b, hit: b, card: true }; scene.appendChild(b); });
		if (L.more) scene.appendChild(el('span', 'd-more', L.more + ' smaller ones are in the list'));
		scene.setAttribute('role', 'group'); scene.setAttribute('aria-label', I.plain(loans.length + ' debts as islands in the sky, each chained to a stone. The stone’s face is what is owed, all on one scale. The chain has a link for each half year left. The next to go free is ' + (events[0] ? names(events[0].ids) + ', ' + events[0].say : 'none') + '; the last is in ' + (events.length ? events[events.length - 1].say : 'none') + '.'));
		set(now, 0);
	}

	/* ---- a month: every stone worn to what is left, every chain to its links, and what is paid off gone up ---- */
	function set(v, ms) {
		now = v; var gone = 0; sky.style.setProperty('--t', (ms == null ? 220 : ms) + 'ms'); sky.classList.toggle('ran', v > 0);
		loans.forEach(function (d) {
			var o = N[d.id]; if (!o) { if (!left(d, v)) gone++; return; } var l = left(d, v), k = l ? links(d, v) : 0, free = !l, h, ref = I.hidden ? (l ? 1 : 0) : l;
			h = o.st.level(ref); o.free = free; o.isle.classList.toggle('free', free); o.st.classList.toggle('free', free); o.sh.classList.toggle('free', free); o.chain.classList.toggle('free', free); o.lab.classList.toggle('free', free);
			o.chain.style.transform = 'translateY(' + -h + 'px)'; o.ln.links.forEach(function (g, i) { g.classList.toggle('off', i >= k); g.style.setProperty('--i', i); });
			if (free) { var to = o.a.hero ? [0, -(o.st.h * o.d.in_pounds.n / (borrowed(o.d) || o.d.in_pounds.n)) - o.n * L.pitch, 1] : slot(gone, o); o.isle.style.transform = 'translate(' + to[0] + 'px,' + to[1] + 'px) scale(' + to[2] + ')'; gone++; }
			else o.isle.style.transform = 'translateY(' + -(h + k * L.pitch) + 'px)';
			I.put(o.lab.children[1], free ? 'free' : v ? K.pounds(l) : d.in_pounds.say); if (o.lab.children[2]) o.lab.children[2].textContent = (free ? 'in ' : 'to ') + ends(d);
		});
		var s = v ? S[v - 1] : null, nx = events.filter(function (e) { return e.v > v; })[0];
		I.put(H('alt'), v ? 'after ' + s.say : D.total_alt.say); I.empty(H('three'));
		(v ? [{ label: 'Free by then', say: gone + ' of ' + loans.length, note: gone ? 'up in the sky' : 'none yet' }, nx ? { label: 'Next to go free', say: nx.say, note: nx.ids.length > 1 ? nx.ids.length + ' islands' : names(nx.ids) } : { label: 'Next to go free', say: 'None', note: 'all are free' }, { label: D.facts[2].label, say: D.facts[2].say, note: D.facts[2].note }] : D.facts).forEach(function (f) { H('three').appendChild(el('div', '', [el('span', 'mp-foot', f.label), el('b', '', f.say), el('span', 'mp-foot', f.note)])); });
		foot(nx);
	}
	/* where a freed island floats: on a laptop the open sky, clear of the total, the card and whatever is still chained; on a phone over its own
	   place, as high as it stood today, with nothing under it */
	function slot(i, o) {
		if (!wide) return [0, -o.st.h * o.d.in_pounds.n / (borrowed(o.d) || o.d.in_pounds.n) - o.n * L.pitch - 4, 0.8];
		var P = [[0.085, 0.565], [0.205, 0.52], [0.325, 0.575], [0.435, 0.2], [0.5, 0.56], [0.615, 0.5], [0.735, 0.24], [0.745, 0.58]], p = P[i % P.length], r = loans.length > 9 ? 0.6 : 1;
		return [p[0] * scene.offsetWidth - o.a.x, p[1] * L.h - o.a.base, Math.min(1, 92 * r / o.a.iw)];
	}
	var lastSum = D.total.n;
	function total(v, ms) { H('nowsum').textContent = v && !I.hidden ? K.pounds(S[v - 1].left) : ''; H('nowsay').textContent = v ? (I.hidden ? 'After ' : 'after ') + S[v - 1].say : ''; var to = v ? S[v - 1].left : D.total.n, say = function (n) { return n === D.total.n ? D.total.say : K.pounds(n); }; if (I.hidden) I.put(H('sum'), D.total.say); else if (ms) K.roll(H('sum'), lastSum, to, say, ms); else H('sum').textContent = say(to); lastSum = to; }
	function run(v, how) { K.stop(); if (sel && wide) pick(null); set(v, how === 'jump' ? 700 : 200); total(v, how === 'jump' ? 760 : 0); }

	/* ---- the time line under the ground ---- */
	var back, next;
	function time() {
		var T = I.empty(H('time')); if (!MAX) { T.hidden = true; return; }
		slide = I.slider({ max: MAX, label: 'Run the months', marks: events.map(function (e) { return { at: e.v, tone: I.tone(by[e.ids[0]].kind) }; }), say: function (v) { return v ? S[v - 1].say + ', ' + K.pounds(S[v - 1].left) + ' left' + (S[v - 1].note ? ': ' + S[v - 1].note : '') : 'Today, ' + D.total.say + ' left'; }, on: function (v) { run(v, 'drag'); } });
		back = el('button', 'd-tb', [I.icon('left'), 'Today'], { type: 'button', 'aria-label': 'Back to today', go: function () { slide.set(0); run(0, 'jump'); } });
		next = el('button', 'd-go', null, { type: 'button', 'data-next': '', go: function () { var e = events.filter(function (x) { return x.v > now; })[0]; if (!e) { slide.set(0); run(0, 'jump'); return; } slide.set(e.v); run(e.v, 'jump'); H('status').textContent = I.plain(e.say + ': ' + S[e.v - 1].note + '. ' + K.pounds(S[e.v - 1].left) + ' left.'); } });
		T.appendChild(back); T.appendChild(el('div', 'd-line', [slide, el('div', 'yrs', [el('span', '', 'Today')].concat([1, 2, 3, 4, 5, 6].map(function (k) { var y = 2025 + 5 * k, at = 100 * (I.count(y + '-01') - T0) / MAX; return at > 9 && at < 84 ? el('span', '', String(y), { css: 'left:' + at + '%' }) : null; }), [el('span', '', S[MAX - 1].say)]), { 'aria-hidden': 'true' })])); T.appendChild(next);
	}
	function foot(nx) { if (!next) return; back.disabled = !now; I.empty(next); (nx ? [el('span', 'tx', [el('span', 'mp-foot', 'Next free, ' + nx.say), el('b', '', names(nx.ids) + frees(nx.ids))]), I.icon('right')] : [el('span', 'tx', [el('span', 'mp-foot', 'Every island is free'), el('b', '', 'Start again')]), I.icon('left')]).forEach(function (n) { next.appendChild(n); }); }

	/* ---- press an island: it comes forward, its chain is counted, its card opens ---- */
	function card(d) {
		var p = parts(d), n = d.last_month_owed ? links(d, 0) : 0, both = d.owes.in === 'INR' ? [d.owes.say, d.in_pounds.say] : [d.owes.say, d.in_rupees ? d.in_rupees.say : null], cnt = el('b', 'cnt', n + (n > 1 ? ' links' : ' link'));
		var till = n ? ends(d) : '', said = (p.end || '').replace(/^(ends|to be paid off) /, '');
		var grid = n ? [['Whose', p.who, d.country], ['Each month', p.pay ? p.pay.replace(' a month', '') : 'None', p.pay ? 'its payment' : 'on record'], [p.end && /^to be/.test(p.end) ? 'To be paid off' : 'Ends', said || till, !said ? 'from its schedule' : said === till ? 'half a year a link' : 'nothing owed after ' + till], ['Of what we owe', d.share, d.repaid ? d.repaid.text : 'repaid: not known']] : p.rest.split(' · ').slice(0, 1).concat('').slice(0, 1).map(function (t) { return ['Whose', p.who, t]; }).concat(D.card && D.card.title === d.name ? D.card.rows.map(function (r) { return [r.title.split(' · ')[0], r.say, r.title.split(' · ')[1]]; }) : []);
		return { cnt: cnt, n: n, both: both, top: el('div', 'fc-v', [el('b', 'mp-num-l', both[0]), both[1] ? el('span', 'mp-sub', both[1]) : null]), free: n ? el('p', 'fc-n mp-sub', ['Free of this in ' + till + ', ', cnt, ' from now.']) : null, grid: el('div', 'fc-g', grid.map(function (g) { return el('div', '', [el('span', 'mp-foot', g[0]), el('b', '', g[1]), el('span', 'mp-foot', g[2])]); })), open: el('a', 'mp-btn mp-btn-tinted fc-o', ['Open ' + (n ? 'this debt' : 'the card'), I.icon('right')], { href: '#' }), more: !n && D.card ? el('p', 'mp-foot mp-ink2', wide ? D.card.lead + ' ' + D.card.foot : D.card.lead + ' ' + D.card.text + ' ' + D.card.foot) : null };
	}
	function shut() { if (facts) { facts.remove(); facts = null; } K.$$('.d-lead', scene).forEach(function (n) { n.remove(); }); }
	function pick(id) {
		K.stop(); var was = sel; sel = id && id !== sel ? id : null; shut(); if (sel && now) { slide.set(0); set(0, 200); total(0); }
		Object.keys(N).forEach(function (k) { var o = N[k], on = k === sel; o.hit.setAttribute('aria-expanded', on); (o.isle || o.hit).classList.toggle('fwd', on); }); sky.classList.toggle('one', !!sel); K.$$('.is-on', scene).forEach(function (n) { n.classList.remove('is-on'); });
		if (!sel) { if (was && N[was] && !I.low()) N[was].hit.focus({ preventScroll: true }); return; }
		var o = N[sel], d = o.d, c = card(d); if (!o.card) [o.isle, o.chain, o.st, o.lab].forEach(function (n) { n.classList.add('is-on'); });
		if (wide) {
			var x = el('button', 'i-icb', I.icon('x'), { type: 'button', 'aria-label': 'Close', go: function () { pick(null); } }); facts = el('div', 'd-facts i-field i-k ' + I.tone(d.kind), [el('div', 'fc-h', [el('div', '', [d.name.indexOf(d.kind) === 0 ? null : el('span', 'mp-foot', d.kind), el('b', 'mp-hl', d.name)]), c.open, x]), c.top, c.free, c.grid, c.more], { role: 'group', 'aria-label': I.plain(d.name) }); scene.appendChild(facts);
			facts.style.left = L.free[0] + 'px'; facts.style.width = L.free[2] + 'px'; K.play(facts, [{ transform: 'translateY(-14px)', clipPath: 'inset(0 0 40% 0 round 18px)' }, { transform: 'none', clipPath: 'inset(0 0 -20px 0 round 18px)' }], 240);
			if (!o.card) lead(o);
		} else { var far = o.pic.getBoundingClientRect().top - (K.device === 'iphone' ? 120 : 40); if (K.scroller.scrollHeight > K.scroller.clientHeight + 4) K.scroller.scrollBy({ top: far, behavior: K.reduced() ? 'auto' : 'smooth' }); else scrollBy({ top: far, behavior: K.reduced() ? 'auto' : 'smooth' }); open(d, o.card ? K.$('.i-card', o.hit) : o.pic, c, function () { if (sel === id) pick(id); }); }
		if (c.n) { var step = Math.min(70, 560 / c.n); o.ln.links.forEach(function (g, i) { K.play(g, [{ transform: 'none' }, { transform: 'scale(1.75)', offset: 0.4 }, { transform: 'none' }], 240, { delay: 90 + i * step, fill: 'none' }); }); if (c.n > 1) K.roll(c.cnt, 1, c.n, function (n) { n = Math.round(n); return n + (n > 1 ? ' links' : ' link'); }, c.n * step + 120, 90); }
	}
	/* a debt's own pop-up: its head wears its colour, and the picture that was pressed becomes the one in it */
	function open(d, from, c, over) { c = c || card(d); var n = !!d.last_month_owed; I.sheet(d.name, [c.free, c.more, c.grid, c.open], { sub: (d.name.indexOf(d.kind) === 0 ? '' : d.kind + ' · ') + d.country, tone: I.tone(d.kind), pic: n ? thing[d.id] : null, art: n ? null : I.card({ name: d.name, who: parts(d).who, owes: d.owes.say + ' owed' }), big: c.both[0], alt: c.both[1], fly: from, over: over }); }
	/* a line from the card to the island it speaks for */
	function lead(o) {
		var f = L.free, b = f[1] + facts.offsetHeight, top = o.a.base - o.st.now - o.n * L.pitch - o.a.iw * 0.62, x = o.a.x, r = f[0] + f[2], x0 = Math.max(f[0] + 24, Math.min(r - 24, x)), y0 = b; if (o.a.hero) { x0 = r; y0 = b - 70; x = o.a.x - o.a.iw * 0.42; top = o.top + o.a.iw * 0.52; }
		var s = I.sv('svg', { 'class': 'd-lead', width: scene.offsetWidth, height: L.h, 'aria-hidden': 'true' }), p = I.sv('path', { d: 'M' + x0 + ' ' + y0 + ' L' + x + ' ' + top, pathLength: 1 }); s.appendChild(p); s.appendChild(I.sv('circle', { cx: x, cy: top, r: 3.5 })); scene.appendChild(s); K.play(p, [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], 260);
	}
	sky.addEventListener('keydown', function (e) { if (e.key === 'Escape' && sel && wide) { e.stopPropagation(); pick(null); } });

	/* ---- every debt, by loan or by member ---- */
	function row(d, full) {
		var p = parts(d), pre = d.name.indexOf(d.kind + ' · ') === 0 && d.kind !== 'Mortgage' && !full, bits = (pre ? [d.kind] : []).concat(p.who, p.rest ? p.rest.split(' · ') : [], d.repaid ? d.repaid.text : []), n = [];
		n.push(bits.join('\u00a0· '));
		return el('button', 'd-row', [el('span', 'pic', d.kind === 'Card' ? el('span', 'i-tile i-field i-k k-hero', I.card({ name: '', who: '', owes: '', cls: 'xs' })) : I.tile(thing[d.id], I.tone(d.kind), 54)), el('span', 'tx', [el('span', 'mp-sub mp-w6', (pre ? d.name.slice(d.kind.length + 3) : d.name).replace('pre-EMI', 'pre\u2011EMI')), el('span', 'mp-foot mp-ink2', n)]), el('span', 'am', [el('b', '', d.in_pounds.say), d.in_rupees ? el('span', 'mp-foot mp-ink2', d.in_rupees.say) : null, d.share ? el('span', 'mp-foot', d.share) : null])], { type: 'button', 'aria-haspopup': 'dialog', go: function (e) { open(d, K.$('svg, .i-card', e.currentTarget)); }, 'data-row': d.id, 'aria-label': I.plain([d.name, d.in_pounds.say].concat(d.in_rupees ? d.in_rupees.say : [], d.share ? d.share + ' of what we owe' : [], bits).join(', ')) });
	}
	function list() {
		var host = I.empty(H('list')), seg = I.empty(H('seg')), few = wide ? 6 : 2, most = D.debts.slice().sort(function (a, b) { return b.in_pounds.n - a.in_pounds.n; });
		[['loan', 'By loan'], ['who', 'By member']].forEach(function (s) { seg.appendChild(el('button', 'mp-seg-i' + (view === s[0] ? ' on' : ''), s[1], { type: 'button', 'aria-pressed': view === s[0], 'data-by': s[0], go: function () { if (view === s[0]) return; K.stop(); view = s[0]; focus(null); list(); K.$('[data-by="' + view + '"]').focus({ preventScroll: true }); K.play(H('list'), [{ transform: 'translateY(8px)' }, { transform: 'none' }], 220); } })); });
		if (!most.length) { host.className = 'd-list'; host.appendChild(el('p', 'mp-sub mp-ink2', 'No debts on record.')); return; }
		if (view === 'loan') { host.className = 'd-list loans'; host.appendChild(el('div', 'rows', most.slice(0, few).map(function (d) { return row(d); }))); if (most.length > few) host.appendChild(el('div', 'd-foot', I.more('Show all ' + D.debts.length, function () { I.sheet('Every debt', [el('div', 'rows', most.map(function (d) { return row(d, true); })), el('p', 'mp-foot mp-ink2 i-note', 'The share is each one’s part of what we owe.')], { sub: D.total.say + ' · ' + D.total_alt.say }); }))); return; }
		host.className = 'd-list whos'; var tot = D.by_member.filter(function (m) { return m.total; })[0];
		host.appendChild(el('div', 'ppl', D.by_member.filter(function (m) { return !m.total; }).map(function (m) {
			var own = D.member_debts[m.who] || [], pics = own.slice(0, 7).map(function (r) { var d = D.debts.filter(function (x) { return r.label.indexOf(x.name) === 0; })[0]; return d ? I.mini(thing[d.id], I.tone(d.kind), own.length > 4 ? 54 : 66, /\(half\)$/.test(r.label)) : null; });
			return el('button', 'd-who', [el('span', 'nm', [el('b', 'mp-hl', m.who), el('span', 'mp-foot mp-ink2', own.length ? own.length + ' debts' : 'none')]), el('span', 'pics', own.length ? pics : el('span', 'mp-foot mp-ink2', 'No islands: nothing is owed.')), el('b', 'mp-num-l', m.owes.say), el('span', 'tw', [el('span', '', [el('span', 'mp-foot mp-ink2', 'A month'), el('b', '', m.month.say)]), el('span', '', [el('span', 'mp-foot mp-ink2', 'Interest left'), el('b', '', m.interest_left.say)])])], { type: 'button', 'data-who': m.who, go: function () { focus(m.who); I.sheet(m.who, [el('div', 'i-lines', own.length ? own.map(function (r) { return el('div', 'i-line two', [el('span', 'tx', [el('span', '', r.label), el('span', 'mp-foot mp-ink2', r.note)]), el('b', '', r.say)]); }) : el('p', 'mp-sub', 'Nothing is owed.'))], { sub: m.owes.say + ' owed · ' + m.month.say + ' a month · ' + m.interest_left.say + ' interest left', over: function () { focus(null); } }); } });
		})));
		host.appendChild(el('div', 'd-tote', [el('span', 'mp-sub mp-w6', tot.who), el('span', '', [el('b', '', tot.owes.say), ' owed']), el('span', '', [el('b', '', tot.month.say), ' a month']), el('span', '', [el('b', '', tot.interest_left.say), ' interest left']), el('button', 'i-icb', I.icon('info'), { type: 'button', 'aria-label': 'How the members add up', go: function () { I.sheet('How the members add up', el('p', 'mp-sub', D.by_member_note)); } })]));
	}
	/* a member's own islands stay lit; the rest stand back */
	function focus(name) { who = name; sky.classList.toggle('theirs', !!name); var own = name ? D.member_debts[name] || [] : []; loans.forEach(function (d) { var o = N[d.id]; if (!o) return; var on = own.some(function (r) { return r.label.indexOf(d.name) === 0; }); [o.isle, o.chain, o.st].forEach(function (n) { n.classList.toggle('not', !!name && !on); }); }); }

	/* ---- coming up, and the card ---- */
	function up(c) { var m = c.title.match(/^(\w+) (\d+) (\w+) · (.*)$/) || [], d = by[c.id]; return I.event({ mark: I.leaf(m[2] || '', m[3] || '', d ? I.tone(d.kind) : 'k-hero'), title: m[4] || c.title, note: (m[1] ? m[1] + ' · ' : '') + c.note, say: c.say || '' }); }
	function coming() { var r = I.empty(H('next')), f = I.empty(H('nextmore')), n = wide ? 3 : 2; D.coming_up.slice(0, n).forEach(function (c) { r.appendChild(up(c)); }); if (!D.coming_up.length) r.appendChild(el('p', 'mp-sub mp-ink2', 'Nothing is due.')); if (D.coming_up.length > n) f.appendChild(I.more('Show all ' + D.coming_up.length, function () { var kids = [], under = ''; D.coming_up.forEach(function (c) { if (c.under !== under) { under = c.under; kids.push(el('h3', 'i-sub', under)); } kids.push(up(c)); }); I.sheet('Coming up', el('div', 'i-rows', kids), { sub: 'Payments and check-ins' }); })); }
	function harbour() {
		var c = D.card, h = I.empty(H('card')), d = clear[0]; if (!c) { h.hidden = true; return; }
		h.appendChild(I.card({ name: c.title, who: d ? parts(d).who : '', owes: d ? d.owes.say + ' owed' : '', cls: 'big' }));
		h.appendChild(el('div', 'say', [el('div', 'i-head', [el('h2', 'mp-hl', c.title, { id: 'd-c' }), el('span', 'mp-chip mp-add', [I.icon('done', 's'), c.lead.replace('.', '')])]), d ? el('button', 'd-abt', ['About this card', I.icon('right', 's')], { type: 'button', go: function () { pick(d.id); } }) : null, el('p', 'mp-sub', c.text), el('p', 'mp-foot mp-ink2', c.foot)]));
		h.appendChild(el('ol', 'steps', c.rows.map(function (r, i) { var t = r.title.split(' · '); return el('li', i === c.rows.length - 1 ? 'to' : '', [el('i', 'dot', i === c.rows.length - 1 ? I.icon('calendar', 's') : I.icon('check', 's')), el('span', 'tx', wide ? [el('span', 'mp-foot mp-ink2', t[1]), el('span', 'mp-sub', t[0]), el('b', '', r.say), el('span', 'mp-foot mp-ink2', r.note)] : [el('span', 'mp-sub', t[0]), el('b', '', r.say), el('span', 'mp-foot mp-ink2', t[1] + ' · ' + r.note)])]); })));
	}
	H('how').addEventListener('click', function () { I.sheet('How it adds up', [el('p', 'mp-sub', D.line), el('p', 'mp-sub', 'Every stone’s face is drawn to one scale, in pounds, so a stone twice as big is twice as much owed. ' + (by.bnpl_1 ? 'The ' + by.bnpl_1.name + '’s ' + by.bnpl_1.owes.say + ' is the speck at the left: it is drawn true. ' : '') + 'An island’s size says nothing.'), el('p', 'mp-sub', 'A dashed outline is what was borrowed, where the record knows it; what is repaid has gone from the top.'), el('p', 'mp-sub', 'The months are each loan’s own schedule, after its payments. A loan with only a planned payoff stays level, then is cleared whole in that month.')]); });

	/* ---- the arrival: each island pays out its own chain and rises to where it stands ---- */
	function arrive() {
		if (!I.hidden) K.roll(H('sum'), 0, D.total.n, function (n) { return n === D.total.n ? D.total.say : K.pounds(n); }, 860);
		loans.forEach(function (d, i) { var o = N[d.id]; if (!o) return; var y = o.n * L.pitch, t = o.a.hero ? 820 : 400 + o.n * 22, w = o.a.hero ? 0 : Math.min(i, 7) * 45; K.play(o.pic, [{ transform: 'translateY(' + y + 'px)' }, { transform: 'none' }], t, { delay: w, easing: 'cubic-bezier(0.3, 0, 0.2, 1)' }); o.ln.links.forEach(function (g, k) { K.play(g, [{ opacity: 0, transform: 'scale(0.2)' }, { opacity: 1, transform: 'none' }], 140, { delay: w + t * 0.86 * (k / o.n) }); }); });
		clear.forEach(function (d) { var o = N[d.id]; if (o) K.play(o.hit, [{ transform: 'translate(-50%,-50%) translateY(90px) rotate(4deg)' }, { transform: 'translate(-50%,-50%) rotate(-7deg)' }], 860, { easing: K.ease.spring }); });
	}
	function show() { sky.classList.toggle('none', !D.debts.length); sky.classList.toggle('hid', !!I.hidden); draw(); if (!D.debts.length) scene.appendChild(el('p', 'd-none', [el('b', 'mp-t3', 'Nothing owed'), el('span', 'mp-sub', 'A debt added here gets an island of its own.')])); time(); foot(events.filter(function (e) { return e.v > now; })[0]); if (slide) slide.set(now); total(now); list(); coming(); harbour(); }
	I.eye(function () { sel = null; facts = null; sky.classList.remove('one'); show(); });
	show(); K.seen(scene, arrive);
	var w0 = sky.offsetWidth; new ResizeObserver(function () { var w = sky.offsetWidth; if (Math.abs(w - w0) > 1) { w0 = w; K.stop(); sel = null; facts = null; sky.classList.remove('one'); draw(); list(); coming(); harbour(); } }).observe(sky);
	K.onPlay(function () { I.shutNow(); if (sel) pick(null); view = 'loan'; K.scroller.scrollTop = 0; if (slide) slide.set(0); set(0, 0); total(0); list(); arrive(); });
})();
