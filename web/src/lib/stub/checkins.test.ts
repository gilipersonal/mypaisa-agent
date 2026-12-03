import { describe, expect, it } from 'vitest';
import { timeOf } from '#lib/chat/days.ts';
import type { DueItem, Part, WealthCard } from '#lib/wealth/overview.ts';
import {
	CARD_NOV,
	EMI_NOV,
	cardBillFigures,
	emiFigures,
	leftAfter,
	monthBefore,
	monthOf,
	nextMonday,
	notYet,
	payCardBill,
	payEmi,
	payOff,
	undoCardBill,
	undoEmi
} from './checkins.ts';
import { dayLabel } from './dates.ts';
import { SCENES } from './figures-v5.ts';
import { StubHousehold } from './household.ts';
import { adminOf, debtOf, expectAt, nonAdmins } from './oracle.ts';
import { buildOverview } from './overview.ts';
import { HOUSEHOLD } from './sums.ts';

const AT = new Date(`${SCENES.emi.due}T09:12:00`);
const EMI_TITLE = SCENES.check_ins.find((c) => c.id === EMI_NOV)?.what ?? '';

function card(h: StubHousehold, id: string, view = HOUSEHOLD): WealthCard {
	const found = buildOverview(h, view, 'GBP')
		.rows.flatMap((r) => r.columns.flat())
		.find((c) => c.id === id);
	if (!found) throw new Error(`no card ${id}`);
	return found;
}

function dueRows(h: StubHousehold, view = HOUSEHOLD): DueItem[] {
	const part = card(h, 'due', view).parts.find((p): p is Extract<Part, { kind: 'due' }> => p.kind === 'due');
	return part?.items ?? [];
}

const emiRows = (h: StubHousehold) => dueRows(h).filter((r) => r.title === EMI_TITLE);
const loan = (h: StubHousehold) => h.debts.find((d) => d.id === SCENES.emi.record);

describe("the check-ins' figures, from the scenes", () => {
	it('MA-380 AC3: the EMI is the scenes’ own, on its host loan: the balance before it is the loan’s', () => {
		const f = emiFigures();
		expect(f).toEqual({
			due: SCENES.emi.due,
			next: SCENES.emi.next,
			payment: SCENES.emi.payment,
			before: SCENES.emi.before,
			interest: SCENES.emi.interest,
			after: SCENES.emi.after,
			payoff: SCENES.emi.payoff
		});
		expect(f.before).toBe(debtOf(SCENES.emi.record).balance);
		expect(f.payment).toBe(debtOf(SCENES.emi.record).payment);
		expect(EMI_NOV).toBe(`${SCENES.emi.record}:${SCENES.emi.due.slice(0, 7)}`);
		expect(CARD_NOV).toBe(`${SCENES.card_bill.record}:${SCENES.card_bill.due.slice(0, 7)}`);
	});

	it('the engine leaves exactly the scenes’ balance after the EMI, and works out any other amount', () => {
		const f = emiFigures();
		expect(leftAfter(f.payment)).toBe(f.after);
		expect(leftAfter(30000)).toBe(Math.round((f.before + f.interest - 30000) * 100) / 100);
		expect(leftAfter(f.payoff * 10)).toBe(0);
	});

	it('MA-380 AC3: the card bill is the scenes’ statement on the 1st', () => {
		const s = SCENES.card_bill;
		expect(cardBillFigures()).toEqual({ statement: s.statement, due: s.due, bill: s.balance, minimum: s.minimum });
	});

	it('names months and the Monday a check-in asks again from the dates', () => {
		expect([monthOf('2026-12-05'), monthBefore('2026-12-05'), monthBefore('2027-01-05')]).toEqual([
			'December',
			'November',
			'December'
		]);
		// a Saturday's next Monday, and a Monday's the week after
		expect(dayLabel(nextMonday('2026-12-05'))).toBe('Mon 7 Dec');
		expect(dayLabel(nextMonday('2026-12-07'))).toBe('Mon 14 Dec');
	});
});

describe('an answer moves the household, as the write service would', () => {
	it('Paid lowers the loan to the engine’s balance; Home ticks the row to Done and asks the next month’s', () => {
		const h = new StubHousehold();
		payEmi(h, emiFigures().payment, AT);
		expect(loan(h)?.balance).toBe(SCENES.emi.after);
		expect(h.answerOf(EMI_NOV)).toEqual({ answer: 'paid', at: AT });
		const [now, next] = emiRows(h);
		expect(now).toMatchObject({
			note: `Paid ${timeOf(AT)} · left to pay`,
			noteFig: { amount: String(Math.round(SCENES.emi.after)), currency: 'INR' },
			chip: { tone: 'add', text: 'Done' },
			done: true
		});
		const [weekday, day, month] = dayLabel(SCENES.emi.next).split(' ');
		expect(next).toMatchObject({ weekday, day, month });
		expect(next?.note).toBe(`India · ${adminOf().name} · ${monthOf(SCENES.emi.next)}’s`);
		expect(next?.chip.text).toBe('Asks you');
	});

	it('MA-380 AC3: Paid moves the hero by what the scenes say the EMI moves net worth by, with the board’s words', () => {
		const h = new StubHousehold();
		const before = buildOverview(h, HOUSEHOLD, 'GBP').hero.net?.amount;
		expect(before).toBe(String(expectAt('start').net_gbp));
		payEmi(h, emiFigures().payment, AT);
		const hero = buildOverview(h, HOUSEHOLD, 'GBP').hero;
		// The scenes' steps are the day's, one after another: the EMI moves net worth by its own step.
		const moved = expectAt('after_emi').net_gbp - expectAt('after_correction').net_gbp;
		expect(hero.net?.amount).toBe(String(expectAt('start').net_gbp + moved));
		expect(hero.delta).toEqual({ amount: String(moved), currency: 'GBP', pre: '▲ ' });
		expect(hero.rollFrom).toBe(before);
		expect(hero.line).toBe(`at ${timeOf(AT)} · ${monthOf(SCENES.emi.due)}’s HDFC EMI, paid in the chat`);
		// a member who holds none of the loan sees nothing move
		for (const m of nonAdmins()) expect(buildOverview(h, m.id, 'GBP').hero.delta).toBeUndefined();
	});

	it('Undo puts the balance back and says so with no figure; the row is open again', () => {
		const h = new StubHousehold();
		payEmi(h, emiFigures().payment, AT);
		undoEmi(h, AT);
		expect(loan(h)?.balance).toBe(SCENES.emi.before);
		const hero = buildOverview(h, HOUSEHOLD, 'GBP').hero;
		expect(hero.delta).toBeUndefined();
		expect(hero.line).toBe(`at ${timeOf(AT)} · ${monthOf(SCENES.emi.due)}’s HDFC EMI undone: open again`);
		expect(emiRows(h)).toHaveLength(1);
		expect(emiRows(h)[0]).toMatchObject({
			note: 'Open again after Undo · left to pay',
			noteFig: { amount: String(Math.round(SCENES.emi.before)) },
			chip: { text: 'Asks you' }
		});
	});

	it('Not yet saves nothing to the loan', () => {
		const h = new StubHousehold();
		notYet(h, EMI_NOV, AT);
		expect(loan(h)?.balance).toBe(SCENES.emi.before);
		expect(h.lastChange).toBeUndefined();
		expect(emiRows(h)[0]).toMatchObject({ note: `India · ${adminOf().name}`, chip: { text: 'Asks you' } });
	});

	it('Paid off in full closes the loan, keeps it in the history and ends its check-ins', () => {
		const h = new StubHousehold();
		payOff(h, AT);
		expect(loan(h)).toBeUndefined();
		expect(h.closed.map((d) => d.id)).toEqual([SCENES.emi.record]);
		expect(emiRows(h)).toHaveLength(0);
		const hero = buildOverview(h, HOUSEHOLD, 'GBP').hero;
		expect(hero.line).toBe(`at ${timeOf(AT)} · the HDFC home loan is closed`);
		expect(Number(hero.delta?.amount)).toBeCloseTo(SCENES.emi.before / SCENES.clock.gbp_inr, -1);
		payOff(h, AT); // a second payoff finds no loan
		expect(h.closed).toHaveLength(1);
	});

	it('the card bill paid leaves what is due, and Undo brings it back', () => {
		const h = new StubHousehold();
		const text = () => {
			const found = card(h, 'due').parts.find((p) => p.kind === 'text');
			return found?.kind === 'text' ? found.text : '';
		};
		const also = `Also ${dayLabel(SCENES.card_bill.due)}: the Barclaycard bill, from the statement on ${dayLabel(SCENES.card_bill.statement)}.`;
		expect(text()).toContain(also);
		payCardBill(h, AT);
		expect(h.answerOf(CARD_NOV)?.answer).toBe('paid');
		expect(text()).toBe('Each check-in arrives in the chat; one tap records it.');
		undoCardBill(h, AT);
		expect(text()).toContain(also);
	});

	it('an answer on an empty household finds no loan and changes nothing', () => {
		const h = new StubHousehold({ empty: true });
		payEmi(h, SCENES.emi.payment, AT);
		undoEmi(h, AT);
		payOff(h, AT);
		expect(h.lastChange).toBeUndefined();
		h.answer(EMI_NOV, undefined);
		expect(h.answerOf(EMI_NOV)).toBeUndefined();
	});

	it('a change with words but no debt behind it is told as before', () => {
		const h = new StubHousehold();
		const was = buildOverview(h, HOUSEHOLD, 'GBP').hero.line;
		h.setDebt({ ...(loan(h) ?? ({} as never)) }, { recordId: 'nothing', at: AT, how: 'x', line: 'x' });
		expect(buildOverview(h, HOUSEHOLD, 'GBP').hero.line).toBe(was);
		expect(was).toMatch(/^Across \d+ records in the UK and India$/);
	});
});
