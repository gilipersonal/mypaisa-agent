/* MA-496, option 1d, The range and the islands: what every page shares. window.D holds it. Loaded after the parts (Isle, Ridge, Sky, Sheet), before a page's own js.
   Words   D.el D.sv D.icon D.words D.put D.plain D.empty D.host D.say(text, to be read out) D.dots D.parts
   Amounts D.hidden, D.draw(go) runs go at once and again when amounts are hidden or shown or the page's width changes, D.eye(go) the same without the width
   Months  D.month('2030-01') D.sayMonth(m) D.today (the household's month) D.points(D.all.debts) -> { t, pts, now }   Colour  D.paint(tone, nth) D.field(node, tone, nth)
   Debts   D.nth[id] (the shade) D.what(debt, nth) (the island) D.short(debt or name) D.monthly D.frees D.sheets(debts, points, part) D.even(sheets) D.href(page, more)
   Made    D.chip D.more D.head D.stat D.stats D.pencil D.edit D.event D.events D.details D.side D.leaf D.creditCard D.slider D.record
   Sheets  D.pop(title, sub, body, from, tone, nth) a sheet over the page (Sheet.open), D.shut()
   Picture D.picker(o) the islands small, side by side; D.labels(host, list, o) at most five solid plates over a picture */
(function () {
	'use strict';
	var NS = 'http://www.w3.org/2000/svg', root = document.documentElement, redraw = [], eyes = [], dev = document.getElementById('device'), inside = dev && dev.shadowRoot;
	var D = (window.D = { hidden: false, all: K.all, rec: document.getElementById('rec'), phone: function () { return D.rec.clientWidth < 700; }, mid: function () { var w = D.rec.clientWidth; return w >= 700 && w < 1000; }, dark: function () { return root.classList.contains('t-dark'); } });
	var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], KIN = { Mortgage: 'c2', 'Home loan': 'c5', 'Car loan': 'c4', 'Personal loan': 'c3', 'Buy now, pay later': 'c1' };

	/* the day's own colours, read once from the tokens: by night a debt's field is a deeper mix of the same colour, not the pale line colour of the dark theme */
	(function () { var q = document.body.appendChild(document.createElement('i')), s; q.className = 't-light'; q.hidden = true; s = getComputedStyle(q); [['1', '--mp-chart-line'], ['2', '--mp-chart-2'], ['3', '--mp-chart-3'], ['4', '--mp-chart-4'], ['5', '--mp-chart-5']].forEach(function (k) { root.style.setProperty('--day-' + k[0], s.getPropertyValue(k[1]).trim()); }); q.remove(); })();
	function calm() { root.classList.toggle('p-calm', K.reduced()); } calm(); addEventListener('hashchange', calm);

	/* ---------- nodes and words ---------- */
	var IC = {
		pencil: ['M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z', 'm15 5 4 4'],
		right: ['m9 18 6-6-6-6'], left: ['m15 18-6-6 6-6'], down: ['m6 9 6 6 6-6'], up: ['m18 15-6-6-6 6'], x: ['M18 6 6 18', 'm6 6 12 12'], check: ['M20 6 9 17l-5-5'], done: ['M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Z', 'm9 12 2 2 4-4'],
		update: ['M12 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7', 'M18.375 2.625a1 1 0 0 1 3 3l-9.013 9.014a2 2 0 0 1-.853.505l-2.873.84a.5.5 0 0 1-.62-.62l.84-2.873a2 2 0 0 1 .506-.852z'],
		info: ['M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z', 'M12 16v-4', 'M12 8h.01'], clip: ['m16 6-8.414 8.586a2 2 0 0 0 2.829 2.829l8.414-8.586a4 4 0 1 0-5.657-5.657l-8.379 8.551a6 6 0 1 0 8.485 8.485l8.379-8.551'],
		calendar: ['M8 2v3', 'M16 2v3', 'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z', 'M3 9h18'], paid: ['M8 2v3', 'M16 2v3', 'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z', 'M3 9h18', 'm9 15 2 2 4-4'],
		drop: ['M12 17V3', 'm6 11 6 6 6-6', 'M19 21H5'], flag: ['M4 22V4a1 1 0 0 1 .4-.8A6 6 0 0 1 8 2c3 0 5 2 7.333 2q2 0 3.067-.8A1 1 0 0 1 20 4v10a1 1 0 0 1-.4.8A6 6 0 0 1 16 16c-3 0-5-2-8-2a6 6 0 0 0-4 1.528'],
		layers: ['M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83z', 'M2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12', 'M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17'],
		today: ['M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8', 'M3 3v5h5'], list: ['M8 6h13', 'M8 12h13', 'M8 18h13', 'M3 6h.01', 'M3 12h.01', 'M3 18h.01'], link: ['M9 17H7A5 5 0 0 1 7 7h2', 'M15 7h2a5 5 0 1 1 0 10h-2', 'M8 12h8'], open: ['M15 3h6v6', 'M10 14 21 3', 'M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6'],
		near: ['M19 11a8 8 0 1 1-16 0 8 8 0 0 1 16 0Z', 'm21 21-4.3-4.3', 'M11 8v6', 'M8 11h6'], away: ['M19 11a8 8 0 1 1-16 0 8 8 0 0 1 16 0Z', 'm21 21-4.3-4.3', 'M8 11h6'], grip: ['m9 7-5 5 5 5', 'm15 7 5 5-5 5'], people: ['M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2', 'M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z', 'M22 21v-2a4 4 0 0 0-3-3.87', 'M16 3.13a4 4 0 0 1 0 7.75'], sum: ['M9 17c2 0 2.8-1 2.8-2.8V10c0-2 1-3.300 3.200-3', 'M9 11.200h5.700', 'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z']
	};
	var MONEY = /([₹£][\d,]+(?:\.\d+)?k?|\d+(?:\.\d+)?%)/, sv = (D.sv = function (name, at, kids) {
		var n = document.createElementNS(NS, name); Object.keys(at || {}).forEach(function (k) { if (at[k] != null) n.setAttribute(k, at[k]); });
		(kids || []).forEach(function (k) { if (k) n.appendChild(k); }); return n;
	});
	D.icon = function (name, cls) { return sv('svg', { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true', 'class': 'p-ic ' + (cls || '') }, IC[name].map(function (d) { return sv('path', { d: d }); })); };
	/* a dot stays with the word before it; a day stays with its month, a month with its year */
	D.dots = function (t) { return String(t).replace(/ · /g, '\u00a0· ').replace(/\b(Mon|Tue|Wed|Thu|Fri|Sat|Sun) (?=\d)/g, '$1\u00a0').replace(/(\d) (?=(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\b)/g, '$1\u00a0').replace(/\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) (?=20\d\d)/g, '$1\u00a0').replace(/pre-EMI/g, 'pre\u2011EMI'); };
	/* words into a node; while amounts are hidden every amount and share goes behind the app's own mask (raw: a rate, which stays) */
	D.words = function (n, t, raw) {
		D.dots(t).split(MONEY).forEach(function (w, i) {
			if (i % 2 && D.hidden && !raw) { var m = document.createElement('span'); m.className = 'mp-mask'; m.dataset.ccy = w[0] === '₹' ? 'INR' : w[0] === '£' ? 'GBP' : 'none'; n.appendChild(m); }
			else if (w) n.appendChild(document.createTextNode(w));
		}); return n;
	};
	D.plain = function (t) { return D.hidden ? String(t).replace(/[₹£][\d,]+(?:\.\d+)?k?|\d+(?:\.\d+)?%/g, 'hidden') : String(t); };
	D.empty = function (n) { while (n && n.firstChild) n.firstChild.remove(); return n; };
	D.put = function (n, t, raw) { return D.words(D.empty(n), t, raw); };
	var el = (D.el = function (tag, cls, kids, at) {
		var n = document.createElement(tag); at = at || {}; if (cls) n.className = cls;
		[].concat(kids == null ? [] : kids).forEach(function (k) { if (typeof k === 'string') D.words(n, k, at.raw); else if (k) n.appendChild(k); });
		Object.keys(at).forEach(function (k) { if (k === 'css') n.style.cssText = at.css; else if (k === 'go') n.addEventListener('click', at.go); else if (k === 'aria-label') n.setAttribute(k, D.plain(at[k])); else if (k !== 'raw' && at[k] != null) n.setAttribute(k, at[k]); });
		return n;
	});
	D.host = function (name) { return K.$('[data-host="' + name + '"]'); };
	/* read out, never seen: a page that has data-host="status" uses it, else one is made */
	D.say = function (t) { var s = D.host('status') || document.body.appendChild(el('p', 'sr-only', null, { role: 'status', 'data-host': 'status' })); s.textContent = D.plain(t); };

	/* the app's own header: a dot stays with the word before it, and a name too long for its button gives way to plain words */
	K.$$('.mp-pagehead *, .mp-pagepad header *').forEach(function (n) { Array.prototype.forEach.call(n.childNodes, function (q) { if (q.nodeType === 3 && !D.rec.contains(q) && / · /.test(q.data)) q.data = D.dots(q.data); }); });
	(function () { var a = K.$('.askp-t'); if (a && a.scrollWidth > a.clientWidth + 1) a.textContent = K.page === 'card' ? 'Ask about this card' : 'Ask about this loan'; })();

	/* ---------- drawing again: when amounts are hidden or shown, and when the width of the page changes ---------- */
	D.draw = function (go) { redraw.push(go); go(true); };
	D.eye = function (go) { eyes.push(go); };
	function again(why) { K.stop(); redraw.forEach(function (go) { go(false, why); }); }
	var tog = K.$('[data-testid="mp.head.hide"]') || (inside && inside.querySelector('[aria-label="Hide amounts"]'));
	D.hide = function (on) { D.hidden = on; root.classList.toggle('p-hid', on); if (tog) { tog.setAttribute('aria-pressed', on); var s = K.$('span', tog); if (s && /amounts/.test(s.textContent)) s.textContent = on ? 'Show amounts' : 'Hide amounts'; } };
	if (tog) tog.addEventListener('click', function () { D.hide(!D.hidden); eyes.forEach(function (go) { go(D.hidden); }); again('hide'); });
	if (location.hash.indexOf('hide') > 0) D.hide(true);
	var wide = D.rec.clientWidth; new ResizeObserver(function () { var w = D.rec.clientWidth; if (w && Math.abs(w - wide) > 1) { wide = w; again('width'); } }).observe(D.rec);
	/* a page's own record tries other households by its hash: #few (2 debts), #many (25), #none */
	D.trial = (location.hash.match(/few|many|none/) || [''])[0];
	/* one of the round's own pages, with the theme and the rest of the hash the reader is in: D.href('mortgage') */
	D.href = function (page, more) { return '1d-' + page + '-' + K.device + '.html#' + [D.dark() ? 'dark' : 'light'].concat(['calm', 'flat', 'hide'].filter(function (k) { return k === 'hide' ? D.hidden : location.hash.indexOf(k) > 0; })).join('-') + (more ? '-' + more : ''); };
	/* which page a debt has, and the way to it: the mortgage and the card have their own, every other loan is told by the home loan's page, asked for by its id */
	D.page = function (id) { return { mortgage: 'mortgage', home_loan_2: 'homeloan', card: 'card' }[id] || (D.debt(id) ? 'homeloan' : ''); };
	D.to = function (id) { var p = D.page(id); return p ? D.href(p, p === 'homeloan' && id !== 'home_loan_2' ? 'loan=' + id : '') : ''; };
	/* on a phone the picture's sky goes on up behind the page's own heading and its buttons: one sky, no edge */
	(inside || document).addEventListener('focusin', function (e) { var n = e.target; if (!n.closest || !n.matches(':focus-visible') || !n.closest('.sht:not(.sht-card, .sht-win) > .sht-body')) return; setTimeout(function () { if (n.matches(':focus')) n.scrollIntoView({ block: 'nearest', behavior: K.reduced() ? 'auto' : 'smooth' }); }, 420); });
	D.above = function (on) { var h = document.getElementById('page-title'); if (h && !h.firstElementChild) h.textContent = h.textContent.split(' \u00b7 ').join('\u00a0\u00b7 '); /* the dot stays with the word before it */ var at = inside ? inside.getElementById('dev') : document.getElementById('main'); if (at) at.style.background = on ? 'var(--air)' : ''; root.classList.toggle('p-air', !!on); };

	/* ---------- months: whole numbers, year * 12 + month - 1 ---------- */
	D.month = function (ym) { return +ym.slice(0, 4) * 12 + +ym.slice(5, 7) - 1; };
	D.sayMonth = function (m) { return MON[((m % 12) + 12) % 12] + ' ' + Math.floor(m / 12); };
	D.readMonth = function (say) { var p = String(say).match(/(\w{3})\w* (\d{4})/); return p && MON.indexOf(p[1]) >= 0 ? +p[2] * 12 + MON.indexOf(p[1]) : null; };
	/* today and then every month of the server's schedule: { t: months, pts: [{ say, left, loans }], now }. The first is today, a month before the first payment to come */
	D.points = function (all) { var S = all.schedule, now = { say: 'today', left: all.total.n, loans: {} }; all.debts.forEach(function (d) { if (d.last_month_owed) now.loans[d.id] = d.in_pounds.n; }); return { t: [D.month(S[0].month) - 1].concat(S.map(function (p) { return D.month(p.month); })), pts: [now].concat(S), now: D.month(S[0].month) - 1 }; };

	/* ---------- a debt: its colour, its shade, its island, its short name ---------- */
	/* a kind is a colour; the second and third of a kind go deeper (the shades are in the css, for day and for night) */
	D.paint = function (tone, nth) { return 'var(--k' + (/^c[1-5]$/.test(tone || '') ? tone[1] + ['', 'b', 'c', 'd'][(nth || 0) % 4] : '0') + ')'; };
	/* a node (a card, a sheet's box) wears a debt's colour: --c its field, --on what reads on it */
	D.field = function (n, tone, nth) { var c = D.paint(tone, nth); n.style.setProperty('--c', c); if (n.classList.contains('sht')) { n.style.setProperty('--sht-field', c); n.style.setProperty('--sht-on', 'var(--mp-hero-ink)'); if (!n.dataset.tone) n.dataset.tone = 'hero'; } return n; };
	/* a home loan of which only a part is drawn yet (the record calls its payment pre-EMI) */
	D.drawing = function (d) { return !!d.being_drawn || /pre-EMI/i.test([d.note, d.name, d.title, d.line].join(' ')); };
	/* the island: from the kind and the place among its kind, never from the name. nth counts from 0 and leaves out the loans still being drawn */
	var LOOK = { Mortgage: ['house'], 'Home loan': ['flats', 'tower'], 'Car loan': ['car', 'van'], 'Personal loan': ['letter', 'door'], 'Buy now, pay later': ['phone'], Card: ['raft'] };
	D.nth = {}; D.isle = {};
	D.know = function (debts) { var a = {}, b = {}; D.nth = {}; D.isle = {}; debts.forEach(function (d) { var k = d.kind, q = D.drawing(d) && k === 'Home loan'; D.nth[d.id] = a[k] = a[k] == null ? 0 : a[k] + 1; if (q) D.isle[d.id] = 'frame'; else D.isle[d.id] = look(k, (b[k] = b[k] == null ? 0 : b[k] + 1)); }); };
	function look(kind, n) { var p = LOOK[kind] || ['parcel']; return p[n % p.length]; }
	D.what = function (d, nth) { if (nth == null && D.isle[d.id]) return D.isle[d.id]; if (d.kind === 'Home loan' && D.drawing(d)) return 'frame'; return look(d.kind, nth || 0); };
	D.know(K.all.debts.debts);
	D.debt = function (id) { return K.all.debts.debts.filter(function (d) { return d.id === id; })[0] || null; };
	/* 'Park Road', 'Mortgage', 'Harbour'; given only a name, what follows its dot */
	D.short = function (d) { if (typeof d === 'string') { var a = d.split(' · '); return a[1] || a[0]; } if (d.kind === 'Mortgage') return 'Mortgage'; var m = d.name.match(/\(([^,)]+)/); if (m) return m[1]; if (d.kind === 'Car loan') return d.name.split(' · ')[0]; return d.name.split(' · ').pop(); };
	/* what a debt gives back each month when it ends: only the amounts its own record states */
	D.monthly = function (d) { var m = /([£₹][\d,]+) a month/.exec(d.note); return m ? m[1] : ''; };
	D.frees = function (list) { var a = list.map(D.monthly); return a.every(Boolean) && a.length ? 'frees ' + a.join(' and ') + ' a month' : ''; };
	/* the first month nothing more is owed on it: the one after its last month owed; null while the record has no end */
	D.end = function (d) { return d.last_month_owed ? D.month(d.last_month_owed) + 1 : null; };
	/* debts and the server's schedule into sheets of paper: the last to end lies at the bottom, the first to end on top. part: { id: 0.5 } for a member's share */
	D.sheets = function (debts, points, part) {
		return debts.filter(function (d) { return d.last_month_owed; }).map(function (d) {
			var f = part ? part[d.id] || 0 : 1; return { id: d.id, name: d.name, d: d, tone: d.tone, nth: D.nth[d.id] || 0, end: D.month(d.last_month_owed) + 1, v: points.map(function (p) { return f * (p.loans[d.id] || 0); }) };
		}).filter(function (s) { return s.v[0] > 0; }).sort(function (a, b) { return b.end - a.end || b.v[0] - a.v[0]; });
	};
	/* while amounts are hidden every sheet is as thick as the next and level to its last month: only the dates are true, and the key says so */
	D.even = function (sheets, total) { total = total || 1; return sheets.map(function (s) { var c = Object.assign({}, s); c.v = s.v.map(function (v) { return v > 0 ? total / sheets.length : 0; }); return c; }); };

	/* ---------- the credit card, drawn as a card: 1a's paper hills in the hero's navy; it carries only what is on record ---------- */
	D.creditCard = function (o) {
		var s = sv('svg', { viewBox: '0 0 300 189', preserveAspectRatio: 'xMidYMid slice', 'aria-hidden': 'true' }), i;
		s.appendChild(sv('rect', { width: 300, height: 189, 'class': 'cc-0' })); for (i = 4; i > 0; i--) s.appendChild(sv('circle', { cx: 236, cy: 150, r: 26 + i * 30, 'class': 'cc-r', style: '--p:' + (34 - i * 6) + '%' }));
		s.appendChild(sv('circle', { cx: 236, cy: 150, r: 25, 'class': 'cc-sun' })); s.appendChild(sv('path', { d: 'M0 150 L46 108 L78 134 L120 88 L176 146 L206 128 L300 170 V189 H0 Z', 'class': 'cc-1' })); s.appendChild(sv('path', { d: 'M120 88 L128 108 L120 118 L132 146 H176 Z M46 108 L52 124 L48 150 H78 V134 Z', 'class': 'cc-1l' })); s.appendChild(sv('path', { d: 'M0 172 L60 150 L130 171 L200 158 L300 176 V189 H0 Z', 'class': 'cc-2' }));
		var chip = sv('svg', { 'class': 'cc-chip', viewBox: '0 0 34 26', 'aria-hidden': 'true' }, [sv('rect', { x: 0.75, y: 0.75, width: 32.5, height: 24.5, rx: 5, 'class': 'cc-c' }), sv('path', { d: 'M0 9 H11 M0 17 H11 M34 9 H23 M34 17 H23 M11 1 V25 M23 1 V25 M11 13 H23', 'class': 'cc-l' })]);
		var wave = sv('svg', { 'class': 'cc-wave', viewBox: '0 0 20 24', 'aria-hidden': 'true' }, [sv('path', { d: 'M3 8 a7 7 0 0 1 0 8 M8 5 a12 12 0 0 1 0 14 M13 2 a17 17 0 0 1 0 20' })]);
		return el('div', 'p-cc' + (o.small ? ' small' : ''), [s, o.small ? null : el('b', 'cc-n', o.name), chip, o.small ? null : wave, o.small ? null : el('span', 'cc-w', o.who)], { 'data-drawn': '1' });
	};

	/* ---------- made parts ---------- */
	/* a note in its own parts: a part that opens a line loses its dot (the box clips it) */
	D.parts = function (text, cls) { return el('span', 'p-parts ' + (cls || ''), el('span', '', text.split(' · ').map(function (q) { return el('span', '', q); }))); };
	/* a leaf off the calendar: 'Sat 5 Dec' or '5 Dec', in a debt's colour (D.paint) or the hero's */
	D.leaf = function (text, paint) { var p = text.split(' '); return el('span', 'p-leaf', [el('i', '', p[2] || p[1] || p[0]), el('b', '', p[2] ? p[1] : p[1] ? p[0] : ''), el('span', '', p[2] ? p[0] : '')], { css: paint ? '--c:' + paint : null }); };
	D.chip = function (text, tone, ic) { return el('span', 'mp-chip mp-' + (tone || 'neutral'), [ic ? D.icon(ic, 's') : null, el('span', '', text)]); };
	D.more = function (text, go) { return el('button', 'p-more', [el('span', '', text), D.icon('right')], { type: 'button', 'aria-haspopup': 'dialog', go: go }); };
	/* a card's head: its name, and one quiet line or a control on the right */
	D.head = function (title, aside, id) { return el('header', 'p-hd', [el('h2', 'mp-hl', title, { id: id }), typeof aside === 'string' ? el('span', 'mp-foot mp-ink2', aside) : aside]); };
	/* stats: label, figure, note; the pencil only where the record may be corrected */
	D.stat = function (r) { return el('div', 'p-st' + (r.edit ? ' ed' : ''), [el('span', 'p-lab', r.label), el('b', '', r.say, { raw: r.id === 'rate' ? 1 : null }), r.note ? el('span', 'p-lab', r.note, { raw: /%/.test(r.note) && !/[£₹]/.test(r.note) ? 1 : null }) : null, r.edit ? D.pencil(r.label, r.say) : null], { 'data-stat': r.id }); };
	D.stats = function (rows) { return el('div', 'p-sts', rows.map(D.stat), { css: '--n:' + rows.length }); };
	D.pencil = function (label, now) { return el('button', 'p-pen', D.icon('pencil'), { type: 'button', 'aria-label': 'Correct ' + label.toLowerCase(), 'aria-haspopup': 'dialog', go: function (e) { D.edit(label, now, e.currentTarget); } }); };
	D.edit = function (label, now, from) {
		var i = el('input', 'p-in', null, { type: 'text', id: 'p-in', autocomplete: 'off' }), f = el('form', 'p-form', [el('label', 'p-lab', label, { 'for': 'p-in' }), i, el('p', 'p-lab', 'The change is kept in the log, with who made it.'), el('div', 'p-acts', [el('button', 'mp-btn mp-btn-tinted', 'Cancel', { type: 'button', go: function () { D.shut(); } }), el('button', 'mp-btn p-save', 'Save', { type: 'submit' })])]);
		i.value = D.hidden ? '' : now || ''; f.addEventListener('submit', function (e) { e.preventDefault(); D.shut(); }); D.pop((now ? 'Correct ' : 'Add ') + label.charAt(0).toLowerCase() + label.slice(1), now ? 'On record: ' + now : 'Not on record yet', f, from); i.focus(); if (i.value) i.select();
	};
	D.event = function (r, ic, go) { return el('li', 'p-ev', [el('span', 'mp-icontile tl', D.icon(ic, 's')), el('div', 'p-ev-t', [el('span', 'nm', r.title), el('span', 'p-lab', r.note)]), el('div', 'p-ev-v', [r.next ? el('span', 'tinychip info', 'Next') : null, el('b', '', r.say)])], { 'data-ev': r.id }); };
	/* events into data-host="events": the first few on the page, all of them behind `all` { text, go }, the button in the head */
	D.EVIC = { next: 'calendar', last: 'paid', paid: 'paid', overpaid: 'drop', fixed: 'flag', payoff: 'flag', first: 'flag', statement: 'clip' };
	D.events = function (R, few, all) { var h = D.empty(D.host('events')); h.appendChild(D.head('Events', all ? el('button', 'p-all', [el('span', '', all.text), D.icon('right')], { type: 'button', 'aria-haspopup': 'dialog', go: all.go }) : R.events.aside)); h.appendChild(el('ul', 'r-ev', R.events.rows.slice(0, few || 9).map(function (r) { return D.event(r, D.EVIC[r.id] || 'calendar'); }))); return h; };
	/* the details: what is on record has a line; what is not is one line that says how many, and opens */
	D.details = function (R) {
		var none = R.details_not_on_record, out = R.details_on_record.map(function (r) { return el('div', 'p-dl', [el('span', 'p-lab', r.label.replace('Matures or ends', 'Last payment')), el('b', '', r.say), r.edit ? D.pencil(r.label, r.say) : null]); });
		if (none.length) out.push(el('button', 'p-dl go', [el('span', 'p-lab', R.details_on_record.length ? 'Other details' : 'Key details'), el('b', '', none.length + ' not on record'), D.icon('right')], { type: 'button', 'aria-haspopup': 'dialog', go: function (e) { D.pop('Key details', none.length + ' not on record. ' + R.details_note, el('ul', 'p-list', none.map(function (r) { return el('li', 'p-dl', [el('b', '', r.label), el('span', 'p-lab', r.edit ? 'not on record' : 'comes from a document'), r.edit ? D.pencil(r.label, '') : null]); })), e.currentTarget); } }));
		var i = R.files.empty.indexOf('. '); out.push(el('button', 'p-dl go', [el('span', 'p-lab', 'Files'), el('b', '', R.files.empty.slice(0, i)), D.icon('clip')], { type: 'button', 'aria-haspopup': 'dialog', go: function (e) { D.pop('Files', R.files.empty.slice(0, i), el('p', 'p-say', R.files.empty.slice(i + 2)), e.currentTarget); } }));
		return el('div', 'p-dls', out);
	};
	D.side = function (R, more) { var h = D.empty(D.host('details')), say = R.stats.note || more; h.appendChild(D.details(R)); if (say) h.appendChild(el('p', 'p-note r-note', [D.icon('info'), el('span', '', say, { raw: 1 })])); return h; };

	/* ---------- the sheet over the page: ../MA-497/kit/sheet.js's, wearing a debt's colour when it is told one. tone: 'c1' to 'c5', 'hero' for the card, or none ---------- */
	D.pop = function (title, sub, body, from, tone, nth) { var o = Sheet.open({ title: D.words(document.createDocumentFragment(), title), sub: sub ? D.words(document.createDocumentFragment(), sub) : null, body: body, from: from || document.activeElement, tone: /^c[1-5]$/.test(tone || '') ? tone : tone ? 'hero' : null }); o.node.classList.add('p-up'); if (tone) D.field(o.node, tone, nth); return o; };
	D.shut = D.close = function () { var o = Sheet.now(); if (o) o.close(); };

	/* ---------- a slider that answers a finger, a mouse and the arrow keys. o: { max, marks: [{ at, tone, nth }], label, say(v), on(v) } -> node with .set(v) ---------- */
	D.slider = function (o) {
		var knob = el('i', 'knob', D.icon('grip')), fill = el('i', 'fill'), rail = el('div', 'rail', [fill].concat((o.marks || []).map(function (m) { return el('i', 'mk', null, { css: 'left:' + 100 * m.at / o.max + '%;--c:' + D.paint(m.tone, m.nth) }); })).concat(knob)), n = el('div', 'p-slider', rail, { role: 'slider', tabindex: '0', 'aria-label': o.label, 'aria-valuemin': 0, 'aria-valuemax': o.max, 'data-hold': '1' }), v = 0, down = false;
		n.set = function (x) { v = Math.max(0, Math.min(o.max, x)); fill.style.transform = 'scaleX(' + v / o.max + ')'; knob.style.left = 100 * v / o.max + '%'; n.setAttribute('aria-valuenow', v); n.setAttribute('aria-valuetext', D.plain(o.say(v))); };
		function to(x) { x = Math.max(0, Math.min(o.max, x)); if (x === v) return; n.set(x); o.on(x, 'drag'); }
		function at(e) { var r = rail.getBoundingClientRect(); to(Math.round(o.max * (e.clientX - r.left) / r.width)); }
		n.addEventListener('pointerdown', function (e) { down = true; try { n.setPointerCapture(e.pointerId); } catch (x) { /* a made-up pointer */ } at(e); }); n.addEventListener('pointermove', function (e) { if (down) at(e); }); ['pointerup', 'pointercancel'].forEach(function (k) { n.addEventListener(k, function () { down = false; }); });
		n.addEventListener('keydown', function (e) { var s = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 12, PageDown: -12 }[e.key]; if (s) { e.preventDefault(); to(v + s); } else if (e.key === 'Home') { e.preventDefault(); to(0); } else if (e.key === 'End') { e.preventDefault(); to(o.max); } });
		n.set(0); return n;
	};

	/* ---------- the picker: the islands small, side by side, a name and what is owed under each; the front one stands in a frame of its own colour. Tabs: arrows move ----------
	   D.picker({ items: [{ id, name, say, what, tone, nth, label }], front, go(id), label, size }) -> node with set(id), tell(id, say, gone) and fill(items) */
	D.picker = function (o) {
		var box = el('div', 'p-pick', null, { role: 'tablist', 'aria-label': o.label || 'The loans', 'data-hold': '1', 'data-scrolls': '1' }), tabs = {}, items = [], now = null, size = o.size || 60;
		function fill(list) {
			D.empty(box); tabs = {}; items = list; list.forEach(function (q) {
				var pic = el('span', 'pic', Isle.picture(q.what, q.tone, size), { css: 'width:' + size + 'px;height:' + size + 'px', 'aria-hidden': 'true' }), b = el('button', 'tab', [pic, el('span', 'nm', q.name), el('b', '', q.say)], { type: 'button', role: 'tab', 'data-pick': q.id, 'aria-selected': 'false', tabindex: '-1', css: '--c:' + D.paint(q.tone, q.nth), 'aria-label': q.label || q.name + ', ' + q.say, go: function () { o.go(q.id); } });
				tabs[q.id] = b; box.appendChild(b);
			}); set(o.front && tabs[o.front] ? o.front : now && tabs[now] ? now : list.length ? list[0].id : null, true);
		}
		function set(id, quiet) {
			if (!tabs[id]) return; var was = now; now = id; o.front = id; Object.keys(tabs).forEach(function (k) { tabs[k].setAttribute('aria-selected', k === id); tabs[k].tabIndex = k === id ? 0 : -1; });
			if (box.scrollWidth <= box.clientWidth + 1) return; var b = tabs[id], x = b.offsetLeft - (box.clientWidth - b.offsetWidth) / 2; if (quiet || was === id || K.reduced()) box.scrollLeft = x; else box.scrollTo({ left: x, behavior: 'smooth' });
		}
		box.addEventListener('keydown', function (e) { var i = items.findIndex(function (q) { return q.id === now; }), k = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: items.length - 1 }[e.key]; if (k == null) return; e.preventDefault(); k = Math.max(0, Math.min(items.length - 1, k)); if (k !== i) o.go(items[k].id); if (tabs[items[k].id]) tabs[items[k].id].focus({ preventScroll: true }); });
		box.set = set; box.fill = fill; box.tell = function (id, say, gone) { var b = tabs[id]; if (!b) return; D.put(K.$('b', b), say); b.classList.toggle('gone', !!gone); }; fill(o.items); requestAnimationFrame(function () { set(now, true); }); return box;
	};

	/* ---------- labels: at most five solid plates over a picture, real buttons, clear of each other and of what they name ----------
	   var L = D.labels(host, [{ id, text, sub, x, y, r, tone, nth, side, go, label }], { avoid(): [{ l, t, r, b }], pad }); L.put(list) moves them, L.free(). The first in the list
	   is placed first; one that has no clear place is left out for now. side: 'up' (over it, unless told), 'down', 'left', 'right', the first place that is tried, or with only: true the one place it has; r: the reach of what it names */
	D.labels = function (host, list, o) {
		o = o || {}; var box = el('div', 'p-labels'), nodes = {}, m = o.pad == null ? 8 : o.pad, L = {}; host.appendChild(box);
		function make(q) { var n = el(q.go ? 'button' : 'span', 'p-plate', null, q.go ? { type: 'button' } : {}); if (q.go) n.addEventListener('click', function (e) { var c = nodes[q.id]; if (c && c.q.go) c.q.go(e); }); box.appendChild(n); return (nodes[q.id] = { n: n, q: q, key: '' }); }
		function hits(a, b, g) { return a.l < b.r + g && b.l < a.r + g && a.t < b.b + g && b.t < a.b + g; }
		L.put = function (list) {
			var W = host.clientWidth, H = host.clientHeight, laid = (o.avoid ? o.avoid() : []).slice(), seen = {}; list = list.filter(Boolean).slice(0, 5);
			list.forEach(function (q) {
				var c = nodes[q.id] || make(q), key = [q.text, q.sub, q.tone, q.nth, D.hidden].join('|'); c.q = q; seen[q.id] = true;
				if (c.key !== key) { c.key = key; D.empty(c.n).appendChild(el('span', 't', q.text)); if (q.sub) c.n.appendChild(el('span', 's', q.sub)); c.n.style.setProperty('--c', D.paint(q.tone, q.nth)); c.n.classList.toggle('dyed', !!q.tone); if (q.label) c.n.setAttribute('aria-label', D.plain(q.label)); c.w = c.n.offsetWidth; c.h = c.n.offsetHeight; }
				var w = c.w, h = c.h, r = (q.r || 0) + 9, all = { up: [q.x - w / 2, q.y - r - h], down: [q.x - w / 2, q.y + r], right: [q.x + r, q.y - h / 2], left: [q.x - r - w, q.y - h / 2] }, order = q.only ? [q.side] : [c.side, q.side || 'up', 'up', 'right', 'left', 'down'].filter(function (s, i, a) { return s && a.indexOf(s) === i; }), put = null;
				if (q.side && c.side !== q.side) order = [q.side].concat(order.filter(function (s) { return s !== q.side; }));
				order.some(function (s) { var x = Math.max(m, Math.min(W - w - m, all[s][0])), y = Math.max(m, Math.min(H - h - m, all[s][1])), b = { l: x, t: y, r: x + w, b: y + h }, own = { l: q.x - (q.r || 0), r: q.x + (q.r || 0), t: q.y - (q.r || 0), b: q.y + (q.r || 0) }; if (hits(b, own, 2) || laid.some(function (z) { return hits(b, z, 6); })) return false; put = { s: s, b: b }; return true; });
				c.n.classList.toggle('off', !put); c.n.toggleAttribute('inert', !put); if (!put) return; c.side = put.s; c.n.dataset.side = put.s; laid.push(put.b); c.n.style.transform = 'translate3d(' + put.b.l.toFixed(1) + 'px,' + put.b.t.toFixed(1) + 'px,0)'; c.n.style.setProperty('--tip', Math.max(16, Math.min((put.s === 'up' || put.s === 'down' ? w : h) - 16, put.s === 'up' || put.s === 'down' ? q.x - put.b.l : q.y - put.b.t)).toFixed(1) + 'px');
			});
			Object.keys(nodes).forEach(function (id) { if (!seen[id]) { nodes[id].n.remove(); delete nodes[id]; } });
		};
		L.box = box; L.node = function (id) { return nodes[id] && nodes[id].n; }; L.free = function () { box.remove(); }; L.put(list || []); return L;
	};

	/* ---------- a record's own page: the way back, Update, its name and figure, the strip of stats ----------
	   Fills whichever of these hosts the page has: back, acts, plaque, stats. Gives { fig, alt, note, light(ids) } */
	D.record = function (R, tone, nth) {
		D.rec.style.setProperty('--c', D.paint(tone, nth));
		var r = {}, h = D.host('plaque'), back = D.host('back'), acts = D.host('acts'), st = D.host('stats');
		if (back) D.empty(back).appendChild(el('a', 'r-back', [D.icon('left'), el('span', '', 'All debts')], { href: D.href('debts') }));
		if (acts) D.empty(acts).appendChild(D.update(R));
		r.fig = el('span', 'fig', R.value.say); r.note = el('span', 'nt', R.valueNote); r.alt = el('span', 'fig2', R.alt ? R.alt.say : ''); var on = R.sub.split(' · ')[0], lone = /^On /.test(on);
		if (h) { D.empty(h).appendChild(el('p', 'p-lab', R.over + (lone ? ' · ' + on.replace('On', 'on') : ''))); h.appendChild(el('h2', 'r-ttl', R.title)); h.appendChild(el('div', 'figs', [r.fig, R.alt ? r.alt : null, r.note])); if (R.chips) h.appendChild(el('div', 'r-chips', D.chips(R))); }
		if (st) D.empty(st).appendChild(D.stats(R.stats.rows));
		r.light = function (ids) { K.$$('[data-stat],[data-ev]').forEach(function (n) { n.classList.toggle('p-on', !!ids && ids.split(' ').indexOf(n.dataset.stat || n.dataset.ev) >= 0); }); };
		return r;
	};
	D.chips = function (R) { return (R.chips || []).map(function (c) { return D.chip(c.text, c.tone, c.tone === 'add' ? 'check' : c.tone === 'pause' ? 'info' : 'calendar'); }); };
	D.update = function (R) { return el('button', 'r-btn', [D.icon('update'), el('span', '', 'Update'), el('span', 'sr-only', R.update.replace('Update', ''))], { type: 'button', 'aria-haspopup': 'dialog', go: function (e) { D.edit(R.valueNote[0].toUpperCase() + R.valueNote.slice(1), R.value.say, e.currentTarget); } }); };
})();
