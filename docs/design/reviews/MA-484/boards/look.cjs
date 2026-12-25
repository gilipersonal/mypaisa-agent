// MA-484: opens the two boards once and takes pictures.  node look.cjs <out folder> [words in a board's id, by comma]   (a file server on $PORT serves docs/design)
const path = require('path'), fs = require('fs'), os = require('os'), DESIGN = path.resolve(__dirname, '../../..'), { chromium } = require(path.resolve(DESIGN, '../..') + '/web/node_modules/@playwright/test');
const cache = os.homedir() + '/Library/Caches/ms-playwright/', shell = fs.readdirSync(cache).filter((d) => d.startsWith('chromium_headless_shell-')).sort().pop(), [out, only] = process.argv.slice(2);
(async () => {
	const b = await chromium.launch({ executablePath: `${cache}${shell}/chrome-headless-shell-mac-arm64/chrome-headless-shell` });
	try { for (const f of ['app-v1/Web v6 · Follow the money 2a', 'ios-v1/iPhone v6 · Follow the money 2a']) {
		const p = await (await b.newContext({ viewport: { width: 1640, height: 1000 } })).newPage(); p.on('pageerror', (e) => console.log('ERROR', e.message)); p.on('console', (m) => m.type() === 'error' && console.log('console', m.text())); p.on('response', (r) => r.status() > 399 && console.log(r.status(), r.url()));
		await p.goto(`http://127.0.0.1:${process.env.PORT}/${encodeURI(f)}.dc.html`); await p.waitForSelector('.dv-col'); await p.waitForTimeout(800);
		const ids = await p.$$eval('.dv-col', (n) => n.map((x) => x.id)); console.log(f, ids.length);
		for (const id of ids) if (!only || only.split(',').some((w) => id.includes(w))) { const h = p.locator('#' + id); await h.scrollIntoViewIfNeeded(); await p.waitForTimeout(f[0] === 'i' ? 900 : 60); await h.screenshot({ path: `${out}/${id}.png` }); }
	} } finally { await b.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
