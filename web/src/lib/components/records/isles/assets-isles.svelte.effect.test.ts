// MA-497 (3a): when Assets takes the size of what it is laid out by. It is mounted as the browser mounts it, on a page just
// large enough for it; the picture, the sheet and the search stand in. The household is made up.
import { openPage, page, resized, draw } from '../through/testing.ts';
import { flushSync, mount, unmount, type Component } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import AssetsIslesCase from './AssetsIslesCase.svelte';
import { pageOf } from './made-up.ts';

const nothing = vi.hoisted(() => ({ default: () => undefined }));
vi.mock('$app/navigation', () => ({ goto: () => Promise.resolve() }));
vi.mock('#lib/components/isles/Islands.svelte', () => nothing);
vi.mock('#lib/components/isles/Picker.svelte', () => nothing);
vi.mock('#lib/components/search/Finder.svelte', () => nothing);
vi.mock('#lib/components/sheets/Over.svelte', () => nothing);
vi.mock('#lib/components/sheets/Stand.svelte', () => nothing);
vi.mock('../change/Lit.svelte', () => nothing);

let close: (() => void) | undefined;
afterEach(() => {
	close?.();
	close = undefined;
	page.height = 844;
});

describe('MA-501: Assets is laid out by its own size', () => {
	it('MA-501 R2-d2: it is measured at once, and in the frame after a box has changed, never while that is told', () => {
		const main = openPage(390);
		const made = mount(AssetsIslesCase as unknown as Component<object>, {
			target: main as unknown as HTMLElement,
			props: { page: pageOf() }
		});
		close = () => void unmount(made);
		flushSync();
		const stage = main.querySelector('.asl-stage');
		if (!stage) throw new Error('the page has no picture');
		const high = () => {
			flushSync();
			return stage.style.getPropertyValue('height');
		};
		expect(high()).toBe('844px');
		page.height = 700;
		resized(stage);
		expect(high()).toBe('844px');
		draw();
		expect(high()).toBe('700px');
		// a scroll that has ended is no change of size: it is read at once
		page.height = 720;
		main.fire('scrollend');
		expect(high()).toBe('720px');
	});
});
