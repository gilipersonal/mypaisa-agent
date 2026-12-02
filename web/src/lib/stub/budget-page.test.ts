import { describe, expect, it } from 'vitest';
import type {
	BudgetDetail,
	BudgetView,
	IncomeDetail,
	PotDetail,
	RecordsDetail,
	SpendingDetail
} from '#lib/wealth/budget.ts';
import type { Said } from '#lib/wealth/forecast.ts';
import { buildBudget, type StatementStage } from './budget-page.ts';
import { addCategory, changeKey, changePlan, changeSalary, correctIncome, undoBudget } from './budget-plan.ts';
import figures from './household.json';
import { StubHousehold } from './household.ts';
import { seedEvening } from './ways.ts';

const at = (hm: string) => new Date(`2026-11-06T${hm}:00`);
const words = (parts: readonly Said[]) =>
	parts.map((p) => p.text ?? `${p.fig?.pre ?? ''}[${p.fig?.amount ?? ''}${p.fig?.currency ?? ''}]`).join('');
const amount = (v: { fig: { amount: string; pre?: string } }) => `${v.fig.pre ?? ''}${v.fig.amount}`;

function view(
	h: StubHousehold,
	month?: string,
	opts: { view?: string; currency?: 'GBP' | 'INR' | 'USD' | 'EUR'; stage?: StatementStage } = {}
) {
	return buildBudget(
		h,
		{ month, view: opts.view ?? 'household', currency: opts.currency ?? 'GBP' },
		at('08:10'),
		opts.stage
	);
}
const detail = <K extends BudgetDetail['kind']>(v: BudgetView, line: string, kind: K) =>
	v.details.find((d) => d.line === line && d.kind === kind) as Extract<BudgetDetail, { kind: K }>;
const lines = (v: BudgetView) => v.ledger.lines.map((l) => [l.title, words(l.sub), amount(l)]);
const potHousehold = () => {
	const h = new StubHousehold();
	seedEvening(h, 'pot');
	return h;
};

describe('MA-96 AC3: November, open, as one ledger that adds up (board 1, as the page opens)', () => {
	it('draws the lines, the surplus they add up to, and the pot with its audit row and Undo', () => {
		const v = view(potHousehold());
		expect(v.head).toBe('November 2026 · open · Fri 6 Nov · Illustrative');
		expect(v.ledger.meta).toBe(
			'Open, as planned on Fri 6 Nov · take-home, in pounds · tap a line to see what makes it'
		);
		expect(lines(v)).toEqual([
			['Income', 'expected: Arun [4350GBP] · Asha [3050GBP] · Pune rent [160GBP]', '7560'],
			['Spending plan', '12 categories · actuals arrive with November’s statements', '−2682'],
			['EMIs', 'Mortgage [1456GBP] · Car loan [347GBP] · HDFC [350GBP]', '−2153'],
			['SIP', 'Parag Parikh Flexi Cap · [10000INR]', '−89'],
			['School fees pot', '[690GBP] a month to Dec 2028, drawn Jan 2029 to Feb 2035; put in by a rearrangement', '−690']
		]);
		const pot = v.ledger.lines.at(-1);
		expect(pot?.chip && words(pot.chip.text)).toBe('added Mon 26 Oct');
		expect(pot?.audit?.undo).toEqual({ kind: 'way', id: 'pot' });
		expect(v.ledger.total).toMatchObject({ title: 'Planned surplus' });
		expect(words(v.ledger.total.sub)).toBe('the lines above, added · [2636GBP] before the pot');
		// The board's sums: £2,636 before the pot, £1,946 with it.
		expect(v.ledger.total.fig.amount).toBe('1946');
		const sum = v.ledger.lines.reduce((s, l) => s + (l.fig.pre === '−' ? -1 : 1) * Number(l.fig.amount), 0);
		expect(sum).toBe(1946);
		expect(v.ledger.facts).toEqual([{ label: 'Savings rate, planned', value: '25.7% of take-home' }]);
		expect(v.month).toMatchObject({ prev: { id: '2026-10' }, nextNote: 'December opens on Tue 1 Dec' });
		expect(v.months.map((m) => [m.label, m.open, words(m.sub), m.fig.amount, words(m.menu)])).toEqual([
			['November 2026', true, 'planned surplus, with the School fees pot', '1946', 'planned surplus [1946GBP]'],
			['October 2026', false, '▲ [436GBP] above its plan of [2636GBP]', '3072', 'surplus [3072GBP]']
		]);
		const spending = detail(v, 'spending', 'spending');
		expect(words(spending.title)).toBe('Spending plan, [2682GBP] a month');
		expect(spending.rows.map((r) => [r.id, r.key, r.fig.amount])).toContainEqual([
			'Health',
			'UK health 4% a year',
			'60'
		]);
		expect(spending.rows.find((r) => r.id === 'Family support, India')?.plan.fig).toEqual({
			amount: '25000',
			currency: 'INR'
		});
		expect(spending.keys?.map((k) => `${k.title} ${k.sub}`)).toEqual([
			'UK 2.5% a year',
			'UK health 4% a year',
			'India 5% a year',
			'UK school fees 4.5% a year'
		]);
	});

	it('without the pot is £2,636, and a member is offered no Undo and no pencil', () => {
		expect(view(new StubHousehold()).ledger.total.fig.amount).toBe('2636');
		const h = new StubHousehold({ me: 'asha' });
		seedEvening(h, 'pot');
		const v = view(h);
		expect(v.admin).toBe(false);
		expect(v.ledger.lines.at(-1)?.audit?.undo).toBeUndefined();
		expect(detail(v, 'spending', 'spending').rows.every((r) => r.plan.edit === undefined)).toBe(true);
		expect(detail(v, 'spending', 'spending').keys).toBeUndefined();
		expect(detail(v, 'income', 'income').note).toContain('Only an admin changes it; Arun is one.');
		expect(
			detail(v, 'income', 'income')
				.groups.flatMap((g) => g.rows)
				.every((r) => r.edit === undefined)
		).toBe(true);
	});
});

describe('MA-96 AC3: October, closed, plan against actual (board 1, Spending open)', () => {
	const v = view(potHousehold(), '2026-10');

	it('adds up to October’s £3,072 against a plan of £2,636', () => {
		expect(v.head).toBe('October 2026 · closed Sun 1 Nov 09:02 · Illustrative');
		expect(words(v.ledger.chip.text)).toBe('▲ [436GBP] above plan');
		expect(lines(v)[1]).toEqual(['Spending', '12 categories · [436GBP] under the [2682GBP] plan', '−2246']);
		expect(v.ledger.total.fig.amount).toBe(String(figures.budget_oct.surplus_actual));
		expect(words(v.ledger.total.sub)).toBe('the lines above, added · plan [2636GBP]');
		expect(v.ledger.facts).toEqual([
			{ label: 'Savings rate', value: '40.6%' },
			{ label: 'In the plan', value: '34.9%' }
		]);
		expect(v.month).toMatchObject({ prevNote: 'The budget starts in October 2026', next: { id: '2026-11' } });
	});

	it('draws each category on one scale with its plan as the tick, and its statement lines add up to its actual', () => {
		const s = detail(v, 'spending', 'spending');
		expect(words(s.title)).toBe('Spending, [2246GBP] of [2682GBP] planned');
		expect(s.source).toBe('From the Barclaycard statement of Sun 1 Nov and Monzo’s for October: 22 lines.');
		const bills = s.rows.find((r) => r.id === 'Bills and council tax');
		expect(bills?.meter).toEqual({ fill: 100, tick: 97.4, aria: 'Bills and council tax: 103 per cent of plan' });
		expect(bills && words(bills.right)).toBe('▲ [11GBP] over');
		const groceries = s.rows.find((r) => r.id === 'Groceries');
		expect(groceries?.lines?.title).toBe('October’s lines · 4');
		expect(groceries?.lines?.rows.map((r) => `${r.name} · ${r.sub} · ${r.fig.amount}`)).toEqual([
			'Tesco · Thu 8 Oct · Barclaycard · 463',
			'Lidl · Sun 18 Oct · Barclaycard · 100',
			'Waitrose · Tue 27 Oct · Barclaycard · 81',
			'Sainsbury’s · Wed 7 Oct · Barclaycard · 58'
		]);
		expect(groceries?.rises.by && words(groceries.rises.by)).toBe('[700GBP] a month by Jan 2029');
		expect(groceries?.plan.edit?.hint).toBe(
			'From November, the open month, on; October is closed and keeps £650. The plan and the forecast run again when you save.'
		);
		for (const row of s.rows) {
			const actual = figures.budget_oct.plan.find((p) => p.category === row.id)?.actual;
			expect(row.lines?.rows.reduce((t, r) => t + Number(r.fig.amount), 0)).toBe(actual);
		}
		expect(s.rows.find((r) => r.id === 'Holidays')?.lines?.empty).toBe('No lines in October.');
		expect(s.rows.find((r) => r.id === 'Transport')?.right.map((p) => p.text ?? p.fig?.amount)).toEqual([
			'▼ ',
			'22',
			' under'
		]);
		expect(s.rows.find((r) => r.id === 'Insurance')?.right).toEqual([{ text: 'on plan' }]);
	});
});

describe('MA-96 AC2: each member’s income with its history and what is planned ahead (board 6)', () => {
	it('lists the pay now, the plan items and the years before, with growth measured from the first year', () => {
		const h = potHousehold();
		h.addPlan({
			id: 'salary_step',
			effect: 'change_flow',
			what: 'Arun’s salary',
			type: 'income',
			ccy: 'GBP',
			amount: '5500',
			start: '2028-09',
			growth: '4.8',
			words: 'my salary goes to £5,500 a month from Sep 2028',
			by: 'arun',
			at: new Date('2026-10-26T20:53:00'),
			asSet: true
		});
		const income = detail(view(h), 'income', 'income');
		expect(words(income.title)).toBe('Income, [7560GBP] a month');
		const rows = (g: IncomeDetail['groups'][number] | undefined) =>
			g?.rows.map((r) => [r.title, r.sub, r.fig.amount, r.plan === true]);
		expect(income.groups[0]?.growth).toBe('▲ 4.8% a year since 2022');
		expect(rows(income.groups[0])).toEqual([
			['Now', 'take-home salary, the same since 2025', '4350', false],
			['From Sep 2028', 'planned in the chat, Mon 26 Oct · then 4.8% each April', '5500', true],
			['2024', 'take-home, a month', '4100', false],
			['2023', 'take-home, a month', '3850', false],
			['2022', 'take-home, a month', '3600', false]
		]);
		expect(income.groups[1]?.growth).toBe('▲ 3.5% a year since 2023');
		expect(rows(income.groups[1])?.[1]).toEqual([
			'Each March from 2027',
			'annual bonus, to 2052 · growing 3.5% a year',
			'3000',
			true
		]);
		expect(rows(income.groups[2])).toEqual([
			['Flat, Pune', 'rent · joint, half each · £160 in pounds', '18000', false]
		]);
		expect(income.groups[0]?.rows[0]?.edit?.id).toBe('income:arun:now');
	});

	it('after "my salary is now £4,600" keeps £4,350 as the history and measures 6.3% a year (board 6, after the chat)', () => {
		const h = potHousehold();
		changeSalary(h, 'arun', '4600', at('08:21'));
		const v = view(h);
		const arun = detail(v, 'income', 'income').groups[0];
		expect(arun?.growth).toBe('▲ 6.3% a year since 2022');
		expect(arun?.rows.slice(0, 2).map((r) => [r.title, r.sub, r.fig.amount])).toEqual([
			['Now', 'take-home salary · from November, said in the chat Fri 6 Nov 08:21', '4600'],
			['2025 to Oct 2026', 'kept as it was', '4350']
		]);
		expect(v.ledger.lines[0]?.fig.amount).toBe('7810');
		// October keeps the pay it had.
		expect(view(h, '2026-10').ledger.lines[0]?.fig.amount).toBe('7560');
	});

	it('in rupees keeps each record in its own currency, with its rupees under it (board 17)', () => {
		const v = view(potHousehold(), '2026-10', { currency: 'INR' });
		expect(v.head).toBe('October 2026 · closed Sun 1 Nov 09:02 · £1 = ₹112.50, Fri 23 Oct · Illustrative');
		expect(v.ledger.meta).toContain('take-home, in rupees at £1 = ₹112.50');
		expect(lines(v)).toEqual([
			['Income', 'Arun [4350GBP] · Asha [3050GBP] · Pune rent [18000INR]', '850500'],
			['Spending', '12 categories · [49050INR] under the [301725INR] plan', '−252675'],
			['EMIs', 'Mortgage [1456GBP] · Car loan [347GBP] · HDFC [39390INR]', '−242213'],
			['SIP', 'Parag Parikh Flexi Cap · [10000INR]', '−10013']
		]);
		expect(v.ledger.total.fig.amount).toBe('345599');
		expect(words(v.ledger.total.sub)).toBe('the lines above, added · plan [296549INR]');
		const income = detail(v, 'income', 'income');
		expect(income.groups[0]?.rows[0]?.inr?.amount).toBe('489375');
		expect(income.groups[2]?.rows[0]?.sub).toBe('rent · joint, half each');
		const nov = view(potHousehold(), undefined, { currency: 'INR' });
		expect(nov.ledger.total.fig.amount).toBe('218924');
		expect(detail(nov, 'spending', 'spending').note).toMatch(/Each category keeps its own currency\.$/);
		expect(view(potHousehold(), undefined, { currency: 'USD' }).ledger.meta).toContain('in dollars at £1 = $1.30');
	});
});

describe('MA-96 AC3: whose view, the EMIs, the SIP and the pot (boards 11, 12 and 15)', () => {
	it('Me: Arun’s own lines and his half of the joint ones, £759 against a plan of £323', () => {
		const v = view(potHousehold(), '2026-10', { view: 'arun' });
		expect(lines(v)).toEqual([
			['Income', 'Arun [4350GBP] · half the Pune rent [80GBP]', '4430'],
			['Spending', '12 categories · [436GBP] under the [2682GBP] plan', '−2246'],
			['EMIs', 'half the mortgage [728GBP] · Car loan [347GBP] · HDFC [350GBP]', '−1425']
		]);
		expect(v.ledger.total.fig.amount).toBe('759');
		expect(words(v.ledger.total.sub)).toBe('the lines above, added · plan [323GBP] · the household’s is [3072GBP]');
		expect(v.ledger.note).toBe(
			'Arun’s own records and his half of the joint ones. The SIP is Asha’s, so it is not among these lines; Household shows every line.'
		);
		expect(v.ledger.facts.map((f) => f.value)).toEqual(['17.1%', '7.3%']);
		expect(v.months[0]?.fig).toMatchObject({ amount: '367', pre: '−' });
		const rent = detail(v, 'income', 'income').groups.at(-1)?.rows[0];
		expect(rent).toMatchObject({ sub: 'rent · joint, your half of ₹18,000 · £80 in pounds', fig: { amount: '9000' } });
		expect(rent?.edit).toBeUndefined();
	});

	it('Asha: no Spending among her lines, on her plan of £2,313', () => {
		const v = view(potHousehold(), '2026-10', { view: 'asha' });
		expect(v.ledger.lines.map((l) => l.id)).toEqual(['income', 'emis', 'sip']);
		expect(v.ledger.total.fig.amount).toBe('2313');
		expect(words(v.ledger.chip.text)).toBe('on plan');
		expect(v.ledger.facts.map((f) => f.value)).toEqual(['73.9%', '73.9%']);
		expect(words(v.months[1]?.sub ?? [])).toBe('on its plan of [2313GBP]');
		expect(v.details.some((d) => d.line === 'spending')).toBe(false);
		expect(detail(v, 'emis', 'records').note).toMatch(/^One payment,/);
	});

	it('opens the EMIs, the SIP and the pot read-only, each a way to its record', () => {
		const nov = view(potHousehold());
		const emis: RecordsDetail = detail(nov, 'emis', 'records');
		expect(emis.rows.map((r) => [r.title, r.sub, r.fig.amount, r.second?.amount, r.href])).toEqual([
			['Mortgage · Nationwide', 'joint · Sun 1 Nov, autopay', '1456', undefined, '/debts'],
			['Car loan · Close Brothers', 'Arun · Fri 20 Nov, autopay', '347', undefined, '/debts'],
			['Home loan · HDFC', 'Arun · Pune flat · paid Thu 5 Nov', '39390', '350', '/debts']
		]);
		expect(view(potHousehold(), '2026-10').details.find((d) => d.line === 'sip')).toMatchObject({
			rows: [{ title: 'Parag Parikh Flexi Cap', sub: 'Asha · Sat 10 Oct', href: '/assets' }]
		});
		const pot: PotDetail = detail(nov, 'pot', 'pot');
		expect(pot.rows.map((r) => [r.title, words(r.sub), r.fig.amount])).toEqual([
			['This month, into the pot', 'November 2026, the first of 26 months', '690'],
			['Into the pot', '[690GBP] a month, Nov 2026 to Dec 2028', '17940'],
			[
				'Out of it, to Feb 2035',
				'from Jan 2029 it tops the surplus up to your [500GBP] floor when the school fees push a month below',
				'19056'
			],
			['The difference', 'its interest at 3%', '1116']
		]);
		expect(pot.note).toBe(
			'Put in by a rearrangement in the chat on Mon 26 Oct at 20:46, so the school fees from Jan 2029 never take a month below your floor.'
		);
	});
});

describe('MA-96 AC3: October before it closed, its statements waiting, partly in and in (board 14)', () => {
	it('waiting: the plan, the banner, and no November yet', () => {
		const v = view(potHousehold(), undefined, { stage: 'waiting' });
		expect(v.month).toMatchObject({ id: '2026-10', open: true, nextNote: 'November opens when October closes' });
		expect(v.head).toBe('October 2026 · open · statements not confirmed yet · Sun 1 Nov 08:43 · Illustrative');
		expect(v.banner?.text).toBe(
			'Barclaycard, 16 lines, £1,458. Monzo, 6 spending lines, £788, and 5 that are not spending. Nothing is saved until you confirm in the chat.'
		);
		expect(lines(v)[1]).toEqual([
			'Spending plan',
			'12 categories · actuals arrive when you confirm October’s statements',
			'−2682'
		]);
		expect(v.ledger.total).toMatchObject({ title: 'Planned surplus', fig: { amount: '2636' } });
		expect(v.months.map((m) => words(m.sub))).toEqual(['planned surplus; its statements are waiting']);
		expect(v.historyNote).toBe('The budget starts in October 2026. November opens when October closes.');
	});

	it('partly in: £788 so far and £4,530, not final', () => {
		const v = view(potHousehold(), undefined, { stage: 'partly' });
		expect(v.ledger.lines[1]).toMatchObject({ title: 'Spending so far', fig: { amount: '788' } });
		expect(v.ledger.total).toMatchObject({ title: 'Surplus so far', fig: { amount: '4530' } });
		const s: SpendingDetail = detail(v, 'spending', 'spending');
		expect(s.note).toContain('Eight categories have no lines until the Barclaycard statement is confirmed.');
		expect(s.rows.find((r) => r.id === 'Groceries')?.right).toEqual([{ text: 'no lines yet' }]);
		expect(s.rows.find((r) => r.id === 'Giving')?.right).toEqual([{ text: 'so far' }]);
		expect(s.rows.find((r) => r.id === 'Groceries')?.lines?.empty).toBe(
			'No lines yet: the Barclaycard statement is waiting.'
		);
	});

	it('in: £3,072 so far, the month closing at the check-in', () => {
		const v = view(potHousehold(), undefined, { stage: 'in' });
		expect(v.ledger.total).toMatchObject({ title: 'Surplus so far', fig: { amount: '3072' } });
		expect(v.ledger.meta).toMatch(/^Open: both statements are in, 22 lines · closes at the check-in on the 1st/);
		expect(v.banner).toBeUndefined();
	});
});

describe('MA-96 AC6: the morning of Fri 6 Nov, changed in place and in the chat (boards 4, 7, 8, 9 and 19)', () => {
	it('moves the spending plan £2,682 → £2,722 → £2,772 → £2,832 and the surplus to £2,046', () => {
		const h = potHousehold();
		const spend = () => detail(view(h), 'spending', 'spending');
		changePlan(h, 'Eating out', '220', 'in place', at('08:12'));
		expect(words(spend().title)).toBe('Spending plan, [2722GBP] a month');
		changePlan(h, 'groceries', '700', 'in the chat', at('08:14'));
		expect(words(spend().title)).toBe('Spending plan, [2772GBP] a month');
		addCategory(h, 'Kids’ activities', '60', 'UK', at('08:17'));
		expect(words(spend().title)).toBe('Spending plan, [2832GBP] a month');
		changeSalary(h, 'arun', '4600', at('08:21'));
		const v = view(h);
		expect(v.ledger.total.fig.amount).toBe('2046');
		expect(words(v.ledger.total.sub)).toBe('the lines above, added · [2736GBP] before the pot');
		expect(v.ledger.facts[0]?.value).toBe('26.2% of take-home');
		expect(v.ledger.lines[1]?.sub).toEqual([{ text: '13 categories · actuals arrive with November’s statements' }]);
		const rows = spend().rows;
		const eating = rows.find((r) => r.id === 'Eating out');
		expect(eating?.saved?.audit).toBe(
			'Audit · Eating out · plan £180 → £220 a month, from November · Arun · Fri 6 Nov 08:12 · in place'
		);
		expect(eating?.chip).toBeUndefined();
		expect(eating?.rises.by).toBeUndefined();
		const groceries = rows.find((r) => r.id === 'Groceries');
		expect(groceries?.chip && words(groceries.chip.text)).toBe('changed 08:14');
		expect(groceries?.audit).toEqual({
			text: 'Audit · Budget plan changed · Groceries £650 → £700 a month from November · Arun · Fri 6 Nov 08:14 · in the chat',
			undo: { kind: 'budget', id: 'b2' }
		});
		expect(rows.find((r) => r.id === 'Kids’ activities')).toMatchObject({
			id: 'Kids’ activities',
			key: 'UK 2.5% a year',
			chip: { text: [{ text: 'added 08:17' }] }
		});
		// October keeps its own plans: the closed month is not changed by a change from November.
		const oct = detail(view(h, '2026-10'), 'spending', 'spending');
		expect(oct.rows.map((r) => r.id)).not.toContain('Kids’ activities');
		expect(oct.rows.find((r) => r.id === 'Groceries')?.plan.fig.amount).toBe('650');
	});

	it('after an Undo, a category says so and shows the Undo’s row, with no Undo of its own (board 21)', () => {
		const h = potHousehold();
		const change = changePlan(h, 'Groceries', '700', 'in the chat', at('08:14'));
		undoBudget(h, change.id, at('08:26'));
		const groceries = detail(view(h), 'spending', 'spending').rows.find((r) => r.id === 'Groceries');
		expect(groceries?.chip).toEqual({ text: [{ text: 'undone 08:26' }], tone: 'plain' });
		expect(groceries?.audit).toEqual({
			text: 'Audit · Undone · Groceries plan £700 → £650 a month from November · Arun · Fri 6 Nov 08:26 · in the chat'
		});
		expect(groceries?.rises.by && words(groceries.rises.by)).toBe('[700GBP] a month by Jan 2029');
	});

	it('shows a key corrected in place, and corrections of pay and rent with their saved rows', () => {
		const h = potHousehold();
		addCategory(h, 'Kids’ activities', '60', 'UK', at('08:17'));
		changeKey(h, 'Kids’ activities', 'UK school fees', 'in place', at('08:25'));
		correctIncome(h, 'asha:2024', '2950', at('08:30'));
		correctIncome(h, 'rent', '19000', at('08:31'));
		const v = view(h);
		const kids = detail(v, 'spending', 'spending').rows.find((r) => r.id === 'Kids’ activities');
		expect(kids?.key).toBe('UK school fees 4.5% a year');
		expect(kids?.saved?.audit).toBe(
			'Audit · Kids’ activities · rises with UK 2.5% → UK school fees 4.5% a year · Arun · Fri 6 Nov 08:25 · in place'
		);
		const income = detail(v, 'income', 'income');
		expect(income.groups[1]?.rows.find((r) => r.title === '2024')).toMatchObject({
			fig: { amount: '2950' },
			saved: { audit: expect.stringMatching(/^Audit · Asha · take-home in 2024 .* · in place$/) as string }
		});
		expect(income.groups[2]?.rows[0]).toMatchObject({
			fig: { amount: '19000' },
			sub: 'rent · joint, half each · £169 in pounds'
		});
		expect(v.ledger.lines[0]?.fig.amount).toBe('7569');
	});

	// MA-381 retires board 19's "thirteen with no fold": the page shows the categories as tiles, largest plan first,
	// and folds the smallest into "Other N" (Web v5 · Lists 1a, boards 4 and 5; `components/budget/tiles.ts`).
	it('MA-381 AC4: names a long category in full and reads every one, largest plan first, for the tiles to fold', () => {
		const h = potHousehold();
		const name = 'Kids’ activities: swimming lessons, football club and school trips';
		addCategory(h, name, '60', 'UK', at('08:17'));
		const rows = detail(view(h), 'spending', 'spending').rows;
		expect(rows).toHaveLength(13);
		expect(rows.map((r) => r.id)).toContain(name);
		const plans = rows.map((r) => Number(r.plan.fig.currency === 'GBP' ? r.plan.fig.amount : '222'));
		expect(plans).toEqual([...plans].sort((a, b) => b - a));
		expect(rows.slice(0, 3).map((r) => r.id)).toEqual(['Groceries', 'Bills and council tax', 'Holidays']);
		const october = detail(view(h, '2026-10'), 'spending', 'spending').rows;
		expect(october.slice(0, 3).map((r) => r.id)).toEqual(['Groceries', 'Bills and council tax', 'Holidays']);
		expect(october.at(-1)?.id).toBe('Subscriptions');
	});
});

describe('MA-96 AC6: no budget yet (board 25)', () => {
	it('says what a budget is, and lists what the records already know when they know it', () => {
		const empty = view(new StubHousehold({ empty: true }));
		expect(empty.empty).toEqual({ admin: true, known: [] });
		expect(empty.head).toBe('No budget yet · Illustrative');
		expect(view(new StubHousehold({ empty: true, me: 'asha' })).empty?.admin).toBe(false);
	});
});
