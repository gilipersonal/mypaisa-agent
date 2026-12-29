import * as three from 'three';
import { describe, expect, it } from 'vitest';
import { MAKERS } from './models.ts';
import { makeStuff } from './stuff.ts';
import type { IsleKind, IsleTone, WorldThing } from './types.ts';

/** The five as the app colours them. */
const TONES: Record<IsleKind, IsleTone> = {
	property: 'c1',
	pensions: 'c2',
	cash: 'c3',
	investments: 'c4',
	deposits: 'c5'
};
const things: WorldThing[] = [1, 0.5, 0.2].map((part, i) => ({ id: `thing-${String(i)}`, part }));

describe('the makers', () => {
	it.each(Object.entries(TONES) as [IsleKind, IsleTone][])(
		'MA-497: %s has an island with its records on it and somewhere to hang a chain',
		(kind, tone) => {
			for (const night of [false, true]) {
				const model = MAKERS[kind](makeStuff(three, night), { things, r: 2, tone });
				expect(Object.keys(model.things).sort()).toEqual(things.map(({ id }) => id));
				expect(model.hooks[0]?.[1], 'the root, under the island').toBeLessThan(-1);
				const box = new three.Box3().setFromObject(model.node);
				expect(box.max.y).toBeGreaterThan(0.2);
				expect(box.getSize(new three.Vector3()).x).toBeLessThan(7);
			}
		}
	);
});
