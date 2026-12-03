/** This month's budget from the stub household (MA-263; board Web v4 · Plans in the chat 2a states, the pot in this
 * month's budget; MA-380 on household-v5). The month is the open one as the Budget page has it (`./budget-plan.ts`: each
 * member's pay, the categories of household-v5's budget, the EMIs and the SIP), so the two say the same figures, and the
 * School fees pot's line is there only while the way that put it in stands (`./ways.ts`). Without it the month is the
 * same with the pot's amount back in the surplus. In rupees each amount is the month's at the run's average rate, as
 * the Budget forecast does (MA-262). Nothing here is an engine: a sum is the lines added. */
import { timeOf } from '#lib/chat/days.ts';
import { formatMoney } from '#lib/formatting/money.ts';
import type { BudgetChange, BudgetLine, BudgetMonth } from '#lib/wealth/budget.ts';
import type { DisplayCurrency } from '#lib/wealth/overview.ts';
import {
	FIRST_NAME,
	KEYS,
	NO_KEY,
	OPEN_MONTH,
	categories,
	monthName,
	openMonth,
	type CategoryNow
} from './budget-plan.ts';
import { amountFig } from './forecast.ts';
import type { StubHousehold } from './household.ts';
import { GAPS } from './ways.ts';

const ICON: Record<string, string> = {
	'Bills and council tax': 'receipt',
	Subscriptions: 'tv',
	Insurance: 'shield',
	'Contents insurance': 'shield',
	Rent: 'building',
	'Family support, India': 'users',
	Food: 'shopping-cart',
	Travel: 'plane',
	Fuel: 'car',
	'Misc, house and insurance': 'shopping-bag',
	'Eating out': 'utensils',
	Health: 'heart',
	Giving: 'hand-heart',
	Other: 'ellipsis'
};
const pct = (r: number) => `${String(Math.round(r * 1000) / 10)}%`;

/** How a category grows: "UK 2.5% a year", or "₹25,000 a month · India 5% a year" for one planned in rupees. */
function growth(c: CategoryNow): string {
	const rate = c.key === NO_KEY ? 'no inflation key' : `${c.key} ${pct(KEYS[c.key] ?? 0)} a year`;
	return c.ccy === 'INR' ? `${formatMoney(String(c.plan), 'INR', { whole: true })} a month · ${rate}` : rate;
}

export function buildBudgetMonth(h: StubHousehold, currency: DisplayCurrency): BudgetMonth {
	// Rupees at the month's average rate, as the Budget forecast does (MA-262); dollars and euros at the day's rate,
	// held, as the forecast holds them (MA-213).
	const fxAvg = h.plansSet.forecast.R2.months_2026?.[0]?.fx_avg ?? h.fx;
	const k = currency === 'GBP' ? 1 : currency === 'INR' ? fxAvg : Number(h.rates.perPound[currency]);
	const fig = (n: number, pre = '') => amountFig(n * k, currency, pre);
	const now = openMonth(h);
	const { pot } = now;
	const withPot = pot.way !== undefined;
	const admin = h.member(h.me)?.admin === true;
	const name = monthName(OPEN_MONTH, false);
	const monthly = h.plansSet.forecast.R2.months_2026?.[0]?.to_pot ?? pot.amount;
	const lastIn = h.plansSet.forecast.R2.years.filter((y) => y.to_pot > 0).at(-1)?.year;
	const pause = h.plansSet.evening2.wedding.options.find((o) => o.id === 'pot')?.title ?? '';
	const pausedTo = /until (\w{3} \d{4})/.exec(pause)?.[1] ?? '';

	const income: BudgetLine[] = now.people.map((p) => ({
		id: `income-${p.id}`,
		icon: 'user',
		name: p.name,
		sub: 'Salary, take-home',
		fig: fig(p.amount)
	}));
	const lines: BudgetLine[] = categories(h).map((c) => ({
		id: `cat-${c.name}`,
		icon: ICON[c.name] ?? 'ellipsis',
		name: c.name,
		sub: growth(c),
		fig: fig(c.gbp)
	}));
	const added: BudgetLine[] = [];
	const changes: BudgetChange[] = [];
	const until = lastIn === undefined ? '' : ` to Dec ${String(lastIn)}`;
	if (pot.way) {
		added.push({
			id: 'pot',
			icon: 'piggy-bank',
			name: 'School fees pot',
			sub: pot.paused
				? `Paused to ${pausedTo} for the wedding, then £${String(monthly)} a month${until}; put in by a rearrangement`
				: `£${String(monthly)} a month${until}, drawn ${GAPS.floor.first} to ${GAPS.floor.last}; put in by a rearrangement`,
			fig: fig(pot.amount),
			added: `added ${timeOf(pot.way.at)}`
		});
		const row = pot.way.audit.find((a) => a.includes('budget changed'));
		if (row) changes.push({ text: row, ...(admin ? { undo: pot.way.id } : {}) });
	}
	const rateWords = `${pct(now.income > 0 ? now.surplus / now.income : 0)} of take-home`;
	const split = [
		{ label: 'Income', fig: fig(now.income) },
		{ label: 'Spending plan', fig: fig(now.spend) },
		{ label: 'EMIs and SIP', fig: fig(now.emis + now.sip) },
		...(withPot ? [{ label: 'School fees pot', fig: fig(pot.amount) }] : [])
	];
	return {
		head: `${monthName(OPEN_MONTH)} · open · the plan, take-home`,
		months: [
			{ id: FIRST_NAME.toLowerCase(), label: FIRST_NAME, open: false },
			{ id: name.toLowerCase(), label: name, open: true }
		],
		empty: h.empty,
		hero: {
			over: `Planned surplus · ${name}`,
			fig: fig(now.surplus),
			note:
				withPot && !pot.paused
					? [
							{ text: 'Was ' },
							{ fig: fig(now.surplus + pot.amount) },
							{ text: ` before the School fees pot · ${rateWords}` }
						]
					: [{ text: rateWords }],
			split
		},
		income: { title: `Income · ${name}`, total: fig(now.income), lines: income },
		plan: {
			title: `${name}’s plan`,
			note: 'plan, a month',
			added,
			changes,
			lines,
			total: {
				id: 'spending',
				icon: 'sigma',
				name: 'Spending plan',
				sub: withPot ? `${String(lines.length)} categories, the pot apart` : `${String(lines.length)} categories`,
				fig: fig(now.spend)
			}
		}
	};
}
