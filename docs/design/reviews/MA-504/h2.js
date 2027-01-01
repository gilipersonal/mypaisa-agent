/* MA-504, h2, The sum, standing up: the small parts the page is made with (from MA-497's 3a.js): words, icons, figures, hidden amounts, the lit figure, the drag control.
   window.H holds them. Loaded after the picture and before h2/home.js. */
(function () {
	'use strict';
	var NS = 'http://www.w3.org/2000/svg', root = document.documentElement, dev = document.getElementById('device'), inside = dev && dev.shadowRoot, hides = [], H = (window.H = { hidden: false });
	/* the day's own five colours, and the gold of the picture's wall: by night a field is a deeper mix of the same colour, never the pale line colour of the dark theme */
	(function () { var q = document.body.appendChild(document.createElement('i')), s; q.className = 't-light'; q.hidden = true; s = getComputedStyle(q); [['1', '--mp-chart-line'], ['2', '--mp-chart-2'], ['3', '--mp-chart-3'], ['4', '--mp-chart-4'], ['5', '--mp-chart-5']].forEach(function (k) { root.style.setProperty('--day-' + k[0], s.getPropertyValue(k[1]).trim()); }); q.className = 't-dark'; root.style.setProperty('--gold', getComputedStyle(q).getPropertyValue('--mp-chart-4').trim()); q.remove(); })();
	var sv = (H.sv = function (name, at, kids) { var n = document.createElementNS(NS, name); Object.keys(at || {}).forEach(function (k) { n.setAttribute(k, at[k]); }); (kids || []).forEach(function (k) { if (k) n.appendChild(k); }); return n; });
	var IC = {
		right: ['m9 18 6-6-6-6'], left: ['m15 18-6-6 6-6'], x: ['M18 6 6 18', 'm6 6 12 12'], grip: ['m9 7-5 5 5 5', 'm15 7 5 5-5 5'], today: ['M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.740 2.740L3 8', 'M3 3v5h5'], check: ['M20 6 9 17l-5-5'],
		home: ['M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8', 'M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z'], chat: ['M2.992 16.342a2 2 0 0 1 .094 1.167l-1.065 3.290a1 1 0 0 0 1.236 1.168l3.413-.998a2 2 0 0 1 1.099.092 10 10 0 1 0-4.777-4.719'],
		c1: ['M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8', 'M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z'], c2: ['M12 10V2', 'm4.930 10.930 1.410 1.410', 'M2 18h2', 'M20 18h2', 'm19.070 10.930-1.410 1.410', 'M22 22H2', 'm16 6-4 4-4-4', 'M16 18a4 4 0 0 0-8 0'],
		c3: ['M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1', 'M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4'], c4: ['M16 7h6v6', 'm22 7-8.500 8.500-5-5L2 17'], c5: ['M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z', 'M12 8v8', 'M8.500 10l7 4', 'M15.500 10l-7 4']
	};
	H.icon = function (name, cls) { return sv('svg', { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true', 'class': 'u-ic ' + (cls || '') }, IC[name].map(function (d) { return sv('path', { d: d }); })); };
	var MONEY = /([₹£$€][\d,.]*\d(?:k| Cr)?|\d+(?:\.\d+)?%)/, SIGN = { '₹': 'INR', '£': 'GBP', '$': 'USD', '€': 'EUR' };
	H.dots = function (t) { return String(t).replace(/ · /g, '\u00a0· ').replace(/(\d) (?=(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\b)/g, '$1\u00a0').replace(/(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) (?=20\d\d)/g, '$1\u00a0'); };
	/* words into a node: while amounts are hidden every amount and share in them goes behind the app's own mask */
	H.words = function (n, t) { H.dots(t).split(MONEY).forEach(function (w, i) { if (i % 2 && H.hidden) { var m = document.createElement('span'); m.className = 'mp-mask'; m.dataset.ccy = SIGN[w[0]] || 'none'; n.appendChild(m); } else if (w) n.appendChild(document.createTextNode(w)); }); return n; };
	H.plain = function (t) { return H.hidden ? String(t).replace(/[₹£$€][\d,.]*\d(?:k| Cr)?|\d+(?:\.\d+)?%/g, 'hidden') : String(t); };
	H.empty = function (n) { while (n && n.firstChild) n.firstChild.remove(); return n; };
	H.put = function (n, t) { if (n && !H.hidden && n.childNodes.length === 1 && n.firstChild.nodeType === 3) { n.firstChild.data = H.dots(t); return n; } return n ? H.words(H.empty(n), t) : n; };
	var el = (H.el = function (tag, cls, kids, at) {
		var n = document.createElement(tag); if (cls) n.className = cls;
		[].concat(kids == null ? [] : kids).forEach(function (k) { if (typeof k === 'string') H.words(n, k); else if (k) n.appendChild(k); });
		Object.keys(at || {}).forEach(function (k) { if (k === 'css') n.style.cssText = at.css; else if (k === 'go') n.addEventListener('click', at.go); else if (k === 'aria-label') n.setAttribute(k, H.plain(at[k])); else if (at[k] != null) n.setAttribute(k, at[k]); });
		return n;
	});
	H.host = function (name) { return document.querySelector('[data-host="' + name + '"]'); };
	H.gbp = function (n) { return { amount: Math.round(n), currency: 'GBP' }; };
	/* a figure as the app writes it: rupees in lakh and crore commas */
	H.fig = function (f) { var n = Math.abs(+f.amount), s = { GBP: '£', INR: '₹', USD: '$', EUR: '€' }[f.currency]; return (+f.amount < 0 ? '\u2212' : '') + s + n.toLocaleString(f.currency === 'INR' ? 'en-IN' : 'en-GB') + (f.post || ''); };
	H.crore = function (f) { return f.currency === 'INR' && +f.amount >= 1e7 ? '₹' + (+f.amount / 1e7).toFixed(2) + ' Cr' : H.fig(f); };
	H.k = function (f) { var n = Math.abs(+f.amount); return n < 1000 ? H.fig(f) : '£' + (n < 9950 ? (n / 1000).toFixed(1) : Math.round(n / 1000)) + 'k'; };
	H.note = function (parts) { return parts.map(function (p) { return p.text != null ? p.text : H.fig(p.fig); }).join(''); };
	/* the lit figure (MA-492): what rose or fell, by its arrow; pressed, it says of what */
	H.lit = function (c) {
		var dir = c.way === 'up' ? 'up' : 'down', f = el('span', 'lit-f', H.fig(c.fig), { 'aria-hidden': 'true' }), sr = el('span', 'sr-only', ''), n = el('button', 'lit-b', el('span', 'lit' + (dir === 'down' ? ' down' : '') + (c.good === false ? ' bad' : ''), [sr, sv('svg', { 'class': 'lit-ar', viewBox: '4 2.6 16 18.8', 'aria-hidden': 'true' }, [sv('path', { d: 'M12 19.800V4.600M5.600 11 12 4.600 18.400 11' })]), f], { 'data-size': 'small' }), { type: 'button' });
		n.set = function (x) { c = x; H.put(f, H.fig(c.fig)); sr.textContent = H.plain(c.way + ' ' + H.fig(c.fig) + ', ' + c.words); }; n.set(c);
		n.addEventListener('click', function (e) { e.stopPropagation(); if (c.note) H.tip(n, H.note(c.note)); }); return n;
	};
	var tip = null; function untip() { if (tip) { tip.remove(); tip = null; } }
	H.tip = function (at, words) { var was = tip && tip.at; untip(); if (was === at) return; var b = at.getBoundingClientRect(); tip = el('p', 'u-tip', words, { role: 'status' }); tip.at = at; document.body.appendChild(tip); var t = tip.getBoundingClientRect(); tip.style.left = Math.max(12, Math.min(innerWidth - t.width - 12, b.left + b.width / 2 - t.width / 2)) + 'px'; tip.style.top = (b.top - t.height - 8 > 8 ? b.top - t.height - 8 : b.bottom + 8) + 'px'; K.play(tip, [{ opacity: 0, transform: 'translateY(4px)' }, { opacity: 1, transform: 'none' }], 160); };
	document.addEventListener('pointerdown', function (e) { if (tip && !tip.at.contains(e.target)) untip(); }, true); document.addEventListener('scroll', untip, true); document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && tip) { untip(); e.stopPropagation(); } }, true);
	H.eye = function (go) { hides.push(go); };
	var eye = document.querySelector('[data-testid="mp.head.hide"]') || (inside && inside.querySelector('[aria-label="Hide amounts"]'));
	if (eye) eye.addEventListener('click', function () { H.hidden = !H.hidden; eye.setAttribute('aria-pressed', H.hidden); root.classList.toggle('u-hid', H.hidden); K.stop(); hides.forEach(function (go) { go(); }); });
	H.calm = function () { root.classList.toggle('u-calm', K.reduced()); }; addEventListener('hashchange', H.calm); H.calm();
	H.say = function (t) { var s = H.host('status'); if (s) s.textContent = H.plain(t); };
	/* a phone's heading stands on the same ground as the picture, and what is under the picture on the page's own: it scrolls with them */
	H.ground = function (top, px) { var at = K.scroller, css = top && 'linear-gradient(' + top + ' 0 ' + px + 'px, var(--mp-bg) ' + px + 'px) local'; root.style.setProperty('--sky-top', top || 'var(--mp-bg)'); if (at) at.style.background = css || ''; if (inside) inside.getElementById('dev').style.background = 'linear-gradient(' + top + ' 50%, var(--mp-bg) 50%)'; };
	/* the picture of a record's type (../MA-503): its colours are in the drawing, so each one is drawn again when the page changes its light. o.tone 'cream' is the cut-paper one for a coloured field */
	var KIND = new Map([['c1', 'house'], ['c2', 'workplace_pension'], ['c3', 'savings_account'], ['c4', 'etf'], ['c5', 'fixed_deposit']]), pics = new WeakMap();
	H.type = function (id, tone) { var t = window.TYPES && window.TYPES.get(id); return t || { type: KIND.get(tone) || 'personal_loan' }; };
	H.pic = function (what, size, o) {
		o = o || {}; var n = el('span', 'pic ' + (o.cls || ''), null, { 'data-pic': '', 'aria-hidden': 'true', css: 'width:' + size + 'px;height:' + size + 'px' }), draw = function () {
			var made = null; try { if (window.Things && window.Things.of(what.type)) made = window.Flat.draw(what.type, { size: size, small: size < 64, country: what.country, form: what.form, tone: o.tone, night: o.night === undefined ? root.classList.contains('t-dark') : o.night, hidden: H.hidden }); } catch (e) { made = null; }
			H.empty(n); n.appendChild(made || el('i', 'pic-none'));
		}; pics.set(n, draw); draw(); return n;
	};
	H.repaint = function () { K.$$('[data-pic]').forEach(function (n) { var d = pics.get(n); if (d) d(); }); };
	H.sheet = function (title, body, o) { o = o || {}; return window.Sheet.open({ title: title, sub: o.sub ? H.plain(o.sub) : '', tone: o.tone || '', body: el('div', 'u-body', body), from: o.from || document.activeElement }); };
	H.shut = function () { var s = window.Sheet.now(); if (s) s.close(); };
})();
