// MA-501: lifts the web app's own page of one asset, drawn with a made-up record of docs/, as it looks today: the shell the options are
// drawn in. Every call to the api is answered from here.
//   node kit/capture.cjs <origin of the running web app>
const fs = require('fs'), os = require('os'), path = require('path');
const REPO = path.resolve(__dirname, require('child_process').execSync('git rev-parse --path-format=absolute --git-common-dir', { cwd: __dirname }).toString().trim(), '..');
const { chromium } = require(REPO + '/web/node_modules/@playwright/test');
const origin = process.argv[2], sheet = fs.readFileSync(`${__dirname}/docs/home.json`, 'utf8'), list = fs.readFileSync(`${__dirname}/../../MA-497/kit/docs/assets.json`, 'utf8');
const cache = os.homedir() + '/Library/Caches/ms-playwright/', shell = fs.readdirSync(cache).filter((d) => d.startsWith('chromium_headless_shell-')).sort().pop();
(async () => {
	const b = await chromium.launch({ executablePath: `${cache}${shell}/chrome-headless-shell-mac-arm64/chrome-headless-shell` });
	const seen = new Set(), rules = []; fs.mkdirSync(__dirname + '/look', { recursive: true });
	for (const [size, width, height] of [['desk', 1440, 900], ['phone', 390, 844]]) {
		const c = await b.newContext({ viewport: { width, height }, serviceWorkers: 'block', reducedMotion: 'reduce', colorScheme: 'light' }), p = await c.newPage();
		await p.route('**/v1/**', (r) => {
			const at = new URL(r.request().url()).pathname;
			const t = at === '/v1/assets' ? list : at.startsWith('/v1/assets/') ? sheet : at === '/v1/members' ? JSON.stringify({ me: 'akash', members: [{ id: 'akash', name: 'Akash', role: 'owner' }] }) : undefined;
			return r.fulfill({ status: t ? 200 : 503, contentType: 'application/json', body: t || '{}' });
		});
		await p.goto(`${origin}/assets/home`, { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(6000);
		await p.screenshot({ path: `${__dirname}/look/today-home-${size}.png` });
		const html = await p.evaluate(() => {
			const d = document.body.cloneNode(true);
			d.querySelectorAll('script,noscript,style,link,vite-error-overlay,[id*="svelte-announcer"],#mp-curtain,.csheet,.mp-scrim').forEach((n) => n.remove());
			const w = document.createTreeWalker(d, NodeFilter.SHOW_COMMENT), gone = []; while (w.nextNode()) gone.push(w.currentNode); gone.forEach((n) => n.remove());
			d.querySelectorAll('a[href]').forEach((a) => a.setAttribute('href', '#')); d.querySelectorAll('article.rec').forEach((n) => { n.id = 'rec'; });
			return d.innerHTML.split('\n').map((l) => l.trimStart()).join('\n');
		});
		fs.writeFileSync(`${__dirname}/pages/record-${size}.html`, html);
		for (const r of await p.evaluate(async () => { const all = []; for (const n of document.querySelectorAll('style,link[rel=stylesheet]')) all.push(n.tagName === 'STYLE' ? n.textContent : await (await fetch(n.href)).text()); return all.filter((s) => s.trim()); })) if (!seen.has(r)) { seen.add(r); rules.push(r); }
		console.log(size, html.length, html.includes('id="rec"') ? 'record found' : 'NO RECORD'); await c.close();
	}
	await b.close(); fs.writeFileSync(__dirname + '/pages/app.css', rules.join('\n').replaceAll('url("/fonts/', 'url("../../../../ds-v1/').replaceAll('url(/fonts/', 'url(../../../../ds-v1/'));
})().catch((e) => { console.error(e); process.exit(1); });
