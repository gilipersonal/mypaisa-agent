/* MA-497, option 2b: Home. The island floats as high above its stone as what is ours; everything else on the page answers it. */
(function () {
	'use strict';
	var H = W.home, el = U.el, $ = U.host, E = W.E, months = H.months, last = months.length - 1, loans = H.loans, pays = H.payouts.items, total = +H.total.figs[0].fig.amount, picks = {}, month = 0, pick = 'all', above = false, wide = false, box = [0, 0, 0, 0], scene = $('scene'), sky = $('sky');
	H.picks.forEach(function (p) { picks[p.id] = p; });
	/* heights: the whole is 4.95 units, whatever it is worth; a link is a round sum that gives a chain of 12 to 30 links */
	var HIGH = 4.75, step = (function () { var r = total / 24, t = Math.pow(10, Math.floor(Math.log10(r))); return [1, 2, 2.5, 5, 10].map(function (k) { return k * t; }).filter(function (v) { return v >= r * 0.98; })[0]; })(), per = HIGH / total, TOP = 0.62;
	function net(m) { return +months[m].net.amount; } function owed(m) { return +months[m].owed.amount; } function left(l, m) { return m >= l.atMonth ? 0 : +l.left[Math.min(m, l.left.length - 1)].fig.amount; } function share(l, m) { return m >= l.atMonth ? 0 : l.left[Math.min(m, l.left.length - 1)].share; }
	var V = W.view(scene, { total: total, pitch: step * per, stones: [], parcels: [] }), p = V.p; p.net = net(0); p.owed = owed(0);
	V.pre = function (p) { var n = U.hidden ? total * 0.6 : Math.max(0, p.net); p.Y = TOP + n * per + 2.02; p.links = n / step; if (focus.on) p.ty = p.Y; };
	var focus = { on: false }, quiet = false;
	function build() { V.build({ recs: W.recs(), total: U.hidden ? 5 : total, stones: loans.map(function (l) { return { id: l.id, size: U.hidden ? 0.16 : left(l, 0) }; }), parcels: pays.map(function (y) { var f = W.find(y.id); return { id: y.id, q: f ? f.q : 0, size: (U.hidden ? 0.006 : +y.gets.amount / total) * W.AREA }; }) }); }

	/* ---- the total ---- */
	U.put($('sum'), U.fig(H.total.figs[0].fig)); U.empty($('ccy')); $('ccy').append.apply($('ccy'), H.total.figs.slice(1).map(function (f) { return el('div', '', [el('b', '', U.crore(f.fig)), el('span', '', f.rate)]); }));
	function money() { U.put($('sum'), U.fig(H.total.figs[0].fig)); U.empty($('ccy')).append.apply($('ccy'), H.total.figs.slice(1).map(function (f) { return el('div', '', [el('b', '', U.crore(f.fig)), el('span', '', f.rate)]); })); var r = H.total.stats[0]; U.empty($('ready')).append(el('span', '', r.label), el('b', '', U.fig(r.fig)), el('span', 'mp-foot', r.note)); }
	money(); $('foot').textContent = K.all.home.foot;

	/* ---- plates on the scene ---- */
	var flags = W.groups.map(function (g, i) { var pole = el('i', 'pole'), foot = el('i', 'foot'), b = el('b'), nm = el('span', '', g.name), n = el('button', 'w-flag i-k ' + W.tone(g.id), [nm, b], { type: 'button', 'data-kind': g.id, go: function () { choose(pick === 'kind:' + g.id ? 'all' : 'kind:' + g.id, n); } }); return { el: n, pole: pole, foot: foot, b: b, i: i, id: g.id, w: 90, h: 44, at: function () { var q = V.Q[i], t = q.plots[0]; return above || !t ? V.of(q, [q.c[0], 0, q.c[1]]) : V.of(q, [t.c[0], t.h * (1 - p.low), t.c[1]]); } }; });
	var ours = el('div', 'h-gauge ours'), owes = el('div', 'h-gauge owed'), rule = el('i', 'h-rule'), t0 = el('i', 'h-tick'), t1 = el('i', 'h-tick'), fgO = el('span', 'fg'), fgW = el('span', 'fg'), chO = el('div', 'ch'), chW = el('div', 'ch'), lbO = el('span', 'lb'), lbW = el('span', 'lb');
	ours.append(lbO, fgO, chO); owes.append(lbW, fgW, chW, el('button', 'go', ['What is left', U.icon('right', 's')], { type: 'button', 'data-loans': '', 'aria-label': 'What is left on each loan', go: owing }));
	var look = W.tool('above', 'From above', 'See the island from above', function () { above = !above; look.setAttribute('aria-pressed', above); if (above && pick !== 'all' && pick.indexOf('kind:') === 0) choose('all'); frame(780); U.say(above ? 'From above: each quarter’s ground is its part of the whole.' : 'Back beside the island'); }); look.setAttribute('aria-pressed', 'false');
	var tools = el('div', 'w-tools', [W.tool('ccw', '', 'Turn the island to the left', function () { V.go({ yaw: p.yaw - Math.PI / 4 }, 520, E.io, 0, turn.say); }), W.tool('cw', '', 'Turn the island to the right', function () { V.go({ yaw: p.yaw + Math.PI / 4 }, 520, E.io, 0, turn.say); }), look]);
	scene.append.apply(scene, [rule, t0, t1].concat(flags.map(function (f) { return f.pole; }), flags.map(function (f) { return f.foot; }), flags.map(function (f) { return f.el; })).concat([ours, owes, tools]));
	function front() { var best = null, z = -1e9; V.Q.forEach(function (q) { var k = -q.c[0] * Math.sin(p.yaw) + q.c[1] * Math.cos(p.yaw); if (k > z) { z = k; best = q; } }); return best ? W.kind(best.id).name + ' at the front' : ''; }
	var turn = W.turning(V, scene, { label: 'Turn the island', say: front, reach: function () { return Math.max(110, p.S * 4.4); }, press: function (h) { if (!h) { if (pick !== 'all') choose('all'); } else if (h.stone != null) owing(); else { var id = 'kind:' + V.Q[h.q].id; choose(pick === id ? 'all' : id); } } });

	/* ---- the months ---- */
	var line = U.slider({ max: last || 1, label: 'Month', marks: loans.map(function (l) { return { at: l.atMonth, cls: 'end' }; }).concat(pays.map(function (y) { return { at: y.atMonth, cls: 'pay' }; })), say: function (m) { return months[m].label + ', ours ' + U.fig(months[m].net) + ', owed ' + U.fig(months[m].owed); }, on: function (m) { go(m, 240); } });
	var when = el('div', 'h-when'), back = el('button', 'h-back', [U.icon('today'), el('span', 'bk', 'Today')], { type: 'button', hidden: '', 'aria-label': 'Today', go: function () { go(0, 700); } }), next = el('button', 'h-next', null, { type: 'button', 'data-next': '', go: function () { var m = soon(month); go(m == null ? 0 : m, 620); } }), yrs = el('div', 'yrs', H.line.xs.map(function (x) { return el('span', '', x.label, { css: 'left:' + 100 * x.at + '%' }); }));
	$('time').append(when, el('div', 'h-line', [line, yrs]), el('div', 'h-ctl', [back, next]), el('p', 'mp-foot h-key', null, { 'data-host': 'key' }));
	function key() { U.empty($('key')).append.apply($('key'), [el('span', '', [el('i', 'g'), 'Ground: what it is worth']), el('span', '', [el('i', 's'), 'Stone: what we owe', el('span', 'far', ', on the same scale')]), el('span', '', [el('i', 'l'), 'A link: ' + U.fig({ amount: step, currency: 'GBP' }) + ' of ours'])].slice(0, loans.length ? 3 : 1)); }
	key(); if (!last) { $('time').querySelector('.h-line').hidden = true; next.hidden = back.hidden = true; }
	function events(m) { var out = []; pays.forEach(function (y) { if (y.atMonth === m) out.push({ pay: y }); }); loans.forEach(function (l) { if (l.atMonth === m) out.push({ loan: l }); }); return out; }
	function soon(m) { for (var i = m + 1; i <= last; i++) if (events(i).length) return i; return null; }
	function tell(m, done) { var e = events(m), y = e.filter(function (x) { return x.pay; }), l = e.filter(function (x) { return x.loan; }), out = []; if (y.length) out.push(y.length === 1 ? y[0].pay.place + (done ? ' paid out ' : ' pays out ') + U.fig(y[0].pay.gets) : y.length + ' deposits ' + (done ? 'have paid ' : 'pay ') + U.fig({ amount: y.reduce(function (a, x) { return a + +x.pay.gets.amount; }, 0), currency: 'GBP' })); if (l.length) out.push(l.length === 1 ? l[0].loan.name.split(' · ')[0] + (done ? ' is paid off' : ' ends') : l.length + ' loans ' + (done ? 'are paid off' : 'end')); return out.join(', '); }
	function gauge(m) {
		var x = months[m], n = m ? months[m] : months[0]; [[ours, lbO, chO, H.netLabel, x.oursPct, n.netChange], [owes, lbW, chW, H.owedLabel, x.owedPct, n.owedChange]].forEach(function (g, i) { U.empty(g[1]).append(el('b', '', i ? 'Owed' : 'Ours'), document.createTextNode('  ')); U.words(g[1], g[4]); var lit = g[2].firstChild, dir = g[5] && g[5].way + g[5].good; if (lit && g[5] && g[2].dir === dir) { U.put(lit.querySelector('.lit-f'), U.fig(g[5].fig)); lit.querySelector('.sr-only').textContent = g[5].way + ' ' + U.plain(U.fig(g[5].fig)); lit.note = g[5].note; g[2].lastChild.textContent = g[5].words; return; } g[2].dir = dir; U.empty(g[2]); if (g[5]) g[2].append(U.lit(Object.assign({}, g[5], { size: 'medium' }), ''), el('span', 'wd', g[5].words)); });
		when.textContent = x.label; back.hidden = !m || soon(m) == null; U.put($('kept'), m ? H.total.kept : ''); var s = soon(m), a = events(m).length ? tell(m, true) : ''; U.empty(next).append(el('span', 'tx', [el('span', 'mp-foot', a ? a : s == null ? H.line.clearShort : 'By ' + months[s].label), el('span', '', s == null ? 'Back to today' : (a ? 'By ' + months[s].label + ': ' : '') + tell(s))]), U.icon('right')); next.classList.toggle('said', !!a); ours.dataset.w = owes.dataset.w = '';
		sky.classList.toggle('free', !owed(m)); owes.style.display = owed(m) ? '' : 'none'; measure();
	}
	function go(m, ms) {
		var was = month; month = m; line.set(m); gauge(m); var to = { net: net(m), owed: owed(m), sun: m / (last || 1), loose: owed(m) ? 0 : 1 };
		loans.forEach(function (l, i) { var end = m >= l.atMonth; to['s' + i] = end ? Math.sqrt(0.0001) + (U.hidden ? 1 : 0.35) : U.hidden ? 1 : share(l, m); to['d' + i] = end ? 1 : 0; });
		V.go(to, ms || 0, ms > 300 ? E.io : E.out); pays.forEach(function (y, i) { var on = m >= y.atMonth ? 1 : 0; if (p['f' + i] !== on && (on ? was < y.atMonth : true)) { var f = {}; f['f' + i] = on; V.go(f, on ? 640 : 220, on ? E.drop : E.out, on ? 60 + 70 * (i % 3) : 0); } });
		if (ms > 300 || events(m).length) U.say(months[m].label + '. ' + (tell(m, true) ? tell(m, true) + '. ' : '') + 'Ours ' + U.fig(months[m].net) + ', owed ' + U.fig(months[m].owed) + '.');
		leavesAt();
	}

	/* ---- the plate beside it ---- */
	function strip(r) { var k = picks[r.id] ? picks[r.id].own.kinds : []; return el('span', 'bar', k.map(function (x) { return el('i', W.tone(x.id.slice(5)), null, { css: 'width:' + (U.hidden ? 0 : 100 * +x.fig.amount / total) + '%' }); }), { 'aria-hidden': 'true' }); }
	function person(r) { var on = pick === r.id; return el('button', 'p-row' + (on ? ' is-on' : ''), [el('span', 'nm', r.label), el('b', '', U.fig(r.fig)), el('span', 'pc', r.pct), strip(r)], { type: 'button', 'aria-pressed': on, 'data-pick': r.id, go: function () { choose(on ? 'all' : r.id); } }); }
	function thin(r) { return el('div', 'p-row thin', [el('span', 'nm', r.label === 'United Kingdom' ? 'UK' : r.label), el('b', '', U.fig(r.fig)), el('span', 'pc', r.pct)]); }
	function panel() {
		var n = $('panel'), P = picks[pick], all = picks.all, kind = pick.indexOf('kind:') === 0; U.empty(n); n.className = 'h-panel' + (kind ? ' i-field i-k ' + W.tone(pick.slice(5)) : '');
		if (kind) { var k = P.own.kinds.filter(function (x) { return x.id === pick; })[0], id = pick.slice(5);
			n.append(el('div', 'p-top', [el('button', 'p-back', [U.icon('left'), 'All of it'], { type: 'button', go: function () { choose('all'); } }), U.link('Open ' + k.label, W.href('assets', 'kind=' + id))]), el('h2', 'p-name', k.label), el('p', 'p-big', [el('b', '', U.fig(k.fig)), el('span', '', k.pct + ' of what we own')]),
				el('div', 'p-two', [el('div', '', [el('h3', '', 'Whose')].concat(P.whose.members.filter(function (r) { return +r.fig.amount > 0; }).map(thin))), el('div', '', [el('h3', '', 'Where')].concat(P.whose.countries.filter(function (r) { return +r.fig.amount > 0; }).map(thin)))]), el('h3', '', 'Largest'), el('div', '', P.largest.rows.slice(0, 3).map(function (r) { return row(r); })));
		} else n.append(el('h3', '', 'Whose it is'), el('div', '', all.whose.members.map(person)), el('h3', '', 'Where it is'), el('div', '', all.whose.countries.map(person)));
		K.play(n, [{ opacity: 0.001, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], 260);
	}
	function row(r, pic) { var f = W.find(r.id), g = f && f.g; return el('button', 'r-row' + (pic ? ' pic' : ''), [pic && g ? el('span', 'mk tile i-k ' + W.tone(g.id), U.tagArt(f.r.tags.liquidity), { 'aria-hidden': 'true' }) : null, el('span', 'nm', r.name), el('span', 'am', U.fig(r.fig)), el('span', 'no', r.note), pic && g ? el('span', 'al', g.name) : null], { type: 'button', 'data-rec': r.id, go: function () { light(r.id); } }); }
	/* a record pressed: its piece stands up out of its quarter */
	function light(id) { var f = W.find(id); if (!f) return; if (U.open()) U.shut(); if (pick !== 'kind:' + f.g.id) choose('kind:' + f.g.id); V.lit = { q: f.q, k: f.k }; var z = {}; z['n' + f.q] = 0; V.go(z, 0); z = {}; z['n' + f.q] = 1; V.go(z, 460, E.spring, 200); tone(); var r = scene.getBoundingClientRect(); if (r.bottom < 120 && K.scroller) K.scroller.scrollTo({ top: 0, behavior: K.reduced() ? 'auto' : 'smooth' }); U.say(f.r.name + ', ' + U.fig(f.r.fig) + ', stands up on the island'); }
	function tone() { var k = pick.indexOf('kind:') === 0 ? pick.slice(5) : null, part = pick !== 'all' && !k, lit = V.lit; V.tone(function (q, r, f) { if (part) return f && f.tone ? 0 : -1; if (k && V.Q[q] && V.Q[q].id !== k) return -1; if (lit && k && q === lit.q && r >= 0 && r !== lit.k && f.s !== 'ig') return -1; return 0; }); }
	function choose(id, from) {
		var was = pick; pick = id; var kind = id.indexOf('kind:') === 0, i = -1, to = {}; V.lit = null; V.Q.forEach(function (q) { if (kind && q.id === id.slice(5)) i = q.i; }); V.Q.forEach(function (q) { to['l' + q.i] = q.i === i ? 0.42 : 0; }); V.go(to, 520, E.spring);
		if (!kind && id !== 'all') { var P = picks[id]; V.part(V.Q.map(function (q) { var x = P.own.kinds.filter(function (y) { return y.id === 'kind:' + q.id; })[0], y = picks.all.own.kinds.filter(function (y) { return y.id === 'kind:' + q.id; })[0]; return U.hidden ? 0 : x && y && +y.fig.amount ? +x.fig.amount / +y.fig.amount : 0; })); } else if (was !== 'all' && was.indexOf('kind:')) V.part(null);
		if (kind && above) { above = false; look.setAttribute('aria-pressed', 'false'); } tone(); names(); panel(); V.go({ low: !kind && id !== 'all' ? 1 : 0 }, 520, E.out); frame(id === was ? 0 : 760, i); flags.forEach(function (f) { f.el.classList.toggle('is-on', f.i === i); f.el.setAttribute('aria-pressed', f.i === i); });
		if (!wide && id !== 'all' && K.scroller && !quiet) { W.toView(scene); } var P1 = picks[id]; U.say(id === 'all' ? 'The whole island' : kind ? W.kind(id.slice(5)).name + ', ' + U.fig(W.kind(id.slice(5)).total) : P1.own.title + ', ' + U.fig(P1.own.fig)); if (from) from.focus({ preventScroll: true });
	}
	function names() { var P = picks[pick.indexOf('kind:') === 0 ? 'all' : pick]; flags.forEach(function (f) { var x = P.own.kinds.filter(function (y) { return y.id === 'kind:' + f.id; })[0]; U.put(f.b, x ? U.fig(x.fig) : '£0'); f.el.classList.toggle('nil', !x || !+x.fig.amount); f.el.setAttribute('aria-label', W.kind(f.id).name + ', ' + U.plain(x ? U.fig(x.fig) : '£0')); }); measure(); }
	document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !U.open() && (pick !== 'all' || above)) { var f = flags.filter(function (x) { return pick === 'kind:' + x.id; })[0]; if (above) { above = false; look.setAttribute('aria-pressed', 'false'); } choose('all', f && f.el); frame(700); } });

	/* ---- what is left on each loan: the stone, block by block ---- */
	function owing() { U.sheet('What is left on each loan', loans.map(function (l) { var x = left(l, month), off = month >= l.atMonth; return el('div', 'r-row', [el('span', 'nm', l.name), el('span', 'am', off ? 'Paid off' : U.fig({ amount: x, currency: 'GBP' })), el('span', 'no', l.payment ? U.fig(l.payment) : l.stays), el('span', 'al', l.ends)]); }).concat(el('div', 'u-head', [el('span', 'mp-sub', H.line.clearText), U.link('Debts')])), { tone: null, big: U.fig(months[month].owed), sub: month ? 'left to pay by ' + months[month].label + ', if every payment is made' : 'left to pay today' }); }

	/* ---- what pays out next ---- */
	var leaves = [], open = null;
	function paying() {
		var n = $('pay'), P = H.payouts, t = P.together || [], more = H.total.stats[2], end = H.total.stats[1]; U.empty(n); leaves = pays.map(function (y) {
			var d = y.day.split(' '), s = y.story, far = d[2] !== '2026', b = el('button', 'y-leaf i-k ' + W.tone('deposits'), [el('span', 'y-side y-front', [el('span', 'y-day', [el('span', '', d[1] + (far ? ' ' + d[2] : '')), el('b', '', d[0])]), el('span', 'y-tx', [el('span', 'pl', y.place), el('span', 'mp-ink2', y.what + ' · ' + y.whose)]), el('span', 'y-am', [el('b', '', U.fig(y.gets)), el('span', '', y.wait)])]),
				el('span', 'y-side y-back', s.put ? [el('span', 'y-sum', [el('span', '', ['Put in', el('b', '', U.fig(s.put))]), el('span', '', ['earns', el('b', '', U.fig(s.earned))]), el('span', '', ['and pays', el('b', '', U.fig(y.gets))])]), el('span', 'y-split', [el('i', '', null, { css: 'flex:' + (U.hidden ? 1 : +s.put.amount) }), el('i', 'e', null, { css: 'flex:' + (U.hidden ? 1 : +s.earned.amount) })], { 'aria-hidden': 'true' }), el('span', 'y-ln', (s.rate ? s.rate + ' a year. ' : '') + 'Opened ' + s.opened + ', pays ' + y.day + '.')] : [el('span', 'y-sum', el('span', '', ['Pays', el('b', '', U.fig(y.gets))])), el('span', 'y-ln', (s.says ? s.says + ' ' : '') + (s.rate ? s.rate + ' a year. ' : '') + (s.opened ? 'Opened ' + s.opened + ', pays ' + y.day + '.' : ''))])], { type: 'button', 'aria-expanded': 'false', 'data-pay': y.id, go: function () { flip(y); } });
			return { y: y, el: b };
		});
		if (!pays.length) { n.append(el('div', 'u-head', el('h2', 'mp-hl', 'Paying out next', { id: 'h-p' })), el('p', 'mp-sub mp-ink2', 'No deposit has a date to pay on.')); return; }
		n.append(el('div', 'u-head', [el('h2', 'mp-hl', 'Paying out next', { id: 'h-p' }), U.link('Deposits', W.href('assets', 'kind=deposits'))]), el('p', 'y-say', [el('b', '', U.fig(P.total)), el('span', 'mp-sub mp-ink2', 'from the next ' + pays.length + ' deposits')]), el('div', 'y-bar', pays.map(function (y) { return el('i', '', null, { css: 'flex:' + (U.hidden ? 1 : y.share) }); }), { 'aria-hidden': 'true' }), el('div', 'y-leaves', leaves.map(function (l) { return l.el; })),
			el('div', 'y-to mp-foot', t.filter(function (x) { return pays.some(function (y) { return y.on === x.on; }); }).map(function (x) { var c = pays.filter(function (y) { return y.on === x.on; }); return el('span', '', c.length + ' pay on ' + c[0].day + ': ' + U.fig(x.gets) + ' together, ' + U.fig(x.story.earned) + ' of it earned.'); }).concat([el('span', '', [more.label + ' ' + more.note, U.lit(more.change), 'which makes ' + U.fig(end.fig) + ', ' + end.note + '.'])])));
	}
	function flip(y) { var on = open === y.id ? null : y.id; open = on; leaves.forEach(function (l, i) { var x = l.y.id === on; l.el.classList.toggle('over', x); l.el.setAttribute('aria-expanded', x); l.el.closest('.h-pay').querySelectorAll('.y-bar i')[i].classList.toggle('is-on', x); }); if (on) { go(y.atMonth, 620); U.say(y.name + ' pays ' + U.fig(y.gets) + ' on ' + y.day + (y.story.put ? ': ' + U.fig(y.story.put) + ' put in, ' + U.fig(y.story.earned) + ' earned.' : '. ' + (y.story.says || ''))); } }
	function leavesAt() { leaves.forEach(function (l) { l.el.classList.toggle('gone', month >= l.y.atMonth); }); }
	function largest() { var L = picks.all.largest; U.empty($('large')).append(el('div', 'u-head', [el('h2', 'mp-hl', L.title, { id: 'h-l' }), U.link('Assets', W.href('assets'))]), el('div', '', L.rows.slice(0, wide ? 99 : 3).map(function (r) { return row(r, true); })), wide || L.rows.length < 4 ? el('span') : U.more('The ' + L.rows.length + ' largest', function () { U.sheet(L.title, L.rows.map(function (r) { return row(r, true); })); })); }

	/* ---- where the eye stands ---- */
	function measure() { flags.forEach(function (f) { f.w = f.el.offsetWidth; f.h = f.el.offsetHeight; }); [ours, owes].forEach(function (g) { g.W = g.offsetWidth; g.H = g.offsetHeight; }); V.wake(); }
	var pan = function () { }, SZ = { w: 0, h: 0 };
	function frame(ms, i) {
		var w = SZ.w, h = SZ.h, L = wide ? scene.parentNode.querySelector('.h-total').offsetWidth + 28 : 0, R = w - L, kind = pick.indexOf('kind:') === 0, to; if (kind && i == null) V.Q.forEach(function (q) { if (q.id === pick.slice(5)) i = q.i; });
		box = wide ? [L + 4, 10, w - 10, h] : [6, 6, w - 6, h]; var part = !kind && pick !== 'all'; focus.on = above || kind || part; V.pre(p);
		if (above) to = { S: Math.min(R * 0.9 / 10.6, h * 0.8 / 7), ph: 1.5, tx: 0, ty: p.Y, tz: 0, cx: L + R / 2, cy: h * (wide ? 0.5 : 0.48), yaw: W.round(p.yaw, 0) };
		else if (kind) { var q = V.Q[i]; to = { S: wide ? Math.min(R * 0.96 / 10.4, h * 0.11) : Math.min(w * 1.12 / 10.4, h * 0.1), ph: 0.6, tx: 0, ty: p.Y, tz: 0, cx: L + R / 2, cy: h * (wide ? 0.5 : 0.5), yaw: W.round(p.yaw, q.face * 0.86) }; }
		else if (part) to = { S: wide ? Math.min(R * 0.86 / 10.4, h * 0.095) : Math.min(w * 0.97 / 10.4, h * 0.1), ph: 0.98, tx: 0, ty: p.Y, tz: 0, cx: L + R / 2, cy: h * 0.54, yaw: W.round(p.yaw, 0) };
		else to = { S: wide ? Math.min(R * 0.76 / 10.4, h * 0.0815) : Math.min(w * 0.95 / 10.4, h * 0.079), ph: 0.47, tx: 0, ty: 0, tz: 0, cx: L + R * (wide ? 0.47 : 0.5), cy: h - (wide ? 74 : 58) };
		V.go(to, ms || 0, E.io); scene.classList.toggle('near', focus.on); turn.say();
	}
	V.on.push(function () {
		var up = above ? 0 : wide ? 34 : 22; flags.forEach(function (f) { f.up = above ? -f.h / 2 : V.Q[f.i].id === 'property' ? 12 : up; f.off = false; }); W.plates(V, flags, box, { poles: !above, avoid: wide ? [[SZ.w - 250, 0, 250, 62]] : [] }); scene.classList.toggle('flatlook', above);
		U.put(fgO, U.fig({ amount: Math.round(p.net), currency: 'GBP' })); U.put(fgW, U.fig({ amount: Math.round(p.owed), currency: 'GBP' }));
		var k = V.eye([0, p.Y - 2.04, 0]), s = V.eye([0, TOP, 0]), hide = focus.on; ours.style.visibility = owes.style.visibility = hide ? 'hidden' : ''; rule.style.visibility = t0.style.visibility = t1.style.visibility = hide || U.hidden ? 'hidden' : '';
		var gx = wide ? k[0] - 40 : k[0] - 14, m = (k[1] + s[1]) / 2, oy = W.clamp(m - ours.H / 2, 8, SZ.h - ours.H - 8); ours.style.transform = wide ? 'translate(' + gx.toFixed(1) + 'px,' + oy.toFixed(1) + 'px) translateX(-100%)' : 'translate(6px,' + oy.toFixed(1) + 'px)'; rule.style.transform = 'translate(' + gx.toFixed(1) + 'px,' + k[1].toFixed(1) + 'px) scaleY(' + ((s[1] - k[1]) / 100).toFixed(4) + ')'; t0.style.transform = 'translate(' + (gx - 5).toFixed(1) + 'px,' + k[1].toFixed(1) + 'px)'; t1.style.transform = 'translate(' + (gx - 5).toFixed(1) + 'px,' + (s[1] - 1).toFixed(1) + 'px)';
		var e = V.pile ? V.eye([V.pile[2], TOP, V.pile[3] * 0.4]) : s, wx = wide ? Math.min(e[0] + 20, SZ.w - owes.W - 10) : SZ.w - owes.W - 6, wy = wide ? Math.min(SZ.h - owes.H - 12, e[1] - owes.H * 0.55) : oy; owes.style.transform = 'translate(' + wx.toFixed(1) + 'px,' + wy.toFixed(1) + 'px)'; p.drift = p.net / total - 0.73; pan(p);
	});
	function arrive() { if (K.reduced() || V.flat || !V.gl) return; p.net = net(month) * 0.3; V.go({ net: net(month) }, 900, E.out); }
	build(); panel(); paying(); largest(); gauge(0); names();
	W.size(scene, function (w, h) { SZ.w = w; SZ.h = h; var was = wide; wide = w > 740; if (was !== wide) largest(); pan = W.sky($('air'), w, h + 70, wide ? [[1, 0.36, 0.1, 0.1, 0.4], [2, 0.93, 0.5, 0.09, 0.5], [0, 0.35, 0.47, 0.13, 0.9], [2, 0.5, 0.03, 0.07, 0.3], [0, 0.84, 0.2, 0.17, 1]] : [[1, -0.05, 0.24, 0.3, 0.6], [2, 0.76, 0.1, 0.22, 0.4], [0, 0.72, 0.4, 0.36, 1]]); tools.style.cssText = wide ? 'right:14px;top:14px' : 'right:8px;bottom:8px'; measure(); frame(V.moving() ? 700 : 0); V.fit(w, h); V.draw(); });
	V.load(function () { if (!V.flat) arrive(); });
	if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);
	U.eye(function () { money(); key(); build(); names(); panel(); paying(); largest(); gauge(month); quiet = true; choose('all'); quiet = false; go(month, 0); V.tone(null); });
	K.onPlay(function () { V.stop(); if (pick !== 'all') choose('all'); above = false; look.setAttribute('aria-pressed', 'false'); go(0, 0); frame(0); arrive(); });
	window.V = V;
})();
