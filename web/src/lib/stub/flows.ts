/** What the guided flows ask about, from the stub household (MA-39; board Web v4 · Guided flows 1a): the holdings money
 * is logged against, with the short list first; the records whose value is updated by hand, what is due first; and the
 * sums a Confirm shows, as the engine would work them out from the figure set. Balanced's NAV of 18.57 is ARCHITECTURE
 * §8.2's (the figure set holds no units for Balanced), as MA-156's round used it; every other figure is the set's own. A
 * stand-in for the engine and the registry; each phase's backend story replaces what reads this. */
import { formatMoney, type Currency } from '#lib/formatting/money.ts';
import { dayLabel } from './dates.ts';
import type { StubAsset, StubHousehold } from './household.ts';
import { HOUSEHOLD, totals } from './sums.ts';

/** A holding money is logged against, with the words the board writes for it. */
export interface FlowHolding {
	id: string;
	/** On its chip, and in a fold: "Balanced". */
	short: string;
	/** In a Confirm's title: "Balanced", or the whole name when that is what the board writes. */
	named: string;
	/** The before → after row's label: "Balanced", "Parag Parikh". */
	row: string;
	/** Under its name in the long list: "Arun · ISA at Monzo". */
	note: string;
	/** After its name on the Holding row: "Arun’s ISA". */
	where: string;
	/** The price units are worked out at, its words on the Units row, and its source in the Technical fold. */
	price?: { value: number; words: string; source: string };
	/** Whose contract note brings the exact units. */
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
		note: 'Arun · ISA at Monzo',
		where: 'Arun’s ISA',
		price: { value: 18.57, words: 'Friday’s NAV of 18.57', source: '18.57 · Fri 23 Oct close · registry ✓' },
		broker: 'Monzo',
		alias: /\bbalanced\b/i
	},
	{
		id: 'nasdaq',
		short: 'NASDAQ 100 ETF',
		named: 'NASDAQ 100 ETF',
		row: 'NASDAQ 100 ETF',
		note: 'Asha · ISA',
		where: 'Asha’s ISA',
		alias: /\bnasdaq\b/i
	},
	{
		id: 'ppfas',
		short: 'Parag Parikh Flexi Cap',
		named: 'Parag Parikh Flexi Cap · Direct Growth',
		row: 'Parag Parikh',
		note: 'Asha · MF folio at CAMS',
		where: 'Asha’s MF folio at CAMS',
		price: { value: 87.3, words: 'NAV 87.30', source: '87.30 · Fri 23 Oct · registry ✓' },
		alias: /\bparag\b|\bflexi ?cap\b/i
	},
	{
		id: 'robotics',
		short: 'Robotics ETF',
		named: 'Robotics ETF',
		row: 'Robotics ETF',
		note: 'Arun · GIA',
		where: 'Arun’s GIA',
		alias: /\brobotics\b/i
	},
	{
		id: 'silver',
		short: 'Silver ETC',
		named: 'Silver ETC',
		row: 'Silver ETC',
		note: 'Arun · GIA',
		where: 'Arun’s GIA',
		alias: /\bsilver\b/i
	},
	{
		id: 'infosys',
		short: 'Infosys',
		named: 'Infosys',
		row: 'Infosys',
		note: 'Arun · Demat at Zerodha',
		where: 'Arun’s Demat at Zerodha',
		price: { value: 1480.5, words: '₹1,480.50 a share', source: '1,480.50 · Fri 23 Oct close · registry ✓' },
		alias: /\binfosys\b/i
	}
];

/** "Your three most used come first." */
export const SHORT_LIST = 3;

/** A record whose value is updated by hand, with the words the long list writes under it. Due ones come first. */
export interface FlowValued {
	id: string;
	note: string;
	alias: RegExp;
}

export const VALUED: readonly FlowValued[] = [
	{ id: 'home', note: 'Arun and Asha · due Fri 30 Oct', alias: /\bhome\b|\breading\b/i },
	{ id: 'pune', note: 'Arun and Asha · overdue since 15 Jul', alias: /\bpune\b|\bflat\b/i },
	{ id: 'pension_arun', note: 'Arun · valued 30 Sep', alias: /\baviva\b|\bpension\b/i },
	{ id: 'sipp_asha', note: 'Asha · valued 30 Sep', alias: /\bsipp\b|\bvanguard\b/i },
	{ id: 'lic', note: 'Asha · surrender value', alias: /\blic\b|\bjeevan\b/i },
	{ id: 'pot', note: 'Arun and Asha · cash', alias: /\bpot\b/i },
	{ id: 'nre', note: 'Arun · cash', alias: /\bnre\b|\bhdfc\b/i }
];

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

/** The household's net worth in pounds, now and with one record's value changed or one record added. */
export function netWorths(h: StubHousehold, change: StubAsset): { before: number; after: number } {
	const before = totals(h, HOUSEHOLD).net;
	const assets = [...h.assets.filter((a) => a.id !== change.id), change];
	// `totals` reads only the records, the rates and the members: the household as it would be after the change.
	const after = totals(
		{ assets, debts: h.debts, rates: h.rates, members: h.members } as unknown as StubHousehold,
		HOUSEHOLD
	).net;
	return { before, after };
}

/** Who owns a record, as a list writes it: "Arun", "Asha", or "Arun and Asha". */
export function ownersOf(h: StubHousehold, asset: Pick<StubAsset, 'owners'>): string {
	return asset.owners.map(([id]) => h.member(id)?.name ?? id).join(' and ');
}

/** The household's calendar day `offset` days from its today, as an ISO date. */
export function dayFrom(h: StubHousehold, offset: number): string {
	const [y = 0, m = 1, d = 1] = h.today.split('-').map(Number);
	return new Date(Date.UTC(y, m - 1, d + offset)).toISOString().slice(0, 10);
}

/** "Today, Mon 26 Oct", "Yesterday, Sun 25 Oct", or "Thu 22 Oct". */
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
