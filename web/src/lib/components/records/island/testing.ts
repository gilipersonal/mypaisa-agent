/** A made-up time for every type of record, in the shape the api sends it: for the tests here, and for looking at each
 * island. No figure in it is anyone's. */
import type { Timeline, TimeMark, TimeStop } from '#lib/wealth/picture.ts';
import type { AssetWhat } from '#lib/wealth/what.ts';

/** The api says of a date that has been that it is done, and nothing of one to come. */
const said = (mark: TimeMark, id: string, at: number, { done = true, ...more }: Partial<TimeStop> = {}): TimeStop => ({
	id,
	mark,
	name: id,
	label: id,
	short: id,
	text: [],
	at,
	...more,
	...(done ? { done } : {})
});
const parted = (i: number, count: number): number => (count > 1 ? i / (count - 1) : 1);

/** `sizes` at even days; the last is today's, with `line` on it. */
function values(mark: TimeMark, sizes: readonly number[], line?: number): TimeStop[] {
	return sizes.map((size, i) =>
		said(i ? mark : 'bought', i ? `value:${String(i)}` : 'bought', parted(i, sizes.length), {
			size,
			lights: ['value', 'owed', 'own'],
			...(line !== undefined && i === sizes.length - 1 ? { line } : {})
		})
	);
}
const home = (sizes: readonly number[], line?: number): Timeline => ({
	shows: line === undefined ? 'plain' : 'owed',
	here: sizes.length - 1,
	today: 1,
	stops: values('value', sizes, line)
});

const dayOf = (month: number): string =>
	`${String(2024 + Math.floor(month / 12))}-${String((month % 12) + 1).padStart(2, '0')}-09`;

/** A deposit opened `quarters` quarters before its end, `now` of them gone. */
export function deposit(quarters: number, now: number): Timeline {
	const all = Math.pow(1.0185, quarters);
	return {
		shows: 'coins',
		here: now,
		today: now / quarters,
		stops: Array.from({ length: quarters + 1 }, (_, i) =>
			said(
				i === 0 ? 'opened' : i === quarters ? 'end' : 'interest',
				i === 0 ? 'opened' : i === quarters ? 'end' : `step:${String(i)}`,
				i / quarters,
				{
					day: dayOf(i * 3),
					size: Math.pow(1.0185, i) / all,
					gone: i / quarters,
					lights: ['in', 'interest'],
					...(i > now ? { done: false } : {})
				}
			)
		)
	};
}
const inr = (amount: number) => ({ amount: String(amount), currency: 'INR' as const });
/** Money that pays its interest out `count` times, `now` of them gone, the last on the day it ends: what was put in is as
 * large at every date, so the api sends one length (`backend/tests/golden/pictures/payouts.json`). */
export function payouts(count: number, now: number): Timeline {
	return {
		shows: 'coins',
		here: now,
		today: now / count,
		stops: Array.from({ length: count + 1 }, (_, i) => {
			const last = i === count;
			const back = { key: 'back', label: last ? 'Comes back' : 'Still in it', fig: inr(100000), tone: 'in' } as const;
			return said(
				i === 0 ? 'opened' : last ? 'end' : 'payout',
				i === 0 ? 'opened' : last ? 'end' : `day:${String(i - 1)}`,
				i / count,
				{
					day: dayOf(i),
					fig: inr(100000),
					size: 1,
					line: 1,
					gone: i / count,
					lights:
						i === 0 ? ['in', 'month'] : last ? ['back', 'come'] : [i <= now ? 'paid' : i === now + 1 ? 'next' : 'come'],
					pairs:
						i === 0
							? [
									{ key: 'put', label: 'Put in', fig: inr(100000), tone: 'in' },
									{ key: 'month', label: 'Each month', fig: inr(600), tone: 'grew' }
								]
							: [{ key: 'paid', label: 'Paid out by then', fig: inr(600 * i), tone: 'grew' }, back],
					...(i > now ? { done: false } : {})
				}
			);
		})
	};
}
/** A term with something on its way in at each date. */
export function term(mark: TimeMark, count: number, now: number): Timeline {
	return {
		shows: 'term',
		here: now,
		today: now / (count + 1),
		stops: Array.from({ length: count + 2 }, (_, i) => {
			const id = i === 0 ? 'opened' : i === count + 1 ? 'end' : i === now ? 'now' : `day:${String(i)}`;
			return said(i === 0 ? 'opened' : i === count + 1 ? 'end' : mark, id, i / (count + 1), {
				day: dayOf(i),
				size: 1,
				gone: i / (count + 1),
				lights: ['days', 'end'],
				...(i > now ? { done: false } : {})
			});
		})
	};
}
/** `count` dated figures of something that rises and falls, with what was put in under it, and payments on the way. */
export function balances(mark: TimeMark, count: number, flows = 0): Timeline {
	const size = (i: number): number => 0.3 + 0.7 * parted(i, count) - (i % 3 === 1 ? 0.05 : 0);
	return {
		shows: 'gain',
		here: count - 1,
		today: 1,
		stops: Array.from({ length: count }, (_, i) =>
			said(
				i === count - 1 && mark === 'payment' ? 'price' : mark,
				i === count - 1 ? 'now' : `month:${String(i)}`,
				0.08 + 0.92 * parted(i, count),
				{
					day: dayOf(i * 2),
					size: size(i),
					line: Math.min(1, (0.28 + 0.5 * parted(i, count)) / size(i)),
					lights: ['put', 'gain']
				}
			)
		),
		...(flows
			? {
					flows: Array.from({ length: flows }, (_, i) => ({
						day: dayOf(Math.floor((i * count * 2) / flows)),
						at: (i / flows) * 0.96,
						way: i === Math.floor(flows / 2) ? 'out' : 'in'
					}))
				}
			: {})
	};
}
export function pension(count: number, line = true): Timeline {
	const { stops } = balances('value', count);
	return {
		shows: line ? 'gain' : 'plain',
		here: count - 1,
		today: 0.7,
		stops: [
			...stops.map(({ line: one, ...stop }) => ({
				...stop,
				at: stop.at * 0.7,
				...(line && one !== undefined ? { line: one } : {})
			})),
			said('unlock', 'unlock', 1, { done: false, lights: ['age'] })
		]
	};
}
/** One date only. */
export const single = (mark: TimeMark = 'balance'): Timeline => ({
	shows: 'plain',
	here: 0,
	today: 1,
	stops: [said(mark, 'now', 1, { size: 1, lights: ['value'] })]
});

const building = (): Timeline => {
	const { stops } = home([0.72, 0.84, 1], 0.45);
	const now = stops.map((stop) => ({ ...stop, at: stop.at * 0.7 }));
	return {
		shows: 'owed',
		here: 2,
		today: 0.7,
		stops: [...now, said('handover', 'keys', 1, { done: false, lights: ['handover'] })]
	};
};

/** One for every type of record there is. */
export const TIMES: Record<AssetWhat, () => Timeline> = {
	house: () => home([0.72, 0.86, 1], 0.58),
	flat: () => home([0.5, 0.7, 0.9, 1], 0.3),
	villa: () => home([0.8, 1]),
	plot: () => home([0.55, 1]),
	building,
	savings_account: single,
	cash: single,
	rent_deposit: single,
	fixed_deposit: () => deposit(8, 4),
	fixed_saver: () => deposit(4, 2),
	mis: () => payouts(13, 5),
	kvp: () => term('interest', 1, 1),
	ppf: () => term('credit', 5, 2),
	life_policy: () => term('premium', 6, 2),
	ulip: () => term('premium', 4, 1),
	share: () => balances('payment', 4),
	mutual_fund: () => balances('value', 12),
	oeic: () => balances('value', 7),
	etf: () => balances('payment', 3),
	commodity: () => balances('payment', 2),
	investment_account: () => balances('balance', 7, 24),
	workplace_pension: () => pension(4),
	sipp: () => pension(3, false),
	nps: () => pension(5)
};

/** The same record with other amounts on it: its dates, its payments and what is said of it as they were, and each length
 * that an amount is drawn by another one, the largest of them `by` of what it was. */
export const otherAmounts = (time: Timeline, by: number): Timeline => ({
	...time,
	stops: time.stops.map((stop, i) => ({
		...stop,
		...(stop.size === undefined ? {} : { size: Math.max(0.001, stop.size * by * (1 - 0.11 * (i % 4))) }),
		...(stop.line === undefined ? {} : { line: Math.min(1, stop.line * (0.35 + 0.2 * (i % 3))) })
	}))
});
