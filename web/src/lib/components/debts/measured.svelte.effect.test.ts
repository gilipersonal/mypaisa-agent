// MA-496, MA-505: when Debts and a debt's own page take the size of what they are laid out by. Each is mounted as the
// browser mounts it, on a page just large enough for it; the pictures, the sheets and the search stand in.
import { openPage, page, resized, draw, type PageElement } from '#lib/components/records/through/testing.ts';
import { flushSync, mount, unmount, type Component } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import DebtCase from './loan/DebtCase.svelte';
import { openDebt } from './loan/open.ts';
import { WHOLE } from './page/cases.ts';
import RangeCase from './page/RangeCase.svelte';
import { SAMPLES } from './samples/samples.ts';

const nothing = vi.hoisted(() => ({ default: () => undefined }));
vi.mock('$app/navigation', () => ({ goto: () => Promise.resolve() }));
vi.mock('#lib/components/loading/CountUp.svelte', () => nothing);
vi.mock('#lib/components/search/Finder.svelte', () => nothing);
vi.mock('#lib/components/sheets/Over.svelte', () => nothing);
vi.mock('#lib/components/sheets/Stand.svelte', () => nothing);
vi.mock('./isle/Isle.svelte', () => nothing);
vi.mock('./ridge/Ridge.svelte', () => nothing);
vi.mock('./sky/Sky.svelte', () => nothing);
vi.mock('./page/Labels.svelte', () => nothing);
vi.mock('../through/Scene.svelte', () => nothing);
vi.mock('../through/Sky.svelte', () => nothing);
vi.mock('../through/Ruler.svelte', () => nothing);

let close: (() => void) | undefined;
afterEach(() => {
	close?.();
	close = undefined;
	page.height = 844;
});
/** Puts one on the page, and gives what it is laid out in. */
function put(made: unknown, props: object, its: string): PageElement {
	const main = openPage(390);
	const shown = mount(made as Component<object>, { target: main as unknown as HTMLElement, props });
	close = () => void unmount(shown);
	flushSync();
	const stage = main.querySelector(its);
	if (!stage) throw new Error(`no ${its} on the page`);
	return stage;
}

describe('MA-501: the pages of debts are laid out by their own size', () => {
	it('MA-501 R2-d2: Debts is measured at once, and in the frame after a box has changed, never while that is told', () => {
		const stage = put(RangeCase, { page: WHOLE }, '.dr-stage');
		const high = () => {
			flushSync();
			return stage.style.getPropertyValue('--th');
		};
		expect(high()).toBe('844px');
		page.height = 700;
		resized(stage);
		expect(high()).toBe('844px');
		draw();
		expect(high()).toBe('700px');
	});
	it('MA-501 R2-d2: so is the island of a debt’s own page', async () => {
		const sheet = SAMPLES.mortgage;
		const { picture } = await openDebt('repays');
		const stage = put(DebtCase, { sheet, picture }, '.dh-stage');
		const fig = () => {
			flushSync();
			return stage.style.getPropertyValue('--fig');
		};
		const was = fig();
		// the longest figure is set wider, as when its own letters have come
		Object.defineProperty(stage.querySelector('.dh-probe'), 'offsetWidth', { value: 2 * page.width });
		resized(stage);
		expect(fig()).toBe(was);
		draw();
		expect(parseFloat(fig())).toBeLessThan(parseFloat(was));
	});
});
