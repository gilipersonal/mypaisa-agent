import { describe, expect, it } from 'vitest';
import type { Shape } from '#lib/world/flat/pen.ts';
import { PicPen } from '../pen.ts';
import { HOMES } from './homes.ts';
import { flatOf } from './pictures.ts';
import type { FlatLook } from './pictures.ts';

type Own = keyof typeof HOMES;
const WHATS = Object.keys(HOMES) as Own[];
const OWED = ['mortgage', 'home_loan', 'home_loan_building'] as const;
const SIZES = [false, true] as const;

const all = (shapes: readonly Shape[]): Shape[] => shapes.flatMap((s) => [s, ...all(s.kids)]);
const draw = (what: Own, look: Partial<FlatLook> = {}): Shape[] =>
	all(flatOf(what, { night: false, small: false, tone: 'c1', ...look }));
const inked = (shapes: readonly Shape[], colour: string): Shape[] =>
	shapes.filter(({ at }) => at.fill === colour || at.stroke === colour);
const paint = (name: 'gold' | 'glass', night: boolean): string =>
	new PicPen({ tone: 'c1', night, small: false }).c(name);

describe.each(WHATS)('MA-503: the flat %s', (what) => {
	it('is the same for every record of its form, and has fewer shapes when it is small', () => {
		expect(draw(what, { id: 'one' })).toEqual(draw(what, { id: 'two' }));
		expect(draw(what, { small: true }).length).toBeLessThan(draw(what).length / 2);
	});

	it.each(SIZES)('looks the same whatever it is worth: small %s', (small) => {
		const plain = draw(what, { small });
		expect(draw(what, { small, up: 0.4, down: 0.1, lock: true, soon: true })).toEqual(plain);
	});
});

describe('MA-503: a home in its own country', () => {
	it.each(SIZES)('a house, a flat and a villa are built another way in India: small %s', (small) => {
		for (const what of ['house', 'flat', 'villa'] as const)
			expect(draw(what, { small, country: 'IN' })).not.toEqual(draw(what, { small, country: 'UK' }));
	});
	it.each(SIZES)('a plot and a home being built are the same in both: small %s', (small) => {
		for (const what of ['plot', 'building'] as const)
			expect(draw(what, { small, country: 'IN' })).toEqual(draw(what, { small, country: 'UK' }));
	});
});

describe('MA-503: at night', () => {
	it('somebody is in: the windows that are dark glass by day shine gold', () => {
		const red = (colour: string): number => parseInt(colour.slice(1, 3), 16);
		const blue = (colour: string): number => parseInt(colour.slice(5, 7), 16);
		const [day, night] = [paint('glass', false), paint('glass', true)];
		expect(red(day)).toBeLessThan(blue(day));
		expect(red(night)).toBeGreaterThan(blue(night));
		for (const what of ['house', 'villa'] as const)
			for (const country of ['UK', 'IN'] as const)
				expect(inked(draw(what, { night: true, country }), night).length).toBeGreaterThan(0);
	});
	it.each(['house', 'flat', 'villa'] as const)('so do those of a small %s', (what) => {
		for (const country of ['UK', 'IN'] as const)
			expect(inked(draw(what, { night: true, small: true, country }), paint('gold', true)).length).toBeGreaterThan(0);
	});
});

describe('MA-503: a home still being built', () => {
	it.each(SIZES)('R1-a4: has its walls as far up as its loan is drawn, and no walls at nothing: small %s', (small) => {
		/** How much wall there is: of every shape that was not there, or not as it is, with none. */
		const shapes = (full?: number) => draw('building', { full, small });
		const before = new Set(shapes(0).map(({ at }) => JSON.stringify(at)));
		const bricks = (full?: number): number =>
			shapes(full)
				.filter(({ at }) => !before.has(JSON.stringify(at)))
				.reduce((sum, { tag, at }) => {
					if (tag === 'rect') return sum + Number(at.height);
					const ys = [...String(at.d).matchAll(/[ML]-?[\d.]+ (-?[\d.]+)/g)].map(([, y]) => Number(y));
					return sum + Math.max(...ys) - Math.min(...ys);
				}, 0);
		const walls = (full: number): number => (bricks(full) - bricks(0)) / (bricks(1) - bricks(0));
		expect(bricks(1)).toBeGreaterThan(bricks(0));
		for (const full of [0.3, 0.6]) expect(walls(full)).toBeCloseTo(full, 1);
		expect(bricks(5)).toBe(bricks(1));
		expect(bricks()).toBe(bricks(0));
	});
	it.each(SIZES)('keeps that to itself while amounts are hidden: small %s', (small) => {
		expect(draw('building', { full: 0.9, hidden: true, small })).toEqual(draw('building', { small }));
	});
});

describe('MA-503: a home that is owed', () => {
	it.each(OWED)('%s stands the very home it bought, with the lender’s golden key beside it', (what) => {
		const home = { mortgage: 'house', home_loan: 'flat', home_loan_building: 'building' } as const;
		for (const small of SIZES) {
			const own = draw(home[what], { small, country: 'IN' });
			const owed = draw(what, { small, country: 'IN' });
			/* The group it stands in comes first, then the home itself, shape for shape. */
			expect(owed.slice(1, own.length + 1)).toEqual(own);
			const key = inked(owed.slice(own.length + 1), paint('gold', false));
			expect(key.length).toBeGreaterThan(1);
		}
	});
	it('is whatever its record says it bought', () => {
		for (const form of ['flat', 'villa', 'plot'])
			expect(draw('mortgage', { form })).not.toEqual(draw('mortgage', { form: 'house' }));
	});
});
