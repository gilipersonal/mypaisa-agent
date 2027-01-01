/** Home, the home being paid for (MA-504; MA-477, pick a month): selected by its test ids (web/src/lib/test-ids.ts). On a
 * phone the months and the cards are in the sheet at the foot, which stands in the shell, so they are looked for on the
 * whole page and not in Home itself. */
import { expect, type Locator, type Page } from '@playwright/test';
import { formatMoney } from '#lib/formatting/money.ts';
import { TestIDs, type TestID } from '#lib/test-ids.ts';
import type { Home, HomeMonths } from '#lib/wealth/home.ts';
import type { Fig } from '#lib/wealth/overview.ts';

/** An amount as the page writes it: "£319,303", "₹12,98,50,105". */
export function shown(fig: Fig): string {
	return formatMoney(fig.amount, fig.currency, { whole: true });
}

/** Any amount in words drawn or spoken; the day's rate ("£1 = ₹110.18") is public, and is taken out first. */
const RATE = /£1 = [£₹$€][\d.,]+/g;
const AMOUNT = /[£₹$€]\s?\d/;
/** An amount as a pattern finds it: a rupee's or a dollar's sign and the points between its digits are its own. */
const plain = (words: string): string => words.replace(/[$.]/g, '\\$&');

export class HomePage {
	/** The whole of Home: the house with its boards, and on a wide page the cards beside it. */
	readonly hero: Locator;
	/** What a phone's Home has in the sheet at its foot, which stands in the shell and not in the page: the months, and the
	 * cards once it is pulled up. */
	readonly stand: Locator;
	readonly line: Locator;
	readonly month: Locator;
	/** The boards beside the house: what is ours, and what is owed while there is any. */
	readonly ours: Locator;
	readonly owed: Locator;
	/** The way back to today, beside the month; there is none at today. */
	readonly back: Locator;
	/** On to the month the next loan ends in, and on to the last. */
	readonly next: Locator;
	readonly last: Locator;
	/** The small bar that follows a wide page down, while it is shown. Its outer box has no height of its own, so what is
	 * looked for is the group in it, which leaves the page's roles while it is hidden. */
	readonly dock: Locator;
	/** What a press asks for more of, over the page: every loan, one loan, every payout, all the largest. */
	readonly over: Locator;
	/** The storeys, each the way to its kind. */
	readonly kinds: Locator;
	readonly whose: Locator;
	/** The three largest, on their shelf. */
	readonly largest: Locator;
	/** Back to all that is owned, while a member's or a country's part is picked. */
	readonly showAll: Locator;
	/** The leaves of the days that pay out next. */
	readonly leaves: Locator;
	/** The header's Hide amounts, which says whether it is on. */
	readonly hide: Locator;

	constructor(readonly page: Page) {
		this.hero = page.getByTestId(TestIDs.homeHero);
		this.stand = page.getByTestId(TestIDs.sheetStand).filter({ has: page.getByTestId(TestIDs.homeLine) });
		this.line = page.getByTestId(TestIDs.homeLine);
		this.month = page.getByTestId(TestIDs.homeMonth);
		this.ours = page.getByTestId(TestIDs.homeOursHalf);
		this.owed = page.getByTestId(TestIDs.homeOwedHalf);
		this.dock = page.getByTestId(TestIDs.homeDock).getByRole('group');
		this.back = page.getByTestId(TestIDs.homeDockToday).and(page.getByLabel('Back to today'));
		this.next = page.getByTestId(TestIDs.homeNextEnd);
		this.last = page.getByTestId(TestIDs.homeLastMonth);
		this.over = page.getByTestId(TestIDs.sheetOver);
		this.kinds = page.getByTestId(TestIDs.homeKind);
		this.whose = page.getByTestId(TestIDs.homeWhose);
		this.largest = page.locator('.hh-shelf').getByTestId(TestIDs.homeLargest);
		this.showAll = page.getByRole('button', { name: 'Show all that is owned' });
		this.leaves = page.locator('.hh-leaves').getByTestId(TestIDs.homePayout);
		this.hide = page.getByTestId(TestIDs.headHide);
	}

	async open(): Promise<void> {
		await this.page.goto('/');
	}

	/** One of the small bar's three buttons. */
	inDock(id: TestID): Locator {
		return this.dock.getByTestId(id);
	}

	/** On a phone the cards are under the months: the sheet is sent all the way up, or back down, by its own buttons. On a
	 * wide page they are in sight. */
	async sheet(to: 'Low' | 'Half' | 'Full'): Promise<void> {
		if ((await this.stand.count()) === 0) return;
		await this.stand.getByRole('radio', { name: to }).press('Enter');
		await expect(this.stand).toHaveAttribute('data-at', to.toLowerCase());
	}

	/** Opens what is over the page from one of the cards. */
	async openFrom(button: Locator): Promise<void> {
		await this.sheet('Full');
		await button.click();
		await expect(this.over).toBeVisible();
	}

	everyLoan(): Promise<void> {
		return this.openFrom(this.page.getByTestId(TestIDs.homeLoans));
	}

	everyPayout(): Promise<void> {
		return this.openFrom(this.page.getByRole('button', { name: 'Every payout' }));
	}

	async close(): Promise<void> {
		await this.over.getByTestId(TestIDs.sheetClose).click();
		await expect(this.over).toHaveCount(0);
	}

	/** Every loan's row, and every payout's that the page itself has, in the sheet over the page. */
	get loans(): Locator {
		return this.over.getByTestId(TestIDs.homeLoan);
	}

	get payouts(): Locator {
		return this.over.getByTestId(TestIDs.homePayout);
	}

	/** What a pressed payout has opened: one at a time. */
	get story(): Locator {
		return this.over.getByRole('group', { name: /^About / });
	}

	/** One of the three sums: what is ready, what is still to come and what it all comes to. */
	stat(id: string): Locator {
		return this.page.getByTestId(TestIDs.homeStat).and(this.page.locator(`[data-stat="${id}"]`));
	}

	/** Chooses in the header's menu: whose view, or the page's currency. */
	async choose(menu: TestID, id: string): Promise<void> {
		await this.page.getByTestId(menu).click();
		await this.page
			.getByTestId(TestIDs.headChoice)
			.and(this.page.locator(`[data-id="${id}"]`))
			.click();
	}

	/** The document the page is drawn from, asked for as the page asks: what each screen is checked against, so no figure
	 * is typed here. */
	async read(view = 'household', currency = 'GBP'): Promise<{ doc: Home; page: HomeMonths }> {
		const answer = await this.page.request.get(`/v1/home?view=${view}&currency=${currency}`);
		expect(answer.ok(), `GET /v1/home answered ${String(answer.status())}`).toBe(true);
		const doc = (await answer.json()) as Home;
		if (!doc.page) throw new Error('household-v5 has records, so Home answers a page');
		return { doc, page: doc.page };
	}

	/** The whole page stands at month `at`: its name, what is ours and what is owed then, the slider and its spoken words,
	 * and the leaves of the days that have paid out by then. */
	async expectMonth(page: HomeMonths, at: number): Promise<void> {
		const month = page.months[at];
		if (!month) throw new Error(`the line has no month ${String(at)}`);
		await expect(this.month).toContainText(month.label);
		await expect(this.line).toHaveAttribute('aria-valuenow', String(at));
		await expect(this.line).toHaveAttribute('aria-valuetext', new RegExp(`^${month.label}\\b`));
		await expect(this.ours).toHaveAttribute('aria-label', new RegExp(`, ${plain(shown(month.net))}\\b`));
		// a loan is owed until the month it ends in, and with none left its board is gone
		if (page.loans.some((loan) => loan.left[at]))
			await expect(this.owed).toHaveAttribute('aria-label', new RegExp(`, ${plain(shown(month.owed))}\\b`));
		else await expect(this.owed).toHaveCount(0);
		if (at === 0) await expect(this.back).toHaveCount(0);
		else await expect(this.back.first()).toBeAttached();
	}

	/** Every loan as the open sheet lists it at month `at`: its name and what is left of it then. */
	async expectLoans(page: HomeMonths, at: number): Promise<void> {
		await expect(this.loans).toHaveCount(page.loans.length);
		for (const [i, loan] of page.loans.entries()) {
			const left = loan.left[at];
			await expect(this.loans.nth(i)).toContainText(loan.name);
			await expect(this.loans.nth(i)).toContainText(left ? shown(left.fig) : 'Paid off');
		}
	}

	/** Each link and button of a part of the page whose finger's room, as the screen gives it, is under 44 px either way: from its
	 * middle, how far each way a tap still reaches it, whatever is drawn round it or lies over it. */
	async smallTargets(within: Locator): Promise<string[]> {
		return within.evaluate(async (part) => {
			const all = [...part.querySelectorAll<HTMLElement>('a[href], button, [role="slider"]')];
			const small: string[] = [];
			for (const e of all) {
				if (!e.checkVisibility({ visibilityProperty: true }) || e.matches(':disabled, [aria-disabled="true"]'))
					continue;
				e.scrollIntoView({ block: 'center', behavior: 'instant' });
				// The small bar takes its place a frame after a jump.
				for (let i = 0; i < 2; i += 1) await new Promise(requestAnimationFrame);
				const box = e.getBoundingClientRect();
				const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
				const hit = (dx: number, dy: number) => document.elementFromPoint(x + dx, y + dy);
				const reach = (dx: number, dy: number) => {
					let far = 0;
					while (far < 60 && e.contains(hit(dx * (far + 1), dy * (far + 1)))) far += 1;
					return far;
				};
				const name = (e.getAttribute('aria-label') ?? e.textContent).trim();
				const over = hit(0, 0);
				if (!e.contains(over)) {
					small.push(`${name}: covered by ${over?.className.toString() ?? 'nothing'}`);
					continue;
				}
				const [wide, high] = [reach(-1, 0) + reach(1, 0) + 1, reach(0, -1) + reach(0, 1) + 1];
				// a pixel off: a box may start between two
				if (Math.min(wide, high) < 43) small.push(`${name}: ${String(wide)} by ${String(high)}`);
			}
			return small;
		});
	}

	/** Presses a button and looks at the page two frames on: how many of its parts are moving, and what is owed by then. */
	async justAfter(button: Locator): Promise<{ moving: number; owed: string }> {
		return button.evaluate(async (b: HTMLElement, owed) => {
			b.click();
			for (let i = 0; i < 2; i += 1) await new Promise(requestAnimationFrame);
			const moves = (a: Animation) =>
				a.effect instanceof KeyframeEffect && a.effect.getKeyframes().some((k) => 'transform' in k);
			return {
				moving: document.getAnimations().filter((a) => a.playState === 'running' && moves(a)).length,
				owed: document.querySelector(`[data-testid="${owed}"]`)?.textContent ?? ''
			};
		}, TestIDs.homeOwedHalf);
	}

	/** Where on the screen a share of the way along the line is, at half its height. */
	async pointAt(share: number): Promise<{ x: number; y: number }> {
		await this.line.scrollIntoViewIfNeeded();
		const box = await this.line.boundingBox();
		if (!box) throw new Error('the line is not drawn');
		return { x: box.x + box.width * share, y: box.y + box.height / 2 };
	}

	/** The month the slider says it is at. */
	async monthNow(): Promise<number> {
		return Number(await this.line.getAttribute('aria-valuenow'));
	}

	/** How far down the page is scrolled: the shell's main, or the window where it holds the page. */
	scrolled(): Promise<number> {
		return this.page.evaluate(() => Math.max(document.getElementById('main')?.scrollTop ?? 0, window.scrollY));
	}

	/** Every word of the page, drawn or spoken, that still gives an amount away. */
	async amountsGivenAway(): Promise<string[]> {
		const words = await this.page.evaluate(() => {
			const main = document.querySelector('.mp-shell');
			if (!main) return ['no page'];
			const said = ['aria-label', 'aria-valuetext', 'aria-description', 'title', 'alt'];
			const spoken = [...main.querySelectorAll('*')].flatMap((e) => said.map((a) => e.getAttribute(a) ?? ''));
			// Every element with words of its own, read whole, so an amount split over spans is still one amount.
			const drawn = [...main.querySelectorAll('*')]
				.filter((e) => [...e.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && (n.textContent ?? '').trim()))
				.map((e) => e.textContent);
			return [...spoken, ...drawn];
		});
		return [...new Set(words.filter((w) => AMOUNT.test(w.replace(RATE, ''))))];
	}

	/** How tall the whole page is, in the page's own scroller. */
	height(): Promise<number> {
		return this.page.evaluate(() => document.getElementById('main')?.scrollHeight ?? 0);
	}

	/** How many pixels the page is wider than the window, in the page's own scroller and in the window. */
	overflow(): Promise<number> {
		return this.page.evaluate(() => {
			const main = document.getElementById('main');
			const inMain = main ? main.scrollWidth - main.clientWidth : 0;
			return Math.max(inMain, document.documentElement.scrollWidth - window.innerWidth);
		});
	}
}
