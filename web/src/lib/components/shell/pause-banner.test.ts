/** MA-35 AC5: the banner under a page's head, as the page draws it: its words, its Resume, and the status region that
 * stays when the banner leaves, so a screen reader hears the resume. */
import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { TestIDs } from '#lib/test-ids.ts';
import PauseCase from './PauseCase.svelte';
import { PauseState } from './pause.svelte.ts';

const frame = { paused: true, by: 'a', by_name: 'A', at: '2026-12-02T21:10:00Z', prices: 'Tue 1 Dec close' };
const draw = (pause: PauseState) => render(PauseCase, { props: { pause } }).body.replace(/<!--[^>]*-->/g, '');
const status = (html: string) => /<p class="sr-only" role="status">([^<]*)<\/p>/.exec(html)?.[1];

describe('MA-35 AC5: the pause’s banner on a page', () => {
	it('MA-35 AC5: paused: the banner, an admin’s Resume, and the status region saying it', () => {
		const pause = new PauseState(true, () => undefined);
		pause.apply(frame);
		const html = draw(pause);
		expect(html).toContain(`data-testid="${TestIDs.pauseBanner}"`);
		expect(html).toContain(`data-testid="${TestIDs.pauseBannerResume}"`);
		expect(status(html)).toMatch(/^MyPaisa is paused for the household\. A paused it at 21:10 /);
		// one status region only: the banner itself is not a second one
		expect(html.match(/role="status"/g)).toHaveLength(1);
	});

	it('MA-35 AC5: resumed: the banner leaves, the status region stays and says the runs are back on', () => {
		const pause = new PauseState(true, () => undefined);
		pause.apply(frame);
		pause.apply({ paused: false });
		const html = draw(pause);
		expect(html).not.toContain(`data-testid="${TestIDs.pauseBanner}"`);
		expect(status(html)).toBe('Resumed · Scheduled runs are back on');
	});

	it('MA-35 AC5: a member who is not an admin reads it with no Resume', () => {
		const pause = new PauseState(false, () => undefined);
		pause.apply(frame);
		expect(draw(pause)).not.toContain(`data-testid="${TestIDs.pauseBannerResume}"`);
	});

	it('MA-35 AC5: under 600 px the banner’s Resume is tinted, as the phone’s banner draws it', () => {
		const css = readFileSync(fileURLToPath(new URL('../../styles/basics.css', import.meta.url)), 'utf8');
		const narrow = css.slice(css.indexOf('@container app (max-width: 599px)'));
		const block = narrow.slice(0, narrow.indexOf('\n}\n'));
		expect(block).toMatch(/\.pgb \.mp-btn-primary \{\s*background: var\(--mp-surface-2\);\s*color: var\(--mp-ink\);/);
	});
});
