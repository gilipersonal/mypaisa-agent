/** Which colour each type of record wears (MA-503): its kind's, so that a list, an island and a page agree. */
import type { AssetWhat, What } from '#lib/wealth/what.ts';
import type { IsleKind, WorldThing } from '#lib/world/types.ts';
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
export const toneFor = (what: What): PicTone => TONE[what];
/** £ and brick, or ₹ and plaster: "GB" and "IN" are the api's words for a country. */
export const countryFor = (where: string | undefined): 'UK' | 'IN' => (where === 'IN' ? 'IN' : 'UK');

/** What stands on an island for a record whose type was not sent. */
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
	return kind === 'property' && thing.built === false ? 'building' : (thing.what ?? PLAIN[kind]);
}
/** What its picture may say of a thing on an island: never a gain while amounts are hidden. */
export function lookOf(thing: WorldThing, hidden: boolean): Look {
	return {
		id: thing.id,
		country: countryFor(thing.where),
		form: thing.form,
		full: thing.gone,
		lock: thing.locked,
		n: thing.n,
		hidden,
		...(hidden ? {} : { up: thing.up, down: thing.down })
	};
}
