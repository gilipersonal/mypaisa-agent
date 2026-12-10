/** The Assets page from the stub household (MA-217; board Web v4 · Assets and debts 1a): the list of what is owned in
 * Home's five kinds, largest first, with its three filters, and the summary beside it: what we own, by kind, what
 * matures next, and whose and where. The sums are the figure set's (`sums.ts`): each split rounded so it adds up to
 * the total shown, which is Home's ring total. The api's assets read replaces this, and the page does not change. */
import { ratePair } from '#lib/formatting/fx.ts';
import { formatMoney } from '#lib/formatting/money.ts';
import type { DisplayCurrency } from '#lib/wealth/overview.ts';
import {
	NO_FILTERS,
	type AssetFilters,
	type AssetsPage,
	type AssetsSummary,
	type DatedRow,
	type FilterMenu,
	type GroupTone,
	type GroupRest,
	type KindBar,
	type KindId,
	type KindPeriod,
	type ListGroup,
	type ListRow,
	type LookRow,
	type MaturesFilter,
	type RecChip,
	type Split,
	type Stat
} from '#lib/wealth/records.ts';
import { dayLabel, dayParts, shortDay } from './dates.ts';
import { kindOf, shareText } from './home-charts.ts';
import type { Share, StubAsset, StubHousehold } from './household.ts';
import { MONEY_WORDS } from './rates.ts';
import {
	BEHIND_DAY,
	COUNTRY_WORD,
	PRICE_DAY,
	HOLDINGS,
	besideFig,
	count,
	fig,
	inHead,
	isAdmin,
	adminName,
	knownView,
	leadOf,
	listWords,
	nameOf,
	totalIn,
	viewWords
} from './record-parts.ts';
import { HOUSEHOLD, largestRemainder, liquidityOf, toGbp, weight, type View } from './sums.ts';

export const KINDS: readonly { id: KindId; label: string; tone: GroupTone }[] = [
	{ id: 'property', label: 'Property', tone: 'c1' },
	{ id: 'pensions', label: 'Pensions', tone: 'c2' },
	{ id: 'investments', label: 'Investments', tone: 'c4' },
	{ id: 'deposits', label: 'Deposits', tone: 'c5' },
	{ id: 'cash', label: 'Cash', tone: 'c3' }
];

/** MA-381 (board Web v5 · Lists 1a): an opened kind shows its eight largest, five under 600 px, then one line for the
 * rest and "Show all", its page of its own. */
export const SHOW_WIDE = 8;
export const SHOW_NARROW = 5;
/** Up to twelve records the page lists them all under their kinds, with nothing to fold (board 7). */
export const FEW = 12;

/** What one and many of a kind are called: "The other 26 deposits", "Search 34 deposits". */
export const KIND_NOUN: Readonly<Record<KindId, { one: string; many: string }>> = {
	property: { one: 'property', many: 'properties' },
	pensions: { one: 'pension', many: 'pensions' },
	investments: { one: 'investment', many: 'investments' },
	deposits: { one: 'deposit', many: 'deposits' },
	cash: { one: 'cash account', many: 'cash accounts' }
};

const NUMBER_WORDS = [
	'No',
	'One',
	'Two',
	'Three',
	'Four',
	'Five',
	'Six',
	'Seven',
	'Eight',
	'Nine',
	'Ten',
	'Eleven',
	'Twelve'
];
const MONTH_LONG = [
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
];

/** What a fixed term pays at maturity, as its growth holds it (MA-380: the record's own figure where its growth has
 * none). */
export function atMaturityOf(a: StubAsset): number | undefined {
	return a.growth?.at_maturity ?? a.at_maturity;
}

/** A record's XIRR as its growth holds it (MA-380): the rate from its dated flows; none for a record that grows at the
 * default rate or has no dated flows. */
export function xirrOf(a: StubAsset): number | undefined {
	if (a.growth) return a.growth.method === 'xirr' && typeof a.growth.rate === 'number' ? a.growth.rate : undefined;
	return typeof a.xirr === 'number' ? a.xirr : undefined;
}

/** A day's weekday in full: "Monday". */
const WEEKDAY_LONG: Readonly<Record<string, string>> = {
	Mon: 'Monday',
	Tue: 'Tuesday',
	Wed: 'Wednesday',
	Thu: 'Thursday',
	Fri: 'Friday',
	Sat: 'Saturday',
	Sun: 'Sunday'
};

export function weekdayOf(iso: string): string {
	const short = dayParts(iso).weekday;
	return WEEKDAY_LONG[short] ?? short;
}

/** The shares a record splits into that have a word, as the noun after "Your" and as said of each owner. */
const FRACTIONS: readonly (readonly [percent: number, noun: string, each: string])[] = [
	[50, 'half', 'half'],
	[100 / 3, 'third', 'a third'],
	[25, 'quarter', 'a quarter'],
	[20, 'fifth', 'a fifth'],
	[200 / 3, 'two thirds', 'two thirds'],
	[75, 'three quarters', 'three quarters']
];

const percentText = (p: number) => `${String(Number(p.toFixed(2)))}%`;
const fractionOf = (p: number) => FRACTIONS.find(([f]) => Math.abs(f - p) < 0.01);

/** A member's share of a record as the noun after "Your" or "<name>’s" (MA-380: built from the owners' percentages, so a
 * third reads as a third): "half", "third", "quarter", or its percentage, "74.51%". */
export function shareNoun(percent: number): string {
	return fractionOf(percent)?.[1] ?? percentText(percent);
}

/** A share as said of one owner: "half", "a third", "74.51%". */
export function shareWord(percent: number): string {
	return fractionOf(percent)?.[2] ?? percentText(percent);
}

/** Whose a record is, with its real split (MA-380): "A’s", "A and B, half each", "A, B and C, a
 * third each", "A 74.51% and B 25.49%". Each name is the household's. */
export function whoseSplit(h: StubHousehold, owners: readonly Share[]): string {
	const name = (id: string) => h.member(id)?.name ?? 'Someone';
	if (owners.length <= 1) return `${name(owners[0]?.[0] ?? '')}’s`;
	const words = owners.map(([, pc]) => shareWord(pc));
	const names = listWords(owners.map(([id]) => name(id)));
	if (words.every((w) => w === words[0])) return `${names}, ${words[0] ?? ''} each`;
	return listWords(owners.map(([id, pc]) => `${name(id)} ${shareWord(pc)}`));
}

/** Whose a view's share is, inside a sentence: "your", "<name>’s". */
export function viewOwner(h: StubHousehold, view: View): string {
	return view === h.me ? 'your' : `${h.member(view)?.name ?? view}’s`;
}

/** A view's share of a joint record, at the start of a line: "Your half", "<name>’s third", "Your 74.51%". */
export function viewShare(h: StubHousehold, view: View, owners: readonly Share[]): string {
	const pc = owners.find(([id]) => id === view)?.[1] ?? 0;
	const whose = viewOwner(h, view);
	return `${whose.charAt(0).toUpperCase()}${whose.slice(1)} ${shareNoun(pc)}`;
}

/** The share a view holds of its joint records, in a sentence: "your half" when every one is a half, "<name>’s share of
 * each" when they differ. Empty when the view holds no joint record. */
export function jointShare(h: StubHousehold, view: View, records: readonly { owners: readonly Share[] }[]): string {
	const joint = records.filter((r) => r.owners.length > 1 && weight(r.owners, view) > 0);
	if (joint.length === 0) return '';
	const nouns = [...new Set(joint.map((r) => shareNoun(r.owners.find(([id]) => id === view)?.[1] ?? 0)))];
	return nouns.length === 1 ? `${viewOwner(h, view)} ${nouns[0] ?? ''}` : `${viewOwner(h, view)} share of each`;
}

const FOOT_MATURES =
	'A maturity is a date the records hold. MyPaisa asks on the day what happened: renewed, paid out or moved.';
const MENU_MATURES_FOOT = 'A maturity is a date the records hold: a deposit’s end, or the age a pension unlocks.';

const sum = (values: readonly number[]) => values.reduce((a, b) => a + b, 0);

/** A year after a day, and five: the Matures filter's edges. */
function yearsOn(day: string, years: number): string {
	return `${String(Number(day.slice(0, 4)) + years)}${day.slice(4, 10)}`;
}

export function maturesOf(a: StubAsset, today: string): Exclude<MaturesFilter, 'any'> {
	if (a.matures) {
		if (a.matures <= yearsOn(today, 1)) return 'year';
		if (a.matures <= yearsOn(today, 5)) return 'five';
		return 'later';
	}
	return a.unlocks_at !== undefined ? 'later' : 'none';
}

/** A holding's value at the close it is priced at: the price day's, or the close before it while the price day's London
 * prices are late. */
export function valueOf(a: StubAsset, behind: boolean): number {
	const held = HOLDINGS[a.id];
	return behind && held?.listed ? Math.round(a.value - held.move) : a.value;
}

/** The household's records in this view, each with its share and its value in the head's currency. */
export function heldIn(h: StubHousehold, view: View, head: DisplayCurrency, behind: boolean) {
	return h.assets
		.map((a) => {
			const w = weight(a.owners, view);
			const value = valueOf(a, behind) * w;
			return { a, w, value, gbp: toGbp(value, a.ccy, h.rates), shown: inHead(value, a.ccy, head, h.rates) };
		})
		.filter((x) => x.w > 0);
}

type Held = ReturnType<typeof heldIn>[number];

function matches(x: Held, f: AssetFilters, today: string): boolean {
	return (
		(f.kind === 'all' || kindOf(x.a) === f.kind) &&
		(f.country === 'all' || x.a.country === f.country) &&
		(f.matures === 'any' || maturesOf(x.a, today) === f.matures)
	);
}

function chipOf(h: StubHousehold, a: StubAsset, behind: boolean): RecChip | undefined {
	const corrected = [...h.recordCorrections].reverse().find((c) => c.recordId === a.id);
	if (corrected) return { tone: 'add', icon: 'check', text: `Corrected today, ${clock(corrected.at)}` };
	const added = h.addedAt(a.id);
	if (added) return { tone: 'add', icon: 'check', text: `Added today, ${clock(added)}` };
	if (behind && HOLDINGS[a.id]?.listed) return { tone: 'pause', icon: 'clock', text: `${dayLabel(BEHIND_DAY)} close` };
	if (a.valuation_due) {
		return a.valuation_due < h.today
			? { tone: 'pause', icon: 'clock', text: `Valuation overdue since ${shortDay(a.valuation_due)}` }
			: { tone: 'pause', icon: 'clock', text: `Valuation due ${dayLabel(a.valuation_due)}` };
	}
	if (a.xirr === null) return { tone: 'pause', icon: 'circle-question-mark', text: 'No buy history' };
	return undefined;
}

/** "09:41", from the stub's clock. */
export function clock(at: Date): string {
	return `${String(at.getHours()).padStart(2, '0')}:${String(at.getMinutes()).padStart(2, '0')}`;
}

/** The line under a record's name: whose, where, the account, and when it matures or unlocks. */
export function noteOf(h: StubHousehold, a: StubAsset, view: View): string {
	const joint = a.owners.length > 1;
	const parts: string[] = [];
	if (view === HOUSEHOLD) parts.push(joint ? 'Joint' : (h.member(a.owners[0]?.[0] ?? '')?.name ?? ''));
	else if (joint) parts.push(viewShare(h, view, a.owners));
	if (a.country === 'IN' || a.kind === 'property') parts.push(COUNTRY_WORD[a.country]);
	if (kindOf(a) === 'investments' && a.country === 'UK' && a.account) parts.push(a.account);
	if (a.unlocks_at !== undefined) parts.push(`unlocks at ${String(a.unlocks_at)}`);
	const xirr = xirrOf(a);
	if (xirr !== undefined) parts.push(`XIRR ${(xirr * 100).toFixed(1)}%`);
	if (a.matures) {
		const p = dayParts(a.matures);
		parts.push(maturesOf(a, h.today) === 'year' ? `matures ${dayLabel(a.matures)}` : `matures ${p.month} ${p.year}`);
	}
	const line = parts.filter(Boolean).join(' · ');
	if (line) return line;
	return view === h.me ? 'Yours' : `${h.member(view)?.name ?? ''}’s`;
}

function rowOf(h: StubHousehold, x: Held, view: View, head: DisplayCurrency, behind: boolean): ListRow {
	const chip = chipOf(h, x.a, behind);
	const beside = besideFig(x.value, x.a.ccy, head, h.rates);
	return {
		id: x.a.id,
		href: `/assets/${x.a.id}`,
		lead: leadOf(x.a.id, x.a.name),
		name: nameOf(x.a),
		note: noteOf(h, x.a, view),
		...(chip ? { chip } : {}),
		fig: fig(x.value, x.a.ccy),
		...(beside ? { alt: beside } : {}),
		...(x.a.matures
			? { when: x.a.matures, period: periodOf(x.a.matures, h.today).id }
			: kindOf(x.a) === 'deposits'
				? { period: NO_DAY.id }
				: {})
	};
}

/** The period a day falls in, seen from today: this month, then the quarters to the end of next year, then the year
 * after, then everything later; a quarter already begun starts at next month. */
export function periodOf(day: string, today: string): { id: string; label: string; short: string } {
	const [ty = 0, tm = 1] = today.split('-').map(Number);
	const [y = 0, m = 1] = day.split('-').map(Number);
	const month = (k: number) => dayParts(`2000-${String(k).padStart(2, '0')}-01`).month;
	if (y < ty || (y === ty && m <= tm)) {
		return {
			id: 'm0',
			label: `This month, ${MONTH_LONG[tm - 1] ?? ''} ${String(ty)}`,
			short: `${month(tm)} ${String(ty)}`
		};
	}
	if (y <= ty + 1) {
		const q = Math.floor((m - 1) / 3);
		const from = y === ty ? Math.max(q * 3 + 1, tm + 1) : q * 3 + 1;
		const to = q * 3 + 3;
		const span = from === to ? month(from) : `${month(from)} to ${month(to)}`;
		return { id: `q${String(y)}-${String(q + 1)}`, label: `${span} ${String(y)}`, short: `${span} ${String(y)}` };
	}
	if (y === ty + 2) return { id: `y${String(y)}`, label: String(y), short: String(y) };
	const later = `${String(ty + 3)} and later`;
	return { id: 'later', label: later, short: later };
}

/** One plain line for a kind, what needs a look first: a valuation overdue, a price with no buy history, what matures
 * this month; then what is plain about the rest: when they unlock, how many next year, how many in India. */
export function kindLine(h: StubHousehold, id: KindId, items: readonly Held[]): string {
	const n = items.length;
	const parts: string[] = [];
	const overdue = items.filter((x) => x.a.valuation_due !== undefined && x.a.valuation_due < h.today);
	const due = items.filter((x) => x.a.valuation_due !== undefined && x.a.valuation_due >= h.today);
	if (overdue.length === 1 && overdue[0]) parts.push(`${nameOf(overdue[0].a)}’s valuation is overdue`);
	else if (overdue.length > 1) parts.push(`${String(overdue.length)} valuations are overdue`);
	else if (due[0]) parts.push(`${nameOf(due[0].a)}’s valuation is due ${dayLabel(due[0].a.valuation_due ?? h.today)}`);
	const month = h.today.slice(0, 7);
	const thisMonth = items.filter((x) => x.a.matures !== undefined && x.a.matures.slice(0, 7) <= month).length;
	if (thisMonth > 0) parts.push(`${String(thisMonth)} ${thisMonth === 1 ? 'matures' : 'mature'} this month`);
	const next = String(Number(h.today.slice(0, 4)) + 1);
	const nextYear = items.filter((x) => x.a.matures?.startsWith(next)).length;
	if (nextYear > 0) parts.push(`${String(nextYear)} in ${next}`);
	const ages = [...new Set(items.flatMap((x) => (x.a.unlocks_at === undefined ? [] : [String(x.a.unlocks_at)])))];
	if (ages.length > 0)
		parts.push(ages.length === 1 && n > 1 ? `All unlock at ${ages[0] ?? ''}` : `Unlock at ${listWords(ages)}`);
	if (id === 'cash') parts.push('Ready today');
	const india = items.filter((x) => x.a.country === 'IN').length;
	if (india > 0 && india < n) parts.push(`${String(india)} in India`);
	else if (india > 0) parts.push(n === 1 ? 'In India' : 'All in India');
	const unpriced = items.filter((x) => x.a.xirr === null).length;
	if (unpriced > 0) parts.push(`${String(unpriced)} with no buy history`);
	return parts.slice(0, 2).join(' · ') || (n === 1 ? 'In the UK' : 'All in the UK');
}

/** The joint records a member holds, each at their share of it (MA-380: the real split, so a third reads as a third):
 * "the home is half theirs", "Flat, Tattvam is a third theirs and the Monzo pot half"; past three shares, a count. */
function jointWords(joint: readonly StubAsset[], view: View): string {
	const homes = joint.filter((a) => a.kind === 'property');
	const what = (a: StubAsset) =>
		a.kind === 'property' && homes.length === 1 ? 'the home' : a.kind === 'property' ? nameOf(a) : `the ${nameOf(a)}`;
	const byShare = new Map<string, StubAsset[]>();
	for (const a of joint) {
		const word = shareWord(a.owners.find(([id]) => id === view)?.[1] ?? 0);
		byShare.set(word, [...(byShare.get(word) ?? []), a]);
	}
	if (byShare.size > 3) return `${count(joint.length, 'joint record')}, each at its own share`;
	const said = [...byShare.entries()].map(([word, items], i) => {
		const names = items.length > 3 ? count(items.length, 'record') : listWords(items.map(what));
		const verb = items.length === 1 ? 'is' : 'are';
		return i === 0 ? `${names} ${verb} ${word} theirs` : `${names} ${word}`;
	});
	return listWords(said);
}

function groupsOf(
	h: StubHousehold,
	held: readonly Held[],
	total: number,
	view: View,
	head: DisplayCurrency,
	behind: boolean,
	allGbp: number
) {
	const kinds = KINDS.map((k) => ({ k, items: held.filter((x) => kindOf(x.a) === k.id) })).filter(
		(g) => g.items.length > 0
	);
	const totals = largestRemainder(
		kinds.map((g) => sum(g.items.map((x) => x.shown))),
		total
	);
	return kinds.map((g, i): ListGroup => {
		const items = [...g.items].sort((a, b) => b.gbp - a.gbp);
		const noun = KIND_NOUN[g.k.id];
		const kindTotal = totals[i] ?? 0;
		// The rest after the first rows, in the head's currency, so the shown rows and the rest add up to the kind's total.
		const restAfter = (shown: number): GroupRest | undefined => {
			const left = items.slice(shown);
			if (left.length === 0) return undefined;
			const firstPart = Math.round(sum(items.slice(0, shown).map((x) => x.shown)));
			return {
				label: `The other ${String(left.length)} ${left.length === 1 ? noun.one : noun.many}`,
				total: fig(Math.max(0, kindTotal - firstPart), head)
			};
		};
		const wide = restAfter(SHOW_WIDE);
		const narrow = restAfter(SHOW_NARROW);
		const share = pc(sum(items.map((x) => x.gbp)), allGbp);
		return {
			id: g.k.id,
			label: `${g.k.label} · ${String(items.length)}`,
			name: g.k.label,
			noun,
			tone: g.k.tone,
			total: fig(kindTotal, head),
			count: items.length,
			share,
			shareText: shareText(share),
			line: kindLine(h, g.k.id, items),
			rows: items.map((x) => rowOf(h, x, view, head, behind)),
			...(wide || narrow ? { rest: { ...(wide ? { wide } : {}), ...(narrow ? { narrow } : {}) } } : {}),
			...(narrow
				? { all: { label: `Show all ${String(items.length)} ${noun.many}`, href: `/assets/kind/${g.k.id}` } }
				: {})
		};
	});
}

/** The last period on Deposits' page of its own: a deposit with no maturity day recorded (MA-383, the owner, 10 Dec 2026:
 * "A last group, no date"), so the groups still add up to the kind. */
const NO_DAY = { id: 'none', label: 'No maturity day', short: 'No maturity day' } as const;

/** The periods one kind's records mature in, soonest first, each with its count and its total in the head's currency;
 * a deposit with no maturity day is in a last group of its own; the totals add up to the kind's. Absent when none of
 * them has a date. */
function periodsOf(h: StubHousehold, items: readonly Held[], total: number, head: DisplayCurrency): KindPeriod[] {
	const dated = items.filter((x) => x.a.matures !== undefined);
	if (dated.length === 0) return [];
	const undated = items.filter((x) => x.a.matures === undefined && kindOf(x.a) === 'deposits');
	const byId = new Map<string, { label: string; short: string; first: string; items: Held[] }>();
	for (const x of dated) {
		const day = x.a.matures ?? h.today;
		const p = periodOf(day, h.today);
		const at = byId.get(p.id) ?? { label: p.label, short: p.short, first: day, items: [] };
		at.items.push(x);
		if (day < at.first) at.first = day;
		byId.set(p.id, at);
	}
	const list = [...byId.entries()].sort((a, b) => a[1].first.localeCompare(b[1].first));
	if (undated.length > 0)
		list.push([NO_DAY.id, { label: NO_DAY.label, short: NO_DAY.short, first: '', items: undated }]);
	const totals = largestRemainder(
		list.map(([, p]) => sum(p.items.map((x) => x.shown))),
		total
	);
	return list.map(([id, p], i) => ({
		id,
		label: p.label,
		short: p.short,
		count: p.items.length,
		total: fig(totals[i] ?? 0, head),
		share: pc(totals[i] ?? 0, total)
	}));
}

/** Needs a look: a valuation overdue or due, the deposits maturing this month, a holding with no buy history. */
function lookOf(h: StubHousehold, held: readonly Held[], view: View): LookRow[] {
	const rows: LookRow[] = [];
	for (const x of held.filter((y) => y.a.valuation_due !== undefined)) {
		const day = x.a.valuation_due ?? h.today;
		rows.push({
			id: `look-${x.a.id}`,
			icon: 'clock',
			title: nameOf(x.a),
			note: `${day < h.today ? `Valuation overdue since ${dayLabel(day)}` : `Valuation due ${dayLabel(day)}`} · ${noteOf(h, x.a, view)}`,
			to: { record: x.a.id }
		});
	}
	const month = h.today.slice(0, 7);
	const maturing = held
		.filter((x) => x.a.matures?.slice(0, 7) === month && (x.a.matures ?? '') >= h.today)
		.sort((a, b) => (a.a.matures ?? '').localeCompare(b.a.matures ?? ''));
	if (maturing.length > 0) {
		rows.push({
			id: 'look-maturing',
			icon: 'calendar',
			title:
				maturing.length === 1
					? `${nameOf(maturing[0]?.a ?? { id: '', name: '' })} matures this month`
					: `${String(maturing.length)} deposits mature this month`,
			note: `${listWords(maturing.map((x) => `${nameOf(x.a).split(' · ').at(-1) ?? ''} ${dayLabel(x.a.matures ?? h.today)}`))} · MyPaisa asks on the day`,
			to: { kind: 'deposits' }
		});
	}
	for (const x of held.filter((y) => y.a.xirr === null)) {
		rows.push({
			id: `look-${x.a.id}`,
			icon: 'circle-question-mark',
			title: `${nameOf(x.a)} has no buy history`,
			note: 'Its gain cannot be worked out until it does',
			to: { record: x.a.id }
		});
	}
	return rows;
}

const KIND_LABEL: Record<KindId | 'all', string> = {
	all: 'All kinds',
	property: 'Property',
	pensions: 'Pensions',
	investments: 'Investments',
	deposits: 'Deposits',
	cash: 'Cash'
};
const MATURES_TITLE: Record<MaturesFilter, string> = {
	any: 'Any time',
	year: 'Within a year',
	five: '1 to 5 years',
	later: 'After 5 years',
	none: 'No date'
};
const MATURES_WORDS: Record<MaturesFilter, string> = {
	any: '',
	year: 'matures within a year',
	five: 'matures in 1 to 5 years',
	later: 'matures or unlocks after 5 years',
	none: 'nothing matures or unlocks'
};
const MATURES_BOTH: Record<MaturesFilter, string> = {
	any: '',
	year: 'maturing within a year',
	five: 'maturing in 1 to 5 years',
	later: 'maturing or unlocking after 5 years',
	none: 'with no maturity date'
};

function menus(h: StubHousehold, held: readonly Held[], f: AssetFilters): FilterMenu[] {
	const n = (test: (x: Held) => boolean) => held.filter(test).length;
	const ages = [...new Set(held.filter((x) => x.a.unlocks_at !== undefined).map((x) => x.a.unlocks_at))];
	const pensions = held.filter((x) => x.a.unlocks_at !== undefined).length;
	return [
		{
			id: 'kind',
			label: 'Kind',
			heading: 'Kind',
			value: f.kind,
			...(f.kind === 'all' ? {} : { valueLabel: KIND_LABEL[f.kind] }),
			options: [
				{ id: 'all', title: 'All kinds', count: held.length },
				...KINDS.map((k) => ({ id: k.id, title: k.label, count: n((x) => kindOf(x.a) === k.id) }))
			]
		},
		{
			id: 'country',
			label: 'Country',
			heading: 'Country',
			value: f.country,
			...(f.country === 'all' ? {} : { valueLabel: f.country === 'UK' ? 'UK' : 'India' }),
			options: [
				{ id: 'all', title: 'UK and India', count: held.length },
				{ id: 'UK', title: 'United Kingdom', sub: 'held in pounds', count: n((x) => x.a.country === 'UK') },
				{ id: 'IN', title: 'India', sub: 'held in rupees', count: n((x) => x.a.country === 'IN') }
			],
			footer: 'Where a record is held. Each is counted in its own currency; the totals are in the head’s.'
		},
		{
			id: 'matures',
			label: 'Matures',
			heading: 'Matures or unlocks',
			value: f.matures,
			...(f.matures === 'any' ? {} : { valueLabel: MATURES_TITLE[f.matures] }),
			options: [
				{ id: 'any', title: 'Any time', count: held.length },
				{
					id: 'year',
					title: 'Within a year',
					sub: `by ${dayLabel(yearsOn(h.today, 1), true)}`,
					count: n((x) => maturesOf(x.a, h.today) === 'year')
				},
				{
					id: 'five',
					title: '1 to 5 years',
					sub: `by ${dayLabel(yearsOn(h.today, 5), true)}`,
					count: n((x) => maturesOf(x.a, h.today) === 'five')
				},
				{
					id: 'later',
					title: 'After 5 years',
					sub:
						pensions > 0
							? `${pensions === 2 ? 'the two pensions' : count(pensions, 'pension')}, at ${ages.join(' and ')}`
							: 'nothing yet',
					count: n((x) => maturesOf(x.a, h.today) === 'later')
				},
				{
					id: 'none',
					title: 'No date',
					sub: 'nothing matures or unlocks',
					count: n((x) => maturesOf(x.a, h.today) === 'none')
				}
			],
			footer: MENU_MATURES_FOOT
		}
	];
}

const pc = (a: number, b: number) => (b === 0 ? 0 : a / b);

function heroParts(held: readonly Held[], total: number, head: DisplayCurrency, filtered: boolean): Stat[] {
	const of = (k: 'liquid' | 'fixed' | 'locked') => held.filter((x) => liquidityOf(x.a) === k);
	const liquid = Math.round(sum(of('liquid').map((x) => x.shown)));
	const fixed = Math.round(sum(of('fixed').map((x) => x.shown)));
	const n = (k: 'liquid' | 'fixed' | 'locked') => of(k).length;
	const filteredNote = (k: number) => (k === 0 ? 'none' : k === held.length ? `all ${String(k)}` : count(k, 'record'));
	const locked = of('locked');
	const homes = locked.filter((x) => x.a.kind === 'property').length;
	const pensions = locked.filter((x) => x.a.unlocks_at !== undefined).length;
	const lockedNote =
		[homes > 0 ? count(homes, 'home') : '', pensions > 0 ? count(pensions, 'pension') : '']
			.filter(Boolean)
			.join(', ') || count(locked.length, 'record');
	return [
		{
			id: 'liquid',
			label: 'Liquid now',
			fig: fig(liquid, head),
			note: filtered ? filteredNote(n('liquid')) : count(n('liquid'), 'record')
		},
		{
			id: 'fixed',
			label: 'Fixed term',
			fig: fig(fixed, head),
			note: filtered ? filteredNote(n('fixed')) : `${String(n('fixed'))} pay out at maturity`
		},
		{
			id: 'locked',
			label: 'Locked',
			fig: fig(total - liquid - fixed, head),
			note: filtered ? filteredNote(n('locked')) : lockedNote
		}
	];
}

function maturing(h: StubHousehold, held: readonly Held[], head: DisplayCurrency): DatedRow[] {
	const icon: Record<string, string> = {
		fixed_saver: 'piggy-bank',
		endowment: 'shield',
		ppf: 'landmark',
		fixed_deposit: 'landmark'
	};
	return held
		.filter((x) => x.a.matures)
		.sort((a, b) => (a.a.matures ?? '').localeCompare(b.a.matures ?? ''))
		.map(({ a }) => {
			const day = a.matures ?? h.today;
			const soon = maturesOf(a, h.today) === 'year';
			const who = h.member(a.owners[0]?.[0] ?? '')?.name ?? '';
			const base = { id: a.id, icon: icon[a.kind] ?? 'calendar', title: nameOf(a) };
			const when = soon ? dayLabel(day) : dayLabel(day, true);
			if (a.sum_assured !== undefined) {
				const premium =
					a.premium_year === undefined
						? ''
						: ` · premium ${formatMoney(String(a.premium_year), a.ccy, { whole: true })} a year`;
				return { ...base, note: `${when} · ${who}${premium}`, fig: fig(a.sum_assured, a.ccy), subText: 'sum assured' };
			}
			const atMaturity = atMaturityOf(a);
			if (atMaturity !== undefined) {
				const asks = soon ? 'MyPaisa asks then' : 'outcome still to be asked';
				const beside = besideFig(atMaturity, a.ccy, head, h.rates);
				return {
					...base,
					note: `${when} · ${who} · ${asks}`,
					fig: fig(atMaturity, a.ccy),
					...(beside ? { sub: beside } : { subText: 'at maturity' })
				};
			}
			const rate = a.rate === undefined ? '' : ` · ${String(Number((a.rate * 100).toFixed(2)))}%`;
			return { ...base, note: `${when} · ${who}${rate}`, fig: fig(a.value, a.ccy), subText: 'today' };
		});
}

function rateLine(h: StubHousehold, head: DisplayCurrency): string {
	return `${ratePair(head === 'GBP' ? 'INR' : head, h.rates)} (ECB, ${dayLabel(h.rates.day)})`;
}

function whose(
	h: StubHousehold,
	view: View,
	held: readonly Held[],
	total: number,
	head: DisplayCurrency,
	behind: boolean
): NonNullable<AssetsSummary['whose']> {
	const members: Split[] = [];
	if (view === HOUSEHOLD) {
		const raw = h.members.map((m) =>
			sum(h.assets.map((a) => inHead(valueOf(a, behind) * weight(a.owners, m.id), a.ccy, head, h.rates)))
		);
		const split = largestRemainder(raw, total);
		h.members.forEach((m, i) => {
			// "their", never a pronoun picked by a name (MA-380, Q9); a joint record at the member's own share of it.
			members.push({
				label: m.name,
				fig: fig(split[i] ?? 0, head),
				note: `${(pc(split[i] ?? 0, total) * 100).toFixed(1)}% · their own, and their share of each joint record`
			});
		});
	}
	const countries = (['UK', 'IN'] as const).map((c) => held.filter((x) => x.a.country === c));
	const places = largestRemainder(
		countries.map((xs) => sum(xs.map((x) => x.shown))),
		total
	);
	const inr = Math.round(sum((countries[1] ?? []).filter((x) => x.a.ccy === 'INR').map((x) => x.value)));
	const placeSplits: Split[] = (['United Kingdom', 'India'] as const).map((label, i) => ({
		label,
		fig: fig(places[i] ?? 0, head),
		note: `${(pc(places[i] ?? 0, total) * 100).toFixed(1)}% · ${count(countries[i]?.length ?? 0, 'record')}${
			i === 1 && head !== 'INR' && inr > 0 ? ` · ${formatMoney(String(inr), 'INR', { whole: true })}` : ''
		}`
	}));
	const joint = h.assets.filter((a) => a.owners.length > 1 && weight(a.owners, view) > 0);
	return {
		title: view === HOUSEHOLD ? 'Whose and where' : 'Where',
		members,
		places: placeSplits,
		...(view === HOUSEHOLD || joint.length === 0
			? {}
			: {
					foot: `A joint record counts at this member’s share: ${jointWords(joint, view)}. The household’s view shows them whole.`
				})
	};
}

function filterWords(f: AssetFilters): string {
	return [
		f.kind === 'all' ? '' : KIND_LABEL[f.kind],
		f.country === 'all' ? '' : COUNTRY_WORD[f.country],
		MATURES_WORDS[f.matures]
	]
		.filter(Boolean)
		.join(' · ');
}

function noMatch(f: AssetFilters): { line: string; text: string } {
	const said = [
		f.kind === 'all' ? '' : `Kind is ${KIND_LABEL[f.kind]}`,
		f.country === 'all' ? '' : `Country is ${f.country === 'UK' ? 'the UK' : 'India'}`,
		f.matures === 'any' ? '' : `Matures is ${MATURES_TITLE[f.matures]}`
	].filter(Boolean);
	const both = [
		f.kind === 'all' ? '' : KIND_LABEL[f.kind],
		f.country === 'all' ? '' : `held in ${f.country === 'UK' ? 'the UK' : 'India'}`,
		MATURES_BOTH[f.matures]
	].filter(Boolean);
	const line = both.length > 1 ? `No record is both ${listWords(both)}.` : `No record is ${both[0] ?? 'here'}.`;
	return { line, text: `${listWords(said)}. The filters only change the view; nothing here changes a record.` };
}

export function buildAssets(
	h: StubHousehold,
	view: View,
	head: DisplayCurrency,
	filters: AssetFilters = NO_FILTERS,
	behind = false
): AssetsPage {
	const known = knownView(h, view);
	const words = viewWords(h, known);
	const all = heldIn(h, known, head, behind);
	const allGbp = sum(all.map((x) => x.gbp));
	const total =
		known === HOUSEHOLD
			? totalIn(sum(all.map((x) => x.shown)), allGbp, head, h.rates)
			: memberTotal(h, known, head, behind);
	const filtered = filters.kind !== 'all' || filters.country !== 'all' || filters.matures !== 'any';
	const shown = filtered ? all.filter((x) => matches(x, filters, h.today)) : all;
	const shownTotal = filtered
		? totalIn(sum(shown.map((x) => x.shown)), sum(shown.map((x) => x.gbp)), head, h.rates)
		: total;
	const places = [...new Set(all.map((x) => x.a.country))];
	const where = places.length > 1 ? 'in the UK and India' : places[0] === 'IN' ? 'in India' : 'in the UK';
	const who = known === HOUSEHOLD ? '' : `${words.who} · `;
	const base = {
		head:
			all.length === 0
				? 'No assets yet · Illustrative figures'
				: `${who}${count(all.length, 'asset')} ${where} · Illustrative figures`,
		admin: isAdmin(h),
		adminName: adminName(h),
		filters,
		menus: menus(h, all, filters),
		currency: head
	};
	const rate = rateLine(h, head);
	const money = MONEY_WORDS[head].many;
	// The London-listed holdings a close behind while the price day's prices are late (`?records=behind`).
	const late = behind ? all.filter((x) => HOLDINGS[x.a.id]?.listed).map((x) => x.a) : [];

	let hero: AssetsSummary['hero'];
	if (filtered) {
		const ccys = [...new Set(shown.map((x) => x.a.ccy))];
		const one = ccys.length === 1 && ccys[0] !== head ? ccys[0] : undefined;
		const alt = one ? fig(sum(shown.map((x) => x.value)), one) : undefined;
		hero = {
			over: `Matching · ${String(shown.length)} of ${count(all.length, 'record')}`,
			aside: '',
			under: filterWords(filters),
			total: { amount: String(shownTotal), currency: head },
			...(alt ? { alt } : {}),
			line: one ? `Held in ${MONEY_WORDS[one].many}; the total is in ${money} at ${rate}` : `In ${money} at ${rate}`,
			parts: heroParts(shown, shownTotal, head, true)
		};
	} else {
		const share =
			known === HOUSEHOLD
				? ''
				: jointShare(
						h,
						known,
						all.map((x) => x.a)
					);
		const half = share ? ` Joint records at ${share}.` : '';
		hero = {
			over: known === HOUSEHOLD ? `${words.own} · Household` : words.own,
			aside: count(all.length, 'record'),
			total: fig(total, head),
			line: `UK and India, in ${money} at ${rate}${late.length > 0 ? `. ${staleWords(late).title}.` : half ? `.${half}` : ''}`,
			parts: heroParts(all, total, head, false)
		};
	}

	const kinds = KINDS.map((k) => ({ k, items: all.filter((x) => kindOf(x.a) === k.id) })).filter(
		(g) => g.items.length > 0
	);
	const kindTotals = largestRemainder(
		kinds.map((g) => sum(g.items.map((x) => x.shown))),
		total
	);
	const byKind: KindBar[] = kinds.map((g, i) => {
		const share = pc(sum(g.items.map((x) => x.gbp)), allGbp);
		return {
			id: g.k.id,
			label: g.k.label,
			tone: g.k.tone,
			fig: fig(kindTotals[i] ?? 0, head),
			share,
			shareText: shareText(share)
		};
	});

	const summary: AssetsSummary = filtered
		? {
				hero,
				maturing: { rows: maturing(h, shown, head), foot: FOOT_MATURES },
				foot: `Filters only change the view. Clear them to see all ${count(all.length, 'record')} again; nothing here changes a record.`
			}
		: {
				hero,
				...(behind && late.length > 0 ? { stale: staleWords(late) } : {}),
				byKind,
				maturing: { rows: maturing(h, all, head), foot: FOOT_MATURES },
				whose: whose(h, known, all, total, head, behind),
				look: lookOf(h, all, known)
			};

	return {
		...base,
		empty: all.length === 0,
		...(filtered ? { matching: `${String(shown.length)} of ${count(all.length, 'record')}` } : {}),
		...(filtered && shown.length === 0 ? { noMatch: noMatch(filters) } : {}),
		...(all.length > 0 && all.length <= FEW
			? {
					few: {
						title: `${NUMBER_WORDS[all.length] ?? String(all.length)} ${all.length === 1 ? 'record' : 'records'}, so no kinds to open`,
						text: `Up to ${String(FEW)} records the page lists them all, as here. From ${String(FEW + 1)} it opens on its kinds. New records are added in the chat.`
					}
				}
			: {}),
		...(filters.kind !== 'all' && shown.some((x) => x.a.matures !== undefined)
			? { periods: periodsOf(h, shown, shownTotal, head) }
			: {}),
		groups: groupsOf(h, shown, shownTotal, known, head, behind, allGbp),
		summary
	};
}

/** What the summary says of the prices a close behind (MA-380: the days are the scenes' clock's, the close before the
 * price day; the holdings are the household's own). */
function staleWords(late: readonly StubAsset[]): { title: string; text: string } {
	const n = late.length;
	const what = n === 1 ? 'One price is' : `${NUMBER_WORDS[n] ?? String(n)} prices are`;
	return {
		title: `${what} a close behind`,
		text: `${listWords(late.map(nameOf))} ${n === 1 ? 'is' : 'are'} valued at the ${dayLabel(BEHIND_DAY)} close: ${weekdayOf(PRICE_DAY)}’s London prices have not arrived. Every other price is the ${dayLabel(PRICE_DAY)} close. MyPaisa keeps asking its sources, and ${n === 1 ? 'it moves on its own' : 'these move on their own'} when the prices come.`
	};
}

/** A member's total, the same figure as their share in the household's Whose and where: the household's total split by
 * largest remainder, so the two members' views add up to it. */
function memberTotal(h: StubHousehold, view: View, head: DisplayCurrency, behind: boolean): number {
	const all = heldIn(h, HOUSEHOLD, head, behind);
	const total = totalIn(sum(all.map((x) => x.shown)), sum(all.map((x) => x.gbp)), head, h.rates);
	const raw = h.members.map((m) =>
		sum(h.assets.map((a) => inHead(valueOf(a, behind) * weight(a.owners, m.id), a.ccy, head, h.rates)))
	);
	const split = largestRemainder(raw, total);
	return split[h.members.findIndex((m) => m.id === view)] ?? 0;
}
