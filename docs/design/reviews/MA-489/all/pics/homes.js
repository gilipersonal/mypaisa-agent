/* MA-489, a finished home, in 1a's manner. The house stands on nought and its eaves are its value, so all of it is one drawing on one
   scale: what is owed is outlined from the ground up, what is owned is solid above it, and what it has gained since it was bought is the
   green under the eaves. Behind it stands the same house at each value it had before, lower or taller. Each owner has a half, with a door. */
(function () {
	'use strict';
	var P = window.P, D = P.D, el = P.el, sv = P.sv, lab = P.lab, hit = P.hit, num = P.num;
	function short(day, small) { var p = day.split(' '); return p.slice(small ? 2 : 1).join(' '); }
	function list(names) { return names.length < 2 ? names[0] || '' : names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1]; }
	function price() {
		var i = el('input', '', null, { type: 'text', 'aria-label': 'Price paid', autocomplete: 'off' }), shut = function () { K.$('.a-dlg .a-icb').click(); }; i.value = P.hidden ? '' : D.bought.value;
		var f = el('form', 'dl-b', [i, el('p', 'mp-foot mp-ink2', 'Bought ' + D.bought.day + '. The change is kept in the log, with who made it.'), el('div', 'dl-a', [el('button', 'mp-btn mp-btn-tinted', 'Cancel', { type: 'button', go: shut }), el('button', 'mp-btn mp-btn-primary', 'Save', { type: 'submit' })])]);
		f.addEventListener('submit', function (e) { e.preventDefault(); shut(); }); P.open('Correct the price paid', f, i);
	}
	P.PICS.home = function () {
		var box = el('div', 'hom'), hid = P.hidden, W = K.$('[data-host="draw"]').clientWidth || 700, small = W < 500, flat = /India/.test(D.over);
		var last = D.values[D.values.length - 1], n0 = last.n, owed = hid || !D.loan ? 0 : num(D.loan.left), paid = hid || !D.bought ? 0 : D.bought.n;
		/* the earlier values that have room: the first, which is what was paid, and the latest ones; every one is in Events */
		var before = D.values.slice(0, -1), room = small ? 2 : 4, past = before.length > room ? before.slice(0, 1).concat(before.slice(1 - room)) : before;
		var peek = past.length ? Math.max(small ? 62 : past.length < 3 ? 112 : 84, last.value.length * 7.4 + 8) : 0, left = Math.round(past.length * peek), wide = W - left;
		var stops = D.what_if && !hid ? D.what_if.stops : [], most = Math.max.apply(null, [n0].concat(hid ? [] : past.map(function (v) { return v.n; }), stops.map(function (s) { return s.n; })));
		var tall = small ? 146 : 160, s = tall / n0, R = flat ? 28 : small ? 30 : 34, Hm = Math.ceil(most * s), G = Hm + R + (flat ? 0 : 12), px = function (v) { return Math.round((hid ? n0 : v) * s); };
		var owners = D.owners, crowd = small && owners.length > 2 && !flat, w = wide / owners.length, lv = { n: 0 }, halves = [];
		box.style.height = G + 48 + 'px';

		/* one owner's share of the front: the same wall drawn solid or in outline, windows and door in the same places;
		   quiet is the half width kept clear for the words, on the ground and above it, and whether the middle is this share's own edge */
		function front(cls, ww, door, quiet, lim) {
			var g = sv('svg', { width: ww, height: Hm, viewBox: '0 0 ' + ww + ' ' + Hm, 'class': 'hom-art ' + cls, 'aria-hidden': 'true' }), y = function (h) { return Hm - h * tall; }, dw = small ? 20 : 30, dx = small ? 14 : 30, one = small ? 17 : 26, gap = small ? 14 : 24;
			var rows = flat ? [[0.09, 0.25], [0.42, 0.58], [0.75, 0.91]] : [[0.1, 0.3], [0.6, 0.75], [1.04, 1.18]], r = function (c, x, yy, a, b) { g.appendChild(sv('rect', { 'class': c, x: x, y: yy, width: a, height: b })); };
			r('wall', 0.75, 0.75, ww - 1.5, Hm);
			if (flat || door === 'mid') dx = (ww - dw) / 2; if (crowd && cls !== 'then') { door = false; rows[0] = [0, 0]; }
			rows.forEach(function (q, f) {
				if (y(q[1]) < 2 || !q[1] || (lim && q[1] * tall > lim - 6)) return; if (door === 'mid' && !f) return;
				var from = f || !door || flat ? gap * 0.7 : dx + dw + gap * 0.8, len = ww - gap * 0.7 - from - (quiet && quiet[2] ? quiet[Math.min(f, 1)] - gap * 0.7 : 0), k = Math.max(1, Math.floor((len + gap) / (one + gap))), step = k > 1 ? (len - one) / (k - 1) : 0;
				for (var i = 0; i < k; i++) {
					var x = from + i * step, hush = quiet ? quiet[Math.min(f, 1)] : 0, mid = quiet && quiet[2] ? ww : ww / 2;
					if (hush && x + one > mid - hush && x < mid + hush) continue;
					var top = y(q[1]), hh = (q[1] - q[0]) * tall; r('win', x, top, one, hh); g.appendChild(sv('path', { 'class': 'bar', d: 'M' + (x + one / 2) + ' ' + top + ' v' + hh + ' M' + x + ' ' + (top + hh * 0.42) + ' h' + one })); r('sill', x - 2, top + hh, one + 4, 2);
				}
				if (flat && f) g.appendChild(sv('path', { 'class': 'floor', d: 'M0 ' + (y(q[0]) + 12) + ' H' + ww }));
			});
			if (door) { var dh = tall * 0.25; r('door', dx, Hm - dh, dw, dh + 2); r('knob', dx + dw - (small ? 5 : 7), Hm - dh * 0.48, small ? 2 : 3, small ? 5 : 7); r('light', dx + 4, Hm - dh + 4, dw - 8, 5); }
			return g;
		}
		/* its roof: slate, never part of the measure; in India a flat one, with its wall and its water tank */
		function roof(ww, i, n, cls) {
			var o = small ? 5 : 8, c = flat ? 0 : 12, g = sv('svg', { width: ww + o * 2, height: R + c, viewBox: -o + ' ' + -c + ' ' + (ww + o * 2) + ' ' + (R + c), 'class': 'hom-rf ' + (cls || ''), 'aria-hidden': 'true', style: 'left:' + -o + 'px' }), slope = R * 1.35, a = i === 0, z = i === n - 1;
			if (flat) { g.appendChild(sv('path', { 'class': 'slate', d: 'M' + -o + ' ' + R + ' v-9 H' + (ww + o) + ' v9 Z M' + (ww * 0.78) + ' 2 h' + (small ? 34 : 46) + ' v13 h-' + (small ? 34 : 46) + ' Z M' + (ww * 0.78 + 5) + ' 15 v5 M' + (ww * 0.78 + 29) + ' 15 v5' })); g.appendChild(sv('path', { 'class': 'legs', d: 'M' + (ww * 0.78 + 5) + ' 14 v6 M' + (ww * 0.78 + (small ? 29 : 41)) + ' 14 v6' })); return g; }
			var x0 = a ? -o : 0.75, x1 = z ? ww + o : ww - 0.75, t0 = a ? slope - o : 0.75, t1 = z ? ww + o - slope : ww - 0.75;
			var at = n > 1 && !z ? ww - (small ? 18 : 28) : n > 1 && !a ? (small ? 6 : 8) : ww * 0.72; if (cls !== 'then') { g.appendChild(sv('path', { 'class': 'slate', d: 'M' + at + ' 2 V' + -7 + ' h-2 v-3 h' + (small ? 16 : 24) + ' v3 h-2 V2 Z' })); g.appendChild(sv('path', { 'class': 'pots', d: 'M' + (at + 3) + ' -10 v-2 M' + (at + (small ? 9 : 17)) + ' -10 v-2' })); }
			g.appendChild(sv('path', { 'class': 'slate', d: 'M' + x0 + ' ' + R + ' L' + t0 + ' 0 H' + t1 + ' L' + x1 + ' ' + R + ' Z' }));
			if (cls !== 'then') [1, 2].forEach(function (k) { var f = k / 3; g.appendChild(sv('path', { 'class': 'tiles', d: 'M' + (t0 + (x0 - t0) * f + 3) + ' ' + R * f + ' H' + (t1 + (x1 - t1) * f - 3) })); });
			return g;
		}
		function edge() { return el('i', 'hom-o'); }
		function set(o, a, b) { o.style.bottom = a + 'px'; o.style.height = Math.max(0, b - a) + 'px'; }

		/* the house as it stood */
		var olds = past.map(function (v, i) {
			var ww = Math.round(wide), o = edge(), h = px(v.n), art = front('then', ww, false, null, h), r = roof(ww, 0, 1, 'then');
			art.style.clipPath = 'inset(' + (Hm - h) + 'px 0 0 0)'; r.style.transform = 'translateY(' + -h + 'px)'; set(o, 0, h);
			var n = el('div', 'hom-old a-part', [art, r, o, el('b', 'hom-was', v.value, { css: 'bottom:' + Math.round(tall * 0.45 - 9) + 'px;width:' + peek + 'px' })], { css: 'left:' + Math.round(i * peek) + 'px;width:' + ww + 'px;top:' + G + 'px' }); box.appendChild(n); return { n: n, o: o };
		});

		/* the house today, a half to each owner */
		var house = el('div', 'hom-now a-part', null, { css: 'left:' + left + 'px;width:' + wide + 'px;top:' + G + 'px' }); box.appendChild(house); var whole = edge(), back = el('i', 'hom-back'); house.appendChild(back);
		owners.forEach(function (name, i) {
			var n = owners.length, flip = n > 1 && i === n - 1, turn = function (g) { if (flip) g.classList.add('flip'); return g; }, H = { o: edge(), lo: edge(), uo: edge(), go: edge() };
			var quiet = n === 1 ? (flat ? [26, 62] : [44, 66]) : n === 2 ? (small ? [35, 58, 1] : [46, 94, 1]) : i && !flip ? [0, 72] : null, dr = n > 2 && i && !flip ? 'mid' : true; H.debt = front('debt', w, dr, quiet); H.own = front('own', w, dr, quiet); H.gain = front('up', w, dr, quiet); [H.debt, H.own, H.gain].forEach(turn); H.roof = roof(w, i, n);
			H.pl = el('div', 'hom-p a-part', [H.debt, H.lo]); H.pg = el('div', 'hom-p a-part', [H.gain, H.go, H.roof]); H.pu = el('div', 'hom-p a-part', [H.own, H.pg, H.uo]);
			H.tag = el('span', 'hom-who', name, { css: (flat || (i && !flip) ? 'left:50%;transform:translateX(-50%)' : flip ? 'right:' : 'left:') + (flat || (i && !flip) ? '' : (small ? 3 : 14) + 'px') + ';bottom:' + (crowd ? 6 : Math.round(tall * 0.25 + 7)) + 'px' });
			H.n = el('div', 'hom-h a-part', [H.pl, H.pu, H.o, H.tag], { css: 'left:' + i * w + 'px;width:' + w + 'px' }); halves.push(H); house.appendChild(H.n);
		});
		house.appendChild(whole);
		var line = paid ? el('i', 'hom-line a-part', null, { css: 'left:' + left + 'px;width:' + wide + 'px;top:' + (G - px(paid)) + 'px' }) : null; if (line) box.appendChild(line);
		box.appendChild(el('i', 'hom-gnd', null, { css: 'top:' + G + 'px' }));

		/* what each part is, written on it */
		function sign(cls, kids) { var a = el('div', 'hom-sign a-part ' + cls, kids), at = el('div', 'hom-at', a, { css: 'left:' + (left + wide / 2) + 'px;top:' + G + 'px' }); box.appendChild(at); return { at: at, n: a }; }
		var sOwn, sLoan, sGain, two = function (a, b) { return [a + ' ', el('b', '', b)]; };
		if (hid && D.loan) sOwn = sign('two', two('Owned and owed', 'hidden'));
		else if (D.loan || D.gain) sOwn = sign('', two('Owned', D.equity.pct_of_value)); else sOwn = sign('two', two('Valued at', D.value));
		if (owed) sLoan = sign('two', two('Mortgage', D.equity.loan_pct_of_value));
		if (sLoan && owners.length > 2 && !small) sLoan.at.style.left = left + w + 'px';
		if (paid) sGain = sign('gain', el('b', '', ''));
		var br = owed && paid ? el('i', 'hom-br a-part', null, { css: 'left:' + (left + wide / 2 - (small ? 65 : 84)) + 'px' }) : null; if (br) box.appendChild(br);
		function put(sg, h) { sg.at.style.transform = 'translateY(' + -h + 'px)'; }
		function gainWord(t, up) { P.empty(sGain.n.firstChild); P.words(sGain.n.firstChild, (up ? '▲ ' : '▼ ') + t); sGain.n.classList.toggle('mp-dq', !up); sGain.n.classList.toggle('mp-up', up); }

		/* everything that is a height, for one value: the record's, or one tried */
		function level(v, outs) {
			var top = px(v), a = Math.min(top, px(owed) * !!owed), b = paid ? Math.min(top, Math.max(a, px(paid))) : top; lv = { n: v, top: top, a: a, b: b };
			halves.forEach(function (H) {
				H.debt.style.clipPath = 'inset(' + (Hm - a) + 'px 0 0 0)'; H.own.style.clipPath = 'inset(' + (Hm - b) + 'px 0 ' + (a ? a + 2 : 0) + 'px 0)'; H.gain.style.clipPath = 'inset(' + (Hm - top) + 'px 0 ' + Math.min(top, b + 2) + 'px 0)'; H.roof.style.transform = 'translateY(' + -top + 'px)';
				set(H.o, 0, top); set(H.lo, 0, a); set(H.uo, a, top); set(H.go, b, top);
			}); set(whole, 0, top); set(back, 0, top); if (br) { br.classList.toggle('off', small && !!outs); br.style.top = G - top + 5 + 'px'; br.style.height = Math.max(0, top - a - 11) + 'px'; }
			if (sLoan) { sLoan.n.classList.toggle('two', a >= 50); put(sLoan, a / 2 + (crowd ? 14 : small ? 6 : 4)); } put(sOwn, sOwn.n.classList.contains('two') ? top * (flat ? 0.69 : hid ? 0.72 : 0.55) : Math.max((a + b) / 2, Math.min(b - 14, tall * 0.25 + 43)));
			if (sGain) { var on = top - b >= 27; put(sGain, on ? (b + top) / 2 : top + R / 2); }
			if (outs) { P.empty(sOwn.n); sOwn.n.appendChild(document.createTextNode('Owned ')); sOwn.n.appendChild(el('b', '', outs[0][1])); if (sLoan) K.$('b', sLoan.n).textContent = D.loan.left; if (sGain) gainWord(outs[1][1], outs[1][2] !== 'down'); }
			else { if (D.loan && !hid) { K.$('b', sOwn.n).textContent = D.equity.pct_of_value; K.$('b', sLoan.n).textContent = D.equity.loan_pct_of_value; } if (sGain) gainWord(D.gain.value, n0 >= D.bought.n); }
		}
		level(n0);

		/* the days along the ground */
		function day(a, b, css) { box.appendChild(lab([a, el('br'), el('b', '', b)], css + ';top:' + (G + 7) + 'px')); }
		past.forEach(function (v, i) { day(v.what === 'Valuation' ? 'Valued' : v.what, short(v.day, small || peek < 100), 'left:' + Math.round(i * peek) + 'px'); });
		day(last.what === 'Valuation' ? 'Valued' : last.what, short(last.day), 'left:' + left + 'px');
		var next = D.events[0], due = next.title === 'Check-in', by = D.events.filter(function (e) { return e.f === 'val' && e.title !== 'Check-in'; })[0] || next;
		if (due) day('Due again', short(next.day), 'right:0;text-align:right'); else day('Valued by', by.by, 'right:0;text-align:right');

		/* what may be pressed: each earlier house, each half, and in the middle what is owned and what is owed */
		var T = px(n0), base = px(owed) * !!owed, mid = small ? 88 : Math.min(260, wide * 0.4), cx = left + wide / 2, zone = function (l, ww, h0, h1) { return 'left:' + l + 'px;width:' + ww + 'px;top:' + (G - h1) + 'px;height:' + (h1 - h0) + 'px'; };
		past.forEach(function (v, i) { box.appendChild(hit('p' + i, zone(Math.round(i * peek), peek - 1, 0, px(v.n) + 12), v.what + ' ' + v.day + ', ' + v.value)); });
		if (owners.length > 1) owners.forEach(function (o, i) { box.appendChild(hit('half' + i, zone(left + i * w, w, 0, T + R), o + '’s share, ' + D.each)); });
		if (!hid && D.loan) { box.appendChild(hit('own', zone(cx - mid / 2, mid, base, Math.max(T, base + 44)), 'Owned: ' + D.equity.value + ', ' + D.equity.pct_of_value + ' of the value')); box.appendChild(hit('loan', zone(cx - mid / 2, mid, 0, base), 'The mortgage on it: ' + D.loan.left)); }
		else if (owners.length < 2) box.appendChild(hit('val', zone(left, wide, 0, T + R), 'Valued ' + last.day + ' at ' + last.value));

		var each = D.each ? D.each_word + ' is ' + D.each + ' of the valuation: ' + list(owners.map(function (o) { return o + '’s'; })) + '.' : '', up = D.gain && n0 >= D.bought.n;
		var says = {
			own: D.loan ? D.equity.value + ' is owned: the valuation less the mortgage, ' + D.equity.pct_of_value + ' of the value.' : 'All ' + D.value + ' of it is ' + list(owners) + '’s. No loan on it is on record.',
			loan: D.loan ? D.loan.left + ' is owed, ' + D.equity.loan_pct_of_value + ' of the value. ' + D.loan.whose + '.' : '', each: each, val: by.by.split(',')[0] + ' gave its value as ' + D.value + ' on ' + D.valued + '.',
			gain: D.gain ? D.gain.value + (up ? ' more' : ' less') + ' than the ' + D.bought.value + ' paid. On paper: nothing is sold.' : '', bought: D.bought ? 'Bought for ' + D.bought.value + ' on ' + D.bought.day + '.' : ''
		};
		owners.forEach(function (o, i) { says['half' + i] = each; });
		past.forEach(function (v, i) { says['p' + i] = v.what === 'Bought' ? says.bought : 'It was valued at ' + v.value + ' on ' + v.day + '.'; }); D.values.forEach(function (v, i) { says['v' + i] = 'It was valued at ' + v.value + ' on ' + v.day + '.'; });
		function which(k) { var m = /^p(\d+)$/.exec(k || ''); if (m) return +m[1]; if (k === 'bought') return past.length && past[0].what === 'Bought' ? 0 : -1; m = /^v(\d+)$/.exec(k || ''); return m ? past.indexOf(D.values[+m[1]]) : -1; }
		function move(n, x, y) { n.style.setProperty('--x', x + 'px'); n.style.setProperty('--y', y + 'px'); }
		var strip = [];
		if (D.loan) strip.push({ l: D.loan.name, v: D.loan.left, s: D.loan.whose, f: 'loan', w: 1, act: ['Open', 'Open the mortgage’s own page'] });
		if (D.gain) strip.push({ l: 'Gain on paper', v: hid ? D.gain.value : el('span', up ? 'mp-up' : 'mp-dq', (up ? '▲ ' : '▼ ') + D.gain.value), s: hid ? D.gain.note : (D.gain.pct.replace(/^\S+ /, '')) + ' ' + D.gain.note, f: 'gain' });
		if (D.bought) strip.push({ l: 'Price paid', v: D.bought.value, s: small ? short(D.bought.day) : D.bought.day, f: 'bought p0', act: ['', 'Correct the price paid', price] });
		strip.push({ l: 'Owned', v: D.equity.value, s: D.loan ? 'the valuation less the mortgage' : 'all of it: no loan on record', f: 'own', dup: D.loan ? 1 : 0 });
		if (D.each) strip.push({ l: D.each_word, v: D.each, s: list(owners.map(function (o) { return o + '’s'; })), f: 'each ' + owners.map(function (_, i) { return 'half' + i; }).join(' ') });
		if (!D.loan && !D.bought) { strip.push({ l: 'Last valued', v: last.day, s: by.by, f: 'val' }); if (D.alt) strip.push({ l: 'In pounds', v: D.alt, s: 'the same value', f: 'val', dup: 1 }); }
		return {
			node: box, says: says, strip: strip, event: 'val',
			rest: D.gain ? (D.loan ? D.equity.value + ' is owned. ' : '') + 'It has ' + (up ? 'gained ' : 'lost ') + D.gain.value + ' on paper.' : D.loan ? D.equity.value + ' of its ' + D.value + ' is owned.' : 'It is worth ' + D.value + ', and all of it is ' + list(owners) + '’s.',
			lift: function (k) {
				var one = /^half\d/.test(k || '') ? +k.slice(4) : -1, old = which(k), n = halves.length;
				halves.forEach(function (H, i) {
					var side = n < 2 ? 0 : i === 0 ? -1 : i === n - 1 ? 1 : 0; move(H.n, one === i || k === 'each' ? side * (small ? 4 : 6) : 0, one === i ? -5 : 0); H.o.classList.toggle('on', one === i || k === 'each');
					move(H.pl, 0, 0); move(H.pu, 0, k === 'own' && !hid ? -7 : k === 'loan' && owed ? -9 : 0); H.uo.classList.toggle('on', k === 'own' && !hid); H.lo.classList.toggle('on', k === 'loan' && !!owed); move(H.pg, 0, k === 'gain' && paid ? -7 : 0); H.go.classList.toggle('on', k === 'gain' && !!paid && lv.top > lv.b);
				});
				move(house, 0, k === 'val' || (hid && k === 'own') ? -6 : 0); whole.classList.toggle('on', k === 'val' || (hid && k === 'own'));
				olds.forEach(function (o, i) { move(o.n, 0, i === old ? -7 : 0); o.o.classList.toggle('on', i === old); });
				if (line) move(line, 0, k === 'own' ? -7 : k === 'loan' ? -9 : k === 'val' ? -6 : 0); if (line) line.classList.toggle('lit', k === 'bought' || k === 'gain' || (old === 0 && past[0].what === 'Bought'));
				if (br) move(br, 0, k === 'own' ? -7 : k === 'loan' ? -9 : k === 'val' ? -6 : 0); move(sOwn.n, 0, k === 'own' ? -7 : k === 'loan' ? -9 : k === 'val' ? -6 : 0); if (sLoan) move(sLoan.n, 0, k === 'val' ? -6 : 0); if (sGain) move(sGain.n, 0, k === 'gain' || k === 'own' ? -7 : k === 'loan' ? -9 : k === 'val' ? -6 : 0);
			},
			/* the arrival tells the story once: the house as it was bought, then each value it had, and it grows to what it is today */
			play: function () {
				var from = paid && !hid ? Math.min(px(paid), lv.top) : 0, t = paid ? 260 : 60, ms = 640;
				olds.forEach(function (o, i) { K.play(o.n, [{ clipPath: 'inset(-' + (Hm + R) + 'px 100% -2px -10px)' }, { clipPath: 'inset(-' + (Hm + R + 14) + 'px -10px -2px -10px)' }], 300, { delay: i * 130 }); });
				halves.forEach(function (H, i) {
					var d = { delay: t + i * 70 }; K.play(H.roof, [{ transform: 'translateY(' + -from + 'px)' }, { transform: 'translateY(' + -lv.top + 'px)' }], ms, d);
					if (from) K.play(H.gain, [{ clipPath: 'inset(' + (Hm - lv.b) + 'px 0 ' + lv.b + 'px 0)' }, { clipPath: H.gain.style.clipPath }], ms, d); else K.play(H.own, [{ clipPath: 'inset(' + (Hm - lv.a) + 'px 0 ' + lv.a + 'px 0)' }, { clipPath: H.own.style.clipPath }], ms, d);
				});
				if (sGain && !hid) K.play(sGain.at, [{ transform: 'translateY(' + -(from + (small ? 20 : 24) - 34) + 'px)', opacity: 0 }, { transform: sGain.at.style.transform, opacity: 1 }], 420, { delay: t + 260 });
			},
			what: function (stop) { if (!hid) level(stop ? stop.n : n0, stop && stop.outs); }
		};
	};
})();
