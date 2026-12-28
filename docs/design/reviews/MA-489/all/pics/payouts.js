/* MA-489, the deposits that pay over time: a monthly income scheme (mis) and a three year deposit that adds interest each quarter (fd3). */
(function () {
	'use strict';
	var P = window.P, D = P.D, el = P.el, sv = P.sv, lab = P.lab, hit = P.hit, num = P.num, plain = P.plain, light = P.light;
	var COUNT = ['None', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve'];
	function rs(n) { return '₹' + Math.round(n).toLocaleString('en-IN'); }
	function short(day) { return day.split(' ').slice(1).join(' '); } /* 'Wed 2 Dec 2026' to '2 Dec 2026' */
	function many(n, one) { return n + ' ' + one + (n === 1 ? '' : 's'); }

	Object.assign(P.PICS, {
		/* a wall calendar, a year to a row. A payout that is in has had its leaf torn off: the stub stays, and what it paid shows where the leaves
		   hung. The principal is one block under all of it, and its end is the last leaf. */
		mis: function () {
			var one = num(D.a_month), all = D.payouts, rows = [], box = el('div', 'wc'), last = all[all.length - 1], perRow = 12, n = Math.ceil(all.length / perRow), years = [], says = {}, flaps = [], nextLeaf = null;
			box.style.setProperty('--rows', n);
			for (var i = 0; i < n; i++) years.push(all.slice(i * perRow, (i + 1) * perRow));
			function leaf(p, cls, kids) { var m = short(p.day).split(' ')[1]; return el('span', 'wc-leaf ' + cls, [el('span', 'wc-m', [m.charAt(0), el('span', 'only-wide', m.slice(1))])].concat(kids || [])); }
			/* a ring round leaves a to b of a row, drawn only while it is lit */
			function ring(pad, a, b) { var r = el('i', 'wc-ring', null, { css: '--a:' + a + ';--b:' + b }); pad.appendChild(r); return r; }
			years.forEach(function (y, i) {
				var done = y.filter(function (p) { return p.done; }).length, pad = el('div', 'wc-pad', el('i', 'wc-bind'), { 'aria-hidden': 'true', 'data-drawn': '' }), r = { done: done, n: y.length, pad: pad, flaps: [] };
				if (done) { r.sum = el('span', 'wc-in', [el('b', '', rs(done * one)), ' paid'], { css: '--b:' + done }); pad.appendChild(r.sum); }
				y.forEach(function (p, k) {
					var end = p === last, c = el('span', 'wc-c', null, { css: '--n:' + k });
					if (p.done) { c.appendChild(el('i', 'wc-stub s' + (k * 5 + i * 2) % 3)); var f = leaf(p, 'flap'); f.style.setProperty('--i', k + (i ? 4 : 0)); c.appendChild(f); r.flaps.push(f); flaps.push(f); }
					else if (p.day === D.next && !end) { nextLeaf = leaf(p, 'next a-part', el('b', '', short(p.day).split(' ')[0])); c.appendChild(nextLeaf); }
					else if (!end) c.appendChild(leaf(p, 'due'));
					pad.appendChild(c);
				});
				if (y.indexOf(last) < 0 && done && done < y.length) pad.appendChild(el('span', 'wc-nx', 'Next', { css: '--b:' + done }));
				if (done) r.paid = ring(pad, 0, done); if (done < y.length) r.come = ring(pad, done, y.length); r.whole = ring(pad, 0, y.length);
				rows.push(r); box.appendChild(el('div', 'wc-row', [el('span', 'wc-yr', [el('b', '', 'Year ' + (i + 1)), el('span', 'only-wide mp-ink2', 'to ' + short(y[y.length - 1].day).split(' ').slice(1).join(' '))]), pad]));
				var from = short(y[0].day), to = short(y[y.length - 1].day), left = y.length - done;
				says['y' + i] = 'Year ' + (i + 1) + ': ' + (!left ? rs(done * one) + ' was paid out, a payout a month to ' + to + '.' : done ? rs(done * one) + ' is paid out, ' + done + ' of its ' + y.length + '. ' + rs(left * one) + ' is to come.' : many(left, 'payout') + ' to come, ' + rs(left * one) + ', from ' + from + ' to ' + to + '.');
			});
			var tab = el('span', 'wc-tab', [el('span', 'wc-m', [short(last.day).split(' ')[1].charAt(0), el('span', 'only-wide', short(last.day).split(' ')[1].slice(1))])]);
			var slab = el('div', 'wc-slab a-part', [tab, el('span', '', [el('b', '', D.put_in), ' put in', el('span', 'only-wide', ', and never touched')]), el('span', '', [el('span', 'only-wide', 'comes back whole on '), el('span', 'wc-sm', 'back '), short(D.matures)])], { 'data-drawn': '', css: '--last:' + (years[n - 1].length - 1) });
			box.appendChild(slab);
			rows.forEach(function (r, i) { box.appendChild(hit('y' + i, 'left:0;width:100%;height:44px;top:' + i * 44 + 'px', says['y' + i])); });
			if (nextLeaf) { var at = D.next_n - 1; box.appendChild(hit('next', 'height:44px;top:' + Math.floor(at / perRow) * 44 + 'px;width:max(44px, var(--c));left:calc(var(--l) + ' + (at % perRow) + ' * (var(--c) + 3px) + var(--c) / 2 - max(44px, var(--c)) / 2)', 'The next payout: ' + D.a_month + ' on ' + D.next)); }
			box.appendChild(hit('back', 'left:0;width:100%;bottom:-8px;height:44px', D.put_in + ' comes back whole on ' + D.matures));
			Object.assign(says, {
				paid: D.paid + ' is paid out: ' + many(D.paid_n, 'payout') + ', the last on ' + D.last + '.', come: D.to_come + ' is to come: ' + many(D.to_come_n, 'payout') + ', the last on ' + D.matures + '.',
				all: D.in_all + ' in payouts over the ' + D.of + ' months, on top of the ' + D.put_in + '.', next: 'The next payout is ' + D.a_month + ', on ' + D.next + '. It is number ' + D.next_n + ' of ' + D.of + '.',
				month: D.a_month + ' is paid out on the ' + D.on_the + ' of every month. That is ' + D.a_year + ' a year.', back: 'The whole ' + D.put_in + ' comes back on ' + D.matures + ', with the last ' + D.a_month + '.',
				'in': D.put_in + ' was put in on ' + D.opened + '. It stays whole to the end.', who: 'All of it is ' + D.whose.split(',')[0] + ': the payouts, and the ' + D.put_in + ' when it comes back.'
			});
			return {
				node: box, says: says, rest: D.paid_n + ' of the ' + D.of + ' payouts are in. The next is on ' + D.next + '.',
				lift: function (k) {
					var y = /^y\d/.test(k || '') ? +k.slice(1) : -1, every = k === 'all' || k === 'month';
					rows.forEach(function (r, i) {
						var me = i === y, down = me || k === 'paid' || every; r.pad.classList.toggle('back', !!r.done && down);
						r.whole.classList.toggle('on', me || every); if (r.paid) r.paid.classList.toggle('on', k === 'paid'); if (r.come) r.come.classList.toggle('on', k === 'come');
					});
					if (nextLeaf) { nextLeaf.classList.toggle('on', k === 'next'); nextLeaf.style.setProperty('--y', k === 'next' ? '-5px' : '0px'); if (k === 'next') K.play(nextLeaf, [{ transform: 'translateY(-5px)' }, { transform: 'translateY(-5px) rotateX(84deg)', offset: 0.4 }, { transform: 'translateY(-5px)' }], 380, { fill: 'none' }); }
					var whole = k === 'back' || k === 'in' || k === 'who'; slab.classList.toggle('on', whole); slab.style.setProperty('--y', whole ? '4px' : '0px');
				},
				play: function () {
					/* the months that are in turn over, one after another, as they did */
					flaps.forEach(function (f, i) { K.play(f, [{ transform: 'none' }, { transform: 'rotateX(100deg)' }], 300, { delay: 120 + i * 24, easing: 'cubic-bezier(0.4, 0, 0.6, 1)' }); });
					rows.forEach(function (r, i) { if (r.sum) K.play(r.sum, [{ opacity: 0 }, { opacity: 1 }], 160, { delay: 380 + (i ? 300 : 120) }); });
					if (nextLeaf) K.play(nextLeaf, [{ transform: 'none' }, { transform: 'translateY(-5px)', offset: 0.5 }, { transform: 'none' }], 300, { delay: 620 });
					K.play(slab, [{ clipPath: 'inset(-44px 100% 0 0)' }, { clipPath: 'inset(-44px 0 0 0)' }], 700);
				},
				sum: [[D.paid, 'paid out', 'paid', '+'], [D.to_come, 'to come', 'come', '='], [D.in_all, 'in payouts', 'all']],
				strip: [{ l: 'Each month', v: D.a_month, s: 'on the ' + D.on_the + ', ' + D.a_year + ' a year', f: 'month' }, { l: 'Next payout', v: D.next, s: 'number ' + D.next_n + ' of ' + D.of, f: 'next', dup: 1 }, { l: 'Comes back', v: D.put_in, s: 'on ' + D.matures, f: 'back in', dup: 1 }, { l: 'Whose', v: D.whose, s: 'payouts and principal', f: 'who', small: 1 }]
			};
		},

		/* the picked deposit's staircase, twelve steps of it in three flights, a year to each. Heights are the interest itself; the What if climbs or
		   lowers the same steps. */
		fd3: function () {
			var Q = D.quarters, N = Q.length, H = 112, BASE = 86, W = 92, box = el('div', 'sp'), draw = el('div', 'sp-st'), all = num(D.earns_in_all), put = D.put_in_n;
			var end = Date.parse(Q[N - 1].iso), start = end - D.days_in_all * 864e5, now = W * D.days_gone / D.days_in_all, done = Q.filter(function (q) { return q.done; }).length;
			var xs = Q.map(function (q) { return W * (Date.parse(q.iso) - start) / 864e5 / D.days_in_all; }), flights = Math.ceil(N / 4), base, cur, up = [], says = {}, rate = null;
			/* where every step stands for a list of amounts: a hair between steps, a little more between years */
			function stand(added) { var y = BASE + 2, px = (H - (flights - 1) * 3) / all; return added.map(function (a, i) { if (i && i % 4 === 0) y += 3; var h = P.hidden ? (H - (flights - 1) * 3) / N : a * px, s = { y: y, h: h - 1, n: a }; y += h; return s; }); }
			function top(s) { return s[N - 1].y + s[N - 1].h; }
			base = cur = stand(Q.map(function (q) { return q.added_n; }));
			var slab = el('div', 'st-b st-in a-part', el('span', '', D.put_in + ' put in'), { 'data-drawn': '' }), cut = sv('svg', { 'class': 'st-cut', viewBox: '0 0 16 36', 'aria-hidden': 'true' });
			cut.appendChild(sv('path', { d: 'M5 0 L1 9 L7 18 L1 27 L5 36' })); cut.appendChild(sv('path', { d: 'M12 0 L8 9 L14 18 L8 27 L12 36' })); slab.appendChild(cut); box.appendChild(slab); box.appendChild(draw);
			var pin = el('div', 'st-now sp-now a-part', [el('b', '', ['Today', el('span', 'sp-v', ' ' + D.value)], { css: 'transform:translateX(-' + now + '%)' }), el('i')], { css: 'left:' + now + '%' }); draw.appendChild(pin);
			var steps = Q.map(function (q, i) { var s = el('i', 'sp-q a-part' + (q.done ? '' : ' due'), null, { 'data-drawn': '', css: 'left:' + xs[i] + '%;bottom:' + base[i].y + 'px;height:' + base[i].h + 'px' }); draw.appendChild(s); return s; });
			var was = el('div', 'sp-was', el('span', '', [el('span', 'only-wide', D.at_maturity + ' '), 'on record']), { css: 'bottom:' + top(base) + 'px' }); draw.appendChild(was);
			var open = el('div', 'sp-open'), openT = el('span', ''); open.appendChild(openT); draw.appendChild(open);
			var land = el('div', 'st-land a-part', D.at_maturity); box.appendChild(land);
			var gone = el('i', 'st-rail st-gone', null, { 'data-drawn': '', css: 'width:' + now + '%' }), left = el('i', 'st-rail st-left a-part', null, { 'data-drawn': '', css: 'left:calc(' + now + '% + 2px);width:calc(' + (W - now) + '% - 2px)' }); draw.appendChild(gone); draw.appendChild(left);
			/* the axis names the years; the day of a step that is pressed is named where it stands */
			var ticks = [D.opened].concat(Q.filter(function (_, i) { return i % 4 === 3 || i === N - 1; }).map(function (q) { return q.day; })).map(function (d, i) { var p = d.split(' '), t = el('span', 'a-lab st-day', [el('span', 'only-wide', p[1] + ' '), p[2] + ' ' + p[3]], { css: 'left:' + (i ? xs[Math.min(N, i * 4) - 1] : 0) + '%' }); draw.appendChild(t); return t; });
			var flag = el('span', 'a-lab st-day on sp-flag'); draw.appendChild(flag);
			box.appendChild(lab([D.days_gone + ' days gone'], 'left:0', 'st-t')); var leftT = lab(D.days_left + ' days left', 'right:' + (100 - W) + '%', 'st-t'); draw.appendChild(leftT);
			var years = [], yearT = []; for (var g = 0; g < flights; g++) { yearT.push(el('b', '')); years.push(el('div', 'sp-y a-part', [el('span', 'sp-yw', 'Year ' + (g + 1)), yearT[g]])); box.appendChild(years[g]); }
			function flight(g) { return cur.slice(g * 4, g * 4 + 4); }
			function words() {
				var v = put, at = rate ? 'At ' + rate + ', ' : ''; function cap(t) { return t.charAt(0).toUpperCase() + t.slice(1); }
				Q.forEach(function (q, i) { v += cur[i].n; says['q' + i] = rate ? at + rs(cur[i].n) + ' on ' + short(q.day) + ' would make it ' + rs(v) + '.' : short(q.day) + ': ' + q.added + (q.done ? ' added' : ' to come') + ' makes it ' + q.value + '.'; });
				for (var g = 0; g < flights; g++) { var f = flight(g), t = rs(f.reduce(function (s, x) { return s + x.n; }, 0)), qs = Q.slice(g * 4, g * 4 + 4), n = qs.filter(function (q) { return q.done; }).length, e = short(qs[qs.length - 1].day); P.words(P.empty(yearT[g]), '+' + t); says['y' + g] = cap(at + 'year ' + (g + 1) + (rate ? ' would add ' : n === f.length ? ' added ' : ' adds ') + t + ' interest by ' + e + (rate || !n || n === f.length ? '.' : '. ' + n + ' of 4 ' + (n > 1 ? 'are' : 'is') + ' in.')); }
				var tot = cur.reduce(function (s, x) { return s + x.n; }, 0), days = Q.slice(0, done).map(function (q) { return q.day.split(' ').slice(1, 3).join(' '); });
				says['int'] = rate ? at + 'the interest would be ' + rs(tot) + ' in all, not ' + D.earns_in_all + '.' : D.earns_in_all + ' interest in all, at ' + D.rate + ' ' + D.rate_note + '.';
				says.land = rate ? at + rs(put + tot) + ' would land on ' + short(D.matures) + ', not ' + D.at_maturity + '.' : D.at_maturity + ' lands on ' + short(D.matures) + ': ' + D.at_maturity_alt + ' at today’s rate.';
				says['in'] = D.put_in + ' was put in on ' + D.opened + ', for ' + D.term + '.'; says.days = D.days_gone + ' of its ' + D.days_in_all.toLocaleString('en-GB') + ' days are gone. ' + D.days_left + ' to go.';
				says.so = done ? D.interest_so_far + ' of today’s value is interest: ' + (days.length > 4 ? many(done, 'day') : days.length > 1 ? days.slice(0, -1).join(', ') + ' and ' + days[days.length - 1] : days[0]) + '.' : 'No interest is in yet.'; says.who = 'All of it is ' + D.whose.split(',')[0] + '.';
			}
			function place() {
				steps.forEach(function (s, i) { s.style.setProperty('--y', base[i].y - cur[i].y - (up[i] || 0) + 'px'); s.style.setProperty('--k', cur[i].h / base[i].h); });
				var high = up[N - 1] || 0, foot = done ? cur[done - 1].y + cur[done - 1].h : BASE; land.style.setProperty('--y', -(top(cur) + high) + 'px');
				/* the pin's foot follows its step; its head stays above the stairs */
				pin.style.bottom = foot + 'px'; pin.style.height = Math.max(top(cur), top(base)) + 24 - foot + 'px';
				years.forEach(function (y, g) { var f = flight(g), z = f[f.length - 1]; y.style.setProperty('--y', -((f[0].y + z.y + z.h) / 2 + (up[Math.min(N, g * 4 + 4) - 1] || 0)) + 'px'); });
			}
			var stops = ['in'].concat(Q.map(function (_, i) { return 'q' + i; })), stop = -1, down = false;
			var knob = el('div', 'st-scrub sp-scrub', null, { role: 'slider', tabindex: '0', 'aria-label': 'The deposit, quarter by quarter', 'aria-valuemin': 0, 'aria-valuemax': N, 'aria-valuenow': 0, 'aria-valuetext': plain(D.put_in + ' put in, ' + D.earns_in_all + ' interest, ' + D.at_maturity + ' on ' + D.matures) });
			function to(i) { i = Math.max(0, Math.min(N, i)); if (i === stop && P.lit === stops[i]) return; stop = i; light(stops[i], 'scrub'); knob.setAttribute('aria-valuenow', i); knob.setAttribute('aria-valuetext', plain(says[stops[i]])); }
			function point(e, tap) { var r = draw.getBoundingClientRect(), p = 100 * (e.clientX - r.left) / r.width, i = 0; xs.forEach(function (x, k) { if (p >= x) i = k + 1; }); if (tap && e.pointerType !== 'mouse' && P.lit === stops[i]) { light(null); return; } to(i); }
			knob.addEventListener('pointerdown', function (e) { down = true; point(e, true); }); knob.addEventListener('pointermove', function (e) { if (down || e.pointerType === 'mouse') point(e); });
			knob.addEventListener('pointerup', function () { down = false; }); knob.addEventListener('pointercancel', function () { down = false; });
			knob.addEventListener('pointerleave', function (e) { down = false; if (e.pointerType === 'mouse' && stops.indexOf(P.lit) >= 0) light(null); });
			knob.addEventListener('keydown', function (e) { var k = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (k) { e.preventDefault(); to(stop < 0 ? 0 : stop + k); } else if (e.key === 'Home') { e.preventDefault(); to(0); } else if (e.key === 'End') { e.preventDefault(); to(N); } });
			draw.appendChild(knob); for (g = 0; g < flights; g++) box.appendChild(hit('y' + g, 'right:0;width:var(--yr);height:44px;bottom:' + (BASE - 10 + g * 44) + 'px', 'Year ' + (g + 1) + ' of the deposit'));
			words(); place();
			return {
				node: box, says: says, rest: 'Interest is added each quarter. ' + (COUNT[done] || done) + ' of the ' + (COUNT[N] || String(N)).toLowerCase() + (done > 1 || !done ? ' are in.' : ' is in.'),
				lift: function (k) {
					var q = /^q\d/.test(k || '') ? +k.slice(1) : -1, y = /^y\d/.test(k || '') ? +k.slice(1) : -1, tall = q < 0 ? 0 : Math.max(0, 20 - cur[q].h);
					steps.forEach(function (s, i) { var g = Math.floor(i / 4); up[i] = q >= 0 ? (i > q ? tall : 0) : y >= 0 ? (g > y ? 8 : g === y ? 4 : 0) : k === 'so' && i >= done ? 6 : 0; s.classList.toggle('on', g === y || k === 'int' || (k === 'so' && i < done)); });
					place();
					open.classList.toggle('is', q >= 0); flag.classList.toggle('is', q >= 0); ticks.forEach(function (t) { t.classList.remove('sp-off'); });
					if (q >= 0) {
						var out = xs[q] > 34; open.className = 'sp-open is' + (Q[q].done ? '' : ' due') + (out ? ' out' : ''); open.style.left = xs[q] + '%'; open.style.bottom = cur[q].y + 'px'; open.style.height = cur[q].h + tall + 'px'; P.words(P.empty(openT), '+' + rs(cur[q].n));
						K.play(open, [{ clipPath: 'inset(' + tall + 'px -2px -2px -90px)' }, { clipPath: 'inset(-2px -2px -2px -90px)' }], 200);
						P.empty(flag).appendChild(document.createTextNode(short(Q[q].day)));
						var x = Math.min(box.offsetWidth - flag.offsetWidth, draw.offsetWidth * xs[q] / 100), z = x + flag.offsetWidth; flag.style.left = x + 'px';
						ticks.forEach(function (t) { t.classList.toggle('sp-off', t.offsetLeft < z + 4 && t.offsetLeft + t.offsetWidth > x - 6); });
					}
					slab.classList.toggle('on', k === 'in' || k === 'who'); land.classList.toggle('sp-lit', k === 'land'); ticks[0].classList.toggle('on', k === 'in'); ticks[ticks.length - 1].classList.toggle('on', k === 'land' || k === 'days'); left.classList.toggle('on', k === 'days'); years.forEach(function (n, g) { n.classList.toggle('sp-lit', g === y); });
					if (stops.indexOf(k) < 0) stop = -1;
				},
				play: function () {
					K.play(slab, [{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0)' }], 360);
					steps.forEach(function (s, i) { K.play(s, [{ transform: 'translate(' + (8 + i * 2) + 'px,' + -(8 + i * 2) + 'px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 300, { delay: 140 + i * 40 }); });
					years.forEach(function (n, g) { K.play(n, [{ opacity: 0 }, { opacity: 1 }], 200, { delay: 260 + g * 160 }); });
					K.play(gone, [{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0)' }], 620); K.play(pin, [{ transform: 'translateX(' + -now / 100 * draw.offsetWidth * 0.5 + 'px)' }, { transform: 'none' }], 620);
				},
				/* the same steps at the rate tried: each keeps its day and takes its new height */
				what: function (s) {
					var room = document.getElementById('a-wi'), v = put; rate = s ? s.say : null;
					cur = s ? stand(Q.map(function (_, i) { var next = i === N - 1 ? s.end_n : Math.round(put * Math.pow(1 + s.n / 400, i + 1)), a = next - v; v = next; return a; })) : base;
					box.classList.toggle('room', !!room && !room.hidden); box.classList.toggle('tried', !!s); P.words(P.empty(land), s ? rs(s.end_n) : D.at_maturity); words(); place();
				},
				sum: [[D.put_in, 'put in', 'in', '+'], [D.earns_in_all, 'interest in all', 'int', '='], [D.at_maturity, 'at maturity', 'land']],
				strip: [{ l: 'Interest so far', v: D.interest_so_far, s: 'in its value today', f: 'so' }].concat(done < N ? [{ l: 'Next interest', v: Q[done].added, s: Q[done].day, f: 'q' + done }] : [], [{ l: 'Left to run', v: D.days_left + ' days', s: 'to ' + D.matures, f: 'days', dup: 1 }, { l: 'Whose', v: D.whose, s: 'for ' + D.term, f: 'who', small: 1 }])
			};
		}
	});
})();
