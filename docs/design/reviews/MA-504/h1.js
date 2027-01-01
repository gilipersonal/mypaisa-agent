/* MA-504, h1, The home being paid for: the page's small parts, copied from ../MA-497/3a.js (words, icons, figures, hidden amounts, the lit figure, the tip) and the joins
   to the sheets (kit/sheet.js) and to the other pages. window.U holds them; h1/home.js makes the page. */
(function () {
	'use strict';
	var NS = 'http://www.w3.org/2000/svg', U = (window.U = { hidden: false }), inside = document.getElementById('device'), hides = [];
	U.sv = function (name, at, kids) { var n = document.createElementNS(NS, name); Object.keys(at || {}).forEach(function (k) { n.setAttribute(k, at[k]); }); (kids || []).forEach(function (k) { n.appendChild(k); }); return n; };
	var sv = U.sv;
	var IC = {
		right: ['m9 18 6-6-6-6'], left: ['m15 18-6-6 6-6'], down: ['m6 9 6 6 6-6'], x: ['M18 6 6 18', 'm6 6 12 12'], check: ['M20 6 9 17l-5-5'], grip: ['m9 7-5 5 5 5', 'm15 7 5 5-5 5'],
		clock: ['M12 6v6l4 2', 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Z'], calendar: ['M8 2v4', 'M16 2v4', 'M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z', 'M3 10h18'],
		today: ['M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.740 2.740L3 8', 'M3 3v5h5'], ccw: ['M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.740 2.740L3 8', 'M3 3v5h5'], cw: ['M21 12a9 9 0 1 1-9-9c2.520 0 4.930 1 6.740 2.740L21 8', 'M21 3v5h-5'],
		above: ['M14.106 5.553a2 2 0 0 0 1.788 0l3.659-1.830A1 1 0 0 1 21 4.619v12.764a1 1 0 0 1-.553.894l-4.553 2.277a2 2 0 0 1-1.788 0l-4.212-2.106a2 2 0 0 0-1.788 0l-3.659 1.830A1 1 0 0 1 3 19.381V6.618a1 1 0 0 1 .553-.894l4.553-2.277a2 2 0 0 1 1.788 0z', 'M15 5.764v15', 'M9 3.236v15'],
		house: ['M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8', 'M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z'], up: ['M12 19V5', 'm5 12 7-7 7 7'], fall: ['M12 5v14', 'm19 12-7 7-7-7'],
		info: ['M12 16v-4', 'M12 8h.01', 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Z'], people: ['M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2', 'M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z', 'M22 21v-2a4 4 0 0 0-3-3.870', 'M16 3.130a4 4 0 0 1 0 7.750'], sum: ['M9 17c2 0 2.800-1 2.800-2.800V10c0-2 1-3.300 3.200-3', 'M9 11.200h5.700', 'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z'], turn: ['M17 2l4 4-4 4', 'M3 11v-1a4 4 0 0 1 4-4h14', 'M7 22l-4-4 4-4', 'M21 13v1a4 4 0 0 1-4 4H3'],
		flag: ['M5 22V3', 'M5 4c5-3 8 3 14 0v10c-6 3-9-3-14 0'], chat: ['M7.900 20A9 9 0 1 0 4 16.100L2 22Z'], bell: ['M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9', 'M10.300 21a1.940 1.940 0 0 0 3.400 0'],
		home: ['M3 10.500 12 3l9 7.500', 'M5 9v11h14V9', 'M10 20v-6h4v6'], chair: ['M19 9V6a2 2 0 0 0-2-2H7a2 2 0 0 0-2 2v3', 'M3 16a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-5a2 2 0 0 0-4 0v2H7v-2a2 2 0 0 0-4 0z', 'M5 18v2', 'M19 18v2'],
		trend: ['m22 7-8.500 8.500-5-5L2 17', 'M16 7h6v6'], safe: ['M5 3h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z', 'M15.500 11a3.500 3.500 0 1 1-7 0 3.500 3.500 0 0 1 7 0Z', 'M6 19v2', 'M18 19v2'], purse: ['M19 7V5a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v3', 'M3 6v12a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-3', 'M18 12a2 2 0 0 0 0 4h4v-4z']
	};
	U.icon = function (name, cls) { return sv('svg', { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true', 'class': 'u-ic ' + (cls || '') }, IC[name].map(function (d) { return sv('path', { d: d }); })); };
	var MONEY = /([₹£$€][\d,.]*\d(?:k| Cr)?|\d+(?:\.\d+)?%)/, SIGN = { '₹': 'INR', '£': 'GBP', '$': 'USD', '€': 'EUR' };
	U.dots = function (t) { return String(t).replace(/ · /g, '\u00a0· ').replace(/\b(Mon|Tue|Wed|Thu|Fri|Sat|Sun) (?=\d)/g, '$1\u00a0').replace(/(\d) (?=(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\b)/g, '$1\u00a0').replace(/(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) (?=20\d\d)/g, '$1\u00a0'); };
	/* words into a node: while amounts are hidden every amount and share in them goes behind the app's own mask */
	U.words = function (n, t) { U.dots(t).split(MONEY).forEach(function (w, i) { if (i % 2 && U.hidden) { var m = document.createElement('span'); m.className = 'mp-mask'; m.dataset.ccy = SIGN[w[0]] || 'none'; n.appendChild(m); } else if (w) n.appendChild(document.createTextNode(w)); }); return n; };
	U.plain = function (t) { return U.hidden ? String(t).replace(/[₹£$€][\d,.]*\d(?:k| Cr)?|\d+(?:\.\d+)?%/g, 'hidden') : String(t); };
	U.empty = function (n) { while (n && n.firstChild) n.firstChild.remove(); return n; };
	U.put = function (n, t) { return U.words(U.empty(n), t); };
	U.el = function (tag, cls, kids, at) {
		var n = document.createElement(tag); if (cls) n.className = cls;
		[].concat(kids == null ? [] : kids).forEach(function (k) { if (typeof k === 'string') U.words(n, k); else if (k) n.appendChild(k); });
		Object.keys(at || {}).forEach(function (k) { if (k === 'css') n.style.cssText = at.css; else if (k === 'go') n.addEventListener('click', at.go); else if (at[k] != null) n.setAttribute(k, at[k]); });
		return n;
	};
	var el = U.el;
	U.host = function (name) { return document.querySelector('[data-host="' + name + '"]'); };
	U.num = function (f) { return +f.amount; };
	/* a figure as the app writes it: rupees in lakh and crore commas; big adds the short crore */
	U.fig = function (f) { var n = Math.abs(+f.amount), s = { GBP: '£', INR: '₹', USD: '$', EUR: '€' }[f.currency]; return (+f.amount < 0 ? '\u2212' : '') + s + n.toLocaleString(f.currency === 'INR' ? 'en-IN' : 'en-GB') + (f.post || ''); };
	U.crore = function (f) { return f.currency === 'INR' && +f.amount >= 1e7 ? '₹' + (+f.amount / 1e7).toFixed(2) + ' Cr' : U.fig(f); };
	U.note = function (parts) { return parts.map(function (p) { return p.text != null ? p.text : U.fig(p.fig); }).join(''); };
	/* the lit figure (MA-492): what rose or fell, its arrow and its words; pressed, it says of what */
	U.lit = function (c, words) {
		var dir = c.way === 'up' ? 'up' : 'down', say = (words == null ? c.words : words) || '', n = el('button', 'lit-b', el('span', 'lit' + (dir === 'down' ? ' down' : '') + (c.good === false ? ' bad' : ''), [el('span', 'sr-only', dir + ' ' + U.plain(U.fig(c.fig)) + (say ? ', ' + say : '')), sv('svg', { 'class': 'lit-ar', viewBox: '4 2.6 16 18.8', 'aria-hidden': 'true' }, [sv('path', { d: 'M12 19.800V4.600M5.600 11 12 4.600 18.400 11' })]), el('span', 'lit-f', U.fig(c.fig), { 'aria-hidden': 'true' }), say ? el('span', 'lit-t', say, { 'aria-hidden': 'true' }) : null], { 'data-size': c.size || 'small' }), { type: 'button' });
		n.note = c.note; if (c.note) n.addEventListener('click', function (e) { e.stopPropagation(); if (n.note) U.tip(n, U.note(n.note)); }); return n;
	};
	var tip = null; U.tip = function (at, words) { if (tip) { var was = tip.at; tip.remove(); tip = null; if (was === at) return; } var b = at.getBoundingClientRect(); tip = el('p', 'u-tip', words, { role: 'status' }); tip.at = at; document.body.appendChild(tip); var t = tip.getBoundingClientRect(); tip.style.left = Math.max(12, Math.min(innerWidth - t.width - 12, b.left + b.width / 2 - t.width / 2)) + 'px'; tip.style.top = (b.top - t.height - 8 > 8 ? b.top - t.height - 8 : b.bottom + 8) + 'px'; K.play(tip, [{ opacity: 0, transform: 'translateY(4px)' }, { opacity: 1, transform: 'none' }], 160); };
	document.addEventListener('pointerdown', function (e) { if (tip && !tip.at.contains(e.target)) { tip.remove(); tip = null; } }, true); document.addEventListener('scroll', function () { if (tip) { tip.remove(); tip = null; } }, true); document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && tip) { tip.remove(); tip = null; e.stopPropagation(); } }, true);
	U.eye = function (go) { hides.push(go); };
	var eye = document.querySelector('[data-testid="mp.head.hide"]') || (inside && inside.shadowRoot && inside.shadowRoot.querySelector('[aria-label="Hide amounts"]'));
	if (eye) eye.addEventListener('click', function () { U.hidden = !U.hidden; eye.setAttribute('aria-pressed', U.hidden); document.documentElement.classList.toggle('u-hid', U.hidden); K.stop(); hides.forEach(function (go) { go(); }); });
	function calm() { document.documentElement.classList.toggle('u-calm', K.reduced()); } addEventListener('hashchange', calm); calm();
	U.low = function () { return innerWidth < 760; };
	U.say = function (t) { var s = U.host('status'); if (s) s.textContent = U.plain(t); };
	U.more = function (label, go) { return el('button', 'u-more', [label, U.icon('right')], { type: 'button', go: go }); };
	U.link = function (label, href) { return el('a', 'u-link', [label, U.icon('right', 's')], { href: href || '#' }); };

	U.k = function (f) { var n = +f.amount, a = Math.abs(n), s = { GBP: '\u00a3', INR: '\u20b9', USD: '$', EUR: '\u20ac' }[f.currency]; return a < 1000 ? U.fig(f) : (n < 0 ? '\u2212' : '') + s + (a < 9950 ? (a / 1000).toFixed(1) : Math.round(a / 1000)) + 'k'; };
	/* the second sheet (kit/sheet.js) */
	var up = null;
	U.sheet = function (title, body, o) {
		o = o || {}; var kids = [].concat(body); if (o.big) kids.unshift(el('p', 'u-big', o.big));
		up = window.Sheet.open({ title: title, sub: o.sub ? U.plain(o.sub) : '', tone: o.tone || '', body: el('div', 'u-body', kids), foot: o.foot || null, from: o.from || document.activeElement, onclose: function () { up = null; if (o.over) o.over(); } }); return up;
	};
	U.shut = function () { if (up) up.close(); };
	U.open = function () { return !!window.Sheet.now(); };
	/* on a phone the sky goes on up behind the page's own heading and the clock */
	var root = document.documentElement, shadow = inside && inside.shadowRoot;
	U.above = function (css) { var at = shadow ? shadow.getElementById('dev') : document.getElementById('main'); root.style.setProperty('--sky-top', css || 'var(--mp-bg)'); if (at) at.style.background = css ? 'var(--sky-top)' : ''; };
	/* the other two pages, as they stand in their own rounds; the theme and the rest of the hash go with the link */
	U.href = function (page, more) { var h = location.hash, where = page === 'assets' ? '../../MA-497/views/3a-assets-' : '../../MA-496/views/1d-debts-'; return where + K.device + '.html#' + (root.classList.contains('t-dark') ? 'dark' : 'light') + (h.indexOf('calm') > 0 ? '-calm' : '') + (h.indexOf('flat') > 0 ? '-flat' : '') + (more ? '&' + more : ''); };
	/* a record, and its kind, from the Assets document */
	var A = K.all.assets;
	U.find = function (id) { var out = null; A.groups.forEach(function (g) { g.rows.forEach(function (r) { if (r.id === id) out = { g: g, r: r }; }); }); return out; };
	U.group = function (id) { return A.groups.filter(function (g) { return g.id === id; })[0] || null; };
	/* the picture of a type of record (../MA-503), or a plain sign in its tone until it is drawn */
	var SIGN2 = new Map([['property', 'home'], ['pensions', 'chair'], ['investments', 'trend'], ['deposits', 'safe'], ['cash', 'purse']]);
	U.thing = function (type, kind, size, o) {
		o = o || {}; var T = window.Things && window.Things.of(type);
		if (T && T.flat && window.Flat) { try { return window.Flat.draw(type, Object.assign({ size: size, night: root.classList.contains('t-dark') }, o)); } catch (e) { /* not finished yet: the plain sign stands in */ } }
		var s = U.icon(SIGN2.get(kind) || 'home'); s.setAttribute('width', size * 0.62); s.setAttribute('height', size * 0.62); return el('span', 'u-sign', s, { css: 'width:' + size + 'px;height:' + size + 'px' });
	};
	U.type = function (id, kind) { var t = window.TYPES && window.TYPES.get(id); return t ? t : { type: kind === 'pensions' ? 'workplace_pension' : kind === 'investments' ? 'mutual_fund' : kind === 'deposits' ? 'fixed_deposit' : kind === 'cash' ? 'savings_account' : 'house' }; };
})();
