/* MA-504, h3, A living front page: the page's small parts (from ../MA-497/3a.js: words, icons, figures, hidden amounts, the lit figure, the tip, the second sheet), and window.F,
   what joins a tile to its living picture: F.tile(name, host, o) asks window.Tiles (h3/tiles.js, the picture lane's) for it and answers the same contract whether it is there or not. */
(function () {
	'use strict';
	var NS = 'http://www.w3.org/2000/svg', U = (window.U = { hidden: false }), inside = document.getElementById('device'), hides = [], HERE = document.currentScript.src;
	U.sv = function (name, at, kids) { var n = document.createElementNS(NS, name); Object.keys(at || {}).forEach(function (k) { n.setAttribute(k, at[k]); }); (kids || []).forEach(function (k) { n.appendChild(k); }); return n; };
	var sv = U.sv;
	var IC = {
		right: ['m9 18 6-6-6-6'], left: ['m15 18-6-6 6-6'], down: ['m6 9 6 6 6-6'], x: ['M18 6 6 18', 'm6 6 12 12'], check: ['M20 6 9 17l-5-5'], grip: ['m9 7-5 5 5 5', 'm15 7 5 5-5 5'],
		clock: ['M12 6v6l4 2', 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Z'], calendar: ['M8 2v4', 'M16 2v4', 'M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z', 'M3 10h18'],
		today: ['M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.740 2.740L3 8', 'M3 3v5h5'], ccw: ['M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.740 2.740L3 8', 'M3 3v5h5'], cw: ['M21 12a9 9 0 1 1-9-9c2.520 0 4.930 1 6.740 2.740L21 8', 'M21 3v5h-5'],
		above: ['M14.106 5.553a2 2 0 0 0 1.788 0l3.659-1.830A1 1 0 0 1 21 4.619v12.764a1 1 0 0 1-.553.894l-4.553 2.277a2 2 0 0 1-1.788 0l-4.212-2.106a2 2 0 0 0-1.788 0l-3.659 1.830A1 1 0 0 1 3 19.381V6.618a1 1 0 0 1 .553-.894l4.553-2.277a2 2 0 0 1 1.788 0z', 'M15 5.764v15', 'M9 3.236v15'],
		house: ['M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8', 'M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z'], up: ['M12 19V5', 'm5 12 7-7 7 7'], fall: ['M12 5v14', 'm19 12-7 7-7-7'],
		info: ['M12 16v-4', 'M12 8h.01', 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Z'], people: ['M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2', 'M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z', 'M22 21v-2a4 4 0 0 0-3-3.870', 'M16 3.130a4 4 0 0 1 0 7.750'], sum: ['M9 17c2 0 2.800-1 2.800-2.800V10c0-2 1-3.300 3.200-3', 'M9 11.200h5.700', 'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z'], turn: ['M17 2l4 4-4 4', 'M3 11v-1a4 4 0 0 1 4-4h14', 'M7 22l-4-4 4-4', 'M21 13v1a4 4 0 0 1-4 4H3']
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

	/* the second sheet (../MA-497/kit/sheet.js): U.sheet(title, body, { big, sub, field, foot, from, top, over }) */
	var up = null;
	U.sheet = function (title, body, o) {
		o = o || {}; var kids = [].concat(body).filter(Boolean), keep = K.reduced; if (o.big) kids.unshift(el('p', 'u-big', o.big)); if (o.top) kids.unshift(o.top);
		if (o.grown) K.reduced = function () { return true; }; /* put where it ends: the page's own movement brings it there */
		try { up = window.Sheet.open({ title: U.plain(title), sub: o.sub ? U.plain(o.sub) : '', tone: o.field ? 'own' : o.tone || '', body: el('div', 'u-body', kids), foot: o.foot || null, from: o.from || document.activeElement, onclose: function () { up = null; if (o.over) o.over(); } }); } finally { K.reduced = keep; }
		if (o.field) { up.node.classList.add(o.field); } return up;
	};
	U.shut = function () { if (up) up.close(); }; U.open = function () { return !!(window.Sheet.now && window.Sheet.now()); };
	U.k = function (f) { var n = +f.amount, a = Math.abs(n), s = { GBP: '\u00a3', INR: '\u20b9', USD: '$', EUR: '\u20ac' }[f.currency]; return a < 1000 ? U.fig(f) : a >= 999500 ? (n < 0 ? '\u2212' : '') + s + (a / 1e6).toFixed(2) + 'm' : (n < 0 ? '\u2212' : '') + s + (a < 9950 ? (a / 1000).toFixed(1) : Math.round(a / 1000)) + 'k'; };
	/* where a kind, a record or a debt opens: today's own pages of round MA-497, until the pages picked in MA-501 and MA-505 stand here */
	U.href = function (page, more) { var h = location.hash; return '../../MA-503/views/p-' + page + '-' + K.device + '.html#' + (document.documentElement.classList.contains('t-dark') ? 'dark' : 'light') + (h.indexOf('calm') > 0 ? '-calm' : '') + (h.indexOf('flat') > 0 ? '-flat' : '') + (more ? '&' + more : ''); };

	var F = (window.F = {}), cv = null;
	/* the colour a tile wears, and the ink that reads on it: white or navy, whichever still reads with the screen at a quarter of its light */
	var GROUND = {
		assets: ['color-mix(in oklab, var(--mp-chart-4) 24%, var(--mp-pause-bg))', 'color-mix(in oklab, var(--mp-chart-4) 46%, var(--mp-bg))'], debts: ['var(--mp-hero)', 'var(--mp-hero-2)'], payouts: ['var(--mp-chart-5)', 'color-mix(in oklab, var(--mp-chart-5) 46%, var(--mp-bg))'],
		whose: ['color-mix(in oklab, var(--mp-chart-2) 52%, var(--mp-chart-3))', 'color-mix(in oklab, color-mix(in oklab, var(--mp-chart-2) 50%, var(--mp-chart-3)) 42%, var(--mp-bg))'], largest: ['var(--mp-chart-line)', 'color-mix(in oklab, var(--mp-chart-line) 48%, var(--mp-bg))'], ready: ['var(--mp-chart-3)', 'color-mix(in oklab, var(--mp-chart-3) 42%, var(--mp-bg))'] };
	F.ground = function (name, night) { var g = window.Tiles && window.Tiles.ground ? window.Tiles.ground(name, night) : ''; return g || GROUND[name][night ? 1 : 0]; };
	function rgb(css) { if (!cv) { cv = document.createElement('canvas'); cv.width = cv.height = 1; cv = cv.getContext('2d', { willReadFrequently: true }); } var n = el('i'); n.style.cssText = 'position:absolute;background-color:' + css; document.body.appendChild(n); cv.clearRect(0, 0, 1, 1); cv.fillStyle = getComputedStyle(n).backgroundColor; cv.fillRect(0, 0, 1, 1); n.remove(); return Array.prototype.slice.call(cv.getImageData(0, 0, 1, 1).data, 0, 3); }
	function lum(c) { var v = c.map(function (x) { x /= 255; return x <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; }
	F.ink = function (css) { var g = lum(rgb(css)), white = (0.25 + 0.05) / (g * 0.25 + 0.05), navy = (g * 0.25 + 0.05) / (lum(rgb('var(--mp-hero)')) * 0.25 + 0.05); return white > navy ? 'white' : 'navy'; };

	/* the stand-ins, until the picture lane's file is there or if it fails: plain blocks where the things will stand, and every name of the contract answered */
	var SPOT = {
		assets: [['kind:property', 0, 0, 0.56, 0.48], ['kind:pensions', 0.6, 0, 1, 0.48], ['kind:investments', 0, 0.54, 0.38, 1], ['kind:deposits', 0.42, 0.54, 0.76, 1], ['kind:cash', 0.8, 0.54, 1, 1]],
		debts: [['owed', 0, 0.1, 0.1, 1], ['end', 0.94, 0.7, 1, 1]], payouts: [['next', 0.1, 0.05, 0.9, 0.95], ['money', 0.6, 0.6, 1, 1]], whose: [['member:akash', 0, 0, 0.34, 0.6], ['member:mashu', 0.36, 0.1, 0.66, 0.6], ['member:mani', 0.7, 0.2, 1, 0.6], ['country:GB', 0, 0.66, 0.48, 1], ['country:IN', 0.52, 0.66, 1, 1]],
		largest: [['home', 0.1, 0, 0.9, 1], ['ours', 0.1, 0.5, 0.9, 0.52]], ready: [['ready', 0, 0.2, 0.6, 1], ['to_come', 0.66, 0.4, 1, 1]] };
	function stand(name, host, o) {
		var pad = o.pad || {}, root = host.appendChild(U.sv('svg', { width: '100%', height: '100%', 'aria-hidden': 'true' })), done = Promise.resolve(), none = function () { return done; };
		function box(s) { var w = host.clientWidth, h = host.clientHeight, l = pad.left || 0, t = pad.top || 0, W = w - l - (pad.right || 0), H = h - t - (pad.bottom || 0); return [l + s[1] * W, t + s[2] * H, l + s[3] * W, t + s[4] * H]; }
		function fit() { U.empty(root); SPOT[name].forEach(function (s) { var b = box(s); root.appendChild(U.sv('rect', { x: b[0], y: b[1], width: Math.max(0, b[2] - b[0]), height: Math.max(0, b[3] - b[1]), rx: 12, fill: 'currentColor', opacity: 0.16 })); }); }
		fit(); return { month: function () {}, part: function () {}, hide: function () {}, pad: function (q) { pad = q; fit(); }, fit: fit, free: function () { root.remove(); }, arrive: none, tilt: function () {}, press: none, on: function () {}, give: none, show: function () {}, turn: function () {}, date: function () { return ''; },
			at: function (id) { var s = SPOT[name].filter(function (x) { return x[0] === id; })[0]; if (!s) return null; var b = box(s); return { x: (b[0] + b[2]) / 2, y: (b[1] + b[3]) / 2, box: b, seen: true }; } };
	}
	F.tile = function (name, host, o) {
		var T = window.Tiles || {}, t = null;
		try { if (name === 'assets' && T.assets) t = T.assets(host, o); else if (name === 'debts' && T.debts) t = T.debts(host, o); else if (name === 'payouts' && T.payouts) t = T.payouts(host, o); else if (name === 'whose' && T.whose) t = T.whose(host, o); else if (name === 'largest' && T.largest) t = T.largest(host, o); else if (name === 'ready' && T.ready) t = T.ready(host, o); } catch (e) { console.error(e); U.empty(host); t = null; }
		return t || stand(name, host, o);
	};
	F.follow = function (tile, t) { if (window.Tiles && window.Tiles.follow) window.Tiles.follow(tile, t); };
})();
