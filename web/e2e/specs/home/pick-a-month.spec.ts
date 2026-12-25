/** Home, pick a month (MA-477, docs/backend/home-month-design.md §5), on household-v5: total wealth in each currency, the
 * line of what is owed slid by mouse, finger and keys, a loan's end and a deposit's day, the way back, the small bar, one
 * part of what is owned at a time, Hide amounts, and a record opened and left again. What the page should show is read
 * from the api's own document, so no figure is typed here. household-v5 has no loan without an end, which the backend's
 * tests and the drawn golden files hold, and no viewer, whose page is drawn here from the backend's own golden file. */
import { fileURLToPath } from 'node:url';
import type { Page } from '@playwright/test';
import { TestIDs } from '#lib/test-ids.ts';
import type { HomePick } from '#lib/wealth/home.ts';
import { checkpoint, expect, test } from '../../fixtures/test.ts';
import { HomePage, shown } from '../../pages/home.ts';

/** What a viewer is sent for the made-up household of the boards. */
const VIEWERS_COPY = fileURLToPath(new URL('../../../../backend/tests/golden/home-page/viewer.json', import.meta.url));
/** A phone lists five of Largest, and a page of 820 px and over seven: the suite's own widths are one or the other. */
const PHONE_UNDER = 600;
const YEAR = 12;

function onPhone(page: Page): boolean {
	return (page.viewportSize()?.width ?? 0) < PHONE_UNDER;
}

function must<T>(found: T | undefined, what: string): T {
	if (found === undefined) throw new Error(`household-v5 has ${what}`);
	return found;
}

/** The three cards of what is owned show one part: its bars, its rows, and nothing else lit. */
async function expectPart(home: HomePage, part: HomePick): Promise<void> {
	const rows = part.largest.rows.slice(0, onPhone(home.page) ? 5 : 7);
	await expect(home.largest).toHaveCount(rows.length);
	for (const [i, row] of rows.entries()) {
		await expect(home.largest.nth(i)).toContainText(row.name);
		await expect(home.largest.nth(i)).toContainText(shown(row.fig));
	}
	for (const [bars, parts] of [
		[home.kinds, part.own.kinds],
		[home.whose, [...part.whose.members, ...part.whose.countries]]
	] as const) {
		for (const x of parts.filter((p) => p.share > 0)) {
			const bar = bars.filter({ hasText: x.label });
			await expect(bar).toContainText(shown(x.fig));
			await expect(bar).toContainText(x.pct);
			await expect(bar).toHaveAttribute('aria-pressed', String(x.id === part.id));
		}
	}
	if (part.id === 'all') await expect(home.showAll).toHaveCount(0);
	else await expect(home.showAll, 'on each of the three cards').toHaveCount(3);
}

test.describe('Home, pick a month', () => {
	test('MA-477 AC1: Home leads with total wealth, and a tap shows it in rupees and back in pounds @smoke', async ({
		signedInPage: page
	}) => {
		const home = new HomePage(page);
		const { page: doc } = await home.read();
		const pounds = must(
			doc.total.figs.find((f) => f.currency === 'GBP'),
			'a total in pounds'
		);
		const rupees = must(
			doc.total.figs.find((f) => f.currency === 'INR'),
			'a total in rupees'
		);
		const total = home.inPanel(TestIDs.homeTotal);
		await expect(home.inPanel(TestIDs.homeAssets)).toContainText(doc.total.label);
		await expect(total).toContainText(shown(pounds.fig));
		for (const stat of doc.total.stats) {
			await expect(home.inPanel(TestIDs.homeStat).filter({ hasText: stat.label })).toContainText(shown(stat.fig));
		}
		await home.currency('INR').click();
		await expect(total).toContainText(shown(rupees.fig));
		// Only the headline changes: what is owed stays in the page's own currency.
		await home.expectMonth(doc, 0);
		await checkpoint(page, 'home total in rupees');
		await home.currency('GBP').click();
		await expect(total).toContainText(shown(pounds.fig));
	});

	test('MA-477 AC1: the headline opens Assets from the total and Debts from what is owed @regression', async ({
		signedInPage: page
	}) => {
		const home = new HomePage(page);
		for (const [link, href] of [
			[TestIDs.homeAssets, '/assets'],
			[TestIDs.homeDebts, '/debts']
		] as const) {
			await test.step(href, async () => {
				await home.inPanel(link).click();
				await expect(page).toHaveURL(href);
				await expect(home.hero, 'the page has taken Home’s place').toHaveCount(0);
				await page.goBack();
				await expect(home.hero).toBeVisible();
			});
		}
	});

	test('MA-477 AC2: Home opens on today, with what is owed, net worth and every loan @smoke', async ({
		signedInPage: page
	}) => {
		const home = new HomePage(page);
		const { page: doc } = await home.read();
		await home.expectMonth(doc, 0);
		await expect(home.line).toHaveRole('slider');
		await expect(home.line).toHaveAttribute('aria-valuemax', String(doc.months.length - 1));
		await expect(home.inPanel(TestIDs.homeEarlier)).toBeDisabled();
		await expect(home.dock).toBeHidden();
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

	test('MA-477 AC3: a mouse reads the line as it moves, a click keeps the month, and Back to today returns @regression', async ({
		signedInPage: page,
		isMobile
	}) => {
		test.skip(isMobile, 'a phone has no pointer to hover with');
		const home = new HomePage(page);
		const { page: doc } = await home.read();
		const last = doc.months.length - 1;
		const near = await home.pointAt(0.25);
		await page.mouse.move(near.x, near.y);
		await expect.poll(() => home.monthNow()).toBeGreaterThan(0);
		await home.expectMonth(doc, await home.monthNow());
		// Leaving the line puts back the month kept, which is still today.
		await page.mouse.move(near.x, 1);
		await home.expectMonth(doc, 0);

		const there = await home.pointAt(0.5);
		await page.mouse.click(there.x, there.y);
		const kept = await home.monthNow();
		expect(Math.abs(kept - last / 2), 'the month is the one under the pointer').toBeLessThanOrEqual(2);
		await page.mouse.move(there.x, 1);
		await home.expectMonth(doc, kept);
		await expect(home.hero.getByText(doc.total.kept)).toBeVisible();
		await checkpoint(page, 'home at a month ahead');
		await home.inPanel(TestIDs.homeToday).click();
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

	test('MA-477 AC3: the arrows step a year and stop at each end @regression', async ({ signedInPage: page }) => {
		const home = new HomePage(page);
		const { page: doc } = await home.read();
		const last = doc.months.length - 1;
		await home.inPanel(TestIDs.homeLater).click();
		await home.expectMonth(doc, YEAR);
		// Twice at once: neither press is lost.
		await home.inPanel(TestIDs.homeLater).dblclick();
		await home.expectMonth(doc, Math.min(last, 3 * YEAR));
		await home.inPanel(TestIDs.homeEarlier).click();
		await home.expectMonth(doc, 2 * YEAR);
		await home.line.focus();
		await page.keyboard.press('End');
		await expect(home.inPanel(TestIDs.homeLater)).toBeDisabled();
	});

	test('MA-477 AC9: a finger slid along the line keeps the month it is lifted at, and one moving down scrolls the page @regression', async ({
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

		const before = await home.scrolled();
		const start = await home.pointAt(0.3);
		await finger(start, { x: start.x, y: start.y - 200 });
		await expect.poll(() => home.scrolled(), 'the page scrolls under the finger').toBeGreaterThan(before + 50);
		await home.expectMonth(doc, kept);
	});

	test('MA-477 AC3: a loan’s end takes the page to the month it is paid off @regression', async ({
		signedInPage: page
	}) => {
		const home = new HomePage(page);
		const { page: doc } = await home.read();
		const ending = doc.loans.filter((l) => l.atMonth !== undefined);
		const loan = must(ending[0], 'a loan that ends');
		const end = home.inPanel(TestIDs.homeLoanEnd).filter({ hasText: loan.short }).first();
		await expect(end).toContainText(must(loan.endLabel, 'its end'));
		await end.click();
		await home.expectMonth(doc, must(loan.atMonth, 'its month'));
		// The same from the end button of every loan, and from the loan's own row.
		await expect(home.inPanel(TestIDs.homeLoanEnd)).toHaveCount(ending.length);
		for (const [i, row] of (await home.loans.all()).entries()) {
			await row.getByTestId(TestIDs.homeDate).click();
			await home.expectMonth(doc, must(doc.loans[i]?.atMonth, 'its month'));
		}
		await checkpoint(page, 'home at a loan’s end');
	});

	test('MA-477 AC2: every loan is a tap away when the card lists only the first @regression', async ({
		signedInPage: page
	}) => {
		const home = new HomePage(page);
		const { page: doc } = await home.read();
		expect(doc.loans.length, 'household-v5 owes more loans than the card lists').toBeGreaterThan(
			await home.loans.count()
		);
		await page.getByRole('button', { name: `Show all ${String(doc.loans.length)} loans` }).click();
		const rows = page.getByTestId(TestIDs.longList).getByTestId(TestIDs.homeLoan);
		await expect(rows).toHaveCount(doc.loans.length);
		for (const [i, loan] of doc.loans.entries()) {
			await expect(rows.nth(i)).toContainText(loan.name);
			await expect(rows.nth(i)).toContainText(loan.ends);
		}
		await page.getByTestId(TestIDs.longListClose).click();
		await home.expectMonth(doc, 0);
	});

	test('MA-483 AC1: a payout pressed opens only that one, and its month is a press further @regression', async ({
		signedInPage: page
	}) => {
		const home = new HomePage(page);
		const { page: doc } = await home.read();
		const payouts = must(doc.payouts, 'deposits that pay out');
		await expect(home.payouts).toHaveCount(payouts.items.length);
		for (const [i, p] of payouts.items.entries()) {
			const row = home.payouts.nth(i);
			await expect(row).toContainText(p.place);
			await expect(row).toContainText(shown(p.gets));
			await expect(home.leafOf(i)).toHaveAccessibleName(new RegExp(`^${p.day}, `));
			await home.rowOf(i).click();
			await expect(home.story, 'one is open at a time').toHaveCount(1);
			await expect(home.rowOf(i)).toHaveAttribute('aria-expanded', 'true');
			await expect(home.story.getByTestId(TestIDs.homeRecord)).toHaveAttribute('href', p.href);
			await home.expectMonth(doc, 0);
			if (p.atMonth === undefined) continue;
			await home.story.getByRole('button', { name: /^See Home in / }).click();
			await home.expectMonth(doc, p.atMonth);
			await expect(home.story, 'another month closes it').toHaveCount(0);
			await home.inPanel(TestIDs.homeToday).click();
			await home.expectMonth(doc, 0);
		}
	});

	test('MA-483 AC2: what was put in and earned add up to what is paid, or a sentence says why not @regression', async ({
		signedInPage: page
	}) => {
		const home = new HomePage(page);
		const { page: doc } = await home.read();
		for (const [i, p] of must(doc.payouts, 'deposits that pay out').items.entries()) {
			const story = must(p.story, `how ${p.name} came to be`);
			await home.rowOf(i).click();
			for (const fig of [story.put, story.earned]) if (fig) await expect(home.story).toContainText(shown(fig));
			if (story.says) await expect(home.story).toContainText(story.says);
			else expect(Number(story.put?.amount) + Number(story.earned?.amount)).toBe(Number(p.gets.amount));
		}
		await page.keyboard.press('Escape');
		await expect(home.story, 'Escape closes it').toHaveCount(0);
	});

	test('MA-477 AC3: the cards stay where they are as the line is slid, whatever is paid by then @regression', async ({
		signedInPage: page
	}) => {
		const home = new HomePage(page);
		const { page: doc } = await home.read();
		const first = must(doc.payouts?.items[0], 'a deposit that pays out');
		await expect(home.rowOf(0)).toContainText(first.place);
		await home.line.focus();
		await page.keyboard.press('End');
		await home.expectMonth(doc, doc.months.length - 1);
		const paid = await home.height();
		await page.keyboard.press('Home');
		await home.expectMonth(doc, 0);
		expect(await home.height()).toBe(paid);
	});

	test('MA-477 AC3: once the panel is off the screen, the small bar holds the month and the way back @regression', async ({
		signedInPage: page
	}) => {
		const home = new HomePage(page);
		const { page: doc } = await home.read();
		await home.largest.last().scrollIntoViewIfNeeded();
		await expect(home.hero).not.toBeInViewport();
		await expect(home.dock, 'at today there is nothing to go back from').toBeHidden();
		await home.hero.scrollIntoViewIfNeeded();
		await home.inPanel(TestIDs.homeLater).click();
		await expect(home.dock, 'the panel is on the screen').toBeHidden();
		await home.largest.last().scrollIntoViewIfNeeded();
		await expect(home.dock).toBeVisible();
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

	test('MA-477 AC4: a kind, a member and a country each show only their part, and Show all brings back the rest @regression', async ({
		signedInPage: page
	}) => {
		const home = new HomePage(page);
		const { page: doc } = await home.read();
		const all = must(doc.picks[0], 'something owned');
		await expectPart(home, all);
		for (const [bars, parts] of [
			[home.kinds, all.own.kinds],
			[home.whose, all.whose.members],
			[home.whose, all.whose.countries]
		] as const) {
			const bar = must(parts[parts.length - 1], 'a part to pick');
			const pick = must(
				doc.picks.find((p) => p.id === bar.id),
				`a pick for ${bar.id}`
			);
			await test.step(bar.label, async () => {
				await bars.filter({ hasText: bar.label }).click();
				await expectPart(home, pick);
				await checkpoint(page, `home ${bar.label}`);
				await home.showAll.first().click();
				await expectPart(home, all);
			});
		}
		// The same bar twice is the whole again, and a second pick takes the place of the first.
		const [first, second] = [must(all.own.kinds[0], 'a kind'), must(all.whose.members[0], 'a member')];
		await home.kinds.filter({ hasText: first.label }).click();
		await home.whose.filter({ hasText: second.label }).click();
		await expectPart(
			home,
			must(
				doc.picks.find((p) => p.id === second.id),
				'its pick'
			)
		);
		await home.whose.filter({ hasText: second.label }).click();
		await expectPart(home, all);
	});

	test('MA-477 AC9: a slice of the ring lights its kind under a mouse, and a tap picks it @regression', async ({
		signedInPage: page,
		isMobile
	}) => {
		const home = new HomePage(page);
		const { page: doc } = await home.read();
		const all = must(doc.picks[0], 'something owned');
		await expect(home.slices).toHaveCount(all.own.kinds.length);
		const most = Math.max(...all.own.kinds.map((k) => k.share));
		const at = all.own.kinds.findIndex((k) => k.share === most);
		const kind = must(all.own.kinds[at], 'a largest kind');
		const pick = must(
			doc.picks.find((p) => p.id === kind.id),
			'its pick'
		);
		const spot = await home.slice(at);
		if (isMobile) await page.touchscreen.tap(spot.x, spot.y);
		else {
			await page.mouse.move(spot.x, spot.y);
			await expect(home.kinds.nth(at), 'lit under the mouse').toHaveClass(/\bon\b/);
			await expect(home.kinds.nth(at), 'and not picked yet').toHaveAttribute('aria-pressed', 'false');
			await page.mouse.click(spot.x, spot.y);
		}
		await expectPart(home, pick);
	});

	test('MA-477 AC4: a part picked stays picked while the month moves @regression', async ({ signedInPage: page }) => {
		const home = new HomePage(page);
		const { page: doc } = await home.read();
		const kind = must(doc.picks[0]?.own.kinds[0], 'a kind');
		const pick = must(
			doc.picks.find((p) => p.id === kind.id),
			'its pick'
		);
		await home.kinds.filter({ hasText: kind.label }).click();
		await home.inPanel(TestIDs.homeLater).click();
		await home.expectMonth(doc, YEAR);
		await expectPart(home, pick);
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
		await home.inPanel(TestIDs.homeLater).click();
		await expect(home.inPanel(TestIDs.homeMonth)).toHaveText(must(doc.months[YEAR], 'a year ahead').label);
		await expect.poll(() => home.amountsGivenAway()).toEqual([]);
		await home.currency('INR').click();
		await home.kinds.first().click();
		await expect.poll(() => home.amountsGivenAway()).toEqual([]);
		await checkpoint(page, 'home amounts hidden');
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
		await expect(home.inPanel(TestIDs.homeMonth)).toHaveText('Today');
		expect(await home.amountsGivenAway()).toEqual([]);
		await home.inPanel(TestIDs.homeLater).click();
		await expect(home.inPanel(TestIDs.homeMonth)).not.toHaveText('Today');
		expect(await home.amountsGivenAway()).toEqual([]);
		await expect(home.hero).not.toContainText(/\d%/);
		// A viewer has nobody's own page, so a member's bar says their share and is not pressed; a country's is.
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
		await home.inPanel(TestIDs.homeLater).click();
		await home.expectMonth(pounds, YEAR);
		await home.choose(TestIDs.headCurrency, 'INR');
		await home.expectMonth(rupees, YEAR);
	});

	test('MA-477 AC6: one member’s view shows their own part, with no bars by member @regression', async ({
		signedInPage: page
	}) => {
		const home = new HomePage(page);
		const { doc: household } = await home.read();
		const mine = must(household.views[1], 'a member to look at');
		const { page: doc } = await home.read(mine.id);
		// A month kept on the household's page is not carried to a member's, whose line may be shorter.
		await home.inPanel(TestIDs.homeLater).click();
		await home.choose(TestIDs.headView, mine.id);
		await home.expectMonth(doc, 0);
		const all = must(doc.picks[0], 'something owned');
		expect(all.whose.members).toEqual([]);
		await expect(home.whose).toHaveCount(all.whose.countries.length);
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
		await home.inPanel(TestIDs.homeLater).click();
		await home.expectMonth(doc, YEAR);
		for (const [link, href] of [
			[home.loans.first().getByRole('link'), loan.href],
			[home.story.getByTestId(TestIDs.homeRecord), payout.href],
			[home.largest.first(), asset.href]
		] as const) {
			await test.step(href, async () => {
				if (href === payout.href) await home.rowOf(0).click();
				await link.click();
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
		expect(await home.smallTargets(), 'today').toEqual([]);
		await home.inPanel(TestIDs.homeLater).click();
		await home.kinds.first().click();
		await expect(home.showAll.first()).toBeVisible();
		expect(await home.smallTargets(), 'a year ahead, with a kind picked').toEqual([]);
	});

	test('MA-477 AC10: under Reduce Motion a month picked is there at once, and nothing moves @regression', async ({
		signedInPage: page
	}) => {
		const home = new HomePage(page);
		const { page: doc } = await home.read();
		const later = home.inPanel(TestIDs.homeLater);
		expect((await home.justAfter(later)).moving, 'the check sees the page move').toBeGreaterThan(0);
		await home.expectMonth(doc, YEAR);
		await page.emulateMedia({ reducedMotion: 'reduce' });
		const after = await home.justAfter(later);
		expect(after.owed).toContain(shown(must(doc.months[2 * YEAR], 'two years ahead').owed));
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
		await home.currency('INR').click();
		expect(await home.overflow(), 'pixels Home is wider than the window by, at the last month').toBeLessThanOrEqual(0);
		await checkpoint(page, 'home at width, the last month');
	});
});
