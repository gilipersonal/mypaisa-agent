// MA-497: the made-up household with nothing owed, with six records, and with nothing at all, for the canvases that show how the pages cope.
// Each takes the views' three documents ({ home, assets, debts }, from kit/docs) and changes them; every figure is one of theirs, or a sum of them.
const gbp = (n) => ({ amount: String(Math.round(n)), currency: 'GBP' }), RATE = 110.18, inr = (n) => ({ amount: String(Math.round(n * RATE)), currency: 'INR' });
const pct = (n, of) => ((100 * n) / of).toFixed(1) + '%', sum = (list) => list.reduce((a, n) => a + n, 0);

/* one month, today, with nothing owed in it */
function clear(K) {
	const P = K.home.page, total = P.total.figs[0].fig;
	P.months = [{ label: 'Today', owed: gbp(0), net: total, up: 0, owedShare: 0, owedPct: '0%', oursPct: '100%' }];
	P.loans = []; P.debt = 'none'; K.debts.groups = [];
}

/* six records: a home, a pension, an ISA, a saver and two accounts. By owner, each record's part (a joint home counts half to each) */
const KEPT = { home: { Akash: 0.5, Mashu: 0.5 }, pension_akash: { Akash: 1 }, share_1: { Akash: 1 }, saver: { Mashu: 1 }, cash_2: { Akash: 1 }, cash_1: { Mashu: 1 } };
const SUB = { property: '1 home', pensions: '1 pension', investments: '1 fund', deposits: '1 fixed term', cash: '2 accounts' };
function few(K) {
	const A = K.assets, S = A.summary, P = K.home.page;
	A.groups.forEach((g) => { g.rows = g.rows.filter((r) => KEPT[r.id]); });
	const worth = (r) => +r.fig.amount, all = A.groups.flatMap((g) => g.rows), total = sum(all.map(worth)), held = (rows, who) => sum(rows.map((r) => worth(r) * (KEPT[r.id][who] || 0)));
	const PEOPLE = ['Akash', 'Mashu'], soon = (tags) => sum(all.filter((r) => tags.includes(r.tags.liquidity)).map(worth));
	A.groups.forEach((g) => {
		const own = sum(g.rows.map(worth)), part = S.chart.switches[0].parts.find((p) => p.id === g.id);
		g.count = g.rows.length; g.total = gbp(own); g.share = own / total; g.shareText = pct(own, total); g.split = [{ id: g.rows[0].tags.liquidity, count: g.rows.length, fig: gbp(own), share: 1 }];
		g.changes = g.rows.map((r) => r.change).filter(Boolean); delete g.trail;
		Object.assign(part, { fig: gbp(own), alt: inr(own), share: own / total, shareText: pct(own, total), sub: SUB[g.id], head: SUB[g.id] + ' · of what we own' });
		part.lists.find((l) => l.title === 'Whose').lines = PEOPLE.map((w) => ({ label: w, fig: gbp(held(g.rows, w)) })).filter((l) => +l.fig.amount);
		part.lists.find((l) => l.title === 'Where').lines = [{ label: 'UK', fig: gbp(own) }];
	});
	A.head = '6 assets in the UK';
	Object.assign(S.hero, { total: gbp(total), alt: inr(total), aside: '6 records', line: 'All in the UK, in pounds' });
	S.hero.parts = [{ id: 'liquid', label: 'Liquid now', note: '3 records', fig: gbp(soon(['liquid', 'marketable'])) }, { id: 'fixed', label: 'Fixed term', note: '1 pays out at maturity', fig: gbp(soon(['fixed_term'])) }, { id: 'locked', label: 'Locked', note: '1 home, 1 pension', fig: gbp(soon(['illiquid', 'locked_in'])) }];
	S.whose.members = PEOPLE.map((w) => ({ label: w, fig: gbp(held(all, w)), note: pct(held(all, w), total) + ' · their own, and their share of each joint record' }));
	S.whose.places = [{ label: 'United Kingdom', fig: gbp(total), note: '100% · 6 records' }];
	S.look = S.look.filter((l) => l.to.record === 'home'); S.maturing.rows = S.maturing.rows.filter((r) => r.id === 'saver');
	S.methods = { ...S.methods, aside: '2 records take one', rows: [{ count: '2 records', label: 'Default', method: 'default', note: '6% a year: an ISA and a pension with no dated pay-ins' }], foot: 'Property grows at its valuations or the household’s 6% CAGR, a deposit by its terms, and cash not at all: 4 records take no XIRR.' };
	/* how the ISA and the saver got here: put in, rose, and what is not known */
	const isa = all.find((r) => r.id === 'share_1'), saver = all.find((r) => r.id === 'saver'), was = Object.fromEntries(A.trail.steps.map((s) => [s.way, s])), put = +isa.moved.find((m) => m.way === 'in').fig.amount;
	A.trail.title[1].fig = gbp(worth(isa) + worth(saver));
	A.trail.steps = [{ ...was.in, fig: gbp(put) }, { ...was.up, fig: isa.change.fig, change: isa.change }, { ...was.rest, fig: saver.fig }, { ...was.now, fig: gbp(worth(isa) + worth(saver)) }];
	/* Assets reads each person's part of a kind from Home's document */
	P.picks[0].whose.members = P.picks[0].whose.members.filter((m) => PEOPLE.includes(m.label));
	P.picks.forEach((p) => { const who = p.id.startsWith('member:') && P.picks[0].whose.members.find((m) => m.id === p.id); if (who) p.own.kinds = A.groups.map((g) => ({ id: 'kind:' + g.id, fig: gbp(held(g.rows, who.label)) })).filter((k) => +k.fig.amount); });
}

function empty(K) {
	clear(K); const A = K.assets, P = K.home.page;
	P.total.figs.forEach((f) => { f.fig = { ...f.fig, amount: '0' }; }); P.months[0].net = gbp(0); P.months[0].oursPct = '0%'; P.payouts = { ...P.payouts, items: [], total: gbp(0), more: 0, together: [] };
	A.groups = []; A.head = 'No assets yet'; A.summary.hero.total = gbp(0); A.summary.hero.alt = inr(0); A.summary.hero.parts = []; A.summary.look = []; A.summary.maturing.rows = []; A.summary.chart.switches[0].parts = [];
	P.picks.forEach((p) => { p.own.kinds = []; p.own.fig = gbp(0); }); K.home.empty = A.empty = true;
}
module.exports = { clear, few, empty };
