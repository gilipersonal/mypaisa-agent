import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Shape } from '#lib/world/flat/pen.ts';
import type { DebtLook } from '../parts.ts';
import { EVERY, lookOn } from './every.ts';
import { flatOf, flatSquare } from './flat.ts';
import type { FlatIsle } from './flat.ts';

const isle = (look: DebtLook, more: Partial<FlatIsle> = {}): FlatIsle => ({
	...look,
	pale: false,
	night: false,
	small: false,
	...more
});
const all = (shapes: readonly Shape[]): Shape[] => shapes.flatMap((shape) => [shape, ...all(shape.kids)]);
const classOf = ({ at }: Shape): string => String(at.class ?? '');
/** The colours of the thing itself: the land's are the page's. */
const colours = (o: FlatIsle): string => JSON.stringify(flatOf(o).filter(({ tag }) => tag === 'g'));

describe('the flat things', () => {
	it.each(EVERY)('MA-503: $what ($nth) is drawn from the back to the front, with no number missing', (look) => {
		for (const small of [false, true]) {
			const shapes = flatOf(isle(look, { small }));
			expect(all(shapes).length).toBeGreaterThan(20);
			expect(JSON.stringify(shapes)).not.toMatch(/NaN|undefined|Infinity|null/);
			// it is asked for by every picture of it, and drawn once
			expect(flatOf(isle(look, { small }))).toBe(shapes);
		}
	});

	it('MA-503: each is another thing, and only the raft has no rock under it', () => {
		expect(new Set(EVERY.map((look) => JSON.stringify(flatOf(isle(look))))).size).toBe(EVERY.length);
		const rings = EVERY.filter((look) => flatOf(isle(look)).some((shape) => classOf(shape) === 'l-ring'));
		expect(rings).toEqual(EVERY.filter(({ what }) => what !== 'credit_card'));
	});

	it('MA-496: every paint the land asks for is mixed in its styles', () => {
		const css = readFileSync(new URL('./isle.css', import.meta.url), 'utf8');
		for (const name of new Set(EVERY.flatMap((look) => flatOf(isle(look)).map(classOf)).filter(Boolean)))
			expect(css, name).toContain(`.${name}`);
	});

	it('MA-503: a thing wears its debt’s own shade, by day and by night, and a pale one where it stands on its colour', () => {
		for (const plot of ['house', 'car', 'raft', 'letter'] as const) {
			const look = lookOn(plot);
			const drawn = [isle(look), isle(look, { night: true }), isle(look, { pale: true }), isle({ ...look, nth: 2 })];
			expect(new Set(drawn.map(colours)).size, plot).toBe(4);
		}
	});

	it('MA-503: a loan in rupees says so, and a home is the one that was bought', () => {
		const letter = lookOn('letter');
		expect(colours(isle({ ...letter, where: 'IN' }))).not.toBe(colours(isle({ ...letter, where: 'GB' })));
		const house = lookOn('house');
		expect(colours(isle({ ...house, where: 'GB', form: 'house' }))).toBe(colours(isle(house)));
		expect(colours(isle({ ...house, form: 'flat' }))).not.toBe(colours(isle(house)));
	});

	it('MA-504 R1-a5: a loan and a bag are another picture as they are repaid', () => {
		for (const plot of ['letter', 'door', 'phone'] as const) {
			const at = (repaid?: number): string => colours(isle({ ...lookOn(plot), repaid }));
			expect(new Set([at(), at(0.4), at(1)]).size, plot).toBe(3);
		}
	});

	it('MA-496: one that stands still fills its square', () => {
		expect(flatSquare(true)[2]).toBeLessThan(flatSquare(false)[2]);
	});
});
