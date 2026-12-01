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
	type KindBar,
	type KindId,
	type ListGroup,
	type ListRow,
	type MaturesFilter,
	type RecChip,
	type Split,
	type Stat
} from '#lib/wealth/records.ts';
import { dayLabel, dayParts, shortDay } from './dates.ts';
import { kindOf, shareText } from './home-charts.ts';
import type { StubAsset, StubHousehold } from './household.ts';
import { MONEY_WORDS } from './rates.ts';
import {
	BEHIND_DAY,
	COUNTRY_WORD,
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

/** A kind shows its eight largest records and folds the rest under More (the board's "built at eight"). */
export const FOLD_AFTER = 8;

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

/** A holding's value at the close it is priced at: Friday's, or Thursday's while Friday's London prices are late. */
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
	else if (joint) parts.push(view === h.me ? 'Your half' : `${h.member(view)?.name ?? view}’s half`);
	if (a.country === 'IN' || a.kind === 'property') parts.push(COUNTRY_WORD[a.country]);
	if (kindOf(a) === 'investments' && a.country === 'UK' && a.account) parts.push(a.account);
	if (a.unlocks_at !== undefined) parts.push(`unlocks at ${String(a.unlocks_at)}`);
	if (typeof a.xirr === 'number') parts.push(`XIRR ${(a.xirr * 100).toFixed(1)}%`);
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
		...(beside ? { alt: beside } : {})
	};
}

function groupsOf(
	h: StubHousehold,
	held: readonly Held[],
	total: number,
	view: View,
	head: DisplayCurrency,
	behind: boolean,
	filters: AssetFilters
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
		const rest = items.slice(FOLD_AFTER);
		const group: ListGroup = {
			id: g.k.id,
			label: `${g.k.label} · ${String(items.length)}`,
			tone: g.k.tone,
			total: fig(totals[i] ?? 0, head),
			rows: items.map((x) => rowOf(h, x, view, head, behind))
		};
		// A kind opens by itself when the Kind filter is set to it, or when the filters leave eight or fewer.
		if (rest.length > 0 && filters.kind !== g.k.id && held.length > FOLD_AFTER) {
			group.fold = FOLD_AFTER;
			group.more = {
				label: `${String(rest.length)} more`,
				total: fig(Math.round(sum(rest.map((x) => x.shown))), head)
			};
		}
		return group;
	});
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
			if (a.at_maturity !== undefined) {
				const asks = soon ? 'MyPaisa asks then' : 'outcome still to be asked';
				const beside = besideFig(a.at_maturity, a.ccy, head, h.rates);
				return {
					...base,
					note: `${when} · ${who} · ${asks}`,
					fig: fig(a.at_maturity, a.ccy),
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
			const mine = h.member(m.id)?.name === 'Asha' ? 'her own' : 'his own';
			members.push({
				label: m.name,
				fig: fig(split[i] ?? 0, head),
				note: `${(pc(split[i] ?? 0, total) * 100).toFixed(1)}% · ${mine}, and half of each joint record`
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
	const homes = joint.filter((a) => a.kind === 'property').length;
	const others = joint.filter((a) => a.kind !== 'property').map((a) => `the ${nameOf(a)}`);
	const what = listWords([homes === 2 ? 'the two homes' : homes === 1 ? 'the home' : '', ...others].filter(Boolean));
	return {
		title: view === HOUSEHOLD ? 'Whose and where' : 'Where',
		members,
		places: placeSplits,
		...(view === HOUSEHOLD || joint.length === 0
			? {}
			: {
					foot: `A joint record counts at this member’s share: ${what} ${joint.length === 1 ? 'is' : 'are'} half each. The household’s view shows them whole.`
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
		const half = known === HOUSEHOLD ? '' : ` Joint records at ${words.half}.`;
		hero = {
			over: known === HOUSEHOLD ? `${words.own} · Household` : words.own,
			aside: count(all.length, 'record'),
			total: fig(total, head),
			line: `UK and India, in ${money} at ${rate}${behind ? '. Three prices are a close behind.' : half ? `.${half}` : ''}`,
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
				...(behind
					? {
							stale: {
								title: 'Three prices are a close behind',
								text: `NASDAQ 100 ETF, Robotics ETF and Silver ETC are valued at the ${dayLabel(BEHIND_DAY)} close: Friday’s London prices have not arrived. Every other price is the ${dayLabel(h.rates.day)} close. MyPaisa keeps asking its sources, and these move on their own when the prices come.`
							}
						}
					: {}),
				byKind,
				maturing: { rows: maturing(h, all, head), foot: FOOT_MATURES },
				whose: whose(h, known, all, total, head, behind)
			};

	return {
		...base,
		empty: all.length === 0,
		...(filtered ? { matching: `${String(shown.length)} of ${count(all.length, 'record')}` } : {}),
		...(filtered && shown.length === 0 ? { noMatch: noMatch(filters) } : {}),
		groups: groupsOf(h, shown, shownTotal, known, head, behind, filters),
		summary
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
