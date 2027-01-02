/** Home, pick a month (MA-477, docs/backend/home-month-design.md §5), as the home being paid for (MA-504), on household-v5:
 * total wealth and its other currencies, the months slid by mouse, finger and keys, the next loan's end and the last, the
 * way back, the small bar, whose part is shown, Hide amounts, what opens over the page, and a record opened and left again.
 * What the page should show is read from the api's own document, so no figure is typed here. household-v5 has no loan
 * without an end, which the backend's tests and the drawn golden files hold, and no viewer, whose page is drawn here from
 * the backend's own golden file. */
import { fileURLToPath } from 'node:url';
import type { Page } from '@playwright/test';
import { TestIDs } from '#lib/test-ids.ts';
import type { HomePick, Payouts } from '#lib/wealth/home.ts';
import { checkpoint, expect, test } from '../../fixtures/test.ts';
import { HomePage, plain, shown } from '../../pages/home.ts';

/** What a viewer is sent for the made-up household of the boards. */
const VIEWERS_COPY = fileURLToPath(new URL('../../../../backend/tests/golden/home-page/viewer.json', import.meta.url));
const YEAR = 12;

function must<T>(found: T | undefined, what: string): T {
	if (found === undefined) throw new Error(`household-v5 has ${what}`);
	return found;
}

/** The total, the storeys and the largest show one part, and only it is pressed. */
async function expectPart(home: HomePage, part: HomePick): Promise<void> {
	await expect(home.page.getByTestId(TestIDs.homeTotal)).toContainText(shown(part.own.fig));
	const rows = part.largest.rows.slice(0, 3);
	await expect(home.largest).toHaveCount(rows.length);
	for (const [i, row] of rows.entries()) await expect(home.largest.nth(i)).toContainText(shown(row.fig));
	for (const kind of part.own.kinds.filter((k) => k.share > 0)) {
		const storey = home.kinds.filter({ hasText: kind.label });
		await expect(storey).toContainText(shown(kind.fig));
		await expect(storey).toContainText(kind.pct);
	}
	await expect(home.whose.and(home.page.locator('[aria-pressed="true"]'))).toHaveCount(part.id === 'all' ? 0 : 1);
	await expect(home.showAll).toHaveCount(part.id === 'all' ? 0 : 1);
}

/** Every payout, as the sheet lists them: the next ones, then the later ones. */
const everyOne = (payouts: Payouts | undefined) => {
	const { items, rest = [] } = must(payouts, 'deposits that pay out');
	return [...items, ...rest];
};

/** The line of a member or a country. */
function lineOf(home: HomePage, id: string, label: string) {
	return home.whose.filter({ hasText: id === 'country:GB' ? 'UK' : label });
}

async function later(page: Page, key: string, home: HomePage): Promise<void> {
	await home.line.focus();
	await page.keyboard.press(key);
}

test.describe('Home, pick a month', () => {
	test('MA-477 AC1: Home leads with total wealth, and a press shows it in the other currencies @smoke', async ({
		signedInPage: page
	}) => {
		const home = new HomePage(page);
		const { page: doc } = await home.read();
		const pounds = must(
			doc.total.figs.find((f) => f.currency === 'GBP'),
			'a total in pounds'
		);
		const total = page.getByTestId(TestIDs.homeTotal);
		await expect(home.hero.getByRole('heading', { name: doc.total.label })).toBeVisible();
		await expect(total).toContainText(shown(pounds.fig));
		for (const stat of doc.total.stats) await expect(home.stat(stat.id)).toContainText(shown(stat.fig));
		await page.getByTestId(TestIDs.homeCurrencies).click();
		for (const f of doc.total.figs) await expect(home.over).toContainText(shown(f.fig));
		await checkpoint(page, 'home total in other currencies');
		await home.close();
		await expect(total).toContainText(shown(pounds.fig));
	});

	test('MA-477 AC1: the headline opens Assets from the total and Debts from what is owed @regression', async ({
		signedInPage: page
	}) => {
		const home = new HomePage(page);
		await home.ours.click();
		await expect(page).toHaveURL('/assets');
		await expect(home.hero, 'the page has taken Home’s place').toHaveCount(0);
		await page.goBack();
		await expect(home.hero).toBeVisible();
		await home.owed.click();
		await home.over.getByRole('link', { name: 'Open Debts' }).click();
		await expect(page).toHaveURL('/debts');
		await page.goBack();
		await expect(home.hero).toBeVisible();
	});

	test('MA-477 AC2: Home opens on today, with what is ours, what is owed and every loan @smoke', async ({
		signedInPage: page
	}) => {
		const home = new HomePage(page);
		const { page: doc } = await home.read();
		await home.expectMonth(doc, 0);
		await expect(home.line).toHaveRole('slider');
		await expect(home.line).toHaveAttribute('aria-valuemax', String(doc.months.length - 1));
		await expect(home.dock).toBeHidden();
		await home.everyLoan();
		await home.expectLoans(doc, 0);
	});

	test('MA-477 AC2: the last month on the line owes what Debts says is left then @regression', async ({
		signedInPage: page
	}) => {
		const home = new HomePage(page);
		const { page: doc } = await home.read();
		const answer = await page.request.get('/v1/debts?view=household&currency=GBP');
		expect(answer.ok()).toBe(true);
		const debts = (await answer.json()) as {
			summary: { runoff: { months: { label: string; left: { amount: string } }[] } };
		};
		const reading = new Map(debts.summary.runoff.months.map((m) => [m.label, Number(m.left.amount)]));
		for (const at of [1, YEAR, doc.months.length - 1]) {
			const month = must(doc.months[at], `a month ${String(at)}`);
			expect(Number(month.owed.amount), month.label).toBe(reading.get(month.label));
		}
	});

	test('MA-477 AC3: a mouse drags the line, a click keeps the month, and Back to today returns @regression', async ({
		signedInPage: page,
		isMobile
	}) => {
		test.skip(isMobile, 'a phone has no pointer');
		const home = new HomePage(page);
		const { page: doc } = await home.read();
		const last = doc.months.length - 1;
		const near = await home.pointAt(0.25);
		await page.mouse.move(near.x, near.y);
		await home.expectMonth(doc, 0);

		const there = await home.pointAt(0.5);
		await page.mouse.click(there.x, there.y);
		const kept = await home.monthNow();
		expect(Math.abs(kept - last / 2), 'the month is the one under the pointer').toBeLessThanOrEqual(2);
		await page.mouse.move(there.x, 1);
		await home.expectMonth(doc, kept);
		await checkpoint(page, 'home at a month ahead');

		await page.mouse.move(there.x, there.y);
		await page.mouse.down();
		await page.mouse.move(near.x, near.y, { steps: 6 });
		await page.mouse.up();
		const dragged = await home.monthNow();
		expect(Math.abs(dragged - last / 4), 'the month it was let go at').toBeLessThanOrEqual(2);
		await home.expectMonth(doc, dragged);
		await home.back.first().click();
		await home.expectMonth(doc, 0);
	});

	test('MA-477 AC3: the keys move the line by a month and by a year, to each end, and Escape goes back @regression', async ({
		signedInPage: page
	}) => {
		const home = new HomePage(page);
		const { page: doc } = await home.read();
		const last = doc.months.length - 1;
		await home.line.focus();
		for (const [key, at] of [
			['ArrowLeft', 0],
			['ArrowRight', 1],
			['PageUp', 1 + YEAR],
			['ArrowLeft', YEAR],
			['PageDown', 0],
			['End', last],
			['ArrowRight', last],
			['Home', 0],
			['PageUp', YEAR],
			['Escape', 0]
		] as const) {
			await page.keyboard.press(key);
			await home.expectMonth(doc, at);
		}
	});

	test('MA-477 AC3: the pill goes on from one loan’s end to the next, and the flag to the last month @regression', async ({
		signedInPage: page
	}) => {
		const home = new HomePage(page);
		const { page: doc } = await home.read();
		const ends = [...new Set(doc.loans.flatMap((l) => l.atMonth ?? []))].sort((a, b) => a - b);
		for (const at of ends.slice(0, 3)) {
			await home.next.click();
			await home.expectMonth(doc, at);
		}
		await checkpoint(page, 'home at a loan’s end');
		await home.last.click();
		await home.expectMonth(doc, doc.months.length - 1);
		await expect(home.next, 'no loan ends after the last month').toHaveCount(0);
	});

	test('MA-504 R1-f607: at the last loan’s end the pill goes, and the keyboard’s place goes to the line @regression', async ({
		signedInPage: page
	}) => {
		const home = new HomePage(page);
		const { page: doc } = await home.read();
		const ends = [...new Set(doc.loans.flatMap((l) => l.atMonth ?? []))].sort((a, b) => a - b);
		for (const at of ends) {
			await home.next.press('Enter');
			await home.expectMonth(doc, at);
			await expect(at === ends.at(-1) ? home.line : home.next).toBeFocused();
		}
	});

	test('MA-504 QA-h1: a tap on a loan’s cloth opens its sheet once, and it stays open @regression', async ({
		signedInPage: page,
		isMobile
	}) => {
		test.skip(!isMobile, 'a finger, on the phone');
		const home = new HomePage(page);
		const { x, y } = await home.cloth();
		await page.touchscreen.tap(x, y);
		await expect(home.over).toHaveCount(1);
		// what the browser sends after the tap has long come, and a sheet it closed would have gone
		await page.waitForTimeout(1200);
		await expect(home.over).toBeVisible();
		await home.close();
	});

	test('MA-504 QA-h5: in a short, wide window the total, both boards and the months each have their own room @regression', async ({
		signedInPage: page,
		isMobile
	}) => {
		test.skip(!isMobile, 'these are phones on their side, and a laptop at 200% zoom');
		const home = new HomePage(page);
		for (const [width, height] of [
			[667, 375],
			[740, 360],
			[720, 450]
		] as const) {
			await page.setViewportSize({ width, height });
			await expect.poll(() => home.overlaps(), { message: `${String(width)}x${String(height)}` }).toEqual([]);
		}
	});

	test('MA-504 QA-h10: gone back to, the sheet stands as it was left, and by the tab it is low @regression', async ({
		signedInPage: page,
		isMobile
	}) => {
		test.skip(!isMobile, 'a wide page has no sheet');
		const home = new HomePage(page);
		const debts = home.stand.getByRole('link', { name: 'Debts' });
		await home.sheet('Full');
		// brought to where a finger can press it, and not pressed yet
		await debts.click({ trial: true });
		const left = await home.stoodAt();
		expect(left.top, 'it is scrolled').toBeGreaterThan(0);
		await debts.click();
		await expect(home.hero, 'Debts has taken the page').toHaveCount(0);
		await page.goBack();
		await expect.poll(() => home.stoodAt()).toEqual(left);
		await debts.click();
		await expect(home.hero).toHaveCount(0);
		await page.locator('.mp-tabbar').getByRole('link', { name: 'Home' }).click();
		await expect(home.hero).toBeVisible();
		await expect(home.stand).toHaveAttribute('data-at', 'low');
	});

	test('MA-477 AC9: a finger slid along the line keeps the month it is lifted at, and one moving up or down leaves it @regression', async ({
		signedInPage: page,
		isMobile,
		browserName
	}) => {
		test.skip(!isMobile, 'a finger, on the phone');
		test.skip(browserName !== 'chromium', 'only Chromium takes a real finger from the driver');
		const home = new HomePage(page);
		const { page: doc } = await home.read();
		const cdp = await page.context().newCDPSession(page);
		const finger = async (from: { x: number; y: number }, to: { x: number; y: number }): Promise<void> => {
			const steps = 12;
			await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [from] });
			for (let i = 1; i <= steps; i += 1) {
				const at = { x: from.x + ((to.x - from.x) * i) / steps, y: from.y + ((to.y - from.y) * i) / steps };
				await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [at] });
			}
			await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
		};
		await finger(await home.pointAt(0.1), await home.pointAt(0.6));
		const kept = await home.monthNow();
		expect(Math.abs(kept - (doc.months.length - 1) * 0.6), 'the month under the lifted finger').toBeLessThanOrEqual(3);
		await home.expectMonth(doc, kept);

		const start = await home.pointAt(0.3);
		await finger(start, { x: start.x + 4, y: start.y - 200 });
		await home.expectMonth(doc, kept);
	});

	test('MA-477 AC3: a loan’s end, in the sheet of every loan, takes the page to the month it is paid off @regression', async ({
		signedInPage: page
	}) => {
		const home = new HomePage(page);
		const { page: doc } = await home.read();
		await home.everyLoan();
		for (const [i, loan] of doc.loans.entries()) {
			const at = must(loan.atMonth, 'only loans that end');
			const end = home.loans.nth(i).getByTestId(TestIDs.homeDate);
			await expect(end).toContainText(must(loan.endLabel, 'its end'));
			await end.click();
			await home.expectMonth(doc, at);
			await home.expectLoans(doc, at);
		}
		await checkpoint(page, 'home every loan at a loan’s end');
	});

	test('MA-483 AC1: a payout pressed opens only that one, and its month is a press further @regression', async ({
		signedInPage: page
	}) => {
		const home = new HomePage(page);
		const { page: doc } = await home.read();
		const payouts = everyOne(doc.payouts);
		const last = must(doc.payouts, 'deposits that pay out').items.length - 1;
		await home.everyPayout();
		await expect(home.payouts).toHaveCount(payouts.length);
		for (const [i, p] of payouts.entries()) {
			const row = home.payouts.nth(i);
			await expect(row).toContainText(p.place);
			await expect(row).toContainText(shown(p.gets));
			await expect(row).toContainText(p.day);
			await row.click();
			await expect(home.story, 'one is open at a time').toHaveCount(1);
			await expect(row).toHaveAttribute('aria-expanded', 'true');
			await expect(home.story.getByTestId(TestIDs.homeRecord)).toHaveAttribute('href', p.href);
			await home.expectMonth(doc, 0);
			// the way to its month is the same for every one: the first, the last of the next ones and the last of all
			if (p.atMonth === undefined || ![0, last, payouts.length - 1].includes(i)) continue;
			await home.story.getByRole('button', { name: /^See Home in / }).click();
			await expect(home.over, 'another month closes it').toHaveCount(0);
			await home.expectMonth(doc, p.atMonth);
			await home.back.first().click();
			await home.expectMonth(doc, 0);
			await home.everyPayout();
		}
	});

	test('MA-483 AC2: what was put in and earned add up to what is paid, or a sentence says why not @regression', async ({
		signedInPage: page
	}) => {
		const home = new HomePage(page);
		const { page: doc } = await home.read();
		await home.everyPayout();
		for (const [i, p] of everyOne(doc.payouts).entries()) {
			const story = must(p.story, `how ${p.name} came to be`);
			await home.payouts.nth(i).click();
			for (const fig of [story.put, story.earned]) if (fig) await expect(home.story).toContainText(shown(fig));
			if (story.says) await expect(home.story).toContainText(story.says);
			else expect(Number(story.put?.amount) + Number(story.earned?.amount)).toBe(Number(p.gets.amount));
		}
		await page.keyboard.press('Escape');
		await expect(home.over, 'Escape closes it').toHaveCount(0);
	});

	test('MA-477 AC3: the cards stay where they are as the line is slid, whatever is paid by then @regression', async ({
		signedInPage: page
	}) => {
		const home = new HomePage(page);
		const { page: doc } = await home.read();
		await expect(home.leaves.first()).toHaveAttribute('aria-pressed', 'false');
		await later(page, 'End', home);
		await home.expectMonth(doc, doc.months.length - 1);
		await expect(home.leaves.first(), 'its day has paid out').toHaveAttribute('aria-pressed', 'true');
		const paid = await home.height();
		await page.keyboard.press('Home');
		await home.expectMonth(doc, 0);
		expect(await home.height()).toBe(paid);
	});

	test('MA-477 AC3: once the months are off the screen, the small bar holds the month and the way back @regression', async ({
		signedInPage: page,
		isMobile
	}) => {
		test.skip(isMobile, 'on a phone the months are in the sheet’s first line, always in sight');
		// a low window as wide as a small tablet: both columns of cards are under the picture
		await page.setViewportSize({ width: 760, height: 560 });
		const home = new HomePage(page);
		const { page: doc } = await home.read();
		await home.whose.last().scrollIntoViewIfNeeded();
		await expect(home.dock, 'at today there is nothing to go back from').toBeHidden();
		await later(page, 'PageUp', home);
		await home.line.scrollIntoViewIfNeeded();
		await expect(home.dock, 'the months are on the screen').toBeHidden();
		await home.whose.last().scrollIntoViewIfNeeded();
		await expect(home.dock).toBeInViewport();
		await expect(home.dock).toContainText(must(doc.months[YEAR], 'a year ahead').label);
		await home.inDock(TestIDs.homeDockLater).click();
		await expect(home.dock).toContainText(must(doc.months[2 * YEAR], 'two years ahead').label);
		await checkpoint(page, 'home small bar');
		const at = await home.scrolled();
		await home.inDock(TestIDs.homeDockToday).click();
		await expect(home.dock).toBeHidden();
		expect(Math.abs((await home.scrolled()) - at), 'the page stays where it was').toBeLessThanOrEqual(80);
		await home.expectMonth(doc, 0);
	});

	test('MA-477 AC4: a member and a country each show only their part, and All brings back the rest @regression', async ({
		signedInPage: page
	}) => {
		const home = new HomePage(page);
		const { page: doc } = await home.read();
		const all = must(doc.picks[0], 'something owned');
		await home.sheet('Half');
		await expectPart(home, all);
		const [member, country] = [must(all.whose.members[1], 'a member'), must(all.whose.countries[0], 'a country')];
		const pickOf = (id: string) =>
			must(
				doc.picks.find((p) => p.id === id),
				`a pick for ${id}`
			);
		for (const bar of [member, country]) {
			await test.step(bar.label, async () => {
				await home.sheet('Full');
				await lineOf(home, bar.id, bar.label).click();
				await expectPart(home, pickOf(bar.id));
				await checkpoint(page, `home ${bar.label}`);
				await home.sheet('Low');
				await home.showAll.click();
				await expectPart(home, all);
			});
		}
		// The same line twice is the whole again, and a second pick takes the place of the first.
		await home.sheet('Full');
		await lineOf(home, member.id, member.label).click();
		await home.sheet('Full');
		await lineOf(home, country.id, country.label).click();
		await expectPart(home, pickOf(country.id));
		await home.sheet('Full');
		await lineOf(home, country.id, country.label).click();
		await expectPart(home, all);
	});

	test('MA-477 AC4: a part is today’s, so another month is the whole household’s again @regression', async ({
		signedInPage: page
	}) => {
		const home = new HomePage(page);
		const { page: doc } = await home.read();
		const all = must(doc.picks[0], 'something owned');
		const member = must(all.whose.members[0], 'a member');
		await home.sheet('Full');
		await lineOf(home, member.id, member.label).click();
		await expect(home.showAll).toHaveCount(1);
		await later(page, 'PageUp', home);
		await home.expectMonth(doc, YEAR);
		await expectPart(home, all);
		await home.sheet('Full');
		await lineOf(home, member.id, member.label).click();
		await home.expectMonth(doc, 0);
		await expect(home.showAll).toHaveCount(1);
	});

	test('MA-477 AC5: Hide amounts hides every amount, the spoken ones too, at today and a month ahead @regression', async ({
		signedInPage: page
	}) => {
		const home = new HomePage(page);
		const { page: doc } = await home.read();
		expect(await home.amountsGivenAway(), 'the check sees amounts while they are shown').not.toEqual([]);
		await home.hide.click();
		await expect(home.hide).toHaveAttribute('aria-pressed', 'true');
		await expect.poll(() => home.amountsGivenAway()).toEqual([]);
		await later(page, 'PageUp', home);
		await expect(home.month).toContainText(must(doc.months[YEAR], 'a year ahead').label);
		await expect.poll(() => home.amountsGivenAway()).toEqual([]);
		await checkpoint(page, 'home amounts hidden');
		await home.everyLoan();
		await expect.poll(() => home.amountsGivenAway()).toEqual([]);
		await home.close();
		await home.sheet('Low');
		await home.hide.click();
		await home.expectMonth(doc, YEAR);
	});

	test('MA-477 AC5: a viewer’s Home hides every amount and says nothing of what is owed against what is owned @regression', async ({
		signedInPage: page
	}) => {
		await page.route('**/v1/home?*', (route) => route.fulfill({ path: VIEWERS_COPY, contentType: 'application/json' }));
		await page.reload();
		const home = new HomePage(page);
		await expect(home.hero).toBeVisible();
		await expect(home.month).toContainText('Today');
		expect(await home.amountsGivenAway()).toEqual([]);
		await later(page, 'PageUp', home);
		await expect(home.month).not.toContainText('Today');
		expect(await home.amountsGivenAway()).toEqual([]);
		for (const board of [home.ours, home.owed]) {
			await expect(board).not.toContainText(/\d%/);
			await expect(board).not.toHaveAttribute('aria-label', /\d%/);
		}
		// A viewer has nobody's own page, so a member's line says their part and is not pressed; a country's is.
		await expect(home.whose.and(page.locator('div'))).toHaveCount(3);
		await expect(home.whose.and(page.locator('button'))).toHaveCount(2);
		await checkpoint(page, 'home as a viewer');
	});

	test('MA-477 AC6: the page’s currency changes under a month kept, which stays @regression', async ({
		signedInPage: page
	}) => {
		const home = new HomePage(page);
		const { page: pounds } = await home.read();
		const { page: rupees } = await home.read('household', 'INR');
		await later(page, 'PageUp', home);
		await home.expectMonth(pounds, YEAR);
		await home.choose(TestIDs.headCurrency, 'INR');
		await home.expectMonth(rupees, YEAR);
	});

	test('MA-477 AC6: one member’s view shows their own part, with no lines by member @regression', async ({
		signedInPage: page
	}) => {
		const home = new HomePage(page);
		const { doc: household } = await home.read();
		const mine = must(household.views[1], 'a member to look at');
		const { page: doc } = await home.read(mine.id);
		// A month kept on the household's page is not carried to a member's, whose line may be shorter.
		await later(page, 'PageUp', home);
		await home.choose(TestIDs.headView, mine.id);
		await home.expectMonth(doc, 0);
		const all = must(doc.picks[0], 'something owned');
		expect(all.whose.members).toEqual([]);
		const { length } = all.whose.countries;
		await expect(home.whose, 'one country alone is no split').toHaveCount(length > 1 ? length : 0);
		await expectPart(home, all);
	});

	test('MA-477 AC8: a loan’s, a deposit’s and an asset’s name each open the record, and Home comes back at today @regression', async ({
		signedInPage: page
	}) => {
		const home = new HomePage(page);
		const { page: doc } = await home.read();
		const loan = must(doc.loans[0], 'a loan');
		const payout = must(doc.payouts?.items[0], 'a deposit that pays out');
		const asset = must(doc.picks[0]?.largest.rows[0], 'an asset');
		const kind = must(doc.picks[0]?.own.kinds[0], 'a kind');
		await later(page, 'PageUp', home);
		await home.expectMonth(doc, YEAR);
		const ways: [string, () => Promise<void>][] = [
			[
				loan.href,
				async () => {
					await home.everyLoan();
					await home.loans.first().getByRole('link').click();
				}
			],
			[
				payout.href,
				async () => {
					await home.everyPayout();
					await home.payouts.first().click();
					await home.story.getByTestId(TestIDs.homeRecord).click();
				}
			],
			[
				asset.href,
				async () => {
					await home.sheet('Full');
					await home.largest.first().click();
				}
			],
			[
				`/assets/kind/${kind.id.replace('kind:', '')}`,
				async () => {
					await home.sheet('Full');
					await home.kinds.filter({ hasText: kind.label }).click();
				}
			]
		];
		for (const [href, go] of ways) {
			await test.step(href, async () => {
				await go();
				await expect(page).toHaveURL(href);
				await expect(home.hero, 'the record has taken the page').toHaveCount(0);
				await page.goBack();
				await expect(page).toHaveURL('/');
				await home.expectMonth(doc, 0);
			});
		}
	});

	test('MA-477 AC10: every link and button of Home is a finger wide and high, with a part picked too @regression', async ({
		signedInPage: page,
		isMobile
	}) => {
		test.skip(!isMobile, 'a finger, on the phone');
		const home = new HomePage(page);
		const { page: doc } = await home.read();
		expect(await home.smallTargets(home.hero), 'the picture and its boards').toEqual([]);
		await later(page, 'PageUp', home);
		await home.expectMonth(doc, YEAR);
		await home.sheet('Full');
		expect(await home.smallTargets(home.stand), 'the sheet, a year ahead').toEqual([]);
		await home.whose.first().click();
		await expect(home.showAll).toBeVisible();
		await home.sheet('Low');
		expect(await home.smallTargets(home.hero), 'with a member picked').toEqual([]);
	});

	test('MA-477 AC10: under Reduce Motion a month picked is there at once, and nothing moves @regression', async ({
		signedInPage: page
	}) => {
		const home = new HomePage(page);
		const { page: doc } = await home.read();
		const ends = [...new Set(doc.loans.flatMap((l) => l.atMonth ?? []))].sort((a, b) => a - b);
		const [first, second] = [must(ends[0], 'a loan that ends'), must(ends[1], 'another that ends later')];
		expect((await home.justAfter(home.next)).moving, 'the check sees the page move').toBeGreaterThan(0);
		await home.expectMonth(doc, first);
		await page.emulateMedia({ reducedMotion: 'reduce' });
		const after = await home.justAfter(home.next);
		expect(after.owed).toContain(shown(must(doc.months[second], 'its month').owed));
		expect(after.moving).toBe(0);
	});

	test('MA-477 AC11: nothing on Home creates, corrects or deletes anything @regression', async ({
		signedInPage: page
	}) => {
		const main = page.locator('#main');
		await expect(new HomePage(page).hero).toBeVisible();
		await expect(main.locator('form, input, textarea, select, [contenteditable]')).toHaveCount(0);
		await expect(main.getByRole('button', { name: /\b(add|new|create|correct|edit|delete|remove)\b/i })).toHaveCount(0);
	});

	test('MA-477 AC7: Home fits the window with no sideways scroll, at today and at the last month @sweep', async ({
		signedInPage: page
	}) => {
		const home = new HomePage(page);
		const { page: doc } = await home.read();
		await home.expectMonth(doc, 0);
		expect(await home.overflow(), 'pixels Home is wider than the window by, today').toBeLessThanOrEqual(0);
		await checkpoint(page, 'home at width, today');
		await home.line.focus();
		await page.keyboard.press('End');
		await home.expectMonth(doc, doc.months.length - 1);
		await home.choose(TestIDs.headCurrency, 'INR');
		await expect(home.line).toHaveAttribute('aria-valuenow', String(doc.months.length - 1));
		expect(await home.overflow(), 'pixels Home is wider than the window by, at the last month').toBeLessThanOrEqual(0);
		await checkpoint(page, 'home at width, the last month');
	});

	test('MA-504 QA-h3: every word of Home’s cards has its own room at this width, in pounds and in rupees @sweep', async ({
		signedInPage: page
	}) => {
		const home = new HomePage(page);
		const { doc } = await home.read();
		const mine = must(doc.views[1], 'a member to look at').id;
		for (const view of [doc.view, mine]) {
			await home.choose(TestIDs.headView, view);
			for (const currency of ['GBP', 'INR']) {
				await home.choose(TestIDs.headCurrency, currency);
				await home.expectMonth((await home.read(view, currency)).page, 0);
				await home.sheet('Full');
				await expect.poll(() => home.crowded(), { message: `${view} in ${currency}` }).toEqual([]);
				await home.sheet('Low');
			}
		}
	});

	test('MA-504 CQ-77: an amount is found as it is written, whatever marks a pattern would read in it @regression', () => {
		const marks = String.raw`£1,178.50 (₹12.99) $5 ^ * + ? [a] {2} a|b \ \d`;
		expect(new RegExp(`^${plain(marks)}$`).test(marks)).toBe(true);
		expect(new RegExp(`^${plain('1.5')}$`).test('1x5')).toBe(false);
		expect(new RegExp(`^${plain(String.raw`\d`)}$`).test('5')).toBe(false);
	});
});
