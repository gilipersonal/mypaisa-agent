/** The months of Debts and what stands at each (MA-496, 1d): the walk from today to debt-free, which loans end where, and
 * the paper their lengths are cut from. Pure: every length and month is the api's; nothing here is an amount. */
import type { DebtEnd, DebtOnPage, DebtsDrawn } from '#lib/wealth/debt-drawn.ts';
import type { RunoffMonth } from '#lib/wealth/records.ts';
import { goneBy } from '../bits/ends.ts';
import { looksOf } from '../isle/look.ts';
import type { DebtLook, MonthNo, RidgeMark, RidgeSheet } from '../parts.ts';

const NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const;
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

/** `'2027-03'`, or a day in it, as one whole number. */
export const monthOf = (day: string): MonthNo => Number(day.slice(0, 4)) * 12 + Number(day.slice(5, 7)) - 1;
export const yearOf = (month: MonthNo): number => Math.floor(month / 12);
export const sayMonth = (month: MonthNo): string => `${NAMES[((month % 12) + 12) % 12] ?? ''} ${String(yearOf(month))}`;

/** The month a record's own words are of, "May 2027"; undefined where they are not a month. */
export function monthSaid(words = ''): MonthNo | undefined {
	const [name = '', year = '', more] = words.split(' ');
	const nth = NAMES.findIndex((n) => n === name);
	return nth < 0 || more !== undefined || !/^\d{4}$/.test(year) ? undefined : Number(year) * 12 + nth;
}

/** A day as a calendar's leaf has it: its month, its number and its weekday. */
export function leafOf(day: string): { month: string; day: string; weekday: string } {
	const at = new Date(`${day}T00:00:00Z`);
	return {
		month: NAMES[at.getUTCMonth()] ?? '',
		day: String(at.getUTCDate()),
		weekday: DAYS[at.getUTCDay()] ?? ''
	};
}

/** "Fri 29 Jan" */
export function sayDay(day: string): string {
	const leaf = leafOf(day);
	return `${leaf.weekday} ${leaf.day} ${leaf.month}`;
}

/** One loan of the range: the api's own, with its island, the name there is room for, and the month it ends. */
export interface Loan extends DebtOnPage {
	look: DebtLook;
	short: string;
	/** The first month in which nothing of it is left; null where no end is on record. */
	ends: MonthNo | null;
}
/** A month in which something ends. */
export interface Stop {
	t: MonthNo;
	who: Loan[];
}

/** What brackets may say of how a loan is paid, which is not what tells it from another: the api's own words (`HOW_PAID` in
 * `backend/src/mypaisa_agent/wealth/rows.py`). */
const HOW_PAID =
	/(?:^|[^\p{L}\p{N}])(?:pre[^\p{L}\p{N}]*emi|emi|interest[^\p{L}\p{N}]+only|fixed|variable|floating|tracker|repayment|offset)(?![\p{L}\p{N}])/iu;

/** What it is called where there is room for a word or two: its place, else who it is with, as the record names them. */
export function shortName({ kind, title, by }: Pick<DebtOnPage, 'kind' | 'title' | 'by'>): string {
	if (kind === 'mortgage' || kind === 'car_loan' || by === undefined) return title;
	const [who = by, inside] = by.split(/ *\(([^)]*)\)/);
	const place = inside
		?.split(',')
		.map((part) => part.trim())
		.find((part) => part && !HOW_PAID.test(part));
	return place ?? (who || by);
}
export const fullName = ({ title, by }: Pick<DebtOnPage, 'title' | 'by'>): string =>
	by === undefined ? title : `${title} · ${by}`;

/** Today, a month before the first payment to come, and then every month of the run-off. */
export function walkOf(drawn: DebtsDrawn, months: readonly Pick<RunoffMonth, 'month'>[]): MonthNo[] {
	const first = months[0];
	const today = first ? monthOf(first.month) - 1 : monthOf(drawn.today);
	const last = drawn.debts.reduce(
		(far, d) => Math.max(far, d.end.month ? monthOf(d.end.month) : 0),
		today + months.length
	);
	return Array.from({ length: last - today + 1 }, (_, i) => today + i);
}

/** The month a debt ends: where the run-off says it is gone, else its own date. */
function endOf(debt: DebtOnPage, today: MonthNo): MonthNo | null {
	if (debt.at !== undefined) return today + 1 + debt.at;
	return debt.end.month === undefined ? null : monthOf(debt.end.month);
}

/** A loan is what the range is made of: not a card, which lies in the sea beside it, nor one that is cleared. */
const isLoan = (d: DebtOnPage) => d.kind !== 'credit_card' && d.end.how !== 'clear';
export const isCard = (d: Pick<DebtOnPage, 'kind'>) => d.kind === 'credit_card';

/** The loans in the order they end, one with no end last; where two end together the smaller first, and by name while
 * amounts are hidden, so that the order says nothing of an amount. */
export function loansOf(drawn: DebtsDrawn, today: MonthNo, looks = looksOf(drawn.debts)): Loan[] {
	return drawn.debts
		.filter(isLoan)
		.map((d) => ({
			...d,
			look: looks.get(d.id) ?? { what: 'other_loan' as const, tone: d.tone, nth: 0 },
			short: shortName(d),
			ends: endOf(d, today)
		}))
		.sort(
			(a, b) =>
				(a.ends ?? Infinity) - (b.ends ?? Infinity) ||
				a.size - b.size ||
				fullName(a).localeCompare(fullName(b), 'en-GB') ||
				a.id.localeCompare(b.id)
		);
}

export function stopsOf(loans: readonly Loan[]): Stop[] {
	const stops: Stop[] = [];
	for (const loan of loans) {
		if (loan.ends === null) continue;
		const last = stops.at(-1);
		if (last?.t === loan.ends) last.who.push(loan);
		else stops.push({ t: loan.ends, who: [loan] });
	}
	return stops;
}

/** The near years have more than their share of the width when the last end is far beyond the rest. */
export function nearYears(stops: readonly Stop[], today: MonthNo, share: number) {
	const last = stops.at(-1);
	const before = stops.at(-2);
	if (!last || !before || last.t - today <= 1.8 * (before.t - today)) return undefined;
	return { t: before.t + 1, share };
}

/** How long one loan is at each month of the walk. With no lengths to go by (amounts hidden, or none worked out) it is
 * level to the month it ends: only its dates are told. */
export function lengthsOf(loan: Loan, t: readonly MonthNo[]): number[] {
	const { lefts, ends, size } = loan;
	if (lefts?.length)
		return t.map((_, i) => (i === 0 ? size : (lefts[i - 1] ?? (ends === null ? (lefts.at(-1) ?? 0) : 0))));
	return t.map((m) => (ends === null || m < ends ? size || 1 : 0));
}

/** The paper, from the ground up: the last to end lies at the bottom and the first on top. `part` is a member's part. */
export function sheetsOf(
	loans: readonly Loan[],
	t: readonly MonthNo[],
	part: (loan: Loan) => number = () => 1
): RidgeSheet[] {
	return loans
		.toReversed()
		.map((loan) => ({ loan, of: part(loan) }))
		.filter(({ of }) => of > 0)
		.map(({ loan, of }) => ({
			id: loan.id,
			tone: loan.look.tone,
			nth: loan.look.nth,
			v: lengthsOf(loan, t).map((v) => v * of)
		}));
}

/** The height of all the paper at each month. */
export const heightsOf = (sheets: readonly RidgeSheet[], t: readonly MonthNo[]): number[] =>
	t.map((_, i) => sheets.reduce((sum, s) => sum + (s.v[i] ?? 0), 0));

/** One month's flag, where its chain is held; two that end together share it. */
export const marksOf = (stops: readonly Stop[]): RidgeMark[] =>
	stops.flatMap(({ t, who }) => {
		const [first] = who;
		return first
			? [{ id: first.id, t, kind: 'end' as const, tone: first.look.tone, say: `${sayMonth(t)}: ${endsWord(who)}` }]
			: [];
	});

/* ---------- words ---------- */

const inSentence = (loan: Pick<Loan, 'kind' | 'short'>) => (loan.kind === 'mortgage' ? 'the mortgage' : loan.short);
const capital = (words: string) => words.charAt(0).toUpperCase() + words.slice(1);

/** "Phone plan", "Northgate and Harbour", "a, b and 2 more". */
export function namesOf(loans: readonly Loan[]): string {
	const names = loans.map(inSentence);
	const some = names.length > 3 ? [...names.slice(0, 2), `${String(names.length - 2)} more`] : names;
	const last = some.at(-1) ?? '';
	return some.length > 1 ? `${some.slice(0, -1).join(', ')} and ${last}` : last;
}
export const namesFirst = (loans: readonly Loan[]) => capital(namesOf(loans));
export const endsWord = (who: readonly Loan[]) =>
	`${namesFirst(who)} ${who.length > 1 ? 'are' : 'is'} ${who.every((l) => goneBy(l.end)) ? 'taken as cleared' : 'paid off'}`;

/** A debt's end in a few words, as its own page has it. One cleared by hand on its day is a plan, not a payment; a plan
 * whose month has gone by is one that is only taken; and an end date with no payment to lead to it is a date alone. */
export function endWord(end: DebtEnd, label = end.label): string {
	if (label === undefined) return end.recorded === undefined ? 'No end date on record' : `End date ${end.recorded}`;
	if (goneBy(end)) return `Taken as cleared in ${label}`;
	return end.how === 'payoff' ? `To be paid off ${label}` : `Ends ${label}`;
}

/** The same, seen from a month of the walk. */
export function untilWord(loan: Loan, at: MonthNo): string {
	if (loan.ends === null) return endWord(loan.end);
	const label = loan.end.label ?? sayMonth(loan.ends);
	return at >= loan.ends && !goneBy(loan.end) ? `Paid off ${label}` : endWord(loan.end, label);
}
