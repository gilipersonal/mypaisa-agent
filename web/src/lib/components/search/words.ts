/** What people call things (MA-502): the words that find a kind, a finer type and how a record stands, beside its own. The
 * api's word for a type is the key, so a new type is found by its plain name until it has words here. No framework. */
import type { KindId } from '#lib/wealth/records.ts';
import type { LiquidityId } from '#lib/wealth/tags.ts';
import type { AssetWhat, DebtPicWhat } from '#lib/wealth/what.ts';
import { wordsIn } from './letters.ts';
import type { FindOther, FindType } from './types.ts';

export type Called = Pick<FindType, 'name' | 'each' | 'one' | 'many' | 'words' | 'narrow' | 'weak' | 'nearby'>;

/** The five kinds; each is named by the api. */
export const KINDS: Record<KindId, Omit<Called, 'name' | 'each'>> = {
	property: {
		one: 'home',
		many: 'homes',
		words: ['property', 'house', 'home', 'real estate'],
		nearby: ['land', 'plot']
	},
	deposits: { one: 'deposit', many: 'deposits', words: ['deposit'], nearby: ['bond', 'certificate'] },
	pensions: { one: 'pension', many: 'pensions', words: ['pension', 'retirement'], nearby: ['annuity'] },
	investments: { one: 'investment', many: 'investments', words: ['investment'], nearby: ['crypto', 'gold'] },
	cash: { one: 'account', many: 'accounts', words: ['cash', 'bank account'], nearby: ['money'] }
};

/** The finer types of what is owned, on each island in the order of the words of `What`: the one order that says nothing
 * of what each is worth. */
export const ASSET_TYPES: Record<AssetWhat, Called> = {
	house: {
		name: 'Houses',
		each: 'House',
		one: 'house',
		many: 'houses',
		words: ['detached', 'terrace', 'semi']
	},
	flat: { name: 'Flats', each: 'Flat', one: 'flat', many: 'flats', words: ['apartment'] },
	villa: { name: 'Villas', each: 'Villa', one: 'villa', many: 'villas', words: ['bungalow'] },
	plot: { name: 'Land', each: 'Land', one: 'plot', many: 'plots', words: ['land', 'plot'] },
	building: {
		name: 'Being built',
		each: 'Being built',
		one: 'home being built',
		many: 'homes being built',
		words: ['building', 'construction']
	},
	workplace_pension: {
		name: 'Workplace pensions',
		each: 'Workplace pension',
		one: 'pension',
		many: 'pensions',
		words: ['work', 'employer', 'company']
	},
	sipp: {
		name: 'SIPPs',
		each: 'SIPP',
		one: 'pension',
		many: 'pensions',
		words: ['personal', 'self invested']
	},
	nps: { name: 'NPS', each: 'NPS', one: 'pension', many: 'pensions', words: ['national'] },
	share: { name: 'Shares', each: 'Share', one: 'holding', many: 'holdings', words: ['stock', 'equity'] },
	mutual_fund: { name: 'Mutual funds', each: 'Mutual fund', one: 'fund', many: 'funds', words: ['fund', 'sip'] },
	oeic: { name: 'UK funds', each: 'UK fund', one: 'fund', many: 'funds', words: ['fund', 'oeic', 'unit trust'] },
	etf: { name: 'ETFs', each: 'ETF', one: 'ETF', many: 'ETFs', words: ['tracker', 'exchange traded'] },
	commodity: {
		name: 'Metals',
		each: 'Metal',
		one: 'holding',
		many: 'holdings',
		words: ['metal', 'bullion', 'commodity']
	},
	investment_account: {
		name: 'Investment accounts',
		each: 'Investment account',
		one: 'account',
		many: 'accounts',
		words: ['brokerage']
	},
	fixed_deposit: {
		name: 'Fixed deposits',
		each: 'Fixed deposit',
		one: 'deposit',
		many: 'deposits',
		words: ['fd', 'td', 'term deposit']
	},
	fixed_saver: { name: 'Fixed savers', each: 'Fixed saver', one: 'saver', many: 'savers', words: ['fixed rate'] },
	mis: { name: 'Monthly income', each: 'Monthly income', one: 'scheme', many: 'schemes', words: ['mis', 'scheme'] },
	kvp: { name: 'KVP', each: 'KVP', one: 'certificate', many: 'certificates', words: ['kisan vikas patra'] },
	ppf: {
		name: 'PPF',
		each: 'PPF',
		one: 'account',
		many: 'accounts',
		words: ['provident', 'passbook'],
		weak: ['fund', 'public']
	},
	life_policy: {
		name: 'Life policies',
		each: 'Life policy',
		one: 'policy',
		many: 'policies',
		words: ['insurance', 'endowment']
	},
	ulip: { name: 'ULIPs', each: 'ULIP', one: 'policy', many: 'policies', words: ['insurance', 'unit linked'] },
	rent_deposit: {
		name: 'Rent deposits',
		each: 'Rent deposit',
		one: 'deposit',
		many: 'deposits',
		words: ['tenancy', 'rental']
	},
	savings_account: {
		name: 'Savings accounts',
		each: 'Savings account',
		one: 'account',
		many: 'accounts',
		words: ['saving', 'passbook']
	},
	cash: { name: 'Cash pots', each: 'Cash pot', one: 'pot', many: 'pots', words: ['pot', 'wallet'] }
};

/** What is owed, type by type, in the order the search offers them. */
export const DEBT_TYPES: Record<DebtPicWhat, Called> = {
	mortgage: {
		name: 'Mortgages',
		each: 'Mortgage',
		one: 'mortgage',
		many: 'mortgages',
		words: ['mortgage', 'house', 'property'],
		narrow: ['home']
	},
	home_loan: {
		name: 'Home loans',
		each: 'Home loan',
		one: 'home loan',
		many: 'home loans',
		words: ['home loan', 'house', 'property'],
		narrow: ['flat', 'emi']
	},
	home_loan_building: {
		name: 'Homes being built',
		each: 'Home being built',
		one: 'home loan',
		many: 'home loans',
		words: ['home loan', 'building', 'construction', 'house', 'property'],
		narrow: ['flat', 'emi']
	},
	car_loan: {
		name: 'Car loans',
		each: 'Car loan',
		one: 'car loan',
		many: 'car loans',
		words: ['car loan', 'vehicle', 'motor'],
		narrow: ['auto', 'van']
	},
	personal_loan: {
		name: 'Personal loans',
		each: 'Personal loan',
		one: 'personal loan',
		many: 'personal loans',
		words: ['personal loan']
	},
	bnpl: {
		name: 'Buy now, pay later',
		each: 'Buy now, pay later',
		one: 'plan',
		many: 'plans',
		words: ['buy now pay later', 'bnpl', 'instalment'],
		narrow: ['phone', 'klarna']
	},
	credit_card: { name: 'Cards', each: 'Credit card', one: 'card', many: 'cards', words: ['credit card'] },
	other_loan: { name: 'Other loans', each: 'Other loan', one: 'loan', many: 'loans', words: ['other loan'] }
};

/** How soon it is money, as one question with four answers: what can be sold any day is money now too. */
export const SOON: readonly { id: string; label: string; words: string; of: readonly LiquidityId[] }[] = [
	{ id: 'now', label: 'Liquid now', words: 'liquid now instant', of: ['liquid', 'marketable'] },
	{ id: 'sell', label: 'Can be sold', words: 'sell sold marketable', of: ['marketable'] },
	{ id: 'term', label: 'Fixed term', words: 'fixed term', of: ['fixed_term'] },
	{ id: 'lock', label: 'Locked', words: 'locked illiquid slow', of: ['locked_in', 'illiquid'] }
];

/** What a debt asks of whoever owes it. Debts is not told what became of a card's statement, or whether it ever had one, so
 * nothing is called paid: "paid in full" is only what a person may type for it. */
export const ASKS: readonly { id: string; label: string; words: string }[] = [
	{ id: 'pay', label: 'A payment each month', words: 'monthly payment' },
	{ id: 'clear', label: 'Nothing owed', words: 'nothing paid off full clear cleared' },
	{ id: 'open', label: 'No end date', words: 'open' }
];

const PLACES: Readonly<Record<string, { name: string; words: string }>> = {
	GB: { name: 'UK', words: 'britain british united kingdom' },
	IN: { name: 'India', words: 'indian' }
};
/** A country as its records' lines name it, and what else it is called. */
export const placeOf = (where = ''): { name: string; words: string } => PLACES[where] ?? { name: where, words: '' };

export const MONTHS = [
	'january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'
]; // prettier-ignore

/** What is not an asset may be a debt, and the other way about: the way there is offered, not guessed at. */
export const ON_DEBTS: FindOther = {
	words: ['mortgage', 'loan', 'debt', 'emi', 'owe', 'borrow', 'credit', 'card'],
	say: 'Loans and cards are on Debts.',
	go: 'Look on Debts',
	to: '/debts'
};
export const ON_ASSETS: FindOther = {
	words: ['deposit', 'pension', 'investment', 'fund', 'share', 'cash', 'saving', 'fd', 'asset', 'isa', 'ppf'],
	say: 'Deposits, pensions and the rest are on Assets.',
	go: 'Look on Assets',
	to: '/assets'
};

const wordsOf = (c: Omit<Called, 'name' | 'each'> & { name?: string; each?: string }): (string | undefined)[] => [
	c.name,
	c.each,
	c.one,
	c.many,
	...c.words,
	...(c.narrow ?? []),
	...(c.weak ?? []),
	...(c.nearby ?? [])
];
/** Every word written above, whichever page it is for and whether or not such a thing is on record: a word of these is
 * spelt right, so it is never a slip of another. */
export const KNOWN: readonly string[] = [
	...new Set(
		wordsIn(
			[
				...[KINDS, ASSET_TYPES, DEBT_TYPES].flatMap((all) => Object.values(all).flatMap(wordsOf)),
				...SOON.flatMap((s) => [s.label, s.words]),
				...ASKS.flatMap((a) => [a.label, a.words]),
				...Object.values(PLACES).flatMap((p) => [p.name, p.words]),
				...MONTHS,
				...ON_DEBTS.words,
				...ON_ASSETS.words
			].join(' ')
		)
	)
];
