/** What the Assets and Debts builders share (MA-217, MA-214): each record's name and words as the board writes them, an
 * amount in the head's currency, and the holdings' prices. The prices are `docs/design/figures/prices-v5.json`'s own
 * (units, price, the Fri 23 Oct close and Friday's move), copied here; the household's values are the figure set's. */
import type { Rates } from '#lib/formatting/fx.ts';
import type { Fig } from '#lib/wealth/overview.ts';
import type { DisplayCurrency } from '#lib/wealth/overview.ts';
import type { RecordCurrency, Share, StubAsset, StubDebt, StubHousehold } from './household.ts';
import { inCurrency } from './rates.ts';
import { HOUSEHOLD, toGbp, type View } from './sums.ts';

/** The holdings priced each day (prices-v5.json): their full names, units, the Fri 23 Oct close and Friday's move in
 * pounds, so the Thu 22 Oct close is the value less the move. Only the London-listed three can be a close behind. */
export const HOLDINGS: Readonly<
	Record<
		string,
		{ full: string; units: number; price: number; move: number; listed: boolean; word: 'units' | 'shares' }
	>
> = {
	balanced: {
		full: 'BlackRock MyMap 5 Select ESG',
		units: 1234.518,
		price: 18.57,
		move: -2.29,
		listed: false,
		word: 'units'
	},
	nasdaq: {
		full: 'iShares NASDAQ 100 UCITS ETF',
		units: 0.4983,
		price: 1027.4,
		move: 4.61,
		listed: true,
		word: 'shares'
	},
	robotics: {
		full: 'iShares Automation & Robotics UCITS ETF',
		units: 24.0506,
		price: 12.64,
		move: -6.52,
		listed: true,
		word: 'shares'
	},
	silver: {
		full: 'iShares Physical Silver ETC',
		units: 6.0006,
		price: 31.33,
		move: -2.67,
		listed: true,
		word: 'shares'
	}
};

export const PRICE_DAY = '2026-10-23';
export const BEHIND_DAY = '2026-10-22';

/** The two letters a record goes by until it has an icon (MA-241), as the board writes them. */
const LEADS: Record<string, string> = {
	home: 'HM',
	pune: 'FP',
	pension_arun: 'AV',
	sipp_asha: 'VG',
	balanced: 'BA',
	ppfas: 'PP',
	infosys: 'IF',
	nasdaq: 'NQ',
	robotics: 'RB',
	silver: 'AG',
	saver: 'FS',
	ppf: 'PF',
	sbi_fd: 'FD',
	lic: 'LC',
	monzo_savings: 'MS',
	nre: 'NR',
	pot: 'MP',
	mortgage: 'MG',
	hdfc: 'HD',
	car: 'CL',
	card: 'BC'
};

/** A record's name on the page, where the figure set's carries more than the list shows. */
const SHOWN_NAME: Record<string, string> = {
	ppfas: 'Parag Parikh Flexi Cap',
	hdfc: 'Home loan · HDFC'
};

/** What a kind is called at the head of a record's sheet. */
export const KIND_WORD: Readonly<Record<string, string>> = {
	oeic: 'Fund',
	etf: 'ETF',
	commodity_etc: 'ETC',
	cash: 'Cash pot',
	property: 'Property',
	fixed_saver: 'Fixed-rate saver',
	workplace_pension: 'Workplace pension',
	sipp: 'SIPP',
	fixed_deposit: 'Fixed deposit',
	ppf: 'PPF',
	endowment: 'Endowment policy',
	mutual_fund: 'Mutual fund',
	share: 'Share',
	savings_account: 'Savings account',
	current_account: 'Current account',
	mortgage: 'Mortgage',
	home_loan: 'Home loan',
	car_loan: 'Car loan',
	credit_card: 'Credit card',
	// MA-378: household-v5's kinds.
	mis: 'Monthly income scheme',
	kvp: 'Kisan Vikas Patra',
	nps: 'National Pension System',
	ulip: 'ULIP',
	property_under_construction: 'Flat being built',
	rent_deposit: 'Tenancy deposit',
	bnpl: 'Buy now, pay later',
	personal_loan: 'Personal loan'
};

export const COUNTRY_WORD = { UK: 'UK', IN: 'India' } as const;

export function leadOf(id: string, name: string): string {
	return (
		LEADS[id] ??
		name
			.replace(/[^A-Za-z]/g, '')
			.slice(0, 2)
			.toUpperCase()
	);
}

export function nameOf(r: { id: string; name: string }): string {
	return SHOWN_NAME[r.id] ?? r.name;
}

export function kindWord(kind: string): string {
	return KIND_WORD[kind] ?? kind.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());
}

/** "Arun’s", "Arun and Asha, half each", "Your half". */
export function whoseWords(h: StubHousehold, owners: readonly Share[]): string {
	if (owners.length > 1) {
		const names = owners.map(([id]) => h.member(id)?.name ?? id).join(' and ');
		return owners.every(([, pc]) => pc === 50) ? `${names}, half each` : names;
	}
	return `${h.member(owners[0]?.[0] ?? '')?.name ?? 'Someone'}’s`;
}

export const whole = (n: number): string => String(Math.round(n));

export function fig(n: number, currency: RecordCurrency, pre?: string, post?: string): Fig {
	return { amount: whole(n), currency, ...(pre ? { pre } : {}), ...(post ? { post } : {}) };
}

/** An amount with its pence or paise, as a price or a NAV is written. */
export function exact(n: number, currency: RecordCurrency, pre?: string): Fig {
	return { amount: n.toFixed(2), currency, ...(pre ? { pre } : {}) };
}

/** An amount of a record's own currency in the head's: as it is, in pounds or rupees through the pound, never rounded
 * here (each total is rounded once, by whoever adds them up). */
export function inHead(value: number, ccy: RecordCurrency, head: DisplayCurrency, rates: Rates): number {
	if (ccy === head) return value;
	return toGbp(value, ccy, rates) * Number(rates.perPound[head]);
}

/** A total in the head's currency: in pounds and rupees the sum of what each record is in it, rounded once; in
 * dollars and euros the pound total converted, as Home's are (MA-213). */
export function totalIn(raw: number, gbp: number, head: DisplayCurrency, rates: Rates): number {
	return head === 'GBP' || head === 'INR' ? Math.round(raw) : inCurrency(Math.round(gbp), 'GBP', head, rates);
}

/** The figure beside a record's own: the head's currency, when it is not the record's. */
export function besideFig(value: number, ccy: RecordCurrency, head: DisplayCurrency, rates: Rates): Fig | undefined {
	return ccy === head ? undefined : fig(inHead(value, ccy, head, rates), head);
}

/** A number with its thousands grouped and its decimals as written: 6437.512 is "6,437.512". */
export function grouped(n: number): string {
	const [whole = '0', frac] = String(n).split('.');
	const g = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
	return frac ? `${g}.${frac}` : g;
}

/** "1 record", "3 records". */
export const count = (n: number, one: string, many = `${one}s`): string => `${String(n)} ${n === 1 ? one : many}`;

/** "A", "A and B", "A, B and C". */
export function listWords(items: readonly string[]): string {
	if (items.length <= 1) return items[0] ?? '';
	return `${items.slice(0, -1).join(', ')} and ${items.at(-1) ?? ''}`;
}

/** Whose view it is in words: the household's, mine or a member's. */
export function viewWords(h: StubHousehold, view: View) {
	if (view === HOUSEHOLD) return { who: 'Household', own: 'What we own', owe: 'What we owe', half: '' };
	if (view === h.me) return { who: 'Me', own: 'What I own', owe: 'What I owe', half: 'your half' };
	const name = h.member(view)?.name ?? view;
	const her = name === 'Asha' ? 'her' : 'their';
	return { who: name, own: `What ${name} owns`, owe: `What ${name} owes`, half: `${her} half` };
}

/** The view this household knows: a member's id it does not know is answered for the household. */
export function knownView(h: StubHousehold, view: View): View {
	return view === HOUSEHOLD || h.member(view) !== undefined ? view : HOUSEHOLD;
}

/** The admin a member who is not one is pointed to. */
export function adminName(h: StubHousehold): string {
	return h.members.find((m) => m.admin)?.name ?? 'An admin';
}

export function isAdmin(h: StubHousehold): boolean {
	return h.member(h.me)?.admin ?? false;
}

/** What a member who is not an admin is told on a record's sheet in place of the pencils (MA-201): who can. */
export function lockLine(h: StubHousehold): string {
	const admins = h.members.filter((m) => m.admin).map((m) => m.name);
	const who = admins.length === 1 ? `${admins[0] ?? ''} is one` : `${admins.join(' and ')} are`;
	return `Only an admin corrects a figure; ${who}. Ask about any figure in the chat.`;
}

export type AnyRecord = StubAsset | StubDebt;
