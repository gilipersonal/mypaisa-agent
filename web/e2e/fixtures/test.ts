/** The e2e suite's one `test` (MA-304): Playwright's, with household-v5's admin signed in through the local stack's stub
 * mode (MA-185, auth-design §6.4 and §6.7), and `checkpoint`, which every spec calls at each screen worth capturing. On the laptop a checkpoint is a plain screenshot in test-results; in
 * GitHub's QA run (`pnpm test:qa`) it runs axe and takes Argos's capture, from qa.ci.ts, the one file that imports axe
 * (MA-362: no axe on the laptop; scripts/web_gates.sh counts its importers). */
import { test as base, expect, type Page } from '@playwright/test';
import household from '#lib/stub/household-v5.json' with { type: 'json' };
import { HomePage } from '../pages/home.ts';

/** Who the suite signs in as: household-v5's admin, read from the figure set itself so no name is written here. */
export const E2E_MEMBER: string = (household.members.find((m) => m.admin) ?? household.members[0])?.id ?? '';

/** The local stack's stub sign-in (`scripts/local/app.py`, stub mode on household-v5 alone; auth-design §6.4): reached
 * through the preview's /v1 proxy, with the page's own origin, as the api checks it on every write (§5.4). Its answer
 * sets the session cookie in this test's browser, and from there the app's real session runs (`GET /v1/members`). The
 * route is never in a build (scripts/web_gates.sh) and never on the owner's database, where stub mode refuses to start. */
export const STUB_SIGN_IN = '/v1/auth/local';

export async function signInStub(page: Page, origin: string, member: string = E2E_MEMBER): Promise<void> {
	const answer = await page.request.post(STUB_SIGN_IN, {
		data: { member },
		headers: { Origin: origin, 'Content-Type': 'application/json' }
	});
	expect(answer.ok(), `the stub sign-in as ${member} answered ${String(answer.status())}`).toBe(true);
}

/** GitHub's QA run: `pnpm test:qa` sets MP_QA, and it refuses to run anywhere else. */
function qaRun(): boolean {
	if (process.env.MP_QA !== '1') return false;
	if (process.env.GITHUB_ACTIONS !== 'true') {
		throw new Error('MP_QA runs axe and Argos, on GitHub Actions only (MA-362). Run test:e2e on the laptop.');
	}
	return true;
}

function slug(name: string): string {
	return name
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-|-$/g, '');
}

/** A screen worth capturing. Locally: a screenshot, attached to the report. In GitHub's QA run: axe (WCAG 2.2 AA, fail
 * closed), then Argos's screenshot with its ARIA snapshot. Names are unique within a test. */
export async function checkpoint(page: Page, name: string): Promise<void> {
	if (qaRun()) {
		const { auditAndCapture } = await import('./qa.ci.ts');
		await auditAndCapture(page, name);
		return;
	}
	const info = base.info();
	const path = info.outputPath(`${slug(name)}.png`);
	await page.screenshot({ path });
	await info.attach(name, { path, contentType: 'image/png' });
}

interface Fixtures {
	/** A page signed in as household-v5's admin through stub mode, on Home with its hero shown. Signing out in a test
	 * sticks: the api ends that session. */
	signedInPage: Page;
}

export const test = base.extend<Fixtures>({
	page: async ({ page }, use) => {
		// An error the page throws and nobody catches fails the test it happened in.
		const errors: Error[] = [];
		page.on('pageerror', (error) => errors.push(error));
		await use(page);
		expect(
			errors.map((e) => e.message),
			'uncaught errors in the page'
		).toEqual([]);
	},
	signedInPage: async ({ page, baseURL }, use) => {
		await signInStub(page, new URL(baseURL ?? 'http://localhost:4173').origin);
		await page.goto('/');
		await expect(new HomePage(page).hero).toBeVisible();
		// The opening curtain is over the page until it lifts, and takes a mouse or a finger that comes before.
		await expect(page.locator('#mp-curtain')).toBeHidden();
		await use(page);
	}
});

export { expect };
