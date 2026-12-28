// MA-489 (1a): what puts an asset's picture back to the record by itself: amounts hidden while a figure is tried, and
// Escape. The effects run here as the browser runs them.
import { flushSync } from 'svelte';
import { describe, expect, it } from 'vitest';
import type { Picture } from '#lib/wealth/picture.ts';
import { PicState } from './pic.svelte.ts';

const picture: Picture = { today: '2026-12-02', rest: [{ text: 'At rest.' }] };

describe('MA-489 1a: back to the record', () => {
	it('hiding amounts ends the What if that is open, and showing them again does not open it', () => {
		let shown = $state(true);
		let pic: PicState | undefined;
		const stop = $effect.root(() => {
			pic = new PicState(
				() => picture,
				() => shown
			);
		});
		flushSync();
		pic?.ask(true);
		if (pic) pic.stop = { say: { text: '8%' }, outs: [] };
		flushSync();
		expect([pic?.trying, pic?.stop?.say.text]).toEqual([true, '8%']);
		shown = false;
		flushSync();
		expect([pic?.trying, pic?.stop]).toEqual([false, undefined]);
		shown = true;
		flushSync();
		expect(pic?.trying).toBe(false);
		stop();
	});

	it('Escape puts the light out, and no other key does', () => {
		const pic = new PicState(() => picture);
		pic.press('own');
		pic.key('Enter');
		expect(pic.lit).toBe('own');
		pic.key('Escape');
		expect(pic.lit).toBeUndefined();
	});
});
