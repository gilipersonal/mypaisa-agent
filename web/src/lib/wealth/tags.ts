/** A record's two tags (MA-491, option 2a, picked 27 Dec 2026): whether it can be moved, and how soon it is money. The
 * backend says which; the words and what they mean are here, as the kinds' names are. No framework, no Intl. */
import type { Fig } from './overview.ts';

export type NatureId = 'immovable' | 'movable';
export type LiquidityId = 'liquid' | 'marketable' | 'fixed_term' | 'locked_in' | 'illiquid';
export type TagId = NatureId | LiquidityId;

export interface Tags {
	nature: NatureId;
	liquidity: LiquidityId;
	/** After the second word: "14 Apr 2027", "until 57", "matured", "no date". */
	when?: string;
	/** That in a sentence for this record: "Pays on Wed 14 Apr 2027." */
	says?: string;
}

/** How many records on the page carry a word, and what they add up to. */
export interface TagTotal {
	id: TagId;
	count: number;
	total: Fig;
}

/** A kind's part by how soon it is money, `share` of the kind's own total. */
export interface TagPart {
	id: LiquidityId;
	count: number;
	fig: Fig;
	share: number;
}

export interface TagWord {
	word: string;
	means: string;
	/** The total on the card at the top of Assets that a record with this tag counts in. */
	total?: 'Liquid now' | 'Fixed term' | 'Locked';
}

export const TAG_WORDS: Record<TagId, TagWord> = {
	immovable: {
		word: 'Immovable',
		means: 'Land, or a building fixed to it. It cannot be moved, only sold where it stands.'
	},
	movable: {
		word: 'Movable',
		means: 'Everything that is not land or a building: money, deposits, shares, funds, policies and pensions.'
	},
	liquid: { word: 'Liquid', means: 'Cash now. You can spend it today.', total: 'Liquid now' },
	marketable: {
		word: 'Marketable',
		means: 'Sold on a market, and cash in a few days, at that day’s price.',
		total: 'Liquid now'
	},
	fixed_term: {
		word: 'Fixed term',
		means: 'Pays on a date already agreed. Taking it early usually costs some of the interest.',
		total: 'Fixed term'
	},
	locked_in: { word: 'Locked in', means: 'Cannot be taken before a date or an age.', total: 'Locked' },
	illiquid: { word: 'Illiquid', means: 'No date. It has to be sold, which can take months.', total: 'Locked' }
};

export const NATURES: readonly NatureId[] = ['immovable', 'movable'];
export const LIQUIDITIES: readonly LiquidityId[] = ['liquid', 'marketable', 'fixed_term', 'locked_in', 'illiquid'];
