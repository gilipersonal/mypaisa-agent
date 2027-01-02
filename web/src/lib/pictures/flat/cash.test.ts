import { describe, expect, test } from 'vitest';
import type { Shape } from '#lib/world/flat/pen.ts';
import type { Look } from '../types.ts';
import { CASH } from './cash.ts';
import { flatOf } from './pictures.ts';

type Cash = keyof typeof CASH;
const KINDS = Object.keys(CASH) as Cash[];
const all = (shapes: readonly Shape[]): Shape[] => shapes.flatMap((shape) => [shape, ...all(shape.kids)]);
const drawn = (what: Cash, look: Look = {}, how: { night?: boolean; small?: boolean } = {}): Shape[] =>
	all(flatOf(what, { night: false, small: false, ...how, ...look }));

describe.each(KINDS)('MA-503: the flat picture of a %s', (what) => {
	test('says which money it is in, large and small', () => {
		for (const small of [false, true])
			expect(drawn(what, { country: 'IN' }, { small })).not.toEqual(drawn(what, { country: 'UK' }, { small }));
	});
	test('has fewer shapes small, and no line there too thin to see', () => {
		const few = drawn(what, {}, { small: true });
		expect(few.length).toBeLessThan(drawn(what).length);
		for (const { at } of few) expect(Number(at['stroke-width'] ?? 9)).toBeGreaterThan(2.5);
	});
	test('wears the night’s colours at night', () => {
		expect(drawn(what, {}, { night: true })).not.toEqual(drawn(what));
	});
});

test('MA-503: a deposit that cannot be had back yet has a padlock, large and small', () => {
	for (const small of [false, true]) {
		const [free, held] = [false, true].map((lock) => drawn('rent_deposit', { lock }, { small }));
		expect(held?.slice(0, free?.length)).toEqual(free);
		expect(held?.length).toBe((free?.length ?? 0) + 3);
	}
	expect(drawn('savings_account', { lock: true })).toEqual(drawn('savings_account'));
});
test('MA-503: a wallet is stitched, but not when it is small', () => {
	const stitched = (small: boolean) => drawn('cash', {}, { small }).some(({ at }) => 'stroke-dasharray' in at);
	expect([stitched(false), stitched(true)]).toEqual([true, false]);
});
