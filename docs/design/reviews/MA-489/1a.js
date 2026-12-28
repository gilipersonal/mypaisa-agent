/* MA-489, option 1a: one picture leads the record; every part of it and every fact round it light each other. */
(function () {
	'use strict';
	var rec = document.getElementById('rec'), D = K.data, ALL = JSON.parse(document.getElementById('data').textContent);
	var hidden = false, lit = null, host = {}, say = null, draw = null, V = null, dlg = null, NS = 'http://www.w3.org/2000/svg';
	K.$$('[data-host]', rec).forEach(function (n) { host[n.dataset.host] = n; });
	var IC = {
		pencil: [['path', { d: 'M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z' }], ['path', { d: 'm15 5 4 4' }]],
		right: [['path', { d: 'm9 18 6-6-6-6' }]], down: [['path', { d: 'm6 9 6 6 6-6' }]], left: [['path', { d: 'm15 18-6-6 6-6' }]], check: [['path', { d: 'M20 6 9 17l-5-5' }]], x: [['path', { d: 'M18 6 6 18' }], ['path', { d: 'm6 6 12 12' }]],
		copy: [['rect', { width: 14, height: 14, x: 8, y: 8, rx: 2 }], ['path', { d: 'M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2' }]],
		clip: [['path', { d: 'm16 6-8.414 8.586a2 2 0 0 0 2.829 2.829l8.414-8.586a4 4 0 1 0-5.657-5.657l-8.379 8.551a6 6 0 1 0 8.485 8.485l8.379-8.551' }]],
		lock: [['rect', { width: 18, height: 11, x: 3, y: 11, rx: 2 }], ['path', { d: 'M7 11V7a5 5 0 0 1 10 0v4' }]],
		key: [['path', { d: 'M2.586 17.414A2 2 0 0 0 2 18.828V21a1 1 0 0 0 1 1h3a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h1a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h.172a2 2 0 0 0 1.414-.586l.814-.814a6.5 6.5 0 1 0-4-4z' }], ['circle', { cx: 16.5, cy: 7.5, r: 0.5, fill: 'currentColor' }]],
		build: [['rect', { x: 2, y: 6, width: 20, height: 8, rx: 1 }], ['path', { d: 'M17 14v7' }], ['path', { d: 'M7 14v7' }], ['path', { d: 'M17 3v3' }], ['path', { d: 'M7 3v3' }], ['path', { d: 'M10 14 2.3 6.3' }], ['path', { d: 'm14 6 7.7 7.7' }], ['path', { d: 'm8 6 8 8' }]]
	};
	function sv(name, at) { var n = document.createElementNS(NS, name); Object.keys(at || {}).forEach(function (k) { n.setAttribute(k, at[k]); }); return n; }
	function icon(name, cls) {
		var s = sv('svg', { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true', 'class': 'a-ic ' + (cls || '') });
		IC[name].forEach(function (p) { s.appendChild(sv(p[0], p[1])); }); return s;
	}
	/* words into a node; every amount and every share in them goes behind the mask while amounts are hidden */
	function words(n, t) {
		String(t).split(/([₹£][\d,]+|\d+(?:\.\d+)?%)/).forEach(function (w, i) {
			if (i % 2 && hidden) { var m = document.createElement('span'); m.className = 'mp-mask'; m.dataset.ccy = w[0] === '₹' ? 'INR' : w[0] === '£' ? 'GBP' : 'none'; n.appendChild(m); }
			else if (w) n.appendChild(document.createTextNode(w));
		}); return n;
	}
	function plain(t) { return hidden ? t.replace(/[₹£][\d,]+|\d+(?:\.\d+)?%/g, 'hidden') : t; }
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

	/* ---- the three pictures ---- */
	var PICS = {
		deposit: function () {
			var W = 80, all = num(D.earns_in_all), H = 92, base = 54 + 34, box = el('div', 'st'), at = function (d) { return (100 * d) / D.days_in_all * W / 100; };
			var t0 = Date.parse(D.quarters[0].iso), end = Date.parse(D.quarters[D.quarters.length - 1].iso), start = end - D.days_in_all * 864e5, y = base + 2, xs = [0], parts = [], tops = [], dates = [];
			var slab = el('div', 'st-b st-in a-part', el('span', '', D.put_in + ' put in')), cut = sv('svg', { 'class': 'st-cut', viewBox: '0 0 16 36', 'aria-hidden': 'true' });
			cut.appendChild(sv('path', { d: 'M5 0 L1 9 L7 18 L1 27 L5 36' })); cut.appendChild(sv('path', { d: 'M12 0 L8 9 L14 18 L8 27 L12 36' })); slab.appendChild(cut); box.appendChild(slab);
			D.quarters.forEach(function (q) {
				var x = at((Date.parse(q.iso) - start) / 864e5), h = hidden ? H / D.quarters.length : q.added_n / all * H;
				var n = el('div', 'st-b st-q a-part' + (q.done ? '' : ' next'), '+' + q.added, { css: 'left:' + x + '%;bottom:' + y + 'px;height:' + (h - 2) + 'px' });
				parts.push(n); box.appendChild(n); xs.push(x); y += h; tops.push(y);
			});
			var done = D.quarters.filter(function (q) { return q.done; }).length, now = at(D.days_gone), foot = done ? tops[done - 1] - 2 : base;
			var land = el('div', 'st-land a-part', D.at_maturity, { css: 'bottom:' + (y + 2) + 'px' }); box.appendChild(land);
			var pin = el('div', 'st-now a-part', [el('b', '', 'Today'), el('i')], { css: 'left:' + now + '%;bottom:' + foot + 'px;height:' + (y + 26 - foot) + 'px' }); box.appendChild(pin);
			var gone = el('i', 'st-rail st-gone', null, { css: 'width:' + now + '%' }), left = el('i', 'st-rail st-left a-part', null, { css: 'left:calc(' + now + '% + 2px);width:calc(' + (W - now) + '% - 2px)' });
			box.appendChild(gone); box.appendChild(left);
			[D.opened].concat(D.quarters.map(function (q) { return q.day; })).forEach(function (d, i) { var p = d.split(' '); dates.push(el('span', 'a-lab st-day', [p[1] + ' ' + p[2], el('span', 'yr4', ' ' + p[3])], { css: 'left:' + xs[i] + '%' })); box.appendChild(dates[i]); });
			box.appendChild(lab(D.days_gone + ' days gone', 'left:0', 'st-t')); box.appendChild(lab(D.days_left + ' days left', 'left:' + now + '%', 'st-t'));
						var stops = ['in'].concat(D.quarters.map(function (q, i) { return 'q' + i; })), says = {
				'in': D.put_in + ' was put in on ' + D.opened + '.', int: D.earns_in_all + ' interest in all, at ' + D.rate + ' ' + D.rate_note + '.',
				so: D.interest_so_far + ' was added on 14 Jul and 14 Oct. It is paid at maturity; until then the value stays ' + D.put_in + '.', land: D.at_maturity + ' lands on ' + D.matures + '. That is ' + D.at_maturity_alt + ' at today’s rate.',
				days: D.days_gone + ' of ' + D.days_in_all + ' days are gone. ' + D.days_left + ' to go, to ' + D.matures + '.', half: 'Mani and Akash each hold half: ' + D.each_half + ' of its value today.', file: 'The kept slip gave the amount, the opening day and the maturity day.'
			};
			D.quarters.forEach(function (q, i) { says['q' + i] = q.day + (q.done ? ': ' : ', to come: ') + q.added + ' interest makes it ' + q.value + '.'; });
			var knob = el('div', 'st-scrub', null, { role: 'slider', tabindex: '0', 'aria-label': 'The deposit, step by step', 'aria-valuemin': 0, 'aria-valuemax': stops.length - 1, 'aria-valuenow': 0, 'aria-valuetext': plain(D.put_in + ' put in, ' + D.earns_in_all + ' interest, ' + D.at_maturity + ' on ' + D.matures) });
			box.appendChild(knob); var stop = -1, down = false;
			function to(i) { i = Math.max(0, Math.min(stops.length - 1, i)); if (i === stop && lit === stops[i]) return; stop = i; light(stops[i], 'scrub'); knob.setAttribute('aria-valuenow', i); knob.setAttribute('aria-valuetext', plain(says[stops[i]])); }
			function point(e, tap) { var r = knob.getBoundingClientRect(), p = 100 * (e.clientX - r.left) / r.width, i = 0; xs.forEach(function (x, k) { if (p >= x) i = k; }); if (tap && e.pointerType !== 'mouse' && lit === stops[i]) { light(null); return; } to(i); }
			knob.addEventListener('pointerdown', function (e) { down = true; point(e, true); }); knob.addEventListener('pointermove', function (e) { if (down || e.pointerType === 'mouse') point(e); });
			knob.addEventListener('pointerup', function () { down = false; }); knob.addEventListener('pointercancel', function () { down = false; });
			knob.addEventListener('pointerleave', function (e) { down = false; if (e.pointerType === 'mouse' && stops.indexOf(lit) >= 0) { light(null); } });
			knob.addEventListener('keydown', function (e) { var k = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (k) { e.preventDefault(); to(stop < 0 ? 0 : stop + k); } else if (e.key === 'Home') { e.preventDefault(); to(0); } else if (e.key === 'End') { e.preventDefault(); to(9); } });
			var mine = function (k) { return parts.map(function (p, i) { return k === 'q' + i || k === 'int' || (k === 'so' && i < done) || ((k === 'land' || k === 'half') && i === parts.length - 1); }); };
			return {
				node: box, says: says, rest: 'Interest is added every three months. ' + ['None', 'One', 'Two', 'Three', 'Four'][done] + ' of the four is in.'.replace('is', done > 1 ? 'are' : 'is'),
				lift: function (k) {
					var on = mine(k), any = on.indexOf(true), last = on.lastIndexOf(true); if (k === 'in' || k === 'file') { any = 0; last = -1; }
					parts.forEach(function (p, i) { p.classList.toggle('on', on[i]); p.style.setProperty('--y', (any < 0 || i < any ? 0 : i > last ? -8 : -4) + 'px'); });
					slab.classList.toggle('on', k === 'in' || k === 'file'); land.style.setProperty('--y', k && any >= 0 ? (last === parts.length - 1 ? '-4px' : '-8px') : '0px');
					pin.style.setProperty('--y', done ? parts[done - 1].style.getPropertyValue('--y') : '0px'); left.classList.toggle('on', k === 'days');
					var i = k === 'land' ? stops.length - 1 : stops.indexOf(k); dates.forEach(function (d, n) { d.classList.toggle('on', n === i || (k === 'file' && (!n || n === dates.length - 1))); }); if (i < 0) stop = -1;
				},
				play: function () {
					K.play(slab, [{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0)' }], 360);
					parts.forEach(function (p, i) { K.play(p, [{ transform: 'translate(' + (10 + i * 6) + 'px,' + -(8 + i * 9) + 'px)' }, { transform: 'none' }], 380, { delay: 200 + i * 90 }); });
					K.play(gone, [{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0)' }], 620); K.play(land, [{ transform: 'translateY(-40px)' }, { transform: 'none' }], 400, { delay: 480 });
					K.play(pin, [{ transform: 'translateX(' + -now / 100 * box.offsetWidth * 0.5 + 'px)' }, { transform: 'none' }], 620);
				},
				sum: [[D.put_in, 'put in', 'in', '+'], [D.earns_in_all, 'interest in all', 'int', '='], [D.at_maturity, 'at maturity', 'land']],
				strip: [{ l: 'Rate', v: D.rate, s: D.rate_note, f: 'int', raw: 1 }, { l: 'Interest so far', v: D.interest_so_far, s: 'paid at maturity', f: 'so q0 q1' }, { l: 'Left to run', v: D.days_left + ' days', s: 'pays ' + D.matures, f: 'days', dup: 1 }, { l: 'Whose', v: D.whose, s: D.each_half + ' each of its value', f: 'half', small: 1, w: 1 }]
			};
		},
		flat: function () {
			var box = el('div', 'fl'), L = D.loan, own = num(D.equity.pct_of_value), sanc = num(L.left) / num(L.drawn_pct) * 100 / num(D.value) * 100, price = 100 * num(D.at_completion.value) / num(D.value), names = ['Akash', 'Mashu', 'Mani'], walls = [], floors = [], tags = [];
			/* the owners share it by height: a third each is two storeys, right across the owned part and the borrowed part alike */
			function wall(a, b, up, i) {
				var s = sv('svg', { viewBox: a * 3 + ' 0 ' + (b - a) * 3 + ' 100', preserveAspectRatio: 'none', 'aria-hidden': 'true' }), x, f, u = ((b - a) * 3 - 2) / 3;
				if (!up) { s.appendChild(sv('rect', { 'class': 'wall', x: a * 3, y: 0, width: (b - a) * 3, height: 100 })); for (x = Math.ceil(a * 0.3 - 0.3); x < b * 0.3 - 0.29; x++) for (f = 0; f < 2; f++) s.appendChild(sv('rect', { 'class': 'win', x: x * 10 + 3, y: 13 + f * 48, width: 4, height: 26 })); }
				else {
					for (x = 0; x <= 3; x++) s.appendChild(sv('path', { 'class': 'pole', d: 'M' + (a * 3 + 1 + x * u) + ' ' + (i ? 0 : -18) + ' V104' }));
					for (f = 0; f < 2; f++) { s.appendChild(sv('path', { 'class': 'pole', d: 'M' + a * 3 + ' ' + (3 + f * 50) + ' H' + b * 3 })); if (i < 2 || !f) for (x = 0; x < 3; x++) { var l = a * 3 + 1 + x * u, odd = (x + f) % 2; s.appendChild(sv('path', { 'class': 'pole thin', d: 'M' + l + ' ' + (3 + (f + odd) * 50) + ' L' + (l + u) + ' ' + (3 + (f + 1 - odd) * 50) })); } }
				}
				var w = el('div', 'fl-w a-part' + (up ? ' up' : ''), s, { css: 'left:' + a + '%;width:' + (b - a) + '%' }); walls.push(w); return w;
			}
			names.forEach(function (n, i) { var t = el('span', 'fl-who a-part', n); tags.push(t); floors.push(el('div', 'fl-floor a-part', hidden ? [wall(0, 100, false, i), t] : [wall(0, own, false, i), wall(own, 100, true, i), t], { css: '--n:' + i })); box.appendChild(floors[i]); });
			box.appendChild(el('i', 'fl-gnd'));
			var signs = [], drawn, rest, monthsBox = el('div', 'fl-months', null, { 'aria-hidden': 'true' }), m = 0, priceBar = null;
			if (!hidden) {
				signs = [el('div', 'fl-sign a-part', ['Owned', el('b', '', D.equity.pct_of_value)], { css: 'left:50%' }), el('div', 'fl-sign loan a-part', ['Loan', el('b', '', D.equity.loan_pct_of_value)], { css: 'left:' + (own + 100) / 2 + '%' })]; signs.forEach(function (s) { box.appendChild(s); });
				drawn = el('i', 'fl-loan fl-drawn a-part', null, { css: 'width:' + (100 - own) + '%' }); rest = el('i', 'fl-loan fl-rest a-part', null, { css: 'left:' + (100 - sanc) + '%;width:calc(' + (sanc - 100 + own) + '% - 2px)' }); box.appendChild(rest); box.appendChild(drawn);
				box.appendChild(el('i', 'fl-drop', null, { css: 'left:' + own + '%' })); box.appendChild(el('i', 'fl-drop', null, { css: 'right:0' }));
				box.appendChild(lab([el('b', '', L.not_drawn), ' not drawn'], 'top:calc(176px + var(--e));left:' + (100 - sanc) + '%')); box.appendChild(lab([el('b', '', L.drawn_pct), ' drawn'], 'top:calc(176px + var(--e));right:0')); box.appendChild(lab(['Sanctioned', el('br'), el('b', '', L.sanctioned)], 'top:calc(152px + var(--e));left:0'));
				priceBar = el('div', 'fl-price', D.at_completion.value + ' at completion', { css: 'width:' + price + '%' }); box.appendChild(priceBar);
			} else box.appendChild(lab('What is owned and owed is hidden with the amounts', 'top:calc(156px + var(--e));left:0'));
			for (; m < D.months_to_handover; m++) monthsBox.appendChild(el('i', (m + 1) % 12 ? '' : 'yr', null, { css: '--i:' + m })); box.appendChild(monthsBox);
			box.appendChild(icon('key', 'fl-key')); box.appendChild(lab('Today', 'top:calc(224px + var(--e));left:0')); box.appendChild(lab(D.months_to_handover + ' months', 'top:calc(224px + var(--e));left:44%')); box.appendChild(lab([el('b', '', D.handover)], 'top:calc(224px + var(--e));right:0'));
			names.forEach(function (n, i) { box.appendChild(hit('third' + i, 'left:0;width:35%;height:calc((120px + var(--e)) / 3 + 4px);top:calc(18px + (120px + var(--e)) / 3 * ' + i + ')', n + '’s third, ' + D.each_third)); });
			if (!hidden) { box.appendChild(hit('own', 'top:20px;height:calc(120px + var(--e));left:35%;width:' + (own - 35) + '%', 'Owned: ' + D.equity.value + ', ' + D.equity.pct_of_value + ' of the value')); box.appendChild(hit('loan', 'top:20px;height:calc(120px + var(--e));right:0;width:' + (100 - own) + '%', 'The loan on it: ' + L.left)); box.appendChild(hit('sanc', 'top:calc(146px + var(--e));height:48px;right:0;width:' + sanc + '%', 'The loan: ' + L.drawn_pct + ' of ' + L.sanctioned + ' is drawn')); }
			box.appendChild(hit('hand', 'top:calc(198px + var(--e));height:48px;left:0;width:100%', 'Handover ' + D.handover + ', ' + D.months_to_handover + ' months away'));
			var each = 'A third each is ' + D.each_third + ' of the valuation: Akash’s, Mashu’s and Mani’s.';
			return {
				node: box, rest: D.equity.value + ' of its ' + D.value + ' is owned. The rest is the bank’s loan.',
				says: { own: D.equity.value + ' is owned: the valuation less the loan, ' + D.equity.pct_of_value + ' of the value.', loan: D.loan.left + ' is borrowed, ' + D.equity.loan_pct_of_value + ' of the value. ' + L.whose + '.', third: each, third0: each, third1: each, third2: each, sanc: L.drawn_pct + ' of the ' + L.sanctioned + ' sanctioned is drawn. ' + L.not_drawn + ' is not.', hand: 'Handover is expected in ' + D.handover + ', in ' + D.handover_in + '.', done: D.at_completion.value + ' is the price with its charges. It is not the flat’s value.', val: 'Akash valued the whole flat at ' + D.value + ' on ' + D.valued + '.' },
				lift: function (k) {
					var one = /^third\d/.test(k || '') ? +k.slice(5) : -1;
					floors.forEach(function (f, i) { f.style.setProperty('--y', (k === 'val' ? -7 : k === 'third' ? (i - 2) * 6 : one < 0 || i > one ? 0 : i === one ? -5 : -10) + 'px'); f.classList.toggle('on', i === one); });
					walls.forEach(function (w) { var up = w.classList.contains('up'); w.style.setProperty('--y', (k === 'own' && !up) || (k === 'loan' && up) ? '-7px' : '0px'); });
					tags.forEach(function (t) { t.style.setProperty('--y', k === 'own' ? '-7px' : '0px'); });
					signs.forEach(function (s, i) { s.style.setProperty('--x', '-50%'); s.style.setProperty('--y', k === 'val' || k === ['own', 'loan'][i] ? '-7px' : '0px'); s.classList.toggle('on', k === ['own', 'loan'][i]); s.classList.toggle('fl-off', k === 'done'); });
					if (drawn) { drawn.classList.toggle('on', k === 'loan' || k === 'sanc'); drawn.style.setProperty('--y', '0px'); rest.classList.toggle('on', k === 'sanc'); priceBar.classList.toggle('is', k === 'done'); priceBar.classList.toggle('on', k === 'done'); }
					monthsBox.classList.toggle('on', k === 'hand');
				},
				play: function () {
					floors.forEach(function (f, i) { K.$$('.fl-w', f).forEach(function (w, n) { K.play(w, [{ clipPath: 'inset(100% -4px 0 -4px)' }, { clipPath: 'inset(-14px -4px -4px -4px)' }], 300, { delay: (2 - i) * 130 + n * 90 }); }); });
					signs.forEach(function (s, i) { K.play(s, [{ transform: 'translate(-50%,-16px)' }, { transform: 'translate(-50%,0)' }], 320, { delay: 340 + i * 90 }); });
					if (drawn) { K.play(drawn, [{ transform: 'translateY(-34px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 380, { delay: 420 }); K.play(rest, [{ clipPath: 'inset(0 0 0 100%)' }, { clipPath: 'inset(0)' }], 340, { delay: 540 }); }
					K.play(monthsBox, [{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0)' }], 620, { delay: 240 });
				},
				strip: [{ l: 'Loan on it', v: L.left, s: L.whose, f: 'loan sanc', w: 1, act: ['Open', 'Open the loan’s own page'] }, { l: 'Owned', v: D.equity.value, s: 'the valuation less the loan', f: 'own', dup: 1 }, { l: 'Each third', v: D.each_third, s: 'Akash’s, Mashu’s, Mani’s', f: 'third third0 third1 third2' }, { l: 'Handover', v: D.handover, s: 'expected, in ' + D.handover_in, f: 'hand', dup: 1 }, { l: 'At completion', v: D.at_completion.value, s: D.at_completion.note, f: 'done' }]
			};
		},
		savings: function () {
			var C = D.context, pct = 100 * num(D.value) / num(C.value), box = el('div', 'sv'), who = D.whose.split(',')[0].split(' and '), M = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
			box.appendChild(lab(['All the cash to use now: ', el('b', '', C.value)], 'left:0;top:0'));
			var bar = el('div', 'sv-all'), me = null, rest = null, fan = null;
			if (!hidden) {
				me = el('div', 'sv-me a-part', C.this_pct, { css: 'width:calc(' + pct + '% - 1px)' }); rest = el('div', 'sv-rest a-part', C.rest + ' in ' + (C.accounts - 1) + ' others', { css: 'width:calc(' + (100 - pct) + '% - 1px)' }); bar.appendChild(me); bar.appendChild(rest);
				fan = sv('svg', { 'class': 'sv-fan', viewBox: '0 0 100 26', preserveAspectRatio: 'none', 'aria-hidden': 'true' }); fan.appendChild(sv('polygon', { points: '0,0 ' + pct + ',0 100,26 0,26' })); fan.appendChild(sv('line', { x1: pct, y1: 0, x2: 100, y2: 26 }));
			} else bar.appendChild(el('div', 'sv-rest a-part', 'The share is hidden with the amounts', { css: 'width:100%' }));
			box.appendChild(bar); if (fan) box.appendChild(fan);
			var half = who.map(function (w, i) { var n = el('div', 'sv-half a-part', [w + '’s half', el('b', '', D.each_half)], { css: i ? 'right:0' : 'left:0' }); box.appendChild(n); return n; });
			var p = D.as_of.split(' '), a = M.indexOf(p[2]), today = ALL.note.match(/(\d+) (\w{3}) (\d{4})/), z = M.indexOf(today[2]) + 12 * (today[3] - p[3]), lv = el('div', 'sv-lv', null, { 'aria-hidden': 'true' }), leaves = [];
			for (var i = a; i <= z; i++) { var n = el('div', 'lf a-part' + (i === a ? ' then' : i === z ? ' now' : ''), [el('span', '', M[i % 12]), i === a ? el('b', '', p[1]) : i === z ? el('b', '', today[1]) : el('span', 'nil')]); leaves.push(n); lv.appendChild(n); }
			box.appendChild(lv); box.appendChild(lab([el('b', '', 'Balance taken')], 'left:0', 'sv-t')); box.appendChild(lab(D.as_of_age, 'left:50%;transform:translateX(-50%)', 'sv-t')); box.appendChild(lab([el('b', '', 'Today')], 'right:0', 'sv-t'));
			if (!hidden) { box.appendChild(hit('share', 'left:0;top:18px;height:48px;width:' + pct + '%', 'This account: ' + D.value + ', ' + C.this_pct + ' of the cash')); box.appendChild(hit('rest', 'right:0;top:18px;height:48px;width:' + (100 - pct) + '%', 'The other accounts: ' + C.rest)); }
			who.forEach(function (w, i) { box.appendChild(hit('half', 'top:92px;height:54px;width:50%;' + (i ? 'right:0' : 'left:0'), w + '’s half, ' + D.each_half)); });
			box.appendChild(hit('age', 'left:0;width:100%;top:160px;height:84px', 'The balance is of ' + D.as_of + ', ' + D.as_of_age));
			return {
				node: box, rest: 'This account is ' + C.this_pct + ' of the cash the household can use now.',
				says: { share: D.value + ' of the household’s ' + C.value + ' is here: ' + C.this_pct + '.', rest: C.rest + ' is in the other ' + (C.accounts - 1) + ' accounts.', half: 'Half each: ' + D.each_half + ' is ' + who[0] + '’s and ' + D.each_half + ' is ' + who[1] + '’s.', age: D.value + ' is ' + D.events[0].by + ' of ' + D.as_of + ', ' + D.as_of_age + '.', acc: 'It can be taken out today, like the rest of the ' + C.value + '.' },
				lift: function (k) {
					if (me) { me.style.setProperty('--y', k === 'share' || k === 'acc' ? '-2px' : '0px'); me.classList.toggle('on', k === 'share' || k === 'acc'); rest.style.setProperty('--y', k === 'rest' || k === 'acc' ? '-2px' : '0px'); rest.classList.toggle('on', k === 'rest'); }
					half.forEach(function (h, i) { h.style.setProperty('--x', k === 'half' ? (i ? 4 : -4) + 'px' : '0px'); h.classList.toggle('on', k === 'half'); });
					leaves.forEach(function (l, i) { l.style.setProperty('--y', k === 'age' && !i ? '-6px' : '0px'); l.classList.toggle('on', k === 'age' && !i); });
					if (k === 'age') turn(1, 40);
				},
				play: function () {
					if (me) { K.play(me, [{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0)' }], 360); K.play(rest, [{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0)' }], 420, { delay: 140 }); K.play(fan, [{ clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0)' }], 260, { delay: 300 }); }
					half.forEach(function (h, i) { K.play(h, [{ transform: 'translateY(-14px)' }, { transform: 'none' }], 340, { delay: 300 + i * 80 }); });
					turn(1, 55, 260);
				},
				strip: [{ l: 'Access', v: D.access, s: 'liquid now', f: 'acc', ss: 3.2 }, { l: 'Whose', v: D.whose, s: 'shared, ' + D.each_half + ' each', f: 'half', small: 1, dup: 1 }, { l: 'Of the cash to use now', v: C.this_pct, s: C.value + ' in ' + C.accounts + ' accounts', f: 'share rest', dup: 1 }, { l: 'Balance as of', v: D.as_of, s: D.as_of_age, f: 'age', small: 1, ss: 1.5, act: ['Correct', 'Correct the balance', balance] }]
			};
			function turn(from, step, wait) { leaves.forEach(function (l, i) { if (i >= from) K.play(l, [{ transform: 'none' }, { transform: 'rotateX(-86deg)', offset: 0.35 }, { transform: 'none' }], 380, { fill: 'none', delay: (wait || 0) + (i - from) * step }); }); }
		}
	};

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
	function balance() { edit('Balance', hidden ? '' : D.value, null, 'The balance on record is of ' + D.as_of + '. A new one is dated today.'); }
	function file() {
		var f = D.files[0], row = function (a, b) { return el('div', '', [el('span', 'mp-foot mp-ink2', a), el('b', '', b)]); };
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
		var opens = d[0] === 'Read from', n = el('div', 'tl'), val = el('span', 'v', fixed[d[0]] || d[1]), hasFile = /1 file/.test(d[2]);
		if (/copy/.test(d[2])) n.dataset.copy = '';
		if (hasFile) n.dataset.f = 'file' + (d[0] === 'Opened' ? ' in' : ' land');
		n.appendChild(el('button', 'tl-f', [el('span', 'l mp-foot mp-ink2', [d[0], hasFile ? icon('clip', 's clip') : null, icon(opens ? 'right' : 'pencil', 's')]), val], { type: 'button', 'data-opens': '1', 'aria-label': (opens ? 'Open the file: ' : 'Correct ' + d[0] + ': ') + d[1] + (hasFile ? ', from the kept slip' : ''), go: opens ? file : function () { edit(d[0], fixed[d[0]] || d[1], function (t) { fixed[d[0]] = t; empty(val); words(val, t); K.play(val, [{ transform: 'translateY(8px)' }, { transform: 'none' }], 240); status(d[0] + ' corrected'); }); } }));
		if (/copy/.test(d[2])) { var c = el('button', 'tl-act a-copy', icon('copy'), { type: 'button', 'aria-label': 'Copy the account number', go: function () { var put = function (name) { empty(c).appendChild(icon(name)); c.classList.toggle('done', name === 'check'); }; if (navigator.clipboard) navigator.clipboard.writeText(d[1]).catch(function () {}); put('check'); status('Account number copied'); K.play(c.firstChild, [{ transform: 'scale(0.4)' }, { transform: 'none' }], 260, { easing: K.ease.spring }); setTimeout(function () { put('copy'); }, 1600); } }); n.appendChild(c); }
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
	function foot() {
		var F = empty(host.foot), out = [], n = D.details_not_on_record.length, e = D.events[0], key = { flat: 'val', savings: 'age', deposit: 'in' }[K.page];
		out.push(el('div', 'tl', el('button', 'tl-f', [el('span', 'mp-foot mp-ink2', 'Events · ' + D.events.length), el('span', 'tl-row', [el('span', 'v sm-v', e.title), el('span', 'v sm-v', e.fig)]), el('span', 'mp-foot mp-ink2', e.day + ' · ' + e.by)], { type: 'button', 'aria-pressed': 'false', go: function (x) { light(key, x.currentTarget); } }), { 'data-f': key }));
		if (n) out.push(el('div', 'tl', [el('button', 'tl-f', [el('span', 'mp-foot mp-ink2 only-wide', D.details_on_record.length ? 'Other details' : 'Key details'), el('span', 'v sm-v', n + ' not on record'), el('span', 'mp-foot mp-ink2 only-wide', D.details_not_on_record.slice(0, 2).join(', ') + (n > 3 ? ' and ' + (n - 2) + ' more' : n === 3 ? ', ' + D.details_not_on_record[2] : ''))], { type: 'button', 'aria-haspopup': 'dialog', 'data-opens': '1', go: missing }), el('span', 'tl-act', icon('right', 's'), { 'aria-hidden': 'true', css: 'pointer-events:none' })]));
		if (D.files.length) out.push(el('div', 'tl', [el('button', 'tl-f', [el('span', 'mp-foot mp-ink2', 'Files · ' + D.files.length + ' · sent ' + (D.details_on_record[7] || ['', ', sent '])[1].split(', sent ')[1]), el('span', 'v sm-v', D.files[0].name + ' · ' + D.files[0].note.split(' · ')[1]), el('span', 'mp-foot mp-ink2', D.files[0].gave)], { type: 'button', 'aria-pressed': 'false', go: function (x) { light('file', x.currentTarget); } }), el('button', 'tl-act', ['Open', icon('right', 's')], { type: 'button', 'aria-label': 'Open ' + D.files[0].name, 'aria-haspopup': 'dialog', go: file })], { 'data-f': 'file' }));
		else { var i = D.files_empty.indexOf('. '), why = D.files_empty.slice(i + 2); out.push(el('div', 'tl', [el('button', 'tl-f', [el('span', 'mp-foot mp-ink2 only-wide', 'Files'), el('span', 'v sm-v', D.files_empty.slice(0, i)), el('span', 'mp-foot mp-ink2 only-wide', why)], { type: 'button', 'aria-haspopup': 'dialog', 'data-opens': '1', go: function () { open('No files yet', el('div', 'dl-b', el('p', '', why))); } }), el('span', 'tl-act only-small', icon('right', 's'), { 'aria-hidden': 'true', css: 'pointer-events:none' })])); }
		fit(out, even(out.length, 3), even(out.length, 3), out.length === 3 ? [1, 2, 2] : [1, 1]); out.forEach(function (t) { F.appendChild(t); });
	}
	function head() {
		var C = empty(host.chips), T = ALL.tags, me = T.records.filter(function (r) { return r.id === K.page; })[0], tags = [T.nature[me.nature].word, T.liquidity[me.liquidity].word], ic = { 'Being built': 'build', Handover: 'key', 'Locked until': 'lock' };
		D.chips.forEach(function (c) { if (tags.indexOf(c) < 0) { var k = Object.keys(ic).filter(function (w) { return c.indexOf(w) === 0; })[0]; C.appendChild(el('span', 'mp-chip mp-neutral', [k ? icon(ic[k], 's') : null, c])); } });
		/* the place kept for the two tags, drawn by the other round */
		tags.forEach(function (t, i) { C.appendChild(el('span', 'mp-chip mp-neutral', t, { 'data-tag': i ? 'liquidity' : 'nature' })); });
		var v = K.$('[data-money]', rec); words(empty(v), D.value);
		empty(host.alt); words(host.alt, D.alt + (D.valued ? ' · valued ' + D.valued : D.as_of ? ' · as of ' + D.as_of : ' · from the kept slip'));
		if (D.value_editable) empty(host.beside).appendChild(el('button', 'a-icb', icon('pencil'), { type: 'button', 'aria-label': 'Correct the balance', 'aria-haspopup': 'dialog', go: balance }));
		if (D.file_marks) empty(host.beside).appendChild(el('button', 'a-icb', icon('clip'), { type: 'button', 'aria-label': 'The amount came from ' + D.files[0].name + '. Open it', 'aria-haspopup': 'dialog', go: file }));
	}
	function show() {
		say = host.say; draw = host.draw; V = PICS[K.page](); lit = null; head(); empty(draw).appendChild(V.node); V.lift(null); empty(say).appendChild(el('span', '', V.rest));
		var S = empty(host.sum); (V.sum || []).forEach(function (s) { S.appendChild(el('button', 'a-sm', [el('b', '', s[0]), el('span', 'mp-foot mp-ink2', s[1])], { type: 'button', 'data-f': s[2], 'aria-pressed': 'false', go: function (e) { light(s[2], e.currentTarget); } })); if (s[3]) S.appendChild(el('span', 'a-op', s[3], { 'aria-hidden': 'true' })); });
		var t = V.strip.map(tile), on = V.strip.filter(function (x) { return !x.dup; }), sm = pairs(on.map(function (x) { return !!x.w; }));
		fit(t, even(t.length, 5), even(t.length, 3), V.strip.map(function (x) { var i = on.indexOf(x); return x.ss || (i < 0 ? 1 : sm[i]); })); empty(host.strip); t.forEach(function (n, i) { if (V.strip[i].dup) n.classList.add('dup'); host.strip.appendChild(n); });
		details(); foot();
	}
	rec.addEventListener('keydown', function (e) { if (e.key === 'Escape' && lit) light(null); });
	var inside = document.getElementById('device'), eye = K.$('[data-testid="mp.head.hide"]') || (inside && inside.shadowRoot && inside.shadowRoot.querySelector('[aria-label="Hide amounts"]'));
	if (eye) eye.addEventListener('click', function () { hidden = !hidden; eye.setAttribute('aria-pressed', hidden); K.stop(); show(); });
	function calm() { document.documentElement.classList.toggle('a-calm', K.reduced()); } addEventListener('hashchange', calm); calm();
	show(); K.seen(draw, function () { V.play(); });
	K.onPlay(function () { if (dlg && dlg.open) dlg.close(); light(null); K.scroller.scrollTop = 0; V.play(); });
})();
