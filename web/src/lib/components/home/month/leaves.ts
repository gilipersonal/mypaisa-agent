/** What pays out as calendar leaves (MA-481, the pick 1a "Calendar leaves"): the payouts by their day, a leaf's words, how
 * large each amount is set, and the days that flip past as a leaf arrives. Plain sums on days and shares; no amount is
 * worked out here. A day is read from its own text and counted in UTC, so a leaf says the same on any clock. */
import type { Payout } from '#lib/wealth/home.ts';
import { isPaid } from './cards.ts';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAY_MS = 86_400_000;

/** What one leaf of the pad says. */
export interface Leaf {
	month: string;
	day: string;
	/** Left out in the household's own current year. */
	year?: string;
}

/** A day money arrives: its leaf, and every payout on it. */
export interface PayDay {
	on: string;
	leaf: Leaf;
	/** The day in the api's words, and how soon it is. */
	words: string;
	wait: string;
	days: number;
	atMonth: number | undefined;
	rows: [Payout, ...Payout[]];
}

const timeOf = (on: string): number => {
	const [year = 0, month = 1, day = 1] = on.split('-').map(Number);
	return Date.UTC(year, month - 1, day);
};
/** The leaf of a moment, beside the year the household is in. */
function leafAt(time: number, today: number): Leaf {
	const date = new Date(time);
	const year = date.getUTCFullYear();
	const leaf = { month: MONTHS[date.getUTCMonth()] ?? '', day: String(date.getUTCDate()) };
	return year === new Date(today).getUTCFullYear() ? leaf : { ...leaf, year: String(year) };
}

/** The payouts by their day, soonest first as the api lists them; those of one day share it. */
export function daysOf(items: readonly Payout[]): PayDay[] {
	const days = new Map<string, PayDay>();
	for (const p of items) {
		const day = days.get(p.on);
		if (day) {
			day.rows.push(p);
			continue;
		}
		const time = timeOf(p.on);
		days.set(p.on, {
			on: p.on,
			leaf: leafAt(time, time - p.days * DAY_MS),
			words: p.day,
			wait: p.wait,
			days: p.days,
			atMonth: p.atMonth,
			rows: [p]
		});
	}
	return [...days.values()];
}

export const isDayPaid = (day: PayDay, at: number): boolean => isPaid(day.rows[0], at);

/** At most so many leaves flip past on the way to a day, one more for each four months it is off. */
const MOST_FLIPS = 5;

/** The leaves that flip past from today to a day, today's first; none for today, or for a day gone by. */
export function flipsOf(day: PayDay): Leaf[] {
	const flips = Math.min(MOST_FLIPS, 2 + Math.floor(day.days / 120), Math.max(0, day.days));
	const today = timeOf(day.on) - day.days * DAY_MS;
	return Array.from({ length: flips }, (_, i) => leafAt(today + Math.floor((day.days * i) / flips) * DAY_MS, today));
}

/** An amount's type size, whether it is a small part of the largest, and its part of the strip. */
export interface Size {
	px: number;
	small: boolean;
	part: number;
}

/** An amount is set from 15 to 23 px, by its share against the largest; one under a twentieth of that is quiet. */
const LEAST_PX = 15;
const MORE_PX = 8;
const SMALL = 0.05;
/** Every amount's size where the shares are not the reader's to know. */
export const ONE_PX = 17;

/** Each payout's size by its id, or nothing when any share is missing: a viewer's copy must not hint at an amount. */
export function sizesOf(items: readonly Payout[]): Map<string, Size> | undefined {
	const shares = items.flatMap((p) => p.share ?? []);
	const largest = Math.max(0, ...shares);
	if (shares.length < items.length || largest === 0) return undefined;
	return new Map(
		items.map(({ id, share = 0 }) => {
			const of = share / largest;
			return [id, { px: Math.round((LEAST_PX + MORE_PX * of) * 10) / 10, small: of < SMALL, part: share }];
		})
	);
}

/** The quiet line under a place: what it is, and any note. Whose it is follows, kept whole. */
export const aboutOf = (p: Payout): string => [p.what, p.note].filter((x) => x !== undefined && x !== '').join(' · ');

/** Whether the payouts of one day say the same on their quiet lines, so it is said once. */
export const saysOnce = (day: PayDay): boolean =>
	day.rows.length > 1 && day.rows.every((p) => aboutOf(p) === aboutOf(day.rows[0]) && p.whose === day.rows[0].whose);

/** The next day in a sentence: "is 12 Mar 2027", or "was due 12 Dec 2026". */
export const nextSaid = (p: Payout): string =>
	p.days < 0 ? `was due${p.day.replace(/^was due/i, '')}` : `is ${p.day}`;

/** What a leaf says to a screen reader; `by` is the month shown. Pressed, it opens its day (MA-483). */
export function leafSaid(day: PayDay, now: { paid: boolean; next: boolean; by: string }): string {
	const said = [day.words];
	if (now.paid) said.push(`paid by ${now.by}`);
	else {
		if (now.next) said.push('the next to pay out');
		if (day.days >= 0) said.push(day.wait);
	}
	const many = day.rows.length;
	return `${said.join(', ')}. ${many > 1 ? `About the ${String(many)} payouts` : 'About this payout'}`;
}
