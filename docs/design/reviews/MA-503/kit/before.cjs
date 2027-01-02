// node before.cjs <origin> <out dir>: today's Assets and Debts pages on made-up documents, every island in front, laptop and phone, light and dark
const fs = require('fs'), os = require('os');
const REPO = '/Users/arundutta/projects/mypaisa-agent', DOCS = REPO + '/.claude/worktrees/MA-501/docs/design/reviews/MA-497/kit/docs/';
const { chromium } = require(REPO + '/web/node_modules/@playwright/test');
const [origin, out] = process.argv.slice(2), G = REPO + '/.claude/worktrees/MA-501/backend/tests/golden/', has = (f) => JSON.parse(fs.readFileSync(G + f, 'utf8'));
const assets = JSON.stringify({ ...has('assets/assets.akash.household.GBP.json'), isles: has('isles/assets.akash.household.GBP.json').isles }), debts = JSON.stringify(has('debts/debts.akash.household.GBP.json')), home = JSON.stringify({ ...has('home/overview.akash.household.GBP.json'), ...has('home-page/v5.akash.household.GBP.json') });
const doc = (n) => n === 'assets' ? assets : n === 'debts' ? debts : home;
const cache = os.homedir() + '/Library/Caches/ms-playwright/', shell = fs.readdirSync(cache).filter((d) => d.startsWith('chromium_headless_shell-')).sort().pop();
(async () => {
	const b = await chromium.launch({ executablePath: `${cache}${shell}/chrome-headless-shell-mac-arm64/chrome-headless-shell`, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
	for (const [size, width, height] of [['desk', 1440, 900], ['phone', 390, 844]]) for (const colorScheme of ['light', 'dark']) {
		const c = await b.newContext({ viewport: { width, height }, serviceWorkers: 'block', colorScheme, hasTouch: size === 'phone' }), p = await c.newPage();
		p.on('pageerror', (e) => console.log('ERR', e.message.slice(0, 200)));
		await p.route('**/v1/**', (r) => {
			const at = new URL(r.request().url()).pathname;
			const t = at === '/v1/assets' ? doc('assets') : at === '/v1/debts' ? doc('debts') : at === '/v1/overview' ? doc('home') : at === '/v1/members' ? JSON.stringify({ me: 'akash', members: [{ id: 'akash', name: 'Akash', role: 'owner' }] }) : undefined;
			if (!t) console.log('no answer for', at);
			return r.fulfill({ status: t ? 200 : 503, contentType: 'application/json', body: t || '{}' });
		});
		await p.goto(`${origin}/assets`, { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(7000);
		await p.screenshot({ path: `${out}/assets-0-${size}-${colorScheme}.png` });
		const tabs = p.locator('[role=tablist] [role=tab][aria-controls]'), n = await tabs.count(); if (!n) console.log('no picker');
		for (let i = 1; i < n; i++) { await tabs.nth(i).click({ timeout: 3000 }).catch((e) => console.log('tab', i, e.message.split('\n')[0])); await p.waitForTimeout(1900); await p.screenshot({ path: `${out}/assets-${i}-${size}-${colorScheme}.png` }); }
		await p.goto(`${origin}/debts`, { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(5000);
		await p.screenshot({ path: `${out}/debts-${size}-${colorScheme}.png` });
		await c.close(); console.log(size, colorScheme, 'done');
	}
	await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
