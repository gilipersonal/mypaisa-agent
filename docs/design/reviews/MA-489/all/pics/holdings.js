/* MA-489: 1a's pictures for what is held at a price. Shares: a block as wide as the number held and as tall as the price, so its
   area is the value. A fund: its payments as a staircase, what they are worth over it, and today's block at the end. And a record
   with one figure and nothing else: its slice of the whole, with the pieces that are missing. */
(function () {
	'use strict';
	var P = window.P, D = P.D, el = P.el, sv = P.sv, icon = P.icon, lab = P.lab, hit = P.hit, num = P.num, plain = P.plain, light = P.light;
	var UP = '\u25b2 ', DOWN = '\u25bc ', ASKS = D.asks || [], pc = function (n) { return (100 * n).toFixed(3) + '%'; };
	/* while amounts are hidden: a price loses its pence, so the whole of it is behind the mask, and a count is a mask */
	function price(t) { return P.hidden ? String(t).replace(/\.\d+/, '') : t; }
	function count(t) { return P.hidden ? el('span', 'mp-mask', null, { 'data-ccy': 'none' }) : t; }
	function gain() { return D.gain ? (num(D.value) >= D.put_in_n ? UP : DOWN) + D.gain.value : ''; }
	function pct() { return D.gain.pct.slice(2); }
	/* the country is the second word of the line over the title */
	function place() { return 'held in ' + D.over.split(' \u00b7 ')[1]; }
	function top(own) { return Math.max.apply(null, [own * 1.15].concat(D.what_if ? D.what_if.stops.map(function (s) { return s.n; }) : [])); }

	/* the block: what went in up to the line that was paid, the gain above it in green, a loss under it in red stripes. Heights are shares of `max`. */
	function block(paid, now, max, cols, words) {
		var plot = el('div', 'hd-plot'), low = el('div', 'hd-lay a-part'), high = el('div', 'hd-lay a-part'), pillars = [], none = !paid; if (none) paid = now;
		function band(cls, at) { var n = el('div', 'hd-band ' + cls); cols.forEach(function (c) { var i = el('i', '', null, { css: 'flex-grow:' + c }); pillars.push(i); n.appendChild(i); }); at.appendChild(n); return n; }
		function ride(cls, kids, at) { var c = el('div', 'hd-ride ' + cls, el('div', 'hd-at', kids)); at.appendChild(c); return c; }
		var put = band('put', low), won = band('won', high), lost = band('lost', high), line = none ? null : ride('hd-paid', null, plot);
		plot.insertBefore(low, plot.firstChild); plot.insertBefore(high, line);
		var rings = { 'in': el('i', 'hd-ring', null, { 'data-drawn': '' }), gain: el('i', 'hd-ring', null, { 'data-drawn': '' }), val: el('i', 'hd-ring') }; low.appendChild(rings['in']); high.appendChild(rings.gain); plot.appendChild(rings.val);
		var inTag = ride('hd-intag', el('span', 'hd-tag', words.put), low), gainTag = ride('hd-gaintag', el('span', 'hd-tag hd-move', words.gain || ''), high), worth = ride('hd-worth', el('b', '', words.worth), high), say = gainTag.querySelector('.hd-tag');
		if (none) gainTag.hidden = inTag.hidden = true;
		var hits = { 'in': hit('in', '', words.inSay), gain: none ? null : hit('gain', '', words.gainSay) }; plot.appendChild(hits['in']); if (hits.gain) plot.appendChild(hits.gain);
		function move(c, f, mid) { c.style.transform = 'translateY(' + -100 * f + '%)'; c.classList.toggle('mid', !!mid); }
		function clip(n, a, b) { n.style.clipPath = 'inset(' + pc(1 - b) + ' 0 ' + pc(a) + ' 0)'; }
		function box(n, a, b) { n.style.bottom = pc(a); n.style.height = pc(b - a); }
		function set(v, worthSay, gainSay) {
			var p = paid / max, n = v / max, lo = Math.min(p, n), hi = Math.max(p, n), roomy = n - p > words.room;
			clip(put, 0, lo); clip(won, p, hi); clip(lost, n < p ? n : p, p); if (line) move(line, p);
			box(rings['in'], 0, lo); box(rings.gain, lo, hi); box(rings.val, 0, n);
			move(inTag, lo / 2, true); move(gainTag, roomy ? (p + n) / 2 : hi, roomy); move(worth, hi); plot.classList.toggle('tight', !roomy); plot.classList.toggle('fall', n < p);
			if (worthSay) { worth.querySelector('b').textContent = ''; P.words(worth.querySelector('b'), worthSay); if (!none) { P.words(P.empty(say), gainSay); } }
			box(hits['in'], 0, lo); if (hits.gain) { hits.gain.style.bottom = pc(p); hits.gain.style.height = 'max(44px,' + pc(hi - p) + ')'; }
		}
		set(now);
		return {
			node: plot, set: set, put: put, won: won, pillars: pillars, line: line, tags: [inTag, gainTag, worth], add: function (cls, kids) { return ride(cls, kids, plot); }, move: move,
			lift: function (k) {
				var a = k === 'in' || k === 'gain'; high.style.setProperty('--y', a ? '-8px' : k === 'val' ? '-4px' : '0px'); low.style.setProperty('--y', k === 'val' ? '-4px' : '0px');
				Object.keys(rings).forEach(function (r) { rings[r].classList.toggle('on', k === r); rings[r].style.setProperty('--y', r === 'val' ? '-4px' : '0px'); }); if (line) line.classList.toggle('lit', k === 'in');
			},
			/* it rises block by block, the paid line is drawn across, and the words land */
			play: function (wait) {
				var n = cols.length, step = Math.min(18, 320 / n);
				K.$$('i', put).forEach(function (p, i) { K.play(p, [{ transform: 'translateY(100%)' }, { transform: 'none' }], 380, { delay: wait + i * step }); });
				if (line) K.play(line.firstChild, [{ clipPath: 'inset(-4px 100% -4px 0)' }, { clipPath: 'inset(-4px 0 -4px 0)' }], 340, { delay: wait + 200 });
				K.$$('i', won).concat(K.$$('i', lost)).forEach(function (p, i) { K.play(p, [{ transform: 'translateY(100%)' }, { transform: 'none' }], 380, { delay: wait + 260 + (i % n) * step }); });
				K.play(worth.firstChild, [{ transform: 'translateY(14px)' }, { transform: 'none' }], 320, { delay: wait + 420 });
			}
		};
	}
	/* a loss said in words on the page as it is on the What if */
	function tiles() {
		var fell = D.gain && num(D.value) < D.put_in_n;
		return { put: { l: 'Put in', v: D.put_in, s: D.put_in_note || D.bought, f: 'in' }, gain: D.gain && { l: fell ? 'Loss' : 'Gain', v: gain(), s: pct() + ' ' + D.gain.note, f: 'gain ' + (fell ? 'hd-fell' : 'hd-rose') } };
	}

	Object.assign(P.PICS, {
		shares: function () {
			var hid = P.hidden, n = D.units_n, paid = hid && D.put_in_n ? (num(D.value) >= D.put_in_n ? 55 : 75) : D.put_in_price_n, now = hid ? (D.put_in_n ? 130 - paid : 70) : D.price_n, max = hid ? 100 : top(Math.max(now, paid || 0));
			/* a block of 1, 2, 5, 10, 20, 50 and so on, so there are never more than 25 of them; what is left over is a thinner one */
			var each = 1, k = 0; while (n / each > 25) each = [1, 2, 5][++k % 3] * Math.pow(10, Math.floor(k / 3)); while (n / each < 5 && each > 0.001) each /= 10;
			var cols = [], left = n; if (hid) cols = [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1]; else for (; left > 1e-6; left -= each) cols.push(Math.min(1, left / each));
			var some = D.units + ' ' + D.unit, by = (num(D.price) - (D.put_in_price_n || 0)), diff = '\u20b9' + Math.abs(by).toFixed(2), cur = D.price.charAt(0); diff = cur + diff.slice(1);
			var B = block(paid, now, max, cols, { put: [el('b', '', D.put_in || D.value), D.put_in ? ' went in' : ''], gain: gain() + (by < 0 ? ' loss' : ' gain'), worth: D.value, room: 0.13, inSay: D.put_in ? 'What went in: ' + D.put_in : 'Worth ' + D.value, gainSay: D.gain ? 'The ' + (by < 0 ? 'loss' : 'gain') + ': ' + D.gain.value + ', ' + pct() : '' });
			var box = el('div', 'hd'), G = el('div', 'hd-axis'); box.appendChild(B.node); B.node.appendChild(G);
			var pn = B.add('hd-ax now', [D.price_word + ' ', el('b', '', price(D.price))]), pp = D.put_in_n && B.add('hd-ax was', ['Paid ', el('b', '', price(D.put_in_price))]);
			function axis(v) { B.move(pn, v / max); pn.classList.toggle('under', !!paid && v < paid); if (pp) { B.move(pp, paid / max); pp.classList.toggle('over', v < paid); } } axis(now);
			if (!hid) box.appendChild(lab(cur + '0', '', 'hd-nil'));
			var dim = el('div', 'hd-dim', hid ? 'Not to scale while hidden' : [el('b', '', some), cols.length > 1 ? ', ' + (each === 1 ? 'a block each' : each + ' to a block') : '']); box.appendChild(dim);
			box.appendChild(hit('price', 'left:0;width:var(--g);top:0;height:calc(var(--h) * ' + (1 - (paid ? (paid + now) / 2 / max : 0.5)) + ' + var(--t))', D.price_word + ': ' + D.price)); if (!hid) box.appendChild(hit('n', 'left:var(--g);right:0;bottom:-8px;height:44px', some));
			var T = tiles(), says = {
				'in': D.put_in ? D.put_in + ' went in on ' + D.bought + (hid ? '.' : ': ' + D.put_in_price + ' a share on average.') : D.value + ' is what it is worth. What went in is not on record.',
				gain: D.gain ? gain() + ', ' + pct() + ' ' + D.gain.note + '.' + (hid ? '' : ' Each share is ' + diff + (by < 0 ? ' under' : ' over') + ' what was paid.') : '',
				val: hid ? D.value + ' at ' + D.close + '.' : some + ' \u00d7 ' + D.price + ' is ' + D.value + '.', price: price(D.price) + ' a share, at ' + D.close + '.', n: some + ' wide, ' + D.price + ' tall. The area is the value: ' + D.value + '.', who: (hid ? 'They are ' : 'All ' + some + ' are ') + D.whose.split(',')[0] + ', ' + D.account + '.'
			};
			return {
				node: box, says: says, rest: D.unit.charAt(0).toUpperCase() + D.unit.slice(1) + ' wide, price tall: the area is what they are worth.',
				lift: function (k) {
					B.lift(k === 'n' || k === 'who' || k === 'price' ? 'val' : k); pn.classList.toggle('lit', k === 'price' || k === 'val' || k === 'n'); if (pp) pp.classList.toggle('lit', k === 'in'); dim.classList.toggle('lit', k === 'n' || k === 'who' || k === 'val');
					/* the count is told by the blocks: a light runs across them, once */
					if (k === 'n') B.pillars.forEach(function (p, i) { K.play(p, [{ opacity: 1 }, { opacity: 0.35, offset: 0.35 }, { opacity: 1 }], 300, { fill: 'none', delay: (i % cols.length) * 18 }); });
				},
				play: function () { B.play(0); K.play(dim, [{ clipPath: 'inset(-4px 100% -4px 0)' }, { clipPath: 'inset(-4px 0 -4px 0)' }], 480); },
				strip: [T.put.v && T.put, T.gain, { l: D.price_word, v: price(D.price), s: D.close, f: 'price val', dup: 1 }, { l: 'Whose', v: D.whose, s: D.account, f: 'who', small: 1, w: 1 }].filter(Boolean),
				what: function (s) {
					if (!s) { B.set(now, D.value, gain() + (by < 0 ? ' loss' : ' gain')); axis(now); P.words(P.empty(pn.querySelector('b')), D.price); return; }
					var o = s.outs[1]; B.set(s.n, s.outs[0][1], (o[2] === 'up' ? UP : DOWN) + o[1] + ' ' + o[0].toLowerCase()); axis(s.n); P.words(P.empty(pn.querySelector('b')), s.say);
				}
			};
		},
		fund: function () {
			var L = D.line || [], hid = P.hidden, N = L.length, M = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], own = num(D.value), perUnit = own / D.price_n;
			if (!N) return P.PICS.shares();
			var max = Math.max(top(D.price_n) * perUnit, Math.max.apply(null, L.map(function (p) { return Math.max(p.n, p.in_n); }))), box = el('div', 'hd hfund' + (hid ? ' hid' : '')), run = el('div', 'hf-run'), name = function (p) { return M[+p.iso.slice(5, 7) - 1] + ' ' + p.iso.slice(0, 4); };
			/* while hidden the stairs count the payments only: every step the same, to the top */
			var iny = function (i) { return hid ? 88 * (i + 1) / N : 100 * L[i].in_n / max; }, val = function (x) { if (hid) return 0; var a = Math.max(0, Math.min(N - 1, x - 0.5)), i = Math.floor(a), j = Math.min(N - 1, i + 1); return 100 * (L[i].n + (L[j].n - L[i].n) * (a - i)) / max; };
			var xs = [], st = [], vs = []; L.forEach(function (_, i) { [i, i + 0.5, i + 1].forEach(function (x) { xs.push(x); st.push(iny(i)); vs.push(val(x)); }); });
			function area(up, dn) { var f = function (y) { return function (x, i) { return x + ' ' + (100 - y[i]).toFixed(2); }; }; return 'M' + xs.map(f(up)).join('L') + 'L' + xs.map(f(dn)).reverse().join('L') + 'Z'; }
			function layer(cls, paths) { var s = sv('svg', { 'class': 'hf-lay a-part ' + cls, viewBox: '0 0 ' + N + ' 100', preserveAspectRatio: 'none', 'aria-hidden': 'true' }), out = paths.map(function (p) { var n = sv('path', { 'class': p[0], d: p[1] }); s.appendChild(n); return n; }); run.appendChild(s); return [s].concat(out); }
			var nil = xs.map(function () { return 0; }), hi = st.map(function (y, i) { return Math.max(y, vs[i]); }), lo = st.map(function (y, i) { return hid ? y : Math.min(y, vs[i]); });
			/* the white line between the two is drawn only where there is a gap to see */
			function edge() { var on = false; return xs.map(function (x, i) { if (hid || Math.abs(vs[i] - st[i]) < 0.8) { on = false; return ''; } var c = on ? 'L' : 'M'; on = true; return c + x + ' ' + (100 - st[i]).toFixed(2); }).join('') || 'M0 0'; }
			var won = hid ? null : layer('hf-won', [['won', area(hi, st)], ['lost', area(st, lo)], ['worth', 'M' + xs.map(function (x, i) { return x + ' ' + (100 - vs[i]).toFixed(2); }).join('L')]]), put = layer('hf-put', [['put', area(lo, nil)], ['step', edge()]]);
			var yrs = []; L.forEach(function (p, i) { if (!i || p.iso.slice(5, 7) === '01') yrs.push([p.iso.slice(0, 4), i]); }); var every = Math.ceil(yrs.length / 6), ticks = yrs.map(function (y, i) { var t = el('span', 'hf-yr' + (i % 2 ? ' odd' : ''), i % every ? null : el('span', '', y[0]), { css: 'left:' + 100 * y[1] / N + '%' }); run.appendChild(t); return t; });
			var tag = el('b', ''), v1 = el('i', 'dot'), v2 = el('i', 'dot put'), pin = el('div', 'hf-pin', [el('i', 'bar'), tag, hid ? null : v1, v2], { hidden: '' }); run.appendChild(pin);
			var knob = el('div', 'st-scrub hf-knob', null, { role: 'slider', tabindex: '0', 'aria-label': 'Month by month', 'aria-valuemin': 0, 'aria-valuemax': N - 1, 'aria-valuenow': N - 1 }); run.appendChild(knob); box.appendChild(run);
			var each = tiles(), B = null; if (!hid) {
				B = block(D.put_in_n, own, max, [1], { put: [el('b', '', D.put_in), el('span', '', 'went in')], gain: gain(), worth: D.value, room: 0.11, inSay: 'What went in: ' + D.put_in, gainSay: 'The gain: ' + D.gain.value + ', ' + pct() });
				box.appendChild(B.node); var ghost = B.add('hf-was', null); B.move(ghost, own / max); B.tags[1].parentNode.appendChild(ghost); /* over the colour, under the words */ B.node.appendChild(lab([el('b', 'is', 'Now'), el('b', 'if', 'What if')], '', 'hf-now'));
			}
			var says = {
				'in': D.put_in + ' went in: ' + D.put_in_note + '.', gain: gain() + ', ' + pct() + ' ' + D.gain.note + '.', val: hid ? D.value + ' at ' + D.close + '.' : D.units.replace(/\.0+$/, '') + ' ' + D.unit + ' \u00d7 ' + D.price + ' is ' + D.value + '.', who: 'It is ' + D.whose + '.'
			};
			L.forEach(function (p, i) { var g = p.n - p.in_n; says['m' + i] = hid ? name(p) + ': payment ' + (i + 1) + ' of ' + N + '.' : name(p) + ': ' + cash(p.in_n) + ' in, worth ' + cash(p.n) + '. ' + (g ? (g > 0 ? UP : DOWN) + cash(Math.abs(g)) + '.' : 'No gain yet.'); });
			/* rupees group by lakh, pounds by thousand */
			function cash(n) { var c = D.value.charAt(0); return c + Math.round(n).toLocaleString(c === '\u20b9' ? 'en-IN' : 'en-GB'); }
			knob.setAttribute('aria-valuetext', plain(says['m' + (N - 1)]));
			var stop = -1, down = false;
			function to(i) { i = Math.max(0, Math.min(N - 1, i)); if (i === stop && P.lit === 'm' + i) return; stop = i; light('m' + i, 'scrub'); knob.setAttribute('aria-valuenow', i); knob.setAttribute('aria-valuetext', plain(says['m' + i])); }
			function point(e, tap) { var r = knob.getBoundingClientRect(), i = Math.floor(N * (e.clientX - r.left) / r.width); if (tap && e.pointerType !== 'mouse' && P.lit === 'm' + Math.max(0, Math.min(N - 1, i))) { light(null); return; } to(i); }
			knob.addEventListener('pointerdown', function (e) { down = true; point(e, true); }); knob.addEventListener('pointermove', function (e) { if (down || e.pointerType === 'mouse') point(e); });
			['pointerup', 'pointercancel'].forEach(function (t) { knob.addEventListener(t, function () { down = false; }); });
			knob.addEventListener('pointerleave', function (e) { down = false; if (e.pointerType === 'mouse' && /^m\d/.test(P.lit || '')) light(null); });
			knob.addEventListener('keydown', function (e) { var k = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 12, PageDown: -12 }[e.key], at = stop < 0 ? N - 1 : stop; if (k) { e.preventDefault(); to(stop < 0 && k > 0 ? at : at + k); } else if (e.key === 'Home') { e.preventDefault(); to(0); } else if (e.key === 'End') { e.preventDefault(); to(N - 1); } });
			return {
				node: box, says: says, rest: hid ? D.put_in_note + '. What they came to is hidden.' : 'Each step is a payment. The line is what they are worth.',
				lift: function (k) {
					var m = /^m\d/.test(k || '') ? +k.slice(1) : -1; if (m < 0) stop = -1; if (B) B.lift(k === 'who' ? 'val' : k);
					if (won) { won[0].style.setProperty('--y', k === 'in' || k === 'gain' ? '-8px' : '0px'); won[1].classList.toggle('lit', k === 'gain'); }
					put[0].style.setProperty('--y', '0px'); put[1].classList.toggle('lit', k === 'in');
					pin.hidden = m < 0; if (m < 0) return; var x = 100 * (m + 0.5) / N; pin.style.left = x + '%'; tag.textContent = name(L[m]); tag.style.transform = 'translateX(' + -x + '%)'; v1.style.bottom = pc(val(m + 0.5) / 100); v2.style.bottom = pc(iny(m) / 100);
				},
				play: function () {
					/* a payment at a time, then what they came to, then today's block */
					K.play(put[0], [{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0)' }], 560, { easing: 'steps(' + Math.min(24, N) + ')' }); if (won) K.play(won[0], [{ clipPath: 'inset(-10px 100% -4px 0)' }, { clipPath: 'inset(-10px 0 -4px 0)' }], 560, { delay: 160 }); if (B) B.play(300);
				},
				strip: [each.put, each.gain, { l: D.price_word, v: price(D.price), s: hid ? D.close : '\u00d7 ' + D.units + ' ' + D.unit, f: 'val' }, { l: 'Whose', v: D.whose, s: place(), f: 'who', small: 1 }],
				what: function (s) {
					if (!B) return; box.classList.toggle('trying', !!s); if (!s) { B.set(own, D.value, gain()); return; }
					var o = s.outs[1]; B.set(num(s.outs[0][1]), s.outs[0][1], (o[2] === 'up' ? UP : DOWN) + o[1]);
				}
			};
		},
		bare: function () {
			var C = D.context, hid = P.hidden, box = el('div', 'hb'), me = null, rest = null, fan = null, pct = C ? 100 * num(C['this']) / num(C.value) : 0, others = C ? C.accounts - 1 : 0, count = ['No', 'One', 'Two', 'Three', 'Four', 'Five'], big = function (t) { return t.charAt(0).toUpperCase() + t.slice(1); };
			/* what is missing is asked for here, in the picture itself, so the frame's own tile of the same words is not drawn too */
			D.asks = [];
			var others$ = C && C.rest + ' in ' + others + (others === 1 ? ' other' : ' others');
			if (C) {
				box.appendChild(el('p', 'hb-t', [big(C.what) + ': ', el('b', '', C.value)])); var bar = el('div', 'hb-all'); box.appendChild(bar);
				if (hid) bar.appendChild(el('div', 'sv-rest', 'The share is hidden with the amounts', { css: 'width:100%' }));
				else {
					me = el('div', 'sv-me a-part', el('span', '', C.this_pct), { css: 'width:calc(' + pct + '% - 1px)' }); rest = el('div', 'sv-rest a-part', others$, { css: 'width:calc(' + (100 - pct) + '% - 1px)' }); bar.appendChild(me); bar.appendChild(rest); if (pct < 8) me.classList.add('thin');
					fan = sv('svg', { 'class': 'hb-fan', viewBox: '0 0 100 26', preserveAspectRatio: 'none', 'aria-hidden': 'true' }); fan.appendChild(sv('polygon', { points: '0,0 ' + pct + ',0 100,26 0,26' })); fan.appendChild(sv('line', { x1: pct, y1: 0, x2: 100, y2: 26 })); box.appendChild(fan);
					bar.appendChild(hit('share', 'left:0;top:-3px;height:44px;width:max(44px,' + pct + '%)', 'This record: ' + D.value + ', ' + C.this_pct)); bar.appendChild(hit('rest', 'right:0;top:-3px;height:44px;width:min(calc(100% - 44px),' + (100 - pct) + '%)', 'The others: ' + C.rest));
				}
			}
			var slab = el('div', 'hb-slab a-part', [el('b', '', D.value), el('span', '', D.alt_note || D.alt)]); slab.appendChild(hit('from', 'inset:0', 'The figure: ' + D.value)); box.appendChild(slab);
			var says = { share: D.value + (C ? ' is ' + C.this_pct + ' of ' + C.what + ', ' + C.value + '.' : ''), rest: C && C.rest + ' is in the other ' + (others === 1 ? 'one' : others) + '.', from: D.value + (D.alt_note ? ' comes from ' + D.alt_note : '') + '. It is the only figure here.', who: 'It is ' + D.whose + '.' };
			/* each missing piece has a tab that fits a notch in the block; a press puts it in place */
			var row = el('div', 'hb-row'), pieces = ASKS.map(function (a, i) {
				says['ask' + i] = a[0] + '. ' + a[1]; slab.appendChild(el('i', 'notch', null, { css: 'left:calc(' + 100 * i / ASKS.length + '% + 22px)' }));
				var p = el('div', 'hb-ask a-part', [el('i', 'tab'), el('span', 'hb-w', [el('b', '', a[0]), el('span', '', a[1])]), hit('ask' + i, 'inset:0', a[0]), el('button', 'tl-act', [icon('chat', 's'), 'Say it'], { type: 'button', 'aria-label': a[0] + ', in the chat', go: function () { document.querySelector('[data-host="status"]').textContent = 'The chat opens on this record'; } })]); row.appendChild(p); return p;
			}); if (ASKS.length) box.appendChild(row);
			return {
				node: box, says: says, rest: (C ? 'This is ' + C.this_pct + ' of ' + C.what + '.' : D.value + ' is all that is known.') + (ASKS.length ? ' ' + (count[ASKS.length] || ASKS.length) + (ASKS.length === 1 ? ' piece is' : ' pieces are') + ' missing.' : ''),
				lift: function (k) {
					var on = k === 'share' || k === 'from' || k === 'who'; if (me) { me.classList.toggle('on', k === 'share'); me.style.setProperty('--y', on ? '-3px' : '0px'); rest.classList.toggle('on', k === 'rest'); rest.style.setProperty('--y', k === 'rest' ? '-3px' : '0px'); }
					slab.classList.toggle('on', k === 'from' || k === 'who'); pieces.forEach(function (p, i) { p.classList.toggle('on', k === 'ask' + i); p.style.setProperty('--y', k === 'ask' + i ? 'var(--in)' : '0px'); });
				},
				play: function () {
					if (me) { K.play(me, [{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0)' }], 300); K.play(rest, [{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0)' }], 420, { delay: 120 }); K.play(fan, [{ clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0)' }], 260, { delay: 260 }); }
					K.play(slab, [{ transform: 'translateY(-16px)' }, { transform: 'none' }], 340, { delay: 300 }); pieces.forEach(function (p, i) { K.play(p, [{ transform: 'translateY(-12px)' }, { transform: 'none' }], 360, { delay: 420 + i * 90, easing: K.ease.snappy }); });
				},
				strip: [C && { l: 'Of ' + C.what, v: C.this_pct, s: C.value + ' in ' + C.accounts + ' records', f: 'share rest', dup: 1 }, { l: 'Whose', v: D.whose, s: place(), f: 'who', small: 1 }, D.alt_note && { l: 'Figure from', v: big(D.alt_note), s: 'the only figure on record', f: 'from', small: 1, w: 1 }].filter(Boolean)
			};
		}
	});
})();
