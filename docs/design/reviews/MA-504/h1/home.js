/* MA-504, h1, The home being paid for: Home. One building is everything we own. The finished part of its front is ours, the part in scaffolding is the lenders', and
   the strip of months under it takes the scaffolding down, loan by loan. Every figure, name and date is K.all.home's, K.all.assets' or K.all.debts'.
   Two sums are added up here and should come from the server: what goes out each month once a loan has ended, and what is ready to spend once a deposit has paid in. */
(function () {
	'use strict';
	var D = K.data, H = D.page, M = H.months, MAX = M.length - 1, el = U.el, sv = U.sv, $ = U.host, stage = $('stage'), rec = document.getElementById('rec'), root = document.documentElement, ALL = H.picks[0], A = K.all.assets, O = K.all.debts.summary;
	var none = /[#-]none/.test(location.hash) || D.empty || !ALL || !(+ALL.own.fig.amount), loans = none ? [] : H.loans, months = loans.length && MAX > 0;
	var month = 0, view = 'all', size = '', W = null, stand = null, bits = {}, tags = new Map(), going = false, lit = null;
	function gbp(n) { return { amount: Math.round(n), currency: 'GBP' }; }
	function pickOf(id) { return H.picks.filter(function (p) { return p.id === id; })[0]; }
	function clamp(a, x, b) { return Math.max(a, Math.min(b, x)); }
	function left(l, m) { var x = l.left[m]; return m >= l.atMonth || !x ? 0 : +x.fig.amount; }
	function kindOf(k) { return k.id.slice(5); }
	/* the cloth each loan is wrapped in: the longest first, so that the mortgage is always the same one */
	var order = loans.slice().sort(function (a, b) { return b.atMonth - a.atMonth || left(b, 0) - left(a, 0); });
	function cloth(l) { return 'w' + (order.indexOf(l) % 9 + 1); }
	var ends = []; order.slice().reverse().forEach(function (l) { var e = ends[ends.length - 1]; if (e && e.v === l.atMonth) e.ids.push(l); else ends.push({ v: l.atMonth, say: l.endLabel, ids: [l] }); });
	function after(v) { return ends.filter(function (e) { return e.v > v; })[0] || null; }
	function names(list, most) { var t = list.map(function (l) { return l.short; }).join(' and '); return list.length > 2 || t.length > (most || 60) ? (list.length > 1 ? list.length + ' loans' : t) : t; }
	/* the building's floors, the ground first */
	var kinds = none ? [] : ALL.own.kinds.filter(function (k) { return +k.fig.amount > 0; });
	var PIC = new Map([['property', 'house'], ['pensions', 'workplace_pension'], ['investments', 'mutual_fund'], ['deposits', 'fixed_deposit'], ['cash', 'savings_account']]);
	var WHAT = new Map(A.summary.chart.switches[0].parts.map(function (p) { return [p.id, p.sub]; }));

	/* ================= the total, and what is ours of it ================= */
	function head() {
		var all = view === 'all', p = pickOf(view), s = $('split'); $('title').textContent = all ? H.total.label : p.own.title; U.put($('sum'), none ? '£0' : U.fig(p.own.fig)); $('cur').hidden = !all || none; $('all').hidden = all; s.hidden = all; U.empty(s);
		if (!all) (/^country/.test(view) ? p.whose.members : p.whose.countries).filter(function (c) { return +c.fig.amount > 0; }).forEach(function (c) { s.appendChild(el('span', '', [(c.id === 'country:GB' ? 'UK' : c.label) + ' ', el('b', '', U.fig(c.fig))])); });
	}
	function curs() { var f = H.total.figs[1], c = U.empty($('cur')); if (!f) { c.hidden = true; return; } c.append(U.put(el('span'), U.crore(f.fig)), U.icon('right', 's')); c.setAttribute('aria-label', 'In other currencies'); }
	$('cur').addEventListener('click', function () { U.sheet('In other currencies', H.total.figs.map(function (f) { return el('div', 'r-row', [el('span', 'nm', { GBP: 'Pounds', INR: 'Rupees', USD: 'Dollars', EUR: 'Euros' }[f.currency] || f.currency), el('span', 'am', U.fig(f.fig)), el('span', 'no', f.rate || 'what everything is added up in')]); }).concat(el('p', 'p-note', D.rate)), { from: $('cur') }); });
	$('all').append(U.icon('x', 's'), 'All'); $('all').setAttribute('aria-label', 'Show the whole household again'); $('all').addEventListener('click', function () { look('all'); });

	/* two boards beside the building, each on a rod: what is ours at the finished part, what is owed at the top of the cloth, and that one comes down with it */
	function dims() {
		var host = U.empty($('dims')); tags.clear(); if (none) return;
		['owed', 'ours'].forEach(function (id) {
			var d = { id: id, rod: el('i', 'rd-l rd-' + id), pct: el('span', 'pc'), fig: el('b', 'fg'), ch: el('div', 'ch') };
			d.go = el('button', 'tx', [el('span', 'lb', [id === 'ours' ? 'Ours ' : 'Owed ', d.pct]), d.fig], { type: 'button', 'data-dim': id, go: function () { if (id === 'ours') leave('assets', '', d.box, 'c1'); else every(d.go); } }); d.by = el('span', 'by'); d.by.hidden = true; d.go.appendChild(d.by);
			d.box = el('div', 'bd bd-' + id, [d.go, d.ch]); host.append(d.rod, d.box); tags.set(id, d);
		});
		bits.plates = el('div', 'pls'); host.appendChild(bits.plates); figures(0); plates();
	}
	function litIn(d, c) {
		if (!c) { d.key = ''; U.empty(d.ch); return; } var t = c.words.replace(/^(more|less owed|less|more owed) /, '').replace(/^than today$/, 'on today'), key = c.way + '|' + c.good;
		if (d.key === key) { U.put(K.$('.lit-f', d.lit), U.fig(c.fig)); K.$('.sr-only', d.lit).textContent = (c.way === 'up' ? 'up ' : 'down ') + U.plain(U.fig(c.fig)); d.lit.note = c.note; d.wd.textContent = t; return; }
		d.key = key; d.lit = U.lit(c, ''); d.wd = el('span', 'wd', t); d.lit.appendChild(d.wd); U.empty(d.ch).append(d.lit);
	}
	function figures(ms, was) {
		if (none) return; var m = M[month]; [['ours', m.net, m.oursPct, m.netChange], ['owed', m.owed, m.owedPct, m.owedChange]].forEach(function (q) {
			var d = tags.get(q[0]); U.put(d.pct, q[2]); U.put(d.fig, U.fig(q[1])); d.fig.classList.toggle('long', U.fig(q[1]).length > 8); if (ms && !U.hidden && was != null) K.roll(d.fig, +(q[0] === 'ours' ? M[was].net : M[was].owed).amount, +q[1].amount, K.pounds, ms);
			var gone = q[0] === 'owed' && !month && q[3] && +q[3].fig.amount === +q[1].amount; litIn(d, gone ? null : q[3]); d.by.hidden = !gone; if (gone) d.by.textContent = 'paid off by ' + M[MAX].label.split(' ').join('\u00a0'); d.go.setAttribute('aria-label', U.plain((q[0] === 'ours' ? 'Ours, ' : 'Owed, ') + U.fig(q[1]) + ', ' + q[2] + (q[0] === 'ours' ? '. Open Assets' : '. Every loan')));
		});
	}
	function sumWide() { var g = document.createRange(); g.selectNodeContents($('sum')); return g.getBoundingClientRect().width; }
	/* a board for the largest loan, and on a laptop for the next largest too */
	function plates() {
		if (!bits.plates) return; var list = view === 'all' ? order.filter(function (l) { return left(l, month) > 0; }).sort(function (a, b) { return U.hidden ? 0 : left(b, month) - left(a, month); }) : []; list = list.length > 1 ? list.slice(0, size === 'low' ? 1 : 2) : [];
		var ids = list.map(function (l) { return l.id; }).join(); if (ids !== bits.plates.ids) {
			bits.plates.ids = ids; var old = bits.pl || []; bits.pl = list.map(function (l) { var was = old.filter(function (x) { return x.l === l; })[0]; if (was) return was; var n = { l: l, fig: el('b'), line: el('i', 'rd-l') }; n.go = el('button', 'pl ' + cloth(l), [el('span', '', l.short), n.fig], { type: 'button', 'data-loan-plate': l.id, go: function () { loan(l, n.go); } }); bits.plates.append(n.line, n.go); K.play(n.go, [{ opacity: 0 }, { opacity: 1 }], 220, { delay: 60 }); return n; });
			old.forEach(function (x) { if (list.indexOf(x.l) < 0) { x.go.remove(); x.line.remove(); } });
		}
		(bits.pl || []).forEach(function (n) { U.put(n.fig, U.fig(gbp(left(n.l, month)))); n.go.setAttribute('aria-label', U.plain(n.l.name + ', ' + U.fig(gbp(left(n.l, month))) + ' owed, ' + n.l.ends.toLowerCase())); });
	}
	function put(n, x, y) { n.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)'; }
	function rod(n, x0, x1, y) { n.style.transform = 'translate(' + x0.toFixed(1) + 'px,' + y.toFixed(1) + 'px) scaleX(' + (Math.max(0, x1 - x0) / 100).toFixed(4) + ')'; }
	function place() {
		if (none || !W || !tags.size) return; var a = W.at('ours'), b = W.at('owed'), host = $('dims'), low = size === 'low', edge = low ? 8 : 12, room = bits.room || host.clientWidth, o = tags.get('ours'), w = tags.get('owed'); if (!a.box[3] && !b.box[3]) return;
		var owed = +M[month].owed.amount > 0, foot = a.box[3], tall = foot - a.box[1], ow = o.box.offsetWidth, hw = w.box.offsetHeight || 92; if (low) foot = Math.min(foot, bits.floor); host.classList.toggle('off', view !== 'all'); stage.classList.toggle('no-owed', !owed);
		var oy = Math.min(a.box[1] + tall * 0.3, foot - (o.box.offsetHeight || 92) + 4), ox = Math.max(edge, a.box[0] - ow - (low ? 8 : 18)); put(o.box, ox, oy); rod(o.rod, ox + ow - 2, a.box[0] + 3, oy + 22);
		var lay = [{ box: w.box, rod: w.rod, q: b, y: b.box[1] + 2, h: hw, to: b.box[1] + 6 }]; (bits.pl || []).forEach(function (n) { var q = W.at(n.l.id), mid = (q.box[1] + q.box[3]) / 2; lay.push({ box: n.go, rod: n.line, q: q, y: mid - 23, h: n.go.offsetHeight || 46, to: mid, off: !q.seen || (low && tall < 176) }); });
		if (low) { var tight = tall < 214; if (host.classList.contains('tight') !== tight) { host.classList.toggle('tight', tight); hw = lay[0].h = w.box.offsetHeight || hw; oy = Math.min(a.box[1] + tall * 0.3, foot - o.box.offsetHeight + 4); put(o.box, ox, oy); rod(o.rod, ox + ow - 2, a.box[0] + 3, oy + 18); } }
		/* from the ground up, each above the one below it: nothing lies on anything, and nothing leaves the ground */
		var rank = function (p) { return p === lay[0] ? -1e4 : p.y; }, up = function () { var hi = Math.min(foot + 6, host.clientHeight - 8); lay.slice().sort(function (p, q) { return rank(q) - rank(p); }).forEach(function (p) { p.at = Math.min(p.y, hi - p.h); if (!p.off && (p !== lay[0] || owed)) hi = p.at - 8; }); }; up();
		/* the smaller loan's board stands aside sooner than push what is owed up among the crane's ropes */
		if (!low && lay[2] && !lay[2].off && lay[0].at < lay[0].y - 26) { lay[2].off = true; up(); }
		if (low) { var s = $('sum'), r = s.getBoundingClientRect(), u = host.getBoundingClientRect(), by = room - edge - w.box.offsetWidth < r.left - u.left + sumWide() + 8 ? r.bottom - u.top + 2 : r.top - u.top + 2; if (lay[0].at < by) { lay.slice(1).forEach(function (p) { p.off = true; }); lay[0].at = Math.max(by, Math.min(lay[0].y, Math.min(foot + 6, host.clientHeight - 8) - lay[0].h)); } }
		lay.forEach(function (p) { p.box.classList.toggle('off', !!p.off); p.rod.classList.toggle('off', !!p.off); if (p.off) return; var x = room - edge - p.box.offsetWidth; put(p.box, x, p.at); rod(p.rod, p.q.box[2] - 5, x + 3, clamp(p.at + 12, p.to, p.at + p.h - 12)); });
	}

	/* ================= the months: what is still owed, falling to nothing, in the cloths of the loans ================= */
	function strip() {
		var ROOM = 100, top = left2(0), t = el('div', 'tm-t', null, { role: 'slider', tabindex: '0', 'aria-label': 'Month', 'aria-valuemin': 0, 'aria-valuemax': MAX, 'data-month': '' }), g = sv('svg', { viewBox: '0 0 ' + MAX + ' ' + ROOM, preserveAspectRatio: 'none', 'aria-hidden': 'true' }), base = M.map(function () { return 0; }), box = el('div', 'tm-s', g);
		bits.t = t; if (!U.hidden) order.forEach(function (l) { var up = [], lo = [], i, n = Math.min(MAX, l.atMonth); for (i = 0; i <= n; i++) { lo.push(i + ' ' + (ROOM - base[i] / top * ROOM).toFixed(2)); base[i] += left(l, i); up.push(i + ' ' + (ROOM - base[i] / top * ROOM).toFixed(2)); } g.appendChild(sv('path', { 'class': cloth(l), d: 'M' + lo.join('L') + 'L' + up.reverse().join('L') + 'Z' })); });
		else g.appendChild(sv('path', { 'class': 'flat', d: 'M0 62H' + MAX + 'V100H0Z' }));
		bits.past = el('i', 'tm-past'); bits.knob = el('span', 'tm-k', [el('i', 'rod'), el('span', 'grip', U.icon('grip', 's'))], { 'aria-hidden': 'true' }); box.appendChild(bits.past); t.append(box, el('span', 'tm-nicks', ends.map(function (e) { return el('i', '', null, { css: 'left:' + (100 * e.v / MAX).toFixed(3) + '%' }); }), { 'aria-hidden': 'true' }), bits.knob);
		bits.when = el('b', 'tm-m'); bits.tell = el('span', 'tl', [bits.t1 = el('span'), bits.t2 = el('b')]); bits.back = el('button', 'tm-b', U.icon('today'), { type: 'button', 'aria-label': 'Back to today', 'data-back': '', go: function () { jump(0); bits.next.focus({ preventScroll: true }); } });
		bits.next = el('button', 'tm-n', [bits.tell, U.icon('right', 's')], { type: 'button', 'data-next': '', go: function () { var e = after(month); if (e) jump(e.v); } });
		var ys = size === 'low' ? [] : H.line.xs.filter(function (x) { return x.at > 0.08 && x.at < 0.9; }), feet = el('div', 'tm-y', [el('span', 'a', 'Today')].concat(ys.map(function (x) { return el('span', 'y', x.label, { css: 'left:' + (100 * x.at).toFixed(2) + '%' }); })), { 'aria-hidden': 'true' }), free = !+M[MAX].owed.amount;
		bits.end = el('button', 'tm-e' + (free ? '' : ' not'), [sv('svg', { viewBox: '0 0 64 54', 'aria-hidden': 'true' }, [sv('path', { 'class': 'foot', d: 'M0 47H19' }), sv('path', { 'class': 'fl', d: 'M19 4C28 0 34 9 43 5S57 4 62 3V27C53 31 47 22 38 26S25 26 19 28Z' }), sv('path', { 'class': 'po', d: 'M19 52V2.5' })]), el('span', '', M[MAX].label)], { type: 'button', 'data-end': '', 'aria-label': 'On to ' + M[MAX].label + (free ? ', when everything is paid off' : ''), go: function () { if (month !== MAX) jump(MAX, 1250); } });
		var down = false; function at(e) { var r = box.getBoundingClientRect(); var v = clamp(0, Math.round(MAX * (e.clientX - r.left) / r.width), MAX); if (v !== month) go(v); }
		t.addEventListener('click', function (e) { e.stopPropagation(); }); t.addEventListener('pointerdown', function (e) { down = true; t.classList.add('on'); try { t.setPointerCapture(e.pointerId); } catch (x) { /* a made-up pointer */ } K.stop(); at(e); }); t.addEventListener('pointermove', function (e) { if (down) at(e); }); ['pointerup', 'pointercancel'].forEach(function (k) { t.addEventListener(k, function () { down = false; t.classList.remove('on'); }); });
		t.addEventListener('keydown', function (e) { var v = { ArrowRight: month + 1, ArrowUp: month + 1, ArrowLeft: month - 1, ArrowDown: month - 1, PageUp: month + 12, PageDown: month - 12, Home: 0, End: MAX }[e.key]; if (v == null) return; e.preventDefault(); v = clamp(0, v, MAX); if (v === month) return; if (Math.abs(v - month) > 1) jump(v); else go(v); });
		return el('div', 'tm', [el('div', 'tm-r', [bits.back, el('p', 'tm-w', [bits.when, bits.sub = el('span', 'tm-o')]), bits.next]), el('div', 'tm-g', [el('div', 'tm-c', [t, feet]), bits.end])]);
	}
	function left2(v) { return loans.reduce(function (a, l) { return a + left(l, v); }, 0) || 1; }
	function knob(v) { var w = bits.t.clientWidth; put(bits.knob, w * v / MAX, 0); bits.past.style.transform = 'scaleX(' + (v / MAX).toFixed(4) + ')'; bits.t.setAttribute('aria-valuenow', v); bits.t.setAttribute('aria-valuetext', U.plain(M[v].label + ', ' + U.fig(M[v].net) + ' ours, ' + U.fig(M[v].owed) + ' owed')); }
	function words() {
		if (!bits.when) return; var e = after(month), here = ends.filter(function (x) { return x.v === month; })[0], some = loans.filter(function (l) { return left(l, month); }).length;
		bits.when.textContent = month ? M[month].label : 'Today'; bits.sub.textContent = !some ? (size === 'low' ? 'All paid off' : 'Everything is paid off') : (here && size !== 'low' ? names(here.ids) + ' paid off, ' : '') + (U.hidden ? 'still to pay' : some + (some === 1 ? ' loan' : ' loans') + (month ? ' left' : '')); bits.back.hidden = !month; bits.next.hidden = !e; bits.end.classList.toggle('on', month === MAX); if (e) { bits.t1.textContent = names(e.ids, size === 'low' ? 24 : 46); bits.t2.textContent = (e.ids.length > 1 ? 'go ' : 'goes ') + e.say; }
		if (e) bits.next.setAttribute('aria-label', 'On to ' + e.say + ', when ' + names(e.ids) + (e.ids.length > 1 ? ' are' : ' is') + ' paid off');
	}
	function go(v, ms, from) {
		var was = month; if (view !== 'all') look('all'); month = v; if (W && from !== 'picture') W.month(v, ms || 0); if (bits.t) knob(v); figures(ms, was); words(); plates(); place(); monthly(); leaves(); stage.classList.toggle('free', v === MAX);
		var gone = ends.filter(function (e) { return e.v > was && e.v <= v; }), e = gone[gone.length - 1]; if (e) paid(e); if (e || ms) U.say(M[v].label + (e ? ', ' + names(e.ids) + ' paid off' : '') + ', ' + U.fig(M[v].net) + ' ours, ' + U.fig(M[v].owed) + ' owed');
	}
	function jump(v, long) { K.stop(); var a = month, ms = K.reduced() ? 0 : long || 760; go(v, ms); if (ms) { var w = bits.t.clientWidth; K.play(bits.knob, [{ transform: 'translate(' + w * a / MAX + 'px,0)' }, { transform: 'translate(' + w * v / MAX + 'px,0)' }], ms, { easing: K.ease.smooth }); K.play(bits.past, [{ transform: 'scaleX(' + a / MAX + ')' }, { transform: 'scaleX(' + v / MAX + ')' }], ms, { easing: K.ease.smooth }); } }
	/* a loan has ended: its board is taken down, once */
	function paid(e) {
		if (K.reduced() || !tags.size || !W) return; var l = e.ids[0], n = el('div', 'p-paid', [U.icon('check', 's'), names(e.ids, 26) + ' paid off'], { 'aria-hidden': 'true' }), q = W.at('owed'), a = W.at('ours'), d = tags.get('ours'), host = $('dims'); K.$$('.p-paid', stage).forEach(function (x) { x.remove(); }); host.appendChild(n);
		var x = clamp(10, (a.box[0] + q.box[2]) / 2 - n.offsetWidth / 2, (bits.room || stage.clientWidth) - n.offsetWidth - 10), y = Math.min(a.box[3] - 8, stage.clientHeight - (size === 'low' ? stand.cover() : $('time').offsetHeight) - n.offsetHeight - 6), up = Math.min(y - 40, q.box[1] || a.box[1]), t = function (v, r) { return 'translate(' + x.toFixed(1) + 'px,' + v.toFixed(1) + 'px) rotate(' + r + 'deg)'; };
		var an = n.animate([{ opacity: 0, transform: t(up, -3) }, { opacity: 1, transform: t(up, -3), offset: 0.06, easing: 'cubic-bezier(0.5, 0, 0.9, 0.5)' }, { opacity: 1, transform: t(y, 0), offset: 0.3, easing: K.ease.out }, { opacity: 1, transform: t(y - 7, 1), offset: 0.36, easing: 'ease-in' }, { opacity: 1, transform: t(y, 0), offset: 0.42 }, { opacity: 1, transform: t(y, 0), offset: 0.88 }, { opacity: 0, transform: t(y, 0) }], { duration: 1350, fill: 'both' }); an.onfinish = function () { n.remove(); };
		K.play(d.fig, [{ transform: 'scale(1)' }, { transform: 'scale(1.07)', offset: 0.35 }, { transform: 'scale(1)' }], 420);
	}

	/* ================= the cards: each a door ================= */
	function door(label, page, tone) { var a = el('a', 'u-link', [label, U.icon('right', 's')], { href: U.href(page) }); a.addEventListener('click', function (e) { if (e.metaKey || e.ctrlKey) return; e.preventDefault(); leave(page, '', a.closest('.c') || a, tone); }); return a; }
	function card(id, title, kids, side) { return el('section', 'c c-' + id, [el('div', 'c-h', [el('h3', '', title, { id: 'c-' + id }), side]), kids].flat(), { 'aria-labelledby': 'c-' + id }); }
	/* what it is made of: the floors as they stand, the top one first. A finger or the keyboard on one lights it in the building */
	function made() {
		var p = pickOf(view), host = bits.made || (bits.made = card('made', '', [el('div', 'fl')], door('Assets', 'assets', 'c1'))), list = U.empty(K.$('.fl', host)); K.$('h3', host).textContent = view === 'all' ? 'What it is made of' : p.own.title;
		kinds.slice().reverse().forEach(function (k) { var q = p.own.kinds.filter(function (x) { return x.id === k.id; })[0], id = kindOf(k), zero = !+q.fig.amount, b = el('button', 'fl-r i-k i-field k-' + k.tone + (zero ? ' zero' : ''), [el('span', 'pic', U.thing(PIC.get(id), id, size === 'low' ? 32 : 26, { tone: k.tone, night: false })), el('span', 'nm', k.label), el('span', 'pc', q.pct), el('b', '', U.fig(q.fig)), U.icon('right', 's')], { type: 'button', 'data-kind': id, 'aria-label': U.plain(k.label + ', ' + U.fig(q.fig) + ', ' + q.pct + '. Open ' + k.label), go: function () { leave('assets', 'kind-' + id, b, k.tone); } });
			b.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') floor(id); }); b.addEventListener('pointerleave', function () { floor(null); }); b.addEventListener('focus', function () { if (b.matches(':focus-visible')) floor(id); }); b.addEventListener('blur', function () { floor(null); }); list.appendChild(b); });
		return host;
	}
	function floor(id) { if (!W || view !== 'all' || lit === id || going) return; lit = id; if (id && W.nudge && !K.reduced()) W.nudge(id); }

	/* what goes out each month: a pole with a cloth for every payment, as wide as it is, and each is let go when its loan ends */
	var pays = order.filter(function (l) { return l.payment; }), PAY = O.hero.parts.filter(function (x) { return x.id === 'month'; })[0], INT = O.hero.parts.filter(function (x) { return x.id === 'interest'; })[0];
	function outAt(v) { return v ? pays.reduce(function (a, l) { return a + (v < l.atMonth ? +l.payment.amount : 0); }, 0) : PAY && PAY.fig ? +PAY.fig.amount : 0; }
	function debts() {
		if (!loans.length) return null; var sum = pays.reduce(function (a, l) { return a + +l.payment.amount; }, 0); bits.out = el('b', 'lead'); bits.outs = el('span', 'sub'); bits.cloths = pays.map(function (l) { return { l: l, n: el('i', cloth(l)) }; });
		bits.hang = el('button', 'hang', [el('span', 'pole'), el('span', 'cl', bits.cloths.map(function (c) { return el('span', 'sl', c.n, { css: 'flex:' + (U.hidden ? 1 : +c.l.payment.amount / sum) + ' 1 0' }); })), el('span', 'go', [loans.length > 1 ? 'Every loan' : 'The loan', U.icon('right', 's')])], { type: 'button', 'data-loans': '', 'aria-label': 'Every loan', go: function () { every(bits.hang); } });
		return card('debts', 'Each month', [el('p', 'c-f', [bits.out, bits.outs]), bits.hang], door('Debts', 'debts', 'stone'));
	}
	var outWas = null;
	function monthly() { if (!bits.out || !bits.out.isConnected) return; var n = outAt(month), key = n + '|' + U.hidden; if (key !== outWas) { U.put(bits.out, U.fig(gbp(n))); if (outWas != null && !U.hidden && Math.abs(+outWas.split('|')[0] - n) && month) K.roll(bits.out, +outWas.split('|')[0], n, K.pounds, 300); outWas = key; } U.put(bits.outs, month ? (!n ? 'nothing more to pay' : outAt(0) - n > 0 ? U.fig(gbp(outAt(0) - n)) + ' less than today' : 'the same as today') : view !== 'all' ? 'the whole household' : INT && INT.fig ? U.fig(INT.fig) + ' interest still to pay' : 'to the lenders'); bits.cloths.forEach(function (c) { c.n.classList.toggle('gone', month >= c.l.atMonth); }); }

	/* what is ready, and what pays in next: leaves of a calendar. Turned over, its money goes up to the sum */
	var PO = H.payouts, days = [], inn = 0, ready = H.total.stats.filter(function (s) { return s.id === 'ready'; })[0], come = H.total.stats.filter(function (s) { return s.id === 'to_come'; })[0], full = H.total.stats.filter(function (s) { return s.id === 'maturity'; })[0];
	(PO ? PO.items : []).forEach(function (i) { var d = days[days.length - 1]; if (d && d.on === i.on) d.items.push(i); else days.push({ on: i.on, items: [i] }); });
	days.forEach(function (d) { var z = d.items[d.items.length - 1], t = (PO.together || []).filter(function (x) { return x.on === d.on; })[0]; d.gets = t ? t.gets : z.gets; d.soFar = z.soFar; d.at = z.atMonth; d.day = z.day; d.wait = z.wait; d.who = d.items.map(function (i) { return i.whose; }).filter(function (w, i, a) { return a.indexOf(w) === i; }).join(', '); });
	function pay() {
		if (!ready) return null; bits.have = el('b', 'lead'); bits.haves = el('span', 'sub'); var show = days.slice(0, 3);
		bits.row = el('div', 'lvs', show.map(function (d, i) { var p = d.day.split(' '); d.b = el('button', 'lv', [el('span', 'leaf', [el('span', 'f', [el('i', '', p[1]), el('b', '', p[0])]), el('span', 'k', [U.icon('check')])], { 'aria-hidden': 'true' }), el('b', 'am', U.fig(d.gets)), el('span', 'wh', d.who)], { type: 'button', 'data-leaf': i, 'aria-pressed': 'false', 'aria-label': U.plain(d.day + ', ' + U.fig(d.gets) + ' to ' + d.who), go: function () { var on = inn > i; turn(on ? i : i + 1, true); } }); return d.b; }));
		var all = days.length ? el('button', 'u-link', [U.hidden ? 'All' : 'All ' + (PO.items.length + PO.more), U.icon('right', 's')], { type: 'button', 'data-allpay': '', 'aria-label': 'Every payout', go: function () { payouts(all); } }) : null;
		return card('ready', ready.label, [el('div', 'rd', [el('p', 'c-f', [bits.have, bits.haves]), bits.row]), el('div', 'two', [come ? el('p', '', [el('span', '', come.label), el('b', '', U.fig(come.fig))]) : null, full ? el('p', '', [el('span', '', full.label), el('b', '', U.fig(full.fig))]) : null])], all);
	}
	function readyAt(n) { return +ready.fig.amount + (n ? +days[n - 1].soFar.amount : 0); }
	function turn(n, by) {
		if (!bits.have) return; n = Math.min(n, 3, days.length); var was = inn; inn = n; days.slice(0, 3).forEach(function (d, i) { if (!d.b) return; var on = i < n, had = d.b.classList.contains('in'); d.b.classList.toggle('in', on); d.b.setAttribute('aria-pressed', on); if (by && on && !had && !K.reduced()) fly(d.b, (i - was) * 90); });
		U.put(bits.have, U.fig(gbp(readyAt(n)))); if (was !== n && !U.hidden) K.roll(bits.have, readyAt(was), readyAt(n), K.pounds, 420, by && n > was && !K.reduced() ? 300 : 0); U.put(bits.haves, n ? 'once ' + days[n - 1].day.replace(/ \d{4}$/, '') + ' has paid in' : view === 'all' ? ready.note : 'the whole household'); if (by) U.say(n ? U.fig(gbp(readyAt(n))) + ' ready once ' + days[n - 1].day + ' has paid in' : U.fig(ready.fig) + ' ready');
	}
	function fly(b, wait) { var a = K.$('.leaf', b).getBoundingClientRect(), z = bits.have.getBoundingClientRect(), n = el('i', 'k-over p-note2', null, { 'aria-hidden': 'true', css: 'left:' + (a.left + a.width / 2 - 17) + 'px;top:' + (a.top + a.height / 2 - 10) + 'px' }), dx = z.left + z.width * 0.6 - a.left - a.width / 2, dy = z.top + z.height / 2 - a.top - a.height / 2; document.body.appendChild(n); var go = n.animate([{ opacity: 0, transform: 'scale(0.6)' }, { opacity: 1, transform: 'translate(' + dx * 0.25 + 'px,' + (dy * 0.25 - 26) + 'px) rotate(-8deg)', offset: 0.35 }, { opacity: 1, transform: 'translate(' + dx + 'px,' + dy + 'px) scale(0.7) rotate(4deg)', offset: 0.9 }, { opacity: 0, transform: 'translate(' + dx + 'px,' + dy + 'px) scale(0.5)' }], { duration: 520, delay: 90 + wait, easing: K.ease.smooth, fill: 'both' }); go.onfinish = go.oncancel = function () { n.remove(); }; }
	function leaves() { if (!bits.have) return; var n = days.slice(0, 3).filter(function (d) { return d.at <= month; }).length; if (month || bits.auto) { bits.auto = !!month; if (n !== inn) turn(n, false); } }

	/* whose and where: two short lists of names, each with its line from nothing. Pressed, the building, the total and the largest are theirs alone */
	function whose() {
		var w = ALL.whose, had = bits.whose, on = function (m) { return view === m.id; }, col = function (t, list) { return list.length > 1 ? el('div', 'wc', [el('h3', '', t)].concat(list.map(function (m) { return el('button', 'wh-r' + (on(m) ? ' is-on' : ''), [el('span', 'nm', m.id === 'country:GB' ? 'UK' : m.label), el('b', '', U.fig(m.fig)), el('i', 'br', el('i', '', null, { css: 'transform:scaleX(' + (U.hidden ? 0 : m.share) + ')' }))], { type: 'button', 'aria-pressed': on(m), 'data-view': m.id, 'aria-label': U.plain(m.label + ', ' + U.fig(m.fig) + ', ' + m.pct), go: function () { look(on(m) ? 'all' : m.id); } }); }))) : null; };
		if (w.members.length < 2 && w.countries.length < 2) return null; var n = el('section', 'c c-whose', [col('Whose', w.members), col('Where', w.countries)], { 'aria-label': 'Whose it is, and where' }); if (had && had.isConnected) had.replaceWith(n); bits.whose = n; return n;
	}
	function look(id) {
		if (id === view) return; var was = pickOf(view), b; if (id !== 'all' && month) { month = 0; if (bits.t) knob(0); words(); figures(0); W.month(0, 300); monthly(); leaves(); } view = id; var p = pickOf(id), all = id === 'all', o = null;
		if (!all) { o = {}; p.own.kinds.forEach(function (k) { o[kindOf(k)] = U.hidden ? (+k.fig.amount ? 1 : 0) : +k.fig.amount / +ALL.own.fig.amount; }); } lit = null; W.part(o, 520); head(); if (!U.hidden) K.roll($('sum'), +was.own.fig.amount, +p.own.fig.amount, K.pounds, 420); made(); largest(true); whose(); monthly(); turn(inn, false); plates(); place(); b = K.$('[data-view="' + id + '"]', bits.whose); if (b) b.focus({ preventScroll: true }); if (stand && stand.height === 'full' && !all) { stand.body.scrollTop = 0; stand.to('half'); } U.say(p.own.title + ', ' + U.fig(p.own.fig));
	}

	/* the largest: crates on a shelf, each front as large as its amount */
	function largest(again) {
		var L = pickOf(view).largest, rows = L.rows.slice(0, 3), most = rows.length ? +rows[0].fig.amount : 1, FULL = size === 'low' ? 112 : 108, host = bits.large || (bits.large = card('large', '', [el('div', 'sh')], el('button', 'u-link', ['All ' + L.rows.length, U.icon('right', 's')], { type: 'button', 'data-largest': '', go: function () { biggest(K.$('[data-largest]', bits.large)); } }))), box = U.empty(K.$('.sh', host)), cols = box.style.gridTemplateColumns = U.hidden ? 'repeat(' + Math.max(1, rows.length) + ', minmax(0, 1fr))' : FULL + 'px' + ' minmax(0, 1fr)'.repeat(Math.max(0, rows.length - 1)), more = K.$('[data-largest]', host); K.$('h3', host).textContent = L.title; more.firstChild.textContent = U.hidden ? 'All' : 'All ' + L.rows.length; more.hidden = L.rows.length < 4; host.hidden = !rows.length;
		rows.forEach(function (r, i) { var f = U.find(r.id), g = f ? f.g.id : 'property', s = U.hidden ? 72 : Math.max(22, FULL * Math.sqrt(+r.fig.amount / most)), t = U.type(r.id, g), b = el('button', 'cr', [el('span', 'bx', el('i', 'i-k k-' + r.tone, s > 30 ? U.thing(t.type, g, Math.round(s * 0.78 - 4), { tone: r.tone, country: t.country, night: false }) : null, { css: 'width:' + s.toFixed(1) + 'px;height:' + s.toFixed(1) + 'px' }), { css: 'height:' + FULL + 'px' }), el('span', 'nm', r.name.split(' \u00b7 ')[0]), el('b', '', U.fig(r.fig))], { type: 'button', 'data-rec': r.id, 'aria-label': U.plain(r.name + ', ' + U.fig(r.fig)), go: function () { leave('assets', 'rec-' + r.id, K.$('.bx > i', b), r.tone); } }); box.appendChild(b); if (again) K.play(K.$('.bx > i', b), [{ transform: 'translateY(-26px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 300, { delay: i * 45, easing: K.ease.out }); });
		return host;
	}

	/* ================= the sheets ================= */
	function facts(list) { return el('div', 'facts', list.map(function (f) { return el('div', '', [el('span', '', f[0]), el('b', '', f[1]), el('span', '', f[2] || '')]); })); }
	function opens(label, href) { return el('a', 'p-open', [label, U.icon('right')], { href: href }); }
	function loan(l, from) {
		var x = l.left[month], c = x && x.change, row = K.all.debts.groups.reduce(function (a, g) { return a || g.rows.filter(function (r) { return r.id === l.id; })[0]; }, null), who = row && row.note ? row.note.split(' \u00b7 ')[0] : '', off = month >= l.atMonth, known = { mortgage: '1d-mortgage', home_loan_2: '1d-homeloan' }[l.id];
		U.sheet(l.name, [el('p', 'p-note', off ? 'by ' + l.endLabel : month ? 'left in ' + M[month].label : 'left to pay today'), facts([['Each month', l.payment ? U.fig(Object.assign({}, l.payment, { post: '' })) : 'None', l.payment ? '' : 'no payment on record'], ['Paid off', l.endLabel, 'if every payment is made'], ['Of what we owe', (Math.round(l.part * 1000) / 10).toFixed(1) + '%', 'today'], ['Whose', who || 'Not said']]), c ? el('p', 'p-note', [U.lit(c, ''), ' ' + U.note(c.note)]) : null, loans.length > 1 ? el('button', 'u-more', [U.hidden ? 'Every loan' : 'All ' + loans.length + ' loans', U.icon('right')], { type: 'button', go: function () { every(from); } }) : null].filter(Boolean), { tone: 'stone', big: off ? 'Paid off' : U.fig(x.fig), from: from, foot: opens('Open in Debts', known ? '../../MA-496/views/' + known + '-' + K.device + '.html' + location.hash : U.href('debts')) });
	}
	function every(from) { U.sheet('What is owed', order.map(function (l) { var off = month >= l.atMonth; return el('button', 'r-row cl ' + cloth(l), [el('i', 'sw', null, { 'aria-hidden': 'true' }), el('span', 'nm', l.name), el('span', 'am', off ? 'Paid off' : U.fig(gbp(left(l, month)))), el('span', 'no', l.payment ? U.fig(l.payment) : l.stays), el('span', 'al', l.ends)], { type: 'button', 'data-loan': l.id, go: function () { loan(l, from); } }); }), { tone: 'stone', big: U.fig(M[month].owed), sub: month ? 'Left in ' + M[month].label : H.line.clearText, from: from, foot: opens('Open Debts', U.href('debts')) }); }
	function story(gets, s) { var g = +gets.amount, p = s.put && +s.put.amount; return p ? el('div', 'flow i-k k-c5', [el('span', 'put', [el('span', '', 'Put in'), el('b', '', U.fig(s.put))], { css: 'flex:' + (U.hidden ? 1 : p / g) + ' 0 0' }), el('span', 'got', [el('span', '', 'Earned'), el('b', '', U.fig(s.earned))], { css: 'flex:' + (U.hidden ? 1 : (g - p) / g) + ' 0 90px' })]) : el('p', 'p-note', s.says || 'What was put in is not on record.'); }
	function payouts(from) {
		var R = A.summary.maturing, out = [], y = ''; R.rows.forEach(function (r) { var f = r.sub || r.fig, p = r.note.split(' \u00b7 '), yr = r.under || y, mine = PO.items.filter(function (i) { return i.id === r.id; })[0]; if (yr !== y) { y = yr; out.push(el('h3', 's-h', y)); }
			var more = mine ? el('div', 'more', [story(mine.gets, mine.story), mine.story.opened ? el('p', 'p-note', 'Opened ' + mine.story.opened + (mine.story.rate ? ', ' + mine.story.rate + ' a year' : '')) : null], { hidden: '' }) : null, b = el('button', 'r-row', [el('span', 'nm', r.title), el('span', 'am', U.fig(f)), el('span', 'no', p.slice(0, 2).join(', ').split(' ' + y).join('')), el('span', 'al', r.subText || (r.sub ? U.fig(r.fig) : ''))], { type: 'button', 'data-payout': r.id, 'aria-expanded': mine ? 'false' : null, go: function () { if (!mine) { leave('assets', 'rec-' + r.id, b, 'c5'); return; } var on = b.getAttribute('aria-expanded') === 'true'; b.setAttribute('aria-expanded', !on); more.hidden = on; if (!on) K.play(more, [{ opacity: 0, transform: 'translateY(-8px)' }, { opacity: 1, transform: 'none' }], 240); } }); out.push(b); if (more) out.push(more); });
		U.sheet('Every payout', out.concat(el('p', 'p-note', R.foot)), { sub: (U.hidden ? 'The' : R.rows.length + ' deposits, the') + ' soonest first', tone: 'c5', from: from });
	}
	function biggest(from) { var p = pickOf(view), L = p.largest; U.sheet(L.title, L.rows.map(function (r) { var f = U.find(r.id), g = f ? f.g.id : 'property', t = U.type(r.id, g), b = el('button', 'r-row pic', [el('span', 'mk i-k k-' + r.tone, U.thing(t.type, g, 34, { tone: r.tone, country: t.country, night: false }), { 'aria-hidden': 'true' }), el('span', 'nm', r.name), el('span', 'am', U.fig(r.fig)), el('span', 'no', r.note), el('span', 'al', f ? f.g.name : '')], { type: 'button', go: function () { leave('assets', 'rec-' + r.id, K.$('.mk', b), r.tone); } }); return b; }), { sub: p.own.note, from: from, foot: opens('Open Assets', U.href('assets')) }); }

	/* ================= out of a door: what was pressed grows into the page it opens ================= */
	function leave(page, more, from, tone) {
		if (going) return; var to = U.href(page, more); going = true; if (K.reduced()) { location.href = to; return; }
		var r = from.getBoundingClientRect(), n = el('i', 'p-door i-k k-' + (tone || 'stone'), null, { 'aria-hidden': 'true' }); document.body.appendChild(n); var sx = r.width / innerWidth, sy = r.height / innerHeight;
		n.animate([{ transform: 'translate(' + r.left + 'px,' + r.top + 'px) scale(' + sx + ',' + sy + ')', opacity: 0.2 }, { opacity: 1, offset: 0.25 }, { transform: 'none', opacity: 1 }], { duration: 380, easing: K.ease.sheet, fill: 'both' }); setTimeout(function () { location.href = to; }, 390);
	}
	addEventListener('pageshow', function (e) { if (e.persisted) { going = false; K.$$('.p-door').forEach(function (n) { n.remove(); }); } });

	/* ================= the page ================= */
	function measure() { var w = rec.clientWidth || rec.offsetWidth; size = !window.Sheet.wide() ? 'low' : w < 760 ? 'slim' : w < 1000 ? 'mid' : 'full'; rec.dataset.size = size; stage.dataset.size = size; if (size === 'low') { var s = K.scroller, r = stage.getBoundingClientRect(), t = s ? s.getBoundingClientRect().top : 0, top = r.top - t + (s ? s.scrollTop : scrollY), h = K.device === 'iphone' ? 874 : innerHeight, free = Math.round(h - top - t); bits.over = Math.max(0, 470 - free); stage.style.height = Math.max(470, free) + 'px'; } else if (size === 'full') stage.style.height = clamp(764, Math.round(innerHeight - stage.getBoundingClientRect().top - scrollY - 13), 860) + 'px'; else stage.style.height = ''; stage.style.gridTemplateRows = size === 'slim' ? 'auto ' + clamp(310, Math.round(innerHeight - stage.getBoundingClientRect().top - scrollY - 268), 420) + 'px auto' : ''; }
	function pads(ms) {
		if (!W) return; var low = size === 'low', t = $('top'), w = stage.clientWidth, h = stage.clientHeight; if (low) { var c = Math.min((stand ? stand.cover() : 84) + (bits.over || 0), h - 210), side = w < 350 ? 94 : 100; bits.room = w; bits.floor = h - (stand ? stand.cover() : 84) - (bits.over || 0) - 10; W.pad({ top: t.offsetTop + t.offsetHeight + 8, right: side, bottom: c + 14, left: side }, ms); }
		else { bits.room = size === 'slim' ? w : $('cards').offsetLeft - 2; var s = bits.room < 440 ? 112 : 118; W.pad({ top: size === 'full' ? 20 : t.offsetTop + t.offsetHeight + 12, right: w - bits.room + s - 4, bottom: (months ? $('time').offsetHeight : 0) + 24, left: s + 18 }, ms); } place();
	}
	function data() { if (none) return { owned: 0, owed: [0], loans: [], parts: [], months: 1 }; var same = U.hidden; return { owned: same ? 100 : +H.total.figs[0].fig.amount, owed: M.map(function (m, i) { return same ? (+m.owed.amount ? 25 : 0) : +m.owed.amount; }), loans: order.map(function (l) { return { id: l.id, name: l.short, ends: l.atMonth, cloth: cloth(l), owed: M.map(function (m, i) { var n = left(l, i); return same ? (n ? 25 / loans.length : 0) : n; }) }; }), parts: kinds.map(function (k) { return { id: kindOf(k), label: k.label, tone: k.tone, share: same ? 1 / kinds.length : k.share }; }), months: MAX + 1 }; }
	function picture() {
		if (W) W.free(); U.empty($('world')); W = (window.Tower || window.TowerFlat)({ host: $('world'), night: root.classList.contains('t-dark'), calm: K.reduced(), flat: K.flat(), hidden: U.hidden, data: data() }); window.HOME = { go: jump, look: look, W: W, stand: function (n) { if (stand) stand.to(n); } }; cloths(); W.part(null, 0); var k = window.TowerKit; if (k && k.hour) bits.sky = k.css(k.hour(root.classList.contains('t-dark'), 0).sky[0]); W.on('sky', function (c) { bits.sky = c; sky(); });
		W.on('frame', place); W.on('ready', function () { pads(0); place(); }); W.on('month', function (v) { if (v !== month) go(clamp(0, v, MAX), 0, 'picture'); });
		W.on('press', function (id) { if (going) return; var l = loans.filter(function (x) { return x.id === id; })[0], k = kinds.filter(function (x) { return kindOf(x) === id; })[0]; if (l) loan(l, K.$('[data-dim="owed"]', stage)); else if (k) { var q = W.at(id), h = $('world').getBoundingClientRect(); leave('assets', 'kind-' + id, { getBoundingClientRect: function () { return q && q.box ? { left: h.left + q.box[0], top: h.top + q.box[1], width: q.box[2] - q.box[0], height: q.box[3] - q.box[1] } : h; } }, k.tone); } else if (id === 'owed' || id === 'end') every(K.$('[data-dim="owed"]', stage)); else if (id === 'ours' || id === 'owned') leave('assets', '', $('sum'), 'c1'); });
		$('world').appendChild(el('div', 'sr-only', null, { role: 'img', 'aria-label': U.plain(none ? 'An empty plot' : 'One building for everything we own. The finished part is ours, ' + M[0].oursPct + '. ' + (loans.length ? 'The part in scaffolding is owed, ' + M[0].owedPct + '.' : 'Nothing is owed.')) }));
	}
	/* the same cloths on the page as on the building */
	function cloths() { var k = window.TowerKit, i; if (k && k.paint) root.style.setProperty('--gold', k.css(k.paint(true).gold)); if (k && k.cloth) for (i = 0; i < 9; i++) root.style.setProperty('--w' + (i + 1), k.css(k.cloth(i, root.classList.contains('t-dark')))); }
	function build() {
		if (stand) { stand.free(); stand = null; } K.$$('.p-none', stage).forEach(function (n) { n.remove(); }); [$('cards'), $('time'), $('below')].forEach(U.empty); bits = {}; outWas = null; inn = 0; lit = null; measure(); head(); curs(); stage.classList.toggle('none', none);
		if (none) { $('time').hidden = true; stage.appendChild(el('div', 'p-none', [el('h3', '', 'Nothing here yet'), el('p', '', 'Tell Chat what you own, or send it a statement. Your building goes up floor by floor.')])); picture(); dims(); pads(0); sky(); return; }
		var a = [made(), largest()], b = [pay(), debts(), whose()].filter(Boolean), note = el('p', 'p-note end', (months ? 'Later months are ' + H.total.kept.split(' value').join(' values') + '. ' : '') + D.foot);
		if (size === 'low') { var body = el('div', 'p-body', [bits.made, b[0], debtsOf(b), bits.large, bits.whose, note]), hd = months ? strip() : el('p', 'tm-w only', loans.length ? '' : 'Nothing is owed'); stand = window.Sheet.stand({ into: stage, head: hd, body: body, heights: ['low', 'half', 'full'], at: 'low', half: 0.5, label: 'The months, and the rest of Home', onheight: function () { pads(420); }, onmove: null }); }
		else { (size === 'slim' ? $('below') : $('cards')).append(el('div', 'co co-a', a)); (size === 'full' ? $('cards') : $('below')).append(el('div', 'co co-b', b)); $('below').append(note); if (months) $('time').append(strip()); }
		$('time').hidden = size === 'low' || !months; picture(); dims(); if (bits.t) { knob(month); words(); } monthly(); turn(0, false); pads(0); sky(); if (month) go(month);
	}
	function debtsOf(b) { return b.filter(function (n) { return n.classList.contains('c-debts'); })[0]; }
	/* on a phone the picture's sky goes on up behind the heading */
	function sky() { U.above(size === 'low' ? bits.sky || 'var(--h-sky)' : ''); }
	/* once, in the order it is read: the total, the building, ours and owed, then the cards */
	function arrive() {
		if (K.reduced() || none) return; var s = $('sum'); if (!U.hidden) K.roll(s, +ALL.own.fig.amount * 0.9, +ALL.own.fig.amount, K.pounds, 520); if (W.arrive) W.arrive();
		[['.bd-ours, .rd-ours', 400], ['.bd-owed, .rd-owed', 560], ['.pls > *', 640]].forEach(function (x) { K.$$(x[0], stage).forEach(function (n) { K.play(n, [{ opacity: 0 }, { opacity: 1 }], 240, { delay: x[1] }); }); }); (size === 'low' ? [] : K.$$('.c', rec)).forEach(function (n, i) { K.play(n, [{ opacity: 0, transform: 'translateY(16px)' }, { opacity: 1, transform: 'none' }], 340, { delay: 300 + i * 45, easing: K.ease.out }); }); if (bits.knob && size !== 'low') K.play(bits.knob, [{ opacity: 0 }, { opacity: 1 }], 240, { delay: 560 });
	}
	build(); arrive(); U.eye(function () { view = 'all'; build(); });
	K.onPlay(function () { month = 0; view = 'all'; build(); arrive(); });
	var was = rec.offsetWidth + 'x' + innerHeight, wait = 0; addEventListener('resize', function () { clearTimeout(wait); wait = setTimeout(function () { var now = rec.offsetWidth + 'x' + innerHeight; if (now !== was) { was = now; build(); } }, 140); });
	/* night and day are two pictures */
	var dark = root.classList.contains('t-dark'); new MutationObserver(function () { var d = root.classList.contains('t-dark'); if (d !== dark) { dark = d; build(); } }).observe(root, { attributes: true, attributeFilter: ['class'] });
})();
