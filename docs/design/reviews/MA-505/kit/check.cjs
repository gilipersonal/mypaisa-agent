// MA-505 (from MA-501): checks an option's views as they are built.   node kit/check.cjs <option> [steps.json]
// steps.json: {"home": [["press", "css"], ["shot", "name"], ["wait", 400], ["key", "Escape"], ["type", "banyan"], ["hover", "css"], ["contrast", "name"]], ...}
// ONLY=home in the environment checks one page. For every page and device, light and dark: the page's errors, anything wider than the screen, text under the limits of
// MA-181 at full brightness and at 25% (text 4.5 and 3; 24 px and up or bold 18.7 px and up: 3 and 2.4), targets under
// 44 px, and the longest frame while the steps play. Pictures go to shots/<option>/.
const path = require('path'), fs = require('fs'), os = require('os');
const ROUND = path.resolve(__dirname, '..'), REPO = path.resolve(ROUND, require('child_process').execSync('git rev-parse --path-format=absolute --git-common-dir', { cwd: ROUND }).toString().trim(), '..');
const { chromium } = require(REPO + '/web/node_modules/@playwright/test');
const [opt, stepsFile] = process.argv.slice(2), steps = stepsFile ? JSON.parse(fs.readFileSync(stepsFile, 'utf8')) : {};
const cache = os.homedir() + '/Library/Caches/ms-playwright/', shell = fs.readdirSync(cache).filter((d) => d.startsWith('chromium_headless_shell-')).sort().pop();
const http = require('http'), TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' }, ROOT = path.resolve(ROUND, '../..');
const server = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (!f.startsWith(ROOT) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': (TYPES[path.extname(f)] || 'application/octet-stream') + ';charset=utf-8' }); r.end(fs.readFileSync(f)); });
const measure = () => {
	const px = (c) => { const m = c.match(/[\d.]+/g); return m ? m.map(Number) : [0, 0, 0, 0]; };
	const cv = document.createElement('canvas').getContext('2d', { willReadFrequently: true }); cv.canvas.width = cv.canvas.height = 1;
	const rgb = (c) => { cv.clearRect(0, 0, 1, 1); cv.fillStyle = '#000'; cv.fillStyle = c; cv.fillRect(0, 0, 1, 1); const d = cv.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; };
	const lum = (c) => c.slice(0, 3).map((v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
	const over = (a, b) => [0, 1, 2].map((i) => a[i] * a[3] + b[i] * (1 - a[3])).concat(1);
	const up = (n) => n.assignedSlot || n.parentElement || (n.getRootNode().host || null);
	const ground = (n) => { const stack = []; for (let e = n; e; e = up(e)) { const c = rgb(getComputedStyle(e).backgroundColor); if (c[3] > 0) stack.push(c); if (c[3] === 1) break; } let g = document.documentElement.classList.contains('t-dark') ? [10, 15, 24, 1] : [246, 244, 241, 1]; for (const c of stack.reverse()) g = over(c, g); return g; };
	const bad = [], small = [], W = innerWidth, wide = [];
	const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); const seen = new Set();
	while (w.nextNode()) {
		const n = w.currentNode.parentElement; if (!w.currentNode.textContent.trim() || !n || seen.has(n) || n.closest('template,script,.sr-only,[hidden],.vcoin')) continue; seen.add(n);
		const r = n.getBoundingClientRect(), s = getComputedStyle(n); if (!r.width || s.visibility === 'hidden') continue;
		let o = 1; for (let e = n; e; e = up(e)) o *= +getComputedStyle(e).opacity; if (o < 0.05) continue;
		const g = ground(n), t = over([...rgb(s.color).slice(0, 3), rgb(s.color)[3] * o], g), a = lum(t), b = lum(g), k = (m) => (Math.max(a, b) * m + 0.05) / (Math.min(a, b) * m + 0.05);
		const size = parseFloat(s.fontSize), big = size >= 24 || (size >= 18.7 && +s.fontWeight >= 700);
		if (k(1) < (big ? 3 : 4.5) || k(0.25) < (big ? 2.4 : 3)) bad.push(`${w.currentNode.textContent.trim().slice(0, 28)} ${k(1).toFixed(1)}/${k(0.25).toFixed(1)}`);
		if (r.right > W + 1 && s.position !== 'fixed' && !n.closest('[data-scrolls]')) wide.push(w.currentNode.textContent.trim().slice(0, 28));
	}
	for (const n of document.querySelectorAll('button,a[href],[role=button],[role=slider]')) { const r = n.getBoundingClientRect(); if (r.width && !n.closest('template,.sr-only') && (r.height < 43.5 || r.width < 43.5)) small.push((n.textContent.trim() || n.getAttribute('aria-label') || n.className).slice(0, 24) + ` ${Math.round(r.width)}x${Math.round(r.height)}`); }
	return { bad: [...new Set(bad)], wide: [...new Set(wide)], small: [...new Set(small)] };
};
// the largest empty rectangle in the record, as a share of it: a grid of 12 px cells, each empty when no text, picture or drawn box meets it
const blank = () => {
	const R = document.getElementById('rec').getBoundingClientRect(), S = 12, W = Math.floor(R.width / S), H = Math.floor(R.height / S), g = Array.from({ length: H }, () => new Uint8Array(W));
	const mark = (r) => { for (let y = Math.max(0, Math.floor((r.top - R.top) / S)); y < Math.min(H, Math.ceil((r.bottom - R.top) / S)); y++) for (let x = Math.max(0, Math.floor((r.left - R.left) / S)); x < Math.min(W, Math.ceil((r.right - R.left) / S)); x++) g[y][x] = 1; };
	const w = document.createTreeWalker(document.getElementById('rec'), NodeFilter.SHOW_TEXT); while (w.nextNode()) { if (!w.currentNode.textContent.trim()) continue; const q = document.createRange(); q.selectNodeContents(w.currentNode); for (const r of q.getClientRects()) mark(r); }
	document.querySelectorAll('#rec svg, #rec img, #rec canvas, #rec [data-drawn]').forEach((n) => mark(n.getBoundingClientRect()));
	let best = 0, at = ''; const h = new Array(W).fill(0);
	for (let y = 0; y < H; y++) { for (let x = 0; x < W; x++) h[x] = g[y][x] ? 0 : h[x] + 1; for (let x = 0; x < W; x++) { let m = h[x]; for (let z = x; z >= 0 && m; z--) { m = Math.min(m, h[z]); const a = m * (x - z + 1); if (a > best) { best = a; at = `${(x - z + 1) * S}x${m * S}`; } } } }
	return `${Math.round((100 * best) / (W * H))}% (${at})`;
};
(async () => {
	await new Promise((ok) => server.listen(0, '127.0.0.1', ok)); const base = `http://127.0.0.1:${server.address().port}/reviews/MA-505/views/`;
	const b = await chromium.launch({ executablePath: `${cache}${shell}/chrome-headless-shell-mac-arm64/chrome-headless-shell`, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
	fs.mkdirSync(`${ROUND}/shots/${opt}`, { recursive: true }); let faults = 0; const log = (...a) => { faults++; console.log(...a); };
	for (const page of (process.env.ONLY || 'home,mortgage,open,card,clear,assets,debts,gallery').split(',').filter((n) => fs.existsSync(`${ROUND}/views/${opt}-${n}-desk.html`))) for (const [device, width, height] of [['desk', 1440, 900], ['phone', 390, 844], ['iphone', 402, 874]]) for (const theme of ['light', 'dark']) {
		const c = await b.newContext({ viewport: { width, height }, hasTouch: device !== 'desk' }), p = await c.newPage(), id = `${page}-${device}-${theme}`;
		p.on('pageerror', (e) => log(id, 'ERROR', String(e).slice(0, 200))); p.on('requestfailed', (r) => log(id, 'MISSING', r.url().slice(-80)));
		await p.goto(`${base}${opt}-${page}-${device}.html#${theme}`); await p.waitForTimeout(1800);
		const look = async (what) => { const m = await p.evaluate(measure); if (m.bad.length) log(id, what, 'CONTRAST', m.bad.slice(0, 8)); if (m.wide.length) log(id, what, 'WIDE', m.wide.slice(0, 6)); if (m.small.length && device !== 'desk') console.log(id, what, 'small targets', m.small.slice(0, 8)); };
		await p.screenshot({ path: `${ROUND}/shots/${opt}/${id}-0.png` }); if (theme === 'light') console.log(id, 'record', JSON.stringify(await p.evaluate(() => { const r = document.getElementById('rec').getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; })), 'blank', await p.evaluate(blank)); if (await p.evaluate(() => document.getElementById('rec').getBoundingClientRect().height > innerHeight - 160)) { const m = p.locator('#rec'); await m.evaluate((n) => { const s = window.K && K.scroller; if (s) s.scrollTop = 1e5; }); await p.waitForTimeout(250); await p.screenshot({ path: `${ROUND}/shots/${opt}/${id}-1.png` }); await m.evaluate(() => { K.scroller.scrollTop = 0; }); await p.waitForTimeout(200); } await look('at rest');
		await p.evaluate(() => { window.__gap = 0; let t = performance.now(); (function f(n) { window.__gap = Math.max(window.__gap, n - t); t = n; requestAnimationFrame(f); })(t); });
		for (const [what, arg, ms] of steps[page] || []) {
			try {
				if (what === 'press') await p.locator(arg).first().click({ timeout: 3000 }); else if (what === 'hover') await p.locator(arg).first().hover({ timeout: 3000 }); else if (what === 'key') await p.keyboard.press(arg); else if (what === 'type') await p.keyboard.type(arg, { delay: 60 });
				else if (what === 'wait') await p.waitForTimeout(arg); else if (what === 'shot') await p.screenshot({ path: `${ROUND}/shots/${opt}/${id}-${arg}.png` }); else if (what === 'contrast') await look(arg);
				if (ms) await p.waitForTimeout(ms);
			} catch (e) { log(id, 'STEP', what, arg, String(e).split('\n')[0].slice(0, 140)); }
		}
		const gap = await p.evaluate(() => Math.round(window.__gap)); if (gap > 50) console.log(id, 'longest frame', gap, 'ms'); await c.close();
	}
	await b.close(); server.close(); console.log(opt, faults ? `${faults} to fix` : 'clean'); process.exitCode = faults ? 1 : 0;
})().catch((e) => { console.error(e); process.exit(1); });
