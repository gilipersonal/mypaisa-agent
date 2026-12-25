// MA-477: a page holds privacy mode from an effect while its document is masked (HomePage). The hold counts itself, so an
// effect that also read the count would run itself again for ever: this runs the effect as the browser does.
import { flushSync } from 'svelte';
import { describe, expect, it } from 'vitest';
import { PrivacyMode } from './privacy.svelte.ts';

describe('MA-477 AC5: privacy mode held by a page', () => {
	it('MA-477 AC5: an effect that holds it runs once, lets go with its document, and holds again', () => {
		const mode = new PrivacyMode(undefined);
		let masked = $state(true);
		let runs = 0;
		const leave = $effect.root(() => {
			$effect(() => {
				runs += 1;
				if (masked) return mode.hold();
			});
		});
		flushSync();
		expect([runs, mode.on, mode.forced]).toEqual([1, true, true]);
		masked = false;
		flushSync();
		expect([runs, mode.on, mode.forced]).toEqual([2, false, false]);
		masked = true;
		flushSync();
		expect([runs, mode.on]).toEqual([3, true]);
		leave();
		expect(mode.on, 'the page has gone').toBe(false);
	});
});
