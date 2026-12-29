import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { DebtWhat } from '../parts.ts';
import { flatOf, flatSquare } from './flat.ts';
import { SIDE } from './lens.ts';

const ALL = Object.keys(SIDE) as DebtWhat[];

describe('the flat things', () => {
	it.each(ALL)('MA-496: %s is drawn from the back to the front, with no number missing', (what) => {
		const strokes = flatOf(what);
		expect(strokes.length).toBeGreaterThan(8);
		for (const { d, at, line } of strokes) {
			expect(`${d} ${at ?? ''}`).not.toMatch(/NaN|undefined|Infinity/);
			expect(d).toMatch(/^M/);
			if (line !== undefined) expect(line).toBeGreaterThan(0);
		}
		// it is asked for by every picture of it, and drawn once
		expect(flatOf(what)).toBe(strokes);
	});

	it('MA-496: each is another thing, and only the raft has no rock under it', () => {
		expect(new Set(ALL.map((what) => JSON.stringify(flatOf(what)))).size).toBe(ALL.length);
		const rings = ALL.filter((what) => flatOf(what).some(({ paint }) => paint === 'ring'));
		expect(rings).toEqual(ALL.filter((what) => what !== 'raft'));
	});

	it('MA-496: every paint it asks for is mixed in its styles', () => {
		const css = readFileSync(new URL('./isle.css', import.meta.url), 'utf8');
		for (const { paint, line } of ALL.flatMap((what) => flatOf(what)))
			expect(css, paint).toContain(`.${line ? 'l' : 'f'}-${paint}`);
	});

	it('MA-496: one that stands still fills its square', () => {
		expect(flatSquare(true)[2]).toBeLessThan(flatSquare(false)[2]);
	});
});
