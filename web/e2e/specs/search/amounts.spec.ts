/** The search on Assets and Debts (MA-502), on household-v5: no amount is cut by the card it stands on. Only a browser can
 * tell: how wide an amount comes out and how wide its card is are both the page's own. */
import type { Page } from '@playwright/test';
import { TestIDs } from '#lib/test-ids.ts';
import { expect, test } from '../../fixtures/test.ts';
import { HomePage } from '../../pages/home.ts';

/** Each page, and what three of its types answer to, so that their cards stand side by side. */
const PAGES = [
	{ name: 'Assets', path: '/assets', word: 'p' },
	{ name: 'Debts', path: '/debts', word: 'home' }
];

/** The types on the screen whose amount ends past the edge of its card, as they are heard, and by how much. */
const cut = (page: Page): Promise<string[]> =>
	page.getByTestId(TestIDs.findType).evaluateAll((cards) =>
		cards.flatMap((card) => {
			const fig = card.querySelector('.fnd-fg');
			if (!fig) return [];
			// in short, the whole amount stands beside it for a screen reader, and takes no room
			const words = document.createRange();
			words.selectNodeContents(fig.querySelector('[aria-hidden]') ?? fig);
			const over = words.getBoundingClientRect().right - card.getBoundingClientRect().right;
			return over > 0.5 ? [`${card.ariaLabel ?? ''}: ${String(Math.ceil(over))} px`] : [];
		})
	);

test.describe('One place to look', () => {
	for (const { name, path, word } of PAGES) {
		// the sweep has the widths between, and runs on Chromium alone
		for (const tag of ['@regression', '@sweep']) {
			test(`MA-502 QA-s1: on ${name} every amount is whole on its card, in pounds and in rupees ${tag}`, async ({
				signedInPage: page
			}) => {
				const field = page.getByTestId(TestIDs.findInput);
				const amounts = page.getByTestId(TestIDs.findType).locator('.fnd-fg');
				await page.goto(path);
				for (const [currency, mark] of [
					['GBP', '£'],
					['INR', '₹']
				] as const) {
					await new HomePage(page).choose(TestIDs.headCurrency, currency);
					// a phone has the field in a sheet of its own
					await page.getByTestId(TestIDs.findOpen).or(field).click();
					for (const typed of ['', word]) {
						await field.fill(typed);
						const where = `${currency}, “${typed}” typed`;
						// not the figures of the currency before it, which may still stand there
						await expect(amounts.nth(1), `${where}: two amounts at least`).toContainText(mark);
						await expect.poll(() => cut(page), { message: where }).toEqual([]);
					}
					await field.fill('');
					await field.press('Escape');
					await expect(amounts).toHaveCount(0);
				}
			});
		}
	}
});
