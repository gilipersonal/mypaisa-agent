// MA-492: lifts the real Home, Assets and Debts out of the running web app, drawn with made-up figures only: every call
// to the api is answered from backend/tests/golden, with its names changed to the ones the boards use.
//   node capture.cjs <repo with web/node_modules> <origin of the running web app>
const [repo, origin] = process.argv.slice(2);
const { chromium } = require(repo + '/web/node_modules/@playwright/test');
const fs = require('fs'), os = require('os'), path = require('path');
const G = path.resolve(__dirname, '../../../../../backend/tests/golden') + '/';
// the sample data's names, by pattern, and the boards' names for them
const NAMES = JSON.parse(fs.readFileSync(__dirname + '/names.json', 'utf8')).map(([a, b]) => [new RegExp(a, 'g'), b]);
const neat = (t) => NAMES.reduce((s, [a, b]) => s.replace(a, b), t);
const read = (f) => (fs.existsSync(G + f) ? neat(fs.readFileSync(G + f, 'utf8')) : undefined);
// Home as it is when several days pay in one month: the case a tap answers badly today (MA-483)
const near = () => {
	const d = JSON.parse(read('home-page/board.json')), all = JSON.parse(fs.readFileSync(__dirname + '/payouts.json', 'utf8')), total = all.reduce((s, p) => s + p.gets, 0), gbp = (n) => ({ amount: String(n), currency: 'GBP' });
	let soFar = 0;
	d.page.payouts = { more: 3, total: gbp(total), items: all.map((p) => ({ id: p.id, name: p.name, href: '/assets/' + p.id, gets: gbp(p.gets), whose: p.whose, day: p.day, atMonth: 3, soFar: gbp((soFar += p.gets)), on: p.on, days: p.days, wait: p.wait, place: p.place, digits: p.digits, share: p.gets / total })) };
	return JSON.stringify(d);
};
// Assets with the gains and the losses the engine's trail gives (MA-469): the made-up household alone has hardly any
const gains = () => {
	const d = JSON.parse(read('assets/assets.akash.household.GBP.json')), t = JSON.parse(read('trails/page.json'));
	const by = (list, id) => (list || []).find((x) => x.id === id) || {};
	d.trail = t.trail; d.groups = d.groups.map((g) => { const m = by(t.groups, g.id); return { ...g, ...m, rows: g.rows.map((r) => ({ ...r, ...by(m.rows, r.id) })) }; });
	return JSON.stringify(d);
};
const cache = os.homedir() + '/Library/Caches/ms-playwright/';
const shell = fs.readdirSync(cache).filter((d) => d.startsWith('chromium_headless_shell-')).sort().pop();
(async () => {
	const b = await chromium.launch({ executablePath: `${cache}${shell}/chrome-headless-shell-mac-arm64/chrome-headless-shell` });
	const out = {}; let css = '';
	for (const [size, width, height] of [['desk', 1440, 1000], ['phone', 390, 844]]) {
		const c = await b.newContext({ viewport: { width, height }, serviceWorkers: 'block', ignoreHTTPSErrors: true, reducedMotion: 'reduce', colorScheme: 'light' });
		for (const [name, url] of [['home', '/'], ['assets', '/assets']]) {
			const p = await c.newPage();
			await p.route('**/v1/**', (r) => {
				const at = new URL(r.request().url()).pathname;
				const t = at === '/v1/home' ? (name === 'near' ? near() : read('home-page/board.json')) : at === '/v1/assets' ? gains()
					: at === '/v1/debts' ? read('debts/debts.akash.household.GBP.json')
					: at === '/v1/members' ? JSON.stringify({ me: 'akash', members: [{ id: 'akash', name: 'Akash', role: 'owner' }] }) : undefined;
				return r.fulfill({ status: t ? 200 : 503, contentType: 'application/json', body: t || '{}' });
			});
			await p.goto(origin + url, { waitUntil: 'domcontentloaded' });
			await p.waitForTimeout(5000);
			const take = (whole) => p.evaluate((whole) => {
				const d = document.body.cloneNode(true);
				d.querySelectorAll('script,noscript,style,link,vite-error-overlay,[id*="svelte-announcer"],#mp-curtain,.csheet,.mp-scrim').forEach((n) => n.remove());
				const w = document.createTreeWalker(d, NodeFilter.SHOW_COMMENT); const gone = []; while (w.nextNode()) gone.push(w.currentNode); gone.forEach((n) => n.remove());
				d.querySelectorAll('a[href]').forEach((a) => { a.setAttribute('href', '#'); });
				return (whole ? d : d.querySelector('#main .mp-pagepad')).innerHTML.replace(/\n\s+/g, '\n');
			}, whole);
			await p.screenshot({ path: `${__dirname}/today/${name}-${size}.png`, fullPage: false });
			out[`${name}-${size}`] = await take(true);
			const press = async (key, what) => {
				const btn = p.locator(what).first();
				if (!(await btn.count())) return console.log('  no', key);
				await btn.click({ timeout: 4000 }); await p.waitForTimeout(500);
				out[`${name}-${size}-${key}`] = await take();
			};
			if (name === 'assets') {
				for (const kind of ['Property', 'Pensions', 'Investments', 'Deposits', 'Cash']) await press(`open-${kind.toLowerCase()}`, `button[aria-expanded="false"]:has-text("${kind}")`);
				await press('owner', 'button:text-is("Owner")');
			}
			if (name === 'near') await press('at-march', '.hm-leaf, .hm-day button');
			if (name === 'debts') await press('member', 'button:text-is("Member")');
			if (name === 'home') for (const loan of ['Phone plan', 'Car loan', 'Home loan', 'Mortgage']) await press(`at-${loan.toLowerCase().replace(' ', '-')}`, `.hm-stage button:has-text("${loan}"), .mp-hero button:has-text("${loan}"), button:has-text("${loan}")`);
			css = await p.evaluate(async () => {
				const all = [];
				for (const n of document.querySelectorAll('style,link[rel=stylesheet]')) all.push(n.tagName === 'STYLE' ? n.textContent : await (await fetch(n.href)).text());
				return all.filter((s) => s.trim());
			});
			out[`css-${name}`] = css;
			console.log(size, name, out[`${name}-${size}`].length, css.length, await p.evaluate(() => document.documentElement.className + ' | ' + document.body.className));
			await p.close();
		}
		await c.close();
	}
	await b.close();
	fs.mkdirSync(__dirname + '/pages', { recursive: true });
	const seen = new Set(), rules = [];
	for (const n of ['home', 'assets']) for (const r of out[`css-${n}`]) if (!seen.has(r)) { seen.add(r); rules.push(r); }
	for (const [k, v] of Object.entries(out)) if (!k.startsWith('css-')) fs.writeFileSync(`${__dirname}/pages/${k}.html`, v);
	fs.writeFileSync(`${__dirname}/pages/app.css`, rules.join('\n'));
})().catch((e) => { console.error(e); process.exit(1); });
