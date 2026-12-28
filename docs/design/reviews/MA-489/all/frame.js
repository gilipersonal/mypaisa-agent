/* MA-489: the picked page, 1a, for every kind of asset. The frame: the head, the line that says what is lit, the rows round
   the picture, the pop-ups and the What if. A kind's picture is a function in P.PICS (pics/*.js) that returns
   {node, rest, says, lift(key), play(), strip, sum?, what?(stop or null)}; the frame does the rest. */
(function () {
	'use strict';
	var rec = document.getElementById('rec'), D = K.data, ALL = JSON.parse(document.getElementById('data').textContent), said = null;
	var hidden = false, lit = null, host = {}, say = null, draw = null, V = null, dlg = null, NS = 'http://www.w3.org/2000/svg';
	K.$$('[data-host]', rec).forEach(function (n) { host[n.dataset.host] = n; });
	var IC = {
		pencil: [['path', { d: 'M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z' }], ['path', { d: 'm15 5 4 4' }]],
		right: [['path', { d: 'm9 18 6-6-6-6' }]], down: [['path', { d: 'm6 9 6 6 6-6' }]], left: [['path', { d: 'm15 18-6-6 6-6' }]], check: [['path', { d: 'M20 6 9 17l-5-5' }]], x: [['path', { d: 'M18 6 6 18' }], ['path', { d: 'm6 6 12 12' }]],
		copy: [['rect', { width: 14, height: 14, x: 8, y: 8, rx: 2 }], ['path', { d: 'M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2' }]],
		clip: [['path', { d: 'm16 6-8.414 8.586a2 2 0 0 0 2.829 2.829l8.414-8.586a4 4 0 1 0-5.657-5.657l-8.379 8.551a6 6 0 1 0 8.485 8.485l8.379-8.551' }]],
		lock: [['rect', { width: 18, height: 11, x: 3, y: 11, rx: 2 }], ['path', { d: 'M7 11V7a5 5 0 0 1 10 0v4' }]],
		key: [['path', { d: 'M2.586 17.414A2 2 0 0 0 2 18.828V21a1 1 0 0 0 1 1h3a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h1a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h.172a2 2 0 0 0 1.414-.586l.814-.814a6.5 6.5 0 1 0-4-4z' }], ['circle', { cx: 16.5, cy: 7.5, r: 0.5, fill: 'currentColor' }]],
		clock: [['circle', { cx: 12, cy: 12, r: 10 }], ['path', { d: 'M12 6v6l4 2' }]], calendar: [['rect', { x: 3, y: 4, width: 18, height: 18, rx: 2 }], ['path', { d: 'M16 2v4M8 2v4M3 10h18' }]], coins: [['circle', { cx: 8, cy: 8, r: 6 }], ['path', { d: 'M18.1 10.4A6 6 0 1 1 10.3 18M7 6h1v4M16.7 13.9l.7.7-2.8 2.8' }]],
		chat: [['path', { d: 'M7.9 20A9 9 0 1 0 4 16.1L2 22z' }]], build: [['rect', { x: 2, y: 6, width: 20, height: 8, rx: 1 }], ['path', { d: 'M17 14v7' }], ['path', { d: 'M7 14v7' }], ['path', { d: 'M17 3v3' }], ['path', { d: 'M7 3v3' }], ['path', { d: 'M10 14 2.3 6.3' }], ['path', { d: 'm14 6 7.7 7.7' }], ['path', { d: 'm8 6 8 8' }]]
	};
	function sv(name, at) { var n = document.createElementNS(NS, name); Object.keys(at || {}).forEach(function (k) { n.setAttribute(k, at[k]); }); return n; }
	function icon(name, cls) {
		var s = sv('svg', { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true', 'class': 'a-ic ' + (cls || '') });
		IC[name].forEach(function (p) { s.appendChild(sv(p[0], p[1])); }); return s;
	}
	/* words into a node; every amount, every share and every number of shares or units in them goes behind the mask while amounts are
	   hidden: a price is public, so a count with its price is the amount */
	var MONEY = '[₹£][\\d,]+(?:\\.\\d+)?|\\d+(?:\\.\\d+)?%|\\d[\\d,]*(?:\\.\\d+)?(?= (?:shares?|units?)\\b)', COUNT = /^(Shares|Units)$/;
	function words(n, t) {
		String(t).split(new RegExp('(' + MONEY + ')')).forEach(function (w, i) {
			if (i % 2 && hidden) { var m = document.createElement('span'); m.className = 'mp-mask'; m.dataset.ccy = w[0] === '₹' ? 'INR' : w[0] === '£' ? 'GBP' : 'none'; n.appendChild(m); }
			else if (w) n.appendChild(document.createTextNode(w));
		}); return n;
	}
	function plain(t) { return hidden ? t.replace(new RegExp(MONEY, 'g'), 'hidden') : t; }
	function el(tag, cls, kids, at) {
		var n = document.createElement(tag); if (cls) n.className = cls;
		[].concat(kids == null ? [] : kids).forEach(function (k) { if (typeof k === 'string') words(n, k); else if (k) n.appendChild(k); });
		Object.keys(at || {}).forEach(function (k) { if (k === 'css') n.style.cssText = at.css; else if (k === 'go') n.addEventListener('click', at.go); else n.setAttribute(k, at[k]); });
		return n;
	}
	function empty(n) { while (n.firstChild) n.firstChild.remove(); return n; }
	function num(t) { return Number(String(t).replace(/[^\d.]/g, '')); }

	/* rows that are always full: n tiles over the fewest rows, spread evenly, the fuller rows first */
	function even(n, max) { var r = Math.ceil(n / max), base = Math.floor(n / r), more = n % r, out = []; for (var i = 0; i < r; i++) for (var k = base + (i < more ? 1 : 0), j = 0; j < k; j++) out.push(k); return out; }
	/* on a phone two short ones share a row; a long one, or one left over, has its own */
	function pairs(wide) { var out = []; for (var i = 0; i < wide.length; i++) { if (!wide[i] && i + 1 < wide.length && !wide[i + 1]) { out.push(2, 2); i++; } else out.push(1); } return out; }
	function fit(tiles, d, m, s) { tiles.forEach(function (t, i) { t.style.cssText = '--d:' + d[i] + ';--m:' + m[i] + ';--s:' + s[i]; }); }

	/* ---- light one thing: its part of the picture lifts, its facts light, the line above says it ---- */
	function light(key, from) {
		var was = lit; lit = key && key !== lit ? key : null; if (key && from === 'scrub') lit = key; if (lit === was && from === 'scrub') return;
		V.lift(lit);
		K.$$('[data-f]', rec).forEach(function (n) {
			var on = !!lit && n.dataset.f.split(' ').indexOf(lit) >= 0; n.classList.toggle('lit', on);
			var b = n.matches('button') ? n : K.$('button.tl-f', n); if (b && !b.dataset.opens) b.setAttribute('aria-pressed', on);
		});
		tell(lit ? V.says[lit] : V.rest, from === 'scrub');
		if (lit && from && from !== 'scrub') travel(from);
	}
	function tell(t, still) { say.setAttribute('aria-live', still ? 'off' : 'polite'); var n = el('span', '', t); empty(say).appendChild(n); K.play(n, [{ transform: 'translateY(6px)' }, { transform: 'none' }], 220); }
	function seen(n) { var r = n.getBoundingClientRect(), low = K.device === 'desk' ? innerHeight : innerHeight - 90; return r.width && r.top > 0 && r.bottom < low ? r : null; }
	/* a shadow of what was pressed goes to what it belongs to, and is gone when it arrives */
	function travel(from) {
		if (K.reduced()) return; var inPic = draw.contains(from) || host.sum.contains(from);
		var a = from.getBoundingClientRect(), to = K.$$(inPic ? '.tl.lit' : '.a-draw .on').map(function (n) { return n; }).filter(seen)[0]; if (!to) return;
		K.$$('.a-ghost').forEach(function (n) { n.remove(); });
		var b = to.getBoundingClientRect(), g = el('div', 'k-over a-ghost', null, { css: 'width:' + b.width + 'px;height:' + b.height + 'px;opacity:0;transform-origin:0 0' }); document.body.appendChild(g);
		var end = 'translate(' + b.left + 'px,' + b.top + 'px)';
		K.play(g, [{ transform: 'translate(' + a.left + 'px,' + a.top + 'px) scale(' + a.width / b.width + ',' + a.height / b.height + ')', opacity: 0.22 }, { transform: end, opacity: 0.16, offset: 0.8 }, { transform: end, opacity: 0 }], 380).then(function () { g.remove(); });
	}
	function hit(key, css, label) { return el('button', 'a-hit', null, { type: 'button', css: css, 'aria-label': plain(label), go: function (e) { light(key, e.currentTarget); } }); }
	function lab(t, css, cls) { return el('span', 'a-lab ' + (cls || ''), t, { css: css }); }

	/* ---- what a picture uses ---- */
	var P = (window.P = { PICS: {}, D: D, el: el, sv: sv, icon: icon, IC: IC, lab: lab, hit: hit, num: num, words: words, plain: plain, light: light, empty: empty, today: String(ALL.today).split('-').reverse().map(function (x, i) { return i === 1 ? ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][+x - 1] : x; }) });
	P.today.unshift(''); /* ['', '27', 'Dec', '2026'], as a match gives it */
	Object.defineProperty(P, 'hidden', { get: function () { return hidden; } }); Object.defineProperty(P, 'lit', { get: function () { return lit; } });

	/* ---- the pop-up ---- */
	function open(title, body, focus) {
		var fresh = !dlg; if (fresh) {
			dlg = el('dialog', 'a-dlg mp', null, { 'aria-labelledby': 'a-dt' }); document.body.appendChild(dlg);
			dlg.addEventListener('cancel', function (e) { e.preventDefault(); shut(); }); dlg.addEventListener('click', function (e) { if (e.target === dlg) shut(); });
		}
		empty(dlg); dlg.appendChild(el('div', 'dl-h', [el('h2', 'mp-t3', title, { id: 'a-dt' }), el('button', 'a-icb', icon('x'), { type: 'button', 'aria-label': 'Close', go: shut })])); dlg.appendChild(body);
		if (!dlg.open) { dlg.showModal(); var low = innerWidth < 600; K.play(dlg, low ? [{ transform: 'translateY(100%)' }, { transform: 'none' }] : [{ transform: 'translateY(14px) scale(0.97)', opacity: 0 }, { transform: 'none', opacity: 1 }], low ? 340 : 220, { easing: low ? K.ease.sheet : K.ease.smooth }); }
		var f = focus || K.$('.dl-b button', dlg) || K.$('button', dlg); f.focus({ preventScroll: true }); if (f.select) f.select();
	}
	function shut() { if (!dlg || !dlg.open) return; var low = innerWidth < 600, d = dlg, over = function () { if (d.open) d.close(); }; if (K.reduced()) return over(); K.play(d, low ? [{ transform: 'none' }, { transform: 'translateY(100%)' }] : [{ opacity: 1 }, { opacity: 0 }], low ? 220 : 140, { easing: K.ease.out, fill: 'forwards' }).then(function () { over(); d.getAnimations().forEach(function (a) { a.cancel(); }); }); }
	function edit(name, was, put, note) {
		var i = el('input', '', null, { type: 'text', 'aria-label': name, autocomplete: 'off' }); i.value = was || '';
		var b = el('form', 'dl-b', [i, el('p', 'mp-foot mp-ink2', note || 'The change is kept in the log, with who made it.'), el('div', 'dl-a', [el('button', 'mp-btn mp-btn-tinted', 'Cancel', { type: 'button', go: shut }), el('button', 'mp-btn mp-btn-primary', 'Save', { type: 'submit' })])]);
		b.addEventListener('submit', function (e) { e.preventDefault(); var t = i.value.trim(); shut(); if (t && put) put(t); });
		open((was ? 'Correct ' : 'Add ') + name.charAt(0).toLowerCase() + name.slice(1), b, i);
	}
	function balance() { edit('Balance', hidden ? '' : D.value, null, 'The balance on record is of ' + D.as_of + '. Save writes a correction, and Audit keeps what it was.'); }
	function file() {
		var f = D.files[0]; if (!f) return; var row = function (a, b) { return el('div', '', [el('span', 'mp-foot mp-ink2', a), el('b', '', b)]); };
		open(f.name, el('div', 'dl-b', [el('div', 'slip', [el('span', 'mp-hl', D.details_on_record[1][1]), row('Amount', D.put_in), row('Opened', D.opened), row('Matures', D.matures)]), el('p', '', f.gave), el('p', 'mp-foot mp-ink2', f.note + ' · ' + D.details_on_record[7][1].split(', ')[1])]));
	}
	function missing() {
		open('Not on record', el('div', 'dl-b list', D.details_not_on_record.map(function (n) { return el('button', 'dl-i', [el('span', '', n), el('span', '', filled[n] ? [filled[n]] : [icon('pencil', 's'), 'Add'])], { type: 'button', go: function () { edit(n, filled[n], function (t) { filled[n] = t; status(n + ' added'); }); } }); })));
	}
	var filled = {}, fixed = {};
	function status(t) { host.status.textContent = t; }

	/* ---- the mosaic round it ---- */
	function tile(t) {
		var face = el('button', 'tl-f', [el('span', 'mp-foot mp-ink2', t.l), t.raw ? null : el('span', 'v' + (t.small ? ' sm-v' : ''), t.v), el('span', 'mp-foot mp-ink2', t.s)], { type: 'button', 'aria-pressed': 'false', go: function (e) { light(t.f.split(' ')[0] === lit || t.f.split(' ').indexOf(lit) >= 0 ? lit : t.f.split(' ')[0], e.currentTarget); } });
		if (t.raw) { var v = document.createElement('span'); v.className = 'v'; v.textContent = t.v; face.insertBefore(v, face.lastChild); }
		var n = el('div', 'tl', face, { 'data-f': t.f });
		if (t.act) n.appendChild(el(t.act[2] ? 'button' : 'a', 'tl-act', [el('span', t.act[2] ? 'only-wide' : '', t.act[0]), icon(t.act[2] ? 'pencil' : 'right', 's')], t.act[2] ? { type: 'button', 'aria-label': t.act[1], go: t.act[2] } : { href: '#', 'aria-label': t.act[1] }));
		return n;
	}
	function detail(d) {
		var opens = d[0] === 'Read from', n = el('div', 'tl'), copies = /copy/.test(d[2]), secret = hidden && (copies || COUNT.test(d[0])), fixes = /edit/.test(d[2]), val = el('span', 'v', secret ? '0%' : d[0] === 'Rate' ? null : fixed[d[0]] || d[1]), hasFile = /1 file/.test(d[2]);
		if (d[0] === 'Rate') val.textContent = fixed.Rate || d[1];
		if (copies && !secret) n.dataset.copy = '';
		if (hasFile) n.dataset.f = 'file' + (d[0] === 'Opened' ? ' in' : ' land');
		n.appendChild(el(opens || fixes ? 'button' : 'div', 'tl-f', [el('span', 'l mp-foot mp-ink2', [d[0], hasFile ? icon('clip', 's clip') : null, opens || fixes ? icon(opens ? 'right' : 'pencil', 's') : null]), val], opens || fixes ? { type: 'button', 'data-opens': '1', 'aria-label': (opens ? 'Open the file: ' : 'Correct ' + d[0] + ': ') + (secret ? 'hidden' : d[0] === 'Rate' ? d[1] : plain(d[1])) + (hasFile ? ', from the kept slip' : ''), go: opens ? file : function () { edit(d[0], secret ? '' : fixed[d[0]] || d[1], function (t) { fixed[d[0]] = t; empty(val); words(val, t); K.play(val, [{ transform: 'translateY(8px)' }, { transform: 'none' }], 240); status(d[0] + ' corrected'); }); } } : null));
		if (copies && !secret) { var c = el('button', 'tl-act a-copy', icon('copy'), { type: 'button', 'aria-label': 'Copy the account number', go: function () { var put = function (name) { empty(c).appendChild(icon(name)); c.classList.toggle('done', name === 'check'); }; if (navigator.clipboard) navigator.clipboard.writeText(d[1]).catch(function () {}); put('check'); status('Account number copied'); K.play(c.firstChild, [{ transform: 'scale(0.4)' }, { transform: 'none' }], 260, { easing: K.ease.spring }); setTimeout(function () { put('copy'); }, 1600); } }); n.appendChild(c); }
		return n;
	}
	function details() {
		var S = empty(host.det), on = D.details_on_record; if (!on.length) return;
		/* the file is its own tile below, so the row that says it was read from one goes there; on a phone all but the number wait behind one press */
		on = on.filter(function (d) { return d[0] !== 'Read from' || !D.files.length; }); var rank = { Scheme: 1, Nominee: 2 }, at = function (d) { return rank[d[0].split(' ')[0]] || (/^(Opened|Matures)/.test(d[0]) ? 3 : 0); }; on = on.slice().sort(function (a, b) { return at(a) - at(b); });
		var all = on.map(detail), late = all.slice(1), cells = el('div', 'a-cells'), wide = function (d) { return d[1].length > 27 || /copy/.test(d[2]); };
		fit(all, even(on.length, 5), even(on.length, 3), [1].concat(pairs(on.slice(1).map(wide)))); all.forEach(function (n) { cells.appendChild(n); });
		var top = el('div', 'a-dh', el('h3', 'mp-hl', 'Key details'));
		if (late.length > 1) {
			late.forEach(function (n) { n.classList.add('late'); });
			var word = el('span', '', late.length + ' more'), btn = el('button', 'tl-act a-more', [word, icon('down', 's')], { type: 'button', 'aria-expanded': 'false', go: function () {
				var open = !S.classList.contains('all'), h = S.offsetHeight; S.classList.toggle('all', open); btn.setAttribute('aria-expanded', open); word.textContent = open ? 'Fewer' : late.length + ' more'; h = S.offsetHeight - h;
				if (open) late.forEach(function (n, i) { K.play(n, [{ transform: 'translateY(-10px)' }, { transform: 'none' }], 240, { delay: i * 24 }); }); K.play(host.foot, [{ transform: 'translateY(' + -h + 'px)' }, { transform: 'none' }], 280);
			} }); top.appendChild(btn);
		}
		S.appendChild(top); S.appendChild(cells);
	}
	function go(cls, kids, at, more) { return el('div', 'tl', [el('button', 'tl-f ' + cls, kids, Object.assign({ type: 'button', 'aria-haspopup': 'dialog', 'data-opens': '1' }, at)), more || el('span', 'tl-act', icon('right', 's'), { 'aria-hidden': 'true', css: 'pointer-events:none' })]); }
	function history() {
		open('Events', el('div', 'dl-b list ev', D.events.map(function (e) { return el('div', 'dl-e', [el('span', '', [el('b', '', e.title), el('span', 'mp-foot mp-ink2', [e.day, e.by].filter(Boolean).join(' \u00b7 '))]), el('b', 'dl-n', e.fig || '')]); })));
	}
	function asks() {
		open('Not on record yet', el('div', 'dl-b list', D.asks.map(function (a) { return el('button', 'dl-i two', [el('span', '', [a[0], el('span', 'mp-foot mp-ink2', a[1])]), el('span', '', [icon('chat', 's'), 'Say it'])], { type: 'button', go: function () { shut(); status('The chat opens on this record'); } }); })));
	}
	function foot() {
		var F = empty(host.foot), out = [], n = D.details_not_on_record.length, e = D.events[0], none = D.files_empty || '', i = none.indexOf('. '), why = none.slice(i + 2);
		(D.notes || []).forEach(function (x) { out.push(go('', [el('span', 'mp-foot mp-ink2', x[0]), el('span', 'v sm-v', x[1]), el('span', 'mp-foot mp-ink2 only-wide', x[2])], { go: function () { open(x[0], el('div', 'dl-b', [el('p', 'mp-hl', x[1]), el('p', '', x[2])])); } })); });
		if (e) out.push(D.events.length > 1
			? go('', [el('span', 'mp-foot mp-ink2', 'Events \u00b7 ' + D.events.length), el('span', 'tl-row', [el('span', 'v sm-v', e.title), el('span', 'v sm-v', e.fig)]), el('span', 'mp-foot mp-ink2', [e.day, e.by].filter(Boolean).join(' \u00b7 '))], { go: history })
			: el('div', 'tl', el('button', 'tl-f', [el('span', 'mp-foot mp-ink2', 'Events \u00b7 1'), el('span', 'tl-row', [el('span', 'v sm-v', e.title), el('span', 'v sm-v', e.fig)]), el('span', 'mp-foot mp-ink2', [e.day, e.by].filter(Boolean).join(' \u00b7 '))], { type: 'button', 'aria-pressed': 'false', go: function (x) { light(e.f || V.event, x.currentTarget); } }), { 'data-f': e.f || V.event || '' }));
		if ((D.asks || []).length) out.push(go('', [el('span', 'mp-foot mp-ink2 only-wide', 'Not on record yet'), el('span', 'v sm-v', D.asks[0][0]), el('span', 'mp-foot mp-ink2 only-wide', D.asks.length > 1 ? 'and ' + (D.asks.length - 1) + ' more' : D.asks[0][1])], { go: asks }));
		if (n) out.push(go('', [el('span', 'mp-foot mp-ink2 only-wide', D.details_on_record.length ? 'Other details' : 'Key details'), el('span', 'v sm-v', n + ' not on record'), el('span', 'mp-foot mp-ink2 only-wide', D.details_not_on_record.slice(0, 2).join(', ') + (n > 3 ? ' and ' + (n - 2) + ' more' : n === 3 ? ', ' + D.details_not_on_record[2] : ''))], { go: missing }));
		if (D.files.length) out.push(el('div', 'tl', [el('button', 'tl-f', [el('span', 'mp-foot mp-ink2', 'Files \u00b7 ' + D.files.length), el('span', 'v sm-v', D.files[0].name + ' \u00b7 ' + D.files[0].note.split(' \u00b7 ')[1]), el('span', 'mp-foot mp-ink2', D.files[0].gave)], { type: 'button', 'aria-pressed': 'false', go: function (x) { light('file', x.currentTarget); } }), el('button', 'tl-act', ['Open', icon('right', 's')], { type: 'button', 'aria-label': 'Open ' + D.files[0].name, 'aria-haspopup': 'dialog', go: file })], { 'data-f': 'file' }));
		else out.push(go('', [el('span', 'mp-foot mp-ink2 only-wide', 'Files'), el('span', 'v sm-v', none.slice(0, i)), el('span', 'mp-foot mp-ink2 only-wide', why)], { go: function () { open('No files yet', el('div', 'dl-b', el('p', '', why))); } }));
		fit(out, even(out.length, out.length === 4 ? 4 : 3), even(out.length, 2), pairs(out.map(function (_, k) { return k === 0 && !!e; }))); out.forEach(function (t) { F.appendChild(t); });
	}

	/* ---- the What if: the picture itself moves to the figure tried; nothing is saved ---- */
	function whatIf() {
		var W = D.what_if, H = empty(host.what), was = K.$('.a-wrow', rec); if (was) was.remove(); H.hidden = !W || hidden; if (H.hidden) return;
		var btn = el('button', 'a-wb', [el('span', '', 'What if'), icon('down', 's')], { type: 'button', 'aria-expanded': 'false', 'aria-controls': 'a-wi' });
		var say = el('b', ''), outs = el('div', 'wi-o', null, { 'aria-live': 'polite' }), back = el('button', 'tl-act wi-back', 'Reset', { type: 'button', 'aria-label': W.real ? 'Back to the record' : 'Start again', go: function () { range.value = W.at; to(W.at); range.focus({ preventScroll: true }); } });
		var range = el('input', 'wi-r', null, { type: 'range', min: 0, max: W.stops.length - 1, step: 1, 'aria-label': 'What if: ' + W.label.toLowerCase() }); range.value = W.at;
		var panel = el('div', 'a-wi', [el('div', 'wi-h', [el('span', '', [W.label + ' ', say]), back]), range, outs, el('p', 'mp-foot mp-ink2', 'Only to look at. Not a forecast, and nothing is saved.')], { id: 'a-wi', hidden: '' });
		function to(i) {
			var s = W.stops[i], own = i === W.at; words(empty(say), s.say); range.setAttribute('aria-valuetext', s.say); back.style.visibility = own ? 'hidden' : 'visible'; empty(outs); range.style.setProperty('--at', 100 * i / (W.stops.length - 1) + '%');
			s.outs.forEach(function (o) { outs.appendChild(el('span', '', [el('span', 'mp-foot mp-ink2', o[0]), el('b', o[2] === 'up' ? 'mp-up' : o[2] === 'down' ? 'mp-dq' : '', (o[2] === 'up' ? '\u25b2 ' : o[2] === 'down' ? '\u25bc ' : '') + o[1])])); });
			host.draw.classList.toggle('supposing', !own); if (V.what) V.what(own ? null : s); sums(own ? null : s.outs);
			/* the line above the picture says what is tried, never the record's figures while the picture shows others */
			if (!own) empty(host.say).appendChild(el('span', '', W.label + ' ' + s.say + '.')); else if (!lit) empty(host.say).appendChild(el('span', '', V.rest));
		}
		/* the sum follows what is tried: a box takes the figure that carries its own words, "at maturity" */
		function sums(outs) { K.$$('.a-sm', host.sum).forEach(function (b, i) { var own = V.sum[i], tried = outs && outs.filter(function (o) { return o[0].toLowerCase() === own[1].toLowerCase(); })[0]; words(empty(b.firstChild), tried ? tried[1] : own[0]); }); }
		range.addEventListener('input', function () { to(+range.value); });
		btn.addEventListener('click', function () { var on = panel.hidden; light(null); panel.hidden = !on; btn.setAttribute('aria-expanded', on); if (on) { to(W.at); K.play(panel, [{ transform: 'translateY(-8px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 220); } else { range.value = W.at; to(W.at); } });
		/* the panel has a row of its own under the picture and the head, so neither side is left blank beside it */
		H.appendChild(btn); host.strip.parentNode.insertBefore(el('div', 'a-wrow', panel), host.strip); to(W.at);
	}
	function head() {
		var C = empty(host.chips), v = K.$('[data-money]', rec);
		/* the two tags come first, drawn by tags.js as 2a picks; then what else the record is */
		['nature', 'liquidity'].forEach(function (k) { C.appendChild(window.TAGS ? window.TAGS.chip(D.tags, k) : el('span', 'mp-chip mp-neutral', D.tags[k], { 'data-tag': k })); });
		D.chips.forEach(function (c) { C.appendChild(el('span', 'mp-chip mp-neutral', [c[1] ? icon(c[1], 's') : null, c[0]])); });
		if (D.xirr) C.appendChild(el('button', 'mp-chip mp-neutral a-xirr', 'XIRR ' + D.xirr[0], { type: 'button', 'aria-haspopup': 'dialog', go: function () { open('How the yearly rate is worked out', el('div', 'dl-b', [el('p', 'mp-hl', D.xirr[0]), el('p', '', D.xirr[1])])); } }));
		words(empty(v), D.value); empty(host.beside);
		empty(host.alt); words(host.alt, [D.alt, D.valued ? 'valued ' + D.valued : D.as_of ? 'as of ' + D.as_of : D.alt_note === undefined ? 'from the kept slip' : D.alt_note].filter(Boolean).join(' \u00b7 '));
		if (D.value_editable) host.beside.appendChild(el('button', 'a-icb', icon('pencil'), { type: 'button', 'aria-label': 'Correct the balance', 'aria-haspopup': 'dialog', go: balance }));
		if (D.file_marks) host.beside.appendChild(el('button', 'a-icb', icon('clip'), { type: 'button', 'aria-label': 'The amount came from ' + D.files[0].name + '. Open it', 'aria-haspopup': 'dialog', go: file }));
	}
	function show() {
		say = host.say; draw = host.draw; V = P.PICS[D.pic](); lit = null; head(); empty(draw).appendChild(V.node); V.lift(null); empty(say).appendChild(el('span', '', V.rest));
		var S = empty(host.sum); (V.sum || []).forEach(function (s) { S.appendChild(el('button', 'a-sm', [el('b', '', s[0]), el('span', 'mp-foot mp-ink2', s[1])], { type: 'button', 'data-f': s[2], 'aria-pressed': 'false', go: function (e) { light(s[2], e.currentTarget); } })); if (s[3]) S.appendChild(el('span', 'a-op', s[3], { 'aria-hidden': 'true' })); });
		var t = V.strip.map(tile), on = V.strip.filter(function (x) { return !x.dup; }), sm = pairs(on.map(function (x) { return !!x.w; }));
		fit(t, even(t.length, 5), even(t.length, 3), V.strip.map(function (x) { var i = on.indexOf(x); return x.ss || (i < 0 ? 1 : sm[i]); })); empty(host.strip); t.forEach(function (n, i) { if (V.strip[i].dup) n.classList.add('dup'); host.strip.appendChild(n); });
		details(); foot(); whatIf();
	}
	rec.addEventListener('keydown', function (e) { if (e.key === 'Escape' && lit) light(null); });
	var inside = document.getElementById('device'), eye = K.$('[data-testid="mp.head.hide"]') || (inside && inside.shadowRoot && inside.shadowRoot.querySelector('[aria-label="Hide amounts"]'));
	if (eye) eye.addEventListener('click', function () { hidden = !hidden; eye.setAttribute('aria-pressed', hidden); K.stop(); show(); });
	function calm() { document.documentElement.classList.toggle('a-calm', K.reduced()); } addEventListener('hashchange', calm); calm();
	P.balance = balance; P.edit = edit; P.open = open; P.show = show; P.start = function () { show(); K.seen(draw, function () { V.play(); }); };
	K.onPlay(function () { if (dlg && dlg.open) dlg.close(); light(null); K.scroller.scrollTop = 0; V.play(); });
})();
