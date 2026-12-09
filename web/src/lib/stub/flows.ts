/** What the guided flows ask about, from the stub household (MA-39; board Web v4 · Guided flows 1a): the holdings money
 * is logged against, with the short list first; the records whose value is updated by hand, what is due first; and the
 * sums a Confirm shows, as the engine would work them out from the figure set. Every word about a record is worded from
 * the household (MA-380): whose it is from its owners, where it is held from its account, its price from the record or
 * the day's prices at the scenes' close, and what is due from its own dates. Balanced's NAV is the day's prices' own
 * (`./record-parts.ts`), as MA-156's round used it. A stand-in for the engine and the registry; each phase's backend
 * story replaces what reads this. */
import { formatMoney, type Currency } from '#lib/formatting/money.ts';
import { dayLabel, dayParts, shortDay } from './dates.ts';
import type { StubAsset, StubHousehold } from './household.ts';
import { HOLDINGS as PRICED, listWords } from './record-parts.ts';
import { HOUSEHOLD, totals, type Totals } from './sums.ts';

/** How a holding's price is written: a fund's NAV at the close, a folio's NAV, or a share's price at the close. */
export type PriceWords = 'fund' | 'nav' | 'share';

/** A holding money is logged against, with the words the board writes for it. */
export interface FlowHolding {
	id: string;
	/** On its chip, and in a fold: "Balanced". */
	short: string;
	/** In a Confirm's title: "Balanced", or the whole name when that is what the board writes. */
	named: string;
	/** The before → after row's label: "Balanced", "Parag Parikh". */
	row: string;
	/** How its price is written, when units are worked out from one (`holdingPrice`). */
	price?: PriceWords;
	/** Whose contract note brings the exact units; the Holding row then names only the wrapper: "Akash’s ISA". */
	broker?: string;
	/** What the member may call it. */
	alias: RegExp;
}

export const HOLDINGS: readonly FlowHolding[] = [
	{
		id: 'balanced',
		short: 'Balanced',
		named: 'Balanced',
		row: 'Balanced',
		price: 'fund',
		broker: 'Monzo',
		alias: /\bbalanced\b/i
	},
	{ id: 'nasdaq', short: 'NASDAQ 100 ETF', named: 'NASDAQ 100 ETF', row: 'NASDAQ 100 ETF', alias: /\bnasdaq\b/i },
	{
		id: 'ppfas',
		short: 'Parag Parikh Flexi Cap',
		named: 'Parag Parikh Flexi Cap · Direct Growth',
		row: 'Parag Parikh',
		price: 'nav',
		alias: /\bparag\b|\bflexi ?cap\b/i
	},
	{ id: 'robotics', short: 'Robotics ETF', named: 'Robotics ETF', row: 'Robotics ETF', alias: /\brobotics\b/i },
	{ id: 'silver', short: 'Silver ETC', named: 'Silver ETC', row: 'Silver ETC', alias: /\bsilver\b/i },
	{ id: 'infosys', short: 'Infosys', named: 'Infosys', row: 'Infosys', price: 'share', alias: /\binfosys\b/i }
];

/** "Your three most used come first." */
export const SHORT_LIST = 3;

/** A record whose value is updated by hand. Due ones come first. */
export interface FlowValued {
	id: string;
	alias: RegExp;
}

export const VALUED: readonly FlowValued[] = [
	{ id: 'home', alias: /\bhome\b|\breading\b/i },
	{ id: 'pune', alias: /\bpune\b|\bflat\b/i },
	{ id: 'pension_arun', alias: /\baviva\b|\bpension\b/i },
	{ id: 'sipp_asha', alias: /\bsipp\b|\bvanguard\b/i },
	{ id: 'lic', alias: /\blic\b|\bjeevan\b/i },
	{ id: 'pot', alias: /\bpot\b/i },
	{ id: 'nre', alias: /\bnre\b|\bhdfc\b/i }
];

const WEEKDAY: Readonly<Record<string, string>> = {
	Mon: 'Monday',
	Tue: 'Tuesday',
	Wed: 'Wednesday',
	Thu: 'Thursday',
	Fri: 'Friday',
	Sat: 'Saturday',
	Sun: 'Sunday'
};

/** Where a record is held, as the long list writes it: "ISA at Monzo", "MF folio at CAMS", "GIA". */
function heldAt(a: Pick<StubAsset, 'account'>): string {
	return (a.account ?? '').replace(' · ', ' at ');
}

/** Under a holding's name in the long list: "Akash · ISA at Monzo". */
export function holdingNote(h: StubHousehold, a: StubAsset): string {
	return [ownersOf(h, a), heldAt(a)].filter(Boolean).join(' · ');
}

/** After a holding's name on the Holding row: "Akash’s Demat at Zerodha", or only the wrapper, "Akash’s ISA", where
 * the broker is named on the card already. */
export function holdingWhere(h: StubHousehold, a: StubAsset, x?: FlowHolding): string {
	const at = x?.broker ? (a.account ?? '').split(' · ')[0] : heldAt(a);
	return `${ownersOf(h, a)}’s ${at ?? ''}`.trim();
}

/** The price units are worked out at, its words on the Units row, and its source in the Technical fold, at the scenes'
 * close: "Tuesday’s NAV of 18.57", "18.57 · Tue 1 Dec close · registry ✓". */
export function holdingPrice(
	h: StubHousehold,
	x: FlowHolding,
	a: StubAsset
): { value: number; words: string; source: string; dated: string } | undefined {
	const value = a.nav ?? a.price ?? PRICED[a.id]?.price;
	if (!x.price || value === undefined) return undefined;
	const at = h.scenes.clock.prices_as_of;
	const day = dayLabel(at);
	const shown = formatMoney(value.toFixed(2), a.ccy).replace(/^[^\d]+/, '');
	// `dated`: the source with no figure, for the Technical fold with privacy on (MA-372, h1 board 4)
	const dated = x.price === 'nav' ? `${day} · registry ✓` : `${day} close · registry ✓`;
	if (x.price === 'fund')
		return {
			value,
			words: `${WEEKDAY[dayParts(at).weekday] ?? ''}’s NAV of ${shown}`,
			source: `${shown} · ${dated}`,
			dated
		};
	if (x.price === 'nav') return { value, words: `NAV ${shown}`, source: `${shown} · ${dated}`, dated };
	return {
		value,
		words: `${formatMoney(value.toFixed(2), a.ccy)} a share`,
		source: `${shown} · ${dated}`,
		dated
	};
}

/** Under a valued record's name in the long list: whose, then when it is due, when it was valued, or what it is:
 * "Akash and Mashu · due Sun 6 Dec", "… · overdue since 15 Jul", "Akash · valued 30 Sep", "Mashu · surrender value". */
export function valuedNote(h: StubHousehold, a: StubAsset): string {
	const due = a.valuation_due;
	const what = due
		? due >= h.today
			? `due ${dayLabel(due)}`
			: `overdue since ${shortDay(due)}`
		: a.valued
			? `valued ${shortDay(a.valued)}`
			: (a.value_note ?? (a.kind === 'cash' || a.kind === 'savings_account' ? 'cash' : ''));
	return [ownersOf(h, a), what].filter(Boolean).join(' · ');
}

/** "What’s due comes first." */
export const DUE_FIRST = 2;

export function holdingOf(id: string): FlowHolding | undefined {
	return HOLDINGS.find((x) => x.id === id);
}

/** The holding a member's words name, if exactly one fits. */
export function holdingNamed(words: string): FlowHolding | undefined {
	const hits = HOLDINGS.filter((x) => x.alias.test(words));
	return hits.length === 1 ? hits[0] : undefined;
}

/** The valued record a member's words name, if exactly one fits. */
export function valuedNamed(h: StubHousehold, words: string): StubAsset | undefined {
	const exact = h.assets.find((a) => a.name.toLowerCase() === words.trim().toLowerCase());
	if (exact) return exact;
	const hits = VALUED.filter((v) => v.alias.test(words));
	return hits.length === 1 ? h.assets.find((a) => a.id === hits[0]?.id) : undefined;
}

/** An amount as the boards write it: whole when it is whole, else to the penny or paisa. */
export function money(amount: number, ccy: Currency): string {
	const whole = Number.isInteger(amount);
	return formatMoney(whole ? String(amount) : amount.toFixed(2), ccy, { whole });
}

/** Rounded half away from zero to `places`, as a sum is written. */
export function rounded(value: number, places: number): number {
	const f = 10 ** places;
	return Math.sign(value) * (Math.round(Math.abs(value) * f + 1e-9) / f);
}

/** The household's totals with its assets as given: `totals` reads only the records, the rates and the members. */
function totalsWith(h: StubHousehold, assets: readonly StubAsset[]): Totals {
	return totals({ assets, debts: h.debts, rates: h.rates, members: h.members } as unknown as StubHousehold, HOUSEHOLD);
}

/** The household's net worth in pounds, now and with one record's value changed or one record added. */
export function netWorths(h: StubHousehold, change: StubAsset): { before: number; after: number } {
	const before = totals(h, HOUSEHOLD).net;
	const after = totalsWith(h, [...h.assets.filter((a) => a.id !== change.id), change]).net;
	return { before, after };
}

/** The household's totals in pounds as they were before one record was added: without it. */
export function totalsWithout(h: StubHousehold, id: string): Totals {
	return totalsWith(
		h,
		h.assets.filter((a) => a.id !== id)
	);
}

/** Who owns a record, as a list writes it: a member's name, or every owner's: "Akash and Mashu". */
export function ownersOf(h: StubHousehold, asset: Pick<StubAsset, 'owners'>): string {
	return listWords(asset.owners.map(([id]) => h.member(id)?.name ?? id));
}

/** The household's calendar day `offset` days from its today, as an ISO date. */
export function dayFrom(h: StubHousehold, offset: number): string {
	const [y = 0, m = 1, d = 1] = h.today.split('-').map(Number);
	return new Date(Date.UTC(y, m - 1, d + offset)).toISOString().slice(0, 10);
}

/** "Today, Wed 2 Dec", "Yesterday, Tue 1 Dec", or "Fri 27 Nov". */
export function whenLabel(h: StubHousehold, iso: string): string {
	if (iso === h.today) return `Today, ${dayLabel(iso)}`;
	if (iso === dayFrom(h, -1)) return `Yesterday, ${dayLabel(iso)}`;
	return dayLabel(iso);
}

/** A record valued by hand is valued again six months on (the set values property every six months). */
export function nextValuation(h: StubHousehold): string {
	const [y = 0, m = 1, d = 1] = h.today.split('-').map(Number);
	return new Date(Date.UTC(y, m - 1 + 6, d)).toISOString().slice(0, 10);
}

/** `?flow=resumed`, `?flow=expired` or `?flow=expired-confirm` opens the chat on that board's moment (boards 7 and 8). */
export type FlowScenario = 'resumed' | 'expired' | 'expired-confirm';

export function flowScenarioOf(search: string): FlowScenario | undefined {
	const v = new URLSearchParams(search).get('flow');
	return v === 'resumed' || v === 'expired' || v === 'expired-confirm' ? v : undefined;
}
