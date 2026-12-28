/* MA-491, 2a on the Assets page. Three joined places, one set of drawings (tags.js):
   - the dark card's three figures carry the drawings of the tags they are the sum of, and each is a press;
   - the key stands over the kinds, with a count for each tag, and a press shows only those;
   - every record's row says both words, what telling first: how near it is to cash, then whether it can be moved.
   A press changes what the list holds; the kinds and the rows that stay travel to their new place. */
(function () {
	'use strict';
	var D = K.data, G = window.TAGS, info = G.info, desk = K.device === 'desk', NS = 'http://www.w3.org/2000/svg';
	var NAT = ['immovable', 'movable'], LIQ = ['liquid', 'marketable', 'fixed_term', 'locked_in', 'illiquid'], ALL = NAT.concat(LIQ);
	/* the dark card's three, and the tags each is the sum of */
	var SUM = {
		now: { word: 'Liquid now', of: ['liquid', 'marketable'], means: 'Cash today, or cash in a few days by a sale.' },
		fixed_term: { word: 'Fixed term', of: ['fixed_term'] },
		locked: { word: 'Locked', of: ['locked_in', 'illiquid'], means: 'Not before a date or an age, or only by a sale.' }
	};
	var card = document.getElementById('rec'), nav = K.$('nav', card), hidden = false, only = null, opened = null, sheet = null, rowsOf = {}, kinds = {};
	function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
	function add(at) { for (var i = 1; i < arguments.length; i++) if (arguments[i]) at.appendChild(arguments[i]); return at; }
	function sv(name, at) { var n = document.createElementNS(NS, name); Object.keys(at).forEach(function (k) { n.setAttribute(k, at[k]); }); return n; }
	function lc(paths, cls) { var s = sv('svg', { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true', 'class': 'lc ' + (cls || '') }); paths.forEach(function (p) { s.appendChild(p[0] === 'c' ? sv('circle', { cx: 12, cy: 12, r: 10 }) : sv('path', { d: p })); }); return s; }
	function money(f) { return (f.currency === 'INR' ? '\u20b9' : '\u00a3') + Number(f.amount).toLocaleString(f.currency === 'INR' ? 'en-IN' : 'en-GB'); }

	/* ---- Hide amounts: every amount on the page is a node of its own, and the app's mask takes its place ---- */
	function amt(t, cls) { var n = el('span', 'lt-amt' + (cls ? ' ' + cls : '')); n.dataset.say = t; veil(n); return n; }
	function veil(n) { var t = n.dataset.say; n.classList.toggle('mp-mask', hidden); if (hidden) { n.dataset.ccy = /\u20b9/.test(t) ? 'INR' : 'GBP'; n.textContent = ''; } else n.textContent = t; }
	(function () {
		var at = /([\u2212\u25b2\u25bc]?\s?[\u20b9\u00a3][\d,.]*\d[km]?)/, w = document.createTreeWalker(K.$('.mp-shell-main') || document.body, NodeFilter.SHOW_TEXT), found = [];
		while (w.nextNode()) if (at.test(w.currentNode.data) && w.currentNode.data.indexOf('at \u00a31 =') < 0 && !w.currentNode.parentElement.closest('script,template,.vcoin')) found.push(w.currentNode);
		found.forEach(function (n) { var f = document.createDocumentFragment(); n.data.split(/([\u20b9\u00a3][\d,.]*\d[km]?)/).forEach(function (t, i) { if (i % 2) f.appendChild(amt(t)); else if (t) f.appendChild(document.createTextNode(t)); }); n.replaceWith(f); });
	})();
	var shell = K.device === 'iphone' && document.getElementById('device').shadowRoot, eye = shell ? shell.querySelector('[aria-label="Hide amounts"]') : K.$('[data-testid="mp.head.hide"]');
	if (eye) eye.addEventListener('click', function () {
		hidden = !hidden; eye.setAttribute('aria-pressed', String(hidden)); K.$$('.lt-amt').forEach(veil);
		K.$$('[aria-label*="\u00a3"],[aria-label*="\u20b9"],[data-spoken]').forEach(function (n) { if (!n.dataset.spoken) n.dataset.spoken = n.getAttribute('aria-label'); n.setAttribute('aria-label', hidden ? n.dataset.spoken.replace(/[\u20b9\u00a3][\d,.]*\d/g, 'amount hidden') : n.dataset.spoken); });
	});

	/* ---- which records ---- */
	function has(r, k) { return !k || r.tags.nature === k || (SUM[k] ? SUM[k].of.indexOf(r.tags.liquidity) >= 0 : r.tags.liquidity === k); }
	function count(k) { return SUM[k] ? SUM[k].of.reduce(function (n, x) { return n + (D.counts[x] || 0); }, 0) : D.counts[k] || 0; }
	function total(k) { return SUM[k] ? SUM[k].of.reduce(function (n, x) { return n + (D.sums[x] || 0); }, 0) : D.sums[k] || 0; }
	function parent(k) { return Object.keys(SUM).filter(function (s) { return SUM[s].of.indexOf(k) >= 0; })[0]; }
	function word(k) { return SUM[k] ? SUM[k].word : info(k).word; }
	function records(n) { return n + (n === 1 ? ' record' : ' records'); }

	/* ---- a record's row: the app's own, with the tags beside the line under its name ---- */
	function minipic(p) {
		var s = sv('svg', { viewBox: '0 0 48 48', 'aria-hidden': 'true', 'class': 'minipic', 'data-pic': p.kind }), h = p.share || 0, i, g;
		function r(c, x, y, w, hh, at) { at.appendChild(sv('rect', { 'class': c, x: x, y: y, width: w, height: hh })); }
		function d(c, v) { s.appendChild(sv('path', { 'class': c, d: v })); }
		if (p.kind === 'house') { d('m-fig', 'M3 23 24 5 45 23Z'); r('m-fig', 9, 23, 30, 21, s); r('m-loan', 9, 44 - 21 * h, 30, 21 * h, s); }
		else if (p.kind === 'floors') for (i = 0; i < 6; i++) r((i + 1) / 6 <= h ? 'm-fig' : 'm-soft', 12, 38 - i * 6.6, 24, 5, s);
		else if (p.kind === 'steps') for (i = 0; i < 6; i++) { g = sv('g', (i + 0.5) / 6 > h ? { 'class': 'm-next' } : {}); r('m-in', 4 + i * 7, 26, 5.5, 18, g); if (p.up && i) r('m-up', 4 + i * 7, 25 - i * 3.4, 5.5, i * 3.4, g); s.appendChild(g); }
		else if (p.kind === 'months') for (i = 0; i < 25; i++) r(i / 25 < h ? 'm-up' : 'm-soft', 5 + (i % 5) * 8, 5 + Math.floor(i / 5) * 8, 6, 6, s);
		else if (p.kind === 'block') { r(p.up === false ? 'm-down' : 'm-up', 6, 6, 36, 38 * (1 - h), s); r('m-in', 6, 6 + 38 * (1 - h), 36, 38 * h, s); }
		else if (p.kind === 'pension' && p.points) { var q = p.points.map(function (v, n) { return [4 + 38 / (p.points.length - 1) * n, 42 - 34 * v]; }); d('m-line', 'M' + q.map(function (v) { return v[0].toFixed(1) + ' ' + v[1].toFixed(1); }).join('L')); s.appendChild(sv('circle', { 'class': 'm-fig', r: 4, cx: q[q.length - 1][0], cy: q[q.length - 1][1] })); }
		else if (p.kind === 'pension') { d('m-fig', 'M7 45V21a17 17 0 0 1 34 0V45Z'); d('m-hole', 'M24 19a4.5 4.5 0 0 1 2.4 8.3L28 36H20l1.6-8.7A4.5 4.5 0 0 1 24 19Z'); }
		else if (p.kind === 'policy') { d('m-fig', 'M24 6A20 18 0 0 1 44 24H4A20 18 0 0 1 24 6Z'); d('m-line', 'M24 24V38a4 4 0 0 0 8 0'); }
		else if (p.kind === 'cash') { r('m-soft', 6, 8, 36, 36, s); r('m-fig', 6, 20, 36, 24, s); }
		else { s.appendChild(sv('rect', { 'class': 'm-gap', x: 6, y: 7, width: 36, height: 37, rx: 5 })); r('m-fig', 15, 20, 18, 24, s); }
		return s;
	}
	function chip(text, tone, clock) { var c = el('span', 'mp-chip chip-s mchip mp-' + tone); add(c, clock ? lc(['c', 'M12 6v6l4 2'], 'lc-s') : lc(['c', 'M12 16v-4', 'M12 8h.01'], 'lc-s'), document.createTextNode(text)); return c; }
	/* both words, one press */
	function tags(r) {
		var t = r.tags, b = el('button', 'lt-tag' + (info(t.liquidity).side === 'liquid' ? ' is-liquid' : '')), q = el('span', 'lt-w lt-liq'), n = el('span', 'lt-w lt-nat lt-' + t.nature); b.type = 'button';
		b.setAttribute('aria-haspopup', 'dialog'); b.setAttribute('aria-expanded', 'false');
		add(q, G.draw(t.liquidity), el('span', '', info(t.liquidity).word)); if (t.after) q.appendChild(el('span', 'lt-d', t.after));
		add(n, G.draw(t.nature), el('span', '', info(t.nature).word));
		add(b, q, el('span', 'sr-only', ', '), n, el('span', 'sr-only', ', ' + r.name + '. What it means'));
		b.addEventListener('click', function () { G.press(b, function () { return [part(r, t.liquidity), part(r, t.nature)]; }); });
		return b;
	}
	function part(r, k) {
		var n = count(k), liq = LIQ.indexOf(k) >= 0;
		return { k: k, name: liq ? r.name : '', dated: liq ? r.tags.says : '', act: [only === k ? 'Show all 87' : 'Show only these ' + n, function () { if (sheet) sheet(true); pick(only === k ? null : k); arriveAt(cells[k]); }] };
	}
	function row(r) {
		var n = el('div', 'rr lt-row'), a = add(el('a', 'mp-sub mp-w6 lt-nm'), el('span', '', r.name)), m = el('div', 'lt-2'); a.href = '#'; a.title = r.name; n.dataset.id = r.id;
		/* the figures' second line and the rise float at the end; the words fill each line beside them, however large they are drawn */
		if (r.alt) m.appendChild(amt(money(r.alt), 'mp-foot mp-ink2 nowrap lt-alt'));
		if (r.gain) m.appendChild(el('span', 'trl-pct lt-gain ' + (r.gain.up ? 'mp-up' : 'mp-dq'), (r.gain.up ? '\u25b2 ' : '\u25bc ') + r.gain.pct));
		m.appendChild(el('span', 'mp-foot mp-ink2 lt-who', r.who));
		if (r.chip) m.appendChild(chip(r.chip.text, r.chip.tone, true)); if (r.xirr) m.appendChild(chip(r.xirr.text, r.xirr.tone));
		m.appendChild(tags(r));
		return add(n, minipic(r.pic), add(el('div', 'lt-b'), add(el('div', 'lt-1'), a, amt(money(r.fig), 'mp-sub mp-w6 nowrap')), m));
	}

	/* ---- the kinds: the app's own headings, and under the open one its first rows, or all of five ---- */
	K.$$('.l5-kt', nav).forEach(function (n, i) {
		var b = K.$('.l5-kth', n), g = D.groups[i], name = K.$('.l5-ktn .mp-sub', b), sum = K.$('.l5-ktv .lt-amt', b);
		kinds[g.id] = { g: g, node: n, btn: b, name: name, sum: sum, bar: K.$('.kb', b), rose: K.$('.trl-pct', b), body: null };
		b.addEventListener('click', function () { var was = opened; change(function () { opened = was === g.id ? null : g.id; }, null); if (opened) wave(kinds[opened].body, 60); });
	});
	function shown(g) { return g.rows.filter(function (r) { return has(r, only); }); }
	function sumOf(g, list) { return list.length === g.rows.length ? +g.total.amount : Object.keys(g.split).reduce(function (n, k) { return n + (has({ tags: { liquidity: k } }, only) ? g.split[k] : 0); }, 0); }
	function draw() {
		D.groups.forEach(function (g) {
			var k = kinds[g.id], list = shown(g), some = list.length < g.rows.length, money_ = sumOf(g, list), on = opened === g.id && list.length;
			k.node.hidden = !list.length; if (k.body) { k.body.remove(); k.body = null; } if (!list.length) return;
			k.name.textContent = g.name + ' \u00b7 ' + (some ? list.length + ' of ' + g.rows.length : g.rows.length);
			k.sum.dataset.say = K.pounds(money_); veil(k.sum);
			/* the kind's own bar and rise are the whole kind's: with only part of it here they stand down, unless the rise is all here */
			k.bar.hidden = some; k.rose.hidden = some && g.rows.some(function (r) { return r.gain && list.indexOf(r) < 0; }) || some && !list.some(function (r) { return r.gain; });
			k.node.classList.toggle('open', !!on); k.btn.setAttribute('aria-expanded', String(!!on)); if (!on) return;
			var b = k.body = el('div', 'l5-kbody lt-still'), first = list.length > 5 ? list.slice(0, 3) : list; b.id = 'kb-' + g.id; k.btn.setAttribute('aria-controls', b.id);
			first.forEach(function (r) { b.appendChild(row(r)); });
			if (first.length < list.length) {
				var left = !some ? +g.rest.total.amount : money_ - first.reduce(function (s, r) { return s + r.pounds; }, 0), more = el('div', 'l5-more'), rest = el('span', 'mp-foot mp-ink2', 'The other ' + (list.length - 3) + ' ' + g.noun.many + '\u00a0\u00b7 '), all = el('button', 'll-all', 'Show all ' + list.length + ' ' + g.noun.many);
				rest.appendChild(amt(K.pounds(left))); all.type = 'button'; all.setAttribute('aria-haspopup', 'dialog'); all.appendChild(lc(['m9 18 6-6-6-6'])); all.addEventListener('click', function () { whole(g, list, money_, all); }); add(b, add(more, rest, all));
			}
			k.node.after(b);
		});
	}

	/* ---- the key, over the kinds ---- */
	var cells = {}, key = el('div', 'lt-key'), say = el('div', 'lt-say'), live = el('p', 'sr-only'), aside = K.$('.l5-ch .mp-ink2', card), all = el('button', 'mp-btn mp-btn-plain mp-btn-small lt-all', 'Show all 87'); all.type = 'button'; all.hidden = true; aside.after(all);
	all.addEventListener('click', function () { var c = cells[only] || sums[only]; pick(null); c.focus({ preventScroll: true }); }); live.setAttribute('role', 'status'); say.hidden = true;
	function cell(k) {
		var b = el('button', 'lt-cell' + (info(k).side === 'liquid' ? ' is-liquid' : '')); b.type = 'button'; b.dataset.k = k; b.setAttribute('aria-pressed', 'false');
		add(b, add(el('span', 'lt-cp'), G.draw(k), el('span', 'lt-n', count(k))), el('span', 'lt-cw', info(k).word)); b.setAttribute('aria-label', info(k).word + ', ' + records(count(k)) + '. Show only these'); b.disabled = !count(k);
		b.addEventListener('click', function () { G.move(K.$('svg', b), 0, true); pick(only === k ? null : k); }); cells[k] = b; return b;
	}
	[['Can it be moved?', NAT, 'nat'], ['Liquid now', LIQ.slice(0, 2), 'now'], ['Non-liquid', LIQ.slice(2), 'non']].forEach(function (g) {
		var box = el('div', 'lt-g lt-g-' + g[2]), r = el('div', 'lt-r'); box.setAttribute('role', 'group'); box.setAttribute('aria-label', g[0]); g[1].forEach(function (k) { r.appendChild(cell(k)); });
		add(key, add(box, el('span', 'mp-foot mp-ink2 lt-gc', g[0]), r));
	});
	card.insertBefore(add(el('div', 'lt-top'), key, say), nav); card.appendChild(live);

	/* ---- the dark card's three figures: the same drawings, and a press for each ---- */
	var sums = {};
	['now', 'fixed_term', 'locked'].forEach(function (s, i) {
		var at = K.$$('.hsp > div')[i], b = el('button', 'lt-sum'), art = el('span', 'lt-art'); b.type = 'button'; b.setAttribute('aria-pressed', 'false');
		SUM[s].of.forEach(function (k) { art.appendChild(G.draw(k)); }); b.appendChild(art); while (at.firstChild) b.appendChild(at.firstChild); b.appendChild(el('span', 'sr-only', '. Show only these')); at.appendChild(b); sums[s] = b;
		b.addEventListener('click', function () { K.$$('svg', b).forEach(function (n, j) { G.move(n, 90 * j, true); }); pick(only === s ? null : s); if (only) arriveAt(null); });
	});
	/* on a phone the list is further down: go to it */
	function arriveAt(focus) {
		var r = card.getBoundingClientRect(), away = r.top < 0 || r.top > innerHeight * 0.45;
		if (!desk && away) { card.scrollIntoView({ block: 'start', behavior: K.reduced() ? 'auto' : 'smooth' }); if (!focus) { var h = K.$('h2', card); h.tabIndex = -1; h.focus({ preventScroll: true }); } }
		if (focus) focus.focus({ preventScroll: true });
	}

	/* ---- a press on the key: the rest leaves, what stays travels ---- */
	function near(n) { var b = n.getBoundingClientRect(); return b.width && b.bottom > 0 && b.top < innerHeight ? b : null; }
	function pieces() {
		var o = {}; Object.keys(kinds).forEach(function (k) { if (!kinds[k].node.hidden) o['k-' + k] = kinds[k].node; if (kinds[k].body) K.$$('.lt-row, .l5-more', kinds[k].body).forEach(function (n) { o[n.dataset.id || 'more-' + k] = n; }); });
		for (var n = card.nextElementSibling, i = 0; n; n = n.nextElementSibling) o['below-' + i++] = n; return o;
	}
	function change(go, k) {
		K.stop(); G.shut(true);
		var a = pieces(), was = {}, base = nav.getBoundingClientRect(), gone = el('div', 'lt-gone k-over'); gone.setAttribute('aria-hidden', 'true'); gone.inert = true;
		Object.keys(a).forEach(function (x) { was[x] = near(a[x]); });
		go(); draw(); var b = pieces(), top = nav.getBoundingClientRect(), i = 0;
		if (K.reduced()) return;
		Object.keys(was).forEach(function (x) { if (b[x] || !was[x] || x.indexOf('below') === 0) return; var c = a[x].cloneNode(true), r = was[x]; c.hidden = false; c.style.cssText = 'left:' + (r.left - base.left) + 'px;top:' + (r.top - top.top) + 'px;width:' + r.width + 'px;height:' + r.height + 'px'; gone.appendChild(c); });
		if (gone.childNodes.length) { nav.appendChild(gone); K.play(gone, [{ opacity: 1 }, { opacity: 0 }], 130, { easing: 'linear' }).then(function () { gone.remove(); }); }
		Object.keys(b).forEach(function (x) {
			var n = b[x], r = n.getBoundingClientRect(), w = was[x];
			if (w) { if (Math.abs(w.top - r.top) > 0.5) K.play(n, [{ transform: 'translateY(' + (w.top - r.top) + 'px)' }, { transform: 'none' }], 340); }
			else if (near(n)) K.play(n, [{ clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0 0)' }], 260, { delay: 30 * Math.min(i++, 5) });
		});
	}
	function pick(k) {
		change(function () {
			only = k; tell(k); if (!k) return;
			/* a chosen word opens the first kind that holds it; after that a heading opens and closes as it always does */
			var here = D.groups.filter(function (g) { return shown(g).length; }); if (here.every(function (g) { return g.id !== opened; })) opened = here[0].id;
		}, k);
		ALL.forEach(function (x) { cells[x].setAttribute('aria-pressed', String(x === k || !!(SUM[k] && SUM[k].of.indexOf(x) >= 0))); });
		Object.keys(sums).forEach(function (s) { sums[s].setAttribute('aria-pressed', String(s === k)); sums[s].classList.toggle('holds', !!k && s !== k && parent(k) === s); });
		live.textContent = k ? word(k) + ': ' + records(count(k)) + ' shown.' : 'All 87 records shown.';
		if (k && opened) { var of = SUM[k] ? SUM[k].of : [k]; K.$$('.lt-tag svg', kinds[opened].body).filter(function (s) { return of.indexOf(s.dataset.k) >= 0; }).forEach(function (s, i) { G.move(s, 200 + 60 * i); }); }
	}
	/* what is shown, what it means and what it adds up to, as a part of the dark card's own figure */
	function tell(k) {
		say.textContent = ''; say.hidden = all.hidden = !k; aside.hidden = !!k; if (!k) return;
		var p = el('p', 'mp-sub'), s = el('span', 'mp-sub lt-sm', records(count(k)) + ' \u00b7 '), up = parent(k);
		add(p, el('strong', 'mp-w6', word(k) + '. '), document.createTextNode(SUM[k] && SUM[k].means || info(k).means)); s.appendChild(amt(K.pounds(total(k)), 'mp-w6'));
		if (up && up !== k && total(up) !== total(k)) add(s, document.createTextNode(' of the '), amt(K.pounds(total(up))), document.createTextNode(' ' + (up === 'now' ? 'liquid now' : 'locked')));
		add(say, p, s);
	}
	document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !e.defaultPrevented && !sheet && only) { var c = cells[only] || sums[only]; pick(null); c.focus({ preventScroll: true }); } });

	/* ---- every record of a kind, over the page: the app's own pop-up, its rows with their tags ---- */
	function whole(g, list, sum, from) {
		var o = el('div', 'lt-over'), box = el('div', 'mp hm adp lt-hm'), scrim = el('div', 'mp-scrim vscrim'), grab = el('div', 'hgrab'), hl = el('div', 'hl'), head = el('div', 'hh'), t = el('div', 'hh-t'), s = el('div', 'hs'), rows = el('div', 'hrows'), x = el('button', 'tg-x');
		box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', g.name); box.tabIndex = -1; x.type = 'button'; x.setAttribute('aria-label', 'Close'); x.appendChild(lc(['M18 6 6 18', 'm6 6 12 12'])); s.dataset.scrolls = '';
		var sub = el('p', 'mp-foot mp-ink2 m-0', (only ? word(only) + ' \u00b7 ' : '') + list.length + (list.length < g.rows.length ? ' of ' + g.rows.length : '') + ' ' + g.noun.many + ' \u00b7 '); sub.appendChild(amt(K.pounds(sum)));
		add(t, el('h2', 'm-0', g.name), sub); list.forEach(function (r) { rows.appendChild(row(r)); });
		add(box, add(grab, el('div', 'mp-grabber')), add(el('div', 'hx'), add(hl, add(head, t, x), add(s, rows)))); add(o, scrim, box); document.body.appendChild(o); K.stop();
		sheet = function (quiet) { sheet = null; G.shut(true); document.removeEventListener('keydown', keys, true); var over = function () { o.remove(); }; if (!quiet) from.focus({ preventScroll: true }); if (quiet || K.reduced()) return over(); o.inert = true; o.classList.add('k-over', 'lt-leave'); K.play(box, desk ? [{ transform: 'none' }, { transform: 'translateY(10px) scale(0.98)' }] : [{ transform: 'none' }, { transform: 'translateY(105%)' }], desk ? 110 : 240, { easing: K.ease.out, fill: 'forwards' }).then(over); };
		function keys(e) {
			if (e.defaultPrevented || K.$('.tg-pop')) return; if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); sheet(); }
			if (e.key === 'Tab') { var f = K.$$('button, a', box), i = f.indexOf(document.activeElement); if (e.shiftKey ? i <= 0 : i === f.length - 1) { e.preventDefault(); f[e.shiftKey ? f.length - 1 : 0].focus(); } }
		}
		document.addEventListener('keydown', keys, true); x.addEventListener('click', function () { sheet(); }); scrim.addEventListener('click', function () { sheet(); });
		var y0 = null; grab.addEventListener('pointerdown', function (e) { y0 = e.clientY; grab.setPointerCapture(e.pointerId); }); grab.addEventListener('pointerup', function (e) { if (y0 !== null && e.clientY - y0 > 60 && sheet) sheet(); y0 = null; });
		K.play(box, desk ? [{ transform: 'translateY(14px) scale(0.97)' }, { transform: 'none' }] : [{ transform: 'translateY(105%)' }, { transform: 'none' }], desk ? 240 : 380, { easing: desk ? K.ease.smooth : K.ease.sheet }); K.play(scrim, [{ opacity: 0 }, { opacity: 1 }], 200, { easing: 'linear' });
		box.focus({ preventScroll: true }); wave(rows, desk ? 120 : 260);
	}

	/* ---- each drawing settles once, in a short wave, where it can be seen ---- */
	function wave(at, d) {
		K.$$('.lt-row, .lt-cell, .lt-sum', at).filter(near).forEach(function (n, i, all) { K.$$('svg.tgv', n).forEach(function (s, j) { G.move(s, (d || 0) + Math.min(45, 480 / all.length) * i + 40 * j); }); });
	}
	draw();
	var hero = K.$('.hsp');
	K.seen(hero, function () { wave(hero, 120); }); K.seen(key, function () { wave(key, 160); });
	K.onPlay(function () { if (sheet) sheet(true); only = null; opened = null; tell(null); draw(); ALL.forEach(function (x) { cells[x].setAttribute('aria-pressed', 'false'); }); Object.keys(sums).forEach(function (s) { sums[s].setAttribute('aria-pressed', 'false'); sums[s].classList.remove('holds'); }); if (K.scroller) K.scroller.scrollTop = 0; wave(hero, 120); wave(key, 160); });
})();
