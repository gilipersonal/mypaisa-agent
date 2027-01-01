// MA-501 (1b): how much room an asset's picture has, and how large its figure is.
import { describe, expect, it } from 'vitest';
import { figureOf, groundOf, padOf, roomOf, tellOf, TUCKED, widthOf } from './room.ts';

describe('MA-501: the room a picture has', () => {
	const phone = { way: 'phone' as const, view: 844, top: 56, words: 200, ground: 116 };

	it('MA-501: beside its words it is as high as they need', () => {
		const card = { ...phone, way: 'beside' as const, at: 'low' as const, cover: 0 };
		expect(roomOf(card)).toEqual({ height: 580, stage: 580, short: false, scroll: 0 });
		expect(roomOf({ ...card, words: 560 }).height).toBe(676);
	});

	it('MA-501: on a phone it has what the sheet leaves, and goes on under its corners', () => {
		const low = roomOf({ ...phone, at: 'low', cover: 200 });
		expect(low.height).toBe(844 - 56 - 200 + TUCKED);
		// what the sheet covers can be scrolled clear of it
		expect(low.stage).toBe(low.height + 200 - TUCKED);
		expect(low.scroll).toBe(0);
	});

	it('MA-501: with the sheet up the page’s heading goes, and the fullest sheet moves nothing behind it', () => {
		const half = roomOf({ ...phone, at: 'half', cover: 422 });
		expect(half.scroll).toBe(50);
		expect(roomOf({ ...phone, at: 'full', cover: 800 })).toEqual(half);
	});

	it('MA-501: a small window keeps a picture that can be read, before the sheet has said how high it is too', () => {
		const few = { ...phone, words: 0, ground: 0, view: 400, cover: 300 };
		expect([roomOf({ ...few, at: 'low' }).height, roomOf({ ...few, at: 'half' }).height]).toEqual([340, 300]);
		const first = roomOf({ ...phone, view: 0, at: 'low', cover: 0 });
		expect(first.stage).toBe(first.height);
	});

	it('MA-501: the near ground is as high as what stands on it', () => {
		const all = (['beside', 'phone'] as const).flatMap((way) =>
			[
				[true, false],
				[true, true],
				[false, false]
			].map(([one = false, share = false]) => groundOf(way, one, share))
		);
		expect(all).toEqual([64, 92, 112, 48 + TUCKED, 84 + TUCKED, 86 + TUCKED]);
	});

	it('MA-501: where the screen is short the picture goes on past the fold, and the island keeps its whole rock', () => {
		const tight = roomOf({ ...phone, view: 560, at: 'low', cover: 130 });
		// the sentence is the sheet's, and what is left is the island's
		expect(tight.short).toBe(true);
		expect(tight.height).toBe(200 + 116 + 24 + 150);
		expect(tight.stage).toBe(tight.height + 130 - TUCKED);
		const long = roomOf({ ...phone, at: 'low', cover: 300, words: 260 });
		expect([long.short, long.height]).toEqual([false, 260 + 116 + 24 + 196]);
		expect(roomOf({ ...phone, at: 'half', cover: 300 }).short).toBe(true);
	});

	it('MA-501: the island stands clear of the words, and of the near ground', () => {
		const words = { l: 600, t: 0, r: 1000, b: 200 };
		expect(padOf({ way: 'beside', width: 1000, ground: 100, words })).toEqual({
			top: 18,
			right: 406,
			bottom: 86,
			left: 55
		});
		expect(padOf({ way: 'phone', width: 390, ground: 100, words })).toEqual({
			top: 212,
			right: 10,
			bottom: 112,
			left: 10
		});
	});
});

describe('MA-501: the size of the large figure', () => {
	it('MA-501: is as large as the longest allows, so it never changes from date to date', () => {
		const at = (width: number, texts: string[], up = false) => figureOf({ way: 'phone', width, up, texts, less: 0 });
		expect(at(390, ['£9'])).toBe(66);
		expect(at(390, ['£9'], true)).toBe(48);
		const long = at(320, ['₹1,23,45,678', '₹9']);
		expect(long).toBeLessThan(66);
		expect(widthOf('₹1,23,45,678') * long).toBeLessThanOrEqual(320 - 32);
		expect(at(320, ['a figure of very many words that no one line has room for'])).toBe(24);
		expect(at(390, [])).toBe(66);
		expect(figureOf({ way: 'beside', width: 1100, up: false, texts: ['£325,000'], less: 40 })).toBeGreaterThan(66);
	});

	it('MA-501: the words beside it keep to their measure', () => {
		expect([tellOf(500), tellOf(900), tellOf(1400)]).toEqual([290, 378, 452]);
	});
});
