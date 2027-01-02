/** Which colour each type of record wears (MA-503): its kind's, so that a list, an island and a page agree; and what is
 * drawn for a word this build does not know, which an api newer than the page may send: the plain picture of its kind. */
import type { AssetWhat, DebtPicWhat, What } from '#lib/wealth/what.ts';
import type { IsleKind, WorldThing } from '#lib/world/types.ts';
import { wallsUp } from './homes-form.ts';
import type { Look, PicTone } from './types.ts';

const TONE: Record<What, PicTone> = {
	house: 'c1',
	flat: 'c1',
	villa: 'c1',
	plot: 'c1',
	building: 'c1',
	workplace_pension: 'c2',
	sipp: 'c2',
	nps: 'c2',
	savings_account: 'c3',
	cash: 'c3',
	share: 'c4',
	mutual_fund: 'c4',
	oeic: 'c4',
	etf: 'c4',
	commodity: 'c4',
	investment_account: 'c4',
	fixed_deposit: 'c5',
	fixed_saver: 'c5',
	mis: 'c5',
	kvp: 'c5',
	ppf: 'c5',
	life_policy: 'c5',
	ulip: 'c5',
	rent_deposit: 'c5',
	mortgage: 'c2',
	home_loan: 'c5',
	home_loan_building: 'c5',
	car_loan: 'c4',
	personal_loan: 'c3',
	bnpl: 'c1',
	credit_card: 'navy',
	other_loan: 'stone'
};
export const WHATS = Object.keys(TONE) as What[];
/** Whether a word is one there is a picture for. */
export const isWhat = (word: string): word is What => Object.hasOwn(TONE, word);
/** A picture's colour; the grey stone for a word nobody here knows. */
export const toneFor = (what: string): PicTone => (isWhat(what) ? TONE[what] : 'stone');
/** £ and brick, or ₹ and plaster: "GB" and "IN" are the api's words for a country. */
export const countryFor = (where: string | undefined): 'UK' | 'IN' => (where === 'IN' ? 'IN' : 'UK');

/** What stands on an island for a record whose type was not sent, or has no picture here yet. */
const PLAIN: Record<IsleKind, AssetWhat> = {
	property: 'house',
	pensions: 'workplace_pension',
	investments: 'share',
	deposits: 'fixed_deposit',
	cash: 'savings_account'
};
/** What a thing on an island is; a home still being built is its own picture whatever it will be. */
export function whatOf(
	kind: IsleKind,
	thing: { what?: AssetWhat | undefined; built?: boolean | undefined }
): AssetWhat {
	if (kind === 'property' && thing.built === false) return 'building';
	return thing.what !== undefined && isWhat(thing.what) ? thing.what : PLAIN[kind];
}
/** The picture of a debt: a plain page where its type has none here yet. */
export const debtOf = (what: DebtPicWhat | undefined): DebtPicWhat =>
	what !== undefined && isWhat(what) ? what : 'other_loan';

/** How much of a debt is repaid, for the two whose picture fills by it: a loan's lines are read, a bag's tags are paid. No
 * other is told: in a home being built the same `full` is how far its walls are up. */
export const repaidOf = (what: DebtPicWhat, share: number | undefined): number | undefined =>
	what === 'personal_loan' || what === 'bnpl' ? share : undefined;

/** What of `full` changes how much a thing covers: a home being built by how far its walls are up, to a fiftieth; any other
 * only by whether its term is known, for then it may wear a medal. */
export const shownOf = (what: What, o: Look): number | undefined =>
	what === 'building' ? Math.round(wallsUp(o) * 50) / 50 : o.full === undefined ? undefined : 0.5;

/** What its picture may say of a thing on an island: never a gain while amounts are hidden. What is filled of a home being
 * built is how much of its loan is drawn, and of anything else how much of its term has gone. */
export function lookOf(thing: WorldThing, hidden: boolean): Look {
	return {
		id: thing.id,
		country: countryFor(thing.where),
		form: thing.form,
		full: thing.built === false || thing.what === 'building' ? thing.drawn : thing.gone,
		lock: thing.locked,
		hidden,
		...(hidden ? {} : { up: thing.up, down: thing.down })
	};
}
