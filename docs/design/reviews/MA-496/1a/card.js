/* MA-496, option 1a: a credit card. Nothing is owed, so there is no mountain: this is the shore, in flat calm. The last statement is a wave, as high as
   its amount, its foot running from the day it came in to the day it was paid. The next is a swell on the horizon: its amount is not known. */
(function () {
	'use strict';
	var D = K.data, el = P.el, sv = P.sv, DAY = 864e5, st = {}, ev = {}; D.stats.rows.forEach(function (r) { st[r.id] = r; }); D.events.rows.forEach(function (r) { ev[r.id] = r; });
	/* "Sun 1 Nov" is a day of the year this page is read in */
	var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], year = +K.all.debts.today.split(' ').pop();
	function date(s) { var p = s.split(' '); return Date.UTC(year, MON.indexOf(p[2]), +p[1]); }
	function on(r) { return r.title.split(' · ')[1]; }
	var came = date(on(ev.statement)), paid = date(on(ev.paid)), now = date(K.all.debts.today), PAID = Math.round((paid - came) / DAY), TODAY = Math.round((now - came) / DAY), owed = +st.statement.say.replace(/[^\d.]/g, '');
	/* how far apart the days stand is the drawing's; that they are even is not */
	var t = [], v = [], i; for (i = 0; i <= TODAY; i++) { t.push(24322 + i / 40); v.push(i < PAID ? owed : 0); }
	function say(j) { var d = new Date(came + j * DAY); return WD[d.getUTCDay()] + ' ' + d.getUTCDate() + ' ' + MON[d.getUTCMonth()]; }
	var land = null, R = null, stops = null, man = null, wave = null, up = null, cc = null, next = null, told = TODAY, coming = false;
	function set(n, x) { P.words(P.empty(n), x); }
	function line(j) {
		if (j === TODAY) return 'Flat calm today. The statement was paid in full on ' + on(ev.paid) + ', so nothing is owed and no interest is charged.';
		if (j === 0) return on(ev.statement) + ': the ' + st.statement.say + ' statement came in. ' + st.minimum.say + ' at the least was due by ' + st.minimum.note.replace('due ', '') + '.';
		if (j === PAID) return on(ev.paid) + ': the ' + st.paid.say + ' was paid in full, and the wave went out.';
		return j < PAID ? say(j) + ': ' + st.statement.say + ' to pay by ' + st.minimum.note.replace('due ', '') + '.' : say(j) + ': the statement is paid.';
	}
	function mark(id) { K.$$('[data-ev]', P.rec).forEach(function (n) { n.classList.toggle('p-on', n.dataset.ev === id); }); }
	function tell(j) { told = j; set(P.host('line'), line(j)); K.play(P.host('line'), [{ transform: 'translateY(5px)' }, { transform: 'none' }], 200); mark(j === 0 ? 'statement' : j === PAID ? 'paid' : ''); stops.show(); }
	/* on the way the words name the day the boat is on, not the one it is going to */
	function here() { var x = parseFloat(man.style.transform.slice(10)), j = 0; while (j < TODAY && land.X(t[j + 1]) <= x + 0.6) j++; return j; }
	/* the wave stands while the boat is on its days, and goes out the day it was paid */
	function swell() { var high = parseFloat(man.style.transform.slice(10)) < (land.X(t[PAID - 1]) + land.X(t[PAID])) / 2; if (high !== up) { up = high; wave.classList.toggle('in', up); } }
	function toNext() { if (coming) { coming = false; K.stop(); } if (land.at() !== TODAY) land.walk(TODAY, 0); set(P.host('line'), 'Next statement, ' + st.next.say + ', ' + st.next.note + '. ' + ev.next.note.split('; ')[1]); mark('next'); if (next) K.play(next, [{ transform: 'translateY(9px)' }, { transform: 'none' }], 520, { easing: K.ease.spring }); }

	P.draw(function () {
		R = P.record(D, '', 0); K.$$('.r-chips > *', P.host('plaque')).forEach(function (n, k) { if (D.chips[k].tone !== 'add') n.remove(); }); var chips = K.$('.r-chips', P.host('plaque')), big = !P.phone(), host = P.host('land'), W = host.clientWidth, low = big ? 0 : P.host('plaque').getBoundingClientRect().bottom - host.getBoundingClientRect().top, tall = big ? 150 : 82, deep = big ? 104 : 142, H = big ? 396 : Math.round(low + 68 + tall + deep), sh = big ? 812 : W - 70;
		up = null; host.classList.toggle('big', big);
		land = P.land({
			host: host, t: t, sheets: [{ id: 'card', d: 1, name: D.title, tone: '', nth: 0, end: t[PAID], v: v }], tall: tall, height: H, ground: deep, left: big ? 448 : 52, shore: sh, sun: big ? 60 : 38, at: TODAY, label: 'Sail through the days of the last statement', keep: [P.host('plaque'), P.host('back')],
			inside: function (svg, m) { scene(svg, m, W, H, sh, big); }, say: line, pill: function (j) { return j === TODAY ? 'Today' : say(j).slice(4); },
			move: function (j, done, n) { if (coming) { coming = false; K.stop(); } swell(); chips.style.visibility = up ? 'hidden' : ''; if (P.hidden) set(R.fig, D.value.say); else R.fig.textContent = K.pounds(done ? v[j] : n); var c = done ? j : here(); R.note.textContent = c === TODAY ? D.valueNote : 'to pay on ' + say(c); if (!done) K.$('.p-now', land.stage).textContent = c === TODAY ? 'Today' : say(c).slice(4); if (done) tell(j); else if (told !== j) { told = j; set(P.host('line'), line(j)); } },
			flags: [{ t: t[0], v: owed, pole: big ? 18 : 12, month: say(0).slice(4), names: [{ text: big ? st.statement.say + ' statement' : st.statement.say, tone: '' }], say: line(0), go: function () { land.walk(0, 800); } }, { t: t[PAID], v: 0, pole: big ? 62 : 44, month: say(PAID).slice(4), names: [{ text: big ? 'Paid in full' : 'Paid', tone: '' }], say: line(PAID), go: function () { land.walk(PAID, 700); } }]
		});
		man = K.$('.p-man', land.stage); boat(); swell(); standing(big, W, H);
		if (big) { var x = 968; next = K.$('.c-next', land.stage); land.stage.appendChild(el('i', 'p-pole', null, { css: 'left:' + x + 'px;top:' + (land.B - 88) + 'px;height:64px' })); land.stage.appendChild(el('button', 'p-flag', [el('span', 'fl-m', on(ev.next)), el('span', 'fl-n', 'Next statement', { css: '--c:var(--mp-ink)' }), el('i')], { type: 'button', 'aria-label': 'Next statement, ' + on(ev.next) + ', ' + st.next.note, css: 'left:' + (x + 1) + 'px;top:' + (land.B - 88) + 'px', go: toNext })); } else next = K.$('.c-next', land.stage);
		stops = P.stops(function () { return land; }, [{ i: 0 }, { i: PAID }, { i: TODAY }]); P.empty(P.host('stops')).appendChild(stops);
		set(P.host('key'), P.hidden ? 'The wave’s height says nothing while amounts are hidden; its foot runs from the day it came to the day it was paid.' : big ? 'The wave is as high as the statement; its foot runs from the day it came to the day it was paid. Dashes are still to come.' : 'The wave is as high as the statement, and as long as it took to pay.');
		P.empty(P.host('act')).appendChild(el('button', 'r-btn', [P.icon('update'), el('span', '', 'Update'), el('span', 'sr-only', D.update.replace('Update', ''))], { type: 'button', 'aria-haspopup': 'dialog', go: function (e) { P.pop(D.update, 'From its statement', el('p', 'p-say', D.stats.note), e.currentTarget); } }));
		tides(); details(); tell(TODAY);
	});

	/* the sky in weeks, deeper water, the wave (gone, and standing), and the swell on the horizon */
	function scene(svg, m, W, H, sh, big) {
		var B = m.B, f = function (a) { return a.toFixed(1); }, sky = K.$('g', svg), sun = K.$('.p-sun', svg), a, r = big ? 60 : 38;
		for (a = TODAY; a > 0; a -= 7) sky.insertBefore(sv('circle', { cx: sh, cy: B, r: f((sh - m.X(t[TODAY - a])) * (big ? 1.5 : 1.15)), 'class': 'c-week' }), sun);
		var sea = sv('g', { 'class': 'c-deep' }); [big ? 40 : 46, big ? 60 : 74, big ? 82 : 104].forEach(function (y, n) { var w = 34 + n * 8, d = 'M-' + n * 9 + ' ' + (B + y), x = -n * 9; while (x < W + w) { d += ' q' + w / 2 + ' -9 ' + w + ' 0'; x += w; } sea.appendChild(sv('path', { d: d + ' V' + (H + 4) + ' H-30 Z', 'class': 'c-w' + n })); });
		[[1.7, 6], [1.2, 18], [1.45, 30], [0.7, 42], [0.42, 55]].forEach(function (q) { sea.appendChild(sv('rect', { x: f(sh - r * q[0] / 2), y: B + q[1], width: f(r * q[0]), height: 4, rx: 2, 'class': 'c-glint' })); }); svg.appendChild(sea);
		/* the wave: its back rises to the crest on the day the statement came, its lip falls on the day it was paid */
		var l = m.X(t[0]), e = m.X(t[PAID]), h = B - m.Y(owed), Yc = m.Y(owed), w = e - l, back = big ? 112 : 50, p = function (x, y) { return f(l + w * x) + ' ' + f(Yc + h * y); };
		var body = 'M' + f(l - back) + ' ' + f(B + 2) + ' C' + f(l - back * 0.5) + ' ' + f(B - h * 0.1) + ' ' + f(l - back * 0.46) + ' ' + f(Yc) + ' ' + p(0.02, 0) + ' C' + p(0.2, -0.0) + ' ' + p(0.55, 0) + ' ' + p(0.7, 0.01) + ' C' + p(0.86, 0.03) + ' ' + p(0.985, 0.15) + ' ' + p(0.995, 0.4) + ' C' + p(0.94, 0.27) + ' ' + p(0.84, 0.22) + ' ' + p(0.75, 0.3) + ' C' + p(0.62, 0.43) + ' ' + p(0.66, 0.84) + ' ' + p(1, 1.02) + ' Z';
		var foam = 'M' + p(-0.1, 0.1) + ' C' + p(-0.05, 0.02) + ' ' + p(0, 0) + ' ' + p(0.05, 0) + ' C' + p(0.2, 0) + ' ' + p(0.55, 0) + ' ' + p(0.7, 0.01) + ' C' + p(0.86, 0.03) + ' ' + p(0.985, 0.15) + ' ' + p(0.995, 0.4), claws = [[0.955, 0.3, 0.95, 0.42], [0.91, 0.235, 0.89, 0.37], [0.855, 0.195, 0.82, 0.33], [0.79, 0.17, 0.745, 0.29], [0.71, 0.15, 0.65, 0.25], [0.61, 0.135, 0.55, 0.21], [0.5, 0.12, 0.44, 0.18], [0.38, 0.11, 0.32, 0.155], [0.26, 0.1, 0.2, 0.135], [0.13, 0.09, 0.07, 0.12], [0, 0.085, -0.1, 0.1]], at = [0.995, 0.4];
		claws.forEach(function (c) { foam += ' Q' + p((at[0] + c[0]) / 2 - 0.012, (at[1] + c[1]) / 2 - 0.1) + ' ' + p(c[0], c[1]) + ' Q' + p(c[0] + 0.012, c[1] + 0.09) + ' ' + p(c[2], c[3]); at = [c[2], c[3]]; }); foam += ' Z';
		function band(k, cls) { return sv('path', { d: 'M' + f(l - back * (0.62 - k * 0.5)) + ' ' + f(B + 2) + ' C' + f(l - back * (0.1 - k * 0.5)) + ' ' + f(B - h * 0.2) + ' ' + p(-0.02 + k * 0.4, 0.3 + k * 0.4) + ' ' + p(0.26 + k * 0.22, 0.27 + k * 0.3) + ' C' + p(0.42 + k * 0.1, 0.27 + k * 0.3) + ' ' + p(0.5, 0.36 + k * 0.4) + ' ' + p(0.5 + k * 0.08, 0.62 + k * 0.25) + ' C' + p(0.52 + k * 0.1, 0.8 + k * 0.1) + ' ' + p(0.62, 0.93) + ' ' + p(0.78, 1.02) + ' Z', 'class': cls }); }
		var clip = m.uid + 'wv'; m.defs.appendChild(sv('clipPath', { id: clip }, [sv('path', { d: 'M0 -20 H' + W + ' V' + (B + 1) + ' H0 Z' })]));
		svg.appendChild(sv('g', { 'clip-path': 'url(#' + clip + ')' }, [sv('g', { 'class': 'c-gone' }, [sv('path', { d: body, 'class': 'c-g0' }), band(0, 'c-g1'), sv('path', { d: foam, 'class': 'c-g2' })]), (wave = sv('g', { 'class': 'c-wave1', style: '--h:' + Math.round(h + 20) + 'px' }, [sv('path', { d: body, 'class': 'c-b0' }), band(0, 'c-b1'), band(0.42, 'c-b2'), sv('path', { d: foam, 'class': 'c-foam' })]))]));
		/* the shore line in front of it */
		var d = 'M0 ' + (B + 3), x = 0; while (x < W + 22) { d += ' q11 -6 22 0'; x += 22; } svg.appendChild(sv('path', { d: d, 'class': 'c-line' }));
		var nx = big ? 968 : W - 24, nw = big ? 78 : 22, nh = big ? 26 : 13; svg.appendChild(sv('g', { 'clip-path': 'url(#' + clip + ')' }, [sv('g', { 'class': 'c-next' }, [sv('path', { d: 'M' + (nx - nw) + ' ' + (B + 1) + ' C' + (nx - nw * 0.5) + ' ' + (B - 2) + ' ' + (nx - nw * 0.4) + ' ' + (B - nh) + ' ' + nx + ' ' + (B - nh) + ' C' + (nx + nw * 0.4) + ' ' + (B - nh) + ' ' + (nx + nw * 0.3) + ' ' + (B - 2) + ' ' + (nx + nw) + ' ' + (B + 1), 'class': 'c-dash' })])]));
	}
	/* the walker takes a paper boat */
	function boat() { var s = K.$('.p-walker', man); s.appendChild(sv('path', { d: 'M-27 -9 L-13 -5 L1 -14 L15 -5 L29 -9 L19 7 H-17 Z', 'class': 'c-boat' })); s.appendChild(sv('path', { d: 'M-13 -5 L1 7 L15 -5 M1 -14 V7', 'class': 'c-crease' })); }
	/* the card stands in the shallows, and the still water gives it back */
	function standing(big, W, H) {
		var w = big ? 306 : 172, h = w / 1.586, x = big ? 30 : 18, top = big ? land.B + 28 - Math.round(w / 1.586) : land.B + 33;
		cc = el('div', 'c-card', [P.creditCard({ name: D.title, who: D.over.split(' · ').pop().replace('’s', '') })], { css: 'left:' + x + 'px;top:' + top + 'px;width:' + w + 'px' });
		var foot = top + h, back = el('div', 'c-back', P.creditCard({ small: true }), { 'aria-hidden': 'true', css: 'left:' + (x + 5) + 'px;top:' + (foot - 2) + 'px;width:' + (w - 6) + 'px;height:' + (H - foot + 2) + 'px' });
		land.stage.appendChild(back); land.stage.appendChild(cc); var d = 'M-6 8', q = -6; while (q < w + 20) { d += ' q9 -8 18 0'; q += 18; }
		land.stage.appendChild(el('div', 'c-lap', sv('svg', { width: w + 26, height: 18, viewBox: '0 0 ' + (w + 26) + ' 18', 'aria-hidden': 'true' }, [sv('path', { d: d + ' V13 H-6 Z' })]), { css: 'left:' + (x - 10) + 'px;top:' + Math.round(foot - 4) + 'px' }));
	}
	/* what happened, what was done, what comes next: each fact once, and each takes the boat to its day */
	function tides() {
		var h = P.empty(P.host('tides')); [['statement', function () { land.walk(0, 800); }], ['paid', function () { land.walk(PAID, 700); }], ['next', toNext]].forEach(function (q) { var r = ev[q[0]], p = r.title.split(' · '); h.appendChild(el('button', 'c-t', [P.leaf(p[1]), el('span', 'c-tt', [el('span', 'mp-foot', p[0]), el('b', '', r.say), el('span', 'mp-foot', r.note)])], { type: 'button', 'data-ev': q[0], go: q[1] })); });
	}
	function details() { var h = P.empty(P.host('details')); h.appendChild(P.details(D)); h.appendChild(el('p', 'p-note', [P.icon('info'), el('span', '', D.stats.note.replace(', sent in the chat', ''), { raw: 1 })])); }
	/* the arrival: the wave comes in with the statement and goes out with the payment; what is left is calm */
	function play() {
		land.play(); swell(); K.$('.r-chips', P.host('plaque')).style.visibility = ''; wave.classList.remove('in'); var h = wave.style.getPropertyValue('--h'); R.note.textContent = P.hidden || K.reduced() ? D.valueNote : 'on the statement'; coming = !K.reduced();
		K.play(wave, [{ transform: 'translateY(' + h + ')', easing: K.ease.smooth }, { transform: 'none', offset: 0.45, easing: 'ease-in' }, { transform: 'none', offset: 0.55, easing: K.ease.sheet }, { transform: 'translateY(' + h + ')' }], 900).then(function () { coming = false; if (land.at() === TODAY) R.note.textContent = D.valueNote; });
		K.play(cc, [{ transform: 'translateY(46px) rotate(9deg)' }, { transform: 'rotate(3deg)' }], 620, { easing: K.ease.spring }); if (!P.hidden) K.roll(R.fig, owed, 0, K.pounds, 760, 60); else set(R.fig, D.value.say); tell(TODAY);
	}
	K.onPlay(play); play();
})();
