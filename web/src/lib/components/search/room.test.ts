// MA-502: an amount is whole on its card, or it is written in short, and never cut.
import { describe, expect, it } from 'vitest';
import { ENOUGH, footOf, liftFor, tallUnder, tooWide, type Screen } from './room.ts';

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

describe('MA-502: the room there is under the field', () => {
	/** Where the panel ends, and how far the page went up for it: the field is 52 px high and the page's top is the screen's. */
	function panel(screen: Screen, top: number) {
		const foot = footOf(screen);
		const lift = liftFor({ top, bottom: top + 52 }, 0, foot);
		const begins = top - lift + 52 + 12;
		const tall = tallUnder(top - lift + 52, foot);
		return { lift, tall, ends: begins + tall };
	}

	it('MA-502 QA2-s2: on a phone on its side the panel ends over the tab bar, and the page goes up to make room for it', () => {
		const { lift, tall, ends } = panel({ height: 390, tabs: 313 }, 155);
		expect(lift).toBe(147);
		expect(ends).toBe(301);
		expect(tall).toBeGreaterThan(200);
	});

	it('MA-502 QA2-s5: on a tablet the panel leaves the tab bar free, and on a laptop it ends over the foot of the page', () => {
		expect(panel({ height: 1180, tabs: 1103 }, 155)).toEqual({ lift: 0, tall: 872, ends: 1091 });
		expect(panel({ height: 760 }, 163).ends).toBe(740);
		expect(panel({ height: 900 }, 107)).toEqual({ lift: 0, tall: 709, ends: 880 });
	});

	it('MA-502 QA2-s2: a keyboard takes its room, a browser’s own bar and a page made larger do not', () => {
		const view = (height: number, scale = 1, offsetTop = 0) => ({ height, scale, offsetTop });
		expect(footOf({ height: 1180, tabs: 1103, view: view(780) })).toBe(768);
		expect(footOf({ height: 1180, view: view(740, 1, 40) })).toBe(768);
		expect(footOf({ height: 900, view: view(840) })).toBe(880);
		expect(footOf({ height: 900, view: view(450, 2) })).toBe(880);
	});

	it('MA-502 QA2-s2: a panel is never higher than its room, however little that is', () => {
		for (let height = 200; height < 1300; height += 50)
			for (const keys of [0, 150, 300]) {
				const view = { height: height - keys, scale: 1, offsetTop: 0 };
				const { tall, ends } = panel({ height, tabs: height - 77, view }, 155);
				if (tall > 0)
					expect(ends, `${String(height)} ${String(keys)}`).toBeLessThanOrEqual(Math.min(height - 89, height - keys));
				expect(tall).toBeGreaterThanOrEqual(0);
			}
		expect(liftFor({ top: 155, bottom: 207 }, 0, 207 + 12 + ENOUGH)).toBe(0);
	});
});
