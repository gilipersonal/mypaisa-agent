/** What Home's islands work out for themselves (MA-497, 3a): the sun's way across the sky, when each loan goes, and how the
 * stones and the islands stand at a month. Places, lengths and words only: every figure is the document's own, and nothing
 * is added up here. */
import { leftAt } from '../month/cards.ts';
import type { HomeLoan, HomeMonths } from '#lib/wealth/home.ts';
import type { Isles, IslesOf } from '#lib/wealth/isles.ts';
import type { KindId } from '#lib/wealth/records.ts';
import type { MonthPose } from '#lib/world/types.ts';

const held = (low: number, x: number, high: number): number => Math.max(low, Math.min(high, x));
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;

/* ---------- the sun's way ---------- */

export interface Way {
	/** Where it rises and where it sets, across the picture. */
	x0: number;
	x1: number;
	/** The whole of it, and how tall the box it is drawn in is. */
	d: string;
	height: number;
	at: (t: number) => { x: number; y: number };
	/** A short line across it, for a month in which a loan goes. */
	nick: (t: number) => string;
}

export function wayOf(width: number, wide: boolean): Way {
	// a narrow picture needs its whole width, or the words in the middle reach the sun
	const x0 = wide && width >= 440 ? 54 : 36;
	const [y0, y1, r] = wide ? [54, 12, 7] : [38, 9, 6];
	const x1 = Math.max(x0 + 1, width - x0);
	const at = (t: number) => ({ x: mix(x0, x1, t), y: y0 - (y0 - y1) * 4 * t * (1 - t) });
	return {
		x0,
		x1,
		d: `M${String(x0)} ${String(y0)}Q${String((x0 + x1) / 2)} ${String(2 * y1 - y0)} ${String(x1)} ${String(y0)}`,
		height: y0 + 30,
		at,
		nick: (t) => {
			const p = at(t);
			const a = at(Math.max(0, t - 0.01));
			const b = at(Math.min(1, t + 0.01));
			const turn = Math.atan2(b.y - a.y, b.x - a.x) + Math.PI / 2;
			const [dx, dy] = [r * Math.cos(turn), r * Math.sin(turn)];
			return `M${(p.x - dx).toFixed(1)} ${(p.y - dy).toFixed(1)}L${(p.x + dx).toFixed(1)} ${(p.y + dy).toFixed(1)}`;
		}
	};
}

/** The years along the way that have room: none at either end, and none behind the words in the middle of it. */
export function yearsOf(page: HomeMonths, way: Way): { label: string; x: number; y: number }[] {
	const middle = (way.x0 + way.x1) / 2;
	return (page.line?.xs ?? [])
		.filter((tick) => tick.at > 0.08 && tick.at < 0.92)
		.map((tick) => ({ label: tick.label, ...way.at(tick.at) }))
		.filter((tick) => Math.abs(tick.x - middle) > 142);
}

/* ---------- what goes when ---------- */

/** A month in which one loan or more is paid off. */
export interface End {
	at: number;
	label: string;
	loans: HomeLoan[];
}

/** Every month a loan goes, the soonest first. */
export function endsOf(loans: readonly HomeLoan[]): End[] {
	const ends = new Map<number, End>();
	for (const loan of loans) {
		if (loan.atMonth === undefined) continue;
		const end = ends.get(loan.atMonth);
		if (end) end.loans.push(loan);
		else ends.set(loan.atMonth, { at: loan.atMonth, label: loan.endLabel ?? '', loans: [loan] });
	}
	return [...ends.values()].sort((a, b) => a.at - b.at);
}

export const nextEnd = (ends: readonly End[], at: number): End | undefined => ends.find((end) => end.at > at);

/** "Car loan", "Car loan and Mortgage", "Car loan, Mortgage and 2 more". */
export function namesOf(loans: readonly HomeLoan[]): string {
	const names = loans.map((loan) => loan.short);
	return names.length > 2
		? `${names.slice(0, 2).join(', ')} and ${String(names.length - 2)} more`
		: names.join(' and ');
}

/** More than this many letters of names, and the capsule would reach the sun. */
const NAMES = 26;

/** What the capsule under the sun says of a month, what a screen reader hears of it (every name, however long they are
 * together), and what a press on it goes on to. */
export function tellOf(
	page: HomeMonths,
	ends: readonly End[],
	at: number
): { words: string; full: string; next: End | undefined } {
	const here = ends.find((end) => end.at === at);
	const next = nextEnd(ends, at);
	const of = here && at > 0 ? here : next;
	if (!of) return { words: restOf(page), full: restOf(page), next };
	const many = of.loans.length > 1;
	const then = of === here ? `${many ? 'are' : 'is'} paid off` : `${many ? 'go' : 'goes'} ${of.label}`;
	const names = namesOf(of.loans);
	const short = many && names.length > NAMES ? `${String(of.loans.length)} loans` : names;
	return { words: `${short} ${then}`, full: `${names} ${then}`, next };
}

/** When nothing more goes: everything is paid off, or what is left stays as it is, or nothing is owed. */
export function restOf(page: HomeMonths): string {
	if (page.debt === 'none') return page.noneText ?? 'Nothing is owed';
	if (page.debt === 'stays') return page.staysText ?? page.line?.flatText ?? 'No end worked out yet';
	return page.line?.clearText ?? '';
}

/** "9 loans, the last gone Oct 2045"; no last day while one of them has no end worked out. */
export function loansTold(loans: readonly HomeLoan[], at: number): string {
	const left = loans.filter((loan) => leftAt(loan, at) !== undefined);
	if (left.length === 0) return loans.length > 1 ? 'every loan is paid off' : 'it is paid off';
	const count = `${String(left.length)} loan${left.length === 1 ? '' : 's'}`;
	const last = endsOf(left).at(-1);
	if (!last || left.some((loan) => loan.atMonth === undefined)) return count;
	return `${count}, ${left.length === 1 ? 'gone' : 'the last gone'} ${last.label}`;
}

/** "What we owe", from the page's own "What we own"; "What Mani owes" from "What Mani owns". */
export function oweTitle(page: HomeMonths): string {
	const [, who, s] = /^What (.+) own(s?)$/.exec(page.picks[0]?.own.title ?? '') ?? [];
	return who === undefined ? 'What is owed' : `What ${who} owe${s ?? ''}`;
}

/* ---------- a month ---------- */

/** How much of a loan is left at a place between two months, 0 to 1: a month's own share, and evenly from one to the next,
 * so that a stone shrinks smoothly while the sun glides. */
export function leftOf(loan: HomeLoan, at: number, even: boolean): number {
	const share = (month: number): number => {
		const left = leftAt(loan, month);
		return left === undefined ? 0 : even ? 1 : left.share;
	};
	const from = Math.floor(at);
	return at === from ? share(from) : mix(share(from), share(from + 1), at - from);
}

/** How the picture stands at a month, or on the way to one: where the sun is, what is left of each stone, and how high the
 * island rides whose stones hang under it. */
export function poseAt(page: HomeMonths, isles: Isles, at: number, even: boolean): MonthPose {
	const last = page.months.length - 1;
	const stones: Record<string, number> = {};
	const lift: Partial<Record<KindId, number>> = {};
	const hung = new Map<KindId, { gone: number; all: number }>();
	for (const stone of isles.stones ?? []) {
		const loan = page.loans.find((l) => l.id === stone.id);
		const left = loan ? leftOf(loan, at, even) : 1;
		stones[stone.id] = stone.part * left;
		if (!stone.on) continue;
		const sum = hung.get(stone.on) ?? { gone: 0, all: 0 };
		hung.set(stone.on, { gone: sum.gone + stone.part * (1 - left), all: sum.all + stone.part });
	}
	for (const [kind, { gone, all }] of hung) lift[kind] = all > 0 ? gone / all : 0;
	return { at: last > 0 ? held(0, at / last, 1) : 0, stones, lift };
}

/* ---------- whose ---------- */

/** A member's or a country's own part of the picture: "member:akash" is `akash` there. */
export const partId = (pick: string): string | null => /^(?:member|country):(.+)$/.exec(pick)?.[1] ?? null;

export const partOf = (isles: Isles, id: string | null): IslesOf | undefined =>
	id === null ? undefined : [...isles.members, ...isles.places].find((part) => part.id === id);
