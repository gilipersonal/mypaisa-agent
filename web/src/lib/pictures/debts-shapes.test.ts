import { describe, expect, test } from 'vitest';
import { linesOf, repaid, tagsOf } from './debts-shapes.ts';

const sum = (all: readonly number[]): number => all.reduce((total, one) => total + one, 0);

describe('MA-503: how much of a debt is repaid', () => {
	test('R1-a5: as much of a loan’s page is read, and of a bag’s tags filled, as is repaid', () => {
		for (const full of [0, 0.2, 0.4, 0.75, 1]) {
			const lines = linesOf({ full });
			const read = sum(lines.filter((line) => line.read).map(({ long }) => long));
			expect(read / sum(lines.map(({ long }) => long))).toBeCloseTo(full, 6);
			const tags = tagsOf({ full }).map(({ paid }) => paid ?? NaN);
			expect(sum(tags) / tags.length).toBeCloseTo(full, 6);
			/* One tag after another, and none before the one in front of it is full. */
			expect(tags).toEqual([...tags].sort((a, b) => b - a));
		}
	});
	test('R1-a5: nothing is claimed where nobody says, or while amounts are hidden', () => {
		for (const look of [{}, { full: 0.4, hidden: true }]) {
			expect(repaid(look)).toBeNull();
			expect(linesOf(look).some(({ read }) => read)).toBe(false);
			expect(tagsOf(look).every(({ paid }) => paid === null)).toBe(true);
		}
	});
});
