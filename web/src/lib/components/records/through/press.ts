/** What an asset's page through time works out for itself (MA-501, 1b): which date is in front, what stands beside the
 * picture there, which figure a press belongs to, and how its rows are kept full. Every amount, length, share and sentence
 * is the api's; a record the api sends no dates for has one, made of what its page already says. Pure. No Intl. */
import type { Change } from '#lib/wealth/change.ts';
import type { Bit, CurveSection } from '#lib/wealth/curve.ts';
import type { Fig } from '#lib/wealth/overview.ts';
import type { GrewSection } from '#lib/wealth/pension.ts';
import type { Drawing, PicFact, Picture, TimePair, Timeline, TimeStop } from '#lib/wealth/picture.ts';
import type { DatedRow, InsideSection, RecordSheet } from '#lib/wealth/records.ts';
import type { WhatIfStop } from '#lib/wealth/trail.ts';
import type { AssetWhat } from '#lib/wealth/what.ts';
import { clamp, soft } from '../../through/sums.ts';
import type { RulerMark, Season } from '../../through/types.ts';

/* ---------- the dates ---------- */

const capital = (s: string): string => `${s.charAt(0).toUpperCase()}${s.slice(1)}`;
/** "valued Thu 30 Apr" as "Valued" and "Thu 30 Apr"; words with no day in them are the name alone. */
function namedDay(note: string): [name: string, label: string] {
	const at = note.search(/\b(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun) \d/);
	return at > 0 ? [capital(note.slice(0, at).trim()), note.slice(at)] : [capital(note), ''];
}

/** The picture's sums that no figure and no date of the page says already: what is still to come, what it lands at. */
function unsaid(picture: Picture, stops: readonly TimeStop[]): TimePair[] {
	const said = new Set(
		[
			...(picture.facts ?? []).flatMap((f) => [f.fig, f.change?.fig]),
			...stops.flatMap((s) => [s.fig, ...(s.pairs ?? []).map((p) => p.fig)])
		].map((f) => f?.amount)
	);
	// a date may have a pair of the same name: that quarter's interest beside the interest in all
	const taken = new Set(stops.flatMap((s) => (s.pairs ?? []).map((p) => p.key)));
	return (picture.sums ?? [])
		.filter((s) => !said.has(s.fig.amount))
		.map(({ key, label, fig }) => ({ key: taken.has(key) ? `all:${key}` : key, label: capital(label), fig }));
}

/** The record's dates; from an api that sends none, today's figure alone. Its latest says what nothing else does. */
export function timelineOf(sheet: Pick<RecordSheet, 'value' | 'valueNote'>, picture: Picture): Timeline {
	const time = picture.time?.stops.length ? picture.time : onlyNow(sheet, picture);
	const more = unsaid(picture, time.stops);
	if (more.length === 0) return time;
	const stops = time.stops.map((s, i) => (i === time.here ? { ...s, pairs: [...(s.pairs ?? []), ...more] } : s));
	return { ...time, stops };
}
function onlyNow(sheet: Pick<RecordSheet, 'value' | 'valueNote'>, picture: Picture): Timeline {
	const [name, label] = namedDay(sheet.valueNote ?? 'On record');
	const stop: TimeStop = {
		id: 'now',
		mark: 'value',
		name,
		label,
		short: name,
		fig: sheet.value,
		text: picture.rest,
		...(picture.quiet ? { quiet: picture.quiet } : {}),
		at: 0
	};
	return {
		shows: 'plain',
		here: 0,
		today: 0,
		stops: [stop],
		...(picture.draw?.kind === 'slice' ? { share: picture.draw } : {})
	};
}

const DRAWN: Record<Exclude<Drawing['kind'], 'graph' | 'term'>, AssetWhat> = {
	home: 'house',
	flat: 'building',
	slice: 'savings_account',
	steps: 'fixed_deposit',
	payouts: 'mis',
	holding: 'share',
	plan: 'mutual_fund'
};
/** What the thing is, where an older api does not say: the plainest of what its page already draws. */
export function thingOf(sheet: Pick<RecordSheet, 'what' | 'picture' | 'sections'>): AssetWhat {
	if (sheet.what) return sheet.what;
	const has = (...kinds: string[]): boolean => sheet.sections.some((s) => kinds.includes(s.kind));
	if (has('grew', 'one_value', 'income')) return 'workplace_pension';
	if (has('curve', 'ledger', 'inside', 'returns')) return 'investment_account';
	const draw = sheet.picture?.draw;
	if (draw?.kind === 'term')
		return draw.scheme === 'ppf' ? 'ppf' : draw.scheme === 'certificate' ? 'kvp' : 'life_policy';
	return draw && draw.kind !== 'graph' ? DRAWN[draw.kind] : 'savings_account';
}

/** The stop the picture is nearest to. */
export const stopAt = (time: Timeline, place: number): number => clamp(Math.round(place), 0, time.stops.length - 1);

/** "Valued · Thu 30 Apr 2026", or the name alone where the day is in it. */
export const titleOf = (stop: Pick<TimeStop, 'name' | 'label'>): string =>
	stop.label === '' || stop.name.includes(stop.label) ? stop.name : `${stop.name} · ${stop.label}`;

/** The day a record's figure is of need not be said beside a date that says it. */
export const repeats = (note: string | undefined, stop: TimeStop | undefined): boolean => {
	const [, day] = namedDay(note ?? '');
	return day !== '' && stop?.label.startsWith(day) === true;
};

/** What the ruler says under a date: what happened, over its month where there is room for both. On a phone there is one line:
 * what happened while there are few dates, and the dates themselves where the same thing comes round again and again. */
const FEW = 4;
const LONGEST = 18;
function saysOf(stop: TimeStop, one: boolean, few: boolean): { short: string; sub?: string } {
	const today = stop.name === 'Today';
	const what = today ? stop.short : stop.name;
	const month = / ((?:[A-Z][a-z]{2}) \d{4})$/.exec(stop.label)?.[1] ?? stop.label;
	if ((one && !few) || what.length > LONGEST) return { short: stop.short };
	return { short: what, ...(one || month === '' || month === what ? {} : { sub: month }) };
}
export function marksOf(time: Timeline, one = false): RulerMark[] {
	const last = time.stops.length - 1;
	const few = time.stops.length <= FEW;
	return time.stops.map((stop, at) => ({
		at,
		...saysOf(stop, one, few),
		done: stop.done !== false,
		// the flag over it says today already
		weight: stop.name === 'Today' ? 1 : at === time.here ? 4 : at === last || at === 0 ? 3 : 1
	}));
}

/* ---------- the hour and the season ---------- */

/** The first date is a dawn, today is noon, and the last of what is fixed an evening. */
export function hourOf(time: Timeline, place: number): number {
	const last = time.stops.length - 1;
	const at = clamp(place, 0, last);
	if (last <= 0) return 0.4;
	if (at <= time.here) return time.here > 0 ? (0.4 * at) / time.here : 0.4;
	return 0.4 + (0.6 * (at - time.here)) / Math.max(1, last - time.here);
}

const SEASONS: readonly Season[] = ['winter', 'spring', 'summer', 'autumn'];
export const seasonOf = (day: string | undefined): Season =>
	SEASONS[Math.floor((Number(day?.slice(5, 7) ?? 6) % 12) / 3)] ?? 'summer';

/** The season at a place, and how far it has turned into the next date's. */
export function seasonsAt(
	time: Timeline,
	place: number,
	today: string
): { season: Season; next: Season; turned: number } {
	const at = clamp(place, 0, time.stops.length - 1);
	const i = Math.floor(at);
	const of = (k: number): Season => seasonOf(time.stops[Math.min(k, time.stops.length - 1)]?.day ?? today);
	return { season: of(i), next: of(i + 1), turned: soft(clamp((at - i - 0.2) / 0.6, 0, 1)) };
}

/* ---------- what stands beside the picture ---------- */

/** The words beside the picture: a date's, a part's gone near to, or a figure's that is tried. */
export interface Said {
	kind: 'date' | 'part' | 'try';
	name: string;
	fig?: Fig | undefined;
	words?: string | undefined;
	change?: Change | undefined;
	/** The figure is a number of shares, which goes with the amounts. */
	counts?: boolean | undefined;
	about?: boolean | undefined;
	text: readonly Bit[];
	pairs: readonly TimePair[];
}

const shownPairs = (pairs: readonly TimePair[] | undefined, hidden: boolean): TimePair[] =>
	(pairs ?? []).filter((p) => !hidden || p.apart !== true);

/** At rest the record's own figure stands there, whatever its last date's is. */
export function saidAt(o: { time: Timeline; i: number; value: Fig; hidden: boolean }): Said {
	const stop = o.time.stops[o.i];
	if (!stop) return { kind: 'date', name: '', fig: o.value, text: [], pairs: [] };
	const rest = o.i === o.time.here;
	return {
		kind: 'date',
		name: titleOf(stop),
		fig: rest ? o.value : stop.fig,
		words: rest || stop.fig ? undefined : stop.name,
		about: stop.about === true && !rest,
		text: o.hidden && stop.quiet ? stop.quiet : stop.text,
		pairs: shownPairs(stop.pairs, o.hidden)
	};
}

/** The figure a part of the picture is about, and the one it lights first where two do. */
export const factOf = (picture: Picture, key: string): PicFact | undefined =>
	picture.facts?.find((f) => f.lights?.[0] === key) ?? picture.facts?.find((f) => f.lights?.includes(key));

/** What is said of a part gone near to; nothing where the record says nothing of it. */
export function saidNear(o: {
	picture: Picture;
	stop: TimeStop | undefined;
	key: string;
	hidden: boolean;
}): Said | undefined {
	const fact = factOf(o.picture, o.key);
	const pair = o.stop?.pairs?.find((p) => p.key === o.key && !(o.hidden && p.apart));
	const text = o.picture.says?.find((s) => s.key === o.key)?.text ?? fact?.sub;
	if (!fact && !pair) return undefined;
	// at another date the part has that day's own figure
	const own = pair ?? fact;
	return {
		kind: 'part',
		name: pair?.label ?? fact?.label ?? '',
		fig: own?.fig,
		words: own?.text,
		change: pair ? undefined : fact?.change,
		counts: pair ? undefined : fact?.counts,
		text: text ?? [],
		pairs: []
	};
}

/** What a share is of, as its bar says it: "Of the cash the household can use now". */
export const ofWhat = (of: string): string => (/^of /i.test(of) ? capital(of) : `Of ${of}`);

/** A part's name as its label on a phone says it: "Owed on it" as "Owed", "Put in by then" as "Put in". */
export const shortOf = (label: string): string => label.replace(/ (?:on it|by then|that \w+|since(?: .+)?)$/, '');

const plain = (bits: readonly Bit[]): string => bits.map((b) => b.text ?? '').join('');

/** What a figure tried comes to: the out that answers it is the large one where the slider's own word is no amount. */
export function saidTry(label: string, stop: WhatIfStop): Said {
	const fig = stop.say.fig ?? stop.now ?? stop.outs.find((o) => o.fig && o.up === undefined)?.fig;
	return {
		kind: 'try',
		name: `${label} ${stop.say.fig ? '' : plain([stop.say])}`.trim(),
		fig,
		words: fig ? undefined : plain([stop.say]),
		text: [{ text: 'Only to look at. The record has not changed.' }],
		pairs: stop.outs.map(({ label: name, fig: f, text, up }, i) => ({
			key: `out:${String(i)}`,
			label: name,
			...(f ? { fig: f } : {}),
			...(text === undefined ? {} : { text }),
			...(up === undefined ? {} : { tone: up ? 'up' : 'down' })
		}))
	};
}

/* ---------- what a press belongs to ---------- */

/** The figures a date or a part lights. */
export const litOf = (stop: TimeStop | undefined, near: string | null): readonly string[] =>
	near === null ? (stop?.lights ?? []) : [near];

export const isLit = (fact: Pick<PicFact, 'lights' | 'id'>, lit: readonly string[]): boolean =>
	(fact.lights ?? [fact.id]).some((key) => lit.includes(key));

/** The stop a figure is about where it is one of the record's dates ("Price paid"), which the picture then goes to. */
export function dateOf(fact: PicFact, time: Timeline): number | undefined {
	const i = time.stops.findIndex((s) => fact.lights?.includes(s.id));
	return i < 0 ? undefined : i;
}

/** The date an event happened on, where the picture has it. */
export function stopOf(row: Pick<DatedRow, 'title' | 'note'>, time: Timeline): number | undefined {
	const said = `${row.title} ${row.note}`;
	const i = time.stops.findLastIndex((s) => s.day !== undefined && s.label !== '' && said.includes(s.label));
	return i < 0 ? undefined : i;
}

/** "Mon 2 Nov 2026" as a calendar's leaf says it. */
export function leafOf(words: string): { month: string; day: string; year: string } | undefined {
	const [, day, month, year] = /(?:^|\D)(\d{1,2}) ([A-Z][a-z]{2})(?: (\d{4}))?/.exec(words) ?? [];
	return day && month ? { day, month, year: year ?? '' } : undefined;
}

/** What the page says of a press on "before" and "next". */
export const stepWords = (time: Timeline, to: number): string => {
	const stop = time.stops[to];
	if (!stop) return to < 0 ? 'This is the first date' : 'This is the last date';
	return `${to < time.here ? 'Back to' : 'On to'} ${titleOf(stop)}`;
};

/* ---------- rows that are always full ---------- */

/** A cell's part of 60 when `n` stand in rows of at most `k`: the shorter rows first, their cells wider. */
export function span(i: number, n: number, k: number): number {
	const rows = Math.ceil(n / k);
	const low = Math.floor(n / rows);
	const long = n - low * rows;
	return 60 / (i < (rows - long) * low ? low : low + 1);
}
export const spans = (i: number, n: number): string =>
	`--w:${String(span(i, n, 6))};--d:${String(span(i, n, 4))};--s:${String(span(i, n, 2))}`;

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** Whether a leaf's day is still to come; one with no year on it is of this one. */
export function isAhead(leaf: { month: string; day: string; year: string }, today: string): boolean {
	const two = (n: number | string): string => String(n).padStart(2, '0');
	const day = `${leaf.year || today.slice(0, 4)}-${two(MONTHS.indexOf(leaf.month) + 1)}-${two(leaf.day)}`;
	return day > today;
}

/** The year a day of a pension's list stands under. */
export const yearOf = (label: string): string => label.slice(-4);

/** One value in the list of how it grew. */
export interface GrownRow {
	day: string;
	label: string;
	note?: string;
	fig: Fig;
}
/** Every value on record, the newest first: the range that reaches back the furthest holds all that the others do. */
export function grownOf(section: Pick<GrewSection, 'ranges'>): GrownRow[] {
	const on = section.ranges.filter((r) => r.off === undefined && r.points.length > 0);
	const first = (r: GrewSection['ranges'][number]): string => r.points[0]?.day ?? '9';
	const widest = on.reduce<(typeof on)[number] | undefined>((a, b) => (a && first(a) <= first(b) ? a : b), undefined);
	return [...(widest?.points ?? [])].reverse();
}
/** An account's balances, where no list of them may be corrected. */
export const balancesOf = (section: Pick<CurveSection, 'points'>): GrownRow[] =>
	section.points.map((p) => ({ day: p.day, label: p.label, fig: p.balance })).reverse();

/** What is inside an account with amounts hidden: its names alone, for a length or a share beside one gives the rest away. */
export const bareOf = (section: InsideSection): InsideSection => ({
	...section,
	rows: section.rows.map(({ share: _share, shareText: _said, ...row }) => row)
});

/* ---------- what stands under the figures ---------- */

const COLUMNS = {
	record: [['events'], ['ledger', 'grown', 'lead', 'whatIf', 'notes'], ['details', 'rows']],
	account: [
		['inside', 'returns'],
		['ledger', 'grown', 'lead', 'whatIf', 'events', 'notes'],
		['details', 'rows']
	]
} as const;
export type ColumnPart = (typeof COLUMNS)['record' | 'account'][number][number];

/** The parts a record has, in their columns; one with little to say has two, its files under what happened. */
export function columnsOf(has: Record<ColumnPart | 'account', boolean>): ColumnPart[][] {
	const all: readonly (readonly ColumnPart[])[] = has.account ? COLUMNS.account : COLUMNS.record;
	const [first = [], middle = [], last = []] = all.map((column) => column.filter((part) => has[part]));
	if (middle.length === 0 && first.length > 0 && last.length > 1) return [[...first, 'rows'], ['details']];
	return [first, middle, last].filter((column) => column.length > 0);
}
