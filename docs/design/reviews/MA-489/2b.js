/* MA-489, option 2b: how far from cash. Every record is measured with one tape, pulled out from cash to where the record
   stands: five notches, a break after the second. The legend, the tag and the pop-up are that same tape at three sizes. */
(function () {
	'use strict';
	var D = K.data, L = D.liquidity, N = D.nature, R = D.records, $ = K.$, $$ = K.$$;
	var ORDER = Object.keys(L).sort(function (a, b) { return L[a].step - L[b].step; });
	var rec = $('#rec'), list = $('#fa-list'), ban = $('#fa-ban'), shown = null, headed = 'flat', turns = 0;
	function name(r) { return r.name.split('(\u2026').join('(\u2060\u2026\u2060'); }
	var SIDES = [['liquid', 'Liquid side'], ['non-liquid', 'Non-liquid side']];

	function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; for (var i = 3; i < arguments.length; i++) if (arguments[i]) n.append(arguments[i]); return n; }
	function set(n, o) { Object.keys(o).forEach(function (k) { n.setAttribute(k, o[k]); }); return n; }
	function svg(box, cls, parts) {
		var ns = 'http://www.w3.org/2000/svg', s = set(document.createElementNS(ns, 'svg'), { viewBox: '0 0 ' + box, class: cls, 'aria-hidden': 'true', fill: 'none', stroke: 'currentColor' });
		parts.forEach(function (p) { s.append(set(document.createElementNS(ns, 'path'), { d: p[0], class: p[1] || '' })); });
		return s;
	}
	/* a house on its ground line; an arrow leaving its base (Lucide's arrow-right-from-line) */
	function mark(nature, cls) {
		return svg('24 24', 'fa-mark ' + (cls || ''), nature === 'immovable' ? [['M2 21h20', 'base'], ['M5 21v-9.5L12 5l7 6.500V21', 'mv'], ['M10 21v-5h4v5', 'mv']] : [['M3 5v14', 'base'], ['M7 12h14', 'mv'], ['m15 6 6 6-6 6', 'mv']]);
	}
	/* the small tape: five notches hang from it, thin and short ahead, heavy up to where the record stands */
	var X = [0, 7, 15, 29, 37, 45];
	function gauge(step) {
		var p = [['M0 5H18M24 5H50', 'thin'], ['M18.5 8.5l2-7M21.8 8.5l2-7', 'thin']], i;
		for (i = 1; i <= 5; i++) if (i > step) p.push(['M' + X[i] + ' 5v5', 'thin']);
		p.push(['M1 2v6', 'full'], ['M1 5H' + (step > 2 ? 18 : X[step]), 'full run']);
		for (i = 1; i <= step; i++) { if (i === 3) p.push(['M24 5H' + X[step], 'full run']); p.push(i === step ? ['M' + X[i] + ' 0v15', 'full here'] : ['M' + X[i] + ' 5v6', 'full']); }
		return svg('50 15', 'fa-g', p);
	}
	function fillGauge(g, each, delay) {
		$$('.full', g).forEach(function (p, i) { K.play(p, [{ strokeDasharray: '60 60', strokeDashoffset: 60 }, { strokeDasharray: '60 60', strokeDashoffset: 60 - Math.ceil(p.getTotalLength()) }], each * 1.6, { delay: (delay || 0) + i * each, easing: 'linear' }); });
	}
	function settle(m, delay) {
		var house = !!m.querySelector('[d^="M5 21"]');
		$$('.mv', m).forEach(function (p) { K.play(p, [{ transform: house ? 'translateY(-5px)' : 'translateX(-5px)' }, { transform: 'none' }], 420, { delay: delay || 0, easing: K.ease.spring }); });
	}
	function when(r) { return r.when ? el('span', 'fa-when', r.when) : null; }
	function cash(r) { var t = L[r.liquidity].to_cash; return 'Cash ' + (/^(a few|months)/.test(t) ? 'in ' : '') + t; }
	function tag(r) {
		var b = set(el('button', 'fa-tag'), { type: 'button', 'aria-haspopup': 'dialog', 'data-tag': r.id });
		b.append(el('span', 'fa-pill', null, mark(r.nature), gauge(L[r.liquidity].step), el('span', 'sr-only', N[r.nature].word + ', step ' + L[r.liquidity].step + ' of 5 from cash: '), el('span', 'fa-w', L[r.liquidity].word), when(r)));
		b.addEventListener('click', function () { open(r, b); });
		return b;
	}

	/* the large tape, for the legend (steps are buttons) and the pop-up (steps explain themselves) */
	function tape(host, make, down) {
		host.className = 'ft' + (down ? ' ft-down' : '');
		SIDES.forEach(function (s, i) {
			if (i) host.append(svg('14 22', 'ft-brk', [['M2 20 6 2M8 20l4-18', '']]));
			var steps = el('div', 'ft-sts'); if (!make.press) steps.setAttribute('role', 'list');
			host.append(el('div', 'ft-sd s' + i, null, el('span', 'mp-foot ft-sw', s[1]), steps));
			ORDER.forEach(function (k) {
				var l = L[k]; if (l.side !== s[0]) return;
				var line = el('span', 'ft-ln', null, el('i', 'a'), el('i', 'b'), el('i', 'n'), el('i', 'a hv'), el('i', 'n hv'), el('i', 'b hv'));
				line.setAttribute('aria-hidden', 'true');
				var n = make(k, l, line); n.dataset.step = l.step; steps.append(n);
			});
		});
		host.K_at = 0;
		return host;
	}
	/* pulls the tape out to a step, or lets it back: only the pieces that change move, one after the other */
	function pull(host, to, ms) {
		var pieces = [], from = host.K_at, down = host.classList.contains('ft-down'), long = down ? 'scaleY' : 'scaleX', short = down ? 'scaleX' : 'scaleY';
		$$('[data-step]', host).forEach(function (s) { var n = +s.dataset.step; $$('.hv', s).forEach(function (p) { pieces.push([p, p.classList.contains('b') ? n < to : n <= to]); }); });
		var moved = pieces.filter(function (p) { return p[0].classList.contains('on') !== p[1]; }), each = ms / Math.max(1, moved.length);
		if (to < from) moved.reverse();
		moved.forEach(function (p, i) {
			var axis = p[0].classList.contains('n') ? short : long; p[0].classList.toggle('on', p[1]);
			K.play(p[0], [{ transform: axis + '(' + (p[1] ? 0 : 1) + ')' }, { transform: axis + '(' + (p[1] ? 1 : 0) + ')' }], each * 1.5, { delay: i * each, easing: 'linear' });
		});
		/* the break takes the tape's colour only as the tape reaches it */
		var brk = $('.ft-brk', host), old = getComputedStyle(brk), hold = { stroke: old.stroke, strokeWidth: old.strokeWidth }, turn = moved.findIndex(function (p) { return +p[0].closest('[data-step]').dataset.step === (to > from ? 3 : 2); });
		if (host.classList.toggle('ft-past', to > 2) !== from > 2 && turn > 0) K.play(brk, [hold, hold], turn * each);
		host.K_at = to;
	}

	/* the head, as a record's own page shows it */
	function head(r) {
		$('#fa-over').textContent = r.kind + ' \u00b7 ' + r.note; $('#fa-t').textContent = name(r);
		$('#fa-fig').replaceChildren(el('span', '', r.fig)); $('#fa-alt').replaceChildren(el('span', '', r.alt)); $('#fa-alt').hidden = !r.alt;
		var a = set(el('button', 'fa-big'), { type: 'button', 'aria-haspopup': 'dialog' }), b = a.cloneNode();
		a.append(mark(r.nature), el('span', 'fa-w', N[r.nature].word));
		b.append(gauge(L[r.liquidity].step), el('span', 'fa-w', L[r.liquidity].word), when(r) || '');
		[a, b].forEach(function (x) { x.addEventListener('click', function () { open(r, x); }); });
		$('#fa-tags').replaceChildren(a, b); headed = r.id;
		$$('.fa-row').forEach(function (n) { n.classList.toggle('on', n.dataset.id === r.id); $('.fa-open', n).setAttribute('aria-pressed', String(n.dataset.id === r.id)); });
	}
	function playHead(delay) { settle($('#fa-tags .fa-mark'), delay); fillGauge($('#fa-tags .fa-g'), 80, delay); }

	/* the list: a kind, then its rows */
	function draw() {
		var kinds = {};
		R.forEach(function (r) {
			if (!kinds[r.kind]) { var ul = el('ul'); kinds[r.kind] = ul; list.append(set(el('section', 'fa-kind', null, el('h3', 'mp-over', r.kind), ul), { 'aria-label': r.kind })); }
			var o = set(el('button', 'fa-open'), { type: 'button', 'aria-labelledby': 'fa-n-' + r.id });
			o.addEventListener('click', function () { K.stop(); head(r); playHead(0); say(r.name + ' is at the top.'); if (K.scroller && K.scroller.scrollTop > 0) K.scroller.scrollTo({ top: 0, behavior: K.reduced() ? 'auto' : 'smooth' }); });
			var li = el('li', 'fa-row', null, o, el('span', 'fa-nm', null, set(el('span', 'mp-sub mp-w6', name(r)), { id: 'fa-n-' + r.id }), ' ', el('span', 'mp-foot mp-ink2 fa-who', r.note)),
				el('span', 'mp-sub mp-w6 fa-f amt', null, el('span', '', r.fig)), el('span', 'mp-foot mp-ink2 fa-a' + (r.alt ? ' amt' : ''), null, el('span', '', r.alt)), tag(r));
			li.dataset.id = r.id; kinds[r.kind].append(li);
		});
	}
	function say(t) { $('#fa-say').textContent = t; }

	/* one sort at a time: its records close up to the top, the others leave where they stood */
	function show(what) {
		K.stop(); if (shown === what) what = null;
		var rows = $$('.fa-row'), secs = $$('.fa-kind'), was = {}, h = rec.offsetHeight, box = rec.getBoundingClientRect(), quiet = K.reduced();
		rows.forEach(function (n) { if (n.offsetParent) was[n.dataset.id] = 1; });
		var gone = [];
		function fits(r) { return !what || r.liquidity === what || r.nature === what; }
		function keyed() { var o = {}; secs.forEach(function (s, i) { if (s.offsetParent) o['k' + i] = $('h3', s); }); rows.forEach(function (n) { if (n.offsetParent) o[n.dataset.id] = n; }); return o; }
		if (!quiet) R.forEach(function (r) { if (was[r.id] && !fits(r)) { var n = $('.fa-row[data-id="' + r.id + '"]'), b = n.getBoundingClientRect(), c = n.cloneNode(true); $$('[id]', c).forEach(function (x) { x.removeAttribute('id'); }); c.className += ' k-over fa-gone'; c.inert = true; set(c, { 'aria-hidden': 'true' }); c.style.cssText = 'left:' + (b.left - box.left) + 'px;top:' + (b.top - box.top) + 'px;width:' + b.width + 'px;height:' + b.height + 'px'; gone.push(c); } });
		var fresh = [];
		var mine = ++turns; list.classList.add('going');
		K.flip(keyed, function () {
			rows.forEach(function (n, i) { n.hidden = !fits(R[i]); n.classList.remove('wait'); if (!n.hidden && !was[R[i].id]) fresh.push(n); });
			secs.forEach(function (s) { s.hidden = !$$('.fa-row', s).some(function (n) { return !n.hidden; }); });
			banner(what);
		}, K.ms.base, { easing: K.ease.smooth }).then(function () { if (mine === turns) list.classList.remove('going'); });
		fresh.forEach(function (n) { K.play(n, [{ opacity: 0.6, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], 240); });
		var diff = h - rec.offsetHeight;
		if (diff > 0 && !quiet && K.device !== 'iphone') { var pl = el('span', 'k-over fa-plate'); pl.style.height = h + 'px'; rec.append(pl); K.play(pl, [{ clipPath: 'inset(0 0 0 0 round 20px)' }, { clipPath: 'inset(0 0 ' + diff + 'px 0 round 20px)' }], K.ms.base, { fill: 'both', delay: Math.min(8, Object.keys(keyed()).length) * 18 }).then(function () { pl.remove(); }); }
		gone.forEach(function (c) { rec.append(c); K.play(c, [{ clipPath: 'inset(0 0 0 0)' }, { clipPath: 'inset(0 0 100% 0)' }], 150, { fill: 'both' }).then(function () { c.remove(); }); });
		shown = what;
		$$('[data-show]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.show === what)); });
		pull($('#fa-tape'), L[what] ? L[what].step : 0, 300);
		var n = R.filter(fits).length; say(what ? n + (n === 1 ? ' record, ' : ' records, ') + (L[what] || N[what]).word : 'All ' + n + ' records');
	}
	function banner(what) {
		ban.hidden = !what; if (!what) { if (ban.contains(document.activeElement)) $('[data-show="' + shown + '"]').focus(); ban.replaceChildren(); return; }
		var w = L[what] || N[what], all = set(el('button', 'fa-all', 'Show all ' + R.length), { type: 'button' });
		all.addEventListener('click', function () { show(null); });
		ban.replaceChildren(el('p', 'fa-m', null, el('span', 'mp-sub mp-w6', w.word), ' ', el('span', 'mp-foot mp-ink2', w.means)), all);
		K.play(ban.firstChild, [{ transform: 'translateX(-8px)', opacity: 0.6 }, { transform: 'none', opacity: 1 }], 240);
	}

	/* the scale itself: a pop-up on a laptop, a sheet on a phone */
	var box = null;
	function shut(at) {
		if (!box) return; var d = box; box = null; K.stop();
		var p = $('.fa-panel', d), sheet = d.classList.contains('fa-sheet');
		function end() { d.close(); d.remove(); if (at && at.isConnected) at.focus({ preventScroll: true }); }
		K.play($('.fa-scrim', d), [{ opacity: 1 }, { opacity: 0 }], 180, { fill: 'both' });
		K.play(p, sheet ? [{ transform: 'none' }, { transform: 'translateY(100%)' }] : [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(.97)' }], 180, { easing: K.ease.out, fill: 'both' }).then(end);
	}
	function open(r, at) {
		K.stop(); if (box) { box.close(); box.remove(); }
		var l = L[r.liquidity], sheet = innerWidth < 700, d = set(el('dialog', 'mp fa-dlg' + (sheet ? ' fa-sheet' : '')), { 'aria-labelledby': 'fa-dt', 'aria-describedby': 'fa-dc' });
		var x = set(el('button', 'fa-x'), { type: 'button', 'aria-label': 'Close' }); x.append(svg('24 24', 'lc', [['M18 6 6 18', ''], ['m6 6 12 12', '']]));
		var t = tape(el('div'), function (k, s, line) {
			var here = k === r.liquidity, top = el('span', 'ft-top'); if (here) top.append(mark(r.nature));
			var n = set(el('div', 'ft-st' + (here ? ' ft-me' : ''), null, top, line, el('span', 'ft-tx', null, el('span', 'mp-sub mp-w6 ft-wd', s.word), el('span', 'mp-foot ft-tc', s.to_cash.charAt(0).toUpperCase() + s.to_cash.slice(1)), el('span', 'mp-foot ft-ms', s.means))), { role: 'listitem' });
			if (here) n.setAttribute('aria-current', 'true');
			return n;
		}, sheet);
		var c = el('p', 'fa-m fa-cash', null, el('span', 'mp-hl', cash(r)), when(r)); c.id = 'fa-dc';
		var h = el('h2', 'mp-hl fa-m', name(r)); h.id = 'fa-dt';
		var panel = el('div', 'fa-panel', null, el('div', 'fa-dh', null, el('div', '', null, h, el('p', 'mp-foot mp-ink2 fa-m', r.note)), x), c, t,
			el('p', 'fa-m fa-nm2', null, mark(r.nature), el('span', 'mp-foot', null, el('strong', '', N[r.nature].word + '. '), N[r.nature].means)));
		d.append(el('span', 'fa-scrim'), panel); document.body.append(d); box = d;
		x.addEventListener('click', function () { shut(at); });
		d.addEventListener('cancel', function (e) { e.preventDefault(); shut(at); });
		$('.fa-scrim', d).addEventListener('click', function () { shut(at); });
		d.showModal(); x.focus({ preventScroll: true });
		K.play($('.fa-scrim', d), [{ opacity: 0 }, { opacity: 1 }], 180);
		if (sheet) K.play(panel, [{ transform: 'translateY(100%)' }, { transform: 'none' }], K.ms.base, { easing: K.ease.sheet });
		else { var a = at.getBoundingClientRect(), b = panel.getBoundingClientRect(), o = (a.left + a.width / 2 - b.left) + 'px ' + (a.top + a.height / 2 - b.top) + 'px'; K.play(panel, [{ transformOrigin: o, transform: 'scale(.86)', opacity: 0.6 }, { transformOrigin: o, transform: 'none', opacity: 1 }], 260); }
		pull(t, l.step, 130 * l.step + 60); settle($('.ft-me .fa-mark', t), 90);
	}

	/* once, as the page arrives: the head's tape and the scale are pulled out, and each row's as it comes into sight */
	function arrive() {
		if (box) { box.close(); box.remove(); box = null; }
		if (shown) show(null);
		K.stop(); head(R.find(function (r) { return r.id === 'flat'; }));
		if (K.reduced()) return;
		playHead(120);
		$$('#fa-tape .ft-ln').forEach(function (l, i) { $$('i:not(.hv)', l).forEach(function (p, j) { var nt = p.classList.contains('n'); K.play(p, [{ transform: nt ? 'scaleY(0)' : 'scaleX(0)' }, { transform: 'none' }], 90, { delay: 60 + i * 120 + (nt ? 60 : j * 60), easing: 'linear' }); }); });
		$$('.fa-row').forEach(function (n) { n.classList.add('wait'); });
		var turn = 0, last = 0;
		$$('.fa-row').forEach(function (n) { K.seen(n, function () { if (!n.classList.contains('wait')) return; n.classList.remove('wait'); var t = performance.now(); if (t - last > 200) turn = 0; last = t; fillGauge($('.fa-g', n), 46, 160 + 36 * turn++); }); });
	}

	['immovable', 'movable'].forEach(function (k) {
		var b = set(el('button', 'fa-nb', null, mark(k), el('span', '', N[k].word), el('span', 'fa-c', String(R.filter(function (r) { return r.nature === k; }).length))), { type: 'button', 'aria-pressed': 'false', 'data-show': k });
		b.addEventListener('click', function () { show(k); if (shown === k) settle($('.fa-mark', b)); }); $('#fa-nat').append(b);
	});
	var press = function (k, l, line) {
		var c = R.filter(function (r) { return r.liquidity === k; }).length;
		var b = set(el('button', 'ft-st', null, el('span', 'ft-top', null, el('span', 'fa-c', String(c)), el('span', 'sr-only', c === 1 ? ' record ' : ' records ')), line, el('span', 'mp-foot ft-wd', l.word), el('span', 'mp-foot ft-tc', l.to_cash)), { type: 'button', 'aria-pressed': 'false', 'data-show': k });
		b.addEventListener('click', function () { show(k); }); return b;
	};
	press.press = true; tape($('#fa-tape'), press, false);
	draw(); arrive(); K.onPlay(arrive);

	/* the kit's page round the card is the savings account's: its title and its Ask name that record, so they are put right here */
	$$('h1').forEach(function (h) { if (h.textContent.indexOf('Savings') === 0) h.textContent = 'Assets'; });
	$$('.mp-app span, .mp-app button, .mp-app a').forEach(function (n) { if (!n.children.length && n.textContent.trim().indexOf('Ask about Savings') === 0) n.textContent = 'Ask about your assets'; });
	var dev = $('#device'), eye = $('[data-testid="mp.head.hide"]') || (dev && dev.shadowRoot.querySelector('[aria-label*="mount"]'));
	if (eye) eye.addEventListener('click', function () { eye.setAttribute('aria-pressed', String(rec.classList.toggle('hid'))); });
})();
