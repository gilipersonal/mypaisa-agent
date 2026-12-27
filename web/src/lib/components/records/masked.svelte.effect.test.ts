// MA-396: a masked document holds privacy mode on while it is drawn, before anything is drawn from it. The effects run
// here as the browser runs them; what the page then draws is in masked.test.ts.
import { flushSync } from 'svelte';
import { describe, expect, it } from 'vitest';
import { PrivacyMode } from '#lib/components/shell/privacy.svelte.ts';
import { hideWhileMasked } from './masked.svelte.ts';

describe('MA-396: amounts hidden while a masked document is drawn', () => {
	it('MA-396 AC1: hidden before the page draws its first figure, whatever the reader chose', () => {
		const privacy = new PrivacyMode(undefined);
		let page = $state.raw<{ masked?: boolean } | undefined>();
		const seen: boolean[] = [];
		const leave = $effect.root(() => {
			hideWhileMasked(privacy, () => [page, undefined]);
			// stands in for the page's template, which is drawn in the same pass, after it
			$effect.pre(() => {
				if (page) seen.push(privacy.on);
			});
		});
		flushSync();
		expect([privacy.on, privacy.forced]).toEqual([false, false]);
		page = { masked: true };
		flushSync();
		expect(seen[0]).toBe(true);
		privacy.toggle();
		expect([privacy.on, privacy.forced], 'the switch cannot show what was never sent').toEqual([true, true]);
		leave();
		expect(privacy.forced, 'the page has gone').toBe(false);
	});

	it('MA-396 AC1: either document holds it, one that is not masked holds nothing, and it lets go with the last', () => {
		const privacy = new PrivacyMode(undefined);
		let page = $state.raw<{ masked?: boolean } | undefined>({ masked: false });
		let record = $state.raw<{ masked?: boolean } | undefined>({});
		const leave = $effect.root(() => {
			hideWhileMasked(privacy, () => [page, record]);
		});
		flushSync();
		expect(privacy.on).toBe(false);
		record = { masked: true };
		flushSync();
		expect(privacy.on).toBe(true);
		page = { masked: true };
		record = undefined;
		flushSync();
		expect(privacy.on).toBe(true);
		page = { masked: false };
		flushSync();
		expect(privacy.on).toBe(false);
		leave();
	});
});
