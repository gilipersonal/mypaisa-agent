// MA-489, MA-491, MA-492: carries the picks 1a, 2a and 3a into the three board folders as the spec.
//   python3 ../all/build.py && python3 ../all/list-build.py && python3 ../../MA-492/kit/build.py 3a      (the live views, if they are not built)
//   perl -e 'alarm shift; exec @ARGV' 110 node build.cjs [words in a board's name]
// Each canvas is the drawing's own live view taken to the moment its caption names, and written down still: the page as it stands, the
// app's css for that size, and what moved, so Play shows it again and comes back to the moment. capture.cjs is what runs in the page.
const path = require('path'), fs = require('fs'), os = require('os'), http = require('http');
const ROUND = path.resolve(__dirname, '..'), DESIGN = path.resolve(ROUND, '../..'), REPO = path.resolve(DESIGN, '../..'), REVIEWS = DESIGN + '/reviews/';
const { chromium } = require(REPO + '/web/node_modules/@playwright/test'), { tree, grow, lit, wear, take } = require('./capture.cjs'), { boards, M } = require('./canvases.cjs'), { sheet: drawn } = require('./sheet.cjs');
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.woff2': 'font/woff2' };

/* 3a's badge wears the system's own tokens: its drawing named them itself, before DS v1 had them */
const LIT = (() => {
	const t = fs.readFileSync(REVIEWS + 'MA-492/3a.css', 'utf8'), a = t.indexOf(':root,'), z = t.indexOf('/* ---- the badge ---- */'), four = (of) => ['up', 'up-on', 'down', 'down-on'].map((k) => `--rf-${k}: var(--mp-${of}-${k});`).join(' ');
	if (a < 0 || z < a) throw new Error('3a.css has moved its tokens');
	return `${t.slice(0, a)}:root, .t-light, .t-dark { ${four('lit')} }\n.mp-hero { ${four('hero-lit')} }\n${t.slice(z)}`;
})();
const read = (file) => (file === 'MA-492/3a.css' || file === 'lit' ? LIT : fs.readFileSync(REVIEWS + file, 'utf8'));
const server = http.createServer((q, r) => { const f = path.join(DESIGN, decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (!f.startsWith(DESIGN) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': (TYPES[path.extname(f)] || 'application/octet-stream') + ';charset=utf-8' }); r.end(f.endsWith('MA-492/3a.css') ? LIT : fs.readFileSync(f)); });
const cache = os.homedir() + '/Library/Caches/ms-playwright/', shell = fs.readdirSync(cache).filter((d) => d.startsWith('chromium_headless_shell-')).sort().pop();

/* a rule whose shorthand holds a var() cannot be written back by the browser: its own words come from the source, by its place there */
const bare = (s) => s.replace(/["'\s]+/g, ''), sources = {};
function source(name, text) {
	if (sources[name]) return sources[name];
	let t = '', i = 0; for (;;) { const a = text.indexOf('/*', i); if (a < 0) { t += text.slice(i); break; } t += text.slice(i, a); i = text.indexOf('*/', a) + 2; }
	const by = {}; for (const m of t.matchAll(/([^{};]+)\{([^{}]*)\}/g)) (by[bare(m[1])] = by[bare(m[1])] || []).push(m[2].replace(/\s+/g, ' ').trim());
	return (sources[name] = by);
}
function words(r, text) {
	if (!/: ;/.test(r.raw)) return null;
	const all = source(r.file, text)[bare(r.was)] || [], known = r.raw.slice(r.raw.indexOf('{') + 1, r.raw.lastIndexOf('}')).split(';').map(bare).filter((d) => d && !d.endsWith(':')), score = (b) => known.filter((d) => bare(b).includes(d)).length + (/var\(/.test(b) ? 0.5 : 0);
	if (!all.length) throw new Error(`no source in ${r.file} for ${r.raw.slice(0, 140)}`);
	const own = all[r.occ]; return own && score(own) >= Math.max(...all.map(score)) ? own : all.slice().sort((a, b) => score(b) - score(a))[0];
}

/* the order the views load their css in; a picture's own css reaches only its own picture */
const RANK = ['MA-489/kit/pages/app.css', 'MA-492/kit/pages/app.css', 'MA-492/kit/kit.css', 'MA-489/kit/kit.css', 'MA-489/all/frame.css', 'MA-489/all/tags.css', 'MA-489/all/list.css', 'MA-492/3a.css', 'lit', 'dev0', 'dev1'];
const rank = (f) => (f.includes('/pics/') ? RANK.indexOf('MA-489/all/tags.css') + 0.5 : RANK.indexOf(f)), family = (f) => (f.includes('/pics/') ? path.basename(f, '.css') : '');
const kept = (sel, pic) => (!pic ? sel : sel.startsWith(':scope') ? `:scope:where([data-pic="${pic}"])${sel.slice(6)}` : `:where(:scope[data-pic="${pic}"]) ${sel}`);
let css, extras, layers;
const SIZE = { desk: 1440, phone: 390, iphone: 402, sheet: 1120 };

async function harvest(p, m) {
	/* 3a's own Assets, taken to the same state, for the badges the list wears */
	if (m.lit === 'open') { await p.locator('[data-kind=investments]').first().evaluate((n) => n.click()); await p.waitForTimeout(80); }
	const shape = await p.evaluate(() => { const g = document.querySelector('.trl-rows .rf-w'); return tree(g); });
	for (const s of { fell: ['.trl-step[data-way="down"]'], lead: ['.bigr .rf-b'], record: ['[data-kind=investments]', '.l5-kbody .rf-b'] }[m.lit] || []) { await p.locator(s).first().evaluate((n) => n.click()); await p.waitForTimeout(80); }
	if (m.hide) { await hide(p); await p.waitForTimeout(80); }
	return { ...(await p.evaluate(lit)), shape, pressed: m.lit === 'record' };
}
const hide = (p) => p.evaluate(() => { const shell = K.device === 'iphone' && document.getElementById('device').shadowRoot; (shell ? shell.querySelector('[aria-label="Hide amounts"]') : document.querySelector('[data-testid="mp.head.hide"]')).click(); });

async function shoot(b, base, c) {
	const m = M[c.moment], device = c.device, W = SIZE[device], big = device === 'desk', errors = [];
	const open = async (calm, view) => {
		const ctx = await b.newContext({ viewport: { width: W, height: device === 'iphone' ? 874 : 1000 }, reducedMotion: calm ? 'reduce' : 'no-preference' }), p = await ctx.newPage(); p.on('pageerror', (e) => errors.push(e.message));
		await p.addInitScript(`window.tree = ${tree}; window.grow = ${grow};`);
		await p.addInitScript(() => { const go = Element.prototype.animate; window.__log = []; window.__t0 = 0; Element.prototype.animate = function (k, o) { window.__t0 = window.__t0 || performance.now(); window.__log.push([this, k, typeof o === 'number' ? { duration: o } : o, performance.now() - window.__t0]); return go.call(this, k, o); }; });
		await p.goto(`${base}${view}-${device === 'sheet' ? 'desk' : device}.html${c.theme === 'dark' ? '#dark' : ''}`, { waitUntil: 'load' }); return p;
	};
	const list = m.view.includes('list-assets') && !m.drawn, worn = list ? await (async () => { const q = await open(true, 'MA-492/views/3a-assets'); await q.waitForTimeout(250); const o = await harvest(q, m); await q.context().close(); return o; })() : null;
	const p = await open(false, m.view); await p.waitForTimeout(1500);
	if (m.drawn) { await p.addStyleTag({ content: LIT }); await p.evaluate(drawn, m.drawn); }
	if (m.name) await p.evaluate((t) => { const was = document.querySelector('.a-ttl').textContent.trim(), w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); while (w.nextNode()) if (w.currentNode.nodeValue.trim() === was) w.currentNode.nodeValue = t; }, m.name);
	let H = 874;
	const bottom = () => p.evaluate((s) => { const r = document.querySelector(s).getBoundingClientRect(), k = document.querySelector('#main'); return Math.ceil(r.bottom + (k ? k.scrollTop : 0)); }, m.see);
	const fit = async () => { if (device === 'iphone') return; if (c.screen) { if (H !== 844) { H = 844; await p.setViewportSize({ width: W, height: H }); await p.waitForTimeout(200); } return; } const h = device === 'sheet' ? await bottom() : Math.max(big ? 900 : 844, await bottom() + (big ? 40 : 110)); if (h !== H) { H = h; await p.setViewportSize({ width: W, height: H }); await p.waitForTimeout(200); } };
	if (worn && !m.press.length) await dress();
	async function dress() { await p.addStyleTag({ content: LIT }); await p.evaluate(wear, worn); }
	await fit();
	for (let i = 0; i < m.press.length; i++) {
		if (i === m.press.length - 1) await p.evaluate(() => { window.__log = []; window.__t0 = 0; });
		const [what, key] = [].concat(m.press[i]);
		if (key) { await p.locator(what).first().focus(); await p.keyboard.press(key); } else if (what === 'hide') await hide(p); else await p.locator(what).first().evaluate((n) => n.click());
		/* what is pressed lifts by a css transition, which Play has to be told of */
		if (i === m.press.length - 1) await p.evaluate(() => new Promise((ok) => requestAnimationFrame(() => { const own = (a) => a instanceof CSSTransition && /^(transform|translate|scale|rotate|opacity)$/.test(a.transitionProperty) && a.effect.target && !a.effect.pseudoElement; document.getAnimations().filter(own).forEach((a) => { const { duration, delay, easing } = a.effect.getTiming(); window.__log.push([a.effect.target, a.effect.getKeyframes().map((k) => ({ [a.transitionProperty]: k[a.transitionProperty], offset: k.offset })), { duration, delay, easing, fill: 'backwards' }, 0]); }); ok(); })));
		await p.waitForTimeout(i === m.press.length - 1 ? 1100 : 450);
	}
	if (worn && m.press.length) await dress();
	if (!m.press.length && !m.arrives) await p.evaluate(() => { window.__log = []; });
	if (worn) await p.evaluate(() => { document.querySelectorAll('.rf-w.over').forEach((w) => w.classList.remove('over')); });
	if (!m.stays) await fit();
	if ((device === 'iphone' || c.screen) && c.down) { await p.evaluate(([s, down]) => { const r = document.querySelector(s).getBoundingClientRect(); K.scroller.scrollTop += down === 'end' ? 1e5 : r.top - down; }, [c.at || m.see, c.down]); await p.waitForTimeout(120); }
	const t = await p.evaluate(take, { fid: c.fid, see: m.see, crop: !!c.crop, W, H });
	for (const r of t.rules) {
		const own = words(r, t.shade[r.file] || (r.where === 'app' ? read(r.file) : '')), to = css[r.where === 'dev' ? 'dev' : device], file = r.file === 'lit' ? 'MA-492/3a.css' : r.file, k = [r.layer, r.at, r.where === 'dev' ? r.raw : file.includes('app.css') ? r.raw : file + r.idx].join('|');
		const body = (own ? ` { ${own} }` : ' ' + r.body).replace(/rgb\(246, 244, 241\)/g, 'var(--mp-bg)').replace(/--color-white: #fff;/, '');
		if (!to.has(k)) to.set(k, { layer: r.layer, at: r.at, body, sels: new Set(), rank: rank(file), idx: r.idx });
		r.sels.forEach((s) => to.get(k).sels.add(kept(s, family(r.file))));
	}
	Object.assign(extras, t.extra); layers = layers || t.order; if (errors.length) throw new Error(c.fid + ': ' + errors.join('; '));
	await p.context().close();
	const pic = family((t.rules.find((r) => r.file.includes('/pics/')) || { file: '' }).file), attrs = `data-page="${m.page}" data-device="${device === 'sheet' ? 'desk' : device}"${pic ? ` data-pic="${pic}"` : ''}`, size = `--fvw:${W}px;--fvh:${H}px`, cap = c.cap;
	let frame, y = 0; const down = (h) => h.replace(/ data-down="(\d+)"/, (x, n) => { y = +n; return ' data-down=""'; });
	if (c.crop) frame = `<div class="fvw fvc mp t-${c.theme}" style="width:${t.box.w}px;height:${t.box.h}px" data-screen-label="${cap}"><div class="fv fv-${device} t-${c.theme}" ${attrs} style="${size};width:${W}px;height:${device === 'iphone' ? 6000 : H}px;left:${-t.box.x}px;top:${-t.box.y}px;position:absolute">${t.html}</div></div>`;
	else if (device === 'iphone') { frame = down(t.html).split('class="fv fv-iphone').join(`${attrs} style="${size}" class="t-${c.theme} fv fv-iphone`).replace(/ id="[^"]*-dev"/, ` data-screen-label="${cap}" style="--down:${-y}px"`); }
	else { const still = down(t.html); frame = `<div class="fvw mp t-${c.theme}" style="width:${W}px;height:${H}px" data-screen-label="${cap}"><div class="fv fv-${device} t-${c.theme}" ${attrs} style="${size};width:${W}px;height:${H}px;--down:${-y}px">${still}</div></div>`; }
	const play = frame.includes('data-fx=') && !c.still ? `<div class="fm-try"><button type="button" data-fmplay="">${m.play || (m.press.length ? 'Play the move' : 'Play the arrival')}</button></div>` : '';
	return `<div class="dv-col" id="${c.fid}"><div class="dv-cap">${cap}</div>${play}${frame}</div>`;
}
function sheet(map, open) {
	let out = '', last = null; const flush = () => { if (last) out += (last.at ? '}' : '') + (last.layer ? '}' : '') + '\n'; };
	for (const r of [...map.values()].sort((a, b) => a.rank - b.rank || a.idx - b.idx)) {
		if (!last || last.layer !== r.layer || last.at !== r.at) { flush(); out += (r.layer ? `@layer ${r.layer} {` : '') + (r.at ? r.at + ' {' : ''); last = r; }
		out += `${[...r.sels].join(', ')}${r.body}\n`;
	}
	flush(); return `${open} {\n${out}}\n`;
}
(async () => {
	await new Promise((ok) => server.listen(0, '127.0.0.1', ok)); const base = `http://127.0.0.1:${server.address().port}/reviews/`;
	const b = await chromium.launch({ executablePath: `${cache}${shell}/chrome-headless-shell-mac-arm64/chrome-headless-shell` });
	const want = process.argv[2], whole = boards.some((f) => f.name === want);
	try {
		for (const f of boards) {
			if (want && (whole ? f.name !== want : !f.name.includes(want))) continue;
			css = { desk: new Map(), phone: new Map(), iphone: new Map(), sheet: new Map(), dev: new Map() }; extras = {}; layers = '';
			const all = f.sections.flatMap((s) => s.frames).filter((x) => x.moment), done = {}, left = all.slice();
			await Promise.all(Array.from({ length: 6 }, async () => { for (let c; (c = left.shift());) done[c.fid] = await shoot(b, base, c).catch((e) => { if (!/Timeout/.test(e.message)) throw e; console.log('  once more, the Mac was busy:', c.fid); return shoot(b, base, c); }).catch((e) => { throw new Error(`${c.fid}: ${e.message}`); }); }));
			const parts = f.sections.map((s) => `<section class="dv-turn" id="t-${s.id}" data-screen-label="${s.title}"><div class="dv-opt" id="${s.id}"><div class="dv-olabel"><a class="dv-oid" href="#${s.id}">${f.pick}</a><span class="dv-oname">${s.title}</span><span class="dv-keys">${s.keys || f.keys}</span></div><p class="dv-lead">${s.lead}</p><div class="dv-row">${s.frames.map((c) => done[c.fid] || `<div class="dv-col" id="${c.fid}"><div class="dv-cap">${c.cap}</div><div class="fm-words mp t-light" data-screen-label="${c.cap}">${c.words}</div></div>`).join('')}</div><div class="bnotes">${s.notes.map((n) => `<p>${n}</p>`).join('')}</div></div></section>`);
			const app = Object.entries(css).filter(([, m]) => m.size).map(([k, m]) => sheet(m, k === 'dev' ? '@scope (.dev) to (.fv)' : `@scope (.fv-${k})`)).join('');
			const used = Object.entries(extras).filter(([k]) => app.includes(k.split(' ')[1])).map(([, t]) => t).join('\n');
			const js = fs.readFileSync(__dirname + '/board.js', 'utf8'); if (/\s[a-z]+[A-Z]\w*\s*=[^=]/.test(js)) throw new Error('a camel-case name before "=" is renamed by support.js');
			const html = `<!DOCTYPE html>\n<html lang="en">\n  <head>\n    <meta charset="utf-8" />\n    <meta name="viewport" content="width=device-width, initial-scale=1" />\n    <title>${f.name}</title>\n    <script src="./support.js"></script>\n  </head>\n  <body>\n    <x-dc>\n      <helmet data-dc-atomics>\n        <meta name="design_doc_mode" content="canvas" />\n        <link rel="stylesheet" href="tokens.css" />\n${f.folder === 'ios-v1' ? '        <link rel="stylesheet" href="ios.css" />\n' : ''}        <link rel="stylesheet" href="motion.css" />\n        <script src="motion.js"></script>\n        <style>\n${layers}\n${fs.readFileSync(__dirname + '/board.css', 'utf8')}\n${used}\n${app}</style>\n        <script>\n${js}</script>\n      </helmet>\n<section class="dv-turn" id="t0" data-screen-label="${f.name}: intro"><div class="dv-thd"><a class="dv-tid" href="#t0">${f.keys}</a><span class="dv-tname">${f.title}</span></div>${f.intro.map((n) => `<p class="dv-intro">${n}</p>`).join('')}</section>${parts.join('')}\n    </x-dc>\n  </body>\n</html>\n`;
			const ids = [...html.matchAll(/ id="([^"]+)"/g)].map((x) => x[1]), twice = ids.filter((x, i) => ids.indexOf(x) !== i); if (twice.length) throw new Error('ids twice: ' + [...new Set(twice)].slice(0, 8));
			const caps = f.sections.flatMap((s) => s.frames).map((c) => c.cap), bad = caps.filter((x, i) => x.length > 100 || caps.indexOf(x) !== i || x.includes('. ')); if (bad.length) throw new Error('a caption is too long, twice, or two sentences: ' + bad[0]);
			if (/\{\{|\}\}/.test(html.slice(html.indexOf('</helmet>')))) throw new Error('{{ or }} in the markup');
			if (html.slice(html.indexOf('</helmet>')).includes('\u2014')) console.log('  an em dash is in', f.name);
			fs.writeFileSync(`${DESIGN}/${f.folder}/${f.name}.dc.html`, html); console.log(f.name, Math.round(html.length / 1024) + ' KB', all.length, 'canvases, css', Math.round(app.length / 1024) + ' KB');
		}
	} finally { await b.close(); server.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
