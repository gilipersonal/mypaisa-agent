// MA-489, MA-501: what is read of a graph, and the line under it.
import { describe, expect, it } from 'vitest';
import type { Picture } from '#lib/wealth/picture.ts';
import { PicState } from './pic.svelte.ts';

const picture: Picture = {
	today: '2026-12-21',
	rest: [{ text: 'At rest.' }],
	says: ['rest:1y', 'rest:all', 'at:2026-06-30', 'in'].map((key) => ({ key, text: [{ text: key }] }))
};
const said = (pic: PicState) => pic.says.map((b) => b.text).join('');

describe('MA-501 R1-b1: what is read of a graph', () => {
	it('says the range, the value under a finger, and a figure that was pressed', () => {
		let range = '1y';
		const pic = new PicState(
			() => picture,
			() => range
		);
		expect([said(pic), pic.day]).toEqual(['rest:1y', undefined]);
		range = 'all';
		expect(
			said(
				new PicState(
					() => picture,
					() => range
				)
			)
		).toBe('rest:all');
		pic.scrub('at:2026-06-30');
		expect([said(pic), pic.day, pic.scrubbing]).toEqual(['at:2026-06-30', '2026-06-30', true]);
		pic.press('in');
		expect([said(pic), pic.day, pic.scrubbing, pic.is('in')]).toEqual(['in', undefined, false, true]);
		pic.press('in');
		expect(pic.lit).toBeUndefined();
		pic.scrub('at:2026-06-30');
		pic.clear();
		expect([pic.lit, pic.scrubbing]).toEqual([undefined, false]);
	});

	it('lets go at Escape, and leaves the next one to the page', () => {
		const pic = new PicState(
			() => picture,
			() => 'all'
		);
		let kept = 0;
		const press = (key: string) => {
			pic.key({ key, preventDefault: () => void (kept += 1) });
		};
		pic.scrub('at:2026-06-30');
		press('Enter');
		expect([pic.day, kept]).toEqual(['2026-06-30', 0]);
		press('Escape');
		press('Escape');
		expect([pic.lit, kept]).toEqual([undefined, 1]);
	});

	it('lights the part a figure of the page’s band is about, until something here is pressed', () => {
		const pic = new PicState(
			() => picture,
			() => 'gone',
			() => 'gain'
		);
		expect([pic.is('gain'), pic.lit, said(pic)]).toEqual([true, undefined, '']);
		pic.press('in');
		expect([pic.is('gain'), pic.is('in')]).toEqual([false, true]);
	});
});
