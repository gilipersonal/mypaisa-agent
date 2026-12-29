/* MA-501, option 2b on Debts: the loans and the card as Find reads them, their small pictures (Isle), and the way from an answer to the range. */
(function () {
	'use strict';
	var K = window.K, D = window.D, Debts = window.Debts, Isle = window.Isle, Find = window.Find, Sheet = window.Sheet, trial = D.trial;

	/* the page's own trials: #few 2 debts, #many 24 loans and the card, #none; a copy is told apart by its number, as on the page */
	var list = K.data.debts, some = list.filter(function (d) { return d.last_month_owed; }), use = list;
	if (trial === 'few') use = list.filter(function (d) { return d.id === 'home_loan_2' || d.id === 'car'; }); if (trial === 'none') use = [];
	if (trial === 'many') { use = some.slice(); for (var i = 0; use.length < 24; i++) { var c = JSON.parse(JSON.stringify(some[1 + i % 8])); c.id += '_x' + i; c.name = c.name.replace(/\)$/, ' ' + (i + 2) + ')').replace(/([^)\d])$/, '$1 ' + (i + 2)); use.push(c); } use = use.concat(list.filter(function (d) { return d.kind === 'Card'; })); }
	if (use.length <= 5) return;

	var TYPES = [
		{ id: 'Mortgage', name: 'Mortgage', each: 'Mortgage', one: 'mortgage', many: 'mortgages', words: ['mortgage', 'house', 'property'], narrow: ['home'] },
		{ id: 'Home loan', name: 'Home loans', each: 'Home loan', one: 'home loan', many: 'home loans', words: ['home loan', 'house', 'property'], narrow: ['flat', 'emi'] },
		{ id: 'Car loan', name: 'Car loans', each: 'Car loan', one: 'car loan', many: 'car loans', words: ['car loan', 'vehicle', 'motor'], narrow: ['auto', 'van'] },
		{ id: 'Personal loan', name: 'Personal loans', each: 'Personal loan', one: 'personal loan', many: 'personal loans', words: ['personal loan'], narrow: [] },
		{ id: 'Buy now, pay later', name: 'Buy now, pay later', each: 'Buy now, pay later', one: 'plan', many: 'plans', words: ['buy now pay later', 'bnpl', 'instalment'], narrow: ['phone', 'klarna'] },
		{ id: 'Card', name: 'Cards', each: 'Credit card', one: 'card', many: 'cards', words: ['credit card'], narrow: [] }
	], WHO = { Akash: 1, Mashu: 1, Mani: 1, Joint: 1 }, year = +String(D.sayMonth(D.today)).slice(-4);

	var rows = use.map(function (d) {
		var note = d.note.split(' \u00b7 '), card = d.kind === 'Card', end = card ? null : D.end(d), y = end ? Math.floor(end / 12) : 0, m = end ? end % 12 : null, date = end ? D.sayMonth(end) : '', paren = d.name.match(/\(([^,)]+)[^)]*\)/), parts = d.name.replace(/\s*\([^)]*\)/, '').split(' \u00b7 '), held = card ? parts[0].replace(/ card$/, '') : parts[1] || '', place = paren ? paren[1] : '';
		var name = place || (parts[1] ? d.kind === 'Mortgage' ? 'Mortgage' : parts[1] : parts[0]), pay = D.monthly(d), planned = /to be paid off/.test(d.note), tags = [], back = d.repaid ? d.repaid.text : '';
		if (pay) tags.push({ id: 'pay', words: 'monthly payment', say: pay + ' a month' }); if (card) tags.push({ id: 'clear', words: 'paid full clear', say: 'Paid in full' }); if (!end && !card) tags.push({ id: 'open', words: 'open', say: 'No end date on record' });
		return { id: d.id, of: d.id, d: d, type: d.kind, name: name, held: held, who: WHO[note[0]] ? note[0] : '', where: d.country, line: '', year: y, month: m, on: end ? String(end + 100000) : '', ends: date ? (planned ? 'To be paid off ' : 'Ends ') + date : '', tags: tags, state: card ? 'Paid in full' : date ? '' : 'No end date on record', extra: place && /pre-EMI/i.test(d.name) ? [{ words: 'emi building', say: 'Being built' }] : [], worth: d.in_pounds.n, say: d.in_pounds.say, facts: card ? [['Whose', note[0] + ', ' + d.country], ['Balance', 'Paid in full']] : [['Whose', note[0] + ', ' + d.country], date ? [planned ? 'Planned payoff' : 'Ends', date] : pay ? ['Each month', pay] : ['Paid back', back || 'Not on record']] };
	});
	var first = {}; rows.forEach(function (r) { if (!first[r.type] || r.worth > first[r.type].worth) first[r.type] = r; }); TYPES = TYPES.filter(function (t) { return first[t.id]; });
	var stage = D.host('stage'), pic = D.host('pic'), hue = function (r) { return r.type === 'Card' ? 'hero' : r.d.tone; };

	window.Finder = Find({
		page: 'debts', year: year, one: 'debt', many: 'debts', hint: 'Find a debt, a type, a bank, a year', brief: 'Find a debt, type, bank or year', see: 'See it on the picture', types: TYPES, rows: rows, stage: stage,
		facets: [
			{ id: 'type', narrow: true, of: function (r) { return r.type; }, name: function (v) { return TYPES.filter(function (t) { return t.id === v; })[0].name; } },
			{ id: 'year', title: 'When it ends', narrow: true, order: 'up', of: function (r) { return r.year ? String(r.year) : ''; }, name: function (v) { return +v === year ? 'This year' : v; } },
			{ id: 'tag', title: 'What it asks', order: ['pay', 'clear', 'open'], of: function (r) { return r.tags.map(function (t) { return t.id; }); }, name: function (v) { return { pay: 'A payment each month', clear: 'Paid in full', open: 'No end date' }[v]; } },
			{ id: 'who', title: 'Whose', narrow: true, of: function (r) { return r.who; }, name: function (v) { return v; } },
			{ id: 'where', title: 'Where', narrow: true, of: function (r) { return r.where; }, name: function (v) { return v; } },
			{ id: 'held', title: 'Who holds it', least: 1, of: function (r) { return r.held; }, name: function (v) { return v; } }
		],
		/* what is not a debt may be an asset: the way there is offered, not guessed at */
		over: function (q) { return q.some(function (w) { return ['deposit', 'pension', 'investment', 'fund', 'share', 'cash', 'saving', 'fd', 'asset', 'isa', 'ppf'].indexOf(w) >= 0; }) ? { say: 'Deposits, pensions and the rest are on Assets.', go: 'Look on Assets', href: '2b-assets-' + K.device + '.html#' + (D.dark() ? 'dark' : 'light') } : null; },
		words: D.words, plain: D.plain, say: D.say, eye: D.eye, hidden: function () { return D.hidden; }, ask: function () { var a = K.$('[data-testid="mp.page.ask"]') || K.$('.askp'); if (a) a.click(); },
		paint: function (n, t, r) { n.classList.add('f-d'); r = r || first[t.id]; n.style.setProperty('--f', D.paint(hue(r), D.nth[r.d.id] || 0)); },
		/* on a card of its kind's own colour the thing is drawn in its pale shades; anywhere else in its own */
		pic: function (h, item, px) { var r = item.row || first[item.type.id], c = Isle.picture(D.what(r.d), r.d.tone, px, { on: px > 100 && r.type !== 'Card' }); while (h.firstChild) h.firstChild.remove(); c.style.width = c.style.height = '100%'; h.appendChild(c); },
		copy: function (h, item) { var r = item.row || first[item.type.id], was = h.firstChild, big = Isle.picture(D.what(r.d), r.d.tone, 420, { on: false }), box = document.createElement('div'), under = document.createElement('canvas'); under.width = was.width; under.height = was.height; under.getContext('2d').drawImage(was, 0, 0); box.style.cssText = 'position:relative;width:100%;height:100%'; [under, big].forEach(function (c) { c.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block'; box.appendChild(c); }); if (big.dataset.drawn) under.style.opacity = 0; else setTimeout(function () { under.style.opacity = 0; }, 180); return box; },
		ready: function (item) { var r = item.row || first[item.type.id]; Isle.picture(D.what(r.d), r.d.tone, 420, { on: false }); },
		at: function (item) {
			var r = item.row || first[item.type.id], h = pic.getBoundingClientRect(), k = h.width / (pic.clientWidth || 1); if (r.type === 'Card') { var n = K.$('[data-raft] canvas', pic) || K.$('[data-raft]', pic), b = n && n.getBoundingClientRect(); return b && b.width ? { x: b.left, y: b.top, w: b.width } : null; }
			var a = Debts.sky && Debts.sky.at(r.of); if (!a || !a.r) return null; var up = a.y - a.top, down = a.hook.y - a.y, s = Math.max(2 * a.r, up + down) * 1.035, cy = a.y + (down - up) / 2; return { x: h.left + k * (a.x - s / 2), y: h.top + k * (cy - s / 2), w: k * s };
		},
		/* while its picture is in the air the island's own place is empty, its chain waiting for it */
		gone: function (item, yes) {
			var ones = K.$$('.sky-one', pic), id = (item.row || first[item.type.id]).of; ones.forEach(function (n) { n.classList.remove('f-gone'); }); if (!yes || !Debts.sky) return;
			var me = Debts.sky.at(id), n = 0; if (!me) return; rows.forEach(function (r) { var a = r.id !== id && Debts.sky.at(r.id); if (a && a.x < me.x) n++; }); if (ones[n]) ones[n].classList.add('f-gone');
		},
		go: function (r, land) {
			if (r.type === 'Card') { if (Debts.at.level) Debts.away(); return land(function () { var b = K.$('[data-raft]', pic); if (b) b.click(); /* the page puts the focus on the card's sheet; the way on is its Open */ setTimeout(function () { var m = K.$('.sht .p-more[data-open="' + r.of + '"]'); if (m) m.focus({ preventScroll: true }); }, K.reduced() ? 60 : 420); }); }
			if (!(Debts.at.level && Debts.at.front === r.of)) Debts.near(r.of); if (!Sheet.wide()) Debts.sheet.to('half'); land(function () { var a = K.$('.d-open[data-open]', K.$('.d-sh') || stage); if (a) a.focus({ preventScroll: true }); });
		},
		island: function (t, land, l) { var r = l && l[0] || first[t.id]; if (r.type === 'Card') return this.go(r, land); if (!(Debts.at.level && Debts.at.front === r.of)) Debts.near(r.of); if (!Sheet.wide()) Debts.sheet.to('half'); land(function () { var a = K.$('[role="tab"][aria-selected="true"]', stage) || K.$('.d-open[data-open]', stage); if (a) a.focus({ preventScroll: true }); }); },
		back: function (from) { return /\/2b-(mortgage|homeloan|card)-/.test(from || ''); }
	});
	/* the range is told of the field in the frame after the sheet has taken its new height */
	if (!Sheet.wide()) { var head = K.$('.sht-head', Debts.sheet.node); head.insertBefore(window.Finder.home, head.firstChild); requestAnimationFrame(function () { requestAnimationFrame(Find.redraw); }); }
})();
