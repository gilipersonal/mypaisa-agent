/** Where the keyboard's place goes on an asset's page (MA-501) when the way back, which has it, does its work and goes: to
 * what was pressed, else to the next thing that is in sight, and never to nothing. */
import { ThroughIDs } from '../../through/ids.ts';
import { TestIDs } from '#lib/test-ids.ts';
import { IDS } from './ids.ts';

export const BACK = `[data-testid="${IDS.back}"]`;
/** The sheet's own heights, which stand in its first line: always in sight. */
const SHEET = `[data-testid="${TestIDs.sheetHeights}"] [role="radio"][aria-checked="true"]`;
/** A row or a figure of a phone's sheet was pressed, and the sheet goes low over it: on to the way back from what it
 * turned to, or to the sheet where there is none. */
export const LOWERED: readonly string[] = [BACK, SHEET];

/** In the order they are tried. A record with one date has no ruler: on a laptop its next control is Ask, and on a phone
 * Ask is under the sheet's edge, which would come up over the picture for it; the sheet's own heights are in sight. */
export function placesOf(o: { left: string | undefined; one: boolean; phone: boolean }): string[] {
	return [
		...(o.left === undefined ? [] : [`[data-plate="${o.left}"]`]),
		o.one ? (o.phone ? SHEET : `[data-testid="${IDS.ask}"]`) : `[data-testid="${ThroughIDs.ruler}"]`
	];
}

type Found = Pick<HTMLElement, 'focus' | 'closest'>;
/** Puts it on the first of these that is there and can take it. */
export function focusOn(
	root: { querySelector: (what: string) => Found | null } | undefined,
	places: readonly string[]
): void {
	for (const place of places) {
		const to = root?.querySelector(place);
		if (!to || to.closest('[inert]')) continue;
		to.focus({ preventScroll: true });
		return;
	}
}
