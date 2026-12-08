import { describe, expect, it } from 'vitest';
import { MASK } from '#lib/privacy/mask.ts';
import { formatMoney } from '#lib/formatting/money.ts';
import { buildMoved, type MovedScenario } from '#lib/stub/attribution.ts';
import { FIRST_MONTH } from '#lib/stub/budget-plan.ts';
import { monthOf } from '#lib/stub/checkins.ts';
import { dayLabel } from '#lib/stub/dates.ts';
import { SCENES } from '#lib/stub/figures-v5.ts';
import { StubHousehold } from '#lib/stub/household.ts';
import { MEMBERS, adminOf } from '#lib/stub/oracle.ts';
import { monzoSavings } from '#lib/stub/records.ts';
import { buildCashFlow, type HomeDay } from '#lib/stub/overview.ts';
import type { DisplayCurrency, Fig, Part } from '#lib/wealth/overview.ts';
import { cardTexts, figText, footText, pc, saidText, spokenText } from './text.ts';

/** An amount written out: a currency symbol and digits. A rate ("£1 = ₹110.18", "₹109.95") is not money, and stays. */
const AMOUNT = /[£₹$€]\s?\d/;
const withoutRates = (s: string) => s.replace(/£1 = [₹$€][\d.,]+/g, '').replace(/[₹$€]\d+\.\d{2}\b/g, '');

/** Every view the pill offers, from the set's members. */
const VIEWS: readonly (readonly [string, string])[] = [
	['household', 'Household'],
	...MEMBERS.map((m) => [m.id, m.admin ? 'Me' : m.name] as const)
];
const CURRENCIES: DisplayCurrency[] = ['GBP', 'INR', 'USD', 'EUR'];
const SCENARIOS: MovedScenario[] = ['october', 'markets-fell', 'net-fell', 'no-prices', 'first-day'];
const DAYS: HomeDay[] = ['so-far', 'first-day'];

/** Every part both cards draw, in every view, currency and state the boards draw, with a record added in the chat. */
function everyPart(): Part[] {
	const parts: Part[] = [];
	const changed = new StubHousehold();
	changed.add(monzoSavings('5000', [adminOf().id]), new Date(SCENES.first_record.registered), 'added in the chat');
	for (const h of [new StubHousehold(), changed, new StubHousehold({ empty: true })])
		for (const [view, label] of VIEWS)
			for (const currency of CURRENCIES) {
				for (const day of DAYS) parts.push({ kind: 'cashflow', flow: buildCashFlow(h, view, currency, day) });
				for (const s of SCENARIOS) {
					const built = buildMoved(h, view, label, currency, s);
					if (!built) continue;
					parts.push({ kind: 'moved', moved: built.moved });
					if (built.saving) parts.push({ kind: 'saving', saving: built.saving });
				}
			}
	return parts;
}

/** Every figure in a card's data, wherever it sits. */
function figsIn(value: unknown, out: Fig[] = []): Fig[] {
	if (Array.isArray(value)) for (const v of value) figsIn(v, out);
	else if (value && typeof value === 'object') {
		const o = value as Record<string, unknown>;
		if (typeof o.amount === 'string' && typeof o.currency === 'string') out.push(o as unknown as Fig);
		else for (const v of Object.values(o)) figsIn(v, out);
	}
	return out;
}

/** Every plain string in a card's data: none may carry an amount, or Hide amounts could not reach it. */
function stringsIn(value: unknown, out: string[] = []): string[] {
	if (typeof value === 'string') out.push(value);
	else if (Array.isArray(value)) for (const v of value) stringsIn(v, out);
	else if (value && typeof value === 'object') {
		const o = value as Record<string, unknown>;
		if (!(typeof o.amount === 'string' && typeof o.currency === 'string'))
			for (const v of Object.values(o)) stringsIn(v, out);
	}
	return out;
}

describe('MA-95 AC3: Hide amounts hides every figure on both cards', () => {
	const parts = everyPart();

	it('MA-95 AC3: no card shows an amount with Hide amounts on, with every part and Technical open', () => {
		expect(parts.length).toBeGreaterThan(100);
		for (const part of parts) {
			for (const text of cardTexts(part, true)) expect(withoutRates(text)).not.toMatch(AMOUNT);
		}
	});

	it('MA-95 AC3: and the same cards do show their amounts with it off, so the check bites', () => {
		const shown = parts.filter((p) => p.kind !== 'cashflow' || p.flow.state !== 'no-budget');
		for (const part of shown) expect(cardTexts(part, false).some((t) => AMOUNT.test(withoutRates(t)))).toBe(true);
	});

	it('MA-95 AC3: every amount is a figure the mask reaches, never words with the amount in them', () => {
		for (const part of parts) {
			for (const s of stringsIn(part)) expect(withoutRates(s)).not.toMatch(AMOUNT);
			for (const fig of figsIn(part)) {
				expect(figText(fig, true)).toMatch(new RegExp(`^(▲ |▼ |−)?[£₹$€]${MASK}$`));
			}
		}
	});

	it('MA-95 AC3: the fixed mask, whatever the figure’s length; a screen reader hears "hidden"', () => {
		expect(figText({ amount: '5304', currency: 'GBP', pre: '▲ ' }, true)).toBe('▲ £••••');
		expect(figText({ amount: '48689157', currency: 'INR' }, true)).toBe('₹••••');
		expect(figText({ amount: '89', currency: 'GBP', post: ' a month' }, false)).toBe('£89 a month');
		const words = [{ text: 'the ' }, { fig: { amount: '4294', currency: 'GBP' as const } }, { text: ' saved' }];
		expect(saidText(words, true)).toBe('the £•••• saved');
		expect(spokenText(words, true)).toBe('the hidden saved');
		expect(spokenText(words, false)).toBe('the £4,294 saved');
	});

	it('MA-95 AC3: the cash flow’s words under its rows keep the names and drop the amounts, as the board writes them', () => {
		const flow = buildCashFlow(new StubHousehold(), 'household', 'GBP');
		const year = FIRST_MONTH.slice(0, 4);
		const earners = MEMBERS.filter((m) => m.salary_net_month_gbp?.[year] !== undefined);
		const closed = `${monthOf(`${FIRST_MONTH}-01`)} closed on ${dayLabel(SCENES.budget_close.closes)}, with its statements in.`;
		const pay = earners.map(
			(m) => `${m.name} ${formatMoney(String(m.salary_net_month_gbp?.[year]), 'GBP', { whole: true })}`
		);
		expect(earners).toHaveLength(2);
		expect(footText(flow, false)).toBe(`Take-home: ${pay.join(' and ')}. ${closed}`);
		expect(footText(flow, true)).toBe(`Take-home: ${earners.map((m) => `${m.name}’s`).join(' and ')} pay. ${closed}`);
	});

	it('places bars as percentages of their track, held to the track', () => {
		expect(pc(0.5)).toBe('50%');
		expect(pc(0.09676)).toBe('9.68%');
		expect(pc(-1)).toBe('0%');
		expect(pc(2)).toBe('100%');
		expect(cardTexts({ kind: 'text', text: 'x' }, true)).toEqual([]);
	});
});
