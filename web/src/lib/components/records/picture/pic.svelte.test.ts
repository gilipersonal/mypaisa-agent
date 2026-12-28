// MA-489 (1a): what is lit on an asset's page, the line that says it, and what its What if tries.
import { describe, expect, it } from 'vitest';
import type { Picture } from '#lib/wealth/picture.ts';
import { PicState } from './pic.svelte.ts';

const picture: Picture = {
	today: '2026-12-02',
	rest: [{ text: 'At rest.' }],
	says: [{ key: 'own', text: [{ text: 'What is owned.' }] }]
};
const from = {} as HTMLElement;

describe('MA-489 1a: what is lit', () => {
	it('a press lights a part and says it, and the same press puts it out', () => {
		const pic = new PicState(() => picture);
		expect(pic.says).toEqual(picture.rest);
		pic.press('own', from);
		expect(pic.is('own')).toBe(true);
		expect(pic.from).toBe(from);
		expect(pic.says).toEqual([{ text: 'What is owned.' }]);
		pic.press('own');
		expect(pic.lit).toBeUndefined();
		expect(pic.says).toEqual(picture.rest);
	});

	it('a part with no sentence of its own leaves the line at rest', () => {
		const pic = new PicState(() => picture);
		pic.press('loan');
		expect(pic.is('loan')).toBe(true);
		expect(pic.says).toEqual(picture.rest);
	});

	it('a finger along a graph lights as it goes, from nowhere in particular', () => {
		const pic = new PicState(() => picture);
		pic.press('loan', from);
		pic.scrub('own');
		expect([pic.scrubbing, pic.lit, pic.from]).toEqual([true, 'own', undefined]);
		pic.clear();
		expect([pic.scrubbing, pic.lit]).toEqual([false, undefined]);
	});

	it('the What if opens and closes on the record, with nothing lit and nothing tried', () => {
		const pic = new PicState(() => picture);
		pic.press('own');
		pic.ask(true);
		expect([pic.trying, pic.lit, pic.stop]).toEqual([true, undefined, undefined]);
		pic.stop = { say: { text: '8%' }, outs: [] };
		pic.ask(false);
		expect([pic.trying, pic.stop]).toEqual([false, undefined]);
	});
});
