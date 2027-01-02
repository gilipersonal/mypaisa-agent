/** What an asset's page through time works out for itself (MA-501, 1b): which date is in front, what stands beside the
 * picture there, which figure a press belongs to, and how its rows are kept full. Every amount, length, share and sentence
 * is the api's; a record the api sends no dates for has one, made of what its page already says. Pure. No Intl. */
import { isWhat } from '#lib/pictures/tone.ts';
import type { Change } from '#lib/wealth/change.ts';
import type { Bit, CurveSection } from '#lib/wealth/curve.ts';
import type { Fig } from '#lib/wealth/overview.ts';
import type { GrewSection } from '#lib/wealth/pension.ts';
import type { Drawing, PicFact, PicSum, Picture, TimePair, Timeline, TimeStop } from '#lib/wealth/picture.ts';
import type { DatedRow, InsideSection, RecordSheet } from '#lib/wealth/records.ts';
import type { WhatIfStop } from '#lib/wealth/trail.ts';
import type { AssetWhat } from '#lib/wealth/what.ts';
import { seasonOf } from '../../through/sky.ts';
import { clamp, soft } from '../../through/sums.ts';
import type { RulerMark, Season } from '../../through/types.ts';

/* ---------- the dates ---------- */

const capital = (s: string): string => `${s.charAt(0).toUpperCase()}${s.slice(1)}`;
/** "valued Thu 30 Apr" as "Valued" and "Thu 30 Apr"; words with no day in them are the name alone. */
function namedDay(note: string): [name: string, label: string] {
	const at = note.search(/\b(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun) \d/);
	return at > 0 ? [capital(note.slice(0, at).trim()), note.slice(at)] : [capital(note), ''];
}

const sameFig = (a: Fig | undefined, b: Fig | undefined): boolean =>
	a !== undefined && a.currency === b?.currency && Number(a.amount) === Number(b.amount);

/** The end of a sum that reads on from its "=", named as it must be where it stands by itself. */
const ALONE: Partial<Record<string, string>> = { 'in payouts': 'Payouts in all' };

/** The picture's sums that the page does not say already: what is still to come, what is paid out in all. One is said where
 * a figure of the record or the date it opens on has that amount, and where another date has it as the same thing: what
 * is paid out by a later day may come to as much as what is still to come, and says nothing of it. */
function unsaid(picture: Picture, { stops, here }: Pick<Timeline, 'stops' | 'here'>): TimePair[] {
	const now = stops[here];
	const said = [
		...(picture.facts ?? []).flatMap((f) => [f.fig, f.change?.fig]),
		now?.fig,
		...(now?.pairs ?? []).map((p) => p.fig)
	];
	const elsewhere = ({ key, fig }: PicSum): boolean =>
		stops.some(
			(s) =>
				(s.lights?.includes(key) === true && sameFig(s.fig, fig)) ||
				s.pairs?.some((p) => p.key === key && sameFig(p.fig, fig)) === true
		);
	// a date may have a pair of the same name: that quarter's interest beside the interest in all
	const taken = new Set(stops.flatMap((s) => (s.pairs ?? []).map((p) => p.key)));
	return (picture.sums ?? [])
		.filter((s) => !said.some((fig) => sameFig(fig, s.fig)) && !elsewhere(s))
		.map(({ key, label, fig }) => ({
			key: taken.has(key) ? `all:${key}` : key,
			label: ALONE[label] ?? capital(label),
			fig
		}));
}

/** The record's dates; from an api that sends none, today's figure alone. Its latest says what nothing else does. */
export function timelineOf(sheet: Pick<RecordSheet, 'value' | 'valueNote'>, picture: Picture): Timeline {
	const time = picture.time?.stops.length ? picture.time : onlyNow(sheet, picture);
	const more = unsaid(picture, time);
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
/** What the thing is. Where the api does not say, or says a word with no picture here yet: the plainest of what its page
 * already draws. */
export function thingOf(sheet: Pick<RecordSheet, 'what' | 'picture' | 'sections'>): AssetWhat {
	if (sheet.what && isWhat(sheet.what)) return sheet.what;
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

/** Where the page stands on a record whose dates have changed: one was filled in or put right, or it is read in another
 * currency. At today's figure it stays at today's, wherever that now is, and at another date on that date. A date that has
 * gone leaves today's. */
export function placeAgain(was: Timeline, place: number, is: Timeline): number {
	const old = was.stops[stopAt(was, place)];
	if (!old || old === was.stops[was.here]) return is.here;
	const of = (same: (s: TimeStop) => boolean): number => is.stops.findIndex((s) => s.mark === old.mark && same(s));
	// the api counts its dates, so an earlier one that comes gives the others another id
	const onDay = old.day === undefined ? -1 : of((s) => s.day === old.day);
	const at = onDay < 0 ? of((s) => s.id === old.id) : onDay;
	return at < 0 ? is.here : at;
}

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
		// the api says so of a date that has been, and nothing of one to come
		done: stop.done === true,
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

/** A day on record has its month's season; one without is a summer's. */
export const seasonOn = (day: string | undefined): Season =>
	day === undefined ? 'summer' : seasonOf(Number(day.slice(5, 7)) - 1);

/** The season at a place, and how far it has turned into the next date's. */
export function seasonsAt(
	time: Timeline,
	place: number,
	today: string
): { season: Season; next: Season; turned: number } {
	const at = clamp(place, 0, time.stops.length - 1);
	const i = Math.floor(at);
	const of = (k: number): Season => seasonOn(time.stops[Math.min(k, time.stops.length - 1)]?.day ?? today);
	return { season: of(i), next: of(i + 1), turned: soft(clamp((at - i - 0.2) / 0.6, 0, 1)) };
}

/* ---------- what stands beside the picture ---------- */

/** The words beside the picture: a date's, a part's gone near to, or a figure's that is tried. */
/** What a correction of the value came to: kept, waiting in this browser, or refused. */
export type Told = 'saved' | 'waiting' | 'refused';

export interface Said {
	kind: 'date' | 'part' | 'try';
	name: string;
	fig?: Fig | undefined;
	words?: string | undefined;
	change?: Change | undefined;
	/** The figure is a number of shares, which goes with the amounts. */
	counts?: boolean | undefined;
	text: readonly Bit[];
	pairs: readonly TimePair[];
}

const shownPairs = (pairs: readonly TimePair[] | undefined, hidden: boolean): TimePair[] =>
	(pairs ?? []).filter((p) => !hidden || p.apart !== true);

/** What a date's large figure is called: what it is, and the day. A payout leaves what was put in as it was, and a worth
 * worked out from the payments is about that much; neither is what was paid that day. */
function calledAt(stop: TimeStop): string {
	const pair = (key: string) => stop.pairs?.find((p) => p.key === key);
	// a quarter whose interest is paid at the end has what was put in for its figure, so that is what the figure is called;
	// in a viewer's copy every amount is 0, and no two of them are the same thing
	const put = pair('put');
	const waits = stop.mark === 'interest' && Number(stop.fig?.amount) > 0 && sameFig(put?.fig, stop.fig);
	const kept = waits ? put?.label : undefined;
	const still = stop.mark === 'payout' ? pair('back')?.label : kept;
	return titleOf({ name: still ?? (stop.about ? 'Worth about' : stop.name), label: stop.label });
}

const sayOf = (picture: Picture, key: string): readonly Bit[] | undefined =>
	picture.says?.find((s) => s.key === key)?.text;

/** At rest the record's own figure stands there, which is the one on Assets. Where its last date has another (a deposit that
 * is valued at what was put in until it matures, with its interest worked out quarter by quarter), the words are of the
 * figure: what it is, and why the interest is not in it. */
export function saidAt(o: { time: Timeline; picture: Picture; i: number; value: Fig; hidden: boolean }): Said {
	const stop = o.time.stops[o.i];
	if (!stop) return { kind: 'date', name: '', fig: o.value, text: [], pairs: [] };
	const rest = o.i === o.time.here;
	// what it pays a year and what it pays a month are one thing in two words
	const other = (fig: Fig): boolean => fig.post === o.value.post && !sameFig(fig, o.value);
	const kept = rest && stop.fig !== undefined && other(stop.fig);
	return {
		kind: 'date',
		name: kept ? 'On record' : calledAt(rest ? { ...stop, about: false } : stop),
		fig: rest ? o.value : stop.fig,
		words: rest || stop.fig ? undefined : stop.name,
		text: kept ? (sayOf(o.picture, 'sofar') ?? o.picture.rest) : quietAt(stop, o.hidden),
		pairs: shownPairs(stop.pairs, o.hidden)
	};
}
const quietAt = (stop: TimeStop, hidden: boolean): readonly Bit[] => (hidden && stop.quiet ? stop.quiet : stop.text);

/** The figure a part of the picture is about, and the one it lights first where two do. */
export const factOf = (picture: Picture, key: string): PicFact | undefined =>
	picture.facts?.find((f) => f.lights?.[0] === key) ?? picture.facts?.find((f) => f.lights?.includes(key));

/** Where the record's sentence of a part has another name than the part: its interest so far is not its interest in all. */
const SAID_AS: Partial<Record<string, readonly string[]>> = {
	interest: ['sofar', 'interest'],
	put: ['put', 'in'],
	paid: ['paid', 'in'],
	owed: ['owed', 'loan']
};
/** The record's own sentence of a date's figure: one that has the figure in it. */
function sentenceOf(picture: Picture, { key, fig }: TimePair): readonly Bit[] {
	const all = (SAID_AS[key] ?? [key]).map((k) => sayOf(picture, k));
	return all.find((text) => text && (!fig || text.some((b) => sameFig(b.fig, fig)))) ?? [];
}

/** What is said of a part gone near to; nothing where the record says nothing of it. A figure of the band that was pressed
 * (`fact`) is the record's today: its own name, amount and sentence, whichever part of the picture it is about. A part of
 * the picture is the date's in front: today the record's sentence of it, on another date that date's. */
export function saidNear(o: {
	picture: Picture;
	time: Timeline;
	i: number;
	key: string;
	fact?: string | undefined;
	hidden: boolean;
}): Said | undefined {
	const stop = o.time.stops[o.i];
	const rest = o.i === o.time.here;
	const pressed = o.picture.facts?.find((f) => f.id === o.fact);
	const pair = pressed ? undefined : stop?.pairs?.find((p) => p.key === o.key && !(o.hidden && p.apart));
	if (stop && pair)
		return {
			kind: 'part',
			name: pair.label,
			fig: pair.fig,
			words: pair.text,
			text: rest ? sentenceOf(o.picture, pair) : quietAt(stop, o.hidden),
			pairs: []
		};
	// the figures of the band are today's, and say nothing of another date
	const fact = pressed ?? (rest ? factOf(o.picture, o.key) : undefined);
	if (!fact) return undefined;
	return {
		kind: 'part',
		name: fact.label,
		fig: fact.fig,
		words: fact.text,
		change: fact.change,
		counts: fact.counts,
		text: sayOf(o.picture, fact.lights?.[0] ?? o.key) ?? fact.sub ?? [],
		pairs: []
	};
}

/** What a date's money comes to in the household's own, where the record says so only of the part the date is about: "£5,605
 * at today's rate". The record's own day has that under its figure already. */
export function besideAt(o: { time: Timeline; picture: Picture; i: number }): readonly Bit[] {
	const stop = o.time.stops[o.i];
	if (!stop?.fig || o.i === o.time.here) return [];
	const other = (b: Bit): boolean => b.fig !== undefined && b.fig.currency !== stop.fig?.currency;
	if (stop.text.some(other)) return [];
	for (const key of stop.lights ?? []) {
		const text = sayOf(o.picture, key) ?? [];
		const at = text.findLastIndex(other);
		if (at >= 0) return text.slice(at);
	}
	return [];
}

/** What each year adds to a deposit, or pays out of one: the api's own sentences. */
export const yearsOf = (picture: Picture): SaidYear[] =>
	(picture.says ?? []).filter((s) => s.key.startsWith('year:')).map(({ key, text }) => ({ id: key, text }));
export interface SaidYear {
	id: string;
	text: readonly Bit[];
}

/** What a share is of, as its bar says it: "Of the cash the household can use now". */
export const ofWhat = (of: string): string => (/^of /i.test(of) ? capital(of) : `Of ${of}`);

/** A part's name as its label says it where there is little room: "Owed on it" as "Owed", "Put in by then" as "Put in". */
export const shortOf = (label: string): string => label.replace(/,? (?:on it|by then|net|that \w+|since(?: .+)?)$/, '');

/** The swatch beside a figure, in the paint its part has on the island: what came of a term is gold coins, and what was put
 * in lies under them as pale ones, but for where the interest is paid out and it stands in the thing itself. */
export type Swatch = 'own' | 'owed' | 'in' | 'pale' | 'gold';
export function swatchOf({ tone }: Pick<TimePair, 'tone'>, { shows, stops }: Timeline): Swatch | undefined {
	if (tone === 'grew') return 'gold';
	if (tone === 'in' && shows === 'coins' && !stops.some(({ mark }) => mark === 'payout')) return 'pale';
	return tone === 'up' || tone === 'down' ? undefined : tone;
}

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

/** The stop a figure is about where it is one of the record's dates ("Price paid"), which the picture then goes to. One of
 * several dates, as interest so far is, has its amount on none of them, and one of the date it opens on is in front at
 * rest already: both are said of their part instead. */
export function dateOf(fact: Pick<PicFact, 'lights'>, time: Timeline): number | undefined {
	const [at, ...more] = time.stops.flatMap((s, i) => (fact.lights?.includes(s.id) ? [i] : []));
	return more.length > 0 || at === time.here ? undefined : at;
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

/** The first rows of a list that goes on in the pop-up; all of them where the rest would be one or two. */
export const fewOf = <T>(all: readonly T[], few = 3): readonly T[] => (all.length > few + 2 ? all.slice(0, few) : all);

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

/** The parts a record has, in their columns; one with little to say has two, its files under what happened. One led by how it
 * grew, as a pension is, has its What if beside that, so neither side runs on while the other stands empty. */
export function columnsOf(has: Record<ColumnPart | 'account', boolean>): ColumnPart[][] {
	const all: readonly (readonly ColumnPart[])[] = has.account ? COLUMNS.account : COLUMNS.record;
	const [first = [], middle = [], last = []] = all.map((column) => column.filter((part) => has[part]));
	if (middle.length === 0 && first.length > 0 && last.length > 1) return [[...first, 'rows'], ['details']];
	if (first.length === 0 && last.length > 0 && middle.includes('grown') && middle.includes('whatIf')) {
		const under = last.filter((part) => part !== 'rows');
		return [middle.filter((part) => part !== 'whatIf'), [...under, 'whatIf', ...(has.rows ? (['rows'] as const) : [])]];
	}
	return [first, middle, last].filter((column) => column.length > 0);
}
