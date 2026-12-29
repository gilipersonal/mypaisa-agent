// MA-496 (from MA-489): opens each board once and takes pictures.  node look.cjs <out folder> [words in a board's file] [words in a canvas's id, by comma]
const path = require('path'), fs = require('fs'), os = require('os'), http = require('http'), DESIGN = path.resolve(__dirname, '../../..'), { chromium } = require(process.env.PLAYWRIGHT || path.resolve(DESIGN, '../..') + '/web/node_modules/@playwright/test'), { boards } = require('./canvases.cjs');
const cache = os.homedir() + '/Library/Caches/ms-playwright/', shell = fs.readdirSync(cache).filter((d) => d.startsWith('chromium_headless_shell-')).sort().pop(), [out, file = '', only = ''] = process.argv.slice(2);
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.woff2': 'font/woff2' };
const server = http.createServer((q, r) => { const f = path.join(DESIGN, decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (!f.startsWith(DESIGN) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': (TYPES[path.extname(f)] || 'application/octet-stream') + ';charset=utf-8' }); r.end(fs.readFileSync(f)); });
(async () => {
	await new Promise((ok) => server.listen(0, '127.0.0.1', ok)); fs.mkdirSync(out, { recursive: true });
	const b = await chromium.launch({ executablePath: `${cache}${shell}/chrome-headless-shell-mac-arm64/chrome-headless-shell` });
	try { for (const f of boards) {
		if (!`${f.folder}/${f.name}`.includes(file)) continue;
		const p = await (await b.newContext({ viewport: { width: 1640, height: 1000 } })).newPage(); p.on('pageerror', (e) => console.log('ERROR', e.message)); p.on('console', (m) => m.type() === 'error' && console.log('console', m.text().slice(0, 300))); p.on('response', (r) => r.status() > 399 && r.url().includes('favicon') === false && console.log(r.status(), r.url()));
		await p.goto(`http://127.0.0.1:${server.address().port}/${f.folder}/${encodeURI(f.name)}.dc.html`); await p.waitForSelector('.dv-col'); await p.waitForTimeout(900);
		const ids = await p.$$eval('.dv-col', (n) => n.map((x) => x.id)); console.log(f.folder, f.name, ids.length, 'canvases');
		for (const id of ids) if (!only || only.split(',').some((w) => id.includes(w))) { const h = p.locator('#' + id); await h.scrollIntoViewIfNeeded(); await p.waitForTimeout(f.folder === 'ios-v1' ? 1500 : 60); await h.screenshot({ path: `${out}/${id}.png` }); }
		await p.close();
	} } finally { await b.close(); server.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
