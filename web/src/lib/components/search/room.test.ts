// MA-502: an amount is whole on its card, or it is written in short, and never cut.
import { describe, expect, it } from 'vitest';
import { tooWide } from './room.ts';

describe('MA-502: the room an amount has on its card', () => {
	it('MA-502 QA-s1: one amount that runs over its card puts every one beside it in short, and a whole one stays', () => {
		const fits = { fig: 180, card: 200 };
		expect(tooWide([])).toBe(false);
		expect(tooWide([fits, fits])).toBe(false);
		expect(tooWide([fits, { fig: 319, card: 268 }, fits])).toBe(true);
		// a part of a pixel is the browser's own rounding
		expect(tooWide([{ fig: 200.4, card: 200 }])).toBe(false);
	});
});
