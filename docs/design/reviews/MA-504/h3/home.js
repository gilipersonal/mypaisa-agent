/* MA-504, h3, A living front page: what the page does. The months, the bar, the six tiles and what each grows into. */
(function () {
	'use strict';
	var U = window.U, F = window.F, el = U.el, D = K.data, p = D.page, $ = U.host, wall = $('wall'), bar = $('bar'), root = document.documentElement, PO = p.payouts;
	if (location.hash.indexOf('clear') > 0) { p.loans = []; p.months.forEach(function (m) { m.owed.amount = '0'; m.net.amount = p.total.figs[0].fig.amount; m.oursPct = '100%'; m.owedPct = '0%'; m.netChange = m.owedChange = null; }); }
	/* #over: a household that owes more than it owns, to see that the bar still tells it */
	if (location.hash.indexOf('over') > 0) { var has = +p.total.figs[0].fig.amount; p.loans.forEach(function (l) { l.left.forEach(function (f) { f.fig.amount = String(Math.round(+f.fig.amount * 4.5)); }); }); p.months.forEach(function (m) { var o = Math.round(+m.owed.amount * 4.5); m.owed.amount = String(o); m.net.amount = String(has - o); m.oursPct = Math.max(0, Math.round((1 - o / has) * 100)) + '%'; m.owedPct = Math.round(o / has * 100) + '%'; }); }
	var M = p.months, N = M.length - 1, T = +p.total.figs[0].fig.amount, CUR = p.total.figs[0].fig.currency, whole = Math.max(T, +M[0].owed.amount), free = +M[0].owed.amount <= 0;
	var at = 0, pick = 'all', pay = 0, tiles = {}, x = 0, want = 0, raf = 0, W = 1, night = false, ends = [], order = ['assets', 'debts', 'payouts', 'ready', 'whose', 'largest'];
	function money(n) { return { amount: String(Math.round(n)), currency: CUR }; }
	function owed(i) { return +M[i].owed.amount; }
	function one(id) { return p.picks.filter(function (q) { return q.id === id; })[0]; }
	function stat(id) { return p.total.stats.filter(function (s) { return s.id === id; })[0]; }
	function own(name) { return name + '\u2019s'; }
	function label(id) { var w = p.picks[0].whose, r = w.members.concat(w.countries).filter(function (m) { return m.id === id; })[0]; return r ? r.label : ''; }
	function brief(t) { return t === 'United Kingdom' ? 'UK' : t; }

	/* the months a loan ends, and the words for it */
	p.loans.forEach(function (l) { var e = ends.filter(function (q) { return q.at === l.atMonth; })[0]; if (!e) ends.push((e = { at: l.atMonth, when: l.endLabel, names: [] })); e.names.push(l.short); }); ends.sort(function (a, b) { return a.at - b.at; });
	/* what is still to pay out: the page's own first few, then the days after them, from Assets' list */
	var DUE = PO.items.map(function (i) { return { at: i.atMonth, gets: i.gets, whose: i.whose, day: i.day, wait: i.wait, n: 1, on: i.on }; }), MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], base = (function () { var q = (M[1] ? M[1].label : 'Jan 2027').split(' '); return +q[1] * 12 + MON.indexOf(q[0]); })();
	((K.all.assets.summary.maturing || {}).rows || []).forEach(function (w) { if (PO.items.some(function (i) { return i.id === w.id; })) return; var q = /(\d{1,2}) ([A-Z][a-z]{2})/.exec(w.note || ''), f = w.sub || w.fig, who = String(w.note).split(' \u00b7 ')[1] || ''; if (q) DUE.push({ at: +w.under * 12 + MON.indexOf(q[2]) - base + 1 , gets: f && f.currency === CUR ? f : null, own: f, sub: w.subText || '', whose: who, day: q[1] + ' ' + q[2] + ' ' + w.under, n: 1 }); });
	/* one leaf is one day: what comes on it is one sum */
	DUE = DUE.sort(function (a, b) { return a.at - b.at || parseInt(a.day, 10) - parseInt(b.day, 10); }).reduce(function (out, d) { var l = out[out.length - 1]; if (l && l.day === d.day) { l.gets = l.gets && d.gets ? money(+l.gets.amount + +d.gets.amount) : null; l.n++; if (l.whose !== d.whose) l.whose = 'all of us'; } else out.push(d); return out; }, []);
	function paid(v) { return DUE.filter(function (d) { return d.at <= v; }); }
	function name(e) { return e.names.length > 1 ? e.names.length + ' loans' : e.names[0]; }
	function after(v) { return ends.filter(function (e) { return e.at > v; })[0]; }
	function upTo(v) { return p.loans.filter(function (l) { return l.atMonth > v; }).length; }
	function said(v) { var e = ends.filter(function (q) { return q.at === v; })[0]; if (v === N && !owed(N)) return 'Everything is paid off'; if (e) return name(e) + (e.names.length > 1 ? ' are' : ' is') + ' paid off'; if (!v) return free ? 'Nothing is owed' : 'All ours in ' + M[N].label; var n = upTo(v); return n + (n === 1 ? ' loan' : ' loans') + ' left'; }

	/* where the seam stands: ours as a share of the whole, true from zero. With amounts hidden it tells the month and nothing else */
	function share(i) { return U.hidden ? 0.5 + 0.5 * i / N : Math.max(0, T - owed(i)) / whole; }
	function paint() {
		var r = whole > T ? Math.min(W, x + (U.hidden ? W : owed(at) / whole * W)) : W; if (r > W - 1) r = W;
		$('owed').style.clipPath = 'inset(0 ' + (W - r) + 'px 0 ' + Math.min(W, x) + 'px)'; $('ours').style.clipPath = whole > T ? 'inset(0 ' + (W - x) + 'px 0 0)' : 'none'; $('grip').style.transform = 'translateX(' + Math.max(whole > T ? 12 : 0, Math.min(x, W - 12)) + 'px)'; seat();
	}
	/* the words stand in their own half while there is room, and step over the seam when there is not */
	var wide = { ours: 0, bare: 0, owed: 0, out: 0 };
	function seat() {
		var a = $('w-ours'), b = $('w-owed'), gap = W < 600 ? 14 : 22, by = W < 600 ? 17 : 24, g = Math.max(x, 12), left = x - by - gap, oursIn = left >= wide.bare, inOwn = W - x - by - (W < 600 ? 5 : gap) >= wide.owed, tight, ours, to, on;
		if (oursIn) { tight = left < wide.ours || (!inOwn && left < wide.ours + 20 + wide.out); ours = tight ? wide.bare : wide.ours; to = inOwn ? x + by : x - by - 6 - wide.out; on = owed(at) > 0 && (inOwn || left >= ours + 20 + wide.out); }
		/* hardly anything is ours yet: both stand on what is owed, side by side */
		else { tight = W - g - by - gap < wide.ours + 22 + wide.owed; ours = tight ? wide.bare : wide.ours; to = g + by + ours + 22; on = W - to - 6 >= wide.owed; inOwn = true; }
		a.classList.toggle('tight', tight); a.classList.toggle('on-navy', !oursIn); a.style.transform = 'translateX(' + (oursIn ? gap : g + by) + 'px)'; b.classList.toggle('on-navy', inOwn); b.style.transform = 'translateX(' + to + 'px)'; b.classList.toggle('off', !on);
	}
	function glide(quick) {
		want = share(at) * W; if (K.reduced() || quick === true) { cancelAnimationFrame(raf); raf = 0; x = want; paint(); return; } if (raf) return; var last = performance.now(), v = 0;
		(function step(t) { var dt = Math.min(0.034, Math.max(0.001, (t - last) / 1000)), k = held ? 1500 : 320; last = t; v += ((want - x) * k - v * 2 * Math.sqrt(k) * (held ? 1 : 0.78)) * dt; x += v * dt; if (Math.abs(want - x) < 0.25 && Math.abs(v) < 6) { x = want; raf = 0; paint(); return; } paint(); raf = requestAnimationFrame(step); })(last);
	}
	function words(still) {
		bar.classList.toggle('quiet', !!still); var m = M[at], a = U.empty($('w-ours')), b = U.empty($('w-owed')), small = W < 600, all = at === N && !owed(N) && !free, pct = function (t) { return U.hidden ? '' : ' ' + t; };
		a.appendChild(el('span', 'l', free ? 'All of it is ours' : all ? 'All of it is ours' : +m.net.amount < 0 ? 'Ours, below zero' : 'Ours' + pct(m.oursPct))); a.appendChild(el('span', 'f', [el('span', '', U.fig(m.net)), m.netChange && !U.hidden ? U.lit(m.netChange, small ? '' : m.netChange.words) : null]));
		/* what is owed says as much as there is room for: its share and its whole figure, then a short one, then the figure alone */
		var l = b.appendChild(el('span', 'l', 'Owed' + pct(m.owedPct))), f = b.appendChild(el('span', 'f', [el('span', '', U.fig(m.owed)), m.owedChange && !small && !U.hidden ? U.lit(m.owedChange, '') : null])), room = W - share(at) * W - (small ? 22 : 46);
		a.classList.remove('tight'); wide.ours = a.offsetWidth; a.classList.add('tight'); wide.bare = a.offsetWidth; b.classList.remove('on-navy', 'tight', 'k'); wide.out = b.offsetWidth; b.classList.add('on-navy'); wide.owed = b.offsetWidth;
		if (room < wide.owed) { b.classList.add('tight'); wide.owed = b.offsetWidth; b.classList.remove('on-navy'); wide.out = b.offsetWidth; b.classList.add('on-navy'); }
		/* on a phone it is always the short one, in one size, so it does not jump as the months go by */
		if (small && !U.hidden && owed(at) > 0) { b.classList.remove('tight'); b.classList.add('k'); U.put(f, U.k(m.owed)); U.put(l, 'Owed'); wide.owed = b.offsetWidth; b.classList.remove('on-navy'); wide.out = b.offsetWidth; b.classList.add('on-navy'); }
		var s = $('slide'); s.setAttribute('aria-valuemin', 0); s.setAttribute('aria-valuemax', N); s.setAttribute('aria-valuenow', at); s.setAttribute('aria-valuetext', m.label + ': ours ' + U.plain(U.fig(m.net)) + ', owed ' + U.plain(U.fig(m.owed)) + '. ' + said(at)); if (free) s.setAttribute('aria-disabled', 'true'); $('grip').hidden = free; $('grip').style.display = free ? 'none' : '';
	}
	function when() {
		var w = $('when'), e = after(at), f = w.contains(document.activeElement) ? document.activeElement.className : ''; U.empty(w); w.appendChild(el('p', 'now', [el('b', '', M[at].label), el('span', '', said(at))]));
		if (at) w.appendChild(el('button', 'bt back', [U.icon('ccw', 's'), W < 600 ? null : 'Today'], { type: 'button', 'aria-label': 'Back to today', go: function () { go(0, 900); } }));
		if (e) w.appendChild(el('button', 'bt nx', [el('span', 'nn', name(e) + ', '), e.when, U.icon('right', 's')], { type: 'button', 'aria-label': 'Go to ' + e.when + ', when ' + name(e) + (e.names.length > 1 ? ' are' : ' is') + ' paid off', go: function () { go(e.at, 700); } }));
		if (f) { var n = K.$('.' + f.split(' ').pop(), w) || K.$('.bt', w); if (n) n.focus({ preventScroll: true }); }
	}
	/* a loan that ends breaks off the bar, a piece as wide as what it took off, and falls */
	function off(e) {
		var n = $('gone'); if (K.reduced()) return; var a = share(e.at - 1) * W, w = Math.max(9, share(e.at) * W - a); n.hidden = false; n.style.width = w + 'px'; n.style.left = Math.min(W - w, a) + 'px'; n.getAnimations().forEach(function (q) { q.cancel(); });
		K.play(n, [{ transform: 'none', opacity: 1 }, { transform: 'translateY(-16px) rotate(4deg)', opacity: 1, offset: 0.22, easing: 'cubic-bezier(0.5, 0, 0.9, 0.6)' }, { transform: 'translate(14px, 190px) rotate(38deg)', opacity: 0 }], 820, { easing: 'cubic-bezier(0.2, 0.8, 0.4, 1)' }).then(function () { n.hidden = true; });
		K.play($('grip').firstChild, [{ scale: '1' }, { scale: '1.3 0.9' }, { scale: '1' }], 320, { easing: K.ease.snappy });
	}
	function go(v, ms, leaves) {
		v = Math.max(0, Math.min(N, Math.round(v))); if (v === at || free) return; var was = at; at = v; if (pick !== 'all') choose('all');
		words(!(ms > 300)); when(); glide(); var past = ends.filter(function (e) { return e.at > was && e.at <= v; }); if (past.length) off(past[past.length - 1]);
		var more = (leaves == null ? paid(at).length : leaves) - pay; pay += more; order.forEach(function (n) { if (n !== 'payouts') tiles[n].pic.month(at, ms || 0); }); torn(ms || 0); say('debts'); say('payouts'); say('largest'); if (more > 0 && ms > 300) { money_(); } else say('ready'); clearTimeout(go.t); go.t = setTimeout(function () { U.say(M[at].label + ': ' + said(at)); }, 600);
	}

	function torn(ms) { var c = tiles.payouts.pic; if (c.torn) c.torn(pay, ms); else c.month(at, ms); }

	/* the bar under a finger: pressed on what is owed it goes there, dragged it goes along with the finger, one to one */
	var held = null, sl = $('slide');
	function near(s) { var lo = 0, hi = N; while (lo < hi) { var m = (lo + hi) >> 1; if (share(m) < s) lo = m + 1; else hi = m; } return lo && s - share(lo - 1) < share(lo) - s ? lo - 1 : lo; }
	sl.addEventListener('pointerdown', function (e) { if (free || e.button) return; held = { id: e.pointerId, x: e.clientX, from: share(at), moved: false }; sl.setPointerCapture(e.pointerId); bar.classList.add('held'); });
	sl.addEventListener('pointermove', function (e) { if (!held || held.id !== e.pointerId) return; var dx = e.clientX - held.x; if (!held.moved && Math.abs(dx) < 4) return; held.moved = true; go(near(Math.max(share(0), Math.min(1, held.from + dx / W))), 0); });
	function let_(e) { if (!held || held.id !== e.pointerId) return; var h = held; held = null; bar.classList.remove('held'); if (!h.moved && e.type === 'pointerup') { var s = (e.clientX - bar.getBoundingClientRect().left) / W; if (s >= share(0)) go(near(s), 700); else go(0, 700); } glide(); }
	sl.addEventListener('pointerup', let_); sl.addEventListener('pointercancel', let_);
	sl.addEventListener('keydown', function (e) { var k = e.key, v = k === 'ArrowRight' || k === 'ArrowUp' ? at + 1 : k === 'ArrowLeft' || k === 'ArrowDown' ? at - 1 : k === 'PageUp' ? at + 12 : k === 'PageDown' ? at - 12 : k === 'Home' ? 0 : k === 'End' ? N : null; if (v === null) return; e.preventDefault(); go(v, e.repeat ? 0 : 260); });

	/* the words on each tile */
	function plate(t, id, top, fig, go_, on) { var b = el('button', 'pl', el('span', '', [top, el('b', '', fig)]), { type: 'button', 'data-part': id, 'aria-pressed': on == null ? null : String(on), go: go_ }); t.node.appendChild(b); t.plates.push({ id: id, node: b }); }
	function head(t, title) { return el('h3', '', [title, U.icon('right', 's')]); }
	function say(n) {
		var t = tiles[n]; if (!t) return; var q = one(pick), w = U.empty(t.words), m = M[at], who = label(pick), it = DUE[pay], house = pick === 'all' || t.node.clientWidth < (n === 'debts' ? 300 : 240) ? '' : ' \u00b7 household', f = null;
		if (n === 'assets') { w.appendChild(head(t, pick === 'all' || W < 600 ? 'Assets' : pick.indexOf('member') ? 'Assets in ' + (who === 'India' ? who : 'the UK') : own(who) + ' assets')); }
		else if (n === 'debts') {
			var on = p.loans.filter(function (l) { return l.payment && l.atMonth > at; }), mth = on.reduce(function (s, l) { return s + +l.payment.amount; }, 0), left = upTo(at); w.appendChild(head(t, 'Debts' + (at ? ' in ' + M[at].label : house))); if (free || !left) { w.appendChild(el('p', 'fg', 'Paid off')); w.appendChild(el('p', '', free ? 'Nothing is owed' : 'Everything, by ' + M[N].label)); }
			else { if (mth) w.appendChild(el('p', 'fg', [U.fig(money(mth)), el('small', '', ' a month')])); w.appendChild(el('p', '', pick !== 'all' && !house ? 'the household\u2019s loans' : !mth ? left + (left === 1 ? ' loan left' : ' loans left') : left === 1 ? 'on the last loan' : on.length === left ? 'on ' + left + ' loans' : 'on ' + on.length + ' of ' + left + ' loans')); } }
		else if (n === 'payouts') { w.appendChild(head(t, 'Paying out' + house)); if (it) { w.appendChild(el('p', 'fg', it.gets ? U.fig(it.gets) : it.own ? U.fig(it.own) : 'Not on record')); w.appendChild(el('p', '', (!it.gets && it.sub ? it.sub + ', ' : '') + 'to ' + it.whose + (it.wait && !at ? ', ' + it.wait : ''))); } else w.appendChild(el('p', 'fg', DUE.length ? 'All paid out' : 'Nothing due')); leaf(t); }
		else if (n === 'ready') { var r = stat('ready'), c = stat('to_come'); w.appendChild(head(t, r.label + house)); w.appendChild(el('p', 'fg', U.fig(r.fig))); if (pay) come(t); else w.appendChild(el('p', '', pick !== 'all' && !house ? 'the household\u2019s' : r.note)); f = U.empty(t.under); f.appendChild(el('p', '', c.label)); f.appendChild(el('p', 'more', U.hidden ? U.fig(c.fig) : '+' + U.fig(c.fig))); f.appendChild(el('p', '', c.change ? c.change.words : c.note)); }
		else if (n === 'whose') { w.appendChild(el('h3', '', 'Whose and where')); }
		else { var rec = q.largest.rows[0]; w.appendChild(head(t, q.largest.title === 'Largest' ? 'The largest' : q.largest.title)); if (rec) { w.appendChild(el('p', 'fg', U.fig(rec.fig))); w.appendChild(el('p', '', rec.name + (rec.note && pick !== 'all' && rec.note.indexOf('half') + rec.note.indexOf('third') > -2 ? ', ' + rec.note : ''))); var o = oursOf(rec); if (o) w.appendChild(el('p', '', o)); } }
		K.$$('.fg', w).forEach(function (q) { var room = n === 'debts' ? w.clientWidth - 14 : t.node.clientWidth * (n === 'payouts' && t.node.clientWidth > 300 ? 0.5 : 1) - 26, has = q.scrollWidth; if (has > room) q.style.fontSize = Math.max(18, Math.floor(parseFloat(getComputedStyle(q).fontSize) * room / has)) + 'px'; });
		door(t, n); var q2 = pads(t, n), was = t.pads; if (was && t.pic.pad && !t.out && Object.keys(q2).some(function (k) { return Math.abs(q2[k] - was[k]) > 3; })) { t.pads = q2; t.pic.pad(q2); } lay(t);
	}
	/* how much of the largest home is ours: its loan falls month by month */
	function oursOf(r) { var g = null, l = p.loans.filter(function (q) { return q.id === 'mortgage'; })[0]; K.all.assets.groups.forEach(function (k) { k.rows.forEach(function (a) { if (a.id === r.id) g = a; }); }); if (!g || !g.pic || !g.pic.share || !l || U.hidden || pick !== 'all') return ''; var left = at >= l.atMonth ? 0 : g.pic.share * (+l.left[Math.min(at, l.left.length - 1)].fig.amount / +l.left[0].fig.amount); return (left ? Math.round((1 - left) * 100) + '% ' : 'all ') + (at ? 'ours by ' + M[at].label : 'of it is ours'); }
	function door(t, n) { var d = t.door; if (!d) return; d.setAttribute('aria-label', 'Open ' + U.plain([t.words, t.under].filter(Boolean).map(function (w) { return K.$$('h3,p', w).map(function (q) { return q.textContent; }).join(', '); }).join(', '))); }
	/* how much room each kind's name takes, over two lines and on one: the shelf is laid out around them */
	function tags(t) { if (!t.pic.labels) return; var m = new Map(); t.plates.forEach(function (q) { var s = q.node.firstChild, on = q.node.classList.contains('line'), v = {}; q.node.classList.remove('line', 'nil'); v.w = s.offsetWidth; v.h = s.offsetHeight; q.node.classList.add('line'); v.line = s.offsetWidth; q.node.classList.toggle('line', on); m.set(q.id, v); }); t.pic.labels(m); }
	function parts(t, n) {
		t.plates.splice(0).forEach(function (q) { q.node.remove(); }); var q = one(pick);
		if (n === 'assets') q.own.kinds.forEach(function (k) { if (+k.fig.amount) plate(t, k.id, k.label, U.k(k.fig), function () { t.pic.press(k.id); kind(k, this); }); }); if (n === 'assets') tags(t);
		if (n === 'whose') p.picks[0].whose.members.concat(p.picks[0].whose.countries).forEach(function (m) { if (!+m.fig.amount) return; plate(t, m.id, brief(m.label), U.k(m.fig), function (e) { t.pic.press(m.id); choose(pick === m.id ? 'all' : m.id, this); }, pick === m.id); });
	}
	/* the plates at their places on the picture, kept off each other, off the words and inside the tile */
	function lay(t) {
		var w = t.host.clientWidth, h = t.host.clientHeight, top = t.words.offsetTop + t.words.offsetHeight, put = [], kinds = t.node.dataset.tile === 'assets';
		t.plates.forEach(function (q) { var a = t.pic.at(q.id), off = !a || (kinds && a.how && (a.how === 'none' || (a.how === 'up') !== a.up)); q.node.classList.toggle('nil', off); if (off) return; if (kinds) q.node.classList.toggle('line', a.how === 'up' || a.how === 'line'); var bw = q.node.offsetWidth, bh = q.node.offsetHeight; put.push({ n: q.node, w: bw, h: bh, x: Math.max(8, Math.min(w - bw - 8, (a.box ? (a.box[0] + a.box[2]) / 2 : a.x) - bw / 2)), y: a.box[3] }); var l = put[put.length - 1], b = a.box;
			/* on the shelf a name stands in its own compartment, at the head of it, or beside its box on top of the shelf; under people and countries it stands below the floor */
			if (kinds) { l.x = a.how === 'up' ? b[0] - 7 - bw : b[0] + 4; l.y = a.how === 'up' || a.how === 'line' || b[3] - b[1] < bh + 12 ? (b[1] + b[3] - bh) / 2 : b[1] + 4; l.fix = true; } else l.y = Math.min(h - bh - 7, b[3] + 4); });
		put.sort(function (a, b) { return a.x - b.x; });
		for (var turn = 0; turn < 4; turn++) put.forEach(function (a, i) { put.slice(i + 1).forEach(function (b) { if (a.fix || Math.abs(a.y - b.y) >= Math.min(a.h, b.h) - 2) return; var o = a.x + a.w + 4 - b.x; if (o <= 0 || o > a.w + 4) return; var l = Math.min(o / 2, a.x - 8), r = Math.min(o - l, w - 8 - b.w - b.x); a.x -= l; b.x += r; a.x -= Math.min(o - l - r, a.x - 8); }); });
		put.forEach(function (q) { q.n.style.transform = 'translate(' + Math.round(q.x) + 'px,' + Math.round(q.y) + 'px)'; });
		if (t.leaf) { var b = t.pic.at('next'); if (b) { t.leaf.style.cssText = 'transform:translate(' + Math.round(b.box[0]) + 'px,' + Math.round(b.box[1]) + 'px);width:' + Math.max(44, Math.round(b.box[2] - b.box[0])) + 'px;height:' + Math.max(44, Math.round(b.box[3] - b.box[1])) + 'px'; } }
	}
	function pads(t, n) {
		var w = t.host.clientWidth, h = t.host.clientHeight, b = t.words, side = w / h > 1.55 && n !== 'assets' && n !== 'whose' && n !== 'debts', o = { top: 8, right: 10, bottom: 10, left: 10 };
var low = b.offsetTop + b.offsetHeight + 4, u = t.under;
		if (side) { o.left = b.offsetWidth + 4; return o; } o.top = low;
		if (n === 'debts') { o.left = o.right = o.bottom = 0; o.top = 8; o.wordsLeft = b.offsetLeft - 8; t.low = Math.max(t.low || 0, low); o.wordsBottom = t.low; } if (n === 'whose') { o.bottom = 56; o.left = o.right = 6; } if (n === 'assets') { o.top += 8; o.title = b.offsetLeft + b.offsetWidth; }
		/* what is still to come stands at the foot: the wallet takes the larger of the room over it and the room beside it */
		if (u) { var over = h - low - u.offsetHeight, beside = Math.min(h - low, (w - u.offsetWidth) / 1.25); if (over >= beside || over > 60) o.bottom = u.offsetHeight; else { o.left = u.offsetWidth - 6; o.top = low - 8; } o.right = 12; }
		return o;
	}

	/* the calendar: a press tears the leaf off, and its money goes to what is ready to spend, which is where it lands */
	function leaf(t) { var it = DUE[pay]; if (!t.leaf) { t.leaf = el('button', 'leaf', null, { type: 'button', go: turn }); t.node.appendChild(t.leaf); } t.leaf.hidden = !it; if (it) t.leaf.setAttribute('aria-label', 'Turn over ' + it.day + ', when ' + (it.gets ? U.plain(U.fig(it.gets)) : 'a deposit') + ' comes to ' + it.whose); }
	/* what has come in by the month on the bar stands beside what is ready to spend; it is not added to it, since each payout may be renewed */
	function come(t) { var l = DUE.slice(0, pay), sum = l.reduce(function (a, d) { return a + (d.gets ? +d.gets.amount : 0); }, 0), some = l.some(function (d) { return !d.gets; }); t.plus = el('p', 'come', [el('span', '', U.hidden ? 'and more' : '+' + U.fig(money(sum))), (some ? ' or more by ' : ' by ') + M[at].label]); t.words.appendChild(t.plus); }
	/* one press, one leaf: a second day in the same month waits for its own press */
	function turn() { var it = DUE[pay]; if (!it) return; if (it.at > at && !free) { go(it.at, 700, pay + 1); return; } pay++; torn(700); say('payouts'); money_(); U.say(it.day + ', ' + (it.gets ? U.fig(it.gets) : 'a deposit') + ' to ' + it.whose); }
	function money_() {
		var r = tiles.ready, to = K.$('.fg', r.words).getBoundingClientRect(), land = function () { say('ready'); if (r.plus) K.play(r.plus, [{ opacity: 0, transform: 'translateY(8px) scale(0.9)' }, { opacity: 1, transform: 'none' }], 260, { easing: K.ease.snappy }); K.play(K.$('.fg', r.words), [{ scale: '1' }, { scale: '1.07' }, { scale: '1' }], 300); };
		if (K.reduced() || U.open()) { land(); return; } clearTimeout(money_.t); money_.t = setTimeout(land, 640); later(function () { tiles.payouts.pic.give({ x: to.left + to.width / 2, y: to.top + to.height / 2 }, 560); }, 90);
	}

	/* one person or one country: the page is repainted from where it was pressed */
	function choose(id, from) {
		var was = pick, q, m = $('mine'), hh = $('hh'); if (id === was) return; pick = id; q = one(id); if (id !== 'all' && at) { at = 0; pay = 0; words(); when(); glide(true); order.forEach(function (n) { if (n !== 'payouts') tiles[n].pic.month(0, 300); }); torn(300); }
		order.forEach(function (n) { tiles[n].pic.part(id === 'all' ? null : id, 420); }); parts(tiles.assets, 'assets'); parts(tiles.whose, 'whose'); order.forEach(say); if (from && from.dataset) { var again = K.$('[data-part="' + id + '"]', wall) || K.$('[data-part="' + was + '"]', wall); if (again) again.focus({ preventScroll: true }); }
		var b = m.getBoundingClientRect(), s = from && from.getBoundingClientRect ? from.getBoundingClientRect() : null;
		if (id === 'all') { hh.classList.remove('under'); var shut = function () { if (pick === 'all') { m.hidden = true; U.empty(m); } }; if (K.reduced() || m.hidden) shut(); else K.play(m, [{ clipPath: 'inset(0 0 0 0 round 24px)', opacity: 1 }, { clipPath: 'inset(0 0 100% 0 round 24px)', opacity: 1 }], 300, { easing: K.ease.sheet, fill: 'forwards' }).then(function () { shut(); m.getAnimations().forEach(function (a) { a.cancel(); }); }); U.say('The whole household'); return; }
		m.getAnimations().forEach(function (a) { a.cancel(); }); m.hidden = false; U.empty(m); var old = was === 'all' ? T : +one(was).own.fig.amount, sum = el('p', 'sum', U.fig(q.own.fig)), list = (id.indexOf('member') === 0 ? q.whose.countries : q.whose.members).filter(function (c) { return +c.fig.amount; }), me = p.picks[0].whose.members.concat(p.picks[0].whose.countries).filter(function (c) { return c.id === id; })[0];
		m.appendChild(el('div', 'lab', [el('h2', '', q.own.title), el('button', 'bt all', ['Everyone', U.icon('x', 's')], { type: 'button', 'aria-label': 'Back to the whole household', go: function () { choose('all'); } })])); m.appendChild(sum); m.appendChild(el('p', 'of', U.hidden ? q.own.note : me.pct + ' of the household'));
		var bars = el('div', 'split', list.map(function (c) { return el('div', '', [el('span', 'l', brief(c.label) + (U.hidden ? '' : ' ' + c.pct)), el('span', 'f', U.fig(c.fig))], { css: 'flex:' + (U.hidden ? 1 : c.share) + ' 1 0' }); }), { role: 'group', 'aria-label': q.whose.sub }); if (list.length === 1) { bars.className = 'split only'; U.put(bars.firstChild, 'All of it ' + (id.indexOf('member') === 0 ? 'is in ' + (list[0].label === 'India' ? 'India' : 'the UK') : 'is ' + own(brief(list[0].label)))); } m.appendChild(bars); fitSum();
		if (list.length > 1) K.$$('div', bars).forEach(function (d) { var f = K.$('.f', d); var l = K.$('.l', d), c = list[K.$$('div', bars).indexOf(d)], pad = 24, over = function (n) { return n.scrollWidth > d.clientWidth - pad; }; if (over(l)) { d.classList.add('slim'); pad = 18; U.put(l, brief(c.label)); } if (over(f)) U.put(f, U.k(c.fig)); d.classList.toggle('thin', over(l) || over(f)); });
		b = m.getBoundingClientRect(); var px = s ? s.left + s.width / 2 - b.left : b.width / 2, py = s ? s.top + s.height / 2 - b.top : b.height, far = Math.hypot(Math.max(px, b.width - px), Math.max(py, b.height - py)) + 20; if (was === 'all') K.play(m, [{ clipPath: 'circle(' + Math.max(0, Math.hypot(Math.max(0, px - b.width, -px), Math.max(0, py - b.height, -py))) + 'px at ' + px + 'px ' + py + 'px)' }, { clipPath: 'circle(' + far + 'px at ' + px + 'px ' + py + 'px)' }], 520, { easing: K.ease.sheet });
		K.$$('div', bars).forEach(function (d, i) { K.play(d, [{ transform: 'translateX(' + (i ? 30 : -30) + 'px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 380, { delay: 160 + i * 45 }); }); if (!U.hidden) K.roll(sum, old, +q.own.fig.amount, function (n) { return U.fig(money(n)); }, 560);
		later(function () { if (pick !== 'all') hh.classList.add('under'); }, 540); U.say(q.own.title + ', ' + U.fig(q.own.fig)); if (K.scroller && s && b.top < 0) K.scroller.scrollTo({ top: 0, behavior: K.reduced() ? 'auto' : 'smooth' });
	}
	function later(f, ms) { if (K.reduced()) f(); else setTimeout(f, ms); }

	/* a tile grows into what it opens: its picture goes along, and goes back when that is shut */
	function row(o) { var n = el(o.href ? 'a' : o.go ? 'button' : 'div', 'r-row' + (o.of ? ' pic' : '') + (o.cls ? ' ' + o.cls : ''), [o.of && window.Tiles ? el('i', 'mk', window.Tiles.mark(o.of, 40, night)) : null, el('span', 'nm', o.nm), el('span', 'am', o.am || ''), el('span', 'no', o.no || ''), el('span', 'al', o.al || '')], { type: o.go ? 'button' : null, href: o.href, go: o.go, 'aria-pressed': o.on == null ? null : String(o.on) }); return n; }
	function grow(n, title, body, o) {
		var t = tiles[n], box, from = t.node.getBoundingClientRect(), top = el('div', 'g-top'), g = F.ground(n, night), s; o = o || {}; root.style.setProperty('--gf', g); root.style.setProperty('--go', t.ink === 'white' ? 'var(--mp-hero-ink)' : 'var(--mp-hero)');
		s = U.sheet(title, body, { sub: o.sub, field: 'g-' + n, grown: true, top: top, from: t.door, over: function () { if (o.back) o.back(); t.node.insertBefore(t.host, t.node.firstChild); t.out = false; t.node.classList.remove('out'); say(n); t.pads = pads(t, n); t.pic.pad(t.pads); t.pic.fit(); parts(t, n); lay(t); } }); s.node.classList.add('g-wide');
		t.out = true; t.node.classList.add('out'); top.appendChild(t.host); t.pic.pad({ top: 10, right: 14, bottom: 10, left: 14, title: 0, wordsLeft: 0, wordsBottom: 0 }); t.pic.fit(); box = s.node; var R = box.getBoundingClientRect(), now = getComputedStyle(box).transform, mv = now === 'none' ? [0, 0] : [new DOMMatrix(now).e, new DOMMatrix(now).f], k = from.width / R.width; if (now === 'none') now = 'translate(0px,0px)';
		K.play(box, [{ transformOrigin: '0 0', transform: 'translate(' + (from.left - R.left + mv[0]) + 'px,' + (from.top - R.top + mv[1]) + 'px) scale(' + k + ')', clipPath: 'inset(0px 0px ' + Math.max(0, R.height - from.height / k) + 'px 0px round ' + 24 / k + 'px)' }, { transformOrigin: '0 0', transform: now, clipPath: 'inset(0px 0px -300px 0px round 24px)' }], 440, { easing: K.ease.sheet });
		K.$$('.u-body > :not(.g-top)', box).slice(0, 8).forEach(function (q, i) { K.play(q, [{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }], 300, { delay: 120 + i * 35 }); }); var sc = K.$('.sht-scrim', box.parentNode); if (sc) K.play(sc, [{ opacity: 0 }, { opacity: getComputedStyle(sc).opacity }], 300); return s;
	}
	function group(id) { return K.all.assets.groups.filter(function (g) { return 'kind:' + g.id === id; })[0]; }
	function kind(k, from) {
		var q = one(k.id), g = group(k.id), id = k.id.split(':')[1], big = el('p', 'u-big', [el('span', '', U.fig(k.fig))].concat(pick === 'all' && g && g.changes && !U.hidden ? g.changes.map(function (c) { return U.lit(c, c.pct); }) : []));
		U.sheet((pick === 'all' ? '' : pick.indexOf('member') ? '' : own(label(pick)) + ' ') + (pick === 'all' || pick.indexOf('member') ? k.label : k.label.toLowerCase()), [big, el('p', 'nt', U.hidden ? 'at today\u2019s values' : k.pct + ' of ' + (pick === 'all' ? 'what we own' : pick.indexOf('member') ? 'what we own there' : 'what ' + label(pick) + ' owns'))].concat(pick === 'all' ? [el('h4', '', 'The largest')].concat(q.largest.rows.map(function (r) { return row({ nm: r.name, am: U.fig(r.fig), no: r.note, of: r, href: U.href('assets', 'rec-' + r.id) }); })) : []).concat(U.link('Open ' + k.label.toLowerCase(), U.href('assets', 'kind-' + id))), { from: from, tone: k.tone });
	}
	function open(n) {
		if (n === 'assets') { var kinds = one(pick).own.kinds.filter(function (k) { return +k.fig.amount; }); grow(n, pick === 'all' ? 'Assets' : one(pick).own.title, kinds.map(function (k) { var g = group(k.id); return row({ nm: k.label, am: U.fig(k.fig), no: pick === 'all' && g ? g.count + (g.count === 1 ? ' record' : ' records') : '', al: k.pct, of: k, go: function () { kind(k, this); } }); }).concat(U.link('Open all assets', U.href('assets'))), { sub: pick === 'all' ? K.all.assets.head : '' }); }
		if (n === 'debts') { if (free) { grow(n, 'Debts', [el('p', 'nt', 'Nothing is owed. A loan added later falls here, month by month.')]); return; } var v = at, e = p.loans.slice().sort(function (a, b) { return a.atMonth - b.atMonth; });
			grow(n, v ? M[v].label : 'Debts', [el('p', 'u-big', [el('span', '', U.fig(M[v].owed)), M[v].owedChange && !U.hidden ? U.lit(M[v].owedChange) : null])].concat(e.map(function (l) { var done = l.atMonth <= v; return row({ nm: l.short, am: done ? 'Paid off' : U.fig(l.left[Math.min(v, l.left.length - 1)].fig), no: done ? l.endLabel : 'Free in ' + l.endLabel, al: l.payment ? U.fig(l.payment) : '', of: l, cls: done ? 'off' : '', go: function () { loan(l, this); } }); }), U.link('Open all debts', U.href('debts'))), { sub: said(v) }); }
		if (n === 'payouts') { var k = K.all.assets.summary.maturing, seen = {}, five = PO.items.map(function (i) { seen[i.id] = 1; var s = i.story; return row({ nm: i.what + ' \u00b7 ' + i.place, am: U.fig(i.gets), no: i.day + ' to ' + i.whose, al: s.put ? 'earned ' + U.fig(s.earned) : s.rate ? 'at ' + s.rate : '', of: { id: i.id, tone: 'c5' } }); }), rest = k.rows.filter(function (r) { return !seen[r.id]; }), y = '';
			grow(n, 'Paying out', [el('p', 'u-big', U.fig(PO.total)), el('p', 'nt', 'over the next ' + PO.items.length + ', by ' + PO.items[PO.items.length - 1].day)].concat(five, rest.length ? [el('h4', '', 'After that, ' + rest.length + ' more')] : [], rest.map(function (r) { var f = r.sub || r.fig; return row({ nm: r.title, am: f && f.amount ? U.fig(f) : '', no: r.note.split(' \u00b7 ').slice(0, 2).join(' \u00b7 ') + ', ' + r.under, of: { id: r.id, tone: 'c5' } }); }), k.foot ? [el('p', 'nt', k.foot)] : []), { sub: PO.items.length + PO.more + ' deposits and savers' }); }
		if (n === 'largest') { var q = one(pick), rows = q.largest.rows.map(function (r, i) { return row({ nm: r.name, am: U.fig(r.fig), no: r.note, of: r, on: i === 0, go: function () { var me = this; K.$$('.r-row', me.parentNode).forEach(function (z) { z.setAttribute('aria-pressed', String(z === me)); }); tiles.largest.pic.show(r); } }); }); grow(n, q.largest.title === 'Largest' ? 'The ' + rows.length + ' largest' : q.largest.title, rows, { back: function () { if (q.largest.rows[0]) tiles.largest.pic.show(q.largest.rows[0]); } }); }
		if (n === 'ready') { var r = stat('ready'), c = stat('to_come'), z = stat('maturity'), K2 = one('all').own.kinds.filter(function (f) { return f.id === 'kind:cash' || f.id === 'kind:investments'; }); grow(n, r.label, [el('p', 'u-big', U.fig(r.fig))].concat(K2.map(function (f) { return row({ nm: f.label, am: U.fig(f.fig), of: f, go: function () { kind(f, this); } }); }), [el('h4', '', c.label), row({ nm: 'From deposits', am: U.hidden ? U.fig(c.fig) : '+' + U.fig(c.fig), no: c.change ? c.change.words : '', of: { id: 'kind:deposits' } }), row({ nm: 'Total wealth then', am: U.fig(z.fig), no: z.note })]), { sub: r.note }); }
	}
	function loan(l, from) { var r = null; K.all.debts.groups.forEach(function (g) { g.rows.forEach(function (q) { if (q.id === l.id) r = q; }); }); var left = l.atMonth <= at ? null : l.left[Math.min(at, l.left.length - 1)].fig;
		U.sheet(l.short, [el('p', 'u-big', left ? U.fig(left) : 'Paid off'), el('p', 'nt', left ? 'left ' + (at ? 'in ' + M[at].label : 'today') : 'in ' + l.endLabel), row({ nm: 'Each month', am: l.payment ? U.fig({ amount: l.payment.amount, currency: l.payment.currency }) : '', al: l.payment ? '' : l.stays || 'No payment on record' }), row({ nm: 'Paid off', am: l.endLabel }), U.hidden ? null : row({ nm: 'Of what we owe', am: l.part < 0.01 ? 'under 1%' : Math.round(l.part * 100) + '%' }), r ? el('p', 'nt', String(r.note).split(' \u00b7 ').filter(function (q) { return q.indexOf('ends ') && q.indexOf(' a month') < 0; }).join(' \u00b7 ')) : null, U.link('Open this debt', U.href('debts', 'rec-' + l.id))], { from: from }); }
	function curs() { U.sheet(p.total.label, p.total.figs.map(function (f) { return row({ nm: { GBP: 'Pounds', INR: 'Rupees', USD: 'Dollars', EUR: 'Euros' }[f.currency] || f.currency, am: U.fig(f.fig), no: f.rate || 'the page\u2019s currency', al: f.fig.currency === 'INR' ? U.crore(f.fig) : '' }); }).concat(el('p', 'nt', D.rate)), { from: $('cur') }); }

	/* each tile is made once, and made again when the page goes light or dark */
	function make(n) {
		var t = (tiles[n] = { plates: [], node: el('article', 't t-' + n, null, { 'data-tile': n }), host: el('div', 'pic', null, { 'data-drawn': '', 'aria-hidden': 'true' }), words: el('div', 'wd'), under: n === 'ready' ? el('div', 'wd foot-of') : null, leaf: null }), g = F.ground(n, night), down = null;
		t.ink = F.ink(g); t.node.style.setProperty('--g', g); t.node.dataset.ink = t.ink; t.node.appendChild(t.host); t.node.appendChild(t.words); if (t.under) t.node.appendChild(t.under); if (n !== 'whose') t.door = el('button', 'door', null, { type: 'button', go: function () { open(n); } }); if (t.door) t.node.appendChild(t.door); wall.appendChild(t.node);
		t.node.addEventListener('pointerdown', function (e) { down = { x: e.clientX, y: e.clientY, far: false }; if (e.target === t.door) t.node.classList.add('down'); }); t.node.addEventListener('pointermove', function (e) { if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 8) { down.far = true; t.node.classList.remove('down'); } }); ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (w) { t.node.addEventListener(w, function () { t.node.classList.remove('down'); }); });
		t.node.addEventListener('click', function (e) { if (down && down.far && e.detail) { e.stopPropagation(); e.preventDefault(); } down = null; }, true);
	}
	function build() {
		night = root.classList.contains('t-dark'); order.forEach(function (n) { if (tiles[n]) try { tiles[n].pic.free(); } catch (e) { U.empty(tiles[n].host); } }); tiles = {}; U.empty(wall); W = bar.clientWidth; root.style.setProperty('--gw', F.ground('whose', night)); var wi = F.ink(F.ground('whose', night)) === 'white'; root.style.setProperty('--gwo', wi ? 'var(--mp-hero-ink)' : 'var(--mp-hero)'); root.style.setProperty('--gwn', wi ? 'var(--mp-hero)' : 'var(--mp-hero-ink)');
		order.forEach(make); order.forEach(function (n) { tiles[n].pic = { at: function () { return null; }, part: function () {}, month: function () {} }; parts(tiles[n], n); say(n); });
		order.forEach(function (n) { var t = tiles[n]; t.pads = pads(t, n); t.pic = F.tile(n, t.host, { night: night, calm: K.reduced(), flat: K.flat(), hidden: U.hidden, month: at, pad: t.pads, hand: n === 'debts' ? t.node : undefined, items: n === 'payouts' ? PO.items : undefined, data: { owned: T, owed: M.map(function (m) { return +m.owed.amount; }), loans: p.loans.map(function (l) { return { id: l.id, name: l.short, owed: l.left.map(function (f) { return +f.fig.amount; }), ends: l.atMonth }; }), parts: p.picks[0].own.kinds.map(function (k) { return { id: k.id, label: k.label, tone: k.tone, share: k.share }; }), months: M.map(function (m) { return m.label; }) } });
			t.pic.on('ready', function () { lay(t); }); t.pic.on('frame', function () { if (!t.out) lay(t); }); if (n === 'debts') t.pic.on('month', function (v) { go(v && v.month != null ? v.month : v, 0); }); F.follow(t.node, t.pic); if (pick !== 'all') t.pic.part(pick, 0); if (n === 'assets') tags(t); lay(t); });
	}
	function fitSum() { K.$$('.sum').forEach(function (n) { n.style.fontSize = ''; var w = n.parentNode.clientWidth - (n.parentNode === $('hh') ? 0 : 32), f = parseFloat(getComputedStyle(n).fontSize); var col = n.parentNode === $('hh') && W >= 620 ? w - $('when').offsetWidth - 16 : w; var c = el('span', '', n.textContent); var old = n.textContent; if (!old) return; c.style.cssText = 'position:absolute;visibility:hidden;font:inherit;letter-spacing:inherit'; n.appendChild(c); var has = c.offsetWidth; c.remove(); if (has > col) n.style.fontSize = Math.floor(f * col / has) + 'px'; }); }
	function top() { var c = U.empty($('cur')), i = p.total.figs[1]; U.put($('sum'), U.fig(p.total.figs[0].fig)); if (i) { U.words(c, U.crore(i.fig)); c.appendChild(U.icon('right', 's')); c.setAttribute('aria-label', 'In other currencies: ' + U.plain(U.crore(i.fig))); } else c.hidden = true; fitSum(); }
	function ticks() { var b = U.empty($('ticks')); ends.slice(0, -1).forEach(function (e) { b.appendChild(el('i', '', null, { css: 'left:' + share(e.at) * 100 + '%' })); }); }
	function all() { W = bar.clientWidth; top(); ticks(); words(); when(); glide(true); }
	$('cur').addEventListener('click', curs); $('grip').appendChild(el('b', '', U.icon('grip'))); U.put($('foot'), 'Later months are kept at today\u2019s values. ' + D.foot);

	/* the arrival: the two halves of the bar meet, and the wall comes up in reading order */
	function arrive() {
		if (K.reduced()) return; var s = share(at) * W; K.play($('sum'), [{ transform: 'translateY(18px) scale(0.96)', transformOrigin: '0 100%', opacity: 0.35 }, { transform: 'none', transformOrigin: '0 100%', opacity: 1 }], 380, { easing: K.ease.snappy });
		K.play($('ours'), [{ clipPath: 'inset(0 ' + W + 'px 0 0)' }, { clipPath: 'inset(0 ' + (W - s) + 'px 0 0)' }], 420, { easing: K.ease.sheet }); if (!free) { K.play($('owed'), [{ clipPath: 'inset(0 0 0 ' + W + 'px)' }, { clipPath: 'inset(0 0 0 ' + s + 'px)' }], 420, { easing: K.ease.sheet }); K.play($('grip').firstChild, [{ scale: '0.2', opacity: 0 }, { scale: '1.25 0.92', opacity: 1, offset: 0.6 }, { scale: '1', opacity: 1 }], 320, { delay: 360 }); }
		['w-ours', 'w-owed', 'when'].forEach(function (n, i) { K.play($(n), [{ opacity: 0 }, { opacity: 1 }], 200, { delay: 260 + i * 45 }); });
		order.forEach(function (n, i) { var d = 60 + i * 38; K.play(tiles[n].node, [{ transform: 'translateY(34px) scale(0.94)', opacity: 0 }, { transform: 'none', opacity: 1 }], 360, { delay: d, easing: K.ease.snappy }); tiles[n].pic.arrive(d); });
	}
	function none() { U.put($('sum'), U.fig(money(0))); ['cur', 'when', 'bar', 'foot'].forEach(function (n) { $(n).style.display = 'none'; }); U.empty(wall); wall.className = ''; wall.appendChild(el('div', 'nil-t', [el('h3', '', 'Nothing here yet'), el('p', '', 'Tell MyPaisa what you own and what you owe, and this page paints itself: what is ours, what is owed, and the month it is all paid off.')])); }
	if (location.hash.indexOf('none') > 0) { none(); return; }
	all(); build(); var shown = new Promise(function (ok) { requestAnimationFrame(function () { requestAnimationFrame(ok); }); }); shown.then(arrive);
	if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { all(); order.forEach(function (n) { tiles[n].pads = pads(tiles[n], n); tiles[n].pic.pad(tiles[n].pads); lay(tiles[n]); }); });
	K.onPlay(function () { if (pick !== 'all') choose('all'); at = 0; pay = 0; $('mine').hidden = true; $('hh').classList.remove('under'); all(); order.forEach(function (n) { if (n !== 'payouts') tiles[n].pic.month(0, 0); say(n); }); torn(0); shown.then(arrive); });
	U.eye(function () { all(); order.forEach(function (n) { parts(tiles[n], n); say(n); tiles[n].pic.hide(U.hidden); lay(tiles[n]); }); if (pick !== 'all') { var q = pick; pick = 'all'; choose(q); } });
	var dark = night; new MutationObserver(function () { var d = root.classList.contains('t-dark'); if (d !== dark) { dark = d; U.shut(); K.stop(); all(); build(); } }).observe(root, { attributes: true, attributeFilter: ['class'] });
	var size = 0; new ResizeObserver(function () { var w = bar.clientWidth; if (w === size) return; var first = !size; size = w; if (first) return; cancelAnimationFrame(size.t); all(); order.forEach(function (n) { var t = tiles[n]; if (t.out) return; t.pads = pads(t, n); t.pic.pad(t.pads); t.pic.fit(); lay(t); }); }).observe(bar);
	window.H3 = { go: go, choose: choose, open: open, tiles: function () { return tiles; } };
})();
