// MA-501 (from MA-496 and MA-497): carries the five picks of 1 Jan 2027 into the board folder as the spec.
//   VIEWS=<a docs/design folder with the live views built> perl -e 'alarm shift; exec @ARGV' 590 node build.cjs [words in a board's name] [words in canvas ids, by comma]
// The views are made by each round's own kit/build.py (MA-501 1b and 2b, MA-503 p, MA-504 h1, MA-505 d2) and need kit/vendor (three.js r169, which git ignores); VIEWS
// names the docs/design folder that has them. Each canvas is the live view taken to the moment its caption names (canvases.cjs) and written down still: the page as it
// stands and the drawing's css for that size (capture.cjs), and one picture of the scene alone, clear round its edges, so that the sky behind it is the page's own.
// briefcase.cjs is put into a view as it is sent: an investment account is the briefcase Arun picked, where the round had drawn a market hall. pictures.cjs draws the sheet of pictures.
// With canvas ids it builds only those and writes to $OUT instead of the board folder, to look at while working.
const path = require('path'), fs = require('fs'), os = require('os'), http = require('http'), crypto = require('crypto');
const DESIGN = path.resolve(__dirname, '../../..'), REPO = path.resolve(DESIGN, '../..'), VIEWS = path.resolve(process.env.VIEWS || DESIGN), PORT = +(process.env.PORT || 8973);
const { chromium } = require(REPO + '/web/node_modules/@playwright/test'), { take } = require('./capture.cjs'), { boards } = require('./canvases.cjs'), { sheetOf } = require('./pictures.cjs'), CASE = require('./briefcase.cjs');
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.woff2': 'font/woff2' };
const text = (file) => fs.readFileSync(path.join(VIEWS, 'reviews', file), 'utf8');

/* the account's briefcase goes in after the kinds are made and before the page is, and its words with it */
const sent = (f) => { const t = fs.readFileSync(f); return /views[/\\]1b-account-\w+\.html$/.test(f) ? t.toString().replace('<script src="../1b.js"></script>', (m) => `<script>${CASE.scene}</script>${m}`) : /MA-501[/\\]1b[/\\]account\.js$/.test(f) ? CASE.reword(t.toString()) : t; };
const server = http.createServer((q, r) => { const f = path.join(VIEWS, decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (!f.startsWith(VIEWS + path.sep) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': (TYPES[path.extname(f)] || 'application/octet-stream') + ';charset=utf-8' }); r.end(sent(f)); });
const cache = os.homedir() + '/Library/Caches/ms-playwright/', shell = fs.readdirSync(cache).filter((d) => d.startsWith('chromium_headless_shell-')).sort().pop();

/* the browser gives a shorthand that holds a var() back as nothing (`font: ;`): its words are read from the file */
const plain = (s) => s.replace(/["'\s]+/g, ''), sources = {};
function source(name, css) {
	if (sources[name]) return sources[name];
	let t = '', i = 0; for (;;) { const a = css.indexOf('/*', i); if (a < 0) { t += css.slice(i); break; } t += css.slice(i, a); i = css.indexOf('*/', a) + 2; }
	const by = {}; for (const m of t.matchAll(/([^{};]+)\{([^{}]*)\}/g)) (by[plain(m[1])] = by[plain(m[1])] || []).push(m[2].replace(/\s+/g, ' ').trim());
	return (sources[name] = by);
}
const units = (t) => t.replace(/\b100(d|s|l)?vw\b/g, 'var(--fvw)').replace(/\b(\d+)(d|s|l)?vh\b/g, (m, n) => (n === '100' ? 'var(--fvh)' : `calc(var(--fvh) * ${n / 100})`));
function words(r, css) {
	if (!/: ;/.test(r.raw)) return null;
	const all = source(r.file, css)[plain(r.was)] || [], known = r.raw.slice(r.raw.indexOf('{') + 1, r.raw.lastIndexOf('}')).split(';').map(plain).filter((d) => d && !d.endsWith(':')), score = (b) => known.filter((d) => plain(b).includes(d)).length + (/var\(/.test(b) ? 0.5 : 0);
	if (!all.length) throw new Error(`no source in ${r.file} for ${r.raw.slice(0, 140)}`);
	const own = all[r.occ]; return units(own && score(own) >= Math.max(...all.map(score)) ? own : all.slice().sort((a, b) => score(b) - score(a))[0]);
}
/* the order a view loads its css in is the order it is written down in; a page's own css, where several share a kit, reaches only its own page */
const rank = (r, links) => { const i = links.indexOf(r.file); if (r.page) return 90; if (i >= 0) return i; const k = ['dev0', 'dev1'].indexOf(r.file); if (k >= 0) return 95 + k; if (r.file.startsWith('made:')) return 92; throw new Error('css in no order: ' + r.file); };
const kept = (sel, page) => (!page ? sel : sel.startsWith(':where(:scope)') ? `:where(:scope[data-page="${page}"])${sel.slice(14)}` : sel.startsWith(':is(:scope, #device)') ? `:is(:scope, #device):where([data-page="${page}"])${sel.slice(20)}` : sel.startsWith(':scope') ? `:scope:where([data-page="${page}"])${sel.slice(6)}` : `:where(:scope[data-page="${page}"]) ${sel}`);
let css, extras, layers, pics;

/* each window's width and height and how sharp it is taken; the most a picture may weigh, and how much of that sharpness it keeps */
const SIZE = { desk: [1440, 900, 2], phone: [390, 844, 2], iphone: [402, 874, 2] }, MOST = { desk: 52e3, phone: 34e3, iphone: 34e3 }, KEEP = { desk: 0.75, phone: 0.8, iphone: 0.8 };
const settle = async (p, least) => {
	await p.waitForTimeout(least); let was = '';
	for (let i = 0; i < 40; i++) {
		const now = await p.evaluate(() => { const d = document.querySelector('#device'), all = (q) => [...document.querySelectorAll(q)].concat(d ? [...d.shadowRoot.querySelectorAll(q)] : []); return document.getAnimations().some((a) => a.playState === 'running' && a.effect && a.effect.getComputedTiming().endTime < 1e5) ? '' : all('.sht, .plate, .p-plate, .sky-tag, .rz-man, .t-tell, .bd').map((n) => n.style.transform + n.textContent).join('|') + '.'; });
		if (now && now === was) return; was = now; await p.waitForTimeout(160);
	}
};
/* one still picture of the scene alone. What is over it, under it and round it is out of sight, and its grounds are clear, so the picture has nothing of the page in it */
const alone = (p, scene, over, on) => p.evaluate(([scene, over, on]) => {
	const at = document.querySelector(scene), roots = new Set([document]); document.querySelectorAll('.fva, .fvb').forEach((n) => n.classList.remove('fva', 'fvb'));
	for (let n = at; n; ) { const up = n.assignedSlot || n.parentElement || n.getRootNode().host, root = n.getRootNode(); roots.add(root); if (on) { n.classList.add('fvb'); [...((n.parentElement || root).children || [])].forEach((k) => { if (k !== n && !/STYLE|LINK|SCRIPT|HEAD/.test(k.tagName)) k.classList.add('fva'); }); } n = up; }
	if (on && over) at.querySelectorAll(over).forEach((n) => n.classList.add('fva'));
	roots.forEach((r) => { const was = r.querySelector('#alone'); if (was) was.remove(); if (!on) r.querySelectorAll('.fva, .fvb').forEach((n) => n.classList.remove('fva', 'fvb')); else (r.head || r).append(Object.assign(document.createElement('style'), { id: 'alone', textContent: '.fva, .fva *, .fva::before, .fva::after, .fva *::before, .fva *::after { visibility: hidden !important; transition: none !important; } .fvb { background: none !important; border-color: transparent !important; box-shadow: none !important; transition: none !important; backdrop-filter: none !important; }' })); });
}, [scene, over, on]);
async function picture(p, m, most, W, H, keep) {
	const at = await p.evaluate(([scene, W, H]) => { const n = document.querySelector(scene); if (!n || !n.childElementCount) return null; const r = n.getBoundingClientRect(), x = Math.max(0, r.left), y = Math.max(0, r.top); return { x, y, w: Math.min(W, r.right) - x, h: Math.min(H, r.bottom) - y }; }, [m.scene, W, H]);
	if (!at || at.w < 2 || at.h < 2) return null;
	await alone(p, m.scene, m.over, true); const png = await p.screenshot({ clip: { x: at.x, y: at.y, width: at.w, height: at.h }, omitBackground: true }); await alone(p, m.scene, m.over, false);
	/* only the part that is drawn on, as good as fits: the browser's own webp, a little plainer until it is small enough */
	const q = await p.context().newPage(); const got = await q.evaluate(async ([b, most, keep]) => {
		const i = new Image(); i.src = 'data:image/png;base64,' + b; await i.decode(); const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }), w = (c.width = i.naturalWidth), h = (c.height = i.naturalHeight); g.drawImage(i, 0, 0);
		const d = g.getImageData(0, 0, w, h).data; let x0 = w, y0 = h, x1 = 0, y1 = 0; for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) if (d[(y * w + x) * 4 + 3] > 2) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
		if (x1 <= x0) return null; x0 = Math.max(0, x0 - 4); y0 = Math.max(0, y0 - 4); x1 = Math.min(w, x1 + 6); y1 = Math.min(h, y1 + 6); const k = document.createElement('canvas'); k.width = Math.round((x1 - x0) * keep); k.height = Math.round((y1 - y0) * keep); const z = k.getContext('2d'); z.imageSmoothingQuality = 'high'; z.drawImage(i, x0, y0, x1 - x0, y1 - y0, 0, 0, k.width, k.height);
		let u = ''; for (let e = 0.9; e > 0.3; e -= 0.06) { u = k.toDataURL('image/webp', e); if (u.length * 0.75 < most) break; } return { u, x: x0 / w, y: y0 / h, w: (x1 - x0) / w, h: (y1 - y0) / h };
	}, [png.toString('base64'), most, keep]); await q.close(); if (!got) return null;
	const name = 'fvp-' + crypto.createHash('sha1').update(got.u).digest('hex').slice(0, 10); pics.set(name, got.u); return { x: at.x + got.x * at.w, y: at.y + got.y * at.h, w: got.w * at.w, h: got.h * at.h, name };
}

const HIDE = '[data-testid="mp.head.hide"], [aria-label="Hide amounts"]';
async function go(p, step) {
	if (typeof step === 'string') step = { press: step }; const on = step.press || step.on, n = on && p.locator(on === 'hide' ? HIDE : on).first(); if (step.js) return p.evaluate(step.js);
	if (step.key) { if (n) await n.focus(); for (let i = 0; i < (step.times || 1); i++) { await p.keyboard.press(step.key); await p.waitForTimeout(40); } return; }
	if (step.type) { if (n) await n.click({ timeout: 4000 }); return p.keyboard.type(step.type, { delay: 30 }); }
	if (step.drag) { const b = await n.boundingBox(), y = b.y + b.height * (step.y || 0.4), x = b.x + b.width * (step.x || 0.5); await p.mouse.move(x, y); await p.mouse.down(); for (let i = 1; i <= 12; i++) await p.mouse.move(x + (step.drag * i) / 12, y); await p.waitForTimeout(120); return; }
	for (let i = 0; i < (step.times || 1); i++) { await n.click({ timeout: 4000 }).catch(() => n.evaluate((k) => k.click())); await p.waitForTimeout(step.pause || 60); }
}
async function shoot(b, base, c) {
	const m = c.m; if (m.sheet) { const html = await sheetOf(b, base, c, pics); return `<div class="dv-col" id="${c.fid}"><div class="dv-cap">${c.cap}</div>${html}</div>`; }
	const device = c.device, [W, H0, sharp] = SIZE[device], errors = [], [story, view] = m.view.split('/'), kit = view.split('-')[0] + (m.many ? '' : '-' + m.page);
	const ctx = await b.newContext({ viewport: { width: W, height: H0 }, deviceScaleFactor: sharp, hasTouch: device !== 'desk' }), p = await ctx.newPage(); p.on('pageerror', (e) => errors.push(e.message));
	try {
		await p.goto(`${base}${story}/views/${view}-${device}.html#${c.theme}${m.live ? '' : '-calm'}${m.hash ? '-' + m.hash : ''}`, { waitUntil: 'load' }); await settle(p, 2600);
		/* a laptop's window is as tall as its page, so the whole of it is on the board; a window over the page is drawn in the one it opens in */
		let H = H0; const grow = async () => { if (device !== 'desk' || c.screen || c.crop) return; const h = Math.max(H0, await p.evaluate(() => { const m = document.querySelector('#main'); return Math.ceil(document.querySelector('#rec').getBoundingClientRect().bottom + (m ? m.scrollTop : 0)) + 40; })); if (h !== H) { await p.setViewportSize({ width: W, height: h }); H = h; await settle(p, 700); } };
		await grow(); for (const s of m.press) { await go(p, s); await settle(p, (s.wait || 0) + (m.live ? 1500 : 450)); } if (m.press.length) await grow();
		if (m.scroll) { await p.evaluate((what) => { const n = document.querySelector(what), k = n.closest('.sht-body') || K.scroller; k.scrollTop += n.getBoundingClientRect().top - k.getBoundingClientRect().top; }, m.scroll); await p.waitForTimeout(250); }
		const last = m.press[m.press.length - 1]; if (!(last && last.drag)) await p.mouse.move(1, 1); if (!m.focus) await p.evaluate(() => document.activeElement && document.activeElement.blur()); await settle(p, m.wait || 400);
		if (m.ask) console.log('  ', c.fid, JSON.stringify(await p.evaluate(m.ask)));
		const see = c.crop || '#rec', pic = await picture(p, m, (m.most || 1) * MOST[device], W, H, KEEP[device]);
		const t = await p.evaluate(take, { fid: c.fid, see, crop: !!c.crop, pad: 0, pic, scene: m.scene, over: m.over, many: !!m.many, W, H }), to = (r) => { const k = r.where === 'dev' ? 'dev|' + kit : device + '|' + kit; return css[k] || (css[k] = new Map()); };
		if (last && last.drag) await p.mouse.up(); if (errors.length) throw new Error(errors.join('; '));
		Object.entries(t.small).forEach(([k, u]) => pics.set(k, u));
		for (const r of t.rules) {
			const own = words(r, t.shade[r.file] || text(r.file)), k = [r.layer, r.at, r.file.includes('app.css') ? r.raw : r.file + r.idx].join('|'), map = to(r);
			const body = (own ? ` { ${own} }` : ' ' + r.body).replace(/rgb\(246, 244, 241\)/g, 'var(--mp-bg)').replace(/--color-white: #fff;/, ' ').replace(/--still-\w+: url\([^)]*\);/g, ' '); /* the picture a page shows before its 3D is under this one, so it is not kept */
			if (!map.has(k)) map.set(k, { layer: r.layer, at: r.at, body, sels: new Set(), rank: rank(r, t.links), idx: r.idx });
			r.sels.forEach((s) => map.get(k).sels.add(kept(s, r.page)));
		}
		Object.assign(extras, t.extra); layers = layers || t.order;
		const attrs = `data-page="${m.page}" data-kit="${kit}" data-option="${view.split('-')[0]}" data-device="${device}"`, over = t.over.replace(/"/g, '&quot;'), size = `--fvw:${W}px;--fvh:${H}px;`, look = `t-${c.theme} ${t.says}`.trim();
		let frame; if (c.crop) frame = `<div class="fvw mp t-${c.theme}" style="width:${t.box.w}px;height:${t.box.h}px" data-screen-label="${c.cap}"><div class="fv fv-${device} ${look}" ${attrs} style="${over}${size}width:${W}px;height:${H}px;left:${-t.box.x}px;top:${-t.box.y}px;position:absolute">${t.html}</div></div>`;
		else if (device === 'iphone') frame = t.html.split('class="fv fv-iphone').join(`${attrs} style="${over}${size}" class="${look} fv fv-iphone`).replace(/ id="[^"]*-dev"/, ` data-dev="${kit}" data-screen-label="${c.cap}"`);
		else frame = `<div class="fvw mp t-${c.theme}" style="width:${W}px;height:${H}px" data-screen-label="${c.cap}"><div class="fv fv-${device} ${look}" ${attrs} style="${over}${size}width:${W}px;height:${H}px">${t.html}</div></div>`;
		return `<div class="dv-col" id="${c.fid}"><div class="dv-cap">${c.cap}</div>${frame}</div>`;
	} finally { await ctx.close(); }
}
function sheet(map, open) {
	let out = '', last = null; const flush = () => { if (last) out += (last.at ? '}' : '') + (last.layer ? '}' : '') + '\n'; };
	for (const r of [...map.values()].sort((a, b) => a.rank - b.rank || a.idx - b.idx)) {
		if (!last || last.layer !== r.layer || last.at !== r.at) { flush(); out += (r.layer ? `@layer ${r.layer} {` : '') + (r.at ? r.at + ' {' : ''); last = r; }
		out += `${[...r.sels].join(', ')}${r.body}\n`;
	}
	flush(); return `${open} {\n${out}}\n`;
}
/* support.js's own helper classes (data-dc-atomics: .fx, .col, .grid) are not asked for: these views have an .fx of their own */
/* a place on the page needs no more than a hundredth of a pixel */
const near = (h) => h.replace(/(<[a-z][^<>]*)>/g, (tag) => tag.replace(/-?\d+\.\d{3,}/g, (n) => String(+(+n).toFixed(Math.abs(n) < 2 ? 4 : 2))));
(async () => {
	await new Promise((ok) => server.listen(PORT, '127.0.0.1', ok)); const base = `http://127.0.0.1:${PORT}/reviews/`, [want = '', some = ''] = process.argv.slice(2), only = (id) => !some || some.split(',').some((w) => id.includes(w));
	const b = await chromium.launch({ executablePath: `${cache}${shell}/chrome-headless-shell-mac-arm64/chrome-headless-shell`, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
	try {
		for (const f of boards) {
			if (!f.name.includes(want)) continue;
			css = {}; extras = {}; layers = ''; pics = new Map();
			const done = {}, left = f.sections.flatMap((s) => s.frames).filter((c) => only(c.fid)), all = left.length;
			await Promise.all(Array.from({ length: 4 }, async () => { for (let c; (c = left.shift());) done[c.fid] = await shoot(b, base, c).catch((e) => { if (!/Timeout/.test(e.message)) throw e; console.log('  once more, the Mac was busy:', c.fid); return shoot(b, base, c); }).catch((e) => { throw new Error(`${c.fid}: ${e.message}`); }); }));
			const parts = f.sections.filter((s) => s.frames.some((c) => done[c.fid])).map((s) => `<section class="dv-turn" id="${s.id}" data-screen-label="${s.title}"><div class="dv-opt" id="${s.id}-${f.pick}"><div class="dv-olabel"><a class="dv-oid" href="#${s.id}">${f.pick}</a><span class="dv-oname">${s.title}</span><span class="dv-keys">${f.keys}</span></div><p class="dv-lead">${s.lead}</p><div class="dv-row">${s.frames.map((c) => done[c.fid] || '').join('')}</div><div class="bnotes">${s.notes.map((n) => `<p>${n}</p>`).join('')}</div></div></section>`);
			const app = Object.entries(css).filter(([, m]) => m.size).map(([k, m]) => sheet(m, k.startsWith('dev|') ? `@scope (.dev[data-dev="${k.split('|')[1]}"]) to (.fv)` : `@scope (.fv-${k.split('|')[0]}[data-kit="${k.split('|')[1]}"])`)).join(''), used = Object.entries(extras).filter(([k]) => app.includes(k.split(' ')[1])).map(([, t]) => t).join('\n');
			const js = fs.readFileSync(__dirname + '/board.js', 'utf8'); if (/\s[a-z]+[A-Z]\w*\s*=[^=]/.test(js)) throw new Error('a camel-case name before "=" is renamed by support.js');
			const drawn = [...pics].map(([k, u]) => `.${k} { background-image: url("${u}"); }\n`).join(''), body = near(parts.join('')), phone = f.sections.some((s) => s.frames.some((c) => c.device === 'iphone'));
			const html = `<!DOCTYPE html>\n<html lang="en">\n  <head>\n    <meta charset="utf-8" />\n    <meta name="viewport" content="width=device-width, initial-scale=1" />\n    <title>${f.name}</title>\n    <script src="./support.js"></script>\n  </head>\n  <body>\n    <x-dc>\n      <helmet>\n        <meta name="design_doc_mode" content="canvas" />\n        <link rel="stylesheet" href="tokens.css" />\n${phone ? '        <link rel="stylesheet" href="ios.css" />\n' : ''}        <link rel="stylesheet" href="motion.css" />\n        <script src="motion.js"></script>\n        <style>\n${layers}\n${fs.readFileSync(__dirname + '/board.css', 'utf8')}\n${used}\n${app}${drawn}</style>\n        <script>\n${js}</script>\n      </helmet>\n<section class="dv-turn" id="t0" data-screen-label="${f.name}: intro"><div class="dv-thd"><a class="dv-tid" href="#t0">${f.keys}</a><span class="dv-tname">${f.title}</span></div>${f.intro.map((n) => `<p class="dv-intro">${n}</p>`).join('')}</section>${body}\n    </x-dc>\n  </body>\n</html>\n`;
			const ids = [...html.matchAll(/ id="([^"]+)"/g)].map((x) => x[1]), twice = ids.filter((x, i) => ids.indexOf(x) !== i); if (twice.length) throw new Error('ids twice: ' + [...new Set(twice)].slice(0, 8));
			const caps = f.sections.flatMap((s) => s.frames).map((c) => c.cap), bad = caps.filter((x, i) => x.length > 100 || caps.indexOf(x) !== i || x.includes('. ')); if (bad.length) throw new Error('a caption is too long, twice, or two sentences: ' + bad[0]);
			const marks = html.slice(html.indexOf('</helmet>')); if (/\{\{|\}\}/.test(marks)) throw new Error('{{ or }} in the markup'); if (marks.includes('\u2014')) console.log('  an em dash is in', f.name, marks.slice(marks.indexOf('\u2014') - 60, marks.indexOf('\u2014') + 20));
			const out = some ? `${process.env.OUT}/${f.short}.html` : `${DESIGN}/app-v1/${f.name}.dc.html`, big = [...pics.values()].map((u) => u.length * 0.75);
			fs.writeFileSync(out, html); console.log(f.name, Math.round(fs.statSync(out).size / 1024) + ' KB', all, 'canvases; css', Math.round(app.length / 1024) + ' KB; markup', Math.round(body.length / 1024) + ' KB;', pics.size, 'pictures, the largest', Math.round(Math.max(0, ...big) / 1024) + ' KB, together', Math.round(big.reduce((a, n) => a + n, 0) / 1024) + ' KB');
		}
	} finally { await b.close(); server.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
