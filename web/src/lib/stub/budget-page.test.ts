import { describe, expect, it } from 'vitest';
import { formatMoney } from '#lib/formatting/money.ts';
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
import {
	BUDGET_DAY,
	FIRST_MONTH,
	OPEN_MONTH,
	addCategory,
	changeKey,
	changePlan,
	changeSalary,
	correctIncome,
	undoBudget
} from './budget-plan.ts';
import { dayLabel } from './dates.ts';
import { PLANS, SCENES } from './figures-v5.ts';
import { StubHousehold } from './household.ts';
import { V5, adminOf, figuresWith, nonAdmins, scenesWith } from './oracle.ts';
import { seedEvening } from './ways.ts';

const at = (hm: string) => new Date(`${BUDGET_DAY}T${hm}:00`);
const words = (parts: readonly Said[]) =>
	parts.map((p) => p.text ?? `${p.fig?.pre ?? ''}[${p.fig?.amount ?? ''}${p.fig?.currency ?? ''}]`).join('');
const amount = (v: { fig: { amount: string; pre?: string } }) => `${v.fig.pre ?? ''}${v.fig.amount}`;
/** A share as the page writes it: one decimal place. */
const pct = (r: number) => `${(Math.round(r * 1000) / 10).toFixed(1)}%`;

const DAY = dayLabel(BUDGET_DAY);
const CLOSE = SCENES.budget_close;
const CLOSES = dayLabel(CLOSE.closes);
const CARD = SCENES.card_bill;
const BANK = CLOSE.current_statement;
const ADMIN = adminOf();
/** The member whose fund the SIP is, and so not the admin. */
const SIP_OWNER = nonAdmins().find((m) => V5.assets.some((a) => a.sip && a.owners.some(([id]) => id === m.id)));
const POT = PLANS.forecast.R2.months_2026?.[0]?.to_pot ?? 0;
const LIVING = V5.budget.living_costs.items;
const paid = V5.members.filter((m) => (m.salary_net_month_gbp?.[BUDGET_DAY.slice(0, 4)] ?? 0) > 0);
const salary = (id: string) => V5.members.find((m) => m.id === id)?.salary_net_month_gbp?.[BUDGET_DAY.slice(0, 4)] ?? 0;
/** The income line as the page writes it: each paid member's name and take-home. */
const incomeWords = (expected: boolean) =>
	`${expected ? 'expected: ' : ''}${paid.map((m) => `${m.name} [${String(salary(m.id))}GBP]`).join(' · ')}`;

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
const signed = (v: BudgetView) =>
	v.ledger.lines.reduce((s, l) => s + (l.fig.pre === '−' ? -1 : 1) * Number(l.fig.amount), 0);
const potHousehold = () => {
	const h = new StubHousehold();
	seedEvening(h, 'pot');
	return h;
};

/** What the closed month's page misses of the scenes' close: each category's plan and actual (its statement lines,
 * added), and the month's totals. An empty list is a page that says the close's figures. */
function closeMisses(h: StubHousehold): string[] {
	const close = h.scenes.budget_close;
	const v = view(h, FIRST_MONTH);
	const misses: string[] = [];
	const rows = detail(v, 'spending', 'spending').rows;
	for (const p of close.plan) {
		const row = rows.find((r) => r.id === p.category);
		if (!row) misses.push(`${p.category}: not shown`);
		else if (Number(row.fig.amount) !== p.actual)
			misses.push(`${p.category}: actual ${row.fig.amount}, not ${String(p.actual)}`);
		else if (row.lines?.rows.reduce((s, r) => s + Number(r.fig.amount), 0) !== p.actual)
			misses.push(`${p.category}: its lines do not add to ${String(p.actual)}`);
		else if (Number(row.plan.fig.amount) !== p.plan) misses.push(`${p.category}: plan ${row.plan.fig.amount}`);
	}
	const line = (id: string) => Number(v.ledger.lines.find((l) => l.id === id)?.fig.amount ?? NaN);
	if (line('income') !== close.income_gbp) misses.push('income');
	if (line('spending') !== close.spend_actual) misses.push('spending');
	if (line('emis') !== close.emis_gbp) misses.push('emis');
	if (line('sip') !== close.sip_gbp) misses.push('sip');
	if (Number(v.ledger.total.fig.amount) !== close.surplus_actual) misses.push('surplus');
	return misses;
}

describe('MA-380 AC2: the Budget page reads household-v5 and the scenes’ close', () => {
	it('says the close’s figures for the closed month, and a planted fault is named', () => {
		expect(closeMisses(new StubHousehold())).toEqual([]);
		const moved = scenesWith((s) => {
			const line = s.card_bill.lines.find((l) => l.category === 'Food');
			if (!line) throw new Error('No food on the card.');
			line.category = 'Travel';
		});
		// Food comes before Travel in the close's plan; each is named, with what the page says and what the close says.
		expect(closeMisses(new StubHousehold({ scenes: moved }))).toEqual([
			expect.stringMatching(/^Food: actual \d+, not \d+$/),
			expect.stringMatching(/^Travel: actual \d+, not \d+$/)
		]);
		const emis = scenesWith((s) => {
			s.budget_close.emis_gbp += 1;
		});
		// The page's EMIs are the loans' own; a close whose total disagrees with them is named.
		expect(closeMisses(new StubHousehold({ scenes: emis }))).toEqual(['emis']);
	});

	it('plans the open month from household-v5’s budget: a planted living cost moves its category', () => {
		const plans = (h: StubHousehold) =>
			detail(view(h), 'spending', 'spending').rows.map((r) => [r.id, Number(r.plan.fig.amount)] as const);
		const byPlan = [...CLOSE.plan].sort((a, b) => b.plan - a.plan).map((p) => [p.category, p.plan] as const);
		expect(plans(new StubHousehold())).toEqual(byPlan);
		const more = figuresWith((raw) => {
			raw.budget.living_costs.items = { ...raw.budget.living_costs.items, Fuel: 1000 };
		});
		const moved = plans(new StubHousehold({ figures: more }));
		expect(moved[0]).toEqual(['Fuel', 1000]);
		expect(moved.filter(([id, plan]) => CLOSE.plan.find((p) => p.category === id)?.plan !== plan)).toEqual([
			['Fuel', 1000]
		]);
	});
});

describe('MA-96 AC3: the open month, as one ledger that adds up (board 1, as the page opens)', () => {
	it('draws the lines, the surplus they add up to, and the pot with its audit row and Undo', () => {
		const v = view(potHousehold());
		expect(v.head).toBe(`December 2026 · open · ${DAY} · Illustrative`);
		expect(v.ledger.meta).toBe(`Open, as planned on ${DAY} · take-home, in pounds · tap a line to see what makes it`);
		expect(lines(v).map(([title, , fig]) => [title, fig])).toEqual([
			['Income', String(CLOSE.income_gbp)],
			['Spending plan', `−${String(CLOSE.spend_plan)}`],
			['EMIs', `−${String(CLOSE.emis_gbp)}`],
			['SIP', `−${String(CLOSE.sip_gbp)}`],
			['School fees pot', `−${String(POT)}`]
		]);
		expect(lines(v)[0]?.[1]).toBe(incomeWords(true));
		expect(lines(v)[1]?.[1]).toBe(
			`${String(CLOSE.plan.length)} categories · actuals arrive with December’s statements`
		);
		expect(lines(v)[2]?.[1]).toMatch(/^Car finance \[\d+GBP\] · Credit card \[\d+GBP\] · Mortgage \[\d+GBP\] · /);
		expect(lines(v)[3]?.[1]).toBe('Parag Parikh Flexi Cap · [10000INR]');
		const pot = v.ledger.lines.at(-1);
		expect(pot?.chip && words(pot.chip.text)).toBe(`added ${DAY}`);
		expect(pot?.audit?.undo).toEqual({ kind: 'way', id: 'pot' });
		expect(v.ledger.total).toMatchObject({ title: 'Planned surplus' });
		expect(words(v.ledger.total.sub)).toBe(
			`the lines above, added · [${String(CLOSE.surplus_plan)}GBP] before the pot`
		);
		expect(v.ledger.total.fig.amount).toBe(String(CLOSE.surplus_plan - POT));
		expect(signed(v)).toBe(CLOSE.surplus_plan - POT);
		expect(v.ledger.facts).toEqual([
			{ label: 'Savings rate, planned', value: `${pct((CLOSE.surplus_plan - POT) / CLOSE.income_gbp)} of take-home` }
		]);
		expect(v.month).toMatchObject({ prev: { id: FIRST_MONTH }, nextNote: 'January opens on Fri 1 Jan' });
		const gap = CLOSE.surplus_actual - CLOSE.surplus_plan;
		expect(v.months.map((m) => [m.label, m.open, words(m.sub), m.fig.amount])).toEqual([
			['December 2026', true, 'planned surplus, with the School fees pot', String(CLOSE.surplus_plan - POT)],
			[
				'November 2026',
				false,
				`${gap > 0 ? '▲' : '▼'} [${String(Math.abs(gap))}GBP] ${gap > 0 ? 'above' : 'below'} its plan of [${String(CLOSE.surplus_plan)}GBP]`,
				String(CLOSE.surplus_actual)
			]
		]);
		const spending = detail(v, 'spending', 'spending');
		expect(words(spending.title)).toBe(`Spending plan, [${String(CLOSE.spend_plan)}GBP] a month`);
		expect(spending.rows.find((r) => r.id === 'Food')).toMatchObject({
			key: 'UK 2.5% a year',
			fig: { amount: String(LIVING.Food) },
			rises: { from: 'From December' }
		});
		expect(spending.keys?.map((k) => `${k.title} ${k.sub}`)).toEqual([
			'UK 2.5% a year',
			'India 5% a year',
			'UK school fees 4.5% a year'
		]);
	});

	it('without the pot is the close’s planned surplus, and a member is offered no Undo and no pencil', () => {
		expect(view(new StubHousehold()).ledger.total.fig.amount).toBe(String(CLOSE.surplus_plan));
		const h = new StubHousehold({ me: SIP_OWNER?.id ?? '' });
		seedEvening(h, 'pot');
		const v = view(h);
		expect(v.admin).toBe(false);
		expect(v.adminName).toBe(ADMIN.name);
		expect(v.ledger.lines.at(-1)?.audit?.undo).toBeUndefined();
		expect(detail(v, 'spending', 'spending').rows.every((r) => r.plan.edit === undefined)).toBe(true);
		expect(detail(v, 'spending', 'spending').keys).toBeUndefined();
		expect(detail(v, 'income', 'income').note).toContain(`Only an admin changes it; ${ADMIN.name} is one.`);
		expect(
			detail(v, 'income', 'income')
				.groups.flatMap((g) => g.rows)
				.every((r) => r.edit === undefined)
		).toBe(true);
	});
});

describe('MA-96 AC3: the closed month, plan against actual (board 1, Spending open)', () => {
	const v = view(potHousehold(), FIRST_MONTH);
	const under = CLOSE.spend_plan - CLOSE.spend_actual;

	it('adds up to the close’s surplus against its plan', () => {
		expect(v.head).toBe(`November 2026 · closed ${CLOSES} 09:02 · Illustrative`);
		expect(words(v.ledger.chip.text)).toBe(`▲ [${String(CLOSE.surplus_actual - CLOSE.surplus_plan)}GBP] above plan`);
		expect(lines(v)[0]).toEqual(['Income', incomeWords(false), String(CLOSE.income_gbp)]);
		expect(lines(v)[1]).toEqual([
			'Spending',
			`${String(CLOSE.plan.length)} categories · [${String(under)}GBP] under the [${String(CLOSE.spend_plan)}GBP] plan`,
			`−${String(CLOSE.spend_actual)}`
		]);
		expect(v.ledger.total.fig.amount).toBe(String(CLOSE.surplus_actual));
		expect(signed(v)).toBe(CLOSE.surplus_actual);
		expect(words(v.ledger.total.sub)).toBe(`the lines above, added · plan [${String(CLOSE.surplus_plan)}GBP]`);
		expect(v.ledger.facts).toEqual([
			{ label: 'Savings rate', value: pct(CLOSE.savings_rate_actual) },
			{ label: 'In the plan', value: pct(CLOSE.surplus_plan / CLOSE.income_gbp) }
		]);
		expect(v.month).toMatchObject({ prevNote: 'The budget starts in November 2026', next: { id: OPEN_MONTH } });
	});

	it('draws each category on one scale with its plan as the tick, and its statement lines add up to its actual', () => {
		const s = detail(v, 'spending', 'spending');
		expect(words(s.title)).toBe(
			`Spending, [${String(CLOSE.spend_actual)}GBP] of [${String(CLOSE.spend_plan)}GBP] planned`
		);
		expect(s.source).toBe(
			`From the Barclaycard statement of ${dayLabel(CARD.statement)} and Monzo’s for November: ${String(CARD.lines.length + BANK.spend_lines.length)} lines.`
		);
		for (const p of CLOSE.plan) {
			const row = s.rows.find((r) => r.id === p.category);
			expect(row?.lines?.rows.reduce((t, r) => t + Number(r.fig.amount), 0)).toBe(p.actual);
			expect(row?.lines?.title).toMatch(/^November’s lines · \d+$/);
			const gap = p.actual - p.plan;
			expect(row && words(row.right)).toBe(
				gap > 0 ? `▲ [${String(gap)}GBP] over` : gap < 0 ? `▼ [${String(-gap)}GBP] under` : 'on plan'
			);
			const scale = Math.max(p.actual, p.plan);
			expect(row?.meter).toEqual({
				fill: Math.round((p.actual / scale) * 1000) / 10,
				tick: Math.round((p.plan / scale) * 1000) / 10,
				aria: `${p.category}: ${String(Math.round((p.actual / p.plan) * 100))} per cent of plan`
			});
			expect(row?.rises.from).toBe('From December, the open month; November keeps its own');
		}
		const food = s.rows.find((r) => r.id === 'Food');
		const foodLines = CARD.lines.filter((l) => l.category === 'Food').sort((a, b) => b.amount_gbp - a.amount_gbp);
		expect(food?.lines?.rows.map((r) => `${r.name} · ${r.sub} · ${r.fig.amount}`)).toEqual(
			foodLines.map(
				(l) => `${l.merchant.replace(/'/g, '’')} · ${dayLabel(l.date)} · Barclaycard · ${String(l.amount_gbp)}`
			)
		);
		const by = PLANS.forecast.R2.months_2029?.[0]?.spend.Food;
		expect(food?.rises.by && words(food.rises.by)).toBe(`[${String(by)}GBP] a month by Jan 2029`);
		expect(food?.plan.edit?.hint).toBe(
			`From December, the open month, on; November is closed and keeps £${String(LIVING.Food)}. The plan and the forecast run again when you save.`
		);
	});
});

describe('MA-96 AC2: each member’s income with what is planned ahead (board 6)', () => {
	it('lists the pay now and the plan items: a step planned in the chat, and the figure set’s bonus', () => {
		const h = potHousehold();
		h.addPlan({
			id: 'salary_step',
			effect: 'change_flow',
			what: `${ADMIN.name}’s salary`,
			type: 'income',
			ccy: 'GBP',
			amount: '5500',
			start: '2028-09',
			growth: '4.8',
			words: 'my salary goes to £5,500 a month from Sep 2028',
			by: ADMIN.id,
			at: at('20:53'),
			asSet: true
		});
		const income: IncomeDetail = detail(view(h), 'income', 'income');
		expect(words(income.title)).toBe(`Income, [${String(CLOSE.income_gbp)}GBP] a month`);
		expect(income.groups.map((g) => g.name)).toEqual(paid.map((m) => m.name));
		const rows = (g: IncomeDetail['groups'][number] | undefined) =>
			g?.rows.map((r) => [r.title, r.sub, r.fig.amount, r.plan === true]);
		const year = BUDGET_DAY.slice(0, 4);
		expect(rows(income.groups.find((g) => g.name === ADMIN.name))).toEqual([
			['Now', `take-home salary, the same since ${year}`, String(salary(ADMIN.id)), false],
			['From Sep 2028', `planned in the chat, ${DAY} · then 4.8% each April`, '5500', true]
		]);
		const bonus = PLANS.plan_items.find((p) => p.id === 'bonus');
		const owner = PLANS.plans.existing.find((p) => p.id === 'bonus')?.member_id;
		const group = income.groups.find((g) => g.name === V5.members.find((m) => m.id === owner)?.name);
		expect(rows(group)?.[1]).toEqual([
			`Each March from ${bonus?.when.slice(0, 4) ?? ''}`,
			`annual bonus, to ${bonus?.until?.slice(0, 4) ?? ''} · growing 3.5% a year`,
			String(bonus?.amount),
			true
		]);
		// household-v5 holds this year's pay alone: no years before it, so no growth is measured.
		expect(income.groups.every((g) => g.growth === undefined)).toBe(true);
		expect(income.groups[0]?.rows[0]?.edit?.id).toBe(`income:${ADMIN.id}:now`);
	});

	it('MA-380 AC2: with earlier years of pay in a household’s own record, shows the years before and the growth', () => {
		// household-v5 holds this year's pay only; a household's own file may hold the years before it too.
		const year = Number(BUDGET_DAY.slice(0, 4));
		const now = salary(ADMIN.id);
		const [y1, y2, y3] = [year - 1, year - 2, year - 3].map(String);
		const set = figuresWith((raw) => {
			raw.members = raw.members.map((m) =>
				m.id === ADMIN.id
					? {
							...m,
							salary_net_month_gbp: {
								[y3 ?? '']: now - 400,
								[y2 ?? '']: now - 200,
								[y1 ?? '']: now,
								[String(year)]: now
							}
						}
					: m
			);
		});
		const growth = `▲ ${pct((now / (now - 400)) ** (1 / 3) - 1).replace(/\.0%$/, '%')} a year since ${y3 ?? ''}`;
		const group = (h: StubHousehold) => detail(view(h), 'income', 'income').groups.find((g) => g.name === ADMIN.name);
		const mine = group(new StubHousehold({ figures: set }));
		expect(mine?.growth).toBe(growth);
		expect(mine?.rows.map((r) => [r.id, r.title, r.sub, r.fig.amount])).toEqual([
			[`${ADMIN.id}:now`, 'Now', `take-home salary, the same since ${y1 ?? ''}`, String(now)],
			[`${ADMIN.id}:${y2 ?? ''}`, y2, 'take-home, a month', String(now - 200)],
			[`${ADMIN.id}:${y3 ?? ''}`, y3, 'take-home, a month', String(now - 400)]
		]);
		expect(mine?.rows[1]?.edit?.id).toBe(`income:${ADMIN.id}:${y2 ?? ''}`);
		const theirs = group(new StubHousehold({ figures: set, me: nonAdmins()[0]?.id ?? '' }));
		expect([theirs?.growth, theirs?.rows.some((r) => r.edit)]).toEqual([growth, false]);
	});

	it('after "my salary is now £4,600" keeps the pay before as the history, and the closed month keeps it', () => {
		const h = potHousehold();
		changeSalary(h, ADMIN.id, '4600', at('08:21'));
		const v = view(h);
		const mine = detail(v, 'income', 'income').groups.find((g) => g.name === ADMIN.name);
		expect(mine?.rows.slice(0, 2).map((r) => [r.title, r.sub, r.fig.amount])).toEqual([
			['Now', `take-home salary · from December, said in the chat ${DAY} 08:21`, '4600'],
			[`${BUDGET_DAY.slice(0, 4)} to Nov 2026`, 'kept as it was', String(salary(ADMIN.id))]
		]);
		expect(v.ledger.lines[0]?.fig.amount).toBe(String(CLOSE.income_gbp - salary(ADMIN.id) + 4600));
		expect(view(h, FIRST_MONTH).ledger.lines[0]?.fig.amount).toBe(String(CLOSE.income_gbp));
	});

	it('in rupees keeps each record in its own currency, with its rupees under it (board 17)', () => {
		const rate = SCENES.clock.gbp_inr;
		const v = view(potHousehold(), FIRST_MONTH, { currency: 'INR' });
		expect(v.head).toBe(
			`November 2026 · closed ${CLOSES} 09:02 · £1 = ₹${String(rate)}, ${dayLabel(SCENES.clock.rate_day)} · Illustrative`
		);
		expect(v.ledger.meta).toContain(`take-home, in rupees at £1 = ₹${String(rate)}`);
		expect(lines(v)[0]).toEqual(['Income', incomeWords(false), String(Math.round(CLOSE.income_gbp * rate))]);
		expect(lines(v)[2]?.[1]).toMatch(/· HDFC \[39390INR\]$/);
		expect(signed(v)).toBe(Number(v.ledger.total.fig.amount));
		const income = detail(v, 'income', 'income');
		expect(income.groups[0]?.rows[0]?.inr?.amount).toBe(String(Math.round(salary(ADMIN.id) * rate)));
		const open = view(potHousehold(), undefined, { currency: 'INR' });
		expect(signed(open)).toBe(Number(open.ledger.total.fig.amount));
		expect(detail(open, 'spending', 'spending').note).toMatch(/Each category keeps its own currency\.$/);
		expect(view(potHousehold(), undefined, { currency: 'USD' }).ledger.meta).toContain(
			`in dollars at £1 = ${formatMoney(String(SCENES.clock.usd_per_gbp), 'USD', { whole: false })}`
		);
	});
});

describe('MA-96 AC3: whose view, the EMIs, the SIP and the pot (boards 11, 12 and 15)', () => {
	it('each member’s view is their own lines and their share of the joint ones, adding up to the household’s', () => {
		const h = potHousehold();
		const views = V5.members.map((m) => view(h, FIRST_MONTH, { view: m.id }));
		expect(
			views.reduce((s, v) => s + Number(v.ledger.total.fig.amount) * (v.ledger.total.fig.pre === '−' ? -1 : 1), 0)
		).toBe(CLOSE.surplus_actual);
		const mine = view(h, FIRST_MONTH, { view: ADMIN.id });
		expect(mine.ledger.lines.map((l) => l.id)).toEqual(['income', 'spending', 'emis']);
		expect(lines(mine)[2]?.[1]).toContain('half the mortgage');
		expect(words(mine.ledger.total.sub)).toContain(`the household’s is [${String(CLOSE.surplus_actual)}GBP]`);
		expect(mine.ledger.note).toBe(
			`${ADMIN.name}’s own records and their share of the joint ones. The SIP is ${SIP_OWNER?.name ?? ''}’s, so it is not among these lines; Household shows every line.`
		);
		const theirs = view(h, FIRST_MONTH, { view: SIP_OWNER?.id ?? '' });
		expect(theirs.ledger.lines.map((l) => l.id)).toEqual(['income', 'emis', 'sip']);
		expect(words(theirs.ledger.chip.text)).toBe('on plan');
		expect(theirs.ledger.note).toBe(
			`${SIP_OWNER?.name ?? ''}’s own records and their share of the joint ones. The spending plan and November’s statements are kept under ${ADMIN.name}, so Spending is not among these lines; Household shows every line.`
		);
		expect(theirs.details.some((d) => d.line === 'spending')).toBe(false);
	});

	it('opens the EMIs, the SIP and the pot read-only, each a way to its record', () => {
		const open = view(potHousehold());
		const emis: RecordsDetail = detail(open, 'emis', 'records');
		expect(emis.rows.reduce((s, r) => s + Number((r.second ?? r.fig).amount), 0)).toBe(CLOSE.emis_gbp);
		expect(emis.rows.every((r) => r.href === '/debts')).toBe(true);
		expect(emis.note).toMatch(/^Five payments, from the loans themselves/);
		const hdfc = V5.debts.find((d) => d.id === 'hdfc');
		expect(emis.rows.find((r) => r.id === 'hdfc')).toMatchObject({
			title: 'Home loan · HDFC',
			sub: `${ADMIN.name} · Pune flat · due ${dayLabel(`${OPEN_MONTH}-${String(hdfc?.payment_day).padStart(2, '0')}`)}`,
			fig: { amount: String(Math.round(hdfc?.payment ?? 0)), currency: 'INR' }
		});
		expect(emis.rows.find((r) => r.id === 'mortgage')?.sub).toBe(`joint · ${dayLabel(`${OPEN_MONTH}-01`)}, autopay`);
		expect(view(potHousehold(), FIRST_MONTH).details.find((d) => d.line === 'sip')).toMatchObject({
			rows: [
				{
					title: 'Parag Parikh Flexi Cap',
					sub: `${SIP_OWNER?.name ?? ''} · ${dayLabel(`${FIRST_MONTH}-10`)}`,
					href: '/assets'
				}
			]
		});
		const run = PLANS.forecast.R2.years;
		const into = run.reduce((s, y) => s + y.to_pot, 0);
		const out = run.reduce((s, y) => s + y.from_pot, 0);
		const pot: PotDetail = detail(open, 'pot', 'pot');
		expect(pot.rows.map((r) => [r.title, words(r.sub), r.fig.amount])).toEqual([
			['This month, into the pot', 'December 2026, the first of 25 months', String(POT)],
			['Into the pot', `[${String(POT)}GBP] a month, Dec 2026 to Dec 2028`, String(into)],
			[
				`Out of it, to ${PLANS.rearrange.last}`,
				`from ${PLANS.rearrange.first} it tops the surplus up to your [${String(PLANS.settings.floor_gbp_month)}GBP] floor when the school fees push a month below`,
				String(out)
			],
			['The difference', 'its interest at 3%', String(out - into)]
		]);
		expect(pot.note).toBe(
			`Put in by a rearrangement in the chat on ${DAY} at 20:46, so the school fees from ${PLANS.rearrange.first} never take a month below your floor.`
		);
	});
});

describe('MA-96 AC3: the closed month before it closed, its statements waiting, partly in and in (board 14)', () => {
	const bankSpend = BANK.spend_lines.reduce((s, l) => s + l.amount_gbp, 0);

	it('waiting: the plan, the banner, and no open month yet', () => {
		const v = view(potHousehold(), undefined, { stage: 'waiting' });
		expect(v.month).toMatchObject({ id: FIRST_MONTH, open: true, nextNote: 'December opens when November closes' });
		expect(v.head).toBe(`November 2026 · open · statements not confirmed yet · ${CLOSES} 08:43 · Illustrative`);
		expect(v.banner?.text).toBe(
			`Barclaycard, ${String(CARD.lines.length)} lines, £${CARD.balance.toLocaleString('en-GB')}. Monzo, ${String(BANK.spend_lines.length)} spending lines, £${String(bankSpend)}, and ${String(BANK.recognised.length)} that are not spending. Nothing is saved until you confirm in the chat.`
		);
		expect(lines(v)[1]).toEqual([
			'Spending plan',
			`${String(CLOSE.plan.length)} categories · actuals arrive when you confirm November’s statements`,
			`−${String(CLOSE.spend_plan)}`
		]);
		expect(v.ledger.total).toMatchObject({ title: 'Planned surplus', fig: { amount: String(CLOSE.surplus_plan) } });
		expect(v.months.map((m) => words(m.sub))).toEqual(['planned surplus; its statements are waiting']);
		expect(v.historyNote).toBe('The budget starts in November 2026. December opens when November closes.');
	});

	it('partly in: the bank’s lines so far, not final', () => {
		const v = view(potHousehold(), undefined, { stage: 'partly' });
		expect(v.ledger.lines[1]).toMatchObject({ title: 'Spending so far', fig: { amount: String(bankSpend) } });
		expect(v.ledger.total).toMatchObject({
			title: 'Surplus so far',
			fig: { amount: String(CLOSE.income_gbp - bankSpend - CLOSE.emis_gbp - CLOSE.sip_gbp) }
		});
		const s: SpendingDetail = detail(v, 'spending', 'spending');
		const banked = new Set(BANK.spend_lines.map((l) => l.category));
		const none = CLOSE.plan.filter((p) => !banked.has(p.category));
		expect(none.length).toBe(5);
		expect(s.note).toContain('Five categories have no lines until the Barclaycard statement is confirmed.');
		for (const p of none) {
			const row = s.rows.find((r) => r.id === p.category);
			expect(row?.right).toEqual([{ text: 'no lines yet' }]);
			expect(row?.lines?.empty).toBe('No lines yet: the Barclaycard statement is waiting.');
		}
	});

	it('in: the close’s surplus so far, the month closing at the check-in', () => {
		const v = view(potHousehold(), undefined, { stage: 'in' });
		expect(v.ledger.total).toMatchObject({ title: 'Surplus so far', fig: { amount: String(CLOSE.surplus_actual) } });
		expect(v.ledger.meta).toMatch(
			new RegExp(
				`^Open: both statements are in, ${String(CARD.lines.length + BANK.spend_lines.length)} lines · closes at the check-in on the 1st`
			)
		);
		expect(v.banner).toBeUndefined();
	});
});

describe('MA-96 AC6: the morning, changed in place and in the chat (boards 4, 7, 8, 9 and 19)', () => {
	it('moves the spending plan with each change, and the surplus with the pay', () => {
		const h = potHousehold();
		const spend = () => detail(view(h), 'spending', 'spending');
		const eatingOut = LIVING['Eating out'] ?? 0;
		const food = LIVING.Food ?? 0;
		changePlan(h, 'Eating out', '220', 'in place', at('08:12'));
		const afterEating = CLOSE.spend_plan - eatingOut + 220;
		expect(words(spend().title)).toBe(`Spending plan, [${String(afterEating)}GBP] a month`);
		changePlan(h, 'food', '700', 'in the chat', at('08:14'));
		const afterFood = afterEating - food + 700;
		expect(words(spend().title)).toBe(`Spending plan, [${String(afterFood)}GBP] a month`);
		addCategory(h, 'Kids’ activities', '60', 'UK', at('08:17'));
		expect(words(spend().title)).toBe(`Spending plan, [${String(afterFood + 60)}GBP] a month`);
		changeSalary(h, ADMIN.id, '4600', at('08:21'));
		const v = view(h);
		const before = CLOSE.surplus_plan - (afterFood + 60 - CLOSE.spend_plan) + (4600 - salary(ADMIN.id));
		expect(v.ledger.total.fig.amount).toBe(String(before - POT));
		expect(words(v.ledger.total.sub)).toBe(`the lines above, added · [${String(before)}GBP] before the pot`);
		expect(v.ledger.lines[1]?.sub).toEqual([
			{ text: `${String(CLOSE.plan.length + 1)} categories · actuals arrive with December’s statements` }
		]);
		const rows = spend().rows;
		const eating = rows.find((r) => r.id === 'Eating out');
		expect(eating?.saved?.audit).toBe(
			`Audit · Eating out · plan £${String(eatingOut)} → £220 a month, from December · ${ADMIN.name} · ${DAY} 08:12 · in place`
		);
		expect(eating?.chip).toBeUndefined();
		expect(eating?.rises.by).toBeUndefined();
		const foodRow = rows.find((r) => r.id === 'Food');
		expect(foodRow?.chip && words(foodRow.chip.text)).toBe('changed 08:14');
		expect(foodRow?.audit).toEqual({
			text: `Audit · Budget plan changed · Food £${String(food)} → £700 a month from December · ${ADMIN.name} · ${DAY} 08:14 · in the chat`,
			undo: { kind: 'budget', id: 'b2' }
		});
		expect(rows.find((r) => r.id === 'Kids’ activities')).toMatchObject({
			id: 'Kids’ activities',
			key: 'UK 2.5% a year',
			chip: { text: [{ text: 'added 08:17' }] }
		});
		// The closed month keeps its own plans: a change from the open month does not reach it.
		const closed = detail(view(h, FIRST_MONTH), 'spending', 'spending');
		expect(closed.rows.map((r) => r.id)).not.toContain('Kids’ activities');
		expect(closed.rows.find((r) => r.id === 'Food')?.plan.fig.amount).toBe(String(food));
	});

	it('after an Undo, a category says so and shows the Undo’s row, with no Undo of its own (board 21)', () => {
		const h = potHousehold();
		const change = changePlan(h, 'Food', '700', 'in the chat', at('08:14'));
		undoBudget(h, change.id, at('08:26'));
		const food = detail(view(h), 'spending', 'spending').rows.find((r) => r.id === 'Food');
		expect(food?.chip).toEqual({ text: [{ text: 'undone 08:26' }], tone: 'plain' });
		expect(food?.audit).toEqual({
			text: `Audit · Undone · Food plan £700 → £${String(LIVING.Food)} a month from December · ${ADMIN.name} · ${DAY} 08:26 · in the chat`
		});
		expect(food?.rises.by).toBeDefined();
	});

	it('shows a key corrected in place, and a correction of pay with its saved row', () => {
		const h = potHousehold();
		addCategory(h, 'Kids’ activities', '60', 'UK', at('08:17'));
		changeKey(h, 'Kids’ activities', 'UK school fees', 'in place', at('08:25'));
		correctIncome(h, `${ADMIN.id}:now`, String(salary(ADMIN.id) + 19), at('08:30'));
		const v = view(h);
		const kids = detail(v, 'spending', 'spending').rows.find((r) => r.id === 'Kids’ activities');
		expect(kids?.key).toBe('UK school fees 4.5% a year');
		expect(kids?.saved?.audit).toBe(
			`Audit · Kids’ activities · rises with UK 2.5% → UK school fees 4.5% a year · ${ADMIN.name} · ${DAY} 08:25 · in place`
		);
		const income = detail(v, 'income', 'income');
		expect(income.groups[0]?.rows[0]).toMatchObject({
			sub: 'take-home salary, corrected in place',
			fig: { amount: String(salary(ADMIN.id) + 19) },
			saved: { audit: expect.stringMatching(new RegExp(`^Audit · ${ADMIN.name} · take-home .* · in place$`)) as string }
		});
		expect(v.ledger.lines[0]?.fig.amount).toBe(String(CLOSE.income_gbp + 19));
	});

	// MA-381 retires board 19's "thirteen with no fold": the page shows the categories as tiles, largest plan first,
	// and folds the smallest into "Other N" (Web v5 · Lists 1a, boards 4 and 5; `components/budget/tiles.ts`).
	it('MA-381 AC4: names a long category in full and reads every one, largest plan first, for the tiles to fold', () => {
		const h = potHousehold();
		const name = 'Kids’ activities: swimming lessons, football club and school trips';
		addCategory(h, name, '60', 'UK', at('08:17'));
		const rows = detail(view(h), 'spending', 'spending').rows;
		expect(rows).toHaveLength(CLOSE.plan.length + 1);
		expect(rows.map((r) => r.id)).toContain(name);
		const plans = rows.map((r) => Number(r.plan.fig.amount));
		expect(plans).toEqual([...plans].sort((a, b) => b - a));
		const closed = detail(view(h, FIRST_MONTH), 'spending', 'spending').rows;
		expect(closed.map((r) => r.id)).toEqual([...CLOSE.plan].sort((a, b) => b.plan - a.plan).map((p) => p.category));
	});
});

describe('MA-96 AC6: no budget yet (board 25)', () => {
	it('says what a budget is, and lists what the records already know when they know it', () => {
		const empty = view(new StubHousehold({ empty: true }));
		expect(empty.empty).toEqual({ admin: true, known: [] });
		expect(empty.head).toBe('No budget yet · Illustrative');
		expect(view(new StubHousehold({ empty: true, me: SIP_OWNER?.id ?? '' })).empty?.admin).toBe(false);
	});
});
