/** What Home's panel works out for itself (MA-477): where the api's places land on the plot, which dates fit under it, how
 * long an amount is in print, and the words a screen reader hears. No amount is worked out here. */
import { GAP, textWidth } from '#lib/components/records/chart.ts';
import { currencySymbol, formatMoney, type Currency, type Decimal } from '#lib/formatting/money.ts';
import { maskedMoney } from '#lib/privacy/mask.ts';
import type { HomeLoan, HomeMonthRead, HomeMonths } from '#lib/wealth/home.ts';
import type { ChartTick } from '#lib/wealth/records.ts';
import { leftAt } from './cards.ts';

/** The line's own id, so what goes back to today from elsewhere can give it the focus. */
export const LINE_ID = 'home-line';

const two = (n: number) => String(Math.round(n * 100) / 100);

/** Across the plot in per cent, for a month. */
export const acrossAt = (month: number, last: number): number => (last <= 0 ? 0 : (month / last) * 100);
/** Down the plot in per cent, for how high something stands. */
export const downAt = (up: number): number => (1 - up) * 100;

/** The line of what is owed, on a box of 100 by 100: a straight join from each month to the next. */
export function lineOf(months: readonly HomeMonthRead[]): string {
	const last = months.length - 1;
	return months.map((m, i) => `${i === 0 ? 'M' : 'L'}${two(acrossAt(i, last))} ${two(downAt(m.up))}`).join('');
}

/** What is under the line, down to the part with no end worked out. */
export function areaOf(months: readonly HomeMonthRead[], flatUp: number): string {
	const base = two(downAt(flatUp));
	return `${lineOf(months)}L100 ${base}L0 ${base}Z`;
}

/** The loans that clear, the soonest first. */
export function clearing(loans: readonly HomeLoan[]): (HomeLoan & { atMonth: number })[] {
	return loans
		.flatMap((loan) => (loan.atMonth === undefined ? [] : [{ ...loan, atMonth: loan.atMonth }]))
		.sort((a, b) => a.atMonth - b.atMonth);
}

/** A date under the line: where it starts, in per cent, and how wide it prints, so it can be held inside the plot. */
export interface AxisDate {
	label: string;
	at: number;
	width: number;
}

/** The dates that fit under the line at this width with none printed over another: the first and the last, then those
 * between them. The api places each by its month alone and knows nothing of widths. */
export function datesThatFit(xs: readonly ChartTick[], width: number): AxisDate[] {
	const all = xs.map((x) => {
		const w = Math.ceil((textWidth(x.label) * 13) / 12);
		return { label: x.label, at: x.at * 100, width: w, from: Math.max(0, Math.min(x.at * width, width - w)) };
	});
	const kept: typeof all = [];
	const [first, ...rest] = all;
	const last = rest.pop();
	for (const date of [first, last, ...rest]) {
		if (!date) continue;
		const clear = kept.every((k) => date.from >= k.from + k.width + GAP || date.from + date.width + GAP <= k.from);
		if (clear) kept.push(date);
	}
	return kept.sort((a, b) => a.from - b.from).map(({ label, at, width: w }) => ({ label, at, width: w }));
}

/** How many characters an amount takes in whole units: the panel steps a figure down that would not fit. Hidden, it is
 * the dots that are counted, for a length would say how large the amount is. */
export const lengthOf = (fig: { amount: Decimal; currency: Currency }, hidden: boolean): number =>
	maskedMoney(fig.amount, fig.currency, hidden, { whole: true }).length;

/** An amount in short with two places where it is a million or a crore, as the board has it: "£1.18m", "₹13.02 Cr". Under
 * that it is in the unit below, "₹95.2 L": the compact form picks its unit after it rounds, and would say ₹1 Cr. It is
 * for looking at: the button says it in full. */
export function brief(amount: Decimal, currency: Currency): string {
	const value = Math.abs(Number(amount));
	const [size, unit, most] = currency === 'INR' ? [1e7, ' Cr', 1e10] : [1e6, 'm', 1e9];
	const [less, below] = currency === 'INR' ? [1e5, ' L'] : [1e3, 'k'];
	const start = `${amount.startsWith('-') ? '-' : ''}${currencySymbol(currency)}`;
	if (value < less) return formatMoney(amount, currency, { whole: true });
	const tenths = Math.round((value / less) * 10);
	if (value < size && tenths < (size / less) * 10) return `${start}${String(tenths / 10)}${below}`;
	if (value < size || value >= most) return formatMoney(amount, currency, { compact: true });
	return `${start}${(value / size).toFixed(2)}${unit}`;
}

/** What the line says of a month: "Jan 2030: owed £250,121, net worth £928,406", with no amount while they are hidden. */
export function monthSaid(page: HomeMonths, month: HomeMonthRead, hidden: boolean): string {
	if (hidden) return `${month.label}. Amounts are hidden.`;
	const money = (fig: HomeMonthRead['owed']) => maskedMoney(fig.amount, fig.currency, hidden, { whole: true });
	return `${month.label}: ${page.owedLabel.toLowerCase()} ${money(month.owed)}, ${page.netLabel.toLowerCase()} ${money(month.net)}`;
}

/** Whose page it is, from the whole's own title: "What we own", "What I own" or "What Mani owns". */
const titleOf = (page: HomeMonths): string => page.picks[0]?.own.title ?? '';

/** The part that is not owed: "73% ours", "mine" on the reader's own page, "Mani’s" on another member's. */
export function oursSaid(page: HomeMonths): string {
	const who = /^What (.+) owns?$/.exec(titleOf(page))?.[1];
	return who === undefined || who === 'we' ? 'ours' : who === 'I' ? 'mine' : `${who}’s`;
}

/** "27% of what we own is owed", in the page's own words; nothing when nothing is owned. */
export function shareSaid(page: HomeMonths, month: HomeMonthRead): string {
	const title = titleOf(page);
	return title && month.owedPct ? `${month.owedPct} of ${title.charAt(0).toLowerCase()}${title.slice(1)} is owed` : '';
}

/** ", in 5 loans": how many are not paid off by the month shown (MA-484); a count, so it stays with amounts hidden. */
export function loansSaid(loans: readonly HomeLoan[], at: number): string {
	const n = loans.filter((loan) => leftAt(loan, at) !== undefined).length;
	return n === 0 ? '' : `, in ${String(n)} loan${n === 1 ? '' : 's'}`;
}
