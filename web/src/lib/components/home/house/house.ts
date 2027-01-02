/** What Home's page hands the picture of the home being paid for (MA-504, h1), and what its cards read beside it. Places,
 * lengths and words only: every figure, share and height is the document's own, and nothing is added up here. */
import { bySoonest } from '../isles/sky.ts';
import { leftAt } from '../month/cards.ts';
import { daysOf, type PayDay } from '../month/leaves.ts';
import { countryFor, whatOf } from '#lib/pictures/tone.ts';
import type { Look } from '#lib/pictures/types.ts';
import type { HomeLoan, HomeMonths, HomePick, KindTone, OutgoingStep, OwnedRow, Payout } from '#lib/wealth/home.ts';
import type { Fig } from '#lib/wealth/overview.ts';
import type { AssetWhat } from '#lib/wealth/what.ts';
import { inOrder } from '#lib/world/house/plan.ts';
import type { HouseData, HouseLoan, HousePart, KindId } from '#lib/world/house/types.ts';

/** Each kind's picture on its storey, and its colour, by which a record says what kind it is. */
export const KINDS: readonly { id: KindId; tone: KindTone; what: AssetWhat }[] = [
	{ id: 'property', tone: 'c1', what: 'house' },
	{ id: 'pensions', tone: 'c2', what: 'workplace_pension' },
	{ id: 'investments', tone: 'c4', what: 'mutual_fund' },
	{ id: 'deposits', tone: 'c5', what: 'fixed_deposit' },
	{ id: 'cash', tone: 'c3', what: 'savings_account' }
];
/** "kind:property" is the storey `property`. */
export const kindOf = (pick: string) => KINDS.find(({ id }) => pick === `kind:${id}`);
export const kindOfTone = (tone: KindTone) => KINDS.find((kind) => kind.tone === tone);

/** The picture is drawn for a page that has its heights, and for one that only owes, whose plot waits. */
export const hasHouse = (page: HomeMonths | undefined): boolean =>
	page !== undefined && (page.house !== undefined || page.picks.length === 0);

function loanOf(loan: HomeLoan, tall: number): HouseLoan {
	const left = loan.left.map(({ share }) => share);
	return loan.atMonth === undefined ? { id: loan.id, tall, left } : { id: loan.id, tall, left, end: loan.atMonth };
}

/** The ground storey is the kind the page names first. A viewer's copy has no heights, and is drawn all alike. */
export function houseOf(page: HomeMonths): HouseData {
	const tall = new Map(page.house?.loans.map((loan) => [loan.id, loan.tall]));
	const parts = (page.picks[0]?.own.kinds ?? []).flatMap((slice): HousePart[] => {
		const kind = kindOf(slice.id);
		return kind && slice.share > 0 ? [{ id: kind.id, tone: slice.tone, label: slice.label, share: slice.share }] : [];
	});
	return {
		months: page.months.length,
		wide: page.house?.wide ?? 1,
		parts,
		loans: page.loans.map((loan) => loanOf(loan, tall.get(loan.id) ?? 0))
	};
}

/** A member's or a country's part of each storey. A kind left out is none of theirs. */
export function partOfHouse(pick: HomePick | undefined): Partial<Record<KindId, number>> | null {
	if (!pick || !/^(?:member|country):/.test(pick.id)) return null;
	return Object.fromEntries(
		pick.own.kinds.flatMap((slice) => {
			const kind = kindOf(slice.id);
			return kind ? [[kind.id, slice.of ?? (slice.share > 0 ? 1 : 0)]] : [];
		})
	);
}

/* ---------- the months ---------- */

export interface Band {
	id: string;
	/** Its shape over the months, in a box as wide as the last month and 100 high. */
	d: string;
}

const shareAt = (loan: HouseLoan, month: number): number =>
	month >= (loan.end ?? Infinity) ? 0 : (loan.left[month] ?? loan.left.at(-1) ?? 0);

/** What is still owed, month by month, each loan a band on the one that outlasts it, as the cloths hang on the house. */
export function bandsOf(data: HouseData): Band[] {
	const last = data.months - 1;
	const loans = inOrder(data.loans).filter(({ loan }) => loan.tall > 0);
	const months = Array.from({ length: data.months }, (_, month) => month);
	const highest = Math.max(
		...months.map((m) => loans.reduce((sum, { loan }) => sum + loan.tall * shareAt(loan, m), 0)),
		0
	);
	if (last <= 0 || highest <= 0) return [];
	const base = months.map(() => 0);
	const down = (high: number): string => (100 - (high / highest) * 100).toFixed(2);
	return loans.map(({ loan }) => {
		const along = months.slice(0, Math.min(last, loan.end ?? last) + 1);
		const foot = along.map((m) => `${String(m)} ${down(base[m] ?? 0)}`);
		for (const m of along) base[m] = (base[m] ?? 0) + loan.tall * shareAt(loan, m);
		const top = along.map((m) => `${String(m)} ${down(base[m] ?? 0)}`).reverse();
		return { id: loan.id, d: `M${foot.join('L')}L${top.join('L')}Z` };
	});
}

/** The loans not yet paid off at a month. */
export const owing = (loans: readonly HomeLoan[], at: number): HomeLoan[] =>
	loans.filter((loan) => leftAt(loan, at) !== undefined);
/** Every loan has an end, so the last month is the one in which all is paid off. */
export const clears = (page: HomeMonths): boolean =>
	page.debt === 'falls' && page.loans.every((loan) => loan.atMonth !== undefined);

/** The largest loans left at a month, whose boards stand beside the cloth; none while there is only one to tell. With
 * amounts hidden they are the last to end, for which are the largest is not to be told. */
export function largestLeft(page: HomeMonths, at: number, most: number, even: boolean): HomeLoan[] {
	const left = owing(page.loans, at);
	if (left.length < 2) return [];
	const tall = new Map(houseOf(page).loans.map((loan) => [loan.id, loan.tall * shareAt(loan, at)]));
	const order = even
		? bySoonest(left).toReversed()
		: left.toSorted((a, b) => (tall.get(b.id) ?? 0) - (tall.get(a.id) ?? 0));
	return order.slice(0, most);
}

/** What goes out a month at a month: the last step there has been. */
export const outgoingAt = (page: HomeMonths, at: number): OutgoingStep | undefined =>
	page.outgoing?.steps.findLast((step) => step.atMonth <= at);

/* ---------- what is ready, and what pays in ---------- */

/** What is ready once a day has paid in, which the last payout of the day carries. */
export const readyAfter = (day: PayDay | undefined): Fig | undefined => day?.rows.at(-1)?.ready;
/** What a day pays in all: its one payout, or the sum the page has of them; with no sum there is none to say. */
export const paysOn = (page: HomeMonths, day: PayDay): Fig | undefined =>
	day.rows.length === 1 ? day.rows[0].gets : page.payouts?.together?.find((sum) => sum.on === day.on)?.gets;
/** Whose they are, each named once. */
export const whoseOn = (day: PayDay): string => [...new Set(day.rows.map((p) => p.whose).filter(Boolean))].join(', ');
/** "14 Dec", with its year when that is another one. */
export const dayName = ({ leaf }: PayDay): string => [leaf.day, leaf.month, leaf.year].filter(Boolean).join(' ');
/** What a leaf says of its day besides: that it has gone by, and that what it pays is not the plain sum of a deposit. */
export const saysOf = (day: PayDay): string[] => [
	...(day.days < 0 ? ['was due'] : []),
	...new Set(day.rows.flatMap((p) => p.note ?? []))
];
/** The api's words for a payout whose sum on its day is not on record, and what stands in for it: what it is worth today,
 * or what a policy assures. One is "at" the first, several at the second. */
const STAND_INS = [
	['worth today', 'today’s value', 'today’s value'],
	['sum assured', 'its sum assured', 'their sum assured']
] as const;
/** What the figure after these days counts that is not a sum on record: "SBI PPF at today’s value", or how many there are. */
export function guessedIn(days: readonly PayDay[]): string | undefined {
	const said = STAND_INS.flatMap(([note, its, their]) => {
		const [one, ...more] = days.flatMap((day) => day.rows).filter((p) => p.note === note);
		if (!one) return [];
		return more.length > 0
			? [`${String(more.length + 1)} payouts at ${their}`]
			: [`${[one.place, one.term].filter(Boolean).join(' ')} at ${its}`];
	});
	return said.length > 0 ? said.join(' and ') : undefined;
}
/** How many payouts there are, the next ones and the rest. */
export const payoutsIn = (page: HomeMonths): number =>
	page.payouts ? page.payouts.items.length + page.payouts.more : 0;

/** The later payouts by their day, under the year they pay in. */
export function yearsOf(rest: readonly Payout[]): [string, PayDay[]][] {
	const years = new Map<string, PayDay[]>();
	for (const day of daysOf(rest)) {
		const year = day.on.slice(0, 4);
		years.set(year, [...(years.get(year) ?? []), day]);
	}
	return [...years];
}

/* ---------- the largest ---------- */

/** The picture of one of them, as its island has it: a home being built has its walls up as far as its loan is drawn. */
export function pictureOf(row: OwnedRow, hidden: boolean): { what: AssetWhat; look: Look } {
	const { id, where, form, drawn } = row;
	return {
		what: whatOf(kindOfTone(row.tone)?.id ?? 'property', row),
		look: { id, country: countryFor(where), form, full: drawn, hidden }
	};
}

/** What the narrowest shelf has for its fronts, the least a front is, and what each is when none may be larger, in px. */
const SHELF = 220;
const LEAST = 22;
const ALIKE = 72;
/** How wide and high each crate's front is: as its side beside the largest's, which is `full` unless they would not then
 * all stand side by side. With amounts hidden, or a side the api did not send, one is as large as the next. */
export function frontsOf(sides: readonly (number | undefined)[], full: number, even: boolean): number[] {
	const known = sides.flatMap((side) => side ?? []);
	if (even || known.length < sides.length) return sides.map(() => ALIKE);
	const across = known.reduce((sum, side) => sum + Math.max(side, LEAST / full), 0);
	const most = Math.min(full, SHELF / Math.max(1, across));
	return known.map((side) => Math.max(LEAST, most * side));
}
