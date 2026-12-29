/** Which stones wear their name in the picture (MA-497, 3a): the largest that hangs under the island in front and the next
 * loan to go, and two more that hang there on a wide page. More, and the picture is a table. */
import { leftAt } from '../month/cards.ts';
import type { HomeLoan, HomeMonths } from '#lib/wealth/home.ts';
import type { Isles } from '#lib/wealth/isles.ts';
import type { KindId } from '#lib/wealth/records.ts';
import type { PlatePlace } from '#lib/components/isles/plates.ts';
import { leftOf, nextEnd, type End } from './sky.ts';

export interface StonePlate {
	loan: HomeLoan;
	like: PlatePlace;
}

export function platesOf(now: {
	page: HomeMonths;
	isles: Isles;
	ends: readonly End[];
	at: number;
	front: KindId | undefined;
	wide: boolean;
	/** The sheet is half up: there is room for one. */
	folded: boolean;
	/** A member's or a country's part is shown, and a loan is nobody's part. */
	part: boolean;
}): StonePlate[] {
	const { page, isles, ends, at, front, wide, folded, part } = now;
	if (part) return [];
	const even = isles.even === true;
	const hung = (isles.stones ?? [])
		.filter((stone) => stone.on !== undefined && stone.on === front)
		.flatMap((stone) => {
			const loan = page.loans.find((l) => l.id === stone.id);
			return loan && leftAt(loan, at) ? [{ loan, left: stone.part * leftOf(loan, at, even) }] : [];
		})
		.sort((a, b) => b.left - a.left)
		.map((s) => s.loan);
	const [largest, ...rest] = hung;
	const next = folded ? undefined : nextEnd(ends, at)?.loans[0];
	const plates: StonePlate[] = largest ? [{ loan: largest, like: 'side' }] : [];
	if (next && next !== largest) plates.push({ loan: next, like: 'over' });
	if (wide) for (const loan of rest.filter((l) => l !== next).slice(0, 2)) plates.push({ loan, like: 'over' });
	return plates;
}
