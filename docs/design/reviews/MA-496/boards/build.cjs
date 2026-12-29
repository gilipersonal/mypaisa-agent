// MA-496 (from MA-497): carries the pick, 1d The range and the islands, into the board folders as the spec.
//   perl -e 'alarm shift; exec @ARGV' 590 node build.cjs [words in a board's name] [words in canvas ids, by comma]
// The views are made by `python3 ../kit/build.py 1d` and need ../MA-497/kit/vendor (three.js r169, which git ignores); VIEWS names the docs/design folder that has them.
// Each canvas is the live view taken to the moment its caption names (canvases.cjs) and written down still: the page as it stands and the drawing's css for that
// size (capture.cjs), and one picture of the scene alone, with nothing of the page over it. household.cjs changes a record where a canvas needs another one.
// With canvas ids it builds only those and writes to $OUT instead of the board folder, to look at while working.
const path = require('path'), fs = require('fs'), os = require('os'), http = require('http'), crypto = require('crypto');
const DESIGN = path.resolve(__dirname, '../../..'), REPO = path.resolve(DESIGN, '../..'), VIEWS = path.resolve(process.env.VIEWS || DESIGN), PORT = +(process.env.PORT || 8972);
const { chromium } = require(REPO + '/web/node_modules/@playwright/test'), { take, wait } = require('./capture.cjs'), { boards } = require('./canvases.cjs'), HOUSE = require('./household.cjs');
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.woff2': 'font/woff2' };
const text = (file) => fs.readFileSync(VIEWS + '/reviews/' + file, 'utf8');

const HOUSES = new Map(Object.entries(HOUSE));
/* a view with other records in it: its documents are changed before the page draws anything */
function other(html, key) {
	const open = '<script type="application/json" id="data">', a = html.indexOf(open) + open.length, z = html.indexOf('</script>', a), K = JSON.parse(html.slice(a, z));
	const change = HOUSES.get(key); if (typeof change !== 'function') throw new Error('no such household'); change(K); return html.slice(0, a) + JSON.stringify(K).split('</').join('<\\/') + html.slice(z);
}
const server = http.createServer((q, r) => { const u = new URL(q.url, 'http://x'), f = path.join(VIEWS, decodeURIComponent(u.pathname)), h = u.searchParams.get('house'); if (!f.startsWith(VIEWS + path.sep) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': (TYPES[path.extname(f)] || 'application/octet-stream') + ';charset=utf-8' }); r.end(h ? other(fs.readFileSync(f, 'utf8'), h) : fs.readFileSync(f)); });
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
/* the order the views load their css in; a page's own css reaches only its own page */
const RANK = ['MA-496/kit/pages/app.css', 'MA-496/kit/kit.css', 'MA-497/kit/sheet.css', 'MA-496/1d/ridge.css', 'MA-496/1d.css', 'own', 'made:sky-css', 'dev0', 'dev1'], rank = (f) => RANK.indexOf(/\/1d\/(debts|mortgage|homeloan|card)\.css$/.test(f) ? 'own' : f);
const kept = (sel, page) => (!page ? sel : sel.startsWith(':where(:scope)') ? `:where(:scope[data-page="${page}"])${sel.slice(14)}` : sel.startsWith(':is(:scope, #device)') ? `:is(:scope, #device):where([data-page="${page}"])${sel.slice(20)}` : sel.startsWith(':scope') ? `:scope:where([data-page="${page}"])${sel.slice(6)}` : `:where(:scope[data-page="${page}"]) ${sel}`);
let css, extras, layers, pics;

/* each window's width and height and how sharp it is taken; the most a picture may weigh, and how much of that sharpness it keeps (the web board holds 78 of them) */
const SIZE = { desk: [1440, 900, 2], phone: [390, 844, 2], iphone: [402, 874, 2] }, MOST = { desk: 52e3, phone: 31e3, iphone: 52e3 }, KEEP = { desk: 0.75, phone: 0.75, iphone: 1 };
const settle = async (p, least) => {
	await p.waitForTimeout(least); let was = '';
	for (let i = 0; i < 40; i++) {
		const now = await p.evaluate(() => { return document.getAnimations().some((a) => a.playState === 'running' && a.effect && a.effect.getComputedTiming().endTime < 1e5) ? '' : [...document.querySelectorAll('.sht, .p-plate, .sky-tag, .sky-one, .rz-man')].map((n) => n.style.transform + n.textContent).join('|') + '.'; });
		if (now && now === was) return; was = now; await p.waitForTimeout(160);
	}
};
/* one still picture of the scene alone. What is over it (the page's own parts, and the words and buttons that stand on the picture) is out of sight; what the scene
   hides by itself stays hidden, so nothing in it is touched */
const SCENE = { debts: '[data-host=pic]', mortgage: '[data-host=scene]', homeloan: '[data-host=scene]', card: '[data-host=stage]' };
const OVER = { debts: '.p-labels, .sky-tag, .d-yr, .d-raft', mortgage: '.p-labels, .m-ground, .m-tag', homeloan: '.p-labels, .x-yrs, .x-by', card: '.k-tags, .k-back, .k-turn, .k-key, .k-side' };
const alone = (p, page, on) => p.evaluate(([scene, over, on]) => {
	const at = document.querySelector(scene), roots = new Set([document]); document.querySelectorAll('.fva').forEach((n) => n.classList.remove('fva'));
	for (let n = at; n && n !== document.body; ) { const up = n.assignedSlot || n.parentElement || n.getRootNode().host, root = n.getRootNode(); roots.add(root); if (on) [...((n.parentElement || root).children || [])].forEach((k) => { if (k !== n && !/STYLE|LINK|SCRIPT/.test(k.tagName)) k.classList.add('fva'); }); n = up; }
	if (on) at.querySelectorAll(over).forEach((n) => n.classList.add('fva'));
	roots.forEach((r) => { const was = r.querySelector('#alone'); if (was) was.remove(); if (!on) r.querySelectorAll('.fva').forEach((n) => n.classList.remove('fva')); else (r.head || r).append(Object.assign(document.createElement('style'), { id: 'alone', textContent: '.fva, .fva *, .fva::before, .fva::after, .fva *::before, .fva *::after { visibility: hidden !important; }' })); });
}, [SCENE[page], OVER[page], on]);
async function picture(p, page, most, W, H, keep, as) {
	const at = await p.evaluate(([scene, W, H]) => { const n = document.querySelector(scene); if (!n || !n.childElementCount) return null; const r = n.getBoundingClientRect(), x = Math.max(0, r.left), y = Math.max(0, r.top); return { x, y, w: Math.min(W, r.right) - x, h: Math.min(H, r.bottom) - y }; }, [SCENE[page], W, H]);
	if (!at || at.w < 2 || at.h < 2) return null;
	if (as) { const h = Math.min(at.h, at.w / as), w = Math.min(at.w, at.h * as); at.y += at.h - h; at.h = h; at.x += at.w - w; at.w = w; }
	await alone(p, page, true); const png = await p.screenshot({ clip: { x: at.x, y: at.y, width: at.w, height: at.h } }); await alone(p, page, false);
	/* as good as fits: the browser's own webp, a little plainer until it is small enough */
	const q = await p.context().newPage(); const url = await q.evaluate(async ([b, most, keep]) => { const i = new Image(); i.src = 'data:image/png;base64,' + b; await i.decode(); const c = document.createElement('canvas'); c.width = Math.round(i.naturalWidth * keep); c.height = Math.round(i.naturalHeight * keep); const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(i, 0, 0, c.width, c.height); let u = ''; for (let k = 0.9; k > 0.3; k -= 0.06) { u = c.toDataURL('image/webp', k); if (u.length * 0.75 < most) break; } return u; }, [png.toString('base64'), most, keep]); await q.close();
	const name = 'fvp-' + crypto.createHash('sha1').update(url).digest('hex').slice(0, 10); pics.set(name, url); return { ...at, name };
}

async function shoot(b, base, c) {
	const m = c.m, device = c.device, [W, H0, sharp] = SIZE[device], errors = [];
	const ctx = await b.newContext({ viewport: { width: W, height: H0 }, deviceScaleFactor: sharp, hasTouch: device !== 'desk' }), p = await ctx.newPage(); p.on('pageerror', (e) => errors.push(e.message));
	try {
		const open = async (more) => { await p.goto(`${base}MA-496/views/1d-${m.page}-${device}.html${m.house ? '?house=' + m.house : ''}#${c.theme}${m.live ? '' : '-calm'}${more ? '-' + more : ''}`, { waitUntil: 'load' }); await settle(p, 2200);
			/* a trial household's own count comes first on the page's line, and the made-up one's goes */
			await p.evaluate(() => { const n = document.querySelector('.mp-pagehead .pp'), q = n ? n.textContent.split('\u00b7') : []; if (q.length > 2 && /loans$/.test(q[0].trim() + (/a card/.test(q[0]) ? ' loans' : ''))) n.textContent = [q[0].trim(), q[q.length - 1].trim()].join(' \u00b7 '); }); };
		const go = async ([what, times = 1]) => { for (let i = 0; i < times; i++) { await p.locator(what).first().evaluate((n) => n.click()); if (i < times - 1) await p.waitForTimeout(60); } };
		/* a laptop's window is as tall as its page, so the whole of it is on the board; a window over the page is drawn in the one it opens in */
		let H = H0; const grow = async () => { if (device !== 'desk' || c.screen) return; const h = Math.max(H0, await p.evaluate(() => { const m = document.querySelector('#main'); return Math.ceil(document.querySelector('#rec').getBoundingClientRect().bottom + (m ? m.scrollTop : 0)) + 40; })); if (h !== H) { await p.setViewportSize({ width: W, height: h }); H = h; await settle(p, 600); } };
		/* before the figures there is no range: the picture is the one of a page that owes nothing, a calm sea */
		let pic = null; if (m.wait) {
			const calm = async (page, W, H) => { await p.setViewportSize({ width: W, height: H }); await p.goto(`${base}MA-496/views/1d-${page}-${device}.html#${c.theme}-calm-none`, { waitUntil: 'load' }); await settle(p, 2200); };
			/* a loan's own page has the same sea behind it: Debts' picture, cut to that page's shape from its foot up */
			let as = 0; if (m.page !== 'debts') { await open(m.hash); as = await p.evaluate((q) => { const r = document.querySelector(q).getBoundingClientRect(); return r.width / r.height; }, SCENE[m.page]); await p.goto('about:blank'); }
			await calm('debts', W, H0); pic = await picture(p, 'debts', MOST[device], W, H0, KEEP[device], as); if (pic && as) pic.whole = true; await p.goto('about:blank'); await p.setViewportSize({ width: W, height: H0 });
		}
		await open(m.hash); await grow();
		for (const s of m.press) { await go([].concat(s)); await settle(p, m.live ? 1700 : 450); }
		if (m.wait) await p.evaluate(`window.atOnce = ${wait}`);
		await p.evaluate(() => document.activeElement && document.activeElement.blur()); if (!m.wait) { await settle(p, 400); pic = await picture(p, m.page, MOST[device], W, H, KEEP[device]); }
		const t = await p.evaluate(take, { fid: c.fid, see: c.crop || '#rec', crop: !!c.crop, pad: 0, pic, scene: SCENE[m.page], over: OVER[m.page], W, H }), to = (r) => { const k = r.where === 'dev' ? 'dev' : device; return css[k] || (css[k] = new Map()); };
		Object.entries(t.small).forEach(([k, u]) => pics.set(k, u));
		if (errors.length) throw new Error(errors.join('; '));
		for (const r of t.rules) {
			const own = words(r, t.shade[r.file] || text(r.file)), k = [r.layer, r.at, r.file.includes('app.css') ? r.raw : r.file + r.idx].join('|'), map = to(r);
			const body = (own ? ` { ${own} }` : ' ' + r.body).replace(/rgb\(246, 244, 241\)/g, 'var(--mp-bg)').replace(/--color-white: #fff;/, ' ');
			if (rank(r.file) < 0) throw new Error('css in no order: ' + r.file);
			if (!map.has(k)) map.set(k, { layer: r.layer, at: r.at, body, sels: new Set(), rank: rank(r.file), idx: r.idx });
			r.sels.forEach((s) => map.get(k).sels.add(kept(s, r.page)));
		}
		Object.assign(extras, t.extra); layers = layers || t.order;
		const attrs = `data-page="${m.page}" data-option="1d" data-device="${device}"`, over = t.over.replace(/"/g, '&quot;'), size = `--fvw:${W}px;--fvh:${H}px;`, look = `t-${c.theme} ${t.says}`.trim();
		let frame; if (c.crop) frame = `<div class="fvw mp t-${c.theme}" style="width:${t.box.w}px;height:${t.box.h}px" data-screen-label="${c.cap}"><div class="fv fv-${device} ${look}" ${attrs} style="${over}${size}width:${W}px;height:${H}px;left:${-t.box.x}px;top:${-t.box.y}px;position:absolute">${t.html}</div></div>`;
		else if (device === 'iphone') frame = t.html.split('class="fv fv-iphone').join(`${attrs} style="${over}${size}" class="${look} fv fv-iphone`).replace(/ id="[^"]*-dev"/, ` data-screen-label="${c.cap}"`);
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
			const parts = f.sections.filter((s) => s.frames.some((c) => done[c.fid])).map((s) => `<section class="dv-turn" id="${s.id}" data-screen-label="${s.title}"><div class="dv-opt" id="${s.id}-1d"><div class="dv-olabel"><a class="dv-oid" href="#${s.id}">${f.pick}</a><span class="dv-oname">${s.title}</span><span class="dv-keys">${f.keys}</span></div><p class="dv-lead">${s.lead}</p><div class="dv-row">${s.frames.map((c) => done[c.fid] || '').join('')}</div><div class="bnotes">${s.notes.map((n) => `<p>${n}</p>`).join('')}</div></div></section>`);
			const app = Object.entries(css).filter(([, m]) => m.size).map(([k, m]) => sheet(m, k === 'dev' ? '@scope (.dev) to (.fv)' : `@scope (.fv-${k})`)).join(''), used = Object.entries(extras).filter(([k]) => app.includes(k.split(' ')[1])).map(([, t]) => t).join('\n');
			const js = fs.readFileSync(__dirname + '/board.js', 'utf8'); if (/\s[a-z]+[A-Z]\w*\s*=[^=]/.test(js)) throw new Error('a camel-case name before "=" is renamed by support.js');
			const drawn = [...pics].map(([k, u]) => `.${k} { background-image: url("${u}"); }\n`).join(''), body = near(parts.join(''));
			const html = `<!DOCTYPE html>\n<html lang="en">\n  <head>\n    <meta charset="utf-8" />\n    <meta name="viewport" content="width=device-width, initial-scale=1" />\n    <title>${f.name}</title>\n    <script src="./support.js"></script>\n  </head>\n  <body>\n    <x-dc>\n      <helmet data-dc-atomics>\n        <meta name="design_doc_mode" content="canvas" />\n        <link rel="stylesheet" href="tokens.css" />\n${f.folder === 'ios-v1' ? '        <link rel="stylesheet" href="ios.css" />\n' : ''}        <link rel="stylesheet" href="motion.css" />\n        <script src="motion.js"></script>\n        <style>\n${layers}\n${fs.readFileSync(__dirname + '/board.css', 'utf8')}\n${used}\n${app}${drawn}</style>\n        <script>\n${js}</script>\n      </helmet>\n<section class="dv-turn" id="t0" data-screen-label="${f.name}: intro"><div class="dv-thd"><a class="dv-tid" href="#t0">${f.keys}</a><span class="dv-tname">${f.title}</span></div>${f.intro.map((n) => `<p class="dv-intro">${n}</p>`).join('')}</section>${body}\n    </x-dc>\n  </body>\n</html>\n`;
			const ids = [...html.matchAll(/ id="([^"]+)"/g)].map((x) => x[1]), twice = ids.filter((x, i) => ids.indexOf(x) !== i); if (twice.length) throw new Error('ids twice: ' + [...new Set(twice)].slice(0, 8));
			const caps = f.sections.flatMap((s) => s.frames).map((c) => c.cap), bad = caps.filter((x, i) => x.length > 100 || caps.indexOf(x) !== i || x.includes('. ')); if (bad.length) throw new Error('a caption is too long, twice, or two sentences: ' + bad[0]);
			const marks = html.slice(html.indexOf('</helmet>')); if (/\{\{|\}\}/.test(marks)) throw new Error('{{ or }} in the markup'); if (marks.includes('\u2014')) console.log('  an em dash is in', f.name);
			const out = some ? `${process.env.OUT}/${f.folder}.html` : `${DESIGN}/${f.folder}/${f.name}.dc.html`, big = [...pics.values()].map((u) => u.length * 0.75);
			fs.writeFileSync(out, html); console.log(f.name, Math.round(html.length / 1024) + ' KB', all, 'canvases; css', Math.round(app.length / 1024) + ' KB; markup', Math.round(body.length / 1024) + ' KB;', pics.size, 'pictures, the largest', Math.round(Math.max(0, ...big) / 1024) + ' KB, together', Math.round(big.reduce((a, n) => a + n, 0) / 1024) + ' KB');
		}
	} finally { await b.close(); server.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
