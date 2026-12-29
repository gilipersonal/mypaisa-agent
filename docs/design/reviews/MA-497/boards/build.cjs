// MA-497: carries the pick, 3a The turning islands, into the board folders as the spec.
//   VIEWS=<a docs/design folder with the live views built> perl -e 'alarm shift; exec @ARGV' 590 node build.cjs [words in a board's name] [words in canvas ids, by comma]
// The views are made by `python3 ../kit/build.py 3a` and need kit/vendor (three.js r169, which git ignores); VIEWS says where they are, this folder's own if not said.
// Each canvas is the live view taken to the moment its caption names (canvases.cjs) and written down still: the page as it stands and the drawing's css for that
// size (capture.cjs), and, for the islands, one picture taken of the world alone, with nothing of the page over it. household.cjs gives a page other records.
// With canvas ids it builds only those and writes to $OUT instead of the board folder, to look at while working.
const path = require('path'), fs = require('fs'), os = require('os'), http = require('http'), crypto = require('crypto');
const DESIGN = path.resolve(__dirname, '../../..'), REPO = path.resolve(DESIGN, '../..'), VIEWS = path.resolve(process.env.VIEWS || DESIGN), PORT = +(process.env.PORT || 8971);
const { chromium } = require(REPO + '/web/node_modules/@playwright/test'), { take, wait } = require('./capture.cjs'), { boards } = require('./canvases.cjs'), HOUSE = require('./household.cjs');
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.woff2': 'font/woff2' };
const text = (file) => fs.readFileSync(VIEWS + '/reviews/' + file, 'utf8');

const HOUSES = new Map(Object.entries(HOUSE));
/* a view with other records in it: its documents are changed before the page draws anything */
function other(html, key) {
	const open = '<script type="application/json" id="data">', a = html.indexOf(open) + open.length, z = html.indexOf('</script>', a), K = JSON.parse(html.slice(a, z)), head = K.assets.head;
	const change = HOUSES.get(key); if (typeof change !== 'function') throw new Error('no such household'); change(K); return html.slice(0, a).split(head).join(K.assets.head) + JSON.stringify(K).split('</').join('<\\/') + html.slice(z);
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
const RANK = ['MA-497/kit/pages/app.css', 'MA-497/kit/kit.css', 'MA-497/3a.css', 'MA-497/kit/sheet.css', 'own', 'dev0', 'dev1'], rank = (f) => RANK.indexOf(/\/3a\/\w+\.css$/.test(f) ? 'own' : f);
const kept = (sel, page) => (!page ? sel : sel.startsWith(':where(:scope)') ? `:where(:scope[data-page="${page}"])${sel.slice(14)}` : sel.startsWith(':is(:scope, #device)') ? `:is(:scope, #device):where([data-page="${page}"])${sel.slice(20)}` : sel.startsWith(':scope') ? `:scope:where([data-page="${page}"])${sel.slice(6)}` : `:where(:scope[data-page="${page}"]) ${sel}`);
let css, extras, layers, pics;

/* each window's width and height, and how sharp its picture is */
const SIZE = { desk: [1440, 900, 2], phone: [390, 844, 2], iphone: [402, 874, 2] }, MOST = { desk: 120e3, phone: 70e3, iphone: 70e3 };
const settle = async (p, least) => {
	await p.waitForTimeout(least); let was = '';
	for (let i = 0; i < 40; i++) {
		const now = await p.evaluate(() => { const l = document.querySelector('.u-labels'); return document.getAnimations().some((a) => a.playState === 'running' && a.effect && a.effect.getComputedTiming().endTime < 1e5) || (l && l.childElementCount && l.classList.contains('off')) ? '' : [...document.querySelectorAll('.sht, .plate')].map((n) => n.style.transform + n.textContent).join('|') + '.'; });
		if (now && now === was) return; was = now; await p.waitForTimeout(160);
	}
};
/* one still picture of the islands: the world alone, with every word and control of the page out of sight */
const ALONE = '*, *::before, *::after { visibility: hidden !important; } [data-host="world"], [data-host="world"] *, [data-host="world"] *::before, [data-host="world"] *::after, .h-sky, .s-stage { visibility: visible !important; } .u-labels, .u-labels * { visibility: hidden !important; }';
const alone = (p, on) => p.evaluate(([css, on]) => { const d = document.querySelector('#device'), roots = [document.head].concat(d ? d.shadowRoot : []); roots.forEach((r, i) => { const was = r.querySelector('#alone'); if (was) was.remove(); if (on) r.appendChild(Object.assign(document.createElement('style'), { id: 'alone', textContent: i ? '* { visibility: hidden !important; }' : css })); }); }, [ALONE, on]);
async function picture(p, press, most, W, H) {
	const at = await p.evaluate(([W, H]) => { const n = document.querySelector('[data-host=world]'); if (!n || !n.childElementCount) return null; const r = n.getBoundingClientRect(), x = Math.max(0, r.left), y = Math.max(0, r.top); return { x, y, w: Math.min(W, r.right) - x, h: Math.min(H, r.bottom) - y }; }, [W, H]);
	if (!at || at.w < 2 || at.h < 2) return null;
	await alone(p, true); if (press) await press(); const png = await p.screenshot({ clip: { x: at.x, y: at.y, width: at.w, height: at.h } }); await alone(p, false);
	/* as good as fits: the browser's own webp, a little plainer until it is small enough */
	const q = await p.context().newPage(); const url = await q.evaluate(async ([b, most]) => { const i = new Image(); i.src = 'data:image/png;base64,' + b; await i.decode(); const c = document.createElement('canvas'); c.width = i.naturalWidth; c.height = i.naturalHeight; c.getContext('2d').drawImage(i, 0, 0); let u = ''; for (let k = 0.9; k > 0.3; k -= 0.06) { u = c.toDataURL('image/webp', k); if (u.length * 0.75 < most) break; } return u; }, [png.toString('base64'), most]); await q.close();
	const name = 'fvp-' + crypto.createHash('sha1').update(url).digest('hex').slice(0, 10); pics.set(name, url); return { ...at, name };
}

async function shoot(b, base, c) {
	const m = c.m, device = c.device, [W, H0, sharp] = SIZE[device], errors = [];
	const ctx = await b.newContext({ viewport: { width: W, height: H0 }, deviceScaleFactor: sharp, hasTouch: device !== 'desk' }), p = await ctx.newPage(); p.on('pageerror', (e) => errors.push(e.message));
	try {
		await p.goto(`${base}MA-497/views/3a-${m.page}-${device}.html${m.house ? '?house=' + m.house : ''}#${c.theme}${m.live ? '' : '-calm'}${m.flat ? '-flat' : ''}`, { waitUntil: 'load' }); await settle(p, 2200);
		const go = async (step) => { const [what, key, times] = [].concat(step); if (key) { await p.locator(what).first().focus(); for (let i = 0; i < (times || 1); i++) await p.keyboard.press(key); } else if (what === 'hide') await p.evaluate(() => { const d = document.getElementById('device'); (d ? d.shadowRoot.querySelector('[aria-label="Hide amounts"]') : document.querySelector('[data-testid="mp.head.hide"]')).click(); }); else await p.locator(what).first().evaluate((n) => n.click()); };
		/* a laptop's window is as tall as its page, so the whole of it is on the board; a window over the page is drawn in the one it opens in */
		let H = H0; if (device === 'desk' && !c.screen) { H = Math.max(H0, await p.evaluate(() => { const m = document.querySelector('#main'); return Math.ceil(document.querySelector('#rec').getBoundingClientRect().bottom + (m ? m.scrollTop : 0)) + 40; })); if (H !== H0) { await p.setViewportSize({ width: W, height: H }); await settle(p, 600); } }
		let pic = null;
		if (m.turning) { const last = m.press[m.press.length - 1]; for (const s of m.press.slice(0, -1)) { await go(s); await settle(p, 500); } pic = await picture(p, async () => { await go(last); await p.waitForTimeout(m.turning); }, MOST[device], W, H); await settle(p, 1400); }
		else {
			for (const s of m.press) { await go(s); await settle(p, m.live ? 1700 : 450); }
			if (m.scroll) { await p.evaluate((what) => { const n = document.querySelector(what), k = n.closest('.sht-body') || K.scroller; k.scrollTop += n.getBoundingClientRect().top - k.getBoundingClientRect().top; }, m.scroll); await p.waitForTimeout(250); }
			if (m.wait) await p.evaluate(`window.atOnce = ${wait}`);
			await p.evaluate(() => document.activeElement && document.activeElement.blur()); if (!m.wait) await settle(p, 300); if (!c.crop || c.crop === '.h-sky, .s-stage') pic = m.wait ? null : await picture(p, null, MOST[device], W, H);
		}
		const t = await p.evaluate(take, { fid: c.fid, see: c.crop || '#rec', crop: !!c.crop, pad: 0, pic, bare: !!m.turning, W, H }), to = (r) => { const k = r.where === 'dev' ? 'dev' : device; return css[k] || (css[k] = new Map()); };
		if (errors.length) throw new Error(errors.join('; '));
		for (const r of t.rules) {
			const own = words(r, t.shade[r.file] || text(r.file)), k = [r.layer, r.at, r.file.includes('app.css') ? r.raw : r.file + r.idx].join('|'), map = to(r);
			const body = (own ? ` { ${own} }` : ' ' + r.body).replace(/rgb\(246, 244, 241\)/g, 'var(--mp-bg)').replace(/--color-white: #fff;/, ' ');
			if (rank(r.file) < 0) throw new Error('css in no order: ' + r.file);
			if (!map.has(k)) map.set(k, { layer: r.layer, at: r.at, body, sels: new Set(), rank: rank(r.file), idx: r.idx });
			r.sels.forEach((s) => map.get(k).sels.add(kept(s, r.page)));
		}
		Object.assign(extras, t.extra); layers = layers || t.order;
		const attrs = `data-page="${m.page}" data-option="3a" data-device="${device}"`, over = t.over.replace(/"/g, '&quot;'), size = `--fvw:${W}px;--fvh:${H}px;`, look = `t-${c.theme}${t.hid ? ' u-hid' : ''}`;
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
			const parts = f.sections.filter((s) => s.frames.some((c) => done[c.fid])).map((s) => `<section class="dv-turn" id="${s.id}" data-screen-label="${s.title}"><div class="dv-opt" id="${s.id}-3a"><div class="dv-olabel"><a class="dv-oid" href="#${s.id}">${f.pick}</a><span class="dv-oname">${s.title}</span><span class="dv-keys">${f.keys}</span></div><p class="dv-lead">${s.lead}</p><div class="dv-row">${s.frames.map((c) => done[c.fid] || '').join('')}</div><div class="bnotes">${s.notes.map((n) => `<p>${n}</p>`).join('')}</div></div></section>`);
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
