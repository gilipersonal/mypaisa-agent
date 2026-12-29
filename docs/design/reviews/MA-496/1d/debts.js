/* MA-496, option 1d: the Debts page. The range of what is owed, the islands it bought, and one hand for both: which loan is in front and which month it is live here, and
   pass between the two (Sky says `front`, the walker goes to that loan's end; the walker passes an end, its island goes free). */
(function () {
	'use strict';
	var R = K.data, el = D.el, $ = D.host, pic = $('pic'), stage = $('stage'), side = $('side'), phone = !Sheet.wide(), calm = K.reduced;
	function clone(o) { return JSON.parse(JSON.stringify(o)); }
	/* the same page for another household (#few, #many, #none), made from the record's own debts, to show that the page fills itself */
	if (D.trial) (function () {
		R = clone(R); var some = R.debts.filter(function (d) { return d.last_month_owed; }), i, use = D.trial === 'few' ? some.filter(function (d) { return d.id === 'home_loan_2' || d.id === 'car'; }) : D.trial === 'none' ? [] : some.slice(), from = {};
		if (D.trial === 'many') for (i = 0; use.length < 24; i++) { var c = clone(some[1 + i % 8]); from[c.id + '_x' + i] = c.id; c.id += '_x' + i; c.name = c.name.replace(/\)$/, ' ' + (i + 2) + ')').replace(/([^)\d])$/, '$1 ' + (i + 2)); use.push(c); }
		R.schedule = R.schedule.map(function (m) { var l = {}, all = 0; use.forEach(function (d) { var v = m.loans[from[d.id] || d.id]; if (v) { l[d.id] = v; all += v; } }); return { month: m.month, say: m.say, left: all, loans: l }; });
		var n = 0; use.forEach(function (d) { n += d.in_pounds.n; }); use.forEach(function (d) { d.share = (100 * d.in_pounds.n / n).toFixed(1) + '%'; });
		while (R.schedule.length > 2 && !R.schedule[R.schedule.length - 2].left) R.schedule.pop();
		R.total = { say: K.pounds(n), n: n }; R.total_alt = null; R.debts = D.trial === 'none' ? [] : use.concat(D.trial === 'many' ? R.debts.slice(-1) : []); R.line = 'A trial household, made from the record\u2019s own debts.'; var ends = use.map(D.end).filter(Boolean).sort(function (a, b) { return a - b; }); R.facts = D.trial === 'none' ? [] : [{ label: 'Loans', say: String(use.length), note: 'made up' }, { label: 'First to end', say: D.sayMonth(ends[0]), note: 'its last payment' }, { label: 'Debt-free', say: D.sayMonth(ends[ends.length - 1]), note: 'the last one ends' }];
		var pp = document.querySelector('.mp-pagehead .pp'); if (pp) pp.textContent = (use.length ? use.length + ' loans' + (D.trial === 'many' ? ' and a card' : '') : 'No loans') + ' \u00b7 ' + pp.textContent.split(' \u00b7 ').pop();
		if (D.trial !== 'many') R.card = null; R.by_member = null; R.coming_up = D.trial === 'none' ? [] : D.trial === 'few' ? R.coming_up.filter(function (c) { return c.id === 'home_loan_2' || c.id === 'car'; }) : R.coming_up;
	})();
	D.know(R.debts);
	/* in the order they end; one with no end on record comes last; a card is not a loan */
	var P = D.points(R), T = P.t, T0 = T[0], byId = {}, loans = R.debts.filter(function (d) { byId[d.id] = d; return d.kind !== 'Card'; }).map(function (d, i) { d.at = D.end(d); d.i = i; return d; }).sort(function (a, b) { return (a.at || 1e9) - (b.at || 1e9) || a.in_pounds.n - b.in_pounds.n; });
	var cards = R.debts.filter(function (d) { return d.kind === 'Card'; }), stops = [], LAST = 0; loans.forEach(function (d) { if (!d.at) return; LAST = Math.max(LAST, d.at); var s = stops[stops.length - 1]; if (s && s.m === d.at) s.who.push(d); else stops.push({ m: d.at, who: [d] }); });
	var most = loans.reduce(function (a, d) { return Math.max(a, d.in_pounds.n); }, 1), by = loans.slice().sort(function (a, b) { return b.in_pounds.n - a.in_pounds.n; }), one = loans.length === 1;
	var front = loans.length ? loans[0].id : null, m = T0, level = 0, ridge = null, sky = null, lab = null, sh = null, pick = null, tall = 'low', gone = {}, hush = 0, token = 0, lead = '', picH = 0;

	/* ---------- words ---------- */
	function idx(x) { return Math.max(0, Math.min(T.length - 1, x - T0)); }
	function left(d, x) { return x === T0 ? d.in_pounds.n : P.pts[idx(x)].loans[d.id] || 0; }
	function owed(x) { return P.pts[idx(x)].left; }
	function names(list) { var n = list.map(function (d) { return d.kind === 'Mortgage' ? 'the mortgage' : D.short(d); }); if (n.length > 3) n = n.slice(0, 2).concat([(n.length - 2) + ' more']); return n.length > 1 ? n.slice(0, -1).join(', ') + ' and ' + n[n.length - 1] : n[0]; }
	function cap(t) { return t.charAt(0).toUpperCase() + t.slice(1); }
	function free(d) { return d.at != null && m >= d.at; }
	function who(d) { return d.note.split(' · ')[0]; }
	function ends(d) { return !d.at ? 'No end date on record' : (free(d) ? 'Paid off ' : /to be paid off/.test(d.note) ? 'To be paid off ' : 'Ends ') + D.sayMonth(d.at); }
	/* the record's own note may name a later month than the last one its schedule still owes in: both are said */
	function said(d) { var x = D.readMonth((/(?:ends|paid off) (\w{3} \d{4})/.exec(d.note) || [])[0] || ''); return x && x !== d.at ? D.sayMonth(x) : ''; }
	function tells(d, note) { var s = note || d.note, t = d.at ? D.sayMonth(d.at) : ''; return !t ? s : /(?:ends|paid off|payoff) \w{3} \d{4}/.test(s) ? s.replace(/(ends|paid off|payoff) \w{3} \d{4}/, '$1 ' + t) : s + ' \u00b7 ends ' + t; }
	function nextStop(x) { return stops.filter(function (s) { return s.m > x; })[0]; }
	function told(x) { var s = stops.filter(function (q) { return q.m === x; })[0]; return x === T0 ? 'Today, ' + R.total.say + ' owed.' : D.sayMonth(x) + ': ' + (s ? cap(names(s.who)) + (s.who.length > 1 ? ' are' : ' is') + ' paid off. ' : '') + (owed(x) ? K.pounds(owed(x)) + ' left.' : 'Debt-free.'); }
	function gives(who) { var f = D.frees(who); return !f ? '' : who.length > 1 ? 'Together they ' + f.replace('frees', 'free') + '.' : 'It ' + f + '.'; }

	/* ---------- over the picture: what is owed, with the month it stands at ---------- */
	function total(roll) {
		var i = m - T0, nx = nextStop(m), paid = loans.filter(free).length, less = R.total.n - owed(m);
		D.put($('over'), i ? 'Left after ' + D.sayMonth(m) : 'What we owe'); if (D.hidden) D.put($('sum'), i && !owed(m) ? '£0' : R.total.say); else if (!roll) $('sum').textContent = i ? K.pounds(owed(m)) : R.total.say;
		D.put($('alt'), i ? K.pounds(less) + ' less than today' : R.total_alt ? R.total_alt.say : '');
		var rows = !loans.length ? [] : i ? [{ label: 'Paid off by then', say: paid + ' of ' + loans.length, note: paid ? 'loans' : 'none yet' }, nx ? { label: 'Next to end', say: D.sayMonth(nx.m), note: cap(names(nx.who)) } : { label: 'Next to end', say: 'None', note: 'all are paid off' }, R.facts[2]] : R.facts, key = rows.map(function (f) { return f.say + f.note + f.label; }).join('|') + D.hidden;
		if (total.key !== key) { total.key = key; var h = D.empty($('three')); h.hidden = !rows.length; h.classList.toggle('even', D.hidden && !i); if (D.hidden && !i && rows.length) { h.appendChild(el('p', '', 'Heights are even while amounts are hidden; only the dates are true.')); rows = rows.slice(2); } rows.forEach(function (f) { h.appendChild(el('div', '', [el('span', '', f.label), el('b', '', f.say), el('span', 'nt', f.note)])); }); }
	}

	/* ---------- the loan in front: the first line of the sheet, and what is under it ---------- */
	var head = el('div', 'd-hd'), body = el('div', 'd-bd'), panel = el('div', 'd-one'), rest = el('div', 'd-rest');
	function facts(d) {
		var pay = D.monthly(d), late = said(d); return [
			{ label: 'Each month', say: pay || 'None', note: pay ? 'its payment' : 'on record' },
			!d.at ? { label: 'Ends', say: 'Not known', note: 'no date on record' } : { label: /to be paid off/.test(d.note) ? 'Planned payoff' : 'Ends', say: D.sayMonth(d.at), note: late ? 'its note says ' + late : 'then it is free' },
			d.repaid ? { label: 'Paid back', say: d.repaid.text.replace(' repaid', ''), note: 'so far' } : { label: 'Whose', say: who(d), note: d.country }
		];
	}
	function go(d) { var to = D.trial ? '' : D.to(d.id); return to ? el('a', 'd-open', [el('span', '', 'Open its page'), D.icon('right')], { href: to, 'data-open': d.id }) : el('button', 'd-open', [el('span', '', 'More about it'), D.icon('right')], { type: 'button', 'data-open': d.id, 'aria-haspopup': 'dialog', go: function (e) { own(d, e.currentTarget); } }); }
	function open(id) { var d = byId[id], to = D.trial ? '' : D.to(id); if (to) location.href = to; else own(d, sky && K.$('.d-open') || document.activeElement); }
	/* a trial household's loans have no page: everything on its record, in the second sheet */
	function own(d, from) {
		D.pop(d.name, d.kind + ' · ' + d.country, [el('div', 'd-own', [el('b', 'fig', d.in_pounds.say), d.in_rupees ? el('span', 'fig2', d.in_rupees.say) : null]), hill(d, phone ? 350 : 456, 96, d.in_pounds.n), el('div', 'd-facts', facts(d).concat([{ label: 'Of all we owe', say: d.share, note: 'its share' }], d.repaid ? [{ label: 'Whose', say: who(d), note: d.country }] : []).map(D.stat)), el('p', 'p-lab d-say', [d.at ? 'You\u2019ll be free of this in ' + D.sayMonth(d.at) + '. ' : '', gives([d]) + ' ', d.at ? 'Its mountain here is on a scale of its own, to its last month.' : ''])], from, d.tone, D.nth[d.id]);
	}
	function amounts() { if (pick) loans.forEach(function (d) { pick.tell(d.id, free(d) ? 'Free' : m === T0 ? d.in_pounds.say : K.pounds(left(d, m)), free(d)); }); }
	function tag(d) { return level && d.id === front ? (D.trial ? 'More about it' : 'Open its page') : free(d) ? (phone ? 'free ' : 'free since ') + D.sayMonth(d.at) : d.at ? 'until ' + D.sayMonth(d.at) : 'no end date'; }
	function tags() { if (sky) loans.forEach(function (d) { sky.say(d.id, tag(d)); }); }
	function show() {
		var d = byId[front]; if (!d) return nobody(); var was = show.at, i = m - T0, off = free(d), now = off ? 'Free' : i ? K.pounds(left(d, m)) : d.in_pounds.say;
		if (sh) D.field(sh.node, d.tone, D.nth[d.id]);
		if (show.id !== d.id + phone + D.hidden) {
			show.id = d.id + phone + D.hidden; D.empty(head); show.nm = el('h2', 'nm', phone ? D.short(d) : d.name.replace(d.kind + ' · ', '')); show.fg = el('b', 'fg'); show.no = el('span', 'no'); show.alt = el('span', 'al');
			(phone ? [show.nm, show.fg, show.no, show.alt] : [el('span', 'kd', d.kind + ' · ' + d.country), show.nm, show.fg, show.alt, show.no]).forEach(function (n) { head.appendChild(n); });
			D.empty(panel); [el('div', 'd-facts', facts(d).concat(phone ? [] : [{ label: 'Of all we owe', say: d.share, note: 'its share' }]).map(D.stat)), phone ? go(d) : null, phone ? null : el('p', 'd-say', [who(d) === 'Joint' ? 'Joint. ' : who(d) + '\u2019s. ', d.at ? 'You\u2019ll be free of this in ' + D.sayMonth(d.at) + '. ' : 'No end date on record. ', gives([d])]), phone ? null : go(d)].forEach(function (n) { if (n) panel.appendChild(n); });
			if (phone) panel.appendChild(el('p', 'd-say', [who(d) + ' · ' + d.country + ' · ' + d.share + ' of all we owe. ', gives([d])]));
			if (pick) pick.set(d.id); show.at = loans.indexOf(d); if (was != null && was !== show.at) K.play(head, [{ opacity: 0.25, transform: 'translateX(' + (show.at > was ? 18 : -18) + 'px)' }, { opacity: 1, transform: 'none' }], 240);
		}
		D.put(show.fg, now); D.put(show.alt, i ? (off ? 'since ' + D.sayMonth(d.at) : 'after ' + D.sayMonth(m)) : d.in_rupees ? d.in_rupees.say : ''); D.put(show.no, phone ? ends(d) : off ? 'You are free of this' : ends(d));
	}
	function nobody() { D.empty(head).appendChild(el('h2', 'nm', 'Nothing is owed')); head.appendChild(el('span', 'no', 'Calm water')); D.empty(panel).appendChild(el('p', 'd-say', 'A loan or a card you add starts the range.')); }

	/* ---------- the walk: one month for the ridge, the islands, the total and the sheet ---------- */
	function moved(x) {
		var was = m; if (x === was) return; m = x; loans.forEach(function (d) { var f = free(d); if (!!gone[d.id] === f) return; gone[d.id] = f; if (sky) { sky.free(d.id, f); sky.say(d.id, tag(d)); } if (ridge) ridge.fold(d.id, f); }); amounts();
		/* the hand is on the ridge: the loan that has just ended stays in front for two months, then the next to end comes */
		if (lead !== 'sky' && !level) { var s = stops.filter(function (q) { return x >= q.m && x - q.m <= 2; }).pop() || nextStop(x) || stops[stops.length - 1]; if (s && s.who.indexOf(byId[front]) < 0) bring(s.who[s.m <= x ? s.who.length - 1 : 0].id); }
		total(); show(); turns(); labels(); var e = stops.filter(function (q) { return Math.min(was, x) < q.m && q.m <= Math.max(was, x); }).pop(); if (e && x > was) { D.say(told(e.m) + ' ' + gives(e.who)); K.play($('sum'), [{ transform: 'none' }, { transform: 'translateY(4px) scale(0.975)', offset: 0.35 }, { transform: 'none' }], 320); }
	}
	/* the sky follows, and says nothing back */
	function bring(id, ms) { front = id; hush = performance.now() + (ms || 420) + 160; if (sky) sky.go(id, { ms: ms || 420 }); show(); }
	function walk(x, ms) { var my = ++token; if (!ridge) return moved(x); lead = 'sky'; ms = ms == null ? Math.min(1500, 520 + 7 * Math.abs(x - m)) : ms; var done = function () { if (my === token) { lead = ''; moved(ridge ? ridge.t : x); labels(); } }; Promise.resolve(ridge.go(x, calm() ? 0 : ms)).then(done); setTimeout(done, ms + 260); }
	/* a loan comes to the front by the hand on the sky, the picker or a button */
	function take(id, quiet) { var d = byId[id]; if (!d) return; if (!quiet) bring(id); else { front = id; show(); } if (level) { lift(id); tags(); } else if (d.at) walk(d.at); turns(); }
	function step(by) {
		if (!loans.length) return; var i = loans.indexOf(byId[front]), d = loans[i];
		if (!level && by > 0 && m === T0 && d.at) return take(d.id); if (!level && by < 0 && (i === 0 || !stops.some(function (s) { return s.m < Math.min(m, d.at || 1e9); }))) return today();
		var j = i + by; if (!level) while (loans[j] && loans[j].at === d.at) j += by; if (loans[j]) take(loans[j].id);
	}
	function today() { bring(loans[0].id); walk(T0, 700); }

	/* ---------- nearer to one loan, and away again ---------- */
	function near(id) { var d = byId[id]; if (!d || !ridge) return; if (level && id === front) return open(id); level = 1; stage.classList.add('near'); if (id !== front) bring(id); lift(id); tags(); sky.near(id, calm() ? 0 : 520); if (phone && sh && tall === 'full') sh.to('low'); if (!phone && K.scroller) K.scroller.scrollTo({ top: 0, behavior: calm() ? 'auto' : 'smooth' }); turns(); show(); D.say(d.name + ', ' + d.in_pounds.say + ', on its own. ' + scale()); }
	function lift(id) { var d = byId[id]; if (free(d)) walk(T0, 0); sky.near(id, calm() ? 0 : 420); ridge.lift(d.at ? id : null, calm() ? 0 : 520); labels(); setTimeout(labels, 560); }
	function away() { if (!level) return; level = 0; stage.classList.remove('near'); sky.near(null, calm() ? 0 : 420); ridge.lift(null, calm() ? 0 : 420); tags(); turns(); down = performance.now() + 440; labels(); setTimeout(labels, 460); }
	function scale() { var n = ridge && ridge.lifted && ridge.lifted.times; return !n || D.hidden ? '' : n < 1.15 ? 'Drawn as large as in the range' : 'Drawn ' + (n < 10 ? String(Math.round(n * 10) / 10) : Math.round(n)) + ' times larger' + (phone ? '' : ' than in the range'); }

	/* ---------- the buttons on the picture: back and on (on a laptop at the two ends of the row of loans), today, away, and how to read it ---------- */
	var B = {};
	function controls() {
		var h = D.empty($('ctl')); B = {}; if (!loans.length) return; function b(k, ic, cls, label, f, text) { B[k] = el('button', cls, [D.icon(ic), text ? el('span', '', text) : null], { type: 'button', 'aria-label': label, go: f, 'data-do': k }); h.appendChild(B[k]); }
		b('back', 'left', 'p-go l', 'Back a loan', function () { step(-1); }); b('next', 'right', 'p-go r', 'The next to end', function () { step(1); }); b('today', 'today', 'd-pill now', 'Back to today', today, 'Today'); b('away', 'left', 'd-pill', 'Back to every loan', away, 'Every loan'); b('read', 'info', 'p-go i', 'How to read this picture', read); var row = $('dock'); if (!phone && pick) { row.insertBefore(B.back, row.firstChild); row.appendChild(B.next); }
	}
	function turns() {
		if (!B.back) return; var held = pic.getRootNode().activeElement, i = loans.indexOf(byId[front]), nx = level ? loans[i + 1] : null, s = nextStop(m), t = level ? (nx ? D.short(nx) : '') : s ? names(s.who) + ', ' + D.sayMonth(s.m) : loans[i + 1] ? D.short(loans[i + 1]) : ''; function off(n, on) { if (on) n.setAttribute('aria-disabled', 'true'); else n.removeAttribute('aria-disabled'); }
		off(B.back, level ? !i : m === T0 && !i); off(B.next, !t); B.next.setAttribute('aria-label', level ? 'The next loan' + (t ? ': ' + t : '') : 'Next free' + (t ? ': ' + t : '')); B.today.hidden = level || m === T0; B.away.hidden = !level;
		/* a button that goes away under the hand gives its place to the next one */ if (held && [B.back, B.next, B.today, B.away].indexOf(held) >= 0 && (held.hidden || (phone && held.getAttribute('aria-disabled')))) (B.next.getAttribute('aria-disabled') ? B.back : B.next).focus({ preventScroll: true });
	}
	function read(e) { D.pop('How to read this', 'The range is a true graph', [el('ul', 'd-read', [['The ground', 'Its height is what is owed after each month, from nothing, to one scale. Each loan is a sheet of paper in it' + (split ? '. The years to ' + Math.floor(split.t / 12) + ' are drawn wider, the later ones closer.' : '.')], ['The islands', 'Each is what a loan is for, held by a chain to the month it ends. They are all one size: they never say how much.'], ['The walker', 'Drag along the ridge to go through the months. When a loan ends, its chain lets go.']].map(function (q) { return el('li', '', [el('b', '', q[0]), el('span', '', q[1])]); })), el('div', 'd-facts', R.facts.map(D.stat)), el('p', 'p-lab d-say', R.line), D.hidden ? el('p', 'p-lab d-say', 'While amounts are hidden every sheet is drawn alike; only the dates are true.') : null], e.currentTarget); }

	/* ---------- labels: the month, the island in front, the last day ---------- */
	var asked = 0, still = 0, down = 0; function labels() { if (!asked) asked = requestAnimationFrame(function () { asked = 0; put(); }); }
	function put() {
		if (!lab || !ridge) return; if (performance.now() < still) return; var list = [], W = pic.clientWidth;
		years();
		list.push({ id: 'now', text: m === T0 ? 'Today' : D.sayMonth(m), x: ridge.x(m), y: ridge.y(m) - WALK / 2, r: WALK / 2, side: 'up' });
		if (!level && LAST && m < LAST - 8 && performance.now() > down) { var f = ridge.foot('last'); list.push({ id: 'sun', text: 'Debt-free', sub: D.sayMonth(LAST), x: Math.min(W - PAD.right + 40, f.x), y: f.y - 30, r: 30, side: phone ? 'up' : 'left', only: true }); }
		lab.put(list);
	}

	/* two years on the ground, where the ticks are: the year the paper folds, and one of the far ones; on its own mountain, its own two */
	var yrs = [], sc = null;
	function years() {
		if (!yrs.length) return; var end = level && byId[front].at || LAST, a = Math.ceil((T0 + 3) / 12), z = Math.floor((end - 2) / 12), y1 = split && !level ? Math.floor(split.t / 12) : Math.round(a + (z - a) * 0.34), y2 = Math.max(y1 + 1, Math.min(z, Math.ceil((y1 + z) / 2 / 5) * 5)), y = ridge.ground ? ridge.ground.y : picH - PAD.bottom, was = -99, t = level ? scale() : ''; sc.hidden = !t; D.put(sc, t); sc.style.top = Math.round(y + 8) + 'px'; if (t) was = sc.offsetLeft + sc.offsetWidth - 20; else if (phone && m !== T0) was = 148;
		[y1, y2].forEach(function (q, i) { var n = yrs[i], x = ridge.x(q * 12), ok = q >= a && q <= z && x - was > 46 && x > 20; n.hidden = !ok; if (!ok) return; was = x; D.put(n, String(q)); n.style.transform = 'translate3d(' + Math.round(x) + 'px,' + Math.round(y + 8) + 'px,0) translateX(-50%)'; });
	}

	function isle() { return !sky ? [] : loans.map(function (d) { return sky.at(d.id); }).filter(function (a) { return a && a.seen; }).map(function (a) { return { l: a.x - a.r * 0.8, r: a.x + a.r * 0.8, t: a.top, b: a.hook.y - a.r * 0.2 }; }); }

	/* ---------- the picture ---------- */
	var PAD = {}, WALK = 58, split = null;
	function sheets() { return D.sheets(loans, P.pts).map(function (s) { return { id: s.id, tone: s.tone, nth: s.nth, v: s.v }; }); }
	function isles() { return loans.map(function (d) { return { id: d.id, what: D.what(d), tone: d.tone, nth: D.nth[d.id], name: D.short(d), say: tag(d), end: d.at }; }); }
	function picture() {
		if (sky) sky.free_all(); if (ridge) ridge.free(); if (lab) lab.free(); D.empty(pic); sky = ridge = lab = null; yrs = []; gone = {}; var W = pic.clientWidth, H = picH, th = phone ? 0 : $('tot').offsetHeight, dark = D.dark(), before = stops[stops.length - 2]; WALK = phone ? 50 : 58;
		/* the months that hold most of the ends get more than their share of the width, when the last end is far beyond the rest */
		split = before && LAST - T0 > 1.8 * (before.m - T0) ? { t: before.m + 1, share: phone ? 0.58 : 0.55 } : null;
		PAD = phone ? { top: Math.round(H * 0.4), right: 0, bottom: 34, left: 0 } : { top: th + 112, right: side.offsetWidth + 28, bottom: 106, left: 0 }; stage.style.setProperty('--th', th + 'px'); var o = { host: pic, height: H, t: loans.length ? T : [T0, T0 + 36], sheets: sheets(), now: T0, near: split, marks: stops.map(function (s, i) { return { t: s.m, id: i === stops.length - 1 ? 'last' : s.who[0].id, kind: 'end', tone: s.who[0].tone, nth: D.nth[s.who[0].id], say: D.sayMonth(s.m) + ': ' + names(s.who) + ' paid off' }; }).concat(stops.reduce(function (a, s, i) { return a.concat(s.who.slice(i === stops.length - 1 ? 0 : 1).map(function (d) { return { t: s.m, id: d.id, kind: 'end', tone: d.tone, nth: D.nth[d.id], say: '', same: true }; })); }, [])), end: LAST || null, roof: phone ? null : 0.55, hidden: D.hidden, night: dark, calm: calm(), pad: PAD, walker: loans.length > 0, say: told, label: 'Walk through the months to debt-free', last: LAST };
		try { ridge = Ridge(o); } catch (e) { ridge = null; if (loans.length) throw e; }
		if (!loans.length) { return; }
		sky = Sky({ host: pic, ridge: ridge, isles: isles(), front: front, tag: true, size: phone ? 150 : 180, calm: calm(), night: dark, pad: phone ? { top: 56, front: 6, right: 0, bottom: H * 0.42, left: 0 } : { top: th + 14, front: th + 4, right: PAD.right, bottom: H * 0.45, left: 20 } });
		lab = D.labels(pic, [], { avoid: function () { var b = pic.getBoundingClientRect(); return K.$$('.p-go:not([aria-disabled]),.d-pill:not([hidden])', $('ctl')).concat(K.$$('.sky-tag', pic)).map(function (n) { var r = n.getBoundingClientRect(); return { l: r.left - b.left, t: r.top - b.top, r: r.right - b.left, b: r.bottom - b.top }; }).concat(isle(), [{ l: 0, t: (ridge.ground ? ridge.ground.y : H - PAD.bottom) + 4, r: W, b: H }], phone ? [] : [{ l: W - PAD.right + 14, t: 0, r: W, b: H }, { l: 0, t: 0, r: W, b: th }]); } });
		ridge.on('move', function (x) { moved(x); }); ridge.on('let', function () { if (lead !== 'sky') D.say(told(m)); }); ridge.on('mark', function (id) { var d = id === 'last' ? stops[stops.length - 1].who[0] : byId[id]; if (d) { if (level) return; bring(d.id); walk(d.at); } }); ridge.on('frame', labels);
		sky.on('front', function (id) { if (id === front || performance.now() < hush) return; take(id, true); }); sky.on('press', function (id) { if (id && id !== front) { if (level) take(id); else { bring(id); near(id); } } else near(front); }); sky.on('frame', labels); sky.on('slide', labels);
		pic.addEventListener('pointerdown', function () { token++; lead = ''; }, true);
		yrs = [0, 1].map(function () { return pic.appendChild(el('span', 'd-yr', null, { 'aria-hidden': 'true' })); }); sc = pic.appendChild(el('span', 'd-yr d-sc')); sc.hidden = true; raft(); labels();
	}
	/* the card is not a loan and has no end: it lies in the sea beside the shore, on a raft of its own */
	function raft() {
		if (!cards.length || !R.card) return; var z = phone ? 58 : 116, c = R.card, n = el('button', 'd-raft', [Isle.picture('raft', null, z), phone ? null : el('span', 'tx', [el('b', '', c.title), el('span', '', c.lead.replace('.', ''))])], { type: 'button', 'aria-label': c.title + ': ' + c.lead + ' On a raft of its own, not part of the range', 'aria-haspopup': 'dialog', 'data-raft': '', go: function (e) { cardSheet(e.currentTarget); } }); pic.appendChild(n);
	}

	/* ---------- every loan: its island, its figure, and its own mountain on one scale with the rest ---------- */
	function hill(d, w, h, top) {
		var s = D.sheets([d], P.pts); if (!s.length) return null; if (D.hidden) s = D.even(s, 1); w = Math.round(w); var to = top && d.at ? Math.min(T.length, d.at - T0 + 1) : T.length, all = D.hidden ? 1 : top || R.total.n; if (to < T.length) s = s.map(function (q) { return Object.assign({}, q, { v: q.v.slice(0, to) }); }); var n = Ridge.small({ sheets: s, t: T.slice(0, to), width: w, height: h, most: all, sun: false }); n.classList.add('d-hill'); n.setAttribute('aria-hidden', 'true');
		if (!top && !one) { var last = Math.max(1, LAST - T0), c = 'M0 ' + h; T.forEach(function (q, i) { if (i > last || !P.pts[i]) return; c += ' L' + ((w - 2) * i / (T.length - 1)).toFixed(1) + ' ' + (h - (D.hidden ? 1 - i / last : P.pts[i].left / all) * (h - 4)).toFixed(1); }); n.insertBefore(D.sv('path', { d: c + ' L' + ((w - 2) * last / (T.length - 1)).toFixed(1) + ' ' + h + ' Z', 'class': 'd-all' }), n.firstChild); } return n;
	}
	/* what a card calls it: the lender or the place; the kind is said over it already */
	function title(d) { var t = D.short(d); return t === d.kind ? d.name.split(' · ').pop() : t; }
	function card(d, w, high) {
		return el('li', '', el('button', 'd-card p-fld', [el('span', 'nm', [el('span', '', d.kind), el('b', '', title(d))]), el('span', 'ic', Isle.picture(D.what(d), d.tone, phone ? 58 : 66)), el('b', 'fg', d.in_pounds.say), el('span', 'no', phone ? (d.at ? D.sayMonth(d.at) : 'no end date') : D.parts(tells(d))), hill(d, w, high)], { type: 'button', css: '--c:' + D.paint(d.tone, D.nth[d.id]), 'data-loan': d.id, 'aria-label': d.name + ', ' + d.in_pounds.say + ', ' + tells(d) + '. Go nearer', go: function () { var o = Sheet.now(); if (o) o.close(); near(d.id); } }));
	}
	function row(d) { return el('li', '', el('button', 'd-row', [el('span', 'ic', Isle.picture(D.what(d), d.tone, 52)), el('span', 'tx', [el('b', '', d.name), el('span', '', D.parts(tells(d) + (d.repaid ? ' · ' + d.repaid.text : '')))]), el('span', 'am', [el('b', '', d.in_pounds.say), el('span', '', d.in_rupees ? d.in_rupees.say : ''), el('span', '', d.share || '')])], { type: 'button', css: '--c:' + D.paint(d.tone, D.nth[d.id]), 'data-row': d.id, go: function () { var o = Sheet.now(); if (o) o.close(); if (d.kind === 'Card') cardSheet(document.activeElement); else near(d.id); } })); }
	function every() {
		var n = by.length, w = phone ? D.rec.clientWidth || 360 : D.rec.clientWidth, cols = phone ? 2 : Math.max(3, Math.min(5, Math.floor((w + 12) / 210))), max = phone ? 4 : cols * 2 - 1, some = by.slice(0, n > max ? max : n), cell = ((phone ? Math.min(innerWidth, 640) - 40 : w) - 12 * (cols - 1)) / cols, spare = (cols - (some.length + (phone ? 0 : 1)) % cols) % cols, s = el('section', 'd-sec d-every', [D.head(n === 1 ? 'The one loan' : 'Every loan', n > 1 ? (D.hidden ? 'heights are even' : phone ? 'each against all we owe' : 'each mountain stands before all we owe, on one scale') : '', 'd-h1')]);
		if (!n) return null; var box = el('ul', 'd-cards', null, { css: '--n:' + cols }); some.forEach(function (d, i) { var span = phone ? (i === some.length - 1 && spare ? 2 : 1) : i ? 1 : Math.min(cols, 2 + spare); if (n === 1) span = cols; var c = card(d, cell * span + 12 * (span - 1), phone ? 40 : 44); c.style.gridColumn = 'span ' + span; box.appendChild(c); }); s.appendChild(box);
		var others = n - some.length, sum = by.slice(some.length).reduce(function (a, d) { return a + d.in_pounds.n; }, 0); if (others > 0 || cards.length) (phone ? s : s.firstChild).appendChild(D.more(others > 0 ? 'Show all ' + n + '. The other ' + others + ' come to ' + K.pounds(sum) : 'Show all as a list', function (e) { D.pop(R.debts.length + ' debts', R.total.say + (R.total_alt ? ' · ' + R.total_alt.say : ''), el('ul', 'd-rows', by.concat(cards).map(row)), e.currentTarget); }));
		return s;
	}

	/* ---------- coming up, whose, and the card ---------- */
	function leaf(c) { var a = c.title.split(' · '), d = byId[c.id]; return el('li', 'd-cr', [D.leaf(a[0], d && d.tone ? D.paint(d.tone, D.nth[d.id]) : null), el('div', '', [el('b', '', a[1]), el('span', 'p-lab', c.note)]), c.say ? el('b', 'fg', c.say) : null]); }
	function coming() {
		var all = R.coming_up, n = 3; if (!all.length) return null; var s = el('section', 'd-sec d-coming p-paper', [D.head('Coming up', 'payments and check-ins', 'd-h2'), el('ul', 'd-crs', all.slice(0, n).map(leaf))]);
		if (all.length > n) s.appendChild(D.more('Show all ' + all.length, function (e) { var out = [], was = ''; all.forEach(function (c) { if (c.under !== was) { was = c.under; out.push(el('li', 'p-gh', was)); } out.push(leaf(c)); }); D.pop('Coming up', all.length + ' payments and check-ins', el('ul', 'd-crs', out), e.currentTarget); })); return s;
	}
	/* each member's own range, all on one scale; one who owes nothing has calm water */
	function part(name) { var p = {}; (R.member_debts[name] || []).forEach(function (q) { var half = / \(half\)$/.test(q.label), d = loans.filter(function (x) { return x.name === q.label.replace(/ \(half\)$/, ''); })[0]; if (d) p[d.id] = half ? 0.5 : 1; }); return p; }
	function range(name, w, h, top) { var s = D.sheets(loans, P.pts, part(name)); if (!s.length) return calmSea(w, h); if (D.hidden) s = D.even(s, 1); var n = Ridge.small({ sheets: s, t: T, width: w, height: h, most: D.hidden ? 1 : top, sun: true }); n.setAttribute('aria-hidden', 'true'); return n; }
	function calmSea(w, h) { var y = Math.round(h * 0.62), d = 'M0 ' + (y + 9); for (var x = 0; x < w; x += 24) d += ' q6 -5 12 0 t12 0'; return D.sv('svg', { 'class': 'd-calm', width: w, height: h, viewBox: '0 0 ' + w + ' ' + h, 'aria-hidden': 'true' }, [D.sv('rect', { width: w, height: h, 'class': 'a' }), D.sv('circle', { cx: w * 0.78, cy: y, r: h * 0.26, 'class': 's' }), D.sv('rect', { y: y, width: w, height: h - y, 'class': 'w' }), D.sv('path', { d: d, 'class': 'l' })]); }
	function whose() {
		if (!R.by_member) return null; var some = R.by_member.filter(function (q) { return !q.total; }), all = R.by_member.filter(function (q) { return q.total; })[0], top = Math.max.apply(null, some.map(function (q) { return q.owes.n; }));
		return el('section', 'd-sec d-whose p-paper', [D.head('Whose', 'on one scale', 'd-h3'), el('ul', 'd-ws', some.map(function (q) {
			var own = R.member_debts[q.who] || []; return el('li', '', el('button', 'd-w', [el('span', 'pc', range(q.who, 132, 56, top)), el('span', 'tx', [el('b', '', q.who), el('span', 'p-lab', own.length ? q.month.say + ' a month' : 'owes nothing: calm water')]), el('b', 'fg', q.owes.say)], { type: 'button', 'aria-haspopup': 'dialog', 'data-who': q.who, go: function (e) { person(q, own, top, e.currentTarget); } }));
		})), D.more('How the shares are worked out', function (e) { D.pop('How the shares are worked out', all.who + ' ' + all.owes.say + ' · ' + all.month.say + ' a month · ' + all.interest_left.say + ' interest left', el('p', 'p-say', R.by_member_note), e.currentTarget); })]);
	}
	function person(q, own, top, from) { D.pop(q.who + (own.length ? ' owes ' + q.owes.say : ' owes nothing'), own.length ? q.month.say + ' a month · ' + q.interest_left.say + ' interest left' : 'Calm water', [el('div', 'd-mine', range(q.who, phone ? 350 : 456, 128, q.owes.n)), own.length ? el('ul', 'd-rows', own.map(function (r) { var d = loans.filter(function (x) { return r.label.indexOf(x.name) === 0; })[0]; return el('li', 'd-row flat', [el('span', 'ic', d ? Isle.picture(D.what(d), d.tone, 52) : null), el('span', 'tx', [el('b', '', r.label), el('span', '', D.parts(d ? tells(d, r.note) : r.note))]), el('span', 'am', el('b', '', r.say))]); })) : el('p', 'p-say', 'No debt is in ' + q.who + '\u2019s name.')], from); }
	function harbour() {
		var c = R.card, d = cards[0]; if (!c) return null; var i = c.text.indexOf(', so ');
		return el('section', 'd-sec d-harb p-paper', [D.head(c.title, D.chip(c.lead.replace('.', ''), 'add', 'check'), 'd-h4'), el('div', 'd-hb', [el('div', 'pc', D.creditCard({ name: c.title, who: who(d) })), el('div', 'tx', [el('b', 'fig3', d.owes.say), el('span', 'p-lab', 'owed · ' + c.aside), el('span', 'p-lab', 'N' + c.text.slice(i + 6))])]), el('ol', 'd-st', c.rows.map(function (r) { var a = r.title.split(' · '); return el('li', '', [el('span', '', [el('b', '', a[0]), el('span', 'p-lab', a[1] + ' · ' + r.note)]), el('b', 'fg', r.say)]); })), go2(d)]);
	}
	function go2(d) { return D.trial ? null : el('a', 'p-more', [el('span', '', 'Open its page'), D.icon('right')], { href: D.href('card'), 'data-open': d.id }); }
	function cardSheet(from) { var c = R.card, d = cards[0]; D.pop(c.title, c.lead + ' ' + d.note.split(' · ')[0] + ' · ' + d.country, [el('div', 'd-cs', D.creditCard({ name: c.title, who: who(d) })), el('p', 'p-say', c.text), el('ol', 'd-st', c.rows.map(function (r) { var a = r.title.split(' · '); return el('li', '', [el('span', '', [el('b', '', a[0]), el('span', 'p-lab', a[1] + ' · ' + r.note)]), el('b', 'fg', r.say)]); })), el('p', 'p-lab d-say', c.foot), D.trial ? null : el('a', 'd-open', [el('span', '', 'Open its page'), D.icon('right')], { href: D.href('card') })], from, 'hero'); }

	/* ---------- where it all goes: on a phone in the sheet, on a laptop under the picture ---------- */
	function dock() {
		var h = D.empty($('dock')); pick = loans.length ? D.picker({ items: loans.map(function (d) { return { id: d.id, name: D.short(d), say: d.in_pounds.say, what: D.what(d), tone: d.tone, nth: D.nth[d.id], label: d.name + ', ' + d.in_pounds.say + ', ' + ends(d) }; }), front: front, size: phone ? 56 : 46, label: 'The loans, in the order they end', go: function (id) { if (level && id === front) return away(); take(id); } }) : null; if (!pick) return;
		if (phone) return; h.appendChild(pick); requestAnimationFrame(function () { pick.classList.toggle('long', pick.scrollWidth > pick.clientWidth + 2); });
	}
	function under() {
		D.empty(rest); D.empty($('under')); var parts = [every(), coming(), whose(), harbour()].filter(Boolean); if (phone) { parts.forEach(function (n) { rest.appendChild(n); }); rest.appendChild(el('p', 'p-lab d-end', R.line)); return; }
		var u = $('under'); if (parts[0] && loans.length) u.appendChild(parts.shift()); if (parts.length) u.appendChild(el('div', 'd-trio n' + parts.length, parts));
	}

	/* ---------- the page ---------- */
	var at0 = 0, view = 0;
	/* with the sheet low the page is no longer than the screen; with it up there is room to pull the page's heading away */
	var tail = 0, later = 0; function room(h) { clearTimeout(later); if (!phone || !view) return; stage.style.height = Math.max(520, h === 'low' ? view - at0 : view) + 'px'; stage.style.marginBottom = tail + 'px'; }
	/* on a phone the stage is as tall as the screen; when the sheet comes up the page's own heading goes, so that the picture keeps its room */
	function size() {
		phone = !Sheet.wide(); root(); var s = K.scroller; if (!phone) { stage.style.height = stage.style.marginBottom = ''; pic.style.height = pic.style.top = ''; picH = pic.clientHeight; return; }
		var b = s.getBoundingClientRect(); at0 = Math.round(stage.getBoundingClientRect().top - b.top + s.scrollTop); view = Math.min(s.clientHeight, innerHeight); stage.style.height = Math.max(520, view) + 'px'; stage.style.marginBottom = '0px'; tail = Math.min(0, at0 + stage.offsetHeight - s.scrollHeight);
		var h3 = $('three').offsetHeight; if (h3) stage.style.setProperty('--lift', -(h3 + 6) + 'px'); var top = $('tot').offsetHeight, low = sh ? sh.px('low') : 190; picH = Math.max(300, Math.min(540, view - low + 26 - at0 - top)); pic.style.top = top + 'px'; pic.style.height = picH + 'px'; $('ctl').style.top = top + 'px'; $('ctl').style.height = picH + 'px'; room(tall);
	}
	function root() { stage.classList.toggle('low', phone); D.above(phone); }
	function stand() {
		if (sh) sh.free(); D.empty(body); [panel].concat(phone ? [pick ? el('div', 'd-pk', pick) : null, rest] : []).forEach(function (n) { if (n) body.appendChild(n); }); tall = phone ? 'low' : 'half';
		sh = Sheet.stand({ into: phone ? stage : side, head: head, body: body, heights: ['low', 'half', 'full'], at: tall, half: 0.53, label: 'The loan in front', onswipe: loans.length ? step : null, onheight: function (h) { tall = h; if (h !== 'low' || calm()) room(h); else { clearTimeout(later); later = setTimeout(function () { room(tall); }, 460); } stage.classList.toggle('tuck', phone && h !== 'low'); if (phone && h !== 'full' && K.scroller) { var y = h === 'low' ? 0 : at0; if (Math.abs(K.scroller.scrollTop - y) > 1) K.scroller.scrollTo({ top: y, behavior: calm() ? 'auto' : 'smooth' }); } if (phone && h !== 'low' && pick) requestAnimationFrame(function () { pick.set(front); }); } }); sh.node.classList.add('d-sh');
		if (!loans.length) { sh.node.dataset.tone = 'hero'; D.field(sh.node, 'hero'); }
	}
	function draw(first, why) {
		if (!first && why === 'width' && phone && !Sheet.wide() && Math.abs(draw.w - innerWidth) < 2) return; draw.w = innerWidth; phone = !Sheet.wide(); show.id = total.key = null; var x = m, was = tall; root(); level = 0; stage.classList.remove('near'); total(); dock(); show(); under(); controls(); if (first || why === 'width') { stand(); show(); } size(); m = T0; picture(); if (x !== T0) walk(x, 0); total(); show(); turns(); if (phone && was !== 'low' && why === 'hide') tall = was;
	}
	/* one moment as it arrives: the figure counts, the row of islands comes in, in the order they end */
	function arrive() { if (calm() || !loans.length) return; still = performance.now() + 760; lab.put([]); setTimeout(labels, 780); sky.arrive(); if (!D.hidden) K.roll($('sum'), R.total.n * 0.9, R.total.n, function (n) { return n === R.total.n ? R.total.say : K.pounds(n); }, 620); if (pick && !phone) K.$$('.tab', pick).slice(0, 8).forEach(function (t, i) { K.play(t, [{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], 380, { delay: 60 + i * 45, easing: K.ease.spring }); }); if (!phone && side.firstChild) K.play(side, [{ opacity: 0, transform: 'translateX(24px)' }, { opacity: 1, transform: 'none' }], 420, { delay: 100, easing: K.ease.sheet }); }
	D.draw(draw); arrive();
	document.addEventListener('keydown', function (e) { if (e.key !== 'Escape' || e.defaultPrevented || Sheet.now()) return; if (level) { e.preventDefault(); away(); } else if (m !== T0) today(); });
	/* a press on open sky comes away */
	pic.addEventListener('click', function (e) { if (level && e.target === pic) away(); });
	var night = D.dark(); addEventListener('hashchange', function () { if (night !== D.dark()) { night = D.dark(); if (ridge && ridge.dark) ridge.dark(night); K.stop(); draw(false, 'theme'); } });
	K.onPlay(function () { m = T0; front = loans.length ? loans[0].id : null; draw(false, 'play'); arrive(); });
	window.Debts = { near: near, away: away, step: step, today: today, take: take, get at() { return { front: front, m: m, level: level, lead: lead }; }, get ridge() { return ridge; }, get sky() { return sky; }, get sheet() { return sh; } };
})();
