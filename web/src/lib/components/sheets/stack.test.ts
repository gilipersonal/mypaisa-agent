/** MA-497 (3a): at most one sheet over the one that stands, never a third, and the focus goes back to the page. */
import { describe, expect, it } from 'vitest';
import { Stack, type Up } from './stack.ts';

const page = {} as HTMLElement;
const inFirst = {} as HTMLElement;
const sheet = (opener: HTMLElement | null, holds: HTMLElement[] = []) => {
	const up: Up & { gone: number } = {
		gone: 0,
		opener,
		node: { contains: (n) => holds.includes(n as HTMLElement) },
		yield: () => {
			up.gone++;
		}
	};
	return up;
};

describe('MA-497: the sheets that are out', () => {
	it('MA-497: a second takes the first one’s place, and gives the focus back to what opened the first', () => {
		const s = new Stack();
		const first = sheet(page, [inFirst]);
		const second = sheet(inFirst);
		expect([s.rise(first), s.rise(first), s.rise(second)]).toEqual([false, false, true]);
		expect([first.gone, second.gone]).toEqual([1, 0]);
		expect(second.opener).toBe(page);
	});

	it('MA-497: opened from the page itself, it keeps its own opener', () => {
		const s = new Stack();
		s.rise(sheet(null, [inFirst]));
		const second = sheet(page);
		s.rise(second);
		expect(second.opener).toBe(page);
	});

	it('MA-497: the one that stands steps back with the one over it, and one that yielded has no say', () => {
		const s = new Stack();
		const back: number[] = [];
		const stop = s.stand((by) => back.push(by));
		const first = sheet(page);
		const second = sheet(page);
		s.rise(first);
		s.back(first, 1);
		s.rise(second);
		s.back(first, 0.2);
		s.fall(first);
		expect(back).toEqual([1]);
		s.fall(second);
		expect(back).toEqual([1, 0]);
		stop();
		s.back(first, 1);
		expect(back).toHaveLength(2);
	});
});
