// MA-496: the made-up household with fewer or more debts, for the canvases that show how a page copes. Every figure is one of kit/records.json's,
// or a sum of them; no name is new. Each takes the whole of records.json and gives it back changed.
const gb = (n) => '£' + Math.round(n).toLocaleString('en-GB'), inr = (n) => '₹' + Math.round(n).toLocaleString('en-IN'), num = (s) => +String(s).replace(/[^\d.]/g, ''), sum = (l, f) => l.reduce((a, x) => a + f(x), 0);
const pounds = (n) => ({ say: gb(n), n, in: 'GBP' }), monthly = (d) => num((d.note.match(/[£₹][\d,]+(?= a month)/) || ['0'])[0]), RATE = 110.18;
const month = (d) => (d.owes.in === 'INR' ? monthly(d) / RATE : monthly(d));

/* the debts chosen, each {d, of, id}: `of` is the record's own id, which its schedule goes by */
function made(R, list) {
	const D = R.debts, loans = list.filter((x) => x.d.last_month_owed), total = sum(list, (x) => x.d.in_pounds.n), pays = loans.filter((x) => monthly(x.d));
	const home = R.mortgage.stats.rows.find((r) => r.id === 'interest' || /interest left/i.test(r.label)), LEFT = num(home.say);
	D.debts = list.map((x) => ({ ...x.d, id: x.id, share: x.d.share && (100 * x.d.in_pounds.n / total).toFixed(1) + '%', share_n: x.d.share && x.d.in_pounds.n / total }));
	D.total = pounds(total); D.total_alt = { say: inr(sum(list, (x) => (x.d.in_rupees || { n: 0 }).n)), n: sum(list, (x) => (x.d.in_rupees || { n: 0 }).n), in: 'INR' };
	/* interest: the mortgage's is on its own record; what the household's total holds beyond it belongs to the other loans, once for each time they are here */
	const rest = D.by_member[3].interest_left.n - LEFT, times = loans.filter((x) => x.of === 'car_loan_1').length, has = loans.some((x) => x.of === 'mortgage'), interest = (has ? LEFT : 0) + rest * times;
	const each = Math.round(sum(pays, (x) => month(x.d)));
	D.facts = loans.length ? [{ label: 'Each month', say: gb(each), note: pays.length + ' loans' }, { label: 'Interest left', say: gb(interest), note: 'at today’s rates' }, D.facts[2]] : [{ label: 'Each month', say: '£0', note: 'no loans' }, { label: 'Interest left', say: '£0', note: 'no loans' }, { label: 'Debt-free', say: 'Today', note: 'nothing is owed' }];
	D.schedule = loans.length ? D.schedule.map((s) => { const l = {}; loans.forEach((x) => { if (s.loans[x.of]) l[x.id] = s.loans[x.of]; }); const t = { ...s, loans: l, left: sum(Object.values(l), (v) => v) }; if (s.note && s.note.includes('Phone plan') && !loans.some((x) => x.of === 'bnpl_1')) delete t.note; if (s.note && !/Phone plan|mortgage/.test(s.note) && !times) delete t.note; return t; }) : [];
	/* who owes what: half of the mortgage each */
	const whose = (w) => list.filter((x) => x.d.note.startsWith(w) || x.of === 'mortgage'), part = (x, n) => (x.of === 'mortgage' ? n / 2 : n);
	const row = (w) => { const l = whose(w); return { who: w, owes: pounds(sum(l, (x) => part(x, x.d.in_pounds.n))), month: pounds(sum(l, (x) => part(x, month(x.d)))), interest_left: pounds((has ? LEFT / 2 : 0) + (w === 'Akash' ? rest * times : 0)), total: false }; };
	const was = D.member_debts; D.by_member = [row('Akash'), row('Mashu'), D.by_member[2], { who: 'Household', owes: D.total, month: pounds(each), interest_left: pounds(interest), total: true }];
	D.member_debts = {}; for (const w of ['Akash', 'Mashu']) { const l = whose(w).filter((x) => x.d.last_month_owed); if (l.length) D.member_debts[w] = l.map((x) => was[w].find((r) => r.label.indexOf(x.d.name) === 0)); }
	D.coming_up = D.coming_up.flatMap((c) => list.filter((x) => x.of === c.id).map((x) => ({ ...c, id: x.id })));
	if (!list.some((x) => x.of === 'card')) { D.card = null; D.line = loans.length ? 'After each loan’s last payment. Rupees in pounds at £1 = ₹110.18.' : 'No loan and no card is on record.'; }
}
const pick = (R, ids) => ids.map((i) => ({ d: R.debts.debts.find((x) => x.id === i), of: i, id: i }));

module.exports = {
	two: { head: '2 loans · Wed 2 Dec', count: '2 debts', make(R) { made(R, pick(R, ['mortgage', 'bnpl_1'])); R.debts.by_member_note = 'Akash has half of the mortgage; Mashu has the other half and the Phone plan; Mani has none. Interest left counts the mortgage at 4.39% after its fixed rate ends on Fri 30 Jun 2028, since the lender’s variable rate is not known yet.'; } },
	/* the household's own loans three times over, all but the mortgage and one Phone plan: 24 loans and the card */
	many: { head: '24 loans and a card · Wed 2 Dec', count: '25 debts', make(R) {
		const all = R.debts.debts.map((d) => d.id), small = all.filter((i) => i !== 'mortgage' && i !== 'card'), again = (n) => small.filter((i) => n < 3 || i !== 'bnpl_1').map((i) => ({ ...pick(R, [i])[0], id: `${i}x${n}` }));
		made(R, [...pick(R, all), ...again(2), ...again(3)]); R.debts.by_member_note = 'The mortgage counts half to Akash and half to Mashu. Interest left counts it at 4.39% after its fixed rate ends on Fri 30 Jun 2028, since the lender’s variable rate is not known yet.';
	} },
	none: { head: 'Nothing owed · Wed 2 Dec', count: '0 debts', make(R) { made(R, []); } },
	/* the thinnest loan the household has: a balance and the month it is to be paid off */
	thin: thin(true), bare: thin(false)
};
function thin(ends) {
	return { swap: true, make(R) {
		const d = R.debts.debts.find((x) => x.id === 'home_loan_1'), h = R.homeloan, was = h.title;
		Object.assign(h, { title: d.name, over: 'Home loan · India · Akash’s', sub: ends ? 'Ends Jan 2030' : 'No end date on record', line: `${d.owes.say} left to pay.`, update: 'Update ' + d.name, ask: 'Ask about ' + d.name, value: d.owes, alt: d.in_pounds, chips: ends ? [{ text: 'Ends Jan 2030', tone: 'neutral' }] : [] });
		h.stats = { ...h.stats, rows: ends ? h.stats.rows.filter((r) => r.id === 'ends') : [] }; h.events = ends ? { aside: '1 event', rows: h.events.rows.filter((r) => r.id === 'payoff') } : { aside: '', rows: [] };
		if (!ends) { d.last_month_owed = null; d.note = 'Akash'; }
		return { was, now: d.name };
	} };
}
