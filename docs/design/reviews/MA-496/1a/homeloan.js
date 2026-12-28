/* MA-496, option 1a: a home loan with one balance on record. Nothing comes off it, so it is a high level plain; what is left is cleared in one
   month, so the plain ends in one cliff. The peak in outline over it is all the bank has sanctioned. Before today is mist: no line is claimed for it.
   #thin shows the page with a balance and a planned payoff month, and nothing else. */
(function () {
	'use strict';
	var D = K.data, el = P.el, sv = P.sv, NTH = 1, MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
	if (location.hash.indexOf('thin') > 0) { D = JSON.parse(JSON.stringify(D)); D.stats.rows = D.stats.rows.filter(function (r) { return r.id === 'ends'; }); D.events.rows = D.events.rows.filter(function (r) { return r.id === 'payoff'; }); D.events.aside = '1 event'; D.line = ''; D.chips = D.chips.slice(0, 1); }
	var st = {}; D.stats.rows.forEach(function (r) { st[r.id] = r; });
	function num(r) { return r ? +r.say.replace(/[^\d.]/g, '') : 0; }
	function when(s) { var p = s.split(' '); return +p[1] * 12 + MON.indexOf(p[0]); }
	function rupees(n) { return '₹' + Math.round(n).toLocaleString('en-IN'); }
	var owed = D.value.n, whole = num(st.sanctioned), cost = num(st.interest), today = P.month(K.all.debts.schedule[0].month), end = when(st.ends.say), N = end - today, EDGE = N, SHORE = N + 1;
	/* a point a month, all as high as today; the last stands at the foot of the cliff, a hair on so that it can be walked down */
	var t = [], v = [], i; for (i = 0; i <= N; i++) { t.push(today + i); v.push(owed); } t.push(end + 0.3); v.push(0);
	var land = null, R = null, stops = null, lamps = [], man = null, cut = null, btn = null, open = false, ghost = null, mist = null, top = null, told = 0, coming = false;
	function set(n, x) { P.words(P.empty(n), x); }
	function paidBy(j) { return cost * j / N; }
	function line(j) {
		if (j === 0) return D.line ? 'Interest only until possession, so nothing comes off yet. An estimate: the stages due by the end of 2026 are counted as drawn.' : 'One balance is on record, and the month you plan to clear it.';
		if (j === SHORE) return 'Cleared whole in ' + st.ends.say + ', the planned payoff. You’ll be free of this loan.';
		if (j === EDGE) return cost ? 'The edge: ' + N + ' payments of interest made, ' + rupees(cost) + ' in all. What is left is cleared this month.' : 'The edge: what is left is cleared this month.';
		return cost ? j + (j > 1 ? ' payments' : ' payment') + ' of interest by ' + P.sayMonth(t[j]) + ', ' + rupees(paidBy(j)) + ' in all. The loan is as high as today.' : P.sayMonth(t[j]) + ': as high as today. No payment is on record.';
	}
	function tell(j) { told = j; set(P.host('line'), line(j)); K.play(P.host('line'), [{ transform: 'translateY(5px)' }, { transform: 'none' }], 200); R.light(j === SHORE ? 'ends payoff' : j === EDGE ? 'interest ends' : j ? 'payment' : ''); stops.show(); }
	function here() { var x = parseFloat(man.style.transform.slice(10)), j = 0; while (j < SHORE && land.X(t[j + 1]) <= x + 0.6) j++; return j; }
	/* the lamps are lit by where the walker is, not by where they are going */
	function light() { var x = parseFloat(man.style.transform.slice(10)) + 0.6; lamps.forEach(function (q) { var on = q.x <= x; if (on !== q.on) { q.on = on; q.n.classList.toggle('on', on); } }); }

	P.draw(function () {
		R = P.record(D, 'c5', NTH); P.host('stats').hidden = D.stats.rows.length < 2; if (K.device === 'phone') set(K.$('p', P.host('plaque')), D.over); var big = !P.phone(), host = P.host('land'), W = host.clientWidth, low = big ? 0 : P.host('plaque').getBoundingClientRect().bottom - host.getBoundingClientRect().top;
		var full = whole > owed && !P.hidden, peak = big ? 272 : 164, flat = full ? peak * owed / whole : big ? 122 : 96, H = big ? 386 : Math.round(low + (full ? 58 : 72) + (full ? peak : flat) + 42), ax = big ? 292 : 84, sheet = { id: 'loan', d: 1, name: D.title, tone: 'c5', nth: NTH, end: end, v: v };
		lamps = []; open = false; cut = btn = ghost = mist = top = null;
		land = P.land({
			host: host, t: t, sheets: P.hidden ? P.even([sheet], 100) : [sheet], tall: flat, height: H, ground: 42, left: ax, shore: big ? W - 148 : W - 54, sun: big ? 58 : 34, at: 0, cut: t[0], label: 'Walk through the home loan, month by month', keep: [P.host('plaque'), P.host('back')],
			inside: function (svg, m) { if (full) outline(svg, m, ax, big); if (st.payment) posts(svg, m, big); },
			say: function (j) { return line(j) + (j === SHORE ? '' : ' ' + D.value.say + ' left.'); }, pill: function (j) { return j ? P.sayMonth(Math.floor(t[j])) : 'Today'; },
			move: function (j, done, n) {
				if (coming) { coming = false; K.stop(); } light(); if (P.hidden) set(R.fig, j === SHORE && done ? '₹0' : D.value.say); else R.fig.textContent = rupees(done ? v[j] : Math.min(owed, n));
				/* on the way the words name the month the walker is in, not the one they are going to */
				var c = done ? j : here(); if (D.alt) set(R.alt, c === SHORE ? '£0' : D.alt.say); R.note.textContent = c === 0 ? D.valueNote : c === SHORE ? 'left in ' + st.ends.say : 'still left in ' + P.sayMonth(t[c]);
				if (!done) K.$('.p-now', land.stage).textContent = c ? P.sayMonth(Math.floor(t[c])) : 'Today'; if (open) look(false); if (done) tell(j); else if (told !== j) { told = j; set(P.host('line'), line(j)); }
			},
			flags: [{ t: t[SHORE], v: P.hidden ? 100 : owed, pole: big ? 26 : 24, month: st.ends.say, names: [{ text: big ? 'Cleared whole' : 'Cleared', tone: 'c5', nth: NTH }], say: line(SHORE), go: function () { land.walk(SHORE, 800); } }]
		});
		man = K.$('.p-man', land.stage); light(); fog(ax, big);
		if (full) summit(ax, big);
		stops = P.stops(function () { return land; }, [{ i: 0 }, { i: EDGE }, { i: SHORE }]); P.empty(P.host('stops')).appendChild(stops);
		set(P.host('key'), P.hidden ? 'Heights are not drawn to the figures while amounts are hidden.' : (big ? 'Height is what is left' + (st.payment ? '; each lamp is a payment of interest' : '') + (full ? '. The dashed peak is all that is sanctioned.' : '.') : 'Height is what is left' + (st.payment ? '; a lamp is a payment' : '') + (full ? '; the dashes are all that is sanctioned' : '') + '. Before today is mist: one balance is on record.'));
		interest(big); P.events(D); P.side(D); tell(0);
	});

	/* all that is sanctioned, as a mountain drawn but not yet cut: the outline, its folds, and a line for every ten lakh */
	function outline(svg, m, ax, big) {
		var h = m.B - m.Y(whole), w = big ? 1 : 0.62, id = m.uid + 'gh', at = function (dx, up) { return (ax + dx * w).toFixed(1) + ' ' + (m.B - h * up).toFixed(1); }, a, d = '';
		var L = [[-330, 0], [-214, 0.36], [-188, 0.34], [-122, 0.62], [-102, 0.6], [-34, 0.9], [-24, 0.885]], T = [[0, 1]], Q = [[30, 0.86], [48, 0.875], [112, 0.6], [140, 0.61], [214, 0.34], [246, 0.345], [372, 0]], all = L.concat(T, Q), edge = 'M' + all.map(function (p) { return at(p[0], p[1]); }).join(' L');
		m.defs.appendChild(sv('clipPath', { id: id }, [sv('path', { d: edge + ' Z' })]));
		for (a = 1000000; a < whole; a += 1000000) d += 'M0 ' + m.Y(a).toFixed(1) + ' H' + (ax + 380 * w) + ' ';
		var fold = 'M' + at(0, 1) + ' L' + at(16, 0.8) + ' L' + at(-6, 0.66) + ' L' + at(26, 0.46) + ' L' + at(4, 0.3) + ' L' + at(30, 0);
		ghost = sv('g', { 'class': 'h-ghost' }, [sv('path', { d: edge + ' Z', 'class': 'h-sheet' }), sv('g', { 'clip-path': 'url(#' + id + ')' }, [sv('path', { d: fold + ' L' + at(-400, 0) + ' L' + at(-400, 1) + ' Z', 'class': 'h-dark' }), sv('path', { d: 'M' + at(-112, 0.61) + ' L' + at(-92, 0.44) + ' L' + at(-108, 0.3) + ' L' + at(-80, 0) + ' L' + at(-300, 0) + ' Z M' + at(126, 0.605) + ' L' + at(146, 0.42) + ' L' + at(128, 0.28) + ' L' + at(156, 0) + ' L' + at(60, 0) + ' L' + at(84, 0.3) + ' Z', 'class': 'h-dark' }), sv('path', { d: d, 'class': 'h-lakh' })]), sv('path', { d: fold, 'class': 'h-fold' }), sv('path', { d: edge, 'class': 'h-edge' })]);
		svg.insertBefore(ghost, K.$('.p-sheets', svg));
	}
	/* the measure from the plain to the summit, straight up from today, and the flag that names the summit */
	function summit(ax, big) {
		var y0 = land.Y(whole), y1 = land.Y(owed), say = rupees(whole) + ' is sanctioned. ' + D.value.say + ' is drawn so far, and ' + rupees(whole - owed) + ' is still to draw.';
		var rod = el('i', 'h-rod', null, { css: 'left:' + ax + 'px;top:' + y0 + 'px;height:' + (y1 - y0) + 'px' }), sign = el('span', 'p-sign h-gap', big ? rupees(whole - owed) + ' not drawn yet' : 'not drawn yet', { css: 'left:' + (ax + 9) + 'px;top:' + Math.round(y0 + (y1 - y0) * 0.34) + 'px', 'aria-hidden': 'true' });
		var pole = el('i', 'p-pole', null, { css: 'left:' + (ax - 1) + 'px;top:' + (y0 - 50) + 'px;height:50px' }), flag = el('button', 'p-flag h-top', [el('span', 'fl-m', 'Sanctioned'), el('span', 'fl-n', st.sanctioned.say, { css: '--c:var(--mp-ink)' })], { type: 'button', 'aria-label': P.plain(say), css: 'left:' + ax + 'px;top:' + (y0 - 50) + 'px', go: function () { if (land.at()) land.walk(0, 0); if (open) look(false); set(P.host('line'), say); R.light('sanctioned'); K.play(rod, [{ transform: 'scaleY(0)' }, { transform: 'none' }], 420); K.play(sign, [{ transform: 'translateY(26px)' }, { transform: 'none' }], 420); } });
		[rod, sign, pole, flag].forEach(function (n) { land.stage.appendChild(n); }); top = [rod, sign, pole, flag];
		if (big) [[6000000, 0.8, 62], [4000000, 0.5, 146]].forEach(function (m) { if (m[0] < whole && m[0] > owed * 1.15) land.stage.appendChild(el('span', 'p-sign h-gap', '₹' + m[0] / 100000 + ' lakh', { css: 'left:' + (ax + m[2]) + 'px;top:' + Math.round(land.Y(m[0]) - 11) + 'px', 'aria-hidden': 'true' })); });
	}
	/* a lamp for every payment of interest: it stands on the plain and takes nothing off it. January's stands taller */
	function posts(svg, m, big) {
		var g = sv('g', { 'class': 'h-lamps' }), y = m.Y(m.at(v.map(function () { return P.hidden ? 100 : owed; }), today)), s = big ? 3 : 1.7;
		for (var j = 1; j <= N; j++) { var x = m.X(t[j]), h = t[j] % 12 ? (big ? 12 : 9) : big ? 19 : 14, n = sv('g', { 'class': 'h-lamp' }, [sv('circle', { cx: x, cy: y - h - s, r: s * 3, 'class': 'glow' }), sv('path', { d: 'M' + x + ' ' + y + ' v' + -h, 'class': 'post' }), sv('rect', { x: x - s, y: y - h - s * 2, width: s * 2, height: s * 2.4, rx: 0.8, 'class': 'head' })]); g.appendChild(n); lamps.push({ n: n, x: x, on: false }); }
		svg.appendChild(g);
	}
	/* before today: a bank of paper mist, cut in strips. It says why there is no line there */
	function fog(ax, big) {
		var B = land.B, up = Math.max(big ? 128 : 84, B - land.Y(P.hidden ? 100 : owed) + 30), s = big ? 30 : 22, n = Math.ceil(up / s), i, back = '', front = '', wob = [-46, 6, -20, 12, -8, 14, -14], y;
		function strip(y, r) { return 'M-20 ' + y + ' H' + (r - s / 2) + ' a' + s / 2 + ' ' + s / 2 + ' 0 0 1 0 ' + s + ' H-20 Z '; }
		for (i = 0; i < n; i++) { y = B - s * (n - i); back += strip(y - s * 0.6, ax + (big ? 16 : 10) + wob[(i + 2) % 7] * (big ? 1.5 : 0.7)); front += strip(y, ax - (big ? 22 : 14) + wob[i % 7] * (big ? 1.2 : 0.5)); }
		mist = el('div', 'h-mist', sv('svg', { width: ax + 60, height: B, viewBox: '0 0 ' + (ax + 60) + ' ' + B, 'aria-hidden': 'true' }, [sv('path', { d: back, 'class': 'h-m1' }), sv('path', { d: front, 'class': 'gr-s', transform: 'translate(4 3)' }), sv('path', { d: front, 'class': 'h-m2' })]), { css: 'width:' + (ax + 60) + 'px;height:' + B + 'px' });
		if (big) mist.appendChild(el('div', 'h-one', [el('b', 'mp-sub', D.one_balance.title), el('span', 'mp-foot', D.one_balance.text)]));
		land.stage.insertBefore(mist, K.$('.p-beam', land.stage));
	}
	/* what the wait costs: inside the plain, on the same scale as the loan, the interest climbs a step a payment */
	function interest(big) {
		var h = P.empty(P.host('inside')); h.hidden = P.hidden || !cost; if (h.hidden) return;
		var x0 = land.X(t[0]), w = land.X(end) - x0, k = (land.B - land.Y(owed)) / owed, roof = land.Y(owed) + (big ? 12 : 9), hh = land.B - roof, d = 'M0 ' + hh, j, says = [];
		for (j = 1; j <= N; j++) d += ' H' + (land.X(t[j]) - x0).toFixed(1) + ' V' + (hh - paidBy(j) * k).toFixed(1); d += ' H' + w + ' V' + hh + ' Z';
		function mark(j, text, last) { var x = land.X(t[j]) - x0, y = hh - paidBy(j) * k; says.push(el('span', 'h-by' + (last ? ' last' : ''), [el('b', '', rupees(paidBy(j))), text], { css: (last ? 'right:8px' : 'right:' + (w - x + 2) + 'px') + ';bottom:' + Math.round(hh - y + 4) + 'px' })); }
		if (big) for (j = 1; j < N - 6; j++) if (t[j] % 12 === 11) mark(j, 'by the end of ' + Math.floor(t[j] / 12)); mark(N, 'by ' + st.ends.say, true);
		cut = el('div', 'h-cut shut', [sv('svg', { width: w, height: hh, viewBox: '0 0 ' + w + ' ' + hh, 'aria-hidden': 'true' }, [sv('path', { d: d, 'class': 'h-climb' })])].concat(says), { css: 'left:' + x0 + 'px;top:' + roof + 'px;width:' + w + 'px;height:' + hh + 'px', role: 'img', 'aria-label': 'Interest climbs to ' + st.interest.say + ' by ' + st.ends.say + ' while nothing comes off the loan' });
		land.stage.insertBefore(cut, K.$('.p-beam', land.stage)); btn = el('button', 'r-btn', [P.icon('layers'), el('span', '', big ? 'See the interest' : 'Interest')], { type: 'button', 'aria-expanded': 'false', go: function () { look(!open); } }); h.appendChild(btn); btn.dataset.say = big ? 'See the interest' : 'Interest';
	}
	function look(on) {
		if (!cut || on === open) return; if (on && land.at()) land.walk(0, 0); open = on; land.stage.classList.toggle('looking', on); cut.classList.toggle('shut', !on); btn.setAttribute('aria-expanded', on); K.$('span', btn).textContent = on ? (P.phone() ? 'Close' : 'Close it up') : btn.dataset.say;
		if (on) { set(P.host('line'), st.interest.say + ' of interest to come, on the same scale as the loan. Nothing comes off the loan itself before ' + st.ends.say + '.'); R.light('interest'); K.play(K.$('.h-climb', cut), [{ transform: 'translateX(-100%)' }, { transform: 'none' }], 620); K.$$('.h-by', cut).forEach(function (n, i) { K.play(n, [{ transform: 'translateY(16px)' }, { transform: 'none' }], 320, { delay: 140 + i * 130 }); }); } else tell(land.at());
	}
	/* the arrival: the plain comes up, the mist rolls in over what is not known, and the whole loan rises behind it in outline */
	function play() {
		if (open) look(false); land.play(); light(); R.note.textContent = D.valueNote; if (D.alt) set(R.alt, D.alt.say); if (!P.hidden) K.roll(R.fig, 0, owed, rupees, 700); else set(R.fig, D.value.say);
		K.play(mist, [{ transform: 'translateX(-70%)' }, { transform: 'none' }], 760, { delay: 60 }); if (ghost) K.play(ghost, [{ transform: 'translateY(300px)' }, { transform: 'none' }], 640, { delay: 180 });
		if (top) { K.play(top[0], [{ transform: 'scaleY(0)' }, { transform: 'none' }], 260, { delay: 560 }); K.play(top[1], [{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0)' }], 220, { delay: 640 }); K.play(top[2], [{ transform: 'scaleY(0)' }, { transform: 'none' }], 200, { delay: 600 }); K.play(top[3], [{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0)' }], 240, { delay: 660 }); }
		tell(0);
	}
	/* a press during the arrival ends it there and then */
	function arrive() { play(); coming = !K.reduced(); }
	K.onPlay(arrive); arrive();
})();
