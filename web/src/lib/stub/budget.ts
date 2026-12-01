/** This month's budget from the stub household (MA-263; board Web v4 · Plans in the chat 2a states, the pot in the
 * November budget). Nothing here is an engine: November is the figure set's (`forecast.R2.months_2026[0]`, the month
 * with the School fees pot in it), and the pot's line is there only while the way that put it in stands. Without it the
 * month is the same with the pot's £690 back in the surplus, as the set's own rows say ("planned surplus £2,636 →
 * £1,946"); `budget.test.ts` holds the two equal. In rupees each amount is the month's at its average rate, as the
 * Budget forecast does (MA-262). */
import { timeOf } from '#lib/chat/days.ts';
import { formatMoney } from '#lib/formatting/money.ts';
import type { BudgetChange, BudgetLine, BudgetMonth } from '#lib/wealth/budget.ts';
import type { DisplayCurrency } from '#lib/wealth/overview.ts';
import { amountFig } from './forecast.ts';
import plansSet from './future-plans.json';
import type { StubHousehold } from './household.ts';
import { GAPS, NOVEMBER, novemberPot } from './ways.ts';

const ICON: Record<string, string> = {
	'Bills and council tax': 'receipt',
	Groceries: 'shopping-cart',
	Transport: 'car',
	Insurance: 'shield',
	'Eating out': 'utensils',
	Shopping: 'shopping-bag',
	Holidays: 'plane',
	Health: 'heart',
	Subscriptions: 'tv',
	Giving: 'hand-heart',
	'Family support, India': 'users',
	Other: 'ellipsis'
};
const RATES: Record<string, number> = plansSet.settings.inflation_keys;
const pct = (r: number) => `${String(Math.round(r * 1000) / 10)}%`;

/** How a category grows: "UK 2.5% a year", or "₹25,000 a month · India 5% a year" for one planned in rupees. */
function growth(c: (typeof plansSet.settings.categories)[number]): string {
	const rate = `${c.inflation_key} ${pct(RATES[c.inflation_key] ?? 0)} a year`;
	return c.ccy === 'INR' ? `${formatMoney(String(c.plan_today), 'INR', { whole: true })} a month · ${rate}` : rate;
}

export function buildBudgetMonth(h: StubHousehold, currency: DisplayCurrency): BudgetMonth {
	// Rupees at the month's average rate, as the Budget forecast does (MA-262); dollars and euros at the day's rate,
	// held, as the forecast holds them (MA-213).
	const k = currency === 'GBP' ? 1 : currency === 'INR' ? NOVEMBER.fx_avg : Number(h.rates.perPound[currency]);
	const fig = (n: number, pre = '') => amountFig(n * k, currency, pre);
	const pot = novemberPot(h);
	const surplus = NOVEMBER.surplus + NOVEMBER.to_pot - pot.amount;
	const withPot = pot.way !== undefined;
	const admin = h.member(h.me)?.admin === true;
	const rent = (h.assets.find((a) => a.id === 'pune') as { rent_month?: number } | undefined)?.rent_month;

	const income: BudgetLine[] = Object.entries(NOVEMBER.income).map(([name, amount]) => {
		const member = h.members.find((m) => m.name === name);
		return {
			id: `income-${name}`,
			icon: member ? 'user' : 'building',
			name,
			sub: member
				? 'Salary, take-home'
				: rent
					? `${formatMoney(String(rent), 'INR', { whole: true })} a month`
					: 'Rent',
			fig: fig(amount)
		};
	});
	const lines: BudgetLine[] = plansSet.settings.categories.map((c) => ({
		id: `cat-${c.category}`,
		icon: ICON[c.category] ?? 'ellipsis',
		name: c.category,
		sub: growth(c),
		fig: fig((NOVEMBER.spend as Record<string, number>)[c.category] ?? 0)
	}));
	const added: BudgetLine[] = [];
	const changes: BudgetChange[] = [];
	if (pot.way) {
		added.push({
			id: 'pot',
			icon: 'piggy-bank',
			name: 'School fees pot',
			sub: pot.paused
				? `Paused to Jun 2027 for the wedding, then £${String(NOVEMBER.to_pot)} a month to Dec 2028; put in by a rearrangement`
				: `£${String(NOVEMBER.to_pot)} a month to Dec 2028, drawn ${GAPS.floor.first} to ${GAPS.floor.last}; put in by a rearrangement`,
			fig: fig(pot.amount),
			added: `added ${timeOf(pot.way.at)}`
		});
		const row = pot.way.audit.find((a) => a.includes('budget changed'));
		if (row) changes.push({ text: row, ...(admin ? { undo: pot.way.id } : {}) });
	}
	const rate = withPot && !pot.paused ? NOVEMBER.savings_rate : surplus / NOVEMBER.income_total;
	const rateWords = `${pct(rate)} of take-home`;
	const split = [
		{ label: 'Income', fig: fig(NOVEMBER.income_total) },
		{ label: 'Spending plan', fig: fig(NOVEMBER.spend_total) },
		{ label: 'EMIs and SIP', fig: fig(NOVEMBER.emis_total + NOVEMBER.sip) },
		...(withPot ? [{ label: 'School fees pot', fig: fig(pot.amount) }] : [])
	];
	return {
		head: 'November 2026 · open · the plan, take-home',
		months: [
			{ id: 'october', label: 'October', open: false },
			{ id: 'november', label: 'November', open: true }
		],
		empty: h.empty,
		hero: {
			over: 'Planned surplus · November',
			fig: fig(surplus),
			note:
				withPot && !pot.paused
					? [
							{ text: 'Was ' },
							{ fig: fig(surplus + pot.amount) },
							{ text: ` before the School fees pot · ${rateWords}` }
						]
					: [{ text: rateWords }],
			split
		},
		income: { title: 'Income · November', total: fig(NOVEMBER.income_total), lines: income },
		plan: {
			title: 'November’s plan',
			note: 'plan, a month',
			added,
			changes,
			lines,
			total: {
				id: 'spending',
				icon: 'sigma',
				name: 'Spending plan',
				sub: withPot ? `${String(lines.length)} categories, the pot apart` : `${String(lines.length)} categories`,
				fig: fig(NOVEMBER.spend_total)
			}
		}
	};
}
