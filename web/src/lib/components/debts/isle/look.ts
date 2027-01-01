/** Which picture stands for a debt, and in which shade (MA-496, MA-503): from what the api says it is, whether its home is
 * still being built, and its place among its kind in the order the api sent, never from its name or its id. */
import type { DebtOnPage, DebtThing } from '#lib/wealth/debt-drawn.ts';
import type { DebtPicWhat } from '#lib/wealth/what.ts';
import type { DebtLook } from '../parts.ts';

type Told = Pick<DebtOnPage, 'kind' | 'tone' | 'beingBuilt' | 'what' | 'where' | 'form'>;

function whatOf({ kind, what, beingBuilt }: Told): DebtPicWhat {
	// the page shows it built on the day it is, so what stands there follows this and not the word that was sent
	if (kind === 'home_loan' && beingBuilt !== undefined) return beingBuilt ? 'home_loan_building' : 'home_loan';
	return what;
}

/** The look of a debt that is known only by its own page. A page that has the whole list asks `looksOf`, so that the
 * second car is the same van here and there; `nth` says it where only the place is known. */
export function lookOf(debt: Told, nth = 0): DebtLook {
	const { tone, where, form } = debt;
	return { what: whatOf(debt), tone, nth, where, form };
}

/** Every debt's look, by its id. Give it the debts as the api sent them: another order is other islands. */
export function looksOf(debts: readonly (Told & { id: string })[]): Map<string, DebtLook> {
	const places: Partial<Record<DebtThing, number>> = {};
	return new Map(
		debts.map((debt) => {
			const nth = places[debt.kind] ?? 0;
			places[debt.kind] = nth + 1;
			return [debt.id, lookOf(debt, nth)];
		})
	);
}
