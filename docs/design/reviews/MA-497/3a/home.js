/* MA-497, option 3a: Home. Five islands on a ring that turns under the finger, the sun on its way over them, and a sheet that says what is in front.
   Every figure, name and date is K.all.home's; what stands on the islands is K.all.assets'; what is owed is K.all.debts'. */
(function () {
	'use strict';
	var D = K.data, P = D.page, M = P.months, MAX = M.length - 1, el = U.el, sv = U.sv, $ = U.host, sky = $('sky'), rec = document.getElementById('rec'), ALL = P.picks[0], root = document.documentElement;
	var view = 'all', month = 0, wide = false, W = null, stand = null, plates = null, pick = null, sun = null, kinds = U.kinds(), front = kinds.length ? kinds[0].id : null, size = { w: 0, h: 0 }, bits = {}, going = false;
	function pickOf(id) { return P.picks.filter(function (p) { return p.id === id; })[0]; }
	function kindOf(p, id) { return p.own.kinds.filter(function (k) { return k.id === 'kind:' + id; })[0] || null; }
	function gbp(n) { return { amount: Math.round(n), currency: 'GBP' }; }
	function isWide() { return window.Sheet && window.Sheet.wide ? window.Sheet.wide() : innerWidth >= 760; }
	function litOf(c, words) { return U.lit(c, words == null ? '' : words).firstChild; }
	/* what goes when: the loans, by the month each is paid off */
	var loans = P.loans, ends = [];
	loans.forEach(function (l) { var e = ends.filter(function (x) { return x.v === l.atMonth; })[0]; if (e) e.ids.push(l); else ends.push({ v: l.atMonth, say: l.endLabel, ids: [l] }); }); ends.sort(function (a, b) { return a.v - b.v; });
	function names(list) { var n = list.map(U.short); return n.length > 2 ? n.slice(0, 2).join(', ') + ' and ' + (n.length - 2) + ' more' : n.join(' and '); }
	function after(v) { return ends.filter(function (e) { return e.v > v; })[0] || null; }

	/* ================= what we have, and how much of it is ours ================= */
	var was = {};
	function total(ms) {
		var p = pickOf(view), all = view === 'all', two = U.empty($('two')); $('title').textContent = all ? P.total.label : p.own.title; U.put($('sum'), U.fig(p.own.fig)); $('cur').hidden = !all; $('all').hidden = all;
		if (all) {
			var m = M[month], cell = function (id, label, f, pct, ch) { var b = el('b', '', U.fig(f)), lit = ch ? U.lit(ch, '') : null; if (ms && !U.hidden) K.roll(b, was[id] == null ? +f.amount : was[id], +f.amount, K.pounds, ms); was[id] = +f.amount; return el('div', 'c c-' + id, [el('span', 'lb', [el('i', 'dot'), label + ' ' + pct]), el('span', 'vl', [b, lit]), ch ? el('span', 'wd', (function (t) { return /^by /.test(t) ? [el('i', 'by', 'by '), t.slice(3)] : t; })(ch.words.replace(/^(more|less owed|less|more owed) /, '').replace(/^than today$/, 'on today'))) : null]); };
			two.classList.toggle('long', !!m.netChange && +m.netChange.fig.amount >= 1e6); two.appendChild(cell('net', 'Ours', m.net, m.oursPct, m.netChange)); two.appendChild(cell('owed', 'Owed', m.owed, m.owedPct, m.owedChange));
		} else {
			(/^country/.test(view) ? p.whose.members : p.whose.countries).filter(function (c) { return +c.fig.amount > 0; }).forEach(function (c) { two.appendChild(el('div', 'c', [el('span', 'lb', (c.label === 'United Kingdom' ? 'UK' : c.label) + ' ' + c.pct), el('span', 'vl', el('b', '', U.fig(c.fig)))])); });
		}
	}
	$('all').append(U.icon('x', 's'), 'All'); $('all').addEventListener('click', function () { look('all'); });
	function curs() { var c = U.empty($('cur')), f = P.total.figs[1]; if (!f) { c.hidden = true; return; } c.appendChild(U.put(el('span', ''), U.crore(f.fig))); c.appendChild(U.icon('right', 's')); $('cur').setAttribute('aria-label', 'In other currencies'); }
	$('cur').addEventListener('click', function () { U.sheet('In other currencies', P.total.figs.map(function (f) { return el('div', 'r-row', [el('span', 'nm', { GBP: 'Pounds', INR: 'Rupees', USD: 'Dollars', EUR: 'Euros' }[f.currency] || f.currency), el('span', 'am', U.fig(f.fig)), el('span', 'no', f.rate || 'what everything is added up in')]); }).concat(el('p', 'h-note', D.rate))); });

	/* ================= the sun on its way: drag it across the sky and the months go by ================= */
	function arc() {
		var host = U.empty($('arc')), w = size.pic, low = !wide, x0 = low ? 36 : 54, x1 = w - x0, y0 = low ? 38 : 54, y1 = low ? 9 : 12, f = function (t) { return [x0 + (x1 - x0) * t, y0 - (y0 - y1) * 4 * t * (1 - t)]; }; host.style.width = w + 'px'; if (!MAX || !loans.length) { host.hidden = !MAX; if (!MAX) return; }
		var d = 'M' + x0 + ' ' + y0 + 'Q' + w / 2 + ' ' + (2 * y1 - y0) + ' ' + x1 + ' ' + y0, tk = sv('svg', { width: w, height: y0 + 30, 'aria-hidden': 'true' }), gone = sv('path', { 'class': 'gone', d: d, pathLength: 1 }), way = sv('path', { 'class': 'way', d: d, pathLength: 1 }); tk.append(sv('path', { 'class': 'grab', d: d }), way, gone);
		ends.forEach(function (e) { var t = e.v / MAX, p = f(t), a = f(Math.max(0, t - 0.01)), b = f(Math.min(1, t + 0.01)), an = Math.atan2(b[1] - a[1], b[0] - a[0]) + Math.PI / 2, r = low ? 6 : 7; tk.appendChild(sv('path', { 'class': 'nick', d: 'M' + (p[0] - r * Math.cos(an)).toFixed(1) + ' ' + (p[1] - r * Math.sin(an)).toFixed(1) + 'L' + (p[0] + r * Math.cos(an)).toFixed(1) + ' ' + (p[1] + r * Math.sin(an)).toFixed(1) })); });
		var rays = sv('svg', { viewBox: '-28 -28 56 56', 'class': 'rays', 'aria-hidden': 'true' }), i; for (i = 0; i < 12; i++) rays.appendChild(sv('path', { transform: 'rotate(' + i * 30 + ')', d: 'M-3.600 -20.500L0 -27L3.600 -20.500Z' }));
		var knob = el('span', 'knob', el('span', 'orb', [rays, el('i', 'disc', U.icon('grip', 's'))])), yrs = low ? [] : P.line.xs.filter(function (q) { return q.at > 0.08 && q.at < 0.92 && Math.abs(f(q.at)[0] - w / 2) > 142; }).map(function (q) { var p = f(q.at); return el('span', 'yr', q.label, { css: 'left:' + p[0] + 'px;top:' + (p[1] + 9) + 'px' }); });
		sun = el('div', 'track', [tk].concat(yrs, knob), { role: 'slider', tabindex: '0', 'aria-label': 'Slide along the months', 'aria-valuemin': 0, 'aria-valuemax': MAX, 'data-sun': '' });
		sun.set = function (v) { var p = f(v / MAX); knob.style.transform = 'translate(' + p[0].toFixed(1) + 'px,' + p[1].toFixed(1) + 'px)'; gone.style.strokeDasharray = v / MAX + ' 2'; sun.setAttribute('aria-valuenow', v); sun.setAttribute('aria-valuetext', U.plain(M[v].label + ', ' + U.fig(M[v].net) + ' ours, ' + U.fig(M[v].owed) + ' owed')); };
		sun.glide = function (a, b) { if (K.reduced()) return sun.set(b); var keys = [], n = 16; for (i = 0; i <= n; i++) { var p = f((a + (b - a) * i / n) / MAX); keys.push({ transform: 'translate(' + p[0].toFixed(1) + 'px,' + p[1].toFixed(1) + 'px)' }); } sun.set(b); K.play(knob, keys, 760, { easing: 'cubic-bezier(0.4, 0, 0.2, 1)' }); K.play(gone, [{ strokeDasharray: a / MAX + ' 2' }, { strokeDasharray: b / MAX + ' 2' }], 760, { easing: 'cubic-bezier(0.4, 0, 0.2, 1)' }); };
		var down = false, to = function (v) { v = Math.max(0, Math.min(MAX, v)); if (v !== month) go(v); }, at = function (e) { var r = sun.getBoundingClientRect(); to(Math.round(MAX * (e.clientX - r.left - x0) / (x1 - x0))); };
		sun.addEventListener('pointerdown', function (e) { var r = sun.getBoundingClientRect(), p = f(month / MAX), x = e.clientX - r.left, y = e.clientY - r.top, near = Math.hypot(x - p[0], y - p[1]) < 34; if (!near && Math.abs(y - f(Math.max(0, Math.min(1, (x - x0) / (x1 - x0))))[1]) > 26) return; down = true; sky.classList.add('drags'); try { sun.setPointerCapture(e.pointerId); } catch (x2) { /* a made-up pointer */ } if (!near) at(e); });
		sun.addEventListener('pointermove', function (e) { if (down) at(e); }); ['pointerup', 'pointercancel'].forEach(function (k) { sun.addEventListener(k, function () { down = false; sky.classList.remove('drags'); }); });
		sun.addEventListener('keydown', function (e) { var s = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; var far = { Home: -MAX, End: MAX, PageUp: 12, PageDown: -12 }[e.key]; if (far) { e.preventDefault(); far = Math.max(0, Math.min(MAX, month + far)); if (far !== month) jump(far); } else if (s) { e.preventDefault(); to(month + s); } });
		/* one capsule under the sun's way: the month, what goes next, on to it, and back to today */
		bits.when = el('b', ''); bits.tell = el('span', ''); bits.back = el('button', 'h-back', U.icon('today'), { type: 'button', 'aria-label': 'Back to today', 'data-back': '', go: function () { var had = document.activeElement === bits.back; jump(0); if (had) bits.next.focus({ preventScroll: true }); } }); bits.next = el('button', 'h-next', [el('span', 'tx', [bits.when, bits.tell]), U.icon('right')], { type: 'button', 'data-next': '', go: function () { var e = after(month); if (e) jump(e.v); } });
		host.append(sun, el('div', 'h-cap', [bits.back, bits.next]), bits.last = el('span', 'h-last', M[MAX].label, { 'aria-hidden': 'true' })); sun.set(month); when();
	}
	function when() {
		if (!bits.when) return; var e = after(month), here = ends.filter(function (x) { return x.v === month; })[0]; bits.when.textContent = month ? M[month].label : 'Today';
		bits.tell.textContent = here ? names(here.ids) + (here.ids.length > 1 ? ' are paid off' : ' is paid off') : e ? names(e.ids) + (e.ids.length > 1 ? ' go ' : ' goes ') + e.say : loans.length ? P.line.clearText : 'Nothing is owed';
		bits.back.hidden = !month; bits.next.classList.toggle('end', !e); bits.next.setAttribute('aria-disabled', String(!e)); bits.last.classList.toggle('off', month / MAX > 0.8); bits.next.setAttribute('aria-label', bits.when.textContent + '. ' + bits.tell.textContent + (e ? '. On to ' + e.say + ', when ' + names(e.ids) + (e.ids.length > 1 ? ' are' : ' is') + ' paid off' : ''));
	}

	/* ================= a month ================= */
	function lift(v) { var a = 0, b = 0; loans.filter(U.held).forEach(function (l) { a += U.left(l, 0); b += U.left(l, v); }); return a ? (a - b) / a : 0; }
	function sent(v) { var s = {}, up = {}; loans.forEach(function (l) { s[l.id] = U.hidden ? (U.left(l, v) ? 1 : 0) : U.left(l, v); }); up.property = lift(v); return { at: MAX ? v / MAX : 0, stones: s, lift: up }; }
	function go(v, ms) {
		if (view !== 'all') look('all'); month = v; if (!ms) sun.set(v); total(ms || 0); when(); W.month(sent(v), ms || 0); label(); boatsAt(); owes(); sky.classList.toggle('free', !!MAX && v === MAX);
		var e = ends.filter(function (x) { return x.v === v; })[0]; if (e || ms) U.say(M[v].label + (e ? ': ' + names(e.ids) + ' paid off' : '') + '. ' + U.fig(M[v].net) + ' ours, ' + U.fig(M[v].owed) + ' owed.');
	}
	function jump(v) { var a = month; K.stop(); sun.glide(a, v); go(v, K.reduced() ? 0 : 760); if (K.reduced()) sun.set(v); }

	/* ================= what is in front: the sheet's first line, and the picker ================= */
	function sayFront(moved) {
		var g = U.group(front), k = kindOf(pickOf(view), front), all = view === 'all', c = all && g.changes && g.changes[0], part = A2.filter(function (x) { return x.id === front; })[0]; U.empty(bits.front);
		bits.front.append(el('span', 'nm', g.name), el('b', 'am', U.fig(k ? k.fig : gbp(0))), el('span', 'no', all ? (part && !wide ? part.sub + ', ' : '') + (k ? k.pct : '0%') + (part && !wide && c && (part.sub.length > 12 || innerWidth < 380) ? '' : ' of what we own') : (k ? k.pct : '0%') + ' of ' + pickOf(view).own.title.replace(/^What /, 'what ')), el('span', 'al', c ? [litOf(c), el('span', 'sr-only', c.way === 'up' ? ' more than was paid' : ' less than was paid')] : null)); bits.front.setAttribute('aria-label', U.plain(g.name + ', ' + U.fig(k ? k.fig : gbp(0)) + '. Open ' + g.name)); bits.front.className = 'h-front i-k k-' + g.tone;
		if (moved) { K.play(bits.front, [{ opacity: 0.2, transform: 'translateX(' + (moved > 0 ? 18 : -18) + 'px)' }, { opacity: 1, transform: 'none' }], 260); U.say(g.name + ' in front, ' + U.fig(k ? k.fig : gbp(0))); }
	}
	var A2 = K.all.assets.summary.chart.switches[0].parts;
	function head() {
		bits.front = el('button', 'h-front', null, { type: 'button', 'data-open': '', go: function () { fly(front); } }); pick = U.picker({ kinds: kinds, label: 'The five islands, side by side to one scale', go: function (id) { if (id === front) fly(front); else turn(id); }, most: wide ? 56 : 58 }); pick.set(front); sayFront(); return el('div', 'h-head', bits.front);
	}
	function order(id) { return kinds.map(function (k) { return k.id; }).indexOf(id); }
	function turn(id) { if (id === front) return; W.go(id); }
	function faced(id) { if (id === front || !id) return; var n = kinds.length, d = (order(id) - order(front) + n) % n; front = id; if (pick) pick.set(id); sayFront(d <= n / 2 ? 1 : -1); label(true); }

	/* the plates: the largest stone under Property and the next loan to go, two more on a laptop. What is in front is said by the sheet and the picker, so the picture is not told it twice */
	function label(anew) {
		if (!plates) return; var out = [], e = after(month), hung = loans.filter(U.held).filter(function (l) { return U.left(l, month); }), big = hung.slice().sort(function (a, b) { return U.left(b, month) - U.left(a, month); })[0];
		if (view === 'all') { if (folded()) { if (big && front === 'property') out.push(stone(big, true)); } else { if (big && front === 'property') out.push(stone(big, true)); if (e) e.ids.slice(0, 1).forEach(function (l) { if (l !== big) out.push(stone(l)); }); if (wide && front === 'property') hung.filter(function (l) { return l !== big && (!e || e.ids[0] !== l); }).slice(0, 2).forEach(function (l) { out.push(stone(l)); }); } }
		/* the one in front wears its name, in its own colour, and pressing it goes there */
		if (front) out.unshift({ id: front, name: [U.group(front).name, U.icon('right', 's')], tone: U.tone(front), up: 6, where: 'rock', go: function () { fly(front); }, say: 'Go to ' + U.group(front).name });
		if (!anew && plates.list && plates.list.map(function (x) { return x.id; }).join() === out.map(function (x) { return x.id; }).join()) { out.forEach(function (x) { var b = K.$('[data-plate="' + x.id + '"] b', plates.node); if (b) U.put(b, x.fig); }); return; }
		plates.list = out; plates.set(out);
	}
	function stone(l, below) { return { id: l.id, name: U.short(l), fig: U.fig(gbp(U.left(l, month))), tone: 'k-stone', small: true, up: 12, where: below ? 'side' : 'over', go: function () { loan(l); }, say: l.name + ', ' + U.fig(gbp(U.left(l, month))) + ' owed, ' + l.ends.toLowerCase() }; }

	/* ================= whose and where: one line each, split by kind; a press draws that part of every island ================= */
	function split(id) { return pickOf(id).own.kinds.map(function (k) { return { id: k.id.slice(5), n: +k.fig.amount, fig: k.fig }; }).filter(function (k) { return k.n > 0 && U.group(k.id); }); }
	function person(m) { var on = view === m.id, whole = +ALL.own.fig.amount; return el('button', 'h-who' + (on ? ' is-on' : ''), [el('span', 'nm', m.label), el('b', '', U.fig(m.fig)), el('span', 'pc', m.pct), el('span', 'bar', split(m.id).map(function (k) { return el('i', 'k-' + U.group(k.id).tone, null, { css: 'width:' + (U.hidden ? 0 : 100 * k.n / whole).toFixed(3) + '%' }); }), { 'aria-hidden': 'true' })], { type: 'button', 'aria-pressed': on, 'data-view': m.id, go: function () { look(on ? 'all' : m.id); } }); }
	function whose() { var w = ALL.whose, n = U.empty(bits.whose || (bits.whose = el('section', 'h-sec h-whose'))); n.setAttribute('aria-label', 'Whose it is, and where'); if (w.members.length > 1) n.append(el('h3', 'mp-hl', 'Whose'), el('div', '', w.members.map(person))); if (w.countries.length > 1) n.append(el('h3', 'mp-hl', 'Where'), el('div', '', w.countries.map(person))); n.hidden = !n.firstChild; return n; }
	function look(id) {
		if (id !== 'all' && month) { month = 0; sun.set(0); when(); W.month(sent(0), 300); boatsAt(); } view = id; var p = pickOf(id), list = null;
		if (id !== 'all') { list = {}; kinds.forEach(function (k) { var a = kindOf(p, k.id), b = kindOf(ALL, k.id); list[k.id] = { fig: a ? a.fig : gbp(0), share: a && +b.fig.amount ? +a.fig.amount / +b.fig.amount : 0 }; }); }
		W.part(list ? Object.keys(list).reduce(function (o, k) { o[k] = U.hidden ? (list[k].share ? 1 : 0) : list[k].share; return o; }, {}) : null, 520); pick.parted(list); sayFront(); label(true); total(0); whose(); largest(); var b = K.$('[data-view="' + id + '"]', bits.whose); if (b) b.focus({ preventScroll: true }); if (!wide && stand && stand.height === 'full' && id !== 'all') { if (stand.body) stand.body.scrollTop = 0; stand.to('half'); /* down again, so that the part is seen in the picture; at its top first, or its own scrolling would send it up again */ } U.say(p.own.title + ', ' + U.fig(p.own.fig));
	}

	/* ================= what comes next: boats with a leaf of the calendar for a sail ================= */
	var PO = P.payouts, days = [], sel = 0, inn = 0;
	PO.items.forEach(function (i) { var d = days[days.length - 1]; if (d && d.on === i.on) d.items.push(i); else days.push({ on: i.on, items: [i] }); });
	days.forEach(function (d) { var l = d.items[d.items.length - 1], t = PO.together.filter(function (x) { return x.on === d.on; })[0]; d.gets = t ? t.gets : d.items[0].gets; d.story = t ? t.story : d.items[0].story; d.soFar = l.soFar; d.at = l.atMonth; d.days = l.days; d.wait = l.wait; d.day = l.day; d.who = d.items.map(function (i) { return i.whose; }).filter(function (w, i, a) { return a.indexOf(w) === i; }).join(', '); });
	function next() {
		var n = U.empty(bits.pay || (bits.pay = el('section', 'h-sec h-pay', null, { 'aria-labelledby': 'h-p' })));
		n.append(el('div', 'u-head', [el('h2', 'mp-hl', 'Paying out next', { id: 'h-p' }), days.length ? el('button', 'u-link', ['All ' + (PO.items.length + PO.more), U.icon('right', 's')], { type: 'button', 'data-allpay': '', go: payouts }) : null]));
		if (!days.length) { n.append(el('p', 'h-note', 'No deposit has a day to pay out yet.')); return n; }
		bits.paysum = el('p', 'h-paysum'); bits.quay = el('div', 'h-quay'); bits.story = el('div', 'h-story', null, { 'aria-live': 'polite' }); n.append(bits.paysum, bits.quay, bits.story); return n;
	}
	function boats() {
		if (!days.length || !bits.quay) return; var q = U.empty(bits.quay), w = q.offsetWidth || (wide ? 708 : size.w - 32), show = days.slice(0, wide ? 5 : 3), most = Math.max.apply(null, PO.items.map(function (i) { return +i.gets.amount; })), far = Math.max.apply(null, show.map(function (d) { return d.days; })), HI = wide ? 84 : 58, k = (wide ? 80 * 96 : 78 * 94) / most, wd = function (n) { return U.hidden ? 58 : Math.max(28, Math.sqrt(n * k / 1.2)); };
		[[0.58, 0, 0.2, 40], [0.02, 1, 0.16, 86], [0.84, 2, 0.14, 116]].forEach(function (c) { var x = U.cloud(c[1], c[2] * Math.min(w, 520)); x.style.left = c[0] * w + 'px'; x.style.top = c[3] + 'px'; q.appendChild(x); });
		q.append(el('div', 'quay i-k k-c5')); var box = el('div', 'berths'), grid = []; q.appendChild(box);
		show.forEach(function (d, i) {
			var ws = d.items.map(function (x) { return wd(+x.gets.amount); }), many = ws.length > 1, lap = wide ? 0 : 24, span = many && !wide ? ws[ws.length - 1] + lap * (ws.length - 1) : ws.reduce(function (a, x) { return a + x; }, 0) + (ws.length - 1) * 6, hw = span / 2 + 8, x = -span / 2, hull = sv('svg', { 'class': 'hull', width: 1, height: 1, 'aria-hidden': 'true' }); grid.push(Math.max(span + 16, 92));
			hull.append(sv('path', { 'class': 'i0', d: 'M' + -hw + ' -16H' + (hw + 7) + 'Q' + (hw + 2) + ' -3 ' + (hw - 10) + ' 0H' + (-hw + 10) + 'Q' + (-hw + 1) + ' -4 ' + -hw + ' -16Z' }), sv('path', { 'class': 'i4', d: 'M' + (-hw - 1) + ' -19H' + (hw + 9) + 'v4.500H' + (-hw - 1) + 'Z' }));
			var sails = d.items.map(function (it, j) { var W1 = ws[j], h = W1 * 1.2, p = it.day.split(' '), under = many && !wide && j < ws.length - 1, s = el('span', 'sail', [el('span', 'leaf', under ? el('span', 'mo') : [el('span', 'mo', p[1]), el('b', 'dy', p[0]), h > 62 ? el('span', 'ye', p[2]) : null]), el('span', 'leaf back', under ? null : [el('b', '', U.k(many && !wide ? d.gets : it.gets)), el('span', '', 'in')])], { css: '--w:' + W1.toFixed(1) + 'px;width:' + W1.toFixed(1) + 'px;height:' + h.toFixed(1) + 'px;left:' + x.toFixed(1) + 'px' }); x += many && !wide ? lap : W1 + 6; return s; });
			d.up = far ? 10 + d.days / far * HI : 0; d.line = el('i', 'wait', null, { css: 'height:' + d.up.toFixed(0) + 'px;transform:translateY(' + d.up.toFixed(0) + 'px)' }); d.craft = el('span', 'craft i-k k-c5', [d.line, hull].concat(sails), { 'aria-hidden': 'true' });
			d.b = el('button', 'berth i-k k-c5', [d.craft, el('span', 'say', [el('b', '', U.fig(d.gets)), el('span', '', d.who + ', ' + d.wait)])], { type: 'button', 'data-boat': d.on, 'aria-label': U.plain(d.day + ', ' + d.wait + ': ' + U.fig(d.gets) + ' to ' + d.who + (many ? ', ' + ws.length + ' deposits' : ', ' + d.items[0].name)), go: function () { var same = sel === i && inn > i; sel = i; berth(same ? i : i + 1); story(); } }); box.appendChild(d.b);
		});
		box.style.gridTemplateColumns = grid.map(function (g) { return 'minmax(0,' + g.toFixed(0) + 'fr)'; }).join(' '); q.appendChild(el('p', 'how', 'The higher, the longer the wait')); berth(inn); story();
	}
	/* the first n days have come: their boats are at the quay, their leaves turned over, and the sum is what is in by then */
	function berth(n) {
		inn = n; days.forEach(function (d, i) { if (!d.b || !d.b.isConnected) return; var on = i < n; d.b.classList.toggle('in', on); d.craft.style.transform = 'translateY(' + (on ? 0 : -d.up).toFixed(1) + 'px)'; d.line.style.opacity = on ? 0 : 1; });
		U.empty(bits.paysum).append(el('b', '', U.fig(n ? days[n - 1].soFar : PO.total)), el('span', '', n ? 'in by ' + days[n - 1].day : 'from the next ' + PO.items.length + ' deposits'));
	}
	function boatsAt() { if (!bits.paysum) return; var n = days.filter(function (d) { return d.b && d.at <= month; }).length; if (n !== inn && (month || inn)) berth(n); }
	function flow(gets, s) {
		var g = +gets.amount, p = s.put && +s.put.amount; return [el('div', 'flow i-k k-c5', p ? [el('span', 'put', [el('span', '', 'Put in'), el('b', '', U.fig(s.put))], { css: 'flex:' + (U.hidden ? 1 : p / g) + ' 0 0' }), el('span', 'got', [el('span', '', 'Earned'), el('b', '', U.fig(s.earned))], { css: 'flex:' + (U.hidden ? 1 : (g - p) / g) + ' 0 84px' })] : el('span', 'not', [el('b', '', U.fig(gets) + ' pays out'), el('span', '', s.says || 'What was put in is not on record.')])),
			s.opened ? el('div', 'term i-k k-c5', [el('span', '', 'Opened ' + s.opened), el('span', 'ln', el('i', '', null, { css: 'transform:scaleX(' + s.gone + ')' }), { css: '--g:' + s.gone, 'aria-hidden': 'true' }), el('span', '', Math.round(s.gone * 100) + '% of the way')]) : null];
	}
	function story() {
		var d = days[sel], one = d.items[0], many = d.items.length > 1, s = d.story || {}; days.forEach(function (x, i) { if (x.b) { x.b.classList.toggle('on', i === sel); x.b.setAttribute('aria-pressed', i === sel); } });
		U.empty(bits.story).append.apply(bits.story, [el('p', 'hd', [el('b', '', many ? d.items.length + ' deposits at ' + one.place : one.name), el('span', '', d.day + (s.rate && !/%/.test(one.name) ? ', ' + s.rate + ' a year' : ''))])].concat(flow(d.gets, s)).filter(Boolean));
	}
	/* every payout there is, in the second sheet, year by year */
	function payouts() {
		var rows = K.all.assets.summary.maturing.rows, out = [], y = ''; rows.forEach(function (r) { var f = r.sub || r.fig, p = r.note.split(' \u00b7 '), yr = r.under || y, mine = PO.items.filter(function (i) { return i.id === r.id; })[0]; if (yr !== y) { y = yr; out.push(el('h3', 's-h', y)); }
			var b = el('button', 'r-row', [el('span', 'nm', r.title), el('span', 'am', U.fig(f)), el('span', 'no', p.slice(0, 2).join(', ').replace(new RegExp(' ' + y + '\\b'), '')), el('span', 'al', r.subText || (r.sub ? U.fig(r.fig) : ''))], { type: 'button', 'data-payout': r.id, 'aria-expanded': mine ? 'false' : null, go: function () { if (!mine) { fly('deposits', 'rec-' + r.id); return; } var on = b.getAttribute('aria-expanded') === 'true'; b.setAttribute('aria-expanded', !on); more.hidden = on; if (!on) K.play(more, [{ opacity: 0, transform: 'translateY(-8px)' }, { opacity: 1, transform: 'none' }], 240); } }), more = mine ? el('div', 'h-story in', flow(mine.gets, mine.story), { hidden: '' }) : null; out.push(b); if (more) out.push(more); });
		U.sheet('Every payout', out.concat(el('p', 'h-note', K.all.assets.summary.maturing.foot)), { sub: rows.length + ' deposits, the soonest first' });
	}

	/* ================= the largest, and the three sums ================= */
	function row(r) { var f = U.find(r.id); return el('button', 'r-row pic', [el('span', 'mk', f ? U.isle(f.g.id, 40) : null, { 'aria-hidden': 'true' }), el('span', 'nm', r.name), el('span', 'am', U.fig(r.fig)), el('span', 'no', r.note), el('span', 'al', f ? f.g.name : '')], { type: 'button', 'data-rec': r.id, go: function () { fly(f ? f.g.id : front, 'rec-' + r.id); } }); }
	function largest() { var L = pickOf(view).largest, n = U.empty(bits.large || (bits.large = el('section', 'h-sec h-large', null, { 'aria-labelledby': 'h-l' }))), cut = wide ? 7 : 3; n.append(el('div', 'u-head', [el('h2', 'mp-hl', L.title, { id: 'h-l' }), el('a', 'u-link', ['Assets', U.icon('right', 's')], { href: U.href('assets') })]), el('div', '', L.rows.slice(0, cut).map(row))); if (L.rows.length > cut) n.append(U.more('The ' + L.rows.length + ' largest', function () { U.sheet(L.title, L.rows.map(row), { sub: pickOf(view).own.note }); })); return n; }
	function sums() { var n = U.empty(bits.sums || (bits.sums = el('section', 'h-sec h-sums', null, { 'aria-label': 'Ready to spend, still to come, at maturity' }))), S = P.total.stats; [S[0], S[2], S[1]].forEach(function (s) { if (s) n.appendChild(el('div', '', [el('span', 'lb', s.label), s.change ? U.lit(s.change, '') : el('b', '', U.fig(s.fig)), el('span', 'no', s.note + (s.change ? ', ' + s.change.words : ''))])); }); return n; }
	function owed() { var n = U.empty(bits.owed || (bits.owed = el('section', 'h-sec h-owed', null, { 'aria-label': 'What is owed' }))); if (loans.length) n.appendChild(el('button', 'h-debts', [el('i', 'st', [el('i', ''), el('i', ''), el('i', '')], { 'aria-hidden': 'true' }), el('span', 'nm', 'What we owe'), el('b', +M[month].owed.amount >= 1e6 ? 'long' : '', U.fig(M[month].owed)), el('span', 'no', loans.length + (loans.length > 1 ? ' loans, the last ' : ' loan, ') + 'gone ' + (ends.length ? ends[ends.length - 1].say : '')), U.icon('right')], { type: 'button', 'data-loans': '', go: allLoans })); return n; }

	/* what is owed goes with the sun too */
	function owes() { var n = bits.owed && K.$('.h-debts', bits.owed); if (!n) return; var left = loans.filter(function (l) { return U.left(l, month); }).length; U.put(K.$('b', n), U.fig(M[month].owed)); K.$('.no', n).textContent = left ? left + (left > 1 ? ' loans, the last ' : ' loan, ') + 'gone ' + (ends.length ? ends[ends.length - 1].say : '') : 'every loan is paid off'; }

	/* ================= a loan, and all of them: the second sheet ================= */
	function loan(l) {
		var x = l.left[month], c = x && x.change, st = U.stones(0).filter(function (s) { return s.id === l.id; })[0], who = st && st.debt && st.debt.note ? st.debt.note.split(' \u00b7 ')[0] : ''; if (W && W.light) W.light(null);
		U.sheet(l.name, [el('p', 'h-sub', month ? 'left in ' + M[month].label : 'left to pay today'), el('div', 'facts', [['Each month', l.payment ? U.fig(l.payment).replace(' a month', '') : 'None', l.payment ? '' : 'no payment on record'], ['Paid off', l.endLabel, 'if every payment is made'], ['Of what we owe', (Math.round(l.part * 1000) / 10).toFixed(1) + '%', 'today'], ['Whose', who || 'Not said', U.held(l) ? 'hangs under Property' : 'lies on the ground']].map(function (f) { return el('div', '', [el('span', '', f[0]), el('b', '', f[1]), el('span', '', f[2])]); })), c ? el('p', 'h-note', [U.lit(c, ''), ' ' + U.note(c.note)]) : null, el('button', 'u-more', [loans.length > 1 ? 'All ' + loans.length + ' loans' : 'What is owed', U.icon('right')], { type: 'button', go: allLoans })].filter(Boolean), { tone: 'k-stone', big: x && month < l.atMonth ? U.fig(x.fig) : 'Paid off' });
	}
	function allLoans() { U.sheet('What is owed', loans.map(function (l) { var off = month >= l.atMonth; return el('button', 'r-row', [el('span', 'nm', l.name), el('span', 'am', off ? 'Paid off' : U.fig(gbp(U.left(l, month)))), el('span', 'no', l.payment ? U.fig(l.payment) : l.stays), el('span', 'al', l.ends)], { type: 'button', 'data-loan': l.id, go: function () { loan(l); } }); }), { tone: 'k-stone', big: U.fig(M[month].owed), sub: (month ? 'left in ' + M[month].label + '. ' : '') + P.line.clearText }); }

	/* ================= nearer: into the island in front, and on to Assets ================= */
	function fly(kind, more) { if (going) return; going = true; U.shut(); var to = U.href('assets', more || 'kind-' + kind); if (K.reduced() || !W) { location.href = to; return; } if (plates) plates.hide(true); sky.classList.add('goes'); W.near(kind); setTimeout(function () { location.href = to; }, 620); }
	addEventListener('pageshow', function (e) { if (e.persisted) { going = false; sky.classList.remove('goes'); if (plates) plates.hide(false); W.near(null); } });

	/* ================= the page ================= */
	function measure() {
		wide = isWide(); rec.classList.toggle('wide', wide); size.w = sky.clientWidth;
		if (wide) { sky.style.height = ''; } else { var s = K.scroller, r = sky.getBoundingClientRect(), top = r.top - (s ? s.getBoundingClientRect().top : 0) + (s ? s.scrollTop : 0), h = K.device === 'iphone' ? 874 : innerHeight, off = s ? s.getBoundingClientRect().top : 0; sky.style.height = Math.max(460, Math.round(h - top - off)) + 'px'; }
		size.h = sky.clientHeight;
	}
	/* where the clear sky begins. On a phone the shares and the sun step aside as the sheet comes up to half, so the islands are always seen over it */
	function folded() { return !wide && sky.dataset.sheet === 'half'; }
	function top() { return folded() ? $('two').offsetTop + 2 : MAX ? $('arc').offsetTop + (wide ? 92 : 74) : $('two').offsetTop + $('two').offsetHeight + (wide ? 34 : 14); }
	function pads(ms) {
		if (!W) return; var t = top(), c = stand && stand.cover ? stand.cover() : 0; if (wide) W.pad({ top: t, right: size.w - size.pic, bottom: $('dock').offsetHeight + 18, left: 0 }, ms); else W.pad({ top: Math.min(t, size.h - 200), right: 0, bottom: Math.min(c, size.h - t - 130), left: 0 }, ms);
	}
	function build() {
		if (stand) { stand.free(); stand = null; } if (plates) { plates.free(); plates = null; } if (W) { W.free(); W = null; } U.empty($('dock')); U.empty($('below')); bits = {}; measure(); kinds = U.kinds(); if (!kinds.length) { none(); return; } if (order(front) < 0) front = kinds[0].id;
		var body = el('div', 'h-body'), hd = head(); if (wide) { body.append(whose(), sums(), owed()); $('below').append(next(), largest()); bits.pay.classList.add('mp-card'); bits.large.classList.add('mp-card'); } else body.append(el('div', 'h-pick', pick), next(), whose(), largest(), sums(), owed());
		(wide ? $('below') : body).append(el('p', 'h-note end', (MAX ? 'Later months are ' + P.total.kept.replace(' value', ' values') + '. ' : '') + D.foot));
		stand = window.Sheet.stand({ into: sky, head: hd, body: body, heights: ['low', 'half', 'full'], at: 'low', half: 0.465, label: 'What is in front, and the rest of Home', onheight: function (h, px, was) { sky.dataset.sheet = h; pads(420); if (h !== was && (h === 'half' || was === 'half')) label(true); }, onswipe: function (d) { W.go(d); } });
		var card = stand.node || hd.parentNode; size.pic = wide ? size.w - Math.round(sky.getBoundingClientRect().right - (stand.node || hd.closest('.sh-card, .sheet, [data-sheet-card]') || hd).getBoundingClientRect().left) - 8 : size.w; if (!wide || size.pic < 300 || size.pic > size.w) size.pic = wide ? size.w - 352 : size.w; sky.style.setProperty('--pic', size.pic + 'px'); sky.classList.toggle('slim', size.pic < (wide ? 440 : 384)); sky.classList.toggle('tiny', size.pic < 350); $('dock').classList.toggle('row', wide && size.pic >= 660);
		if (wide && kinds.length < 2) $('dock').append(pick); else if (wide) $('dock').append(el('button', 'h-turn', U.icon('left'), { type: 'button', 'aria-label': 'Turn to the island before', go: function () { W.go(-1); } }), pick, el('button', 'h-turn', U.icon('right'), { type: 'button', 'aria-label': 'Turn to the next island', 'data-turn': '', go: function () { W.go(1); } }));
		total(0); curs(); W = U.world({ host: $('world'), kinds: kinds, stones: U.stones(0), sun: false });
		$('world').appendChild(el('div', 'sr-only', null, { role: 'img', 'aria-label': U.plain(kinds.length + ' islands in one sky, one for each kind of thing we own; the largest is ' + kinds.slice().sort(function (a, b) { return b.total - a.total; })[0].label + '. ' + (loans.length ? loans.length + ' stones are what is owed: those against homes hang under Property, the rest lie on the ground.' : 'Nothing is owed.')) }));
		arc(); W.on('front', faced); W.on('pick', function (e) { if (going) return; if (e.stone) { var l = loans.filter(function (x) { return x.id === e.stone; })[0]; if (l) loan(l); } else if (e.kind) { if (e.kind === front) fly(front); else turn(e.kind); } });
		plates = U.labels(W, [], { lead: function () { return front; }, box: function () { var a = $('arc'), c = stand && stand.cover ? stand.cover() : 0; return wide ? [14, a.offsetTop + 60, size.pic - 14, size.h - $('dock').offsetHeight - 22] : [10, folded() ? top() + 6 : a.offsetTop + 60, size.w - 10, size.h - c - 8]; }, avoid: function () { if (folded()) return []; var a = $('arc'), y = a.offsetTop, w = size.pic; return [[w / 2 - 130, y, 260, wide ? 86 : 72], [0, y, 70, 74], [w - 80, y, 80, 74]]; }, off: function () { return loans.filter(function (l) { return U.held(l) && U.left(l, month); }).map(function (l) { return l.id; }); } }); W.on('sky', function (c) { skyTop = c; heading(); }); heading();
		label(true); pads(0); W.go(front, { ms: 0 }); if (month) W.month(sent(month), 0); boats(); if (view !== 'all') { var v = view; view = 'all'; look(v); }
	}
	/* the page's heading stands on the same sky, with the haze that lies over its top */
	var skyTop = ''; function heading() { if (wide) { U.above(''); return; } var c = skyTop || 'var(--u-sky-a)'; U.above(root.classList.contains('t-dark') ? c : 'color-mix(in srgb, var(--mp-hero-ink) 32%, ' + c + ')'); }
	/* nothing here yet: the app's own first page says it better; this keeps the sky, and what is known */
	function none() { total(0); curs(); U.empty($('two')); $('cur').hidden = true; $('arc').hidden = true; heading(); if (!K.$('.u-none', sky)) sky.appendChild(U.none()); }
	function arrive() { if (K.reduced()) return; var orb = K.$('.orb', sun || sky), way = K.$('.way', sun || sky); K.play(orb, [{ transform: 'translate(-50%,-50%) scale(0.4) rotate(-60deg)' }, { transform: 'translate(-50%,-50%)' }], 620, { delay: 120, easing: K.ease.spring }); K.play(way, [{ strokeDasharray: '0 2' }, { strokeDasharray: '1 2' }], 800, { delay: 120 }); }
	build(); arrive(); U.eye(function () { view = 'all'; build(); });
	K.onPlay(function () { month = 0; view = 'all'; front = kinds[0].id; inn = 0; sel = 0; build(); arrive(); });
	var last = sky.offsetWidth + 'x' + isWide(), wait = 0; addEventListener('resize', function () { clearTimeout(wait); wait = setTimeout(function () { var now = sky.offsetWidth + 'x' + isWide(); if (now !== last) { last = now; build(); } else { measure(); if (W) W.fit(); pads(0); } }, 120); });
	/* night and day are two pictures: the world is built again for the other */
	new MutationObserver(function () { var d = root.classList.contains('t-dark'); if (W && W.o && W.o.night !== d) build(); }).observe(root, { attributes: true, attributeFilter: ['class'] });
	window.HOME = { go: jump, build: build, get world() { return W; } };
})();
