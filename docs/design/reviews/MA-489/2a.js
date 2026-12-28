/* 2a, States of matter: liquidity drawn as what it is named after. One vessel, five things in it; each drawing has one small
   moment, played once as the page arrives and again when its tag is pressed. Every part rests where it belongs, so K.stop() is safe. */
(function () {
	'use strict';
	/* an account's last four stay with the dots before them */
	K.data.records.forEach(function (r) { r.name = r.name.replace('\u2026', '\u2026\u2060'); });
	var D = K.data, NS = 'http://www.w3.org/2000/svg', S = K.ease.smooth, SPRING = K.ease.spring;
	var LIQ = ['liquid', 'marketable', 'fixed_term', 'locked_in', 'illiquid'], NAT = ['immovable', 'movable'];
	var TONE = { Property: 'a', Pensions: 'b', Investments: 'c', Deposits: 'd', Policies: 'e', Cash: 'f' };
	var ALL = NAT.concat(LIQ), wide = K.device === 'desk', masked = false, only = null, open = null;
	function info(k) { return D.nature[k] || D.liquidity[k]; }
	function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
	function add(at) { for (var i = 1; i < arguments.length; i++) if (arguments[i]) at.appendChild(arguments[i]); return at; }
	function id(s) { return document.getElementById(s); }
	function cap(t) { return t.charAt(0).toUpperCase() + t.slice(1); }

	/* ---- the seven drawings: [tag, class, attributes], on a 24 grid, one colour; `s` is a line, `f` a solid ---- */
	var BODY = 'M4.5 7.5V18a3 3 0 0 0 3 3h9a3 3 0 0 0 3-3V7.5';
	var DRAW = {
		liquid: [['rect', 'f water', { x: -8, y: 12.5, width: 40, height: 24 }, 'sm-in'], ['path', 's', { d: BODY }]],
		marketable: [['rect', 'f water', { x: -8, y: 10.5, width: 32, height: 24 }, 'sm-in-tap'], ['path', 's', { d: 'M2 4.5V18a3 3 0 0 0 3 3h5a3 3 0 0 0 3-3V4.5' }], ['path', 's', { d: 'M13 12h7v2.2M16.8 12V8.6M14.8 8.6h4' }], ['path', 'f drop', { d: 'M20 16.8c1.3 1.5 2 2.4 2 3.3a2 2 0 0 1-4 0c0-.9.7-1.8 2-3.3z' }]],
		fixed_term: [['path', 's', { d: BODY }], ['rect', 'f leaf', { x: 8.4, y: 11, width: 7.2, height: 6.4, rx: 1 }], ['rect', 'f lid', { x: 2.4, y: 3.6, width: 19.2, height: 4.4, rx: 1.3 }]],
		locked_in: [['path', 's clasp', { d: 'M8 10V6.6a4 4 0 0 1 8 0V10' }], ['path', 's', { d: 'M4.5 10h15v8a3 3 0 0 1-3 3h-9a3 3 0 0 1-3-3z' }], ['path', 's ice', { d: 'M12 12.6v5.8M9.5 14.05l5 2.9M14.5 14.05l-5 2.9' }]],
		illiquid: [['g', 'stone', {}, null, [['path', 'f', { d: 'M5.4 20 5 11.4 8.2 5.6l5.2-2.4 5 4.6.6 12.2z' }], ['path', 'cut', { d: 'M8.2 5.6l3.2 5.2 7-3M11.4 10.8 10.6 20' }]]], ['path', 's', { d: BODY.replace(/7\.5/g, '10.5') }]],
		immovable: [['g', 'house', {}, null, [['path', 's', { d: 'M5.5 16V4a1 1 0 0 1 1-1h11a1 1 0 0 1 1 1v12' }], ['path', 's', { d: 'M10 7.2h.01M14 7.2h.01M10 11.4h.01M14 11.4h.01' }]]], ['path', 's', { d: 'M1.8 16h20.4' }], ['path', 's', { d: 'M7 19l-2 2.6M13 19l-2 2.6M19 19l-2 2.6' }]],
		movable: [['path', 's', { d: 'M2 20.4h20' }], ['path', 's dash1', { d: 'M1.8 9.5h3.6' }], ['path', 's dash2', { d: 'M3 14.4h2.4' }], ['g', 'box', {}, null, [['rect', 's', { x: 9, y: 6.4, width: 11.5, height: 14, rx: 1.5 }], ['path', 's', { d: 'M14.75 6.4v4' }]]]]
	};
	function shape(d) {
		var n = document.createElementNS(NS, d[0]); n.setAttribute('class', d[1].split(' ').map(function (c) { return 'v-' + c; }).join(' '));
		Object.keys(d[2]).forEach(function (a) { n.setAttribute(a, d[2][a]); });
		(d[4] || []).forEach(function (x) { n.appendChild(shape(x)); });
		if (!d[3]) return n;
		var g = document.createElementNS(NS, 'g'); g.setAttribute('clip-path', 'url(#' + d[3] + ')'); g.appendChild(n); return g;
	}
	function draw(k, cls) {
		var s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'v ' + (cls || '')); s.setAttribute('aria-hidden', 'true'); s.dataset.k = k;
		DRAW[k].forEach(function (d) { s.appendChild(shape(d)); }); return s;
	}

	/* ---- each drawing's moment; `d` a delay, `hard` when a finger asked for it ---- */
	function P(s, part, keys, ms, d, ease) { return K.play(K.$('.v-' + part, s), keys, ms, { delay: d || 0, easing: ease || S }); }
	function T(v, at, ease) { var k = { transform: v }; if (at != null) k.offset = at; if (ease) k.easing = ease; return k; }
	var IO = 'cubic-bezier(0.45, 0, 0.55, 1)', FALL = 'cubic-bezier(0.55, 0, 0.9, 0.5)';
	var MOVE = {
		/* water is tipped, and finds its level */
		liquid: function (s, d, hard) { var a = hard ? 19 : 13; P(s, 'water', [T('rotate(' + -a + 'deg)', 0, IO), T('rotate(' + a * 0.55 + 'deg)', 0.34, IO), T('rotate(' + -a * 0.26 + 'deg)', 0.62, IO), T('rotate(' + a * 0.09 + 'deg)', 0.83, IO), T('rotate(0deg)', 1)], hard ? 880 : 640, d, 'linear'); },
		/* a drop runs out, the level sinks to where it is, the next one forms */
		marketable: function (s, d, hard) {
			if (hard) P(s, 'drop', [T('translateY(0) scale(1)', 0, FALL), T('translateY(9px) scale(1)', 0.32), T('translateY(-3px) scale(0)', 0.33, S), T('translateY(-1.6px) scale(0.8)', 0.7, FALL), T('translateY(0) scale(1)', 1)], 820, d, 'linear');
			else P(s, 'drop', [T('translateY(-3px) scale(0)', 0, S), T('translateY(-1.6px) scale(0.8)', 0.55, FALL), T('translateY(0) scale(1)', 1)], 560, d, 'linear');
			P(s, 'water', [{ transform: 'translateY(-2.8px)' }, { transform: 'none' }], hard ? 760 : 560, d);
		},
		/* the lid comes down and seats, then its date turns over */
		fixed_term: function (s, d, hard) {
			P(s, 'lid', [T('translateY(-' + (hard ? 3.4 : 3) + 'px) rotate(-9deg)', 0, FALL), T('translateY(0.7px) rotate(0deg)', 0.55, S), T('none', 1)], hard ? 420 : 340, d, 'linear');
			P(s, 'leaf', [T('scaleY(0)', 0), T('scaleY(1)', 1)], 300, d + (hard ? 260 : 200), SPRING);
		},
		/* the ice takes hold, the clasp snaps to; pulled, it gives nothing */
		locked_in: function (s, d, hard) {
			if (hard) P(s, 'clasp', [T('none', 0, S), T('translateY(-2.2px)', 0.2, FALL), T('none', 0.4, S), T('translateY(-1.5px)', 0.58, FALL), T('none', 0.78), T('none', 1)], 640, d, 'linear');
			else P(s, 'clasp', [T('translateY(-2.6px)', 0, FALL), T('translateY(0.5px)', 0.6, S), T('none', 1)], 360, d, 'linear');
			P(s, 'ice', [{ transform: 'scale(0) rotate(-60deg)' }, { transform: 'none' }], 460, d + (hard ? 120 : 100));
		},
		/* a stone comes to rest; pushed, it tips and falls back */
		illiquid: function (s, d, hard) {
			if (hard) P(s, 'stone', [T('none', 0, S), T('rotate(5deg)', 0.34, FALL), T('rotate(-1.4deg)', 0.62, S), T('none', 1)], 620, d, 'linear');
			else P(s, 'stone', [T('translateY(-3.2px) rotate(4deg)', 0, FALL), T('translateY(0.4px)', 0.6, S), T('none', 1)], 380, d, 'linear');
		},
		/* leaned on, the building gives a little and stands up again; its footing never moves */
		immovable: function (s, d, hard) {
			if (hard) P(s, 'house', [T('none', 0, S), T('skewX(-7deg)', 0.26, FALL), T('skewX(1.8deg)', 0.56, S), T('none', 1)], 560, d, 'linear');
			else P(s, 'house', [T('translateY(-1.6px)', 0, FALL), T('translateY(0.3px)', 0.6, S), T('none', 1)], 340, d, 'linear');
		},
		movable: function (s, d, hard) {
			P(s, 'box', [{ transform: 'translateX(-' + (hard ? 8 : 5) + 'px)' }, { transform: 'none' }], hard ? 620 : 460, d, SPRING);
			['dash1', 'dash2'].forEach(function (c, i) { P(s, c, [{ transform: 'scaleX(0)' }, { transform: 'none' }], 300, d + 140 + i * 60); });
		}
	};
	function move(svg, d, hard) { if (svg) MOVE[svg.dataset.k](svg, d || 0, hard); }

	/* ---- the words ---- */
	function cash(r, k) {
		var L = D.liquidity[k]; if (!L) return '';
		var t = { liquid: 'Cash today', marketable: 'Cash in a few days', fixed_term: 'Cash on its date', locked_in: 'Cash at its date or age', illiquid: 'Cash in months, by a sale' }[k];
		return t + (r && r.when ? ': ' + r.when.charAt(0).toLowerCase() + r.when.slice(1) : '') + '.';
	}
	function brief(k) { return D.liquidity[k] ? info(k).to_cash : k === 'immovable' ? 'land, buildings' : 'all the rest'; }
	function dated(r, k) { return r.when && (k === 'fixed_term' || k === 'locked_in') ? r.when.replace(/^Pays /, '').replace(/^Until /, 'until ') : ''; }
	function has(r, k) { return r.nature === k || r.liquidity === k; }
	function some(k) { return k ? D.records.filter(function (r) { return has(r, k); }) : D.records; }
	function pounds(list) { return list.reduce(function (s, r) { return s + +String(r.alt || r.fig).replace(/[^\d.]/g, ''); }, 0); }
	function records(n) { return n + (n === 1 ? ' record' : ' records'); }
	/* a figure that Hide amounts can cover: words, dates and counts stay */
	function amount(cls, text) { var n = el('span', 'sm-amt ' + cls); n.dataset.say = text; show(n); return n; }
	function show(n) { var t = n.dataset.say; n.textContent = masked && t ? t.charAt(0) + '\u2022\u2022\u2022\u2022' : t; }

	/* ---- a tag ---- */
	function tag(r, k, full) {
		var b = el('button', (full ? 'sm-big' : 'sm-tag') + (info(k).side === 'liquid' ? ' is-liquid' : '')); b.type = 'button'; b.dataset.k = k; b.setAttribute('aria-expanded', 'false'); b.setAttribute('aria-haspopup', 'dialog');
		var inner = add(el('span', 'sm-in'), draw(k)), word = el('span', 'sm-w', info(k).word);
		if (full) add(inner, add(el('span', 'sm-bt'), word, el('span', 'mp-foot mp-ink2 sm-long', D.nature[k] ? info(k).means.split(/[.:]/)[0] + '.' : cash(null, k)), el('span', 'mp-foot mp-ink2 sm-short', brief(k))));
		else { add(inner, word); if (dated(r, k)) add(inner, el('span', 'sm-d', dated(r, k))); }
		add(b, inner); b.appendChild(el('span', 'sr-only', ', ' + r.name + '. What it means'));
		b.addEventListener('click', function () { if (open && open.tag === b) shut(); else tell(b, r, k); });
		return b;
	}

	/* ---- the head: one record as its own page shows it ---- */
	var flat = D.records[0];
	id('sm-note').textContent = flat.note; id('sm-name').textContent = flat.name;
	id('sm-fig').replaceWith(amount('mp-num-l', flat.fig)); add(id('sm-alt'), amount('', flat.alt), document.createTextNode(' \u00b7 ' + flat.when.charAt(0).toLowerCase() + flat.when.slice(1)));
	add(id('sm-full'), tag(flat, flat.nature, true), tag(flat, flat.liquidity, true));

	/* ---- the key: seven sorts, each a press ---- */
	var cells = {};
	function cell(k) {
		var b = el('button', 'sm-cell' + (info(k).side === 'liquid' ? ' is-liquid' : '')), n = some(k).length; b.type = 'button'; b.dataset.k = k; b.setAttribute('aria-pressed', 'false');
		add(b, draw(k), add(el('span', 'sm-ct'), add(el('span', 'sm-cw'), el('span', 'sm-w', info(k).word), el('span', 'sm-n', n)), el('span', 'mp-foot mp-ink2 sm-tc', brief(k))));
		b.lastChild.appendChild(el('span', 'sr-only', '. Show only these'));
		if (!n) b.disabled = true;
		b.addEventListener('click', function () { K.stop(); shut(true); move(K.$('svg', b), 0, true); pick(only === k ? null : k); });
		cells[k] = b; return b;
	}
	[['Can it be moved?', NAT, 'nat'], [D.liquidity.liquid.app_total, LIQ.slice(0, 2), 'now'], ['Non-liquid', LIQ.slice(2), 'non']].forEach(function (g) {
		var box = el('div', 'sm-g sm-g-' + g[2]), row = el('div', 'sm-r'); box.setAttribute('role', 'group'); box.setAttribute('aria-label', g[0]);
		g[1].forEach(function (k) { row.appendChild(cell(k)); });
		add(id('sm-cells'), add(box, el('span', 'mp-over mp-ink2 sm-gc', g[0]), row));
	});

	/* ---- the list ---- */
	var rows = {}, groups = [];
	D.records.forEach(function (r) {
		var g = groups.filter(function (x) { return x.kind === r.kind; })[0];
		if (!g) {
			g = { kind: r.kind, node: el('section', 'sm-kind'), body: el('ul', 'sm-rows'), list: [] }; groups.push(g);
			var h = el('h3', 'mp-over sm-kh'); g.name = el('span', 'mp-ink2'); g.sum = amount('mp-over mp-ink2', '');
			add(h, el('span', 'sm-sw sm-sw-' + TONE[r.kind]), g.name, g.sum); add(g.node, h, g.body); g.node.dataset.kind = r.kind;
		}
		var li = el('li', 'sm-row'), a = el('a', 'mp-sub mp-w6 sm-nm', r.name), t = el('div', 'sm-tags'); a.href = '#';
		add(t, tag(r, r.nature), tag(r, r.liquidity));
		add(li, add(el('div', 'sm-l1'), a, amount('mp-sub mp-w6 sm-fig', r.fig)), add(el('div', 'sm-l2'), t, el('span', 'mp-foot mp-ink2 sm-note', r.note), r.alt ? amount('mp-foot mp-ink2 sm-alt', r.alt) : null));
		li.dataset.id = r.id; rows[r.id] = li; g.list.push(r);
	});
	/* two columns that end together: the split, in the list's own order down each side, with the smallest difference */
	function split(shown) {
		if (shown.length < 2) return [shown, []];
		var w = shown.map(function (g) { return g.now.length * 60 + 32; }), all = w.reduce(function (a, b) { return a + b; }, 0), best = null;
		for (var m = 1; m < 1 << shown.length; m += 2) { var s = 0; w.forEach(function (x, i) { if (m >> i & 1) s += x; }); var d = Math.abs(all - 2 * s); if (!best || d < best[0]) best = [d, m]; }
		return [0, 1].map(function (side) { return shown.filter(function (g, i) { return (best[1] >> i & 1) !== side; }); });
	}
	var list = id('sm-list'), cols = [id('sm-a'), id('sm-b')], two = null;
	function lay() {
		var shown = groups.filter(function (g) { g.now = g.list.filter(function (r) { return !only || has(r, only); }); return g.now.length; });
		two = list.clientWidth > 759;
		var sides = two ? split(shown) : [shown, []];
		list.classList.toggle('sm-one', two && shown.length === 1);
		cols.forEach(function (c, i) {
			sides[i].forEach(function (g) {
				g.name.textContent = g.kind + ' \u00b7 ' + g.now.length; g.sum.dataset.say = K.pounds(pounds(g.now)); show(g.sum);
				g.list.forEach(function (r) { if (g.now.indexOf(r) < 0) rows[r.id].remove(); }); g.now.forEach(function (r) { g.body.appendChild(rows[r.id]); });
				c.appendChild(g.node);
			});
			c.hidden = !sides[i].length;
		});
		groups.forEach(function (g) { if (shown.indexOf(g) < 0) g.node.remove(); });
	}
	function tell2(k) {
		var s = id('sm-say'); s.textContent = ''; s.hidden = !k; if (!k) return;
		var some_ = some(k), p = el('p', 'mp-sub'); add(p, el('strong', 'mp-w6', info(k).word + '. '), document.createTextNode(info(k).means));
		var all = el('button', 'mp-btn mp-btn-plain mp-btn-small sm-all', 'Show all ' + D.records.length); all.type = 'button'; all.addEventListener('click', function () { K.stop(); var c = cells[only]; pick(null); if (c) c.focus(); });
		add(s, p, add(el('span', 'sm-sum'), el('span', 'mp-sub mp-ink2', records(some_.length) + ' \u00b7 '), amount('mp-sub mp-w6', K.pounds(pounds(some_)))), all);
	}
	function near(n) { var b = n.getBoundingClientRect(); return b.width && b.bottom > 0 && b.top < innerHeight; }
	/* only one sort: the rest leave, what stays travels to its new place */
	function pick(k) {
		var was = {}, base = list.getBoundingClientRect(), gone = el('div', 'sm-gone k-over'); gone.setAttribute('aria-hidden', 'true'); gone.inert = true;
		var pieces = function () { return K.$$('.sm-kh, .sm-row', list); };
		pieces().forEach(function (n) { was[key(n)] = near(n) && n.getBoundingClientRect(); });
		if (!K.reduced()) pieces().forEach(function (n) {
			var a = was[key(n)]; if (!a || !k || (n.dataset.id ? has(rec(n.dataset.id), k) : some(k).some(function (r) { return r.kind === n.parentNode.dataset.kind; }))) return;
			var c = n.cloneNode(true); c.style.cssText = 'left:' + (a.left - base.left) + 'px;top:' + (a.top - base.top) + 'px;width:' + a.width + 'px;height:' + a.height + 'px'; gone.appendChild(c);
		});
		only = k; ALL.forEach(function (x) { cells[x].setAttribute('aria-pressed', String(x === k)); }); tell2(k); lay();
		id('sm-live').textContent = k ? info(k).word + ': ' + records(some(k).length) + ' shown.' : 'All ' + D.records.length + ' shown.';
		if (gone.childNodes.length) { list.appendChild(gone); K.play(gone, [{ opacity: 1 }, { opacity: 0 }], 130, { easing: 'linear' }).then(function () { gone.remove(); }); }
		var i = 0;
		pieces().forEach(function (n) {
			var a = was[key(n)], b = n.getBoundingClientRect();
			if (a) { if (a.left !== b.left || a.top !== b.top) K.play(n, [T('translate(' + (a.left - b.left) + 'px,' + (a.top - b.top) + 'px)'), T('none')], 340); }
			else if (near(n)) K.play(n, [{ clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0 0)' }], 260);
			if (k && n.dataset.id && near(n)) move(K.$('.sm-tag[data-k="' + k + '"] svg', n), 180 + 60 * i++);
		});
	}
	function key(n) { return n.dataset.id || 'k-' + n.parentNode.dataset.kind; }
	function rec(x) { return D.records.filter(function (r) { return r.id === x; })[0]; }

	/* ---- what a tag means: a pop-up by the tag on a laptop, a sheet on a phone ---- */
	function tell(b, r, k) {
		K.stop(); shut(true);
		var lay_ = el('div', 'sm-over' + (wide ? '' : ' as-sheet')), box = el('div', 'sm-pop' + (info(k).side === 'liquid' ? ' is-liquid' : '')), n = some(k).length, art = draw(k, 'v-l');
		box.setAttribute('role', 'dialog'); box.setAttribute('aria-labelledby', 'sm-ph'); box.setAttribute('aria-describedby', 'sm-pd'); box.tabIndex = -1; if (!wide) box.setAttribute('aria-modal', 'true');
		var h = el('h3', 'mp-hl', info(k).word); h.id = 'sm-ph'; var said = el('div', 'sm-pt'); said.id = 'sm-pd';
		add(said, el('p', 'mp-sub', info(k).means)); if (dated(r, k)) add(said, el('p', 'mp-sub mp-w6', cash(r, k)));
		var x = el('button', 'sm-x'); x.type = 'button'; x.setAttribute('aria-label', 'Close'); var xs = document.createElementNS(NS, 'svg'); xs.setAttribute('viewBox', '0 0 24 24'); xs.setAttribute('class', 'lc'); xs.setAttribute('aria-hidden', 'true'); xs.appendChild(shape(['path', 's', { d: 'M18 6 6 18M6 6l12 12' }])); x.appendChild(xs); x.addEventListener('click', function () { shut(); });
		var go = el('button', 'mp-btn mp-btn-tinted mp-btn-small', only === k ? 'Show all ' + D.records.length : n === 1 ? 'Show only this one' : 'Show only these ' + n); go.type = 'button';
		go.addEventListener('click', function () { var next = only === k ? null : k; shut(true); K.stop(); pick(next); cells[k].focus({ preventScroll: true }); if (!wide) cells[k].scrollIntoView({ block: 'nearest', behavior: K.reduced() ? 'auto' : 'smooth' }); });
		var top = add(el('div', 'sm-ptop'), art, add(el('div', 'sm-ph'), h, el('span', 'mp-foot mp-ink2', r.name + (r.when && !dated(r, k) ? ' \u00b7 ' + r.when.charAt(0).toLowerCase() + r.when.slice(1) : ''))), x);
		if (!wide) add(box, el('span', 'mp-grabber sm-grab'));
		add(box, top, said, go); if (!wide) { var sc = el('div', 'sm-scrim'); sc.addEventListener('click', function () { shut(); }); add(lay_, sc); }
		add(lay_, box); document.body.appendChild(lay_);
		b.setAttribute('aria-expanded', 'true'); open = { tag: b, node: lay_, box: box };
		if (wide) {
			var a = b.getBoundingClientRect(), p = box.getBoundingClientRect(), under = a.bottom + 6 + p.height < innerHeight - 8;
			box.style.left = Math.max(12, Math.min(a.left - 12, innerWidth - p.width - 12)) + 'px'; box.style.top = (under ? a.bottom + 6 : Math.max(8, a.top - p.height - 6)) + 'px';
			box.style.transformOrigin = '28px ' + (under ? '0' : '100%'); K.play(box, [T('translateY(' + (under ? -6 : 6) + 'px) scale(0.95)'), T('none')], 260);
		} else { K.play(sc, [{ opacity: 0 }, { opacity: 1 }], 200, { easing: 'linear' }); K.play(box, [T('translateY(105%)'), T('none')], 380, { easing: K.ease.sheet }); drag(box); }
		box.focus({ preventScroll: true });
		move(K.$('svg', b), 0, true); move(art, wide ? 90 : 240, true);
	}
	function shut(quiet) {
		if (!open) return; var o = open; open = null; o.tag.setAttribute('aria-expanded', 'false');
		if (o.node.contains(document.activeElement) || document.activeElement === document.body) o.tag.focus({ preventScroll: true });
		if (quiet || wide || K.reduced()) { o.node.remove(); return; }
		K.stop(); o.node.inert = true; o.node.classList.add('k-over', 'sm-leave');
		K.play(o.box, [T(getComputedStyle(o.box).transform), T('translateY(105%)')], 240, { easing: 'cubic-bezier(0.4, 0, 0.8, 0.5)', fill: 'both' }).then(function () { o.node.remove(); });
		K.play(K.$('.sm-scrim', o.node), [{ opacity: 1 }, { opacity: 0 }], 220, { easing: 'linear', fill: 'both' });
	}
	/* the sheet follows a finger and closes when let go low enough */
	function drag(box) {
		var y0 = null, dy = 0;
		box.addEventListener('pointerdown', function (e) { if (e.target.closest('button')) return; y0 = e.clientY; dy = 0; box.setPointerCapture(e.pointerId); });
		box.addEventListener('pointermove', function (e) { if (y0 == null) return; dy = Math.max(0, e.clientY - y0); box.style.transform = 'translateY(' + dy + 'px)'; });
		function up() { if (y0 == null) return; y0 = null; if (dy > 70) { shut(); return; } box.style.transform = ''; if (dy) K.play(box, [T('translateY(' + dy + 'px)'), T('none')], 220); }
		box.addEventListener('pointerup', up); box.addEventListener('pointercancel', up);
	}
	document.addEventListener('keydown', function (e) {
		if (e.key === 'Escape') { if (open) { e.preventDefault(); shut(); } else if (only) { K.stop(); pick(null); } return; }
		if (e.key !== 'Tab' || !open) return;
		var f = K.$$('button', open.box), at = f.indexOf(document.activeElement), to = e.shiftKey ? (at <= 0 ? f.length - 1 : at - 1) : (at + 1) % f.length; e.preventDefault(); f[to].focus();
	});
	document.addEventListener('pointerdown', function (e) { if (wide && open && !open.node.contains(e.target) && !open.tag.contains(e.target)) shut(true); });
	if (K.scroller) K.scroller.addEventListener('scroll', function () { if (wide && open) shut(true); }, { passive: true });
	addEventListener('resize', function () { if (wide) shut(true); if (two !== list.clientWidth > 759) lay(); });

	/* Hide amounts, the page's own button */
	var shell = K.device === 'iphone' && id('device').shadowRoot, eye = shell ? shell.querySelector('[aria-label="Hide amounts"]') : K.$('[data-testid="mp.head.hide"]');
	if (eye) eye.addEventListener('click', function () { masked = !masked; eye.setAttribute('aria-pressed', String(masked)); K.$$('.sm-amt').forEach(show); });

	/* ---- arrival: each drawing settles once, in a short wave down the list, as it is first seen ---- */
	function wave(nodes) {
		nodes.map(function (n) { return [n, n.getBoundingClientRect()]; }).filter(function (x) { return x[1].bottom > 0 && x[1].top < innerHeight; })
			.sort(function (a, b) { return a[1].top - b[1].top || a[1].left - b[1].left; }).forEach(function (x, i, all) { K.$$('svg.v', x[0]).forEach(function (s, j) { move(s, 80 + Math.min(45, 480 / all.length) * i + 40 * j); }); });
	}
	function arrive() { wave([id('sm-full'), id('sm-cells')].concat(K.$$('.sm-row', list))); }
	lay(); var first = K.$$('.sm-row', list).filter(near); arrive();
	K.$$('.sm-row', list).forEach(function (n) { if (first.indexOf(n) < 0) K.seen(n, function () { if (!only) K.$$('svg.v', n).forEach(function (s, j) { move(s, 40 * j); }); }); });
	K.onPlay(function () { shut(true); if (only) { only = null; ALL.forEach(function (x) { cells[x].setAttribute('aria-pressed', 'false'); }); tell2(null); lay(); } if (K.scroller) K.scroller.scrollTop = 0; arrive(); });
})();
