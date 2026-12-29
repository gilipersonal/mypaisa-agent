/* MA-496, option 1b: the mortgage's own page. One island close up. Its chain is one link a year still to pay; what each paid year took off
   the loan lies on the ground in front, on the stone's own scale. */
(function () {
	'use strict';
	var D = K.data, W1 = D.worked_out_here, el = I.el, H = I.host, scene = H('scene'), pic = H('pic'), TONE = 'k-c2', BORROWED = W1.by_year.reduce(function (s, b) { return s + b.off_the_loan; }, D.value.n);
	var left = {}, count = {}; D.balance_as_paid.concat(D.ahead_from_the_schedule).forEach(function (m) { left[m.month.slice(0, 4)] = m.left; }); D.ahead_from_the_schedule.forEach(function (m) { var y = m.month.slice(0, 4); count[y] = (count[y] || 0) + 1; });
	var past = W1.by_year, first = past[0].year, now = past[past.length - 1].year, last = +D.ahead_from_the_schedule[D.ahead_from_the_schedule.length - 1].month.slice(0, 4), future = []; for (var y = now + 1; y <= last; y++) future.push(y);
	var plan = {}, below = D.stats.rows.filter(function (r) { return r.id === 'below'; })[0], ev = {}, pick = now, S = null, slide = null; D.original_plan.forEach(function (m) { plan[m.month] = m.left; }); D.events.rows.forEach(function (e) { ev[e.id] = e; });
	var over = +ev.overpaid.say.replace(/[^\d]/g, ''), overYear = +ev.overpaid.title.match(/\d{4}/)[0], planNow = plan['2026-12'], fixedYear = +ev.fixed.title.match(/\d{4}/)[0];
	function money(n) { return K.pounds(n); }

	/* ---- the picture ---- */
	function draw() {
		var wide = K.$('.m-top').offsetWidth >= 940, W = pic.offsetWidth, o0 = wide ? 0 : Math.max(0, Math.round((W - 460) / 2)), hid = I.hidden; S = { wide: wide }; I.empty(scene); scene.classList.toggle('wide', wide); scene.appendChild(I.night(W, 500, wide ? 40 : 28, wide ? 96 : 60));
		var w0 = wide ? 272 : 196, h0 = w0 / I.RATIO, scale = w0 * h0 / BORROWED, iw = wide ? 292 : 206, h = wide ? Math.max(620, Math.ceil(K.$('.m-rest').lastElementChild.getBoundingClientRect().bottom - K.$('.m-head').getBoundingClientRect().top) + 16) : 478, cx = wide ? W * 0.55 : W - 112 - o0, base = h - (wide ? 108 : 100), row = h - (wide ? 54 : 50), n = future.length;
		var hold = hid ? 1 : D.value.n / BORROWED, top = wide ? 22 : 16, hook = top + iw / 224 * 188, p = (base - h0 * hold - 4 - hook) / n; scene.style.height = h + 'px'; S.h0 = h0;
		(wide ? [[0.02, 0.05, 0, 170], [0.8, 0.2, 1, 150], [0.66, 0.42, 0, 210], [-0.06, 0.63, 1, 150]] : [[-0.05, 0.03, 0, 130], [0.02, 0.36, 1, 90], [0.82, 0.5, 2, 90]]).forEach(function (c) { var k = I.cloud(c[2], c[3]); k.style.left = c[0] * W + 'px'; k.style.top = c[1] * h + 'px'; scene.appendChild(k); });
		[[base - (wide ? 40 : 34), 'a', 1], [base + 10, 'b', -0.6]].forEach(function (l) { var g = I.land(W, h - l[0], l[1], l[2]); g.style.top = l[0] - 8 + 'px'; scene.appendChild(g); });
		scene.appendChild(el('i', 'm-shade', null, { css: 'left:' + (cx - w0 * 0.58) + 'px;top:' + (base - 7) + 'px;width:' + w0 * 1.22 + 'px' }));
		/* the stone, the slice a paid year took, and the line where the first plan would have left it */
		var st = S.st = I.stone({ left: hid ? 1 : D.value.n, of: hid ? null : BORROWED, scale: hid ? w0 * h0 : scale, tone: TONE, rough: 2.4 }); st.style.left = cx - w0 / 2 + 'px'; st.style.top = base - h0 + 'px'; scene.appendChild(st);
		S.slice = el('i', 'm-slice i-k ' + TONE, null, { css: 'left:' + (cx - w0 / 2) + 'px;top:' + (base - h0) + 'px;width:' + w0 + 'px' }); scene.appendChild(S.slice);
		if (!hid) scene.appendChild(el('i', 'm-plan', null, { css: 'left:' + (cx - w0 / 2 - 8) + 'px;width:' + (w0 + 16) + 'px;top:' + (base - h0 * planNow / BORROWED - 1) + 'px' }));
		S.plate = el('div', 'm-plate', null, { css: 'left:' + cx + 'px;top:' + (base - h0 * 0.36) + 'px' }); scene.appendChild(S.plate);
		/* the chain and the island */
		var ch = el('div', 'm-ch', null, { css: 'left:' + cx + 'px;top:' + (base - h0 * hold) + 'px' }); S.chain = I.chain(n, p, { wide: wide ? 1.5 : 1.35 }); ch.appendChild(S.chain); scene.appendChild(ch);
		var is = S.isle = I.isle('house', { w: iw, tone: TONE, seed: 8 }); is.style.left = cx - is.hook[0] + 'px'; is.style.top = base - h0 * hold - n * p - is.hook[1] + 'px'; scene.appendChild(is);
		/* the links are a slider: a press picks the nearest year, the arrow keys go through all of them */
		slide = el('div', 'm-links', null, { role: 'slider', tabindex: '0', 'aria-orientation': 'vertical', 'aria-label': 'The years of the mortgage', 'aria-valuemin': first, 'aria-valuemax': last, css: 'left:' + (cx - 34) + 'px;top:' + (base - h0 * hold - n * p) + 'px;height:' + n * p + 'px' }); scene.appendChild(slide);
		var down = false, at = function (e) { var r = slide.getBoundingClientRect(), i = Math.max(0, Math.min(n - 1, Math.floor((r.bottom - e.clientY) / r.height * n))); if (pick !== future[i]) choose(future[i]); };
		slide.addEventListener('pointerdown', function (e) { down = e.pointerType === 'mouse'; if (down) slide.setPointerCapture(e.pointerId); }); slide.addEventListener('pointermove', function (e) { if (down) at(e); }); slide.addEventListener('pointerup', function (e) { if (!down) at(e); else at(e); down = false; }); slide.addEventListener('pointercancel', function () { down = false; });
		slide.addEventListener('keydown', function (e) { var d = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); step(d); } else if (e.key === 'Home') { e.preventDefault(); choose(first); } else if (e.key === 'End') { e.preventDefault(); choose(last); } });
		/* the tags, each tied to its part */
		var linkY = function (yr) { return base - h0 * hold - (yr - now - 0.5) * p; }, lines = I.sv('svg', { 'class': 'm-ties', width: W, height: h, 'aria-hidden': 'true' }); scene.appendChild(lines);
		function tag(o) { var b = el(o.go ? 'button' : 'div', 'm-tag ' + (o.cls || ''), [el('b', '', o.a), el('span', '', o.b)], { css: (o.right != null ? 'right:' + o.right + 'px' : 'left:' + o.x + 'px') + ';top:' + o.y + 'px', go: o.go, type: o.go ? 'button' : null }); scene.appendChild(b); var bx = b.offsetLeft, bw = b.offsetWidth, fromLeft = bx + bw / 2 < o.to[0]; lines.appendChild(I.sv('path', { d: 'M' + (fromLeft ? bx + bw : bx) + ' ' + (o.y + 22) + 'L' + o.to[0] + ' ' + o.to[1] })); lines.appendChild(I.sv('circle', { cx: o.to[0], cy: o.to[1], r: 3 })); return b; }
		var gapY = base - h0 * (1 + hold) / 2, f = ev.fixed.title.split(' · ');
		if (wide) {
			S.end = tag({ a: 'Oct 2045', b: 'last payment', x: cx + 62, y: linkY(last) + 4, to: [cx + 9, linkY(last)], go: function () { choose(last); } });
			S.fix = tag({ a: f[0], b: f[1], x: cx + 62, y: linkY(fixedYear) - 58, to: [cx + 9, linkY(fixedYear)], go: function () { choose(fixedYear); }, cls: 'h-tag' });
			if (!hid) { tag({ a: W1.repaid_so_far + ' gone', b: 'of ' + W1.borrowed + ' borrowed', x: 14, y: gapY + 26, to: [cx - w0 / 2 + 16, gapY], go: function () { all(); }, cls: 'h-tag' }); tag({ a: below.say + ' more', b: 'on the first plan', x: W - 14 - 122, y: base - h0 * planNow / BORROWED + 20, to: [cx + w0 / 2 + 8, base - h0 * planNow / BORROWED], cls: 'pl h-tag' }); }
		} else {
			S.end = tag({ a: 'Oct 2045', b: 'last payment', x: 10 + o0, y: gapY - 122, to: [cx - 8, linkY(last)], go: function () { choose(last); } });
			S.fix = tag({ a: f[0], b: f[1], x: 10 + o0, y: gapY - 70, to: [cx - 8, linkY(fixedYear)], go: function () { choose(fixedYear); }, cls: 'h-tag' });
			if (!hid) { tag({ a: W1.repaid_so_far + ' gone', b: 'of ' + W1.borrowed, x: 10 + o0, y: gapY - 18, to: [cx - w0 / 2 + 12, gapY], go: function () { all(); }, cls: 'h-tag' }); tag({ a: below.say + ' more', b: 'on the first plan', x: 10 + o0, y: gapY + 34, to: [cx - w0 / 2 - 6, base - h0 * planNow / BORROWED], cls: 'pl h-tag' }); }
		}
		/* what came off, year by year, broken from the stone and lying in front of it */
		var cw = (W - (wide ? 24 : 12)) / past.length; S.bits = {};
		past.forEach(function (b, i) {
			var x = (wide ? 12 : 6) + cw * i, own = b.year === overYear ? b.off_the_loan - over : b.off_the_loan, a = hid ? [w0 * 0.15, w0 * 0.15 / I.RATIO] : I.size(own, scale), c = b.year === overYear && !hid ? I.size(over, scale) : null, all2 = a[0] + (c ? c[0] - 2 : 0), box = el('span', 'bits', [chunk(a, i), c ? chunk(c, 9, true) : null], { css: 'width:' + all2 + 'px;height:' + Math.max(a[1], c ? c[1] : 0) + 'px' });
			var btn = el('button', 'm-bit', [box, el('span', 'yr', String(b.year))], { type: 'button', 'data-year': b.year, 'aria-pressed': 'false', 'aria-label': I.plain(b.year + ': ' + money(b.off_the_loan) + ' came off the loan'), css: 'left:' + x + 'px;width:' + cw + 'px;top:' + (row - 44) + 'px;height:' + (h - row + 16) + 'px', go: function () { choose(pick === b.year ? now : b.year); } }); S.bits[b.year] = btn; scene.appendChild(btn);
		});
		scene.appendChild(I.key([['kl', 'A link: a year to pay'], ['kb i-k ' + TONE, 'A piece: a year paid']]));
		S.links = S.chain.links; S.up = 10; S.lie = function (i) { return { x: (i - (n - 1) / 2) * p, y: (i + 0.5) * p + h0 * hold + 3, r: 90 + (i % 3 - 1) * 5 }; };
		scene.setAttribute('role', 'group'); scene.setAttribute('aria-label', I.plain('A house on an island in the sky, held by a chain of ' + n + ' links, one for each year to ' + D.chips[1].text.replace('Ends ', '') + ', to a stone. ' + W1.repaid_so_far + ' of ' + W1.borrowed + ' has broken off the stone and lies in ' + past.length + ' pieces, one a year.'));
		H('read').style.top = wide ? hook - 58 + 'px' : ''; read(); mark();
	}
	/* a broken piece: its face is the amount, a corner knocked off and given back at the side */
	function chunk(a, i, chip) { var w = a[0], h = a[1], d = 5, s = I.sv('svg', { 'class': 'i-k ' + (chip ? 'k-c2 chip' : TONE), width: w + d, height: h + 3, viewBox: '0 -3 ' + (w + d) + ' ' + (h + 3), 'aria-hidden': 'true' }), k = h * 0.09 * (i % 2 ? 1 : -1); s.appendChild(I.sv('path', { 'class': 'i2', d: 'M0 ' + k + 'L' + w + ' ' + -k + 'l' + d + ' -3L' + d + ' ' + (k - 3) + 'Z' })); s.appendChild(I.sv('path', { 'class': 'i0', d: 'M' + w + ' ' + -k + 'l' + d + ' -3V' + (h - 3) + 'L' + w + ' ' + h + 'Z' })); s.appendChild(I.sv('path', { 'class': chip ? 'i3' : 'i1', d: 'M0 ' + k + 'L' + w + ' ' + -k + 'V' + h + 'H0Z' })); s.appendChild(I.sv('path', { 'class': chip ? 'l1' : 'lt', d: 'M' + w * 0.3 + ' ' + h * 0.4 + 'l' + w * 0.2 + ' -2M' + w * 0.55 + ' ' + h * 0.7 + 'l' + w * 0.18 + ' -2' })); return s; }

	/* ---- a year picked ---- */
	function step(d) { var v = pick + d; if (v >= first && v <= last) choose(v); }
	function choose(yr) { K.stop(); pick = yr; mark(true); read(); }
	function mark(play) {
		var hid = I.hidden, isPast = pick <= now, free = pick === last; Object.keys(S.bits).forEach(function (k) { S.bits[k].setAttribute('aria-pressed', +k === pick); });
		S.chain.links.forEach(function (g, i) { g.classList.toggle('on', !free && now + 1 + i === pick); g.classList.toggle('gone', !free && !isPast && now + 1 + i < pick); }); scene.classList.toggle('free', free); I.loose(S, free, play);
		var l = isPast ? D.value.n : left[pick]; S.st.level(hid ? 1 : l);
		if (isPast && !hid) { var a = pick === first ? BORROWED : left[pick - 1], b = left[pick], y = S.h0 * (BORROWED - a) / BORROWED; S.slice.style.top = parseFloat(S.st.style.top) + y + 'px'; S.slice.style.height = Math.max(3, S.h0 * (a - b) / BORROWED) + 'px'; S.slice.classList.add('on'); } else S.slice.classList.remove('on');
		S.plate.className = 'm-plate' + (free ? ' done i-k ' + TONE : ''); I.empty(S.plate); (free ? [el('b', '', 'Free'), el('span', '', 'in Oct ' + last)] : [el('b', '', isPast ? D.value.say : money(l)), el('span', '', isPast ? 'left to pay today' : 'left after Dec ' + pick)]).forEach(function (n) { S.plate.appendChild(n); });
		if (S.fix) { S.fix.classList.toggle('on', pick === fixedYear); S.end.classList.toggle('on', pick === last); }
		slide.setAttribute('aria-valuenow', pick); slide.setAttribute('aria-valuetext', I.plain(tell(pick).join('. ')));
	}
	/* always a fact: what a paid year took off, or what a year to come takes off */
	function tell(yr) {
		if (yr <= now) { var b = past[yr - first], p = D.payments.years.filter(function (x) { return x.year === String(yr); })[0]; return [money(b.off_the_loan) + ' came off in ' + yr, p.said + (yr === now ? ' this year; ' : '; ') + money(b.interest) + ' of it was interest.' + (yr === overYear ? ' The pale piece is the ' + ev.overpaid.say + ' overpaid on ' + ev.overpaid.title.split(' · ')[1] + '.' : '')]; }
		if (yr === last) return ['The last ' + money(left[yr - 1]) + ' goes in ' + yr, count[yr] + ' payments, the last in Oct. Then the house is all yours.'];
		return [money(left[yr - 1] - left[yr]) + ' comes off in ' + yr, 'That leaves ' + money(left[yr]) + '.' + (yr === fixedYear ? ' The fixed rate ends on ' + ev.fixed.title.split(' · ')[1] + '; the rate after it is not known yet.' : yr > fixedYear ? ' Worked at 4.39%; the rate is not known yet.' : ' At the fixed 4.39%.')];
	}
	function read() {
		var t = tell(pick), r = I.empty(H('read')), prev = el('button', 'i-icb', I.icon('left'), { type: 'button', 'aria-label': 'The year before', go: function () { step(-1); } }), next = el('button', 'i-icb', I.icon('right'), { type: 'button', 'aria-label': 'The year after', 'data-year-next': '', go: function () { step(1); } }); prev.disabled = pick === first; next.disabled = pick === last;
		r.appendChild(el('div', 'rh', [el('b', 'mp-hl', t[0]), el('span', 'st', [prev, next])])); r.appendChild(el('p', 'mp-foot', t[1])); if (pick <= now) r.appendChild(el('button', 'm-see', ['See its payments', I.icon('right', 's')], { type: 'button', go: function () { all(null, pick); } }));
		var f = document.activeElement; if (f === document.body && read.key) { var b = K.$('[aria-label="' + read.key + '"]', r); if (b && !b.disabled) b.focus({ preventScroll: true }); }
	}
	H('read').addEventListener('click', function (e) { var b = e.target.closest('button'); read.key = b && b.getAttribute('aria-label'); }, true);

	/* ---- all of it: the events, then every payment by year ---- */
	function row(e) { var icons = { next: 'calendar', last: 'done', overpaid: 'overpaid', fixed: 'link', first: 'flag' }; return I.event({ mark: icons[e.id], title: e.title, note: e.note, say: e.say, tag: e.next ? 'Next' : null }); }
	function all(e, yr) {
		var P = D.payments, blocks = P.years.map(function (g) { return el('section', 'm-year', [el('h3', '', [el('span', '', g.year), el('span', 'mp-foot mp-ink2', g.said)]), el('div', 'i-lines', g.rows.map(function (r) { return el('div', 'i-line' + (r.what === 'Payment' ? '' : ' hot'), [el('span', '', r.on), el('span', 'mp-foot mp-ink2', r.what), el('b', '', r.say)]); }))], { id: 'm-y' + g.year }); });
		var go = el('div', 'm-jump', P.years.map(function (g) { return el('button', 'mp-chip mp-neutral', g.year, { type: 'button', 'aria-label': 'Go to ' + g.year, go: function () { jump(g.year, true); } }); }));
		var d = I.sheet('Events and payments', [el('div', 'i-rows', D.events.rows.map(row)), el('p', 'mp-foot mp-ink2', P.said + '. ' + W1.of_it_interest + ' of it was interest. Worked from ' + P.worked_from + '.'), go].concat(blocks), { sub: D.events.aside });
		function jump(y2, soft) { var b = K.$('.dl-b', d), t = K.$('#m-y' + y2, d); b.scrollTo({ top: b.scrollTop + t.getBoundingClientRect().top - b.getBoundingClientRect().top - 4, behavior: soft && !K.reduced() ? 'smooth' : 'auto' }); } if (yr) jump(yr);
	}

	function show() {
		H('over').textContent = I.dots(D.over + ' · ' + D.sub.split(' · ')[0]); H('title').textContent = I.dots(D.title); I.put(H('value'), D.value.say); H('vnote').textContent = D.valueNote; I.put(H('line'), D.line);
		var c = I.empty(H('chips')); D.chips.filter(function (x) { return !D.stats.rows.some(function (r) { return x.text === r.label + ' ' + r.say; }); }).forEach(function (x) { c.appendChild(el('span', 'mp-chip mp-' + x.tone, [I.icon(x.tone === 'add' ? 'done' : 'calendar', 's'), x.text])); });
		H('stitle').textContent = D.stats.title; I.empty(H('stats')).appendChild(I.stats(D.stats.rows)); var e = I.empty(H('events')); ['next', 'overpaid'].forEach(function (k) { e.appendChild(row(ev[k])); }); I.empty(H('details')).appendChild(I.details(D)); draw();
	}
	H('all').appendChild(document.createTextNode('All events and ' + D.events.aside.replace(' made', ''))); H('all').appendChild(I.icon('right', 's')); H('all').addEventListener('click', function () { all(); });
	H('how').addEventListener('click', function () { I.sheet('How these are worked out', [el('p', 'mp-sub', D.line), el('p', 'mp-sub', D.stats.note), el('p', 'mp-sub', 'The stone’s face, the pieces and the chip are drawn to one scale. The line just over the stone is where the first plan would have left it: ' + below.say + ' more.'), el('p', 'mp-sub', W1.paid_in_all + ' paid in all: ' + W1.repaid_so_far + ' came off the loan (' + W1.repaid_share + ') and ' + W1.of_it_interest + ' was interest.')]); });
	/* the arrival: the loan starts whole. Year by year a piece breaks off its top and drops to its own year, and the stone wears down to today; the island goes up on its chain */
	function arrive() {
		if (K.reduced()) return; if (!I.hidden) K.roll(H('value'), BORROWED, D.value.n, function (n) { return n === D.value.n ? D.value.say : money(n); }, 860);
		var links = S.chain.links, y = links.length * S.chain.pitch, st = S.st.getBoundingClientRect(), N = past.length, mass = K.$('.mass', S.st), step = 62; K.play(S.isle, [{ transform: 'translateY(' + y * 0.8 + 'px)' }, { transform: 'none' }], 700, { delay: 160, easing: 'cubic-bezier(0.25, 0.9, 0.35, 1.05)' }); links.forEach(function (g, i) { K.play(g, [{ opacity: 0, transform: 'translateY(' + S.chain.pitch + 'px) scale(0.3)' }, { opacity: 1, transform: 'none' }], 130, { delay: 150 + 420 * (1 - Math.pow(1 - i / links.length, 0.5)) }); });
		if (!I.hidden) K.play(mass, [{ transform: 'translateY(0)' }, { transform: mass.style.transform }], N * step + 120, { delay: 40, easing: 'steps(' + N + ', jump-end)' });
		Object.keys(S.bits).forEach(function (k, i) { var b = K.$('.bits', S.bits[k]), r = b.getBoundingClientRect(), x = st.left + st.width * (0.12 + 0.72 * i / N) - r.left, dy = st.top - r.top; K.play(b, [{ transform: 'translate(' + x + 'px,' + dy + 'px)', easing: 'cubic-bezier(0.2, 0.7, 0.5, 1)' }, { transform: 'translate(' + x * 0.72 + 'px,' + (dy - 22) + 'px) rotate(' + (x > 0 ? -14 : 14) + 'deg)', offset: 0.3, easing: I.G }, { transform: 'translate(0,0) rotate(0deg)', offset: 0.8, easing: 'cubic-bezier(0.2, 0.7, 0.6, 1)' }, { transform: 'translate(0,-5px)', offset: 0.9, easing: 'cubic-bezier(0.5, 0, 0.9, 0.6)' }, { transform: 'none' }], 520, { delay: 40 + i * step, easing: 'linear' }); });
	}
	I.eye(show); show(); I.ready(function () { K.stop(); draw(); arrive(); });
	var w = pic.offsetWidth; new ResizeObserver(function () { if (Math.abs(pic.offsetWidth - w) > 1) { w = pic.offsetWidth; K.stop(); draw(); } }).observe(pic);
	K.onPlay(function () { I.shutNow(); pick = now; mark(); read(); K.scroller.scrollTop = 0; arrive(); });
	/* what the switch between the looks carries to the other one */
	if (window.LOOK) LOOK.page({ get: function () { return pick === now ? '' : pick === last ? D.ahead_from_the_schedule[D.ahead_from_the_schedule.length - 1].month.replace('-', '') : pick + '12'; }, set: function (m) { var y = +m.slice(0, 4); if (y >= first && y <= last) { pick = y; mark(); read(); } }, parts: function () { return { sum: [H('value')] }; } });
})();
