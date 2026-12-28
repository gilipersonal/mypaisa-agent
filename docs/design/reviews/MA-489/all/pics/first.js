/* MA-489, the first three pictures of 1a, as Arun picked them on 27 Dec 2026: a deposit, a flat being built, a savings account. */
(function () {
	'use strict';
	var P = window.P, D = P.D, el = P.el, sv = P.sv, icon = P.icon, lab = P.lab, hit = P.hit, num = P.num, plain = P.plain, light = P.light;
	Object.assign(P.PICS, {
		deposit: function () {
			var W = 80, all = num(D.earns_in_all), H = 92, base = 54 + 34, box = el('div', 'st'), at = function (d) { return (100 * d) / D.days_in_all * W / 100; };
			var t0 = Date.parse(D.quarters[0].iso), end = Date.parse(D.quarters[D.quarters.length - 1].iso), start = end - D.days_in_all * 864e5, y = base + 2, xs = [0], parts = [], tops = [], dates = [];
			var slab = el('div', 'st-b st-in a-part', el('span', '', D.put_in + ' put in')), cut = sv('svg', { 'class': 'st-cut', viewBox: '0 0 16 36', 'aria-hidden': 'true' });
			cut.appendChild(sv('path', { d: 'M5 0 L1 9 L7 18 L1 27 L5 36' })); cut.appendChild(sv('path', { d: 'M12 0 L8 9 L14 18 L8 27 L12 36' })); slab.appendChild(cut); box.appendChild(slab);
			D.quarters.forEach(function (q) {
				var x = at((Date.parse(q.iso) - start) / 864e5), h = P.hidden ? H / D.quarters.length : q.added_n / all * H;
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
			function to(i) { i = Math.max(0, Math.min(stops.length - 1, i)); if (i === stop && P.lit === stops[i]) return; stop = i; light(stops[i], 'scrub'); knob.setAttribute('aria-valuenow', i); knob.setAttribute('aria-valuetext', plain(says[stops[i]])); }
			function point(e, tap) { var r = knob.getBoundingClientRect(), p = 100 * (e.clientX - r.left) / r.width, i = 0; xs.forEach(function (x, k) { if (p >= x) i = k; }); if (tap && e.pointerType !== 'mouse' && P.lit === stops[i]) { light(null); return; } to(i); }
			knob.addEventListener('pointerdown', function (e) { down = true; point(e, true); }); knob.addEventListener('pointermove', function (e) { if (down || e.pointerType === 'mouse') point(e); });
			knob.addEventListener('pointerup', function () { down = false; }); knob.addEventListener('pointercancel', function () { down = false; });
			knob.addEventListener('pointerleave', function (e) { down = false; if (e.pointerType === 'mouse' && stops.indexOf(P.lit) >= 0) { light(null); } });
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
			names.forEach(function (n, i) { var t = el('span', 'fl-who a-part', n); tags.push(t); floors.push(el('div', 'fl-floor a-part', P.hidden ? [wall(0, 100, false, i), t] : [wall(0, own, false, i), wall(own, 100, true, i), t], { css: '--n:' + i })); box.appendChild(floors[i]); });
			box.appendChild(el('i', 'fl-gnd'));
			var signs = [], drawn, rest, monthsBox = el('div', 'fl-months', null, { 'aria-hidden': 'true' }), m = 0, priceBar = null;
			if (!P.hidden) {
				signs = [el('div', 'fl-sign a-part', ['Owned', el('b', '', D.equity.pct_of_value)], { css: 'left:50%' }), el('div', 'fl-sign loan a-part', ['Loan', el('b', '', D.equity.loan_pct_of_value)], { css: 'left:' + (own + 100) / 2 + '%' })]; signs.forEach(function (s) { box.appendChild(s); });
				drawn = el('i', 'fl-loan fl-drawn a-part', null, { css: 'width:' + (100 - own) + '%' }); rest = el('i', 'fl-loan fl-rest a-part', null, { css: 'left:' + (100 - sanc) + '%;width:calc(' + (sanc - 100 + own) + '% - 2px)' }); box.appendChild(rest); box.appendChild(drawn);
				box.appendChild(el('i', 'fl-drop', null, { css: 'left:' + own + '%' })); box.appendChild(el('i', 'fl-drop', null, { css: 'right:0' }));
				box.appendChild(lab([el('b', '', L.not_drawn), ' not drawn'], 'top:calc(176px + var(--e));left:' + (100 - sanc) + '%')); box.appendChild(lab([el('b', '', L.drawn_pct), ' drawn'], 'top:calc(176px + var(--e));right:0')); box.appendChild(lab(['Sanctioned', el('br'), el('b', '', L.sanctioned)], 'top:calc(152px + var(--e));left:0'));
				priceBar = el('div', 'fl-price', D.at_completion.value + ' at completion', { css: 'width:' + price + '%' }); box.appendChild(priceBar);
			} else box.appendChild(lab('What is owned and owed is hidden with the amounts', 'top:calc(156px + var(--e));left:0'));
			for (; m < D.months_to_handover; m++) monthsBox.appendChild(el('i', (m + 1) % 12 ? '' : 'yr', null, { css: '--i:' + m })); box.appendChild(monthsBox);
			box.appendChild(icon('key', 'fl-key')); box.appendChild(lab('Today', 'top:calc(224px + var(--e));left:0')); box.appendChild(lab(D.months_to_handover + ' months', 'top:calc(224px + var(--e));left:44%')); box.appendChild(lab([el('b', '', D.handover)], 'top:calc(224px + var(--e));right:0'));
			names.forEach(function (n, i) { box.appendChild(hit('third' + i, 'left:0;width:35%;height:calc((120px + var(--e)) / 3 + 4px);top:calc(18px + (120px + var(--e)) / 3 * ' + i + ')', n + '’s third, ' + D.each_third)); });
			if (!P.hidden) { box.appendChild(hit('own', 'top:20px;height:calc(120px + var(--e));left:35%;width:' + (own - 35) + '%', 'Owned: ' + D.equity.value + ', ' + D.equity.pct_of_value + ' of the value')); box.appendChild(hit('loan', 'top:20px;height:calc(120px + var(--e));right:0;width:' + (100 - own) + '%', 'The loan on it: ' + L.left)); box.appendChild(hit('sanc', 'top:calc(146px + var(--e));height:48px;right:0;width:' + sanc + '%', 'The loan: ' + L.drawn_pct + ' of ' + L.sanctioned + ' is drawn')); }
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
			if (!P.hidden) {
				me = el('div', 'sv-me a-part', C.this_pct, { css: 'width:calc(' + pct + '% - 1px)' }); rest = el('div', 'sv-rest a-part', C.rest + ' in ' + (C.accounts - 1) + ' others', { css: 'width:calc(' + (100 - pct) + '% - 1px)' }); bar.appendChild(me); bar.appendChild(rest);
				fan = sv('svg', { 'class': 'sv-fan', viewBox: '0 0 100 26', preserveAspectRatio: 'none', 'aria-hidden': 'true' }); fan.appendChild(sv('polygon', { points: '0,0 ' + pct + ',0 100,26 0,26' })); fan.appendChild(sv('line', { x1: pct, y1: 0, x2: 100, y2: 26 }));
			} else bar.appendChild(el('div', 'sv-rest a-part', 'The share is hidden with the amounts', { css: 'width:100%' }));
			box.appendChild(bar); if (fan) box.appendChild(fan);
			var half = who.map(function (w, i) { var n = el('div', 'sv-half a-part', [w + '’s half', el('b', '', D.each_half)], { css: i ? 'right:0' : 'left:0' }); box.appendChild(n); return n; });
			var p = D.as_of.split(' '), a = M.indexOf(p[2]), today = P.today, z = M.indexOf(today[2]) + 12 * (today[3] - p[3]), lv = el('div', 'sv-lv', null, { 'aria-hidden': 'true' }), leaves = [];
			for (var i = a; i <= z; i++) { var n = el('div', 'lf a-part' + (i === a ? ' then' : i === z ? ' now' : ''), [el('span', '', M[i % 12]), i === a ? el('b', '', p[1]) : i === z ? el('b', '', today[1]) : el('span', 'nil')]); leaves.push(n); lv.appendChild(n); }
			box.appendChild(lv); box.appendChild(lab([el('b', '', 'Balance taken')], 'left:0', 'sv-t')); box.appendChild(lab(D.as_of_age, 'left:50%;transform:translateX(-50%)', 'sv-t')); box.appendChild(lab([el('b', '', 'Today')], 'right:0', 'sv-t'));
			if (!P.hidden) { box.appendChild(hit('share', 'left:0;top:18px;height:48px;width:' + pct + '%', 'This account: ' + D.value + ', ' + C.this_pct + ' of the cash')); box.appendChild(hit('rest', 'right:0;top:18px;height:48px;width:' + (100 - pct) + '%', 'The other accounts: ' + C.rest)); }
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
				strip: [{ l: 'Access', v: D.access, s: 'liquid now', f: 'acc', ss: 3.2 }, { l: 'Whose', v: D.whose, s: 'shared, ' + D.each_half + ' each', f: 'half', small: 1, dup: 1 }, { l: 'Of the cash to use now', v: C.this_pct, s: C.value + ' in ' + C.accounts + ' accounts', f: 'share rest', dup: 1 }, { l: 'Balance as of', v: D.as_of, s: D.as_of_age, f: 'age', small: 1, ss: 1.5, act: ['Correct', 'Correct the balance', P.balance] }]
			};
			function turn(from, step, wait) { leaves.forEach(function (l, i) { if (i >= from) K.play(l, [{ transform: 'none' }, { transform: 'rotateX(-86deg)', offset: 0.35 }, { transform: 'none' }], 380, { fill: 'none', delay: (wait || 0) + (i - from) * step }); }); }
		}
	});
})();
