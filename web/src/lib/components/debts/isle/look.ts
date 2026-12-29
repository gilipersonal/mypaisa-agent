/** Which thing stands for a debt, and in which shade (MA-496): from its kind, whether its home is still being built, and
 * its place among its kind in the order the api sent, never from its name or its id. */
import type { DebtDrawn, DebtOnPage, DebtThing } from '#lib/wealth/debt-drawn.ts';
import type { DebtLook, DebtWhat } from '../parts.ts';

/** What the first of a kind is, the second, and round again. */
const THINGS: Record<DebtThing, readonly [DebtWhat, ...DebtWhat[]]> = {
	mortgage: ['house'],
	home_loan: ['flats', 'tower'],
	car_loan: ['car', 'van'],
	personal_loan: ['letter', 'door'],
	bnpl: ['phone'],
	credit_card: ['raft'],
	other: ['parcel']
};

type Told = Pick<DebtOnPage, 'kind' | 'tone' | 'beingBuilt'>;

const building = ({ kind, beingBuilt }: Told): boolean => beingBuilt === true && kind === 'home_loan';

function thingOf(debt: Told, place: number): DebtWhat {
	if (building(debt)) return 'frame';
	const things = THINGS[debt.kind];
	return things[place % things.length] ?? things[0];
}

/** Every debt's look, by its id. Give it the debts as the api sent them: another order is other islands. */
export function looksOf(debts: readonly (Told & { id: string })[]): Map<string, DebtLook> {
	const looks = new Map<string, DebtLook>();
	const shades: Partial<Record<DebtThing, number>> = {};
	const places: Partial<Record<DebtThing, number>> = {};
	for (const debt of debts) {
		const nth = shades[debt.kind] ?? 0;
		shades[debt.kind] = nth + 1;
		// a home still being built has a shape of its own, so it takes no place among those that stand
		const place = places[debt.kind] ?? 0;
		if (!building(debt)) places[debt.kind] = place + 1;
		looks.set(debt.id, { what: thingOf(debt, place), tone: debt.tone, nth });
	}
	return looks;
}

/** The look of a debt that is known only by its own page. A page that has the whole list asks `looksOf`, so that the
 * second car is the same van here and there; `nth` says it where only the place is known. */
export function lookOf(debt: Pick<DebtDrawn, 'kind' | 'tone' | 'beingBuilt'>, nth = 0): DebtLook {
	return { what: thingOf(debt, nth), tone: debt.tone, nth };
}
