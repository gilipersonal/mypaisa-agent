/* MA-504, h2 "The sum, standing up": Home's page. The picture is window.Sum (h2/scene.js, with its flat twin in h2/flat.js); everything here is laid on it with P.at, and follows it frame by frame.
   Every figure, name and date is K.all.home's; what each card opens comes from K.all.assets and K.all.debts. Nothing is worked out here but the month a loan is at, which the server sends. */
(function () {
	'use strict';
	var D = K.data, P = D.page, M = P.months, MAX = M.length - 1, el = H.el, $ = H.host, root = document.documentElement, rec = document.getElementById('rec'), post = $('post'), cards = $('cards');
	var ALL = P.picks[0], OWN = P.total.figs[0].fig, loans = P.loans, month = 0, view = 'all', open = null, S = null, T = {}, C = {}, slide = null, draws = [];
	var NONE = location.hash.indexOf('none') > 0 || !!D.empty; addEventListener('hashchange', function () { if ((location.hash.indexOf('none') > 0) !== NONE && !D.empty) location.reload(); });
	function dark() { return root.classList.contains('t-dark'); }
	function wide() { return rec.clientWidth >= 700; }
	function pick(id) { return P.picks.filter(function (p) { return p.id === id; })[0] || ALL; }
	function href(page) { return (page === 'assets' ? '../../MA-503/views/p-assets-' : '../../MA-503/views/p-debts-') + K.device + '.html#' + (dark() ? 'dark' : 'light') + (K.reduced() ? '-calm' : '') + (location.hash.indexOf('flat') > 0 ? '-flat' : ''); }
	function short(l) { return l.short || l.name; }
	/* what ends when */
	var ends = []; loans.forEach(function (l) { var e = ends.filter(function (x) { return x.v === l.atMonth; })[0]; if (e) e.ids.push(l); else ends.push({ v: l.atMonth, say: l.endLabel, ids: [l] }); }); ends.sort(function (a, b) { return a.v - b.v; });
	function names(list) { var n = list.map(short); return n.length > 2 ? n.slice(0, 2).join(', ') + ' and ' + (n.length - 2) + ' more' : n.join(' and '); }
	function after(v) { return ends.filter(function (e) { return e.v > v; })[0] || null; }
	function left(l, v) { return v < l.atMonth && l.left[v] ? l.left[v] : null; }

	/* ================= nothing yet ================= */
	if (NONE) {
		root.classList.add('is-none'); post.classList.add('ready', 'no-sum'); H.put($('ownfg'), H.fig(H.gbp(0)));
		var g = H.sv('svg', { 'class': 'h-ghost', viewBox: '0 0 390 556', preserveAspectRatio: 'xMidYMin meet', 'aria-hidden': 'true' }), line = { fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-dasharray': '7 7', 'stroke-linejoin': 'round' };
		['M16 246H106V298H16Z M16 246L36 228H126L106 246 M126 228V280L106 298', 'M168 134H354V298H168Z M168 134L188 116H374L354 134 M374 116V280L354 298', 'M0 318H390'].forEach(function (d) { g.appendChild(H.sv('path', Object.assign({ d: d }, line))); }); $('pic').appendChild(g);
		post.appendChild(el('div', 'h-none', [el('b', '', 'Your sum will stand here'), el('p', '', 'Tell MyPaisa what you own and what you owe, and it builds this page as you go.'), el('a', '', [H.icon('chat'), 'Open the chat'], { href: '#' })])); ground(); return;
	}
	/* the heading of a phone's page takes the colour the picture's wall has at its top, whichever light it is drawn in */
	var tone = '', lit0 = false;
	function ground() {
		if (K.device === 'desk') return; var c = S && $('pic').querySelector('canvas'), css = 'var(--wall)', g;
		if (c) { try { g = document.createElement('canvas').getContext('2d'); g.canvas.width = g.canvas.height = 1; g.drawImage(c, 0, 0, c.width, Math.max(1, c.height * 0.01), 0, 0, 1, 1); g = g.getImageData(0, 0, 1, 1).data; if (g[3] > 250) css = 'rgb(' + g[0] + ',' + g[1] + ',' + g[2] + ')'; } catch (e) { /* the wall's own colour does */ } }
		else if (S) { c = $('pic').querySelector('stop'); if (c) css = c.getAttribute('stop-color') || css; } lit0 = css !== 'var(--wall)'; if (!lit0 && tone) return; if (css !== tone) { tone = css; H.ground(css, post.getBoundingClientRect().top - K.scroller.getBoundingClientRect().top + K.scroller.scrollTop + 60); }
	}

	/* ================= the three figures ================= */
	function door(words, page, name) { var a = el('a', '', [words, H.icon('right', 's')], { href: href(page) }); a.addEventListener('click', function (e) { enter(e, page, name); }); return a; }
	/* the block that is pressed comes nearer until it is the page it opens */
	function enter(e, page, name) { if (e && (e.metaKey || e.ctrlKey || e.shiftKey)) return; if (e) e.preventDefault(); var to = href(page); if (!S || !S.into || K.reduced()) { location.href = to; return; } post.classList.add('in'); [T.own, T.owe, T.net, $('dock')].forEach(function (n) { K.play(n, [{ opacity: 1 }, { opacity: 0 }], 200, { fill: 'forwards' }); }); S.into(name, 560).then(function () { location.href = to; }); }
	addEventListener('pageshow', function (e) { if (e.persisted && S && S.into) { S.into(null, 0); K.stop(); [T.own, T.owe, T.net, $('dock')].forEach(function (n) { n.getAnimations().forEach(function (a) { a.cancel(); }); }); } });
	function sum() {
		var p = pick(view), part = /^(member|country)/.test(view), m = M[month], lb = $('ownlb'), who;
		T.own = $('own'); T.owe = $('owe'); T.net = $('net'); post.classList.toggle('part', part);
		H.empty(lb); if (part) { who = all5().filter(function (x) { return x.id === view; })[0]; lb.append(el('h2', 'nm', p.own.title, { id: 'h-t' }), el('button', 'h-cur', ['Everyone', H.icon('x', 's')], { type: 'button', 'data-all': '', go: function () { look('all'); } })); }
		else { var h = el('h2', 'nm', door('We own', 'assets', 'owned'), { id: 'h-t' }), f = P.total.figs[1]; lb.append(h); if (f) lb.append(el('button', 'h-cur', [H.crore(f.fig), H.icon('right', 's')], { type: 'button', 'data-cur': '', 'aria-label': H.crore(f.fig) + ', in other currencies', go: currencies })); }
		H.put($('ownfg'), H.fig(p.own.fig));
		function change(c, key) { if (!c) return null; var n = el('div', 'chg', [T[key + 'Lit'] = H.lit(c), T[key + 'By'] = el('span', '', by(c))]); return n; }
		T.owe.replaceChildren.apply(T.owe, [el('div', 'lb', door('We owe', 'debts', 'owed')), el('p', 'fg', [el('span', 'sgn', '\u2212'), T.oweFig = el('span', '', H.fig(m.owed))]), change(m.owedChange, 'owe')].filter(Boolean));
		T.net.replaceChildren.apply(T.net, (part ? [el('p', 'fg', who ? who.pct : ''), el('div', 'lb', el('span', '', 'of what we own'))] : [el('div', 'lb', el('span', '', ['Ours ', T.pc = el('span', 'pc', m.oursPct)])), el('p', 'fg', [el('span', 'sgn', '='), T.netFig = el('span', '', H.fig(m.net))]), change(m.netChange, 'net')]).filter(Boolean));
		if (part) T.netFig = T.netLit = T.pc = null; T.size = '';
	}
	/* a figure is as large as what it stands on lets it be: worked out from the longest amount it will ever show, so it never changes size under the finger */
	function sizes() {
		var big = wide(), b = S.at('owned').box, pad = big ? 22 : 13, room = b[2] - b[0] - 2 * pad, left = b[0] - (big ? 28 : 16) - (big ? 18 : 10), part = post.classList.contains('part'), now = [Math.round(room), Math.round(left), part, H.hidden].join(); if (now === T.size) return; T.size = now;
		function fit(n, words, space, most) { /* hidden, one size for every amount: a size worked out from it would tell its length */ if (H.hidden) return Math.round(most * 0.84) + 'px'; var g = el('p', 'fg', null, { css: 'position:absolute;visibility:hidden;font-size:100px' }); g.textContent = words; n.appendChild(g); var w = g.offsetWidth; g.remove(); return Math.max(18, Math.min(most, space / Math.max(1, w) * 100)).toFixed(1) + 'px'; }
		var far = [OWN, M[0].net, M[MAX].net].map(H.fig).sort(function (a, b) { return b.length - a.length; })[0];
		T.net.querySelector('.fg').style.fontSize = part ? '' : fit(T.net, '= ' + far, room, big ? 50 : 32); T.owe.querySelector('.fg').style.fontSize = fit(T.owe, '\u2212 ' + H.fig(M[0].owed), left, big ? 44 : 26); $('ownfg').style.fontSize = fit(T.own, H.fig(OWN), T.own.clientWidth, big ? 118 : 76);
		T.hn = T.net.offsetHeight; T.nw = T.net.offsetWidth; T.hw = T.owe.offsetHeight; T.pad = pad; T.top = T.own.offsetTop + T.own.offsetHeight + (big ? 4 : 6);
	}
	function by(c) { var t = c.words, cut = ['more owed ', 'less owed ', 'less ', 'more '].filter(function (w) { return t.indexOf(w) === 0; })[0]; if (cut) t = t.slice(cut.length); if (t === 'than today') t = 'on today'; if (!wide() && t.indexOf('by ') === 0) t = 'by ' + t.slice(-4); return H.dots(t); }
	/* on a phone the change is said in thousands; pressed, it says it whole */
	var lit = H.lit; H.lit = function (c) { var n = lit(c), f = n.querySelector('.lit-f'), set = n.set; n.set = function (x) { set(x); if (!wide()) H.put(f, H.k(x.fig)); }; n.set(c); return n; };
	function currencies() { H.sheet('In other currencies', P.total.figs.map(function (f) { return el('div', 'r-row', [el('span', 'nm', { GBP: 'Pounds', INR: 'Rupees', USD: 'Dollars', EUR: 'Euros' }[f.currency] || f.currency), el('span', 'am', H.fig(f.fig)), el('span', 'no', f.rate || 'What everything is added up in')]); }).concat(el('p', 'u-note', D.rate))); }
	function numbers(was, ms) {
		var m = M[month]; if (!T.netFig) return; T.pc.textContent = ''; H.words(T.pc, m.oursPct); [['owe', m.owedChange], ['net', m.netChange]].forEach(function (q) { var n = T[q[0] + 'Lit']; if (!n) return; n.parentNode.style.visibility = q[1] ? '' : 'hidden'; if (q[1]) { n.set(q[1]); T[q[0] + 'By'].textContent = by(q[1]); } });
		if (ms && !H.hidden) { K.stop(); K.roll(T.oweFig, +M[was].owed.amount, +m.owed.amount, K.pounds, ms); K.roll(T.netFig, +M[was].net.amount, +m.net.amount, K.pounds, ms); } else { H.put(T.oweFig, H.fig(m.owed)); H.put(T.netFig, H.fig(m.net)); }
	}
	/* each figure stands on what it counts, on every frame */
	function put(n, x, y) { n.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0)'; }
	function lay() {
		if (!S || !T.owe) return; sizes(); var at = S.at('owned'), o = at.box, dy = at.deep[1], u = S.at('ours').box, w = S.at('owed').box, big = wide(), W = post.clientWidth, edge = big ? 28 : 16;
		put(T.owe, edge, Math.max(T.top, w[1] - dy - T.hw - (big ? 10 : 5)));
		/* ours is written on what is ours, and goes up with it; where that is too low to write on, it stands just above it, in the clear glass */
		var on = u[3] - u[1] >= T.hn + T.pad * 1.5, y = on ? u[1] + T.pad * 0.4 : Math.max(T.top, u[1] - T.hn - (u[1] - o[1] > T.hn + dy + 4 ? dy + 3 : T.pad * 0.6)); if (post.classList.contains('part')) { on = false; put(T.net, edge, Math.max(T.top, Math.min(u[1] + 4, o[3] - T.hn))); } else put(T.net, o[0] + T.pad, y); S.hush(on ? [o[0] + T.pad, y, o[0] + T.pad + T.nw, y + T.hn] : null);
		if (on !== T.on) { T.on = on; T.net.parentNode.classList.toggle('on', on); }
		if (T.end && loans.length) { var e = S.at('end').box, ex = Math.min(W - edge - T.end.offsetWidth, e[0] - T.end.offsetWidth / 2); T.end.classList.toggle('off', !after(month) || S.at('now').x > ex - 20); T.end.style.transform = 'translate3d(' + ex.toFixed(1) + 'px,' + (e[1] - T.end.offsetHeight - 21).toFixed(1) + 'px,0)'; }
		if (slide) { var l = S.at('line').box; slide.style.width = l[2] - l[0] + 'px'; slide.style.height = Math.max(44, l[3] - l[1]) + 'px'; put(slide, l[0], l[1]); }
		if (C.plate) { var b = S.at(open).box, pw = C.plate.offsetWidth, ph = C.plate.offsetHeight, px = Math.max(12, Math.min(W - pw - 12, (b[0] + b[2]) / 2 - pw / 2)), py = Math.max(60, (b[1] + b[3]) / 2 - ph / 2), over = px + pw > o[0] && py < y + T.hn + 4 && py + ph > y - 4; put(C.plate, px, py); } T.net.classList.toggle('hush', !!over && !post.classList.contains('part'));
	}

	/* ================= the months ================= */
	function dock() {
		var d = H.empty($('dock')), free = !loans.length && !+M[0].owed.amount; slide = null; post.classList.toggle('clear', free); T.end = $('end'); T.end.hidden = !loans.length;
		if (!loans.length || !MAX) { if (free) d.append(el('div', 'h-row', el('p', 'h-next still', el('span', 'tx', [el('span', 'w', 'Nothing owed'), el('span', 'n', 'All of it is ours')])))); return; }
		slide = el('div', 'h-slide', null, { role: 'slider', tabindex: 0, 'aria-label': 'Month', 'aria-valuemin': 0, 'aria-valuemax': MAX, 'data-slide': '' });
		slide.addEventListener('keydown', function (e) { var s = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 12, PageDown: -12 }[e.key], to = e.key === 'Home' ? 0 : e.key === 'End' ? MAX : s ? month + s : null; if (to === null) return; e.preventDefault(); go(to, Math.abs(to - month) > 1 ? 620 : 0); });
		C.back = el('button', 'h-back', H.icon('today'), { type: 'button', 'aria-label': 'Back to today', 'data-back': '', go: function () { go(0, 760); C.next.focus({ preventScroll: true }); } });
		C.when = el('span', 'w', ''); C.tell = el('span', 'n', ''); C.next = el('button', 'h-next', [el('span', 'tx', [C.when, C.tell]), H.icon('right')], { type: 'button', 'data-next': '', go: function () { var e = after(month); if (e) go(e.v, 760); } });
		T.end.textContent = H.dots('All paid off ' + ends[ends.length - 1].say);
		d.append(slide, el('div', 'h-row', [C.back, C.next])); when();
	}
	function when() {
		if (!slide) return; var e = after(month), here = ends.filter(function (x) { return x.v === month; })[0], m = M[month]; C.when.textContent = month ? m.label : 'Today'; C.back.hidden = !month; C.next.disabled = !e;
		say(C.tell, !e ? ['Nothing owed any more'] : here ? [names(here.ids) + ' paid off', here.ids.length > 1 ? here.ids.length + ' loans paid off' : short(here.ids[0])] : [names(e.ids) + (e.ids.length > 1 ? ' end ' : ' ends ') + e.say, (e.ids.length > 1 ? e.ids.length + ' loans end ' : 'The next loan ends ') + e.say]);
		slide.setAttribute('aria-valuenow', month); slide.setAttribute('aria-valuetext', H.plain(m.label + ', ' + H.fig(m.net) + ' ours, ' + H.fig(m.owed) + ' owed')); C.here = here;
	}
	/* the fullest of its words that fit on the line */
	function say(n, all) { all.some(function (t, i) { n.textContent = H.dots(t); return i === all.length - 1 || n.scrollWidth <= n.clientWidth + 1; }); }
	var saying = 0;
	function go(v, ms) { v = Math.max(0, Math.min(MAX, v)); if (v === month) return; var was = month; month = v; if (/^(member|country)/.test(view)) look('all'); if (open) drawer(null); if (ms !== undefined) S.month(v, K.reduced() ? 0 : ms); numbers(was, ms); when(); debts(ms); clearTimeout(saying); saying = setTimeout(function () { var m = M[month]; H.say(m.label + ': ' + H.fig(m.net) + ' ours, ' + H.fig(m.owed) + ' owed' + (C.here ? '. ' + names(C.here.ids) + ' paid off' : '')); }, 500); }

	/* ================= a drawer out of the block ================= */
	function drawer(id) {
		var was = open; open = id; if (S.opened !== id) S.open(id); C.plate = null; H.empty($('drawer')); if (was !== id) pressed();
		if (!id) { if (was && kindOf(was) && view.slice(0, 4) === 'kind') { view = 'all'; whose(true); largest(true); } return; }
		var k = kindOf(id), l = loans.filter(function (x) { return x.id === id; })[0], name = k ? k.label : l ? short(l) : 'Smaller loans', f = k ? k.fig : l ? (left(l, month) || { fig: H.gbp(0) }).fig : null;
		C.plate = el('a', 'h-plate ' + (k ? 'i-f k-' + k.tone : 'i-navy'), [k ? H.pic(H.type('', k.tone), 34, { tone: 'cream' }) : l ? H.pic(H.type(l.id), 34, { night: true }) : null, el('span', 'tx', [el('span', 'n', k ? name + ' ' + k.pct : name), f ? el('b', 'v', H.fig(f)) : null]), H.icon('right')], { href: href(k ? 'assets' : 'debts'), 'data-plate': '' }); $('drawer').appendChild(C.plate); lay(); K.play(C.plate, [{ opacity: 0 }, { opacity: 1 }], 200, { delay: 120 });
		if (k) { view = 'kind:' + id; sumIfPart(); whose(true); largest(true); } H.say(name + (f ? ', ' + H.fig(f) : ''));
	}
	function sumIfPart() { if (post.classList.contains('part')) { S.part(null); sum(); lay(); assets(); } }
	function kindOf(id) { return ALL.own.kinds.filter(function (k) { return k.id === 'kind:' + id; })[0] || null; }
	function pressed() { K.$$('.band', cards).forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.id === open); }); }
	/* one person or one country: the block keeps only their part of each kind */
	function look(id) {
		if (open) { open = null; S.open(null); C.plate = null; H.empty($('drawer')); pressed(); } view = id === view ? 'all' : id; var p = pick(view), part = /^(member|country)/.test(view), sh = null;
		if (part) { if (month) { month = 0; S.month(0, 300); when(); debts(0); } sh = {}; p.own.kinds.forEach(function (k) { sh[k.id.slice(5)] = +k.fig.amount / +OWN.amount; }); }
		S.part(sh, 520); sum(); lay(); if (part) K.play($('ownfg'), [{ opacity: 0.2 }, { opacity: 1 }], 220); assets(); whose(true); largest(true); H.say(part ? p.own.title + ', ' + H.fig(p.own.fig) : 'Everyone, ' + H.fig(OWN));
	}

	/* ================= the cards ================= */
	function head(words, page, name, side) { return el('div', 'hd', [el('h3', '', page ? (function () { var a = el('a', 'u-link', [words, H.icon('right', 's')], { href: href(page) }); if (name) a.addEventListener('click', function (e) { enter(e, page, name); if (S.into && K.scroller) K.scroller.scrollTo({ top: 0, behavior: 'smooth' }); }); return a; })() : el('span', 'u-link', words)), side ? el('span', 'sd', side) : null]); }
	function stat(id) { return P.total.stats.filter(function (s) { return s.id === id; })[0] || null; }
	function two(a, b) { function one(s, cls) { return s ? el('div', cls, [el('dt', '', s.label), el('dd', '', H.fig(s.fig))]) : null; } return el('dl', 'two ft', [one(a, ''), one(b, 'rt')]); }
	function assets() {
		var p = pick(view), part = /^(member|country)/.test(view), who = part && all5().filter(function (x) { return x.id === view; })[0];
		C.assets.replaceChildren(head('Assets', 'assets', 'owned', who ? who.label : (K.all.assets.head.match(/^\d+/) || [''])[0] + ' in all'), el('div', 'bands', (part ? p : ALL).own.kinds.filter(function (k) { return +k.fig.amount > 0; }).map(function (k) { var id = k.id.slice(5); return el('button', 'band i-f k-' + k.tone, [H.pic(H.type('', k.tone), wide() ? 28 : 38, { tone: 'cream' }), el('span', '', k.label), el('span', 'pc', k.pct), el('b', '', H.fig(k.fig))], { type: 'button', 'data-id': id, 'aria-pressed': open === id, go: function () { if (/^(member|country)/.test(view)) look('all'); drawer(open === id ? null : id); toPicture(); } }); })), /* what one person can spend is not sent, so for a person the household's whole stands here instead */
			part ? two({ label: 'Household', fig: OWN }, null) : two(stat('ready'), stat('maturity')));
	}
	/* on a phone the picture may be off the screen when a card changes it */
	function toPicture() { if (wide() || !K.scroller) return; if (K.scroller.scrollTop > 180) K.scroller.scrollTo({ top: 0, behavior: K.reduced() ? 'auto' : 'smooth' }); }
	var shown = '';
	function debts(ms) {
		if (!C.debts) return; var live = loans.filter(function (l) { return left(l, month); }), most = Math.max.apply(null, loans.map(function (l) { return +l.left[0].fig.amount; }).concat(1)), rows = live.slice().sort(function (a, b) { return +left(b, month).fig.amount - +left(a, month).fig.amount; }).slice(0, 3);
		/* a place a loan leaves is taken by the last one that was paid off, ticked */
		var done = live.length && rows.length < 3 ? loans.filter(function (l) { return !left(l, month); }).sort(function (a, b) { return b.atMonth - a.atMonth; }).slice(0, 3 - rows.length) : [], key = rows.map(function (l) { return l.id; }).join() + '/' + done.map(function (l) { return l.id; }).join() + H.hidden;
		function bar(l) { return 'scaleX(' + (H.hidden ? 0.7 : Math.max(0.012, +left(l, month).fig.amount / most)) + ')'; }
		C.count.textContent = !live.length ? '' : month ? live.length + ' of ' + loans.length + ' left' : loans.length + (loans.length === 1 ? ' loan' : ' loans');
		if (key !== shown || !C.rows.length) {
			var nodes = rows.map(function (l) { return el('div', 'loan', [el('span', 'n', short(l)), l.b = el('b', '', H.fig(left(l, month).fig)), H.pic(H.type(l.id), wide() ? 30 : 34, { night: true }), el('span', 'ln', l.i = el('i', '', null, { css: 'transform:' + bar(l) }), { 'aria-hidden': 'true' })], { 'data-loan': l.id }); })
				.concat(done.map(function (l) { return el('div', 'loan done', [el('span', 'n', short(l)), el('b', '', [H.icon('check', 's'), 'Paid off']), H.pic(H.type(l.id), wide() ? 30 : 34, { night: true })], { 'data-loan': l.id }); }));
			if (!live.length) nodes = [el('div', 'free', [el('p', '', loans.length ? 'All paid off' : 'Nothing owed'), loans.length ? el('div', 'freed', loans.slice(0, 9).map(function (l) { return H.pic(H.type(l.id), 34, { night: true }); })) : null])];
			K.flip(function () { var o = {}; K.$$('.loan', C.list).forEach(function (n) { o[n.dataset.loan] = n; }); return o; }, function () { C.list.replaceChildren.apply(C.list, nodes); }, ms === 0 ? 1 : 380); if (!live.length) K.$$('.freed .pic', C.list).forEach(function (n, i) { K.play(n, [{ opacity: 0, transform: 'translateY(10px) scale(0.8)' }, { opacity: 1, transform: 'none' }], 360, { delay: i * 40 }); }); C.rows = live.length ? rows : []; shown = key;
		} else rows.forEach(function (l) { H.put(l.b, H.fig(left(l, month).fig)); l.i.style.transform = bar(l); });
	}
	function allLoans() {
		var most = Math.max.apply(null, loans.map(function (l) { return +l.left[0].fig.amount; })), notes = new Map(); K.all.debts.groups.forEach(function (g) { g.rows.forEach(function (r) { notes.set(r.id, r.note); }); }); var hero = K.all.debts.summary.hero.parts.filter(function (p) { return p.id === 'month'; })[0];
		H.sheet('Every loan', loans.map(function (l) { var x = left(l, month); return el('a', 'r-row has', [H.pic(H.type(l.id), 40), el('span', 'nm', l.name), el('span', 'am', x ? H.fig(x.fig) : 'Paid off'), el('span', 'no', notes.get(l.id) || l.ends), el('span', 'al', month ? (x ? 'left' : l.endLabel) : Math.round(l.part * 100) + '% of it'), el('span', 'ln', el('i', '', null, { css: 'transform:scaleX(' + (!x ? 0 : H.hidden ? 0.7 : Math.max(0.006, +x.fig.amount / most)) + ')' }), { 'aria-hidden': 'true' })], { href: href('debts') }); }).concat(el('p', 'u-note', P.line && P.line.clearText || '')), { tone: 'stone', sub: M[month].label + ' \u00b7 ' + H.fig(M[month].owed) + (hero && !month ? ' \u00b7 ' + H.fig(hero.fig) + ' a month' : '') });
	}

	/* ---------- what pays out: a calendar whose leaf turns, and money that goes up into the block ---------- */
	var days = [], sel = 0; (P.payouts && P.payouts.items || []).forEach(function (i) { var d = days.filter(function (x) { return x.on === i.on; })[0]; if (!d) { d = { on: i.on, day: i.day, wait: i.wait, items: [], gets: i.gets, story: i.story, soFar: i.soFar }; days.push(d); } d.items.push(i); d.soFar = i.soFar; });
	days.forEach(function (d) { var t = (P.payouts.together || []).filter(function (x) { return x.on === d.on; })[0]; if (t) { d.gets = t.gets; d.story = t.story; } });
	function face(d, cls) { var q = d.day.split(' '); return [el('span', 'mo', q[1] + ' ' + q[2]), el('span', 'bd', [el('span', 'da', q[0]), H.pic(H.type(d.items[0].id, 'c5'), wide() ? 42 : 50, { night: false })]), el('span', 'in', d.wait)]; }
	function what(d) { return d.items.length > 1 ? d.items.length + ' deposits \u00b7 ' + d.items[0].whose : d.items[0].whose + ' \u00b7 ' + d.items[0].place; }
	function payouts() {
		if (!C.pays) return; var kids = [head('Pays out next')], come = stat('to_come');
		if (!days.length) kids.push(el('p', 'free', 'No deposit is due'));
		else { var d = days[sel]; C.leaf = el('button', 'leaf', face(d), { type: 'button', 'data-leaf': '', 'aria-label': d.day + ', ' + H.fig(d.gets) + ', ' + what(d), go: function () { story(days[sel]); } }); kids.push(C.lw = el('div', 'leaf-w', C.leaf), C.pay = el('p', 'pays', [el('b', '', H.fig(d.gets)), el('span', '', what(d))]), el('p', 'come ft', come ? [el('b', '', H.fig(come.fig)), ' to come'] : ''), el('div', 'pair', [el('button', 'u-more', 'All ' + K.all.assets.summary.maturing.rows.length, { type: 'button', 'data-pays': '', 'aria-label': 'Every payout', go: allPays }), days.length > 1 ? el('button', 'u-more nx', H.icon('right'), { type: 'button', 'data-turn': '', 'aria-label': 'The next payout', go: turn }) : null])); }
		C.pays.replaceChildren.apply(C.pays, kids);
	}
	function turn() {
		var was = days[sel], off = el('div', 'leaf off', face(was)), from = C.pay.firstChild.getBoundingClientRect(); sel = (sel + 1) % days.length; payouts(); C.pays.querySelector('[data-turn]').focus({ preventScroll: true }); var d = days[sel]; H.say(d.day + ', ' + H.fig(d.gets) + ', ' + what(d)); if (K.reduced()) return;
		C.lw.appendChild(off); K.play(off, [{ opacity: 1, transform: 'rotateX(0deg)' }, { opacity: 1, transform: 'rotateX(96deg)' }], 420, { easing: 'cubic-bezier(0.5, 0, 0.8, 0.6)', fill: 'both' }).then(function () { off.remove(); }); K.play(C.pay, [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], 300, { delay: 160 });
		if (!sel || H.hidden) return; var o = S.at('owned').box, r = post.getBoundingClientRect(), x = r.left + (o[0] + o[2]) / 2 - 50, y = r.top + o[1] - 18; if (y < 60) return;
		var fly = el('span', 'k-over fly', '+' + H.fig(was.gets), { 'aria-hidden': 'true' }); document.body.appendChild(fly); var a = 'translate(' + from.left + 'px,' + from.top + 'px)', mid = 'translate(' + (from.left * 0.4 + x * 0.6) + 'px,' + (Math.min(from.top, y) - 30) + 'px)'; K.play(fly, [{ transform: a, opacity: 1 }, { transform: mid, opacity: 1, offset: 0.55 }, { transform: 'translate(' + x + 'px,' + y + 'px)', opacity: 1, offset: 0.92 }, { transform: 'translate(' + x + 'px,' + (y + 14) + 'px)', opacity: 0 }], 820, { easing: 'cubic-bezier(0.4, 0, 0.2, 1)', fill: 'both' }).then(function () { fly.remove(); });
	}
	function story(d) {
		var s = d.story || {}; H.sheet(d.day, d.items.map(function (i) { var q = i.story || {}; return el('div', 'r-row has', [H.pic(H.type(i.id, 'c5'), 40), el('span', 'nm', i.name), el('span', 'am', H.fig(i.gets)), el('span', 'no', i.whose + (q.opened ? ' \u00b7 opened ' + q.opened : '') + (q.rate && i.name.indexOf('%') < 0 ? ' \u00b7 ' + q.rate : '')), q.put && d.items.length > 1 ? el('span', 'al', H.fig(q.earned) + ' earned') : null, q.gone != null ? el('span', 'ln', el('i', '', null, { css: 'transform:scaleX(' + q.gone + ')' }), { 'aria-hidden': 'true' }) : null]); }).concat(el('p', 'u-note', s.put ? H.fig(s.put) + ' put in, ' + H.fig(s.earned) + ' earned.' : s.says || 'What was put in is not on record.'), d === days[0] ? [] : el('p', 'u-note', 'By then ' + H.fig(d.soFar) + ' will have paid out.')), { tone: 'c5', sub: H.fig(d.gets) + ' \u00b7 ' + d.wait });
	}
	function allPays() {
		var mat = K.all.assets.summary.maturing, out = [], y = '', come = stat('to_come'); mat.rows.forEach(function (r) { var f = r.sub || r.fig, q = r.note.split(' \u00b7 '), yr = r.under || y; if (yr !== y) { y = yr; out.push(el('h3', 'u-h', y)); } out.push(el('div', 'r-row has', [H.pic(H.type(r.id || r.record, 'c5'), 40), el('span', 'nm', r.title), el('span', 'am', f ? H.fig(f) : ''), el('span', 'no', q.slice(0, 2).join(' \u00b7 ')), r.subText ? el('span', 'al', r.subText) : null])); });
		H.sheet('Every payout', out.concat(el('p', 'u-note', mat.foot)), { tone: 'c5', sub: come ? H.fig(come.fig) + ' still to come ' + (come.change ? come.change.words : '') : '' });
	}

	/* ---------- whose it is, and where ---------- */
	function all5() { return ALL.whose.members.concat(ALL.whose.countries); }
	function whose(move) {
		if (!C.whose) return; var p = pick(view), a = ALL.whose.members, b = ALL.whose.countries, part = /^(member|country)/.test(view), src = part ? ALL.whose : p.whose, of = new Map(); src.members.concat(src.countries).forEach(function (x) { of.set(x.id, x); });
		var first = !C.cols, most = Math.max.apply(null, src.members.concat(src.countries).map(function (x) { return x.share; }).concat(0.01));
		if (first) { C.cols = el('div', 'cols five', [].concat(a.map(col), el('i', ''), b.map(col)), { css: '--a:' + a.length + ';--b:' + b.length }); C.whose.replaceChildren(el('div', 'hd', [el('h3', '', el('span', 'u-link', 'Whose, and where')), C.of = el('span', 'sd', '')]), C.cols); }
		C.of.textContent = view.slice(0, 4) === 'kind' ? pick(view).whose.sub : '';
		K.$$('.col', C.cols).forEach(function (n) { var x = of.get(n.dataset.id) || { share: 0, pct: '0%', fig: H.gbp(0), label: n.dataset.name }; n.style.setProperty('--s', H.hidden ? 0.7 : (x.share / most).toFixed(4)); H.put(n.children[0], x.pct); H.put(n.children[3], H.k(x.fig)); n.setAttribute('aria-pressed', n.dataset.id === view); n.setAttribute('aria-label', H.plain(x.label + ', ' + H.fig(x.fig) + ', ' + x.pct)); });
	}
	function col(x) { return el('button', 'col', [el('span', 'pc', ''), el('i', 'up'), el('span', 'n', x.label === 'United Kingdom' ? 'UK' : x.label), el('span', 'v', '')], { type: 'button', 'data-id': x.id, 'data-name': x.label, go: function () { look(x.id); toPicture(); } }); }

	/* ---------- the largest ---------- */
	function largest(move) {
		if (!C.big) return; var p = pick(view), rows = p.largest.rows, most = rows.length ? +rows[0].fig.amount : 1, top = rows.slice(0, 3), nodes = top.map(function (r) { return el('a', 'big k-f k-' + r.tone, [el('span', 'st', [H.pic(H.type(r.id, r.tone), wide() ? 44 : 54), el('i', '')], { 'aria-hidden': 'true' }), el('b', '', H.fig(r.fig)), el('span', 'n', r.name)], { href: href('assets'), 'data-big': r.id, css: '--s:' + (H.hidden ? 0.7 : +r.fig.amount / most) }); });
		C.big.replaceChildren(el('div', 'hd', [el('h3', '', el('span', 'u-link', p.largest.title)), rows.length > 3 ? el('button', 'u-more sm', 'All ' + rows.length, { type: 'button', 'data-bigs': '', 'aria-label': 'The largest ' + rows.length, go: function () { H.sheet(p.largest.title, rows.map(function (r) { return el('a', 'r-row has', [H.pic(H.type(r.id, r.tone), 40), el('span', 'nm', r.name), el('span', 'am', H.fig(r.fig)), el('span', 'no', r.note || '')], { href: href('assets') }); })); } }) : null]), el('div', 'bigs', nodes));
		if (move) nodes.forEach(function (n, i) { K.play(n.querySelector('i'), [{ transform: 'scaleY(0)' }, { transform: 'scaleY(1)' }], 420, { delay: i * 45 }); K.play(n.querySelector('.pic'), [{ opacity: 0, transform: 'translateY(-14px)' }, { opacity: 1, transform: 'none' }], 420, { delay: 90 + i * 45, easing: K.ease.snappy }); });
	}

	/* ================= the page ================= */
	function build() {
		sum(); dock(); C.cols = null; C.rows = []; shown = '';
		cards.replaceChildren(C.assets = el('section', 'card plain c-assets all-p'), C.debts = el('section', 'card i-navy c-debts'), C.pays = el('section', 'card i-f k-c5 c-pays'), C.whose = el('section', 'card k-gold c-whose all-p'), C.big = el('section', 'card plain c-big all-p all-d'));
		var dh = head('Debts', 'debts', 'owed', ' '); C.count = dh.lastChild; C.list = el('div', 'loans'); C.debts.append(dh, C.list); if (loans.length) C.debts.append(el('button', 'u-more ft', 'Every loan', { type: 'button', 'data-loans': '', go: allLoans }));
		assets(); debts(0); payouts(); whose(); largest();
	}
	/* where much is owed the sum needs a line of its own above the blocks; hidden, nothing says so */
	function pad() { var b = wide(), deep = !H.hidden && +M[0].owed.amount > 0.6 * +OWN.amount ? (b ? 128 : 96) : 0; return b ? { top: 168 + deep, right: 28, bottom: 102, left: 28 } : { top: 122 + deep, right: 16, bottom: 84, left: 16 }; }
	function picture() {
		var make = window.Sum || window.SumCore, data = { owned: +OWN.amount, owed: M.map(function (m) { return +m.owed.amount; }), months: M.map(function (m) { return m.label; }), parts: ALL.own.kinds.map(function (k) { return { id: k.id.slice(5), label: k.label, tone: k.tone, share: k.share }; }), loans: loans.map(function (l) { return { id: l.id, name: short(l), ends: l.atMonth, owed: M.map(function (m, i) { var x = left(l, i); return x ? +x.fig.amount : 0; }) }; }) };
		S = make({ host: $('pic'), night: dark(), calm: K.reduced(), flat: K.flat(), hidden: H.hidden, data: data, ends: ends.map(function (e) { return [e.v, names(e.ids)]; }) }); S.pad(pad()); window.HOME = { picture: S, go: go, look: look };
		S.on('frame', lay); S.on('month', function (v) { go(v); }); S.on('press', function (id) { if (id === 'owned') enter(null, 'assets', 'owned'); else if (id === 'owed') enter(null, 'debts', 'owed'); else drawer(S.opened === undefined ? (open === id ? null : id) : S.opened); });
		S.on('frame', function () { if (!lit0) ground(); }); S.on('ready', function () { lay(); post.classList.add('ready'); });
	}
	var arrived = false;
	function arrive() {
		if (K.reduced()) { arrived = true; post.classList.add('ready'); return; } S.arrive(); arrived = false; setTimeout(function () { arrived = true; lay(); }, 920);
		[[T.owe, 800], [T.net, 740], [T.end, 700]].forEach(function (q) { K.play(q[0], [{ opacity: 0 }, { opacity: 1 }], 180, { delay: q[1] }); });
		K.$$('.card', cards).forEach(function (c, i) { K.play(c, [{ opacity: 0, transform: 'translateY(26px)' }, { opacity: 1, transform: 'none' }], 420, { delay: 180 + i * 45 }); });
		K.$$('.band', cards).forEach(function (b, i) { K.play(b, [{ transform: 'translateX(-104%)' }, { transform: 'none' }], 420, { delay: 260 + i * 45 }); }); K.$$('.col .up, .big .st i', cards).forEach(function (b, i) { K.play(b, [{ transform: 'scaleY(0)' }, { transform: 'scaleY(1)' }], 460, { delay: 380 + Math.min(i, 7) * 45 }); });
	}
	build(); ground(); picture(); arrive();
	H.eye(function () { S.hide(H.hidden); S.pad(pad()); build(); if (open) drawer(open); lay(); }); K.onPlay(function () { month = 0; view = 'all'; open = null; S.open(null, 0); S.part(null, 0); S.month(0, 0); C.plate = null; H.empty($('drawer')); build(); lay(); arrive(); });
	new MutationObserver(function () { lit0 = false; if (S.night) S.night(dark()); H.repaint(); K.$$('a[href*="views/"]').forEach(function (a) { a.setAttribute('href', href(a.href.indexOf('debts') > 0 ? 'debts' : 'assets')); }); }).observe(root, { attributes: true, attributeFilter: ['class'] });
	var size = rec.clientWidth; new ResizeObserver(function () { if (rec.clientWidth === size) return; var was = size >= 700; size = rec.clientWidth; if (was !== wide()) { build(); if (open) drawer(open); } S.pad(pad(), 0); S.fit(); lay(); }).observe(rec);
	addEventListener('keydown', function (e) { if (e.key === 'Escape' && !(window.Sheet && Sheet.now())) { if (open) drawer(null); else if (view !== 'all') look('all'); } });
})();
