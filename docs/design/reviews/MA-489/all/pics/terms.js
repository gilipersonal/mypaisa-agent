/* MA-489: the records with a far-off date, one family: a policy, a PPF, a certificate whose day has passed. The thing itself stands on
   a line; under the line are the calendar leaves between now and its day. Money moves between the two, and a finger runs along the leaves. */
(function () {
	'use strict';
	var P = window.P, D = P.D, el = P.el, sv = P.sv, icon = P.icon, lab = P.lab, hit = P.hit, plain = P.plain, light = P.light;
	var M = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], W = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], TH = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'];
	var BASE = 160, SVG = 0, answer = null;

	/* ---- what the three share ---- */
	function day(t) { var p = t.split(' '); return { d: +p[1], m: M.indexOf(p[2]), y: +p[3], long: t }; }
	function same(d, y) { var t = new Date(Date.UTC(y, d.m, d.d)); return { d: d.d, m: d.m, y: y, long: W[t.getUTCDay()] + ' ' + d.d + ' ' + M[d.m] + ' ' + y }; }
	function now() { return { d: +P.today[1], m: M.indexOf(P.today[2]), y: +P.today[3] }; }
	function after(a, b) { return (a.y - b.y) * 400 + (a.m - b.m) * 32 + a.d - b.d > 0; }
	function rupees(n) { var s = String(Math.round(n)), t = s.slice(-3), h = s.slice(0, -3); return '\u20b9' + (h ? h.replace(/\B(?=(\d\d)+$)/g, ',') + ',' : '') + t; }
	function nth(i) { return TH[i] || (i + 1) + 'th'; }
	function word(d) { return d.d + ' ' + M[d.m]; }
	/* a leaf for each day that matters; past eight they carry a short year, and on a phone none, so the line under them says the last */
	function leaves(box, days, top, tall) {
		var n = days.length, many = n > 8; box.style.setProperty('--n', n); box.classList.toggle('many', many); box.classList.toggle('crowd', n > 22);
		return days.map(function (d, i) {
			var l = el('div', 'tm-lf a-part' + (i === n - 1 ? ' end' : ''), [many ? null : el('span', '', [el('span', 'only-wide', d.d + ' '), M[d.m]]), el('b', '', many ? '\u2019' + String(d.y).slice(2) : String(d.y))], { css: '--i:' + i + ';top:' + top + 'px;height:' + tall + 'px', 'aria-hidden': 'true' });
			box.appendChild(l); return l;
		});
	}
	function turn(list, wait, step) { list.forEach(function (l, i) { K.play(l, [{ transform: 'perspective(400px) rotateX(-84deg)' }, { transform: 'none' }], 320, { delay: (wait || 0) + i * (step || 45) }); }); }
	/* a finger, a mouse or the arrow keys run along the leaves */
	function scrub(box, css, keys, says, name) {
		var n = keys.length, stop = -1, down = false, knob = el('div', 'tm-scrub', null, { css: css, role: 'slider', tabindex: '0', 'aria-label': name, 'aria-valuemin': 0, 'aria-valuemax': n, 'aria-valuenow': 0, 'aria-valuetext': 'Today' });
		function to(i) { i = Math.max(0, Math.min(n - 1, i)); if (i === stop && P.lit === keys[i]) return; light(keys[i], 'scrub'); at(i); }
		function at(i) { stop = i; knob.setAttribute('aria-valuenow', i + 1); knob.setAttribute('aria-valuetext', i < 0 ? 'Today' : plain(says[keys[i]])); }
		function point(e, tap) { var r = knob.getBoundingClientRect(), i = Math.max(0, Math.min(n - 1, Math.floor(n * (e.clientX - r.left) / r.width))); if (tap && e.pointerType !== 'mouse' && P.lit === keys[i]) { light(null); return; } to(i); }
		knob.addEventListener('pointerdown', function (e) { down = true; point(e, true); }); knob.addEventListener('pointermove', function (e) { if (down || e.pointerType === 'mouse') point(e); });
		knob.addEventListener('pointerup', function () { down = false; }); knob.addEventListener('pointercancel', function () { down = false; });
		knob.addEventListener('pointerleave', function (e) { down = false; if (e.pointerType === 'mouse' && keys.indexOf(P.lit) >= 0) light(null); });
		knob.addEventListener('keydown', function (e) { var k = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (k) { e.preventDefault(); if (stop + k < 0) light(null); else to(stop + k); } else if (e.key === 'Home') { e.preventDefault(); to(0); } else if (e.key === 'End') { e.preventDefault(); to(n - 1); } });
		box.appendChild(knob); return function (key) { at(keys.indexOf(key)); };
	}
	function pattern(cls, w, h, draw) { var id = 'tm-p' + ++SVG, s = sv('svg', { 'class': cls, 'aria-hidden': 'true' }), d = sv('defs'), p = sv('pattern', { id: id, width: w, height: h, patternUnits: 'userSpaceOnUse' }); draw.forEach(function (x) { p.appendChild(sv(x[0], x[1])); }); d.appendChild(p); s.appendChild(d); s.appendChild(sv('rect', { width: '100%', height: h, fill: 'url(#' + id + ')' })); return s; }
	function whose() { return D.whose.indexOf(', all of it') > 0 ? 'All of it is ' + D.whose.split(',')[0] + '.' : D.whose + '.'; }
	/* the days between now and the end, where no other dates are on record: the same day each year */
	function yearly(end, from) { var out = [], y = from || now().y; for (; y < end.y; y++) { var d = same(end, y); if (after(d, now())) out.push(d); } return out.concat([end]); }

	Object.assign(P.PICS, {
		/* three amounts on one scale, and the premiums that stand between the first and the last */
		policy: function () {
			var box = el('div', 'tm tm-pol'), end = day(D.matures), n = D.premium ? D.premiums_left : 0, each = n ? P.num(D.premium) : 0, first = n ? day(D.premium_next) : null, days = [], i;
			for (i = 0; i < n; i++) days.push(same(first, first.y + i)); if (n) days.push(end); else days = yearly(end);
			var hide = P.hidden, most = Math.max(D.value_n, D.sum_assured_n || 0, D.at_maturity_n || 0, n * each), k = (D.sum_assured_n === most ? 126 : 148) / most;
			var high = { now: hide ? 62 : Math.max(4, D.value_n * k), cover: hide ? 106 : D.sum_assured_n * k, end: hide ? 148 : D.at_maturity_n * k }, slab = hide ? 7 : each * k, left = function (c) { return rupees((n - c) * each); };
			function col(key, h, sum, note) { var low = h < 46, w = el('div', 'tm-w', [el('b', '', sum), el('span', '', note)]); return el('div', 'tm-col a-part ' + key + (low ? ' low' : ''), w, { css: 'height:' + h + 'px;bottom:calc(100% - ' + BASE + 'px)' }); }
			var roof = null, sign = null, bare = !n && !D.sum_assured, mine = col('now', high.now, D.value, [el('span', 'only-wide', 'if given up '), 'today']), last;
			if (D.sum_assured) {
				roof = el('div', 'tm-roof a-part', [el('i', 'tm-pole'), pattern('tm-awn', 24, 16, [['path', { d: 'M0 0H12V10A6 6 0 0 1 0 10Z', 'class': 'a' }], ['path', { d: 'M12 0H24V10A6 6 0 0 1 12 10Z', 'class': 'b' }], ['path', { d: 'M12 0V10A6 6 0 0 0 24 10V0M0 1H24', 'class': 'c' }]])], { css: 'top:' + (BASE - high.cover) + 'px;height:' + high.cover + 'px' });
				sign = lab([el('b', '', D.sum_assured), ' assured', el('span', 'only-wide', ' until it matures')], 'top:' + (BASE - high.cover - 22) + 'px', 'tm-sign a-part' + (n * slab > high.cover - 20 ? ' by' : '')); box.appendChild(roof); box.appendChild(sign);
			}
			last = D.at_maturity ? col('then', high.end, D.at_maturity, ['at maturity', D.at_maturity_alt ? el('span', 'tm-alt', D.at_maturity_alt) : null]) : el('div', 'tm-col then open a-part', el('div', 'tm-w', [el('b', '', 'At maturity'), el('span', '', 'amount not on record')]), { css: 'height:96px;bottom:calc(100% - ' + BASE + 'px)' });
			box.classList.toggle('bare', bare); box.appendChild(mine); box.appendChild(last); box.appendChild(el('i', 'tm-gnd'));
			var lv = leaves(box, days, BASE + 12, 46), slabs = [], due = el('div', 'tm-due a-part'), keys = [], says = {}, set;
			for (i = 0; i < n; i++) { slabs.push(el('i', 'tm-slab a-part', null, { css: '--i:' + i + ';--t:' + (n - 1 - i) + ';top:' + (BASE - 1 - (n - i) * slab) + 'px;height:' + Math.max(2, slab - 1) + 'px' })); box.appendChild(slabs[i]); }
			if (n) { box.appendChild(due); box.appendChild(lab(['A premium each ' + word(first)], 'left:0;top:' + (BASE + 62) + 'px')); }
			box.appendChild(lab([el('b', '', days.length > 8 ? 'Matures ' + end.y : 'Matures')], 'right:0;top:' + (BASE + 62) + 'px'));
			function owe(c) { var t = P.empty(due); [el('b', '', c < n ? left(c) : 'Nothing'), el('span', '', ['left to pay', c < n ? el('span', 'only-wide', ', ' + (n - c) + (n - c > 1 ? ' premiums' : ' premium')) : null])].forEach(function (x) { t.appendChild(x); }); }
			days.forEach(function (d, j) {
				var key = j < n ? 'p' + j : j === days.length - 1 ? 'end' : 'y' + j; keys.push(key);
				if (j < n) says[key] = d.long + ': ' + D.premium + ', the ' + nth(j) + ' of ' + n + '. ' + (j < n - 1 ? left(j + 1) + ' is then left to pay.' : 'Nothing is then left to pay.');
				else says[key] = d.long + (key === 'end' ? '' : ': still running.');
			});
			says.end = D.at_maturity ? D.at_maturity + ' at maturity, on ' + D.matures + (D.at_maturity_alt ? '. That is ' + D.at_maturity_alt + ' at today\u2019s rate.' : '.') : 'It matures on ' + D.matures + '. What it pays then is not on record.';
			says.now = D.value + ' is what it is worth if it is given up today, ' + D.alt + '.'; says.cover = D.sum_assured + ' is the sum assured: the life cover, until it matures.';
			says.pay = n + ' premiums of ' + D.premium + ' are still to pay: ' + left(0) + ' in all, before it matures.'; says.whose = whose() + (D.details_not_on_record.indexOf('Nominee') < 0 ? '' : ' No nominee is on record.');
			box.appendChild(hit('now', 'left:0;width:' + (bare ? 50 : 26) + '%;top:' + (BASE - Math.max(48, high.now)) + 'px;height:' + Math.max(48, high.now) + 'px', 'Today: ' + D.value + ' if given up'));
			if (roof) box.appendChild(hit('cover', 'left:26%;width:47%;height:46px;top:' + (BASE - high.cover - 24) + 'px', 'The sum assured: ' + D.sum_assured));
			if (n) box.appendChild(hit('pay', 'left:26%;width:47%;height:' + Math.min(56, Math.max(48, high.cover - 26)) + 'px;top:' + (BASE - Math.min(56, Math.max(48, high.cover - 26))) + 'px', 'Still to pay: ' + left(0)));
			box.appendChild(hit('end', 'right:0;width:' + (bare ? 50 : 26) + '%;top:' + (BASE - Math.max(96, high.end || 96)) + 'px;height:' + Math.max(96, high.end || 96) + 'px', D.at_maturity ? 'At maturity: ' + D.at_maturity : 'At maturity: not on record'));
			set = scrub(box, 'left:0;right:0;top:' + (BASE + 4) + 'px;height:58px', keys, says, 'The years to ' + D.matures);
			var strip = [], bits = [D.at_maturity, D.sum_assured].filter(Boolean);
			if (n) strip.push({ l: 'Next premium', v: D.premium, s: D.premium_next + ', then each year', f: 'p0', w: 1 }, { l: 'Still to pay', v: left(0), s: n + ' premiums of ' + D.premium, f: 'pay ' + keys.slice(1, n).join(' '), dup: 1 });
			if (D.sum_assured) strip.push({ l: 'Sum assured', v: D.sum_assured, s: 'the life cover until it matures', f: 'cover', dup: 1 });
			strip.push(D.at_maturity ? { l: 'At maturity', v: D.at_maturity, s: D.years_left + ' away', f: 'end', dup: 1 } : { l: 'Matures', v: D.matures, s: 'the amount is not on record', f: 'end', small: 1, w: 1 }, { l: 'Whose', v: D.whose, s: 'no nominee on record', f: 'whose', small: 1, w: 1 });
			if (D.details_not_on_record.indexOf('Nominee') < 0) strip[strip.length - 1].s = '';
			return {
				node: box, says: says, strip: strip, rest: n ? n + ' premiums stand between ' + D.value + ' today and ' + (D.at_maturity ? D.at_maturity + ' at maturity.' : 'the day it matures.') : bits.length ? D.value + ' today, and ' + bits[0] + (D.at_maturity ? ' on ' : ' of cover until ') + D.matures + '.' : D.value + ' today. It matures on ' + D.matures + '.',
				lift: function (key) {
					var at = keys.indexOf(key), paid = at < 0 ? 0 : Math.min(n, at + 1);
					slabs.forEach(function (s, j) { var gone = j < paid; s.style.setProperty('--x', gone ? 'calc((var(--w) + var(--g)) * ' + j + ' - var(--px))' : '0px'); s.style.setProperty('--y', gone ? (BASE + 12 - (BASE - 1 - (n - j) * slab)) + 'px' : key === 'pay' ? -(n - 1 - j) * 1.5 - 2 + 'px' : '0px'); s.classList.toggle('lift', key === 'pay'); });
					if (n) owe(paid); due.classList.toggle('on', key === 'pay');
					mine.style.setProperty('--y', key === 'now' || key === 'whose' ? '-6px' : '0px'); mine.classList.toggle('on', key === 'now');
					last.style.setProperty('--y', key === 'end' || key === 'whose' ? '-6px' : '0px'); last.classList.toggle('on', key === 'end');
					if (roof) { roof.style.setProperty('--y', key === 'cover' ? '-6px' : '0px'); sign.style.setProperty('--y', key === 'cover' ? '-9px' : '0px'); sign.classList.toggle('on', key === 'cover'); }
					lv.forEach(function (l, j) { l.style.setProperty('--y', j === at && j >= n ? '4px' : '0px'); l.classList.toggle('on', j === at); l.classList.toggle('past', j < at); });
					set(at < 0 ? null : key);
				},
				play: function () {
					K.play(mine, [{ clipPath: 'inset(100% 0 0 0)' }, { clipPath: 'inset(0)' }], 340); if (roof) K.play(roof, [{ clipPath: 'inset(-2px 0 0 100%)' }, { clipPath: 'inset(-2px 0 0 0)' }], 460, { delay: 160 });
					K.play(last, [{ clipPath: 'inset(100% 0 0 0)' }, { clipPath: 'inset(0)' }], 480, { delay: 260 }); turn(lv, 60, 40);
					slabs.forEach(function (s, j) { K.play(s, [{ transform: 'translate(calc((var(--w) + var(--g)) * ' + j + ' - var(--px)),' + (BASE + 12 - (BASE - 1 - (n - j) * slab)) + 'px)' }, { transform: 'none' }], 420, { delay: 260 + (n - 1 - j) * 40 }); });
				}
			};
		},

		/* a trunk, shut: what is in it, the day it is fed on each year, and the day it opens */
		ppf: function () {
			var box = el('div', 'tm tm-ppf'), end = day(D.matures), fed = (D.credits_left || []).map(day), n = fed.length, days = n ? fed.slice() : yearly(end), i, keys = [], says = {}, set; if (n && after(end, fed[n - 1])) days.push(end);
			var N = days.length, lid = el('div', 'tm-lid'), body = el('div', 'tm-body'), lock = sv('svg', { 'class': 'tm-lock', viewBox: '0 0 48 58', 'aria-hidden': 'true' }), trunk = el('div', 'tm-trunk a-part', [lid, body]), bow = sv('path', { d: 'M13 28 V17 A11 11 0 0 1 35 17 V28', 'class': 'bow' }), slabs = [];
			lock.appendChild(bow); lock.appendChild(sv('rect', { x: 5, y: 25, width: 38, height: 29, rx: 6, 'class': 'case' })); lock.appendChild(sv('path', { d: 'M24 35 a3.6 3.6 0 0 1 2 6.6 V46 h-4 v-4.4 a3.6 3.6 0 0 1 2 -6.6 Z', 'class': 'hole' }));
			for (i = 1; i < N && N <= 16; i++) { lid.appendChild(el('i', 'tm-band', null, { css: '--i:' + i })); body.appendChild(el('i', 'tm-band', null, { css: '--i:' + i })); }
			body.appendChild(el('div', 'tm-in', [el('b', '', D.value), el('span', '', 'in it today')])); body.appendChild(el('div', 'tm-till', [el('span', '', 'Locked until'), el('b', '', [word(end), ' ' + end.y])])); if (n) body.appendChild(el('i', 'tm-tray')); body.appendChild(lock);
			box.appendChild(trunk); box.appendChild(el('i', 'tm-gnd'));
			var lt = BASE + (n ? 32 : 12), lv = leaves(box, days, lt, 46);
			for (i = 0; i < n; i++) { slabs.push(el('div', 'tm-int a-part', el('span', '', 'Interest'), { css: '--i:' + i + ';top:' + (lt - 25) + 'px' })); if (N > 5) slabs[i].classList.add('nw'); box.appendChild(slabs[i]); }
			box.appendChild(lab(n ? 'Interest goes in each ' + word(fed[0]) : ['Years to go'], 'left:0;top:' + (lt + 50) + 'px')); box.appendChild(lab([el('b', '', N > 8 ? 'Opens ' + end.y : 'Opens')], 'right:0;top:' + (lt + 50) + 'px'));
			days.forEach(function (d, j) {
				var key = j === N - 1 ? 'open' : j < n ? 'c' + j : 'y' + j, more = n - 1 - j; keys.push(key);
				says[key] = key === 'open' ? D.matures + ': ' + (n === N ? 'the last interest goes in, and it opens.' : 'it opens.') : j < n ? d.long + ': the ' + nth(j) + ' interest of ' + n + ' goes in. The amount is not known yet.' : d.long + ': still locked.';
			});
			says['in'] = D.value + ' is in it today, ' + D.alt + '. What was put in, and when, is not on record.'; if (D.files.length || !(D.asks || []).length) says['in'] = D.value + ' is in it today, ' + D.alt + '.';
			says.rate = D.rate ? D.rate + ' a year is the rate now. It can change, so no amount is drawn for the years ahead.' : ''; says.whose = whose() + (D.details_not_on_record.indexOf('Nominee') < 0 ? '' : ' No nominee is on record.');
			box.appendChild(hit('in', 'left:0;width:50%;top:12px;height:' + (BASE - 12) + 'px', 'In it today: ' + D.value)); box.appendChild(hit('open', 'right:0;width:50%;top:12px;height:' + (BASE - 12) + 'px', 'Locked until ' + D.matures));
			set = scrub(box, 'left:0;right:0;top:' + (BASE + 4) + 'px;height:' + (lt - BASE + 44) + 'px', keys, says, 'The years to ' + D.matures);
			var strip = []; if (D.rate) strip.push({ l: 'Rate', v: D.rate, s: D.rate_note || 'a year', f: 'rate', raw: 1 });
			if (n) strip.push({ l: 'Next interest', v: fed[0].long, s: 'the amount is not known yet', f: 'c0', small: 1 }); strip.push({ l: 'Opens', v: D.matures, s: D.years_left ? D.years_left + ' away' : 'locked until then', f: 'open', small: 1, dup: 1 }, { l: 'Whose', v: D.whose, s: D.details_not_on_record.indexOf('Nominee') < 0 ? '' : 'no nominee on record', f: 'whose', small: 1, w: 1 });
			return {
				node: box, says: says, strip: strip, rest: n ? 'Locked until ' + D.matures + '. Interest goes in ' + (n > 1 ? n + ' more times' : 'once more') + ' before then.' : 'Locked until ' + D.matures + '.',
				lift: function (key) {
					var at = keys.indexOf(key), open = key === 'open';
					slabs.forEach(function (s, j) { s.style.setProperty('--y', j <= at ? 'var(--up)' : key === 'rate' ? '-4px' : '0px'); s.classList.toggle('on', j === at || key === 'rate'); });
					lv.forEach(function (l, j) { l.style.setProperty('--y', j === at ? '-4px' : '0px'); l.classList.toggle('on', j === at); l.classList.toggle('past', j < at); });
					trunk.style.setProperty('--y', key === 'in' || key === 'whose' ? '-5px' : '0px'); trunk.classList.toggle('on', key === 'in'); trunk.classList.toggle('is-open', open); set(at < 0 ? null : key);
				},
				play: function () {
					K.play(lid, [{ transform: 'rotate(var(--lift))' }, { transform: 'none' }], 380, { delay: 120, easing: K.ease.snappy }); K.play(bow, [{ transform: 'translateY(-9px)' }, { transform: 'none' }], 240, { delay: 440, easing: K.ease.snappy });
					turn(lv, 200, 70); slabs.forEach(function (s, j) { K.play(s, [{ transform: 'translateY(22px)' }, { transform: 'none' }], 300, { delay: 320 + j * 70 }); });
				}
			};
		},

		/* a certificate whose day has passed, the months since, and an empty place for where the money went */
		matured: function () {
			var box = el('div', 'tm tm-mat'), end = day(D.matures), t = now(), span = (t.y - end.y) * 12 + t.m - end.m, scheme = D.over.split(' \u00b7 ')[0], i, list = [], yrs = span > 23, asked = (D.asks || []).length, says = {};
			var wave = function (c) { return pattern('tm-wave ' + c, 28, 12, [['path', { d: 'M0 6 Q7 -4 14 6 T28 6' }], ['path', { d: 'M0 6 Q7 16 14 6 T28 6' }], ['path', { d: 'M0 6 H28' }]]); };
			var stamp = el('div', 'tm-stamp', [el('span', '', 'Matured'), el('b', '', word(end) + ' ' + end.y)]), out = el('span', 'tm-out', D.kept_out ? 'Not in the totals' : D.whose.split(',')[0]), cert = el('div', 'tm-cert a-part', [wave('t'), el('div', 'tm-ct', [el('span', 'nm', scheme), el('b', '', D.value), out]), stamp, wave('b')]);
			var way = sv('svg', { 'class': 'tm-way', viewBox: '0 0 40 24', 'aria-hidden': 'true' }); way.appendChild(sv('path', { d: 'M2 12 H34' })); way.appendChild(sv('path', { 'class': 'tip', d: 'M27 4 L36 12 L27 20' }));
			var place = el('button', 'tm-place', null, { type: 'button', 'aria-haspopup': 'dialog', go: ask }), slip = el('div', 'tm-slip', D.value, { 'aria-hidden': 'true' });
			function fill() { P.empty(place); place.classList.toggle('told', !!answer); (answer ? [el('span', '', 'You said'), el('b', '', answer), el('span', 'act', [icon('chat', 's'), 'Finish in chat'])] : [el('b', '', 'Where did the money go?'), el('span', 'act', [icon('chat', 's'), 'Say where'])]).forEach(function (x) { place.appendChild(x); }); }
			function ask() {
				var opts = ['Into one of our accounts', 'Into a new deposit', 'It was spent', 'It is still to be collected'];
				P.open('Where did the money go?', el('div', 'dl-b list', opts.map(function (o) { return el('button', 'dl-i', [el('span', '', o), el('span', '', icon(answer === o ? 'check' : 'right', 's'))], { type: 'button', go: function () { document.querySelector('.a-dlg .dl-h button').click(); told(o); } }); }).concat(el('p', 'tm-note mp-foot mp-ink2', 'The chat then asks for the rest. Nothing changes until you confirm it there.'))));
			}
			function told(o) {
				answer = o; if (P.lit !== 'where') light('where', 'scrub'); fill(); if (o.indexOf('It is still') === 0) return;
				var a = cert.getBoundingClientRect(), b = place.getBoundingClientRect(); K.play(slip, [{ transform: 'translateX(' + -(b.left - a.left) + 'px)', opacity: 1 }, { transform: 'none', opacity: 1, offset: 0.75 }, { transform: 'none', opacity: 0 }], 560, { delay: 120 }); K.play(place.children[1], [{ transform: 'translateY(8px)' }, { transform: 'none' }], 260, { delay: 420 });
			}
			box.appendChild(cert); if (asked) { box.appendChild(way); box.appendChild(place); box.appendChild(slip); fill(); } else box.classList.add('alone'); box.appendChild(el('i', 'tm-gnd'));
			var cal = el('div', 'tm-cal' + (yrs ? ' yrs' : span > 11 - end.m ? ' two' : ''), null, { 'aria-hidden': 'true', css: '--from:' + (end.m + 1) + ';--all:' + (yrs ? t.y - end.y + 1 : span + 1) });
			if (!yrs && span > 11 - end.m && end.m > 1) cal.appendChild(el('b', 'tm-yr', String(end.y)));
			for (i = 0; i <= (yrs ? t.y - end.y : span); i++) { var a = !i, z = i === (yrs ? t.y - end.y : span), m = M[(end.m + i) % 12], l = el('div', 'tm-mo a-part' + (a ? ' then' : z ? ' now' : ''), yrs ? [el('span', '', a ? word(end) : z ? word(t) : 'all year'), el('b', '', String(end.y + i))] : [el('span', '', [m.charAt(0), el('span', 'only-wide', m.slice(1))]), a ? el('b', '', String(end.d)) : z ? el('b', '', String(t.d)) : el('span', 'nil')]); list.push(l); cal.appendChild(l); }
			box.appendChild(cal); box.appendChild(el('div', 'tm-cap', [el('span', '', [el('b', '', 'Matured'), el('span', 'only-wide', ' ' + end.y)]), el('span', '', D.months_since + (D.months_since === 1 ? ' month ago' : ' months ago')), el('b', '', 'Today')]));
			var since = D.matures + ' was its day. ' + D.months_since + (D.months_since === 1 ? ' month has' : ' months have') + ' passed since.';
			says.end = since; says.out = (D.kept_out ? D.value + ' is ' + 'not counted. ' + D.kept_out : D.value + ' at maturity.'); says.where = 'Nobody has said where the ' + D.value + ' went. Once it is said, this record can close.'; says.whose = whose() + (D.details_not_on_record.indexOf('Nominee') < 0 ? '' : ' No nominee is on record.');
			box.appendChild(hit('out', 'left:0;top:0;height:154px;width:' + (asked ? 'var(--cw)' : '100%'), scheme + ', ' + D.value + ', kept out of the totals')); box.appendChild(hit('end', 'left:0;right:0;bottom:0;top:' + (BASE + 6) + 'px;width:100%', 'Matured ' + D.matures + ', ' + D.months_since + ' months ago'));
			var strip = [{ l: 'Matured', v: D.matures, s: D.months_since + (D.months_since === 1 ? ' month ago' : ' months ago'), f: 'end', small: 1, dup: 1 }]; if (D.kept_out) strip.push({ l: 'In the totals', v: 'Not counted', s: 'it matured before today', f: 'out', small: 1 });
			if (asked) strip.push({ l: 'Where it went', v: 'Not said yet', s: D.asks[0][1].replace('Then this', 'say it and this'), f: 'where', small: 1, dup: 1 }); strip.push({ l: 'Whose', v: D.whose, s: D.details_not_on_record.indexOf('Nominee') < 0 ? '' : 'no nominee on record', f: 'whose', small: 1 });
			return {
				node: box, says: says, strip: strip, rest: 'It matured ' + D.months_since + (D.months_since === 1 ? ' month ago.' : ' months ago.') + (asked ? ' Nobody has said where the money went.' : ''),
				lift: function (key) {
					if (key === 'where' && answer) says.where = answer + '. Finish it in the chat, and this record can close.';
					cert.style.setProperty('--y', key === 'out' || key === 'whose' ? '-5px' : '0px'); cert.classList.toggle('on', key === 'out'); out.classList.toggle('is', key === 'out'); place.classList.toggle('on', key === 'where'); way.classList.toggle('on', key === 'where');
					list.forEach(function (l, j) { l.style.setProperty('--y', key === 'end' && !j ? '-4px' : '0px'); l.classList.toggle('on', key === 'end' && !j); }); stamp.classList.toggle('is', key === 'end');
					if (key === 'end') flick(0, 26);
				},
				play: function () {
					K.play(cert, [{ clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(-8px)' }], 340); K.play(stamp, [{ transform: 'rotate(-14deg) scale(1.7)', opacity: 0 }, { transform: 'rotate(-5deg) scale(0.95)', opacity: 1, offset: 0.7 }, { transform: 'rotate(-5deg)', opacity: 1 }], 300, { delay: 300 });
					K.play(way, [{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0)' }], 260, { delay: 560 }); flick(200, 24);
				}
			};
			function flick(wait, step) { list.forEach(function (l, j) { if (j) K.play(l, [{ transform: 'none' }, { transform: 'perspective(400px) rotateX(-80deg)', offset: 0.35 }, { transform: 'none' }], 320, { fill: 'none', delay: wait + j * step }); }); }
		}
	});
})();
