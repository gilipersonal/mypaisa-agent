/** What is owned, as the search reads it (MA-502): each record of the islands with the words that find it. What the api has
 * not said of one (who holds it, when it is handed over, what it is) is left out, and with it the line of the wall that
 * would ask for it. No framework. */
import { countryFor, lookOf, whatOf } from '#lib/pictures/tone.ts';
import { londonWall } from '#lib/stub/clock.ts';
import type { Isle, Isles, IsleThing } from '#lib/wealth/isles.ts';
import type { DisplayCurrency } from '#lib/wealth/overview.ts';
import type { AssetWhat } from '#lib/wealth/what.ts';
import { monthOf, sayMonth } from '../debts/page/months.ts';
import { thingOf } from '../isles/islands.ts';
import { SIGN } from '../isles/mini.ts';
import { inPage } from '../records/isles/find.ts';
import type { IslesPage } from '../records/isles/front.svelte.ts';
import { household, type Person } from './people.ts';
import type { FindFacet, FindPic, FindRecord, FindSource, FindTag, FindType } from './types.ts';
import { ASSET_TYPES, KINDS, ON_DEBTS, placeOf, SOON } from './words.ts';

const DOT = ' · ';
/** The accounts a share or a fund is kept in, as a record's line names them. */
const LINES = ['ISA', 'GIA'];

interface Here {
	isles: Isles;
	people: readonly Person[];
	currency: DisplayCurrency;
	hidden: boolean;
}

const labelsOf = ({ people }: Here, { who }: IsleThing): string[] =>
	who.map((id) => people.find((m) => m.id === id)?.label ?? id);

/** Its name without who holds it, or whose it is where that is how two are told apart. */
function nameOf({ name, held }: IsleThing, whose: readonly string[]): string {
	const at = name.lastIndexOf(DOT);
	if (at < 0) return name;
	const tail = name.slice(at + DOT.length);
	return tail === held || whose.includes(tail) ? name.slice(0, at) : name;
}

/** "2028" or "2028-03", a day's own month, as it is read and sorted. */
function endOf({ pays, handover, tags }: IsleThing): FindRecord['end'] {
	const day = pays ?? handover;
	if (day === undefined) return undefined;
	const month = day.length > 4 ? monthOf(day) : undefined;
	const verb = pays === undefined ? 'Handover' : tags?.when === 'matured' ? 'Matured' : 'Matures';
	return {
		year: day.slice(0, 4),
		...(month === undefined ? {} : { month: month % 12 }),
		on: day.length > 4 ? day : `${day}-12`,
		say: `${verb} ${month === undefined ? day : sayMonth(month)}`
	};
}

function tagsOf({ tags }: IsleThing): FindTag[] {
	if (!tags) return [];
	const { liquidity, when } = tags;
	const lock =
		liquidity === 'illiquid'
			? 'Slow to sell'
			: when === undefined || when === 'no date'
				? 'Locked, no date on record'
				: `Locked ${when}`;
	return SOON.filter((s) => s.of.includes(liquidity)).map(({ id, label, words }) => ({
		id,
		words,
		say: id === 'lock' ? lock : label
	}));
}

function factsOf(thing: IsleThing, whose: string, end: FindRecord['end']): FindRecord['facts'] {
	const soon = thing.tags?.liquidity;
	const said = {
		label: 'Whose',
		text: [whose || 'Not on record', placeOf(thing.where).name].filter(Boolean).join(', ')
	};
	const [verb = '', ...day] = end?.say.split(' ') ?? [];
	if (end) return [said, { label: verb, text: day.join(' ') }];
	if (soon === 'locked_in') return [said, { label: 'Locked', text: thing.tags?.when ?? 'No date on record' }];
	if (soon === 'illiquid') return [said, { label: 'To sell', text: 'Slow' }];
	if (soon === 'marketable') return [said, { label: 'Can be sold', text: 'Any day' }];
	return soon === 'liquid' ? [said, { label: 'Can be used', text: 'Now' }] : [said];
}

const subOf = (thing: IsleThing): AssetWhat | undefined => (thing.built === false ? 'building' : thing.what);

function recordOf(here: Here, isle: Isle, thing: IsleThing): FindRecord {
	const who = labelsOf(here, thing);
	const whose = who.length > 1 ? 'Joint' : (who[0] ?? '');
	const end = endOf(thing);
	const tags = tagsOf(thing);
	const line = thing.note.split(DOT).find((part) => LINES.includes(part));
	return {
		id: thing.id,
		type: isle.id,
		sub: subOf(thing),
		name: nameOf(thing, who),
		held: thing.held,
		who,
		whose,
		where: placeOf(thing.where).name,
		line,
		end,
		tags,
		state: tags.at(-1)?.say ?? '',
		also: placeOf(thing.where).words,
		fig: inPage(thing, here.currency).main,
		facts: factsOf(thing, whose, end),
		pic: {
			what: whatOf(isle.id, thing),
			look: lookOf(thingOf(thing), here.hidden),
			paint: `isl-${isle.tone}`
		}
	};
}

/** A type's picture stands where its records do, when they are all in one country, and says nothing of any one of them. */
function typePic(what: AssetWhat, isle: Isle, things: readonly IsleThing[]): FindPic {
	const [first] = things;
	const one = first && things.every((t) => t.where === first.where);
	return {
		what,
		look: {
			id: what,
			country: one ? countryFor(first.where) : undefined,
			form: things.every((t) => t.form === first?.form) ? first?.form : undefined
		},
		paint: `isl-${isle.tone}`
	};
}

const kindOf = (isle: Isle): FindType => ({
	...KINDS[isle.id],
	id: isle.id,
	name: isle.label,
	each: isle.label,
	count: isle.things.length,
	fig: isle.fig,
	pic: { what: SIGN[isle.id].what, look: { id: isle.id }, paint: `isl-${isle.tone}` }
});

function subsOf(isle: Isle): FindType[] {
	return (Object.keys(ASSET_TYPES) as AssetWhat[]).flatMap((what): FindType[] => {
		const things = isle.things.filter((t) => subOf(t) === what);
		if (things.length === 0) return [];
		const told = isle.types?.find((t) => t.what === what);
		// metals that are all one metal go by its name
		const metal = what === 'commodity' &&
			things.every((t) => t.form === 'silver') && { name: 'Silver', each: 'Silver' };
		return [
			{
				...ASSET_TYPES[what],
				...metal,
				id: what,
				of: isle.id,
				count: things.length,
				// the api's figure is of its own count: where the two differ, none is said
				...(told?.count === things.length ? { fig: told.fig } : {}),
				pic: typePic(what, isle, things)
			}
		];
	});
}

const facets = ({ people }: Here): FindFacet[] => [
	{ id: 'type', narrow: true },
	{ id: 'sub', narrow: true },
	{ id: 'year', title: 'When it ends', narrow: true },
	{ id: 'tag', title: 'How soon', values: SOON },
	{
		id: 'who',
		title: 'Whose',
		narrow: true,
		values: people.map(({ label }) => ({ id: label, label }))
	},
	{ id: 'where', title: 'Where', narrow: true },
	{ id: 'held', title: 'Who holds it', least: 2 }
];

/** The year "This year" is: the household's own, where the document says its day, and not this device's. */
export function thisYear(isles: Pick<Isles, 'today'>, now: Date = new Date()): number {
	return Number((isles.today ?? londonWall(now).date).slice(0, 4));
}

export function assetsSource(
	{ isles, currency }: Pick<IslesPage, 'isles' | 'currency'>,
	o: { hidden: boolean; year: number }
): FindSource {
	// one person's view names nobody
	const people = [...isles.members, ...household().filter((p) => !isles.members.some((m) => m.id === p.id))];
	const here: Here = { isles, people, currency, hidden: o.hidden || isles.even === true };
	return {
		page: 'assets',
		hidden: here.hidden,
		one: 'asset',
		many: 'assets',
		hints: {
			wide: 'Find an asset, a type, a bank, a year',
			phone: 'Find an asset, type, bank or year',
			small: 'Find an asset'
		},
		year: o.year,
		types: isles.kinds.map(kindOf),
		subs: isles.kinds.flatMap(subsOf),
		records: isles.kinds.flatMap((isle) => isle.things.map((t) => recordOf(here, isle, t))),
		facets: facets(here),
		other: ON_DEBTS
	};
}
