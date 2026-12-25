/** Home (MA-199; MA-477, pick a month): selected by its test ids (web/src/lib/test-ids.ts). The small bar that
 * follows the page down has an id, and its three buttons, which repeat the panel's, are found in it by their names. */
import { expect, type Locator, type Page } from '@playwright/test';
import { formatMoney } from '#lib/formatting/money.ts';
import { TestIDs, type TestID } from '#lib/test-ids.ts';
import type { Home, HomeMonths } from '#lib/wealth/home.ts';
import type { DisplayCurrency, Fig } from '#lib/wealth/overview.ts';

/** An amount as the page writes it: "£319,303", "₹12,98,50,105". */
export function shown(fig: Fig): string {
	return formatMoney(fig.amount, fig.currency, { whole: true });
}

/** Any amount in words drawn or spoken; the day's rate ("£1 = ₹110.18") is public, and is taken out first. */
const RATE = /£1 = [£₹$€][\d.,]+/g;
const AMOUNT = /[£₹$€]\s?\d/;

export class HomePage {
	/** The panel: total wealth, what is owed, net worth and the line. */
	readonly hero: Locator;
	readonly line: Locator;
	/** The small bar that follows the page down, while it is shown. Its outer box has no height of its own, so what is
	 * looked for is the group in it, which leaves the page's roles while it is hidden. */
	readonly dock: Locator;
	/** The loans the card lists: all of them, or the first few with the rest a tap away. */
	readonly loans: Locator;
	readonly payouts: Locator;
	readonly kinds: Locator;
	readonly whose: Locator;
	readonly largest: Locator;
	/** Show all, on each card a part is picked in. */
	readonly showAll: Locator;
	/** The ring's slices, in the order of the kinds beside it. */
	readonly slices: Locator;
	/** The header's Hide amounts, which says whether it is on. */
	readonly hide: Locator;

	constructor(readonly page: Page) {
		this.hero = page.getByTestId(TestIDs.homeHero);
		this.line = this.hero.getByTestId(TestIDs.homeLine);
		this.dock = page.getByTestId(TestIDs.homeDock).getByRole('group');
		this.loans = page.getByTestId(TestIDs.homeLoan);
		this.payouts = page.getByTestId(TestIDs.homePayout);
		this.kinds = page.getByTestId(TestIDs.homeKind);
		this.whose = page.getByTestId(TestIDs.homeWhose);
		// Seven are written and a phone shows five, so only the rows shown count.
		this.largest = page.getByTestId(TestIDs.homeLargest).filter({ visible: true });
		this.showAll = page.getByTestId(TestIDs.homeShowAll);
		this.slices = page.getByTestId(TestIDs.homeSlice);
		this.hide = page.getByTestId(TestIDs.headHide);
	}

	async open(): Promise<void> {
		await this.page.goto('/');
	}

	inPanel(id: TestID): Locator {
		return this.hero.getByTestId(id);
	}

	/** One of the small bar's three buttons. */
	inDock(id: TestID): Locator {
		return this.dock.getByTestId(id);
	}

	/** The calendar leaf of the day a payout comes on (MA-481): the payouts of one day share it, so it is beside the
	 * payout's row, in their day. */
	leafOf(payout: number): Locator {
		return this.payouts.nth(payout).locator('xpath=ancestor::li[1]').getByTestId(TestIDs.homeDate);
	}

	/** A payout's row, which opens it where it stands (MA-483). */
	rowOf(payout: number): Locator {
		return this.payouts.nth(payout).getByRole('button').first();
	}

	/** What a pressed payout, or a pressed leaf, has opened: one at a time on the whole card. */
	get story(): Locator {
		return this.page.getByRole('group', { name: /^About / });
	}

	/** Chooses in the header's menu: whose view, or the page's currency. */
	async choose(menu: TestID, id: string): Promise<void> {
		await this.page.getByTestId(menu).click();
		await this.page
			.getByTestId(TestIDs.headChoice)
			.and(this.page.locator(`[data-id="${id}"]`))
			.click();
	}

	/** The button that shows the total in another currency. */
	currency(code: DisplayCurrency): Locator {
		return this.inPanel(TestIDs.homeCurrency).and(this.page.locator(`[data-currency="${code}"]`));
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

	/** The whole page stands at month `at`: its name, owed and net worth, the slider and its spoken words, and what is
	 * left of every loan listed, and which payouts have come by then. */
	async expectMonth(page: HomeMonths, at: number): Promise<void> {
		const month = page.months[at];
		if (!month) throw new Error(`the line has no month ${String(at)}`);
		await expect(this.inPanel(TestIDs.homeMonth)).toHaveText(month.label);
		await expect(this.inPanel(TestIDs.homeOwed)).toContainText(shown(month.owed));
		await expect(this.inPanel(TestIDs.homeNet)).toContainText(shown(month.net));
		await expect(this.line).toHaveAttribute('aria-valuenow', String(at));
		await expect(this.line).toHaveAttribute('aria-valuetext', new RegExp(`^${month.label}\\b`));
		// The panel is drawn, so the rows are too: `all` does not wait.
		const rows = await this.loans.all();
		expect(rows.length, 'the loans listed').toBeGreaterThan(0);
		for (const [i, row] of rows.entries()) {
			const loan = page.loans[i];
			if (!loan) throw new Error(`a loan is listed that the api has not named: row ${String(i)}`);
			const left = loan.left[at];
			await expect(row).toContainText(loan.name);
			await expect(row).toContainText(left ? shown(left.fig) : 'Paid off');
		}
		for (const [i, p] of (page.payouts?.items ?? []).entries()) {
			const paid = at > 0 && p.atMonth !== undefined && p.atMonth <= at;
			const row = expect(this.payouts.nth(i), `${p.name}, ${month.label}`);
			await (paid ? row : row.not).toContainText('paid out');
		}
		if (at === 0) await expect(this.inPanel(TestIDs.homeToday)).toBeHidden();
	}

	/** The middle of a slice, on the ring itself: an arc's box is mostly the hole in it. */
	async slice(at: number): Promise<{ x: number; y: number }> {
		await this.slices.first().scrollIntoViewIfNeeded();
		return this.slices.nth(at).evaluate((arc) => {
			if (!(arc instanceof SVGCircleElement)) throw new Error('a slice is a circle');
			const [long = 0, round = 1] = (arc.getAttribute('stroke-dasharray') ?? '').split(' ').map(Number);
			const from = -Number(arc.getAttribute('stroke-dashoffset'));
			const spot = arc.getPointAtLength(((from + long / 2) / round) * arc.getTotalLength());
			const there = spot.matrixTransform(arc.getScreenCTM() ?? new DOMMatrix());
			return { x: there.x, y: there.y };
		});
	}

	/** Each link and button of the page whose finger's room, as the screen gives it, is under 44 px either way: from its
	 * middle, how far each way a tap still reaches it, whatever is drawn round it or lies over it. */
	async smallTargets(): Promise<string[]> {
		return this.page.evaluate(async () => {
			const main = document.getElementById('main');
			const all = [...(main?.querySelectorAll<HTMLElement>('a[href], button, [role="slider"]') ?? [])];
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
		}, TestIDs.homeOwed);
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
			const main = document.getElementById('main');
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
