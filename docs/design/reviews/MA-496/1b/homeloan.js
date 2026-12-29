/* MA-496, option 1b: a loan with one balance on record, a payoff month and little else. Its island is the flat it is building. The stone is
   what has been drawn; the block of air round it is the rest of what was sanctioned. One link is half a year; the last is a lock. */
(function () {
	'use strict';
	var D = K.data, el = I.el, sv = I.sv, H = I.host, scene = H('scene'), pic = H('pic'), TONE = I.tone(D.over.split(' · ')[0]), RUPEE = D.value.in === 'INR';
	var st = {}, ev = {}, pick = null, S = null, slide = null; D.stats.rows.forEach(function (r) { st[r.id] = r; }); D.events.rows.forEach(function (e) { ev[e.id] = e; });
	function num(s) { return s ? +s.say.replace(/[^\d.]/g, '') : 0; }
	function money(n) { return (RUPEE ? '₹' : '£') + Math.round(n).toLocaleString(RUPEE ? 'en-IN' : 'en-GB'); }
	var LEFT = D.value.n, WHOLE = num(st.sanctioned) || null, PAY = num(st.payment), ONLY = !!st.rate && /interest only/.test(st.rate.note);
	/* the half years from today to the payoff month; the month itself is the lock's */
	var T0 = I.count(K.all.debts.schedule[0].month), END = st.ends && /^\w{3} \d{4}$/.test(st.ends.say) ? +st.ends.say.slice(4) * 12 + I.MONTHS.indexOf(st.ends.say.slice(0, 3)) + 1 : null;
	function mon(c) { return I.MONTHS[(c - 1) % 12]; } function yr(c) { return Math.floor((c - 1) / 12); }
	var halves = []; if (END) for (var m = T0 + 1; m < END; m += 6) { var z = Math.min(m + 5, END - 1); halves.push({ from: m, to: z, n: z - m + 1, year: yr(z), say: mon(m) + ' to ' + mon(z) + ' ' + yr(z) }); }
	var N = halves.length, LOCK = N, all = K.all.debts.debts, me = all.filter(function (d) { return d.name === D.title; })[0] || { id: 'x', kind: D.over.split(' · ')[0], name: D.title }, thing = /under construction/.test(D.sub) ? 'scaffold' : I.things(all.indexOf(me) < 0 ? [me] : all)[me.id];

	/* the padlock: 40 by 48, its bow through the island's ring at 0,4 */
	function padlock(s) {
		var bow = sv('path', { 'class': 'bow', d: 'M-10 25V11a10 10 0 0 1 20 0V22' }), g = sv('svg', { 'class': 'h-lock i-k ' + TONE, viewBox: '-20 0 40 52', width: 40 * s, height: 52 * s, 'aria-hidden': 'true' }); g.bow = bow;
		[bow, sv('rect', { 'class': 'rim', x: -18, y: 20, width: 36, height: 28, rx: 6 }), sv('rect', { 'class': 'i1', x: -15.5, y: 22.5, width: 31, height: 23, rx: 4 }), sv('path', { 'class': 'i0', d: 'M8 22.500h3.500q4 0 4 4v15q0 4 -4 4h-3.500Z' }), sv('path', { 'class': 'i2', d: 'M-15.500 30v-3.500q0 -4 4 -4h17v3h-15q-3 0 -3 4.500Z' }), sv('path', { 'class': 'i4', d: 'M-3 41l1.400 -6a4 4 0 1 1 3.200 0l1.400 6Z' })].forEach(function (n) { g.appendChild(n); });
		return g;
	}
	/* a slip of paper whose area is the interest */
	function slip(a, i) {
		var h = Math.sqrt(a * 1.55), w = a / h, d = 'M0 0H' + w + 'V' + h, k = Math.max(2, Math.round(w / 5)), s = sv('svg', { 'class': 'slip i-k ' + TONE, width: w, height: h + 2, 'aria-hidden': 'true' }), j;
		for (j = 1; j <= k * 2; j++) d += 'L' + (w - w * j / (k * 2)).toFixed(2) + ' ' + (h + (j % 2 ? -2.4 : 0)).toFixed(2); s.appendChild(sv('path', { 'class': 'pp', d: d + 'Z' }));
		if (w > 13) { s.appendChild(sv('path', { 'class': 'tx', d: 'M' + w * 0.22 + ' ' + h * 0.2 + 'h' + w * 0.34 + 'M' + w * 0.22 + ' ' + h * 0.4 + 'h' + w * 0.56 + 'M' + w * 0.22 + ' ' + h * 0.58 + 'h' + w * 0.56 })); s.appendChild(sv('path', { 'class': 'ok', d: 'M' + w * 0.24 + ' ' + h * 0.44 + 'l' + w * 0.2 + ' ' + w * 0.22 + 'l' + w * 0.34 + ' ' + -w * 0.42 })); }
		s.style.transform = 'rotate(' + [-3, 2, -1.5, 3, -2, 1.5][i % 6] + 'deg)'; return s;
	}

	/* ---- the picture ---- */
	function draw() {
		var wide = K.$('.m-top').offsetWidth >= 940, W = pic.offsetWidth, o0 = wide ? 0 : Math.max(0, Math.round((W - 460) / 2)), hid = I.hidden, whole = hid ? null : WHOLE; S = { wide: wide }; I.empty(scene); scene.className = 'm-scene' + (wide ? ' wide' : ''); scene.appendChild(I.night(W, 500, wide ? 44 : 24, wide ? 92 : 66));
		var h = wide ? Math.max(Math.ceil(28 + 268 / 224 * 225 + 41 + (WHOLE && !hid ? I.size(LEFT, 306 * 306 / I.RATIO / WHOLE)[1] : 190 / I.RATIO) + 98 + (N ? Math.max(60, Math.min(118, N * 30)) : 24)) + 14, Math.ceil(K.$('.m-rest').lastElementChild.getBoundingClientRect().bottom - K.$('.m-head').getBoundingClientRect().top) + 16) : 0, base, cx = wide ? W * 0.57 : W - 92 - o0, iw = wide ? 262 : 150, top = wide ? 26 : 12;
		var w0 = whole ? (wide ? 306 : 206) : (wide ? 190 : 138), h0 = w0 / I.RATIO, scale = w0 * h0 / (whole || LEFT), a = I.size(LEFT, scale), hook = top + iw / 224 * 225, ls = wide ? 1.02 : 0.66, lockH = 46 * ls;
		/* on a phone the scene is as tall as its parts and no taller */
		if (!wide) h = Math.round(hook - 6 + (N ? lockH + Math.max(54, Math.min(76, N * 13)) : 24) + a[1] + 102); base = h - (wide ? 112 : 102); var stoneTop = base - a[1], p = N ? (stoneTop - hook + 6 - lockH) / N : 0; scene.style.height = h + 'px';
		/* a short chain keeps its links the size of links: the island comes down to them */
		if (N && p > (wide ? 34 : 26)) { p = wide ? 34 : 26; hook = stoneTop + 6 - lockH - N * p; }
		S.p = p; S.cx = cx; S.base = base; S.stoneTop = stoneTop; scene.style.setProperty('--rise', (wide ? -18 : -14) + 'px');
		(wide ? [[0.03, 0.05, 0, 170], [0.8, 0.13, 1, 150], [0.72, 0.43, 0, 190], [-0.08, 0.66, 1, 150]] : [[-0.08, 0.02, 0, 130], [0.02, 0.3, 1, 86], [0.84, 0.5, 2, 90]]).forEach(function (c) { var k = I.cloud(c[2], c[3]); k.style.left = c[0] * W + 'px'; k.style.top = c[1] * h + 'px'; scene.appendChild(k); });
		[[base - (wide ? 44 : 38), 'a', 1], [base + 10, 'b', -0.6]].forEach(function (l) { var g = I.land(W, h - l[0], l[1], l[2]); g.style.top = l[0] - 8 + 'px'; scene.appendChild(g); });
		/* what was sanctioned and is not drawn yet: a block of air with the same depth as the stone */
		var gx = wide ? cx - w0 / 2 : W - 20 - w0 - o0;
		if (whole) {
			var d = 14, e = 8, hat = '', q = 13; for (var x = q; x < w0 + h0; x += q) hat += 'M' + Math.min(x, w0) + ' ' + Math.max(0, x - w0) + 'L' + Math.max(0, x - h0) + ' ' + Math.min(x, h0);
			S.ghost = sv('svg', { 'class': 'h-ghost i-k ' + TONE, width: w0, height: h0, 'aria-hidden': 'true' }, [sv('rect', { 'class': 'fr', width: w0, height: h0 }), sv('path', { 'class': 'up', d: 'M0 0l' + d + ' ' + -e + 'H' + (w0 + d) + 'V' + (h0 - e) + 'L' + w0 + ' ' + h0 + 'V0Z' }), sv('path', { 'class': 'ht', d: hat }), sv('path', { 'class': 'ed', d: 'M0 ' + h0 + 'V0H' + w0 + 'V' + h0 + 'M0 0l' + d + ' ' + -e + 'H' + (w0 + d) + 'V' + (h0 - e) + 'L' + w0 + ' ' + h0 + 'M' + w0 + ' 0l' + d + ' ' + -e })]);
			S.ghost.style.left = gx + 'px'; S.ghost.style.top = base - h0 + 'px'; scene.appendChild(S.ghost);
		} else S.ghost = null;
		scene.appendChild(el('i', 'm-shade', null, { css: 'left:' + (cx - a[0] * 0.6) + 'px;top:' + (base - 7) + 'px;width:' + a[0] * 1.26 + 'px' }));
		S.st = I.stone({ left: hid ? 1 : LEFT, scale: hid ? a[0] * a[1] : scale, tone: TONE }); S.st.style.left = cx - a[0] / 2 + 'px'; S.st.style.top = stoneTop + 'px'; scene.appendChild(S.st);
		/* the chain, its lock, the island */
		var ch = el('div', 'm-ch', null, { css: 'left:' + cx + 'px;top:' + stoneTop + 'px' }); S.chain = I.chain(N, p, { wide: wide ? 0.98 : 1.02 }); ch.appendChild(S.chain); S.chain.style.zIndex = 1;
		var is = S.isle = I.isle(thing, { w: iw, tone: TONE, seed: 5 }); is.style.left = cx - is.hook[0] + 'px'; is.style.top = hook - is.hook[1] + 'px'; scene.appendChild(is); scene.appendChild(ch);
		S.lock = N ? padlock(ls) : null; if (S.lock) { S.lock.style.left = cx - 20 * ls + 'px'; S.lock.style.top = hook - 9 * ls + 'px'; scene.appendChild(S.lock); S.ly = hook - 9 * ls + 34 * ls; }
		S.plate = el('div', 'm-plate', null, { css: 'left:' + cx + 'px;top:' + (base - a[1] * 0.46) + 'px' }); scene.appendChild(S.plate);
		/* the links and the lock are one slider */
		if (N) {
			slide = el('div', 'm-links', null, { role: 'slider', tabindex: '0', 'aria-orientation': 'vertical', 'aria-label': 'The half years to the payoff', 'aria-valuemin': 0, 'aria-valuemax': N + 1, css: 'left:' + (cx - 34) + 'px;top:' + (hook - 8) + 'px;height:' + (stoneTop - hook + 8) + 'px' }); scene.appendChild(slide);
			var down = false, at = function (e) { var r = slide.getBoundingClientRect(), i = Math.max(0, Math.min(N, Math.floor((r.bottom - e.clientY) * (stoneTop - hook + 8) / r.height / p))); if (pick !== i) choose(i); };
			slide.addEventListener('pointerdown', function (e) { down = e.pointerType === 'mouse'; if (down) { try { slide.setPointerCapture(e.pointerId); } catch (x) { /* a made-up pointer */ } } }); slide.addEventListener('pointermove', function (e) { if (down) at(e); }); slide.addEventListener('pointerup', function (e) { at(e); down = false; }); slide.addEventListener('pointercancel', function () { down = false; });
			slide.addEventListener('keydown', function (e) { var s = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[e.key]; if (s) { e.preventDefault(); step(s); } else if (e.key === 'Home') { e.preventDefault(); choose(null); } else if (e.key === 'End') { e.preventDefault(); choose(LOCK); } });
		}
		/* the tags, each tied to its part */
		var lines = sv('svg', { 'class': 'm-ties', width: W, height: h, 'aria-hidden': 'true' }); scene.appendChild(lines);
		function tag(o) { var b = el(o.go ? 'button' : 'div', 'm-tag ' + (o.cls || ''), [el('b', '', o.a), el('span', '', o.b)], { css: (o.right != null ? 'right:' + o.right + 'px' : 'left:' + o.x + 'px') + ';top:' + o.y + 'px', go: o.go, type: o.go ? 'button' : null }); scene.appendChild(b); var bx = b.offsetLeft, bw = b.offsetWidth, l = bx + bw / 2 < o.to[0]; lines.appendChild(sv('path', { d: 'M' + (l ? bx + bw : bx) + ' ' + (o.y + 22) + 'L' + o.to[0] + ' ' + o.to[1] })); lines.appendChild(sv('circle', { cx: o.to[0], cy: o.to[1], r: 3 })); return b; }
		S.end = null; if (N) S.end = tag({ a: st.ends.say, b: st.ends.note, x: wide ? cx + 58 : 10 + o0, y: S.ly - 24, to: [cx + (wide ? 17 : -13) * ls, S.ly], go: function () { choose(LOCK); } });
		if (whole) { var gt = base - h0; tag({ a: money(WHOLE - LEFT) + (wide ? ' not drawn yet' : ''), b: (wide ? 'of ' + st.sanctioned.say + ' sanctioned' : 'not drawn yet'), x: wide ? 14 : 10 + o0, y: wide ? base - h0 * 0.42 : gt + 22, to: wide ? [gx + 24, base - h0 * 0.62] : [gx + 34, gt + 78], cls: 'h-tag' }); }
		if (ONLY && wide) tag({ a: 'Interest only', b: 'so the stone stays this size', right: 14, y: stoneTop - 66, to: [cx + a[0] / 2 - 6, stoneTop - 2], cls: 'h-tag' });
		/* the ground: a slip of paper for each half year's interest where that is known, a post where it is not */
		S.bits = []; var row = h - (wide ? 54 : 50), pad = wide ? 14 : 6, cw = N ? (W - pad * 2) / (N + 1.25) : 0, spans = {};
		if (N) halves.concat({ n: 1, year: yr(END), last: true, say: mon(END) + ' ' + yr(END) }).forEach(function (b, i) {
			var x = pad + cw * i, w = b.last ? cw * 1.25 : cw, art = ONLY && PAY ? slip(hid ? 420 : PAY * b.n * scale, i) : el('i', 'h-post i-k ' + TONE), btn = el('button', 'm-bit', el('span', 'bits', art), { type: 'button', 'data-half': i, 'aria-pressed': 'false', 'aria-label': I.plain(b.say + (ONLY && PAY ? ': ' + (b.n === 1 ? 'one payment' : b.n + ' payments') + ' of ' + money(PAY) + ', interest' : '')), css: 'left:' + x + 'px;width:' + w + 'px;top:' + (row - 48) + 'px;height:' + (h - row + 24) + 'px', go: function () { choose(pick === i ? null : i); } });
			S.bits.push(btn); scene.appendChild(btn); var key = b.last ? 'end' : b.year, sp = spans[key] = spans[key] || { x: x, w: 0, say: b.last ? b.say : String(b.year), is: [] }; sp.w = x + w - sp.x; sp.is.push(i);
		});
		S.years = Object.keys(spans).map(function (k) { var sp = spans[k], n = el('span', 'h-yr', sp.say, { 'aria-hidden': 'true', css: 'left:' + sp.x + 'px;width:' + sp.w + 'px;top:' + (row + 5) + 'px' }); n.is = sp.is; scene.appendChild(n); return n; });
		if (N) scene.appendChild(I.key([['kl', 'A link: half a year'], ONLY && PAY ? ['ks i-k ' + TONE, 'A slip: its interest'] : ['kb i-k ' + TONE, 'The stone: what is owed']]));
		var len = N * p, x0 = -len / 2 - (wide ? 20 : 14); S.links = S.chain.links; S.up = wide ? 14 : 8; S.lie = function (i) { return { x: x0 + (i + 0.5) * p, y: base + 2 - stoneTop + (i + 0.5) * p, r: 88 + (i % 3) * 3 }; }; S.lockTo = { x: x0 + len + (wide ? 22 : 14), y: base - 2 - S.ly, r: 78 };
		scene.setAttribute('role', 'group'); scene.setAttribute('aria-label', I.plain('An island in the sky with ' + (thing === 'scaffold' ? 'a block of flats still in scaffolding' : 'a block of flats') + (N ? ', held by a chain of ' + N + ' links, one for each half year, and a lock that opens in ' + st.ends.say : '') + '. The stone is ' + D.value.say + (WHOLE ? '; the block of air round it is the ' + money(WHOLE - LEFT) + ' of ' + st.sanctioned.say + ' not drawn yet.' : '.')));
		H('read').style.top = wide ? hook - 74 + 'px' : ''; read(); mark();
	}

	/* ---- a half year picked, or the lock ---- */
	function step(d) { var v = pick == null ? (d > 0 ? 0 : null) : pick + d; if (v === null || v > LOCK) return; choose(v < 0 ? null : v); }
	function choose(i) { K.stop(); pick = i; mark(true); read(); }
	function mark(play) {
		var free = !!N && pick === LOCK; scene.classList.toggle('free', free); I.loose(S, free, play);
		S.links.forEach(function (g, i) { g.classList.toggle('on', pick === i); g.classList.toggle('gone', pick != null && !free && i < pick); }); if (S.lock) S.lock.classList.toggle('open', free);
		if (S.ghost) S.ghost.classList.toggle('h-off', !!free); S.st.level(free ? 0 : I.hidden ? 1 : LEFT);
		S.bits.forEach(function (b, i) { b.setAttribute('aria-pressed', i === pick); var s = K.$('.slip', b); if (s) s.classList.toggle('paid', pick != null && i <= pick); }); S.years.forEach(function (n) { n.classList.toggle('on', n.is.indexOf(pick) >= 0); });
		S.plate.classList.toggle('done', !!free); S.plate.className = 'm-plate' + (free ? ' done i-k ' + TONE : ''); I.empty(S.plate); (free ? [el('b', '', 'Free'), el('span', '', 'in ' + st.ends.say)] : [el('b', '', D.value.say), el('span', '', pick == null ? 'left to pay today' : 'still left in ' + mon(halves[pick].to) + ' ' + yr(halves[pick].to))]).forEach(function (n) { S.plate.appendChild(n); });
		if (S.end) S.end.classList.toggle('on', !!free); if (slide && N) { slide.setAttribute('aria-valuenow', pick == null ? 0 : pick + 1); slide.setAttribute('aria-valuetext', I.plain(tell(pick).join('. '))); }
	}
	function tell(i) {
		if (!N) return ['One stone, no chain', 'There is no end date on record. A link is added for each half year once there is one.'];
		if (i == null) { var nx = ev.next; return nx ? [nx.say + ' goes out on ' + nx.title.replace(/^Next: /, ''), (/autopay/.test(nx.note) ? 'On autopay. ' : '') + (ONLY ? 'It is all interest, so the loan stays at ' + D.value.say + ' until ' + st.ends.say + '.' : 'The loan is ' + D.value.say + ' until the next balance is on record.')] : ['Free of this in ' + st.ends.say, 'No payment before then is on record. The loan is ' + D.value.say + ' today.']; }
		if (i === LOCK) return ['Free of this in ' + st.ends.say, 'All ' + D.value.say + ' is cleared at once' + (PAY ? ', and the ' + st.payment.say + ' a month stops.' : '.') + ' This is ' + (st.ends.note || 'the planned payoff') + '.'];
		var b = halves[i]; return [b.say, (PAY ? b.n + ' payments of ' + st.payment.say + (ONLY ? ', all of it interest.' : '.') : 'No monthly payment on record.') + ' The stone is still ' + D.value.say + '.'];
	}
	function read() {
		var t = tell(pick), r = I.empty(H('read')), go = function (d, label, key) { return el('button', 'i-icb', I.icon(d < 0 ? 'left' : 'right'), { type: 'button', 'aria-label': label, 'data-step': key, go: function () { step(d); } }); }, prev = go(-1, 'The half year before', 'prev'), next = go(1, 'The half year after', 'next'); prev.disabled = pick == null; next.disabled = pick === LOCK; if (!N) prev.hidden = next.hidden = true;
		r.appendChild(el('div', 'rh', [el('b', 'mp-hl', t[0]), el('span', 'st', [prev, next])])); r.appendChild(el('p', 'mp-foot', t[1]));
		if (document.activeElement === document.body && read.key) { var b = K.$('[data-step="' + read.key + '"]', r); if (b && b.disabled) b = b === next ? prev : next; if (b) b.focus({ preventScroll: true }); }
	}
	H('read').addEventListener('click', function (e) { var b = e.target.closest('button'); read.key = b && b.dataset.step; }, true);

	function event(r) { return I.event({ mark: { next: 'calendar', payoff: 'flag' }[r.id] || 'done', title: r.title, note: r.note, say: r.say, tag: r.next ? 'Next' : null }); }
	function show() {
		H('over').textContent = I.dots(D.over + (K.device === 'phone' ? '' : ' · ' + D.sub.split(' · ')[0])); H('title').textContent = I.dots(D.title); I.put(H('value'), D.value.say); var vn = I.empty(H('vnote')); vn.appendChild(el('span', '', D.valueNote)); if (D.alt) vn.appendChild(el('span', 'h-alt', D.alt.say)); /* its first sentence is the figure, the rate and the payment again, and they stand beside it */ var ln = D.line.indexOf(D.value.say) === 0 && D.line.indexOf('. ') > 0 ? D.line.replace(/^.*?[a-z]\. /, '') : D.line === D.value.say + ' ' + D.valueNote + '.' ? '' : D.line; I.put(H('line'), ln); H('line').hidden = !ln;
		var c = I.empty(H('chips')); D.chips.filter(function (x) { return !D.stats.rows.some(function (r) { return x.text === r.label + ' ' + r.say; }); }).forEach(function (x) { c.appendChild(el('span', 'mp-chip mp-' + x.tone, [I.icon(x.tone === 'pause' ? 'info' : 'calendar', 's'), x.text])); });
		H('stitle').textContent = D.stats.title; I.empty(H('stats')).appendChild(I.stats(D.stats.rows)); H('aside').textContent = D.events.aside;
		var e = I.empty(H('events')); D.events.rows.forEach(function (r) { e.appendChild(event(r)); }); I.empty(H('details')).appendChild(I.details(D, { events: { n: D.events.rows.length, go: function () { I.sheet('Events', [el('div', 'i-rows', D.events.rows.map(event))]); } } })); K.$('[aria-labelledby="m-e"]').hidden = I.low(); if (I.low()) K.$('.m-head > div:nth-child(2)').appendChild(H('chips')); draw();
	}
	H('one').textContent = D.one_balance.title; H('one').addEventListener('click', function () {
		I.sheet(D.one_balance.title, [el('p', 'mp-sub', D.line), el('p', 'mp-sub', 'So the picture starts today and claims no past. ' + D.one_balance.text), WHOLE ? el('p', 'mp-sub', 'The stone is the ' + D.value.say + ' drawn so far. The block of air round it is the ' + money(WHOLE - LEFT) + ' of ' + st.sanctioned.say + ' not drawn yet. Both are on one scale, and so are the slips of paper.') : null, el('p', 'mp-sub', 'The chain has one link for each half year and a lock for the month it is all cleared.')]);
	});
	/* the arrival: the stone comes up into its block of air, the links are paid out, the island lifts and the lock snaps shut */
	function arrive() {
		K.play(K.$('.mass', S.st), [{ transform: 'translateY(' + S.st.h + 'px)' }, { transform: 'none' }], 460, { easing: K.ease.smooth }); if (S.ghost) K.play(S.ghost, [{ opacity: 0 }, { opacity: 1 }], 260);
		var len = N * S.p, ease = 'cubic-bezier(0.3, 0.2, 0.25, 1.06)'; K.play(S.isle, [{ transform: 'translateY(' + len * 0.8 + 'px)' }, { transform: 'none' }], 760, { easing: ease });
		S.chain.links.forEach(function (g, i) { K.play(g, [{ opacity: 0, transform: 'translateY(' + S.p * 0.8 + 'px) scale(0.5)' }, { opacity: 1, transform: 'none' }], 240, { delay: 160 + i * 70 }); });
		if (S.lock) { K.play(S.lock, [{ transform: 'translateY(' + len * 0.8 + 'px)' }, { transform: 'none' }], 760, { easing: ease }); K.play(S.lock.bow, [{ transform: 'translateY(-4px) rotate(52deg)' }, { transform: 'none' }], 160, { delay: 700, easing: K.ease.snappy }); }
		S.bits.forEach(function (b, i) { K.play(K.$('.bits', b), [{ opacity: 0, transform: 'translateY(-16px)' }, { opacity: 1, transform: 'none' }], 260, { delay: 280 + i * 45 }); });
	}
	K.$$('.i-field', K.$('.m-top')).forEach(function (n) { n.classList.remove('k-c5'); n.classList.add(TONE); });
	I.eye(show); show(); I.ready(function () { K.stop(); draw(); arrive(); });
	var w = pic.offsetWidth; new ResizeObserver(function () { if (Math.abs(pic.offsetWidth - w) > 1) { w = pic.offsetWidth; K.stop(); draw(); } }).observe(pic);
	K.onPlay(function () { I.shutNow(); pick = null; mark(); read(); K.scroller.scrollTop = 0; arrive(); });
	/* what the switch between the looks carries to the other one */
	function stamp(c) { return yr(c) + ('0' + ((c - 1) % 12 + 1)).slice(-2); }
	if (window.LOOK) LOOK.page({ get: function () { return pick == null ? '' : stamp(pick === LOCK ? END : halves[pick].to); }, set: function (m) { var c = +m.slice(0, 4) * 12 + +m.slice(4), i = halves.findIndex(function (b) { return c >= b.from && c <= b.to; }); if (N && c >= END) i = LOCK; if (i >= 0) { pick = i; mark(); read(); } }, parts: function () { return { sum: [H('value')] }; } });
})();
