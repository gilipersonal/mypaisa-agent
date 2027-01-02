// MA-501: where the keyboard's place goes when the way back, which has it, goes.
import { describe, expect, it } from 'vitest';
import { ThroughIDs } from '../../through/ids.ts';
import { TestIDs } from '#lib/test-ids.ts';
import { BACK, focusOn, LOWERED, placesOf } from './focus.ts';
import { IDS } from './ids.ts';

const RULER = `[data-testid="${ThroughIDs.ruler}"]`;

/** A page with these on it, and which of them took the focus. */
function page(there: Record<string, { inert?: boolean }>) {
	const took: string[] = [];
	const root = {
		querySelector: (what: string) => {
			const of = there[what];
			if (!of) return null;
			return {
				focus: () => void took.push(what),
				closest: (up: string) => (up === '[inert]' && of.inert ? ({} as Element) : null)
			};
		}
	};
	return { root: root as unknown as Parameters<typeof focusOn>[0], took };
}

describe('MA-501: the keyboard’s place on an asset’s page', () => {
	it('MA-501 R1-f203 QA-a3: goes back to the label that was pressed, else to the ruler', () => {
		const places = placesOf({ left: 'own', one: false, phone: false });
		const all = page({ '[data-plate="own"]': {}, [RULER]: {} });
		focusOn(all.root, places);
		expect(all.took).toEqual(['[data-plate="own"]']);
		// its label went with the date it was of, or it came from the band and not from a label
		const gone = page({ [RULER]: {} });
		focusOn(gone.root, places);
		focusOn(gone.root, placesOf({ left: undefined, one: false, phone: true }));
		expect(gone.took).toEqual([RULER, RULER]);
	});

	it('MA-501 R1-f307: with one date it stays in sight: on a phone the sheet’s own heights, and never Ask under its edge', () => {
		const ask = `[data-testid="${IDS.ask}"]`;
		expect(placesOf({ left: undefined, one: true, phone: false })).toEqual([ask]);
		const [only, ...more] = placesOf({ left: undefined, one: true, phone: true });
		expect(more).toEqual([]);
		expect(only).toContain(TestIDs.sheetHeights);
		expect(only).not.toContain(IDS.ask);
	});

	it('MA-501 R1-f203: pressed in a phone’s sheet, it is never left under the sheet’s edge: to the way back, else to the heights', () => {
		const [heights] = placesOf({ left: undefined, one: true, phone: true });
		if (heights === undefined) throw new Error('a phone’s sheet has its heights');
		const turned = page({ [BACK]: {}, [heights]: {} });
		focusOn(turned.root, LOWERED);
		// today's figure, or one that is let go of, has no way back
		const rest = page({ [heights]: {} });
		focusOn(rest.root, LOWERED);
		expect([turned.took, rest.took]).toEqual([[BACK], [heights]]);
	});

	it('MA-501: passes what cannot take it, and does nothing where there is nothing', () => {
		const some = page({ a: { inert: true }, b: {} });
		focusOn(some.root, ['a', 'b']);
		focusOn(some.root, ['c']);
		focusOn(undefined, ['b']);
		expect(some.took).toEqual(['b']);
	});
});
