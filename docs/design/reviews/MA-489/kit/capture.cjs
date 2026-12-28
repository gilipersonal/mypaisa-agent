// MA-489: lifts the web app's own details page, drawn with the made-up records of docs/, as it looks today: the shell the
// options are drawn in, and the picture they are compared with. Every call to the api is answered from here.
//   node kit/capture.cjs <origin of the running web app>
const fs = require('fs'), os = require('os'), path = require('path');
const REPO = path.resolve(__dirname, require('child_process').execSync('git rev-parse --path-format=absolute --git-common-dir', { cwd: __dirname }).toString().trim(), '..');
const { chromium } = require(REPO + '/web/node_modules/@playwright/test');
const origin = process.argv[2], G = path.resolve(__dirname, '../../../../../backend/tests/golden/assets') + '/';
const NAMES = JSON.parse(fs.readFileSync(__dirname + '/names.json', 'utf8')).map(([a, b]) => [new RegExp(a, 'g'), b]);
const neat = (t) => NAMES.reduce((s, [a, b]) => s.replace(a, b), t);
const cache = os.homedir() + '/Library/Caches/ms-playwright/', shell = fs.readdirSync(cache).filter((d) => d.startsWith('chromium_headless_shell-')).sort().pop();
(async () => {
	const b = await chromium.launch({ executablePath: `${cache}${shell}/chrome-headless-shell-mac-arm64/chrome-headless-shell` });
	const seen = new Set(), rules = []; fs.mkdirSync(__dirname + '/today', { recursive: true });
	for (const [size, width, height] of [['desk', 1440, 900], ['phone', 390, 844]]) for (const theme of ['light', 'dark']) {
		const c = await b.newContext({ viewport: { width, height }, serviceWorkers: 'block', ignoreHTTPSErrors: true, reducedMotion: 'reduce', colorScheme: theme });
		for (const name of ['flat', 'savings', 'deposit']) {
			const p = await c.newPage();
			await p.route('**/v1/**', (r) => {
				const at = new URL(r.request().url()).pathname;
				const t = at === `/v1/assets/${name}` ? fs.readFileSync(`${__dirname}/docs/${name}.json`, 'utf8') : at === '/v1/assets' ? neat(fs.readFileSync(G + 'assets.akash.household.GBP.json', 'utf8'))
					: at === '/v1/members' ? JSON.stringify({ me: 'akash', members: [{ id: 'akash', name: 'Akash', role: 'owner' }] }) : undefined;
				return r.fulfill({ status: t ? 200 : 503, contentType: 'application/json', body: t || '{}' });
			});
			await p.goto(`${origin}/assets/${name}`, { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(4500);
			const tall = await p.evaluate(() => { const m = document.querySelector('#main'); return m ? m.scrollHeight : 0; });
			await p.setViewportSize({ width, height: Math.max(height, tall + 20) }); await p.waitForTimeout(300);
			await p.screenshot({ path: `${__dirname}/today/${name}-${size}-${theme}.png` });
			if (theme === 'light') {
				const html = await p.evaluate(() => {
					const d = document.body.cloneNode(true);
					d.querySelectorAll('script,noscript,style,link,vite-error-overlay,[id*="svelte-announcer"],#mp-curtain,.csheet,.mp-scrim').forEach((n) => n.remove());
					const w = document.createTreeWalker(d, NodeFilter.SHOW_COMMENT), gone = []; while (w.nextNode()) gone.push(w.currentNode); gone.forEach((n) => n.remove());
					d.querySelectorAll('a[href]').forEach((a) => a.setAttribute('href', '#')); d.querySelectorAll('article.rec').forEach((n) => { n.id = 'rec'; });
					return d.innerHTML.replace(/\n\s+/g, '\n');
				});
				fs.writeFileSync(`${__dirname}/pages/${name}-${size}.html`, html);
				for (const r of await p.evaluate(async () => { const all = []; for (const n of document.querySelectorAll('style,link[rel=stylesheet]')) all.push(n.tagName === 'STYLE' ? n.textContent : await (await fetch(n.href)).text()); return all.filter((s) => s.trim()); })) if (!seen.has(r)) { seen.add(r); rules.push(r); }
				console.log(name, size, html.length, 'page', tall, 'px tall', html.includes('id="rec"') ? '' : 'NO RECORD', JSON.stringify(await p.evaluate(() => { const r = document.querySelector('article.rec'), s = r && r.querySelector('.sides'); return r ? { rec: [Math.round(r.getBoundingClientRect().width), Math.round(r.getBoundingClientRect().height)], sides: s ? [...s.children].map((n) => Math.round([...n.children].reduce((m, k) => Math.max(m, k.getBoundingClientRect().bottom), 0) - n.getBoundingClientRect().top)) : null } : null; })));
			}
			await p.close();
		}
		await c.close();
	}
	await b.close(); fs.writeFileSync(__dirname + '/pages/app.css', rules.join('\n').replaceAll('url("/fonts/', 'url("../../../../ds-v1/'));
})().catch((e) => { console.error(e); process.exit(1); });
