/** The check-ins the stub household answers (MA-205; boards Web v4 · Check-ins and iPhone v4 · Check-ins): the HDFC
 * EMI and the Barclaycard bill, with their figures from household-v5's scenes (`scenes-v5.json`, MA-380: the loan's
 * balance before and after the EMI, its interest and payoff, the 1 Dec statement's bill), and what an answer does to
 * the household, as the write service would: a payment lowers the loan's balance by the engine's method (monthly
 * interest on the balance), Undo puts it back, a payoff closes the loan and keeps it in the history. The daily worker
 * that asks them (MA-205's backend half) replaces the scripted arrival; nothing here is the product's engine. */
import { dayLabel, dayParts } from './dates.ts';
import { SCENES } from './figures-v5.ts';
import type { StubDebt, StubHousehold } from './household.ts';

/** The check-in that asks about a record, by its id in the scenes: `<record>:<YYYY-MM>`. */
function checkInOf(record: string): string {
	const found = SCENES.check_ins.find((c) => c.record === record);
	if (!found) throw new Error(`the scenes have no check-in for ${record}`);
	return found.id;
}

/** The ids the answers are kept under: the scenes' EMI and card bill check-ins (the names keep "NOV" for now; their
 * values are the scenes'). */
export const EMI_NOV = checkInOf(SCENES.emi.record);
export const CARD_NOV = checkInOf(SCENES.card_bill.record);

/** Two places, as the engine's schedule keeps money. */
export const cents = (n: number): number => Math.round(n * 100) / 100;

const MONTH_NAMES = [
	'January',
	'February',
	'March',
	'April',
	'May',
	'June',
	'July',
	'August',
	'September',
	'October',
	'November',
	'December'
] as const;

/** The month of an ISO date, in full: "December". */
export function monthOf(iso: string): string {
	return MONTH_NAMES[Number(iso.slice(5, 7)) - 1] ?? '';
}

/** The month before an ISO date's, in full: "November" for a day in December. */
export function monthBefore(iso: string): string {
	return MONTH_NAMES[(Number(iso.slice(5, 7)) + 10) % 12] ?? '';
}

/** The first Monday after an ISO day, when a check-in answered Not yet asks again. */
export function nextMonday(iso: string): string {
	const [y = 0, m = 1, d = 1] = iso.slice(0, 10).split('-').map(Number);
	for (let on = 1; ; on += 1) {
		const day = new Date(Date.UTC(y, m - 1, d + on)).toISOString().slice(0, 10);
		if (dayParts(day).weekday === 'Mon') return day;
	}
}

export interface EmiFigures {
	/** The day the EMI is due, the check-in's day. */
	due: string;
	/** The next EMI's day, a month on. */
	next: string;
	payment: number;
	/** The balance before the EMI, after the month before's. */
	before: number;
	/** The month's interest on that balance. */
	interest: number;
	/** The balance after the EMI, as the scenes hold it. */
	after: number;
	/** What clears the loan on the due day: the balance with the month's interest, the engine's figure. */
	payoff: number;
}

/** The scenes' EMI: the figures the check-in records. */
export function emiFigures(): EmiFigures {
	const { due, next, payment, before, interest, after, payoff } = SCENES.emi;
	return { due, next, payment, before, interest, after, payoff };
}

export interface CardBillFigures {
	statement: string;
	due: string;
	bill: number;
	minimum: number;
}

/** The scenes' card bill: the statement on the 1st and what it asks. */
export function cardBillFigures(): CardBillFigures {
	const s = SCENES.card_bill;
	return { statement: s.statement, due: s.due, bill: s.balance, minimum: s.minimum };
}

/** What is left after paying `paid` on the due day: the balance with the month's interest, less the payment. The EMI
 * itself leaves exactly the scenes' balance. */
export function leftAfter(paid: number): number {
	const f = emiFigures();
	return paid === f.payment ? f.after : Math.max(0, cents(f.before + f.interest - paid));
}

const LOAN = SCENES.emi.record;
const loanOf = (h: StubHousehold): StubDebt | undefined => h.debts.find((d) => d.id === LOAN);
/** The EMI as Home's hero names it: "December’s HDFC EMI". */
const EMI_WORDS = `${monthOf(SCENES.emi.due)}’s HDFC EMI`;

/** Paid, or a different amount: the payment lowers the loan's balance and the check-in is answered. */
export function payEmi(h: StubHousehold, paid: number, at: Date): void {
	const debt = loanOf(h);
	if (!debt) return;
	h.setDebt(
		{ ...debt, balance: leftAfter(paid) },
		{ recordId: LOAN, at, how: 'paid in the chat', before: debt.balance, line: `${EMI_WORDS}, paid in the chat` }
	);
	h.answer(EMI_NOV, { answer: 'paid', at });
}

/** Undo writes a reversal, never a delete: the balance is as it was and the check-in is open again. */
export function undoEmi(h: StubHousehold, at: Date): void {
	const debt = loanOf(h);
	if (!debt) return;
	h.setDebt(
		{ ...debt, balance: emiFigures().before },
		{ recordId: LOAN, at, how: 'undone', line: `${EMI_WORDS} undone: open again` }
	);
	h.answer(EMI_NOV, { answer: 'undone', at });
}

/** Not yet saves nothing to the loan; the answer is kept so the check-in asks again. */
export function notYet(h: StubHousehold, id: string, at: Date): void {
	h.answer(id, { answer: 'not_yet', at });
}

/** Paid off in full, after its Confirm: the loan closes, kept in the history, and its check-ins end. */
export function payOff(h: StubHousehold, at: Date): void {
	const debt = loanOf(h);
	if (!debt) return;
	h.closeDebt(LOAN, {
		recordId: LOAN,
		at,
		how: 'paid off in full',
		before: debt.balance,
		line: 'the HDFC home loan is closed'
	});
	h.answer(EMI_NOV, { answer: 'paid_off', at });
}

/** The card bill paid in full: a transfer, not spending. The stub's card holds no balance until its statement is
 * recorded, so no total moves; the check-in is answered and leaves what is due. */
export function payCardBill(h: StubHousehold, at: Date): void {
	h.answer(CARD_NOV, { answer: 'paid', at });
}

export function undoCardBill(h: StubHousehold, at: Date): void {
	h.answer(CARD_NOV, { answer: 'undone', at });
}

/** "Sat 5 Dec", as the cards write a day. */
export const day = (iso: string): string => dayLabel(iso);
