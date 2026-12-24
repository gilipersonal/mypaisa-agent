/** The pills of every page's head stay inside the page at every width from 600 px (MA-475): the Ask's name shortens
 * first and never loses the word Ask, Household is always whole, and the page never scrolls sideways. The widths are the
 * test's own, so it runs once an engine and appearance, on the desktop projects. */
import type { Page } from '@playwright/test';
import { TestIDs } from '#lib/test-ids.ts';
import { checkpoint, expect, test } from '../../fixtures/test.ts';

const WIDTHS = [600, 640, 768, 900, 1024, 1100, 1148, 1280] as const;
/** Each page, and what its Ask names once it is read: a record's own name is the long one. */
const PAGES = [
	['/', 'Home'],
	['/assets', 'Assets'],
	['/assets/rent_deposit_1', 'Tenancy deposit'],
	['/debts', 'Debts'],
	['/debts/mortgage', 'Mortgage'],
	['/activity', 'Activity'],
	['/audit', 'Audit']
] as const;

/** What is wrong with the head as it is drawn: a pill past its edge, a page that scrolls sideways, a name cut short. */
function faults(page: Page): Promise<string[]> {
	return page.evaluate(async (askId) => {
		await new Promise((settled) => requestAnimationFrame(() => requestAnimationFrame(settled)));
		const bar = document.querySelector('[role="toolbar"][aria-label="How the money is shown"]');
		const head = bar?.parentElement;
		const main = document.getElementById('main');
		const ask = head?.querySelector<HTMLElement>(`[data-testid="${askId}"]`);
		if (!bar || !head || !main || !ask) return ['no head'];
		const pills = [...bar.querySelectorAll<HTMLElement>('button')];
		if (pills.length !== 5) return [`${String(pills.length)} pills`];
		const edge = head.getBoundingClientRect().right + 0.5;
		const out = pills.filter((p) => p.getBoundingClientRect().right > edge).map((p) => `past the edge: ${p.innerText}`);
		if (main.scrollWidth > main.clientWidth) out.push('the page scrolls sideways');
		const cut = [...bar.querySelectorAll('span')].filter((s) => s.scrollWidth > s.clientWidth + 1 && !ask.contains(s));
		out.push(...cut.map((s) => `cut short: ${s.textContent}`));
		if (ask.getBoundingClientRect().width < 95) out.push('the Ask has lost its word');
		return out;
	}, TestIDs.pageAsk);
}

test.describe('the head', () => {
	test('MA-475 AC1: every pill ends inside the page, and no page scrolls sideways, from 600 to 1280 px @regression', async ({
		signedInPage: page,
		isMobile
	}) => {
		test.skip(isMobile, 'under 600 px the head is another layout');
		for (const [path, name] of PAGES) {
			await test.step(path, async () => {
				await page.goto(path);
				await expect(page.getByTestId(TestIDs.pageAsk)).toContainText(`Ask about ${name}`);
				for (const width of WIDTHS) {
					await page.setViewportSize({ width, height: 900 });
					expect(await faults(page), `${path} at ${String(width)} px`).toEqual([]);
				}
			});
		}
		await checkpoint(page, 'head pills');
	});
});
