/* MA-496, option 1d, The range and the islands: a home loan's own page, and with it the page of every thin loan. One balance on record is one height, so the
   mountain is a high plain from today to the month it is cleared, and there it ends in a cliff. The dashed peak behind it is what the bank has sanctioned and not yet
   paid out; a lamp stands for each payment of interest. Beyond the cliff floats what the loan is for, chained to the flag at its foot; at the end the chain drops.
   Mist lies wherever nothing is on record. #thin: a car loan with what is left and an end date. #noend: one with no end date. #loan=<id>: any loan of the Debts page. */
(function () {
	'use strict';
	var el = D.el, sv = D.sv, $ = D.host, LIST = K.all.debts.debts, NOW = D.month(K.all.debts.schedule[0].month);
	function clamp(a, x, b) { return Math.max(a, Math.min(b, x)); }
	function inr(n) { return '₹' + Math.round(n).toLocaleString('en-IN'); } function gbp(n) { return '£' + Math.round(n).toLocaleString('en-GB'); }
	function low1(t) { return t.charAt(0).toLowerCase() + t.slice(1); }

	/* ---------- the record. A loan that is only a line in the list gets the same shape, with what that line knows and no more ---------- */
	/* its end is the month its schedule comes to nothing, as on Debts; where the record's own note names another month, or none, the figure says so */
	function thin(d, bare, open) {
		var end = D.end(d), say = /(ends|paid off) (\w{3} \d{4})/.exec(d.note), pay = bare ? '' : D.monthly(d), who = d.note.split(' · ')[0], rows = [], ends = open || !end ? null : D.sayMonth(end), planned = say && say[1] === 'paid off'; if (open) end = null;
		if (pay) rows.push({ id: 'payment', label: 'Payment', say: pay, note: 'a month', edit: true }); if (d.repaid && !bare) rows.push({ id: 'repaid', label: 'Repaid', say: d.repaid.text.replace(' repaid', ''), note: 'of what was borrowed', edit: false });
		if (ends) rows.push({ id: 'ends', label: 'Ends', say: ends, note: !say ? 'its payments clear it then' : say[2] !== ends ? 'its note says ' + say[2] : planned ? 'the planned payoff' : 'its last month', edit: true }, { id: 'togo', label: 'Still to go', say: end - NOW + ' months', note: 'from today', edit: false }); rows.push({ id: 'share', label: 'Part of what we owe', say: d.share, note: 'of all nine loans', edit: false });
		return { id: d.id, title: d.name, over: d.kind + ' · ' + d.country + ' · ' + (who === 'Joint' ? 'Joint' : who + '’s'), sub: ends ? 'Ends ' + ends : '', line: '', valueNote: 'left to pay', update: 'Update ' + d.name, value: d.owes, alt: d.owes.in === 'INR' ? d.in_pounds : d.in_rupees, chips: [], one_balance: K.all.homeloan.one_balance, stats: { title: 'The loan', rows: rows },
			events: { aside: '', rows: ends ? [{ id: 'payoff', title: (planned ? 'Planned payoff · ' : 'Last payment · ') + ends, say: 'to come', note: 'nothing is owed on it after this month', next: true }] : [] }, asks: (pay ? [] : ['Monthly payment']).concat(['Interest rate', 'Borrowed at first']), noend: !ends,
			details_on_record: [], details_not_on_record: K.all.homeloan.details_not_on_record, details_note: K.all.homeloan.details_note, files: K.all.homeloan.files };
	}
	function pick() {
		var h = decodeURIComponent(location.hash), at = h.indexOf('loan='), id = at < 0 ? '' : h.slice(at + 5).split('-')[0]; if (h.indexOf('noend') > 0) id = 'car_loan_1'; else if (h.indexOf('thin') > 0) id = 'car';
		var d = id && D.debt(id); if (!d || d.id === 'home_loan_2' || d.kind === 'Card') return Object.assign({ id: 'home_loan_2', asks: [] }, K.all.homeloan); return thin(d, h.indexOf('thin') > 0, h.indexOf('noend') > 0);
	}
	var R = pick(), me = D.debt(R.id), TONE = me.tone, NTH = D.nth[R.id] || 0, what = D.what(me), AFTER = what === 'frame' ? 'flats' : null, st = {}, nx = R.events.rows.filter(function (r) { return r.next && r.id === 'next'; })[0];
	R.stats.rows.forEach(function (r) { st[r.id] = r; });
	function num(r) { return r ? +r.say.replace(/[^\d.]/g, '') : 0; }
	var IN = R.value.in === 'INR', cash = IN ? inr : gbp, owed = R.value.n, whole = num(st.sanctioned), cost = num(st.interest), PAY = st.payment ? st.payment.say : '', END = R.noend ? null : D.readMonth(st.ends.say), N = END ? END - NOW : 24, ends = END ? D.sayMonth(END) : '';
	var home = /^On ([^(·]+?)(?: \(([^)]*)\))?(?: ·|$)/.exec(R.sub), thing = home ? home[1] : { car: 'The car', van: 'The car', phone: 'The phone', house: 'The home', flats: 'The flat', tower: 'The flat', door: 'What it is for', letter: 'What it is for' }[what] || 'What it is for';
	/* what is left after each month: the server's own schedule where a payment is on record, else as high as today until it is cleared */
	var T = [], V = [], sched = END && PAY && !cost ? K.all.debts.schedule.map(function (p) { return p.loans[R.id] || 0; }) : null, i;
	for (i = 0; i <= N; i++) { T.push(NOW + i); V.push(i === N && END ? 0 : sched ? Math.min(1, sched[i] / sched[0]) * owed : owed); }
	var LEVEL = !sched && !cost;

	/* ---------- words ---------- */
	function paid(m) { return cost * (m - NOW) / N; }
	function left(m) { return V[clamp(0, m - NOW, N)]; }
	function line(m) {
		var j = m - NOW, was = D.phone();
		if (R.noend) return ['No end date is on record', (PAY ? PAY + ' goes to it each month. ' : '') + 'Add the month it ends, and the way down is drawn.'];
		if (m >= END) return ['You are free of this in ' + ends, cost ? 'All ' + R.value.say + ' is cleared at once and the ' + PAY + ' a month stops, after ' + st.interest.say + ' of interest.' : 'Nothing more is owed on it after this month.'];
		if (cost) { if (!j) return [nx.title.replace('Next: ', '') + ', ' + nx.say + ' of interest', 'By autopay. Nothing comes off the loan itself until ' + ends + (was ? '.' : ', when it is all cleared at once.')]; return [D.sayMonth(m) + ', ' + j + (j > 1 ? ' payments' : ' payment') + ' made', cash(paid(m)) + ' of interest so far. The loan is still as high as today.']; }
		if (sched) return j ? [D.sayMonth(m), 'About ' + cash(left(m)) + ' still to pay, if each payment is made.'] : ['You’ll be free of this in ' + ends, PAY + ' a month brings it down.'];
		return j ? [D.sayMonth(m) + ', ' + (END - m) + (END - m > 1 ? ' months' : ' month') + ' to go', 'What comes off each month is not on record, so it is drawn level under mist.'] : ['You’ll be free of this in ' + ends, 'What comes off each month is not on record yet, so it is drawn level under mist.'];
	}

	/* ---------- the page ---------- */
	var stage = $('stage'), scene = $('scene'), phone = false, mid = false, ridge = null, sky = null, plates = null, sheet = null, wedge = null, at = NOW, H = {}, S = {}, open = false, box = null;
	function icb(name, label, key, go) { return el('button', 'x-ic', D.icon(name), { type: 'button', 'aria-label': label, 'data-step': key, go: go }); }
	/* the walk without the drag: a month back, a month on, all the way, and what the wait costs */
	function strip() {
		var n = el('div', 'x-walk'), prev = icb('left', 'A month back', 'prev', function () { go(at - 1); }), next = icb('right', 'A month on', 'next', function () { go(at + 1); }), t = el('b', 'x-t'), s = el('span', 'x-s'), all = el('button', 'x-pill x-all', [el('span', '', ''), D.icon('right')], { type: 'button', 'data-all': '', go: function () { clear(); if (at >= END) go(NOW, 700); else go(END, clamp(700, (END - at) * 40, 1500)); } });
		H.t = t; H.s = s; H.prev = prev; H.next = next; H.all = all;
		H.int = cost && !D.hidden ? el('button', 'x-pill x-int', [D.icon('layers'), el('span', '', 'Interest')], { type: 'button', 'aria-expanded': 'false', 'aria-label': 'See the interest', 'data-interest': '', go: function () { clear(); look(!open); } }) : null;
		n.appendChild(el('p', 'x-say', [t, s], { 'aria-live': 'polite' })); n.appendChild(el('div', 'x-acts', R.noend ? [el('button', 'x-pill x-all', [D.icon('pencil'), el('span', '', 'Add the end date')], { type: 'button', 'data-ask': 'ends', go: function (e) { D.edit('End date', '', e.currentTarget); } })] : [prev, next, all, H.int])); return n;
	}
	function far() { return el('button', 'x-pill x-far', R.noend ? [el('span', '', 'Add the end date'), D.icon('pencil')] : [el('span', '', 'Walk to ' + ends), D.icon('right')], { type: 'button', 'data-far': '', 'aria-haspopup': R.noend ? 'dialog' : null, go: function (e) { if (R.noend) D.edit('End date', '', e.currentTarget); else H.all.click(); } }); }
	function clear() { if (phone && sheet && sheet.height !== 'low') sheet.to('low'); }
	function field(n) { n.style.setProperty('--c', D.paint(TONE, NTH)); return n; }
	function headIn() {
		H.fig = el('span', 'fig', R.value.say); H.alt = el('span', 'alt', R.alt ? R.alt.say : ''); H.note = el('span', 'nt', R.valueNote);
		var short = R.title.indexOf(' · ') > 0 ? R.title.slice(R.title.indexOf(' · ') + 3) : R.title;
		if (phone) return el('div', 'x-hd low', [el('h2', 'nm', short), el('p', 'fg', H.fig), el('p', 'no', R.over.split(' · ')[0] + ' · ' + R.over.split(' · ').pop()), el('p', 'al', [H.alt, H.note])]);
		return el('div', 'x-hd', [el('div', 'x-hb', [el('p', 'ov', R.over), D.update(R)]), el('h2', 'nm', R.title), el('p', 'fg', [H.fig]), el('p', 'al', [H.alt, H.note, chips()])]);
	}
	function chips() { var c = R.chips.filter(function (x) { return !R.stats.rows.some(function (r) { return x.text === r.label + ' ' + r.say; }); }); return c.length ? el('span', 'x-chips', c.map(function (x) { return D.chip(x.text, x.tone, 'info'); })) : null; }
	/* what is not on record is a patch of mist with a pencil in it: it asks, and says why it is worth having */
	function mistCell(label, big, note, go, icon) { return el('button', 'x-mist-c', [el('span', 'p-lab', label), el('b', '', big), note ? el('span', 'p-lab', note) : null, D.icon(icon || 'pencil')], { type: 'button', 'aria-haspopup': 'dialog', 'data-ask': label, go: go }); }
	var WHY = { 'Monthly payment': 'shows how it falls', 'Interest rate': 'shows what it costs', 'Borrowed at first': 'shows how far you are' };
	function stats() {
		var c = R.stats.rows.map(function (r) { return D.stat(Object.assign({}, r, r.label === 'EMI' ? { label: 'Payment (EMI)' } : null)); });
		R.asks.forEach(function (a) { c.push(mistCell(a, 'Add it', WHY[a], function (e) { D.edit(a, '', e.currentTarget); })); });
		if (R.noend) c.unshift(mistCell('Ends', 'Add it', 'shows the way down', function (e) { D.edit('End date', '', e.currentTarget); }));
		if (cost) c.push(mistCell('Before today', 'Not known', 'one balance on record', before, 'info'));
		return el('section', 'x-sec', [el('div', 'x-sts', c)], { 'aria-label': 'The loan’s figures' });
	}
	function before(e) { D.pop(R.one_balance.title, null, el('div', 'x-pop', [el('p', '', 'The mountain starts today and claims no past. ' + R.one_balance.text), whole ? el('p', '', 'The paper is the ' + R.value.say + ' drawn so far. The dashed peak is the ' + cash(whole - owed) + ' of ' + st.sanctioned.say + ' not drawn yet. Both are to one scale, and so is the interest.') : null, R.line ? el('p', '', R.line) : null]), e.currentTarget); }
	/* what comes next: a leaf off the calendar for each */
	function next() {
		if (!R.events.rows.length) return null;
		return el('section', 'x-sec', [el('div', 'x-h', [el('h3', '', 'What comes next'), R.events.aside ? el('span', '', R.events.aside) : null]), el('ul', 'x-ev', R.events.rows.map(function (r) {
			var day = /(\d+ \w{3})$/.exec(r.title), mon = /(\w{3}) (\d{4})$/.exec(r.title);
			return el('li', '', [day ? D.leaf(r.title.replace('Next: ', ''), D.paint(TONE, NTH)) : el('span', 'p-leaf', [el('i', '', mon[2]), el('b', '', mon[1])], { css: '--c:' + D.paint(TONE, NTH) }), el('div', 'tx', [el('b', '', r.title.replace(/ · \w{3} \d{4}$/, '')), el('span', '', r.note)]), el('div', 'v', [r.next ? el('span', 'tinychip info', 'Next') : null, el('b', '', r.say)])], { 'data-ev': r.id });
		}))]);
	}
	/* the details nobody has given yet, each a press from being given; the two a document brings are named, not asked for */
	function asks() {
		var a = R.details_not_on_record, mine = a.filter(function (d) { return d.edit; }), papers = a.filter(function (d) { return !d.edit; }), say = { 'Matures or ends': 'The bank’s end date' };
		return el('section', 'x-sec', [el('div', 'x-h', [el('h3', '', 'Not on record yet'), el('span', '', a.length + ' details')]), el('div', 'x-asks', mine.map(function (d) { return el('button', 'x-ask', [el('span', '', say[d.label] || d.label), D.icon('pencil', 's')], { type: 'button', 'aria-haspopup': 'dialog', 'data-detail': d.label, 'aria-label': 'Add ' + low1(say[d.label] || d.label), go: function (e) { D.edit(d.label, '', e.currentTarget); } }); })), papers.length ? el('p', 'x-n', papers.map(function (d, i) { return i ? low1(d.label) : d.label; }).join(' and ') + ' will come from a document. None was read for this loan.') : null]);
	}
	function files() { var F = R.files.empty, i = F.indexOf('. '); return el('button', 'x-file', [el('span', 'ic', D.icon('clip')), el('span', 'tx', [el('b', '', 'Files'), el('span', '', F.slice(0, i))]), D.icon('right')], { type: 'button', 'aria-haspopup': 'dialog', go: function (e) { D.pop('Files', F.slice(0, i), el('p', 'x-pop', F.slice(i + 2)), e.currentTarget); } }); }
	function note() { var i = R.line.indexOf('Pre-EMI'); return i < 0 ? null : el('p', 'x-n x-note', [D.icon('info', 's'), el('span', '', R.line.slice(i).replace('An estimate: drawn so far: ', 'An estimate: what is drawn so far counts '))]); }
	function bodyIn() { return phone ? [strip(), stats(), next(), asks(), files(), note(), el('div', 'x-chl', [chips(), D.update(R)])] : [stats(), next()]; }

	function card() {
		if (sheet) sheet.free(); D.empty($('strip')); if (!phone) $('strip').appendChild(strip()); $('strip').hidden = phone; var u = D.empty($('under')); u.hidden = phone; if (!phone) { u.appendChild(asks()); u.appendChild(el('div', 'x-u2', [files(), note()])); } var h = phone && sheet ? sheet.height : 'low';
		sheet = Sheet.stand({ into: phone ? stage : $('card'), head: headIn(), body: bodyIn(), heights: ['low', 'half', 'full'], at: phone ? h : 'half', label: R.title, still: !!H.drawn, onheight: function () { size(); } });
		sheet.node.classList.add('x-sh'); field(sheet.node); if (sheet.node.classList.contains('sht')) sheet.node.style.setProperty('--sht-field', D.paint(TONE, NTH)); H.drawn = true; /* the first line keeps its height whatever it says, so the picture over it never moves */ if (phone) { var hd = K.$('.x-hd', sheet.node); if (hd) { hd.style.minHeight = hd.offsetHeight + 'px'; sheet.node.style.setProperty('--hd', hd.offsetHeight + 36 + 'px'); } }
	}
	function size() {
		if (mid) { stage.style.height = ''; return; } if (!phone) { stage.style.height = ''; var c = sheet && sheet.node.offsetHeight; if (c) stage.style.height = Math.max(608, c + 32) + 'px'; return; }
		var s = K.scroller, b = s.getBoundingClientRect(), y = Math.round(stage.getBoundingClientRect().top - b.top + s.scrollTop); stage.style.height = Math.max(330, s.clientHeight - y - (sheet ? sheet.px('low') : 0) + 34) + 'px'; var foot0 = sheet ? sheet.px('low') - 34 : 0; stage.style.marginBottom = foot0 + 'px'; /* the page is no longer than the screen: nothing empty to pull up behind the sheet */ var more = s.scrollHeight - s.clientHeight; if (more > 0 && stage.offsetHeight > 330) stage.style.marginBottom = foot0 - more + 'px';
	}

	/* ---------- the picture ---------- */
	function draw() {
		var W = scene.clientWidth, h = scene.clientHeight, side = phone || mid ? 0 : $('card').offsetWidth + 16, w = W - side, foot = phone ? 94 : $('strip').offsetHeight + 26;
		if (sky) sky.free_all(); if (ridge) ridge.free(); if (plates) plates.free(); D.empty(scene); open = false; wedge = null;
		var big = phone ? clamp(168, Math.min(W * 0.56, h * 0.56), 250) : clamp(220, Math.min(w * 0.44, h * 0.52), 340); S = { W: W, h: h, w: w, big: big };
		/* the cliff, and with it the shore: Ridge keeps a stretch of water beyond it, so the space it is given ends that much further on */
		var x0 = R.noend ? 0 : phone ? 26 : mid ? 72 : 92, x1 = R.noend ? W + 40 : phone ? w - big * 0.74 : w - big * 0.86, sea = clamp(62, W * 0.145, 176);
		var sheets = [{ id: 'loan', name: R.title, tone: TONE, nth: NTH, v: V }], full = whole > owed && !D.hidden;
		ridge = window.Ridge({ host: scene, height: h, t: T, sheets: D.hidden ? D.even(sheets, 1) : sheets, now: NOW, end: END, hidden: D.hidden, night: D.dark(), calm: K.reduced(), ghost: full ? peak() : null, marks: marks(), play: false, roof: full ? (phone ? 74 : 92) / (h - foot) : phone ? 0.52 : 0.5, pad: { top: 0, left: x0, right: W - x1 - sea, bottom: foot }, label: 'Walk through the loan, month by month', say: function (m) { return D.plain(line(m).join('. ')); } });
		S.x0 = ridge.x(NOW); S.y0 = ridge.foot(END ? 'end' : 'loan').y; if (R.noend) S.y0 = ridge.ground.y; S.top = ridge.y(NOW); S.k = (S.y0 - S.top) / owed; lights(); dates(); mist(); sky = hang(big, phone ? 1 - big * 0.52 / w : 1 - big * 0.58 / w);
		S.no = phone ? [] : [{ l: 0, t: 0, r: 132, b: 66 }, { l: mid ? W : w - 4, t: 0, r: W, b: h }, { l: 0, t: h - $('strip').offsetHeight - 20, r: w, b: h }];
		plates = D.labels(scene, [], { avoid: function () { return S.no || []; }, pad: phone ? 4 : 8 });
		ridge.on('move', function (m) { at = m; tell(); }); ridge.on('let', function () { D.say(line(at).join('. ')); }); ridge.on('mark', function (id, k) { if (k && k.t) go(k.t); }); sky.on('press', function () { if (END) go(at >= END ? NOW : END, 1100); }); sky.on('frame', plate);
		if (at !== NOW && !R.noend) ridge.go(at, 0); tell(true); name();
	}
	var due = 0; function plate() { if (due) return; due = requestAnimationFrame(function () { due = 0; if (plates && sky) name(); }); }
	/* all that is sanctioned, as a mountain that is not there yet: its summit is the sum, its shape is a drawing */
	function peak() { var P = [[0, 0], [1, 0.16], [2.4, 0.27], [3.2, 0.25], [4.6, 0.5], [6, 0.6], [6.8, 0.57], [8.4, 0.84], [9.2, 0.86], [10.6, 1], [11.6, 0.9], [12.6, 0.86], [14.6, 0.6], [15.8, 0.63], [17.4, 0.5], [20, 0.27], [21.4, 0.29], [24, 0.1], [26.4, 0]]; return { t: P.map(function (q) { return NOW + q[0]; }), v: P.map(function (q) { return owed + (whole - owed) * q[1]; }), say: cash(whole - owed) + ' not drawn yet' }; }
	/* a light for each payment, let into the paper under the path: dark until the walker has passed, warm after. The flag stands where the last one would be */
	function lights() {
		S.lit = null; S.on = -1; if (!PAY || !END) return; var g = el('div', 'x-lights', null, { 'aria-hidden': 'true' }), gap = ridge.x(NOW + 2) - ridge.x(NOW + 1), q = clamp(2.6, gap * 0.52, 7), a = [], j; for (j = 1; j < N && V[j - 1] > 0; j++) { if (ridge.y(NOW + j) + (phone ? 8 : 13) + q * 1.5 > S.y0 - 2) break; /* where the paper is too low to hold a light, it has none */ var n = el('i', '', null, { css: 'left:' + ridge.x(NOW + j).toFixed(1) + 'px;top:' + (ridge.y(NOW + j) + (phone ? 8 : 13)).toFixed(1) + 'px;width:' + q.toFixed(1) + 'px;height:' + (q * 1.5).toFixed(1) + 'px' }); g.appendChild(n); a.push(n); }
		scene.appendChild(g); S.lit = a; S.lights = g; K.play(g, [{ opacity: 0 }, { opacity: 1 }], 300, { delay: 620 });
	}
	function light() { if (!S.lit || S.on === at) return; S.on = at; S.lit.forEach(function (n, i) { n.classList.toggle('on', NOW + i + 1 <= at); }); S.lights.classList.toggle('gone', at >= END); }
	/* the years, on the ground */
	function dates() {
		var g = el('div', 'x-yrs', null, { 'aria-hidden': 'true' }), y, a = Math.ceil(NOW / 12), b = R.noend ? NOW + N : END; for (y = a; y * 12 <= b; y++) { var x = ridge.x(y * 12); if (x > (R.noend ? S.w * (phone ? 0.6 : 0.64) : S.w - 30)) break; if (ridge.shore) x = Math.min(x, ridge.shore.x - 15); g.appendChild(el('span', '', String(y), { css: 'left:' + x.toFixed(1) + 'px;top:' + (ridge.ground.y + 10) + 'px' })); } scene.appendChild(g);
	}
	function marks() { var a = []; if (END) a.push({ t: END, id: 'end', kind: 'end', tone: TONE, nth: NTH, say: R.title + ' is cleared in ' + ends }); return a; }
	/* paper mist, cut in strips: before today on every page; along the top where nobody knows what comes off; and over all that has no end */
	function bank(x, y, w, h, s, seed, cls) {
		var n = Math.ceil(h / s), d = '', e = '', k, z = [0.3, 0.86, 0.5, 1, 0.66, 0.92, 0.4, 0.8]; for (k = 0; k < n; k++) { var r = w * (0.62 + 0.38 * z[(k + seed) % 8]), q = w * (0.5 + 0.38 * z[(k * 3 + seed + 2) % 8]), t = k * s; d += cap(r, t, s); e += cap(q, t + s * 0.42, s); }
		function cap(r, t, s) { return 'M-40 ' + t + ' H' + (r - s / 2) + ' a' + s / 2 + ' ' + s / 2 + ' 0 0 1 0 ' + s + ' H-40 Z '; }
		return el('div', 'x-mist ' + (cls || ''), sv('svg', { width: w + 4, height: h + s, viewBox: '0 0 ' + (w + 4) + ' ' + (h + s), 'aria-hidden': 'true' }, [sv('path', { d: d, 'class': 'm1' }), sv('path', { d: e, 'class': 'm2' })]), { css: 'left:' + x + 'px;top:' + y + 'px;width:' + w + 'px;height:' + h + 'px' });
	}
	/* strips that lie along the path */
	function veil(xa, xb, y, s) {
		var w = xb - xa, z = [[0.08, 0.62, 0], [0.3, 0.98, 0.72], [0, 0.44, 1.5], [0.5, 0.9, 1.9]], d = '', e = ''; z.forEach(function (q, i) { var x = w * q[0], l = w * (q[1] - q[0]) - s, p = 'M' + (x + s / 2) + ' ' + q[2] * s + ' h' + l + ' a' + s / 2 + ' ' + s / 2 + ' 0 0 1 0 ' + s + ' h' + -l + ' a' + s / 2 + ' ' + s / 2 + ' 0 0 1 0 ' + -s + ' Z '; if (i % 2) e += p; else d += p; });
		return el('div', 'x-mist veil', sv('svg', { width: w, height: s * 3, viewBox: '0 0 ' + w + ' ' + s * 3, 'aria-hidden': 'true' }, [sv('path', { d: d, 'class': 'm1' }), sv('path', { d: e, 'class': 'm2' })]), { css: 'left:' + xa + 'px;top:' + y + 'px;width:' + w + 'px;height:' + s * 3 + 'px' });
	}
	function mist() {
		var s = phone ? 18 : 26, y = S.top, base = ridge.ground.y;
		scene.appendChild(bank(0, y - s * 0.9, S.x0 - (phone ? 5 : 8), base - y + s * 0.8, s, 3));
		if (R.noend) { var wide = phone ? S.w * 0.34 : S.w * 0.3 + S.W - S.w, n = bank(0, 0, wide, base - y + s * 2.4, s, 4, 'far'); n.style.left = S.W - wide + 'px'; n.style.top = y - s * 1.8 + 'px'; scene.appendChild(n); }
		else if (LEVEL && !D.hidden) scene.appendChild(veil(ridge.x(NOW + N * 0.22), ridge.x(NOW + N * 0.86), y + s * 0.5, s * 0.8));
	}

	/* ---------- the island beyond the cliff. Sky holds it, its chain and the letting go; here only what stands on it: the flat in its scaffolding and the flats finished
	   are one thing to Sky. As it turns once on its way up, the scaffolding comes down floor by floor and what is behind it is done; turned back, it goes up again ---------- */
	function twin(o) {
		var a = real.live(o), b = real.live(Object.assign({}, o, { what: AFTER })), n = el('div', 'x-twin', [a.node, b.node], { 'aria-hidden': 'true' }), both = function (k) { return function (v) { a[k](v); b[k](v); return me; }; }, me;
		function cut(t) {
			var f = t / (Math.PI * 2), c = f < 0.16 ? 100 : f < 0.26 ? 100 - (f - 0.16) * 370 : Math.max(0, 63 - (f - 0.26) / 0.5 * 63), on = c < 100; b.node.style.visibility = on ? '' : 'hidden'; b.node.style.clipPath = c > 0 ? 'inset(' + c.toFixed(2) + '% 0 0 0)' : ''; a.node.style.visibility = c > 0 ? '' : 'hidden'; a.node.style.clipPath = on ? 'inset(0 0 ' + (100 - c).toFixed(2) + '% 0)' : '';
		}
		function box(s) { n.style.width = n.style.height = s + 'px'; } box(o.size); cut(0);
		me = { node: n, hook: a.hook, turn: function (t) { a.turn(t); if (t > 0.6) b.turn(t); cut(t); return me; }, sun: both('sun'), night: both('night'), px: function (s) { box(s); a.px(s); b.px(s); return me; }, free: function () { a.free(); b.free(); n.remove(); } }; return me;
	}
	var real = window.Isle;
	function hang(size, share) {
		if (AFTER) window.Isle = Object.assign({}, real, { live: twin });
		try { return window.Sky({ host: scene, ridge: ridge, isles: [{ id: 'loan', what: what, tone: TONE, name: thing, say: '', end: END }], front: 'loan', size: size, at: share, tag: false, now: NOW, calm: K.reduced(), night: D.dark(), pad: { top: phone ? 34 : 24, right: S.W - S.w, bottom: 0, left: 0 } }); } finally { window.Isle = real; }
	}
	/* the two things the picture has to name, each on its own plate: what floats there, and what is not drawn yet */
	function name() {
		var on = END && at >= END, q = sky.at('loan'); if (!q) return; var a = [], still = !(S.hush > performance.now()); if (still) a.push({ id: 'isle', text: thing, sub: R.noend ? 'no end date on record' : on ? 'free of this in ' + ends : home && home[2] ? home[2] : /^What/.test(thing) ? 'not on record yet' : 'yours in ' + ends, x: q.x, y: on ? q.y : Math.max(q.r + (phone ? 62 : 58), q.y - q.r * 0.14), r: q.r, side: on ? 'down' : 'up', tone: on ? TONE : null, nth: NTH });
		if (whole && !D.hidden && !on) { var P = NOW + 10.6; a.push({ id: 'gap', text: cash(whole - owed) + (S.W < 384 ? '' : ' not drawn yet'), sub: S.W < 384 ? 'not drawn yet' : 'of ' + st.sanctioned.say + ' sanctioned', x: ridge.x(P), y: ghostY(), r: 6, side: 'up' }); }
		plates.put(a);
	}
	function ghostY() { return S.y0 - S.k * whole; }
	/* what the wait costs, inside the mountain and to its own scale: a slope that climbs a payment at a time */
	function look(on) {
		if (!cost || D.hidden || on === open) return; if (on && at !== NOW) { ridge.go(NOW, 0); } open = on; if (H.int) { H.int.setAttribute('aria-expanded', on); H.int.classList.toggle('on', on); } if (wedge) { wedge.remove(); wedge = null; } scene.classList.toggle('looking', on); if (!on) { tell(); return; }
		var y0 = S.y0, k = S.k, xa = ridge.x(NOW), xb = ridge.x(END - 1), w = xb - xa, h = cost * k, d = 'M0 ' + h, j; for (j = 1; j <= N; j++) d += ' H' + Math.min(w, ridge.x(NOW + j) - xa).toFixed(1) + ' V' + (h - h * j / N).toFixed(1); d += ' H' + w + ' V' + h + ' Z';
		var climb = sv('path', { d: d, 'class': 'cl' }), says = []; wedge = el('div', 'x-wedge', [el('div', 'win', sv('svg', { width: w, height: h, viewBox: '0 0 ' + w + ' ' + h, 'aria-hidden': 'true' }, [climb]), { css: 'height:' + h + 'px' })], { css: 'left:' + xa + 'px;top:' + (y0 - h) + 'px;width:' + w + 'px;height:' + h + 'px', role: 'img', 'aria-label': 'Interest climbs to ' + st.interest.say + ' by ' + ends + ' while nothing comes off the loan' });
		for (j = 1; j < N; j++) if ((NOW + j) % 12 === 11 && !phone && j < N - 5) says.push([j, 'by Dec ' + Math.floor((NOW + j) / 12)]); says.push([N, 'by ' + ends]);
		says.forEach(function (q, i) { var last = i === says.length - 1, n = el('span', 'x-by', [el('b', '', cash(paid(NOW + q[0]))), el('span', '', q[1])], { css: 'left:' + Math.min(w, ridge.x(NOW + q[0]) - xa) + 'px;bottom:' + (h * q[0] / N + 6) + 'px' }); if (last) n.classList.add('last'); wedge.appendChild(n); K.play(n, [{ opacity: 0, transform: 'translate(-100%,10px)' }, { opacity: 1, transform: 'translate(-100%,0)' }], 260, { delay: 160 + i * 110 }); });
		scene.appendChild(wedge); K.play(climb, [{ transform: 'translateX(-100%)' }, { transform: 'none' }], 560); D.put(H.t, st.interest.say + ' of interest to come'); D.put(H.s, 'Drawn to the same scale as the loan. None of it comes off the loan itself.');
	}

	/* ---------- where the walker is, said everywhere at once ---------- */
	function tell(quiet) {
		if (open && at !== NOW) { look(false); return; } var q = line(at), on = !!END && at >= END, v = left(at); if (open) return;
		D.put(H.t, q[0]); D.put(H.s, q[1]); D.put(H.fig, at === NOW ? R.value.say : cash(v)); D.put(H.alt, on ? (IN ? '£0' : '₹0') : at === NOW || !sched ? R.alt.say : ''); D.put(H.note, at === NOW ? R.valueNote : 'left in ' + D.sayMonth(at));
		if (END) { H.prev.disabled = at <= NOW; H.next.disabled = on; D.put(H.all.firstChild, on ? (phone ? 'Today' : 'Back to today') : (phone ? 'To ' : 'Walk to ') + ends); H.all.setAttribute('aria-label', on ? 'Back to today' : 'Walk to ' + ends); H.all.classList.toggle('back', on); if (H.far) { D.put(H.far.firstChild, on ? 'Back to today' : 'Walk to ' + ends); H.far.classList.toggle('back', on); } }
		stage.classList.toggle('free', on); if (!!S.on1 !== on) { S.on1 = on; S.hush = quiet || K.reduced() ? 0 : performance.now() + 820; if (S.hush) setTimeout(plate, 860); } sky.free('loan', on, quiet ? 0 : 1050); K.$$('[data-stat],[data-ev]').forEach(function (n) { var k = n.dataset.stat || n.dataset.ev; n.classList.toggle('p-on', on ? k === 'ends' || k === 'payoff' : !!cost && at > NOW && (k === 'payment' || k === 'interest')); }); if (cost && !D.hidden) K.$$('[data-stat=interest] b').forEach(function (n) { D.put(n, at === NOW ? st.interest.say : cash(cost - paid(at))); }); light(); plate();
	}
	function go(m, ms) { if (R.noend) return; m = clamp(NOW, m, END); if (open) look(false); ridge.go(m, ms == null ? 220 : ms); }

	/* ---------- start, again, and the arrival ---------- */
	function all() {
		phone = !Sheet.wide(); D.above(phone); mid = !phone && stage.parentNode.clientWidth < 960; stage.classList.toggle('mid', mid); stage.classList.toggle('low', phone); stage.classList.toggle('noend', !!R.noend); stage.classList.toggle('level', LEVEL); D.empty($('back')); H.far = null; if (phone) $('back').appendChild(H.far = far()); else $('back').appendChild(el('a', 'r-back', [D.icon('left'), el('span', '', 'All debts')], { href: D.href('debts') }));
		$('back').className = phone ? 'x-back foot' : 'x-back'; D.put($('sum'), R.title + '. ' + R.value.say + ' ' + R.valueNote + '. ' + line(NOW).join('. ')); card(); size(); draw();
	}
	/* the app's own bar over the page is made for the home loan; for any other loan it says that one's name */
	(function () { var h = document.getElementById('page-title'), n = h && h.parentNode.querySelector('p, .sub, .mp-sub'); if (R.id === 'home_loan_2' || !h || !/^Home loan/.test(h.textContent)) return; h.textContent = R.title; if (n) n.textContent = R.sub || 'No end date on record'; K.$$('[data-testid="mp.page.ask"]').forEach(function (b) { b.setAttribute('aria-label', 'Ask about ' + R.title); }); })();
	function arrive() {
		if (K.reduced()) return; if (ridge.play) ridge.play(); sky.arrive(); K.$$('.x-mist', scene).forEach(function (n) { K.play(n, [{ transform: 'translateX(-70%)' }, { transform: 'none' }], 760); }); if (!D.hidden) K.roll(H.fig, 0, owed, cash, 700);
	}
	field(D.rec); D.draw(function (first) { at = first ? NOW : at; all(); if (first) arrive(); });
	K.onPlay(function () { D.shut(); at = NOW; all(); K.scroller.scrollTop = 0; arrive(); });
	window.H1 = { go: go, get sheet() { return sheet; }, get sky() { return sky; }, get at() { return at; }, get ridge() { return ridge; }, look: look };
})();
