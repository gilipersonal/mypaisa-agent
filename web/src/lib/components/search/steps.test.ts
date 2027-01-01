// MA-502: the arrows on the wall go to what is nearest that way.
import { describe, expect, it } from 'vitest';
import { isArrow, stepTo, type Place } from './steps.ts';

const at = (key: string, x: number, y: number, w = 100, h = 50): Place => ({ key, l: x, t: y, r: x + w, b: y + h });
/** Three tiles, and under them four narrower ones. */
const WALL = [at('a', 0, 0), at('b', 110, 0), at('c', 220, 0), at('p', 0, 70, 70), at('q', 80, 70, 70), at('r', 160, 70, 70), at('s', 240, 70, 70)]; // prettier-ignore

describe('MA-502: the arrows', () => {
	it('MA-502: along a line, and on to the next at its end', () => {
		expect(stepTo(WALL, 'a', 'ArrowRight')).toBe('b');
		expect(stepTo(WALL, 'c', 'ArrowLeft')).toBe('b');
		expect(stepTo(WALL, 'c', 'ArrowRight')).toBe('p');
		expect(stepTo(WALL, 'p', 'ArrowLeft')).toBe('c');
		expect(stepTo(WALL, 'a', 'ArrowLeft')).toBe('a');
		expect(stepTo(WALL, 's', 'ArrowRight')).toBe('s');
	});

	it('MA-502: down and up to what lies under and over', () => {
		expect(stepTo(WALL, 'a', 'ArrowDown')).toBe('p');
		expect(stepTo(WALL, 'c', 'ArrowDown')).toBe('s');
		expect(stepTo(WALL, 'r', 'ArrowUp')).toBe('b');
		expect(stepTo(WALL, 'r', 'ArrowDown')).toBe('r');
	});

	it('MA-502: over the first line it leaves the wall, and from nowhere it comes in at an end', () => {
		expect(stepTo(WALL, 'b', 'ArrowUp')).toBeNull();
		expect(stepTo(WALL, null, 'ArrowDown')).toBe('a');
		expect(stepTo(WALL, null, 'ArrowUp')).toBe('s');
		expect(stepTo([], null, 'ArrowUp')).toBeNull();
		expect([isArrow('ArrowUp'), isArrow('Enter')]).toEqual([true, false]);
	});
});
