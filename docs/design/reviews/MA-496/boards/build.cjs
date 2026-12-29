// MA-496: carries the pick, 1b Floating islands, and the look its switch turns to, 1c Tickets out, into the board folders as the spec.
//   python3 ../kit/build.py 1b && python3 ../kit/build.py 1c      (the live views, if they are not built)
//   perl -e 'alarm shift; exec @ARGV' 420 node build.cjs [a board's name, or words in it]
// Each canvas is the drawing's own live view taken to the moment its caption names, and written down still: the page as it stands, the
// drawing's css for that size, and what moved, so Play shows it again and comes back to the moment. capture.cjs is what runs in the page;
// household.cjs gives a page 2 debts, 25, none, or a loan with next to nothing on record. The switch itself is ../switch.css and ../switch.js.
const path = require('path'), fs = require('fs'), os = require('os'), http = require('http');
const ROUND = path.resolve(__dirname, '..'), DESIGN = path.resolve(ROUND, '../..'), REPO = path.resolve(DESIGN, '../..'), REVIEWS = DESIGN + '/reviews/';
const { chromium } = require(process.env.PLAYWRIGHT || REPO + '/web/node_modules/@playwright/test'), { take } = require('./capture.cjs'), { boards, M } = require('./canvases.cjs'), HOUSE = require('./household.cjs');
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.woff2': 'font/woff2' };
const read = (file) => fs.readFileSync(REVIEWS + file, 'utf8');

/* a view with another household in it: its record is changed before the page draws anything */
function other(html, key) {
	const h = HOUSE[key], open = '<script type="application/json" id="data">', a = html.indexOf(open) + open.length, z = html.indexOf('</script>', a), R = JSON.parse(html.slice(a, z)), said = h.make(R);
	let page = html.slice(0, a); const swap = (was, now) => { if (!page.includes(was)) return; page = page.split(was).join(now); };
	if (h.head) swap(JSON.parse(html.slice(a, z)).debts.head, h.head); if (h.count) swap('10 debts', h.count); if (said) swap(said.was, said.now);
	return page + JSON.stringify(R).split('</').join('<\\/') + html.slice(z);
}
const server = http.createServer((q, r) => { const u = new URL(q.url, 'http://x'), f = path.join(DESIGN, decodeURIComponent(u.pathname)), d = u.searchParams.get('d'); if (!f.startsWith(DESIGN) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': (TYPES[path.extname(f)] || 'application/octet-stream') + ';charset=utf-8' }); r.end(d ? other(fs.readFileSync(f, 'utf8'), d) : fs.readFileSync(f)); });
const cache = os.homedir() + '/Library/Caches/ms-playwright/', shell = fs.readdirSync(cache).filter((d) => d.startsWith('chromium_headless_shell-')).sort().pop();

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

/* the order the views load their css in; a page's own css reaches only its own page */
const RANK = ['MA-496/kit/pages/app.css', 'MA-496/kit/kit.css', 'MA-496/switch.css', 'MA-496/1b.css', 'MA-496/1c.css', 'own', 'dev0', 'dev1'];
/* a home loan's and a card's pages begin with the mortgage's css, so that comes first */
const rank = (f) => (/\/1[bc]\//.test(f) ? RANK.indexOf('own') + (f.endsWith('/mortgage.css') ? 0 : 0.2) : RANK.indexOf(f));
const kept = (sel, page) => (!page ? sel : sel.startsWith(':where(:scope)') ? `:where(:scope[data-page="${page}"])${sel.slice(14)}` : sel.startsWith(':scope') ? `:scope:where([data-page="${page}"])${sel.slice(6)}` : `:where(:scope[data-page="${page}"]) ${sel}`);
let css, extras, layers, shared;
/* the width and height of each window, the css it is drawn with, and the view it opens */
const SIZE = { desk: [1440, 900, 'desk'], short: [1440, 780, 'desk'], tablet: [768, 1024, 'desk'], phone: [390, 844, 'phone'], iphone: [402, 874, 'iphone'] };
const MARKED = (what) => { const dev = document.querySelector('#device'), roots = [document].concat(dev ? dev.shadowRoot : []); what.forEach(([s, how]) => { const n = roots.map((r) => r.querySelector(s)).find(Boolean); if (!n) throw new Error('nothing to mark: ' + s); n.setAttribute('data-fvq', how); }); };
const hide = (p) => p.evaluate(() => { const shell = K.device === 'iphone' && document.getElementById('device').shadowRoot; (shell ? shell.querySelector('[aria-label="Hide amounts"]') : document.querySelector('[data-testid="mp.head.hide"]')).click(); });
/* until nothing that ends is still moving */
const settle = async (p, least) => { await p.waitForTimeout(least); let was = ''; for (let i = 0; i < 40; i++) { const now = await p.evaluate(() => (document.getAnimations().some((a) => a.playState === 'running' && a.effect && a.effect.getComputedTiming().endTime < 1e5) ? '' : document.getElementById('rec').textContent + [...document.querySelectorAll('#rec [transform]')].map((n) => n.getAttribute('transform')))); if (now && now === was) return; was = now; await p.waitForTimeout(140); } };

/* a long run of points loses the ones that lie on the line between their neighbours (an eighth of a pixel), and each is said from the one before */
const f = (n) => String(n / 10).replace(/^(-?)0\./, '$1.');
function fewer(p) {
	if (p.length < 3) return p;
	const [x0, y0] = p[0], [x1, y1] = p[p.length - 1], len = Math.hypot(x1 - x0, y1 - y0); let far = 0, at = 0;
	for (let i = 1; i < p.length - 1; i++) { const q = len ? Math.abs((x1 - x0) * (y0 - p[i][1]) - (x0 - p[i][0]) * (y1 - y0)) / len : Math.hypot(p[i][0] - x0, p[i][1] - y0); if (q > far) { far = q; at = i; } }
	return far <= 1.25 ? [p[0], p[p.length - 1]] : fewer(p.slice(0, at + 1)).slice(0, -1).concat(fewer(p.slice(at)));
}
const pair = (a, b, first) => (first || a < 0 ? '' : ' ') + f(a) + (b < 0 ? '' : ' ') + f(b);
const shorter = (d) => {
	if (/^(M-?[\d.]+[ ,]-?[\d.]+(L-?[\d.]+[ ,]-?[\d.]+)*Z?)+$/.test(d) && !/\.\d\d/.test(d)) return [...d.matchAll(/M([^MZ]+)(Z?)/g)].map((m) => { const p = fewer(m[1].split('L').map((s) => s.split(/[ ,]/).map((n) => Math.round(n * 10)))); return 'M' + pair(p[0][0], p[0][1], true) + (p.length > 1 ? 'l' : '') + p.slice(1).map(([x, y], i) => pair(x - p[i][0], y - p[i][1], !i)).join('') + m[2]; }).join('');
	return d.replace(/a([\d.]+) \1 0 1 0 ([\d.]+) 0a\1 \1 0 1 0 -\2 0/g, 'a$1 $1 0 1 0 $2 0 $1 $1 0 1 0-$2 0');
};
/* a cloud is rings round one middle: each size of it is drawn once, and put where it goes */
const RING = /M(-?[\d.]+) (-?[\d.]+)a([\d.]+) \3 0 1 0 ([\d.]+) 0 ?a\3 \3 0 1 0 -\4 0/g;
function rings(h, sizes) {
	return h.replace(/<path d="(M[^"MZa-z]*a[^"]*)"([^>]*)><\/path>/g, (all, d, rest) => {
		const r = [...d.matchAll(RING)]; if (!r.length || r.map((x) => x[0]).join('') !== d || /id=|class=/.test(rest)) return all;
		const x = +r[0][1] + r[0][4] / 2, y = +r[0][2]; if (r.some((o) => Math.abs(+o[1] + o[4] / 2 - x) > 0.16 || Math.abs(o[2] - y) > 0.06)) return all;
		const key = r.length + ' ' + r[0][3]; if (!sizes.has(key)) sizes.set(key, { id: 'fvr' + sizes.size, d: r.map((o) => `M-${o[3]} 0a${o[3]} ${o[3]} 0 1 0 ${o[4]} 0 ${o[3]} ${o[3]} 0 1 0-${o[4]} 0`).join('') });
		return `<use href="#${sizes.get(key).id}" x="${near2(x)}" y="${near2(y)}"${rest}></use>`;
	});
}
const near2 = (n) => String(+n.toFixed(2));
const paths = (h) => h.replace(/ d="([^"]{60,})"/g, (m, d) => ` d="${shorter(d)}"`);
/* a place on the page needs no more than a hundredth of a pixel */
const near = (h) => h.replace(/(<[a-z][^<>]*)>/g, (tag) => tag.replace(/-?\d+\.\d{3,}/g, (n) => String(+(+n).toFixed(Math.abs(n) < 2 ? 4 : 2))));
/* the kept drawings: how each part is painted is said once. A drawing that is used sees no rule that names what it stands in, so each has a class of its own */
const LINE = 'fill: none; stroke-linejoin: round; stroke-linecap: round; stroke: ', INSIDE = { i0: 'fill: var(--i0)', i1: 'fill: var(--i1)', i2: 'fill: var(--i2)', i3: 'fill: var(--i3)', i4: 'fill: var(--i4)', w: 'fill: var(--iw)', ink: 'fill: var(--mp-hero)', l0: LINE + 'var(--i0)', l1: LINE + 'var(--i1)', l2: LINE + 'var(--i2)', lt: LINE + 'var(--i2)', l3: LINE + 'var(--i4)' };
function keeping(all, pick) {
	const paint = new Map(), sizes = new Map(), list = Object.entries(all); if (!list.length) return { css: '', html: '' };
	const html = list.map(([k, s]) => `<g id="${k}">${near(paths(rings(s, sizes))).replace(/ style="([^"]*)"/g, (m, w) => { if (!paint.has(w)) paint.set(w, 'fvp' + paint.size); return ` class="${paint.get(w)}"`; }).replace(/ class="(i[0-4]|w|ink|l[0-3]|lt)"/g, ' class="fvi-$1"')}</g>`).join('');
	return { css: (pick === '1b' ? Object.entries(INSIDE).map(([c, w]) => `.fvi-${c} { ${w} }\n`).join('') : '') + [...paint].map(([w, c]) => `.${c} { ${w.replace(/&quot;/g, '"')} }\n`).join(''), html: `<svg class="fv-kept" width="0" height="0" aria-hidden="true" style="position:absolute"><defs>${[...sizes.values()].map((s) => `<path id="${s.id}" d="${s.d}"></path>`).join('')}${html}</defs></svg>` };
}

async function shoot(b, base, c) {
	const m = M[c.moment], device = c.device, [W, H0, view] = SIZE[device], errors = [];
	const ctx = await b.newContext({ viewport: { width: W, height: H0 } }), p = await ctx.newPage(); p.on('pageerror', (e) => errors.push(e.message));
	await p.addInitScript(() => { const go = Element.prototype.animate; window.__log = []; window.__t0 = 0; Element.prototype.animate = function (k, o) { window.__t0 = window.__t0 || performance.now(); window.__log.push([this, k, typeof o === 'number' ? { duration: o } : o, performance.now() - window.__t0]); return go.call(this, k, o); }; });
	await p.goto(`${base}MA-496/views/${c.look}-${m.page}-${view}.html${m.house ? '?d=' + m.house : ''}${c.theme === 'dark' ? '#dark' : ''}`, { waitUntil: 'load' }); await settle(p, 1500);
	let H = H0;
	const bottom = () => p.evaluate(() => { const r = document.querySelector('#rec').getBoundingClientRect(), k = document.querySelector('#main'); return Math.ceil(r.bottom + (k ? k.scrollTop : 0)); });
	/* the window is as tall as the page, so the whole of it is on the board; a pop-up is drawn in the window it opens in */
	const fit = async () => { if (device === 'iphone' || c.screen) return; const h = Math.max(H0, await bottom() + (device === 'desk' ? 40 : 110)); if (h !== H) { H = h; await p.setViewportSize({ width: W, height: H }); await p.waitForTimeout(250); } };
	await fit();
	for (let i = 0; i < m.press.length; i++) {
		const last = i === m.press.length - 1, [what, key] = [].concat(m.press[i]); if (last) await p.evaluate(() => { window.__log = []; window.__t0 = 0; });
		if (key) { await p.locator(what).first().focus(); await p.keyboard.press(key); } else if (what === 'hide') await hide(p); else await p.locator(what).first().evaluate((n) => { n.focus({ preventScroll: true }); n.click(); });
		/* what moves by a css transition, which Play has to be told of */
		if (last) await p.evaluate(() => new Promise((ok) => requestAnimationFrame(() => { const own = (a) => a instanceof CSSTransition && /^(transform|translate|scale|rotate|opacity)$/.test(a.transitionProperty) && a.effect.target && !a.effect.pseudoElement; document.getAnimations().filter(own).forEach((a) => { const { duration, delay, easing } = a.effect.getTiming(); window.__log.push([a.effect.target, a.effect.getKeyframes().map((k) => ({ [a.transitionProperty]: k[a.transitionProperty], offset: k.offset })), { duration, delay, easing, fill: 'backwards' }, 0]); }); ok(); })));
		await settle(p, m.slow || (last ? 1100 : 500));
	}
	if (!m.press.length && !m.arrives) await p.evaluate(() => { window.__log = []; });
	if (m.mend) await p.evaluate(m.mend); await fit(); if (c.mark) await p.evaluate(MARKED, c.mark);
	if (c.down != null) { await p.evaluate(([s, down]) => { const r = document.querySelector(s).getBoundingClientRect(); K.scroller.scrollTop += down === 'end' ? 1e5 : r.top - down; }, [c.at || '#rec', c.down]); await p.waitForTimeout(150); }
	const t = await p.evaluate(take, { fid: c.fid, see: c.crop || '#rec', till: c.till, crop: !!c.crop, pad: c.pad || [0, 16, 0, 16], moves: c.theme === 'light' || !c.twin, W, H }), to = (r) => { const k = r.where === 'dev' ? 'dev' : device; return css[k] || (css[k] = new Map()); };
	for (const r of t.rules) {
		const own = words(r, t.shade[r.file] || read(r.file)), k = [r.layer, r.at, r.file.includes('app.css') ? r.raw : r.file + r.idx].join('|'), map = to(r);
		const body = (own ? ` { ${own} }` : ' ' + r.body).replace(/rgb\(246, 244, 241\)/g, 'var(--mp-bg)').replace(/--color-white: #fff;/, ' ');
		if (!map.has(k)) map.set(k, { layer: r.layer, at: r.at, body, sels: new Set(), rank: rank(r.file), idx: r.idx });
		r.sels.forEach((s) => map.get(k).sels.add(kept(s, r.page)));
	}
	for (const [k, s] of Object.entries(t.kept)) { if (shared[k] && shared[k] !== s) throw new Error('two drawings, one name: ' + k); shared[k] = s; }
	Object.assign(extras, t.extra); layers = layers || t.order; if (errors.length) throw new Error(c.fid + ': ' + errors.join('; '));
	await ctx.close();
	const attrs = `data-page="${m.page}" data-option="${c.look}" data-device="${view}"`, size = `--fvw:${W}px;--fvh:${H}px`, cap = c.cap;
	let frame, y = 0; const down = (h) => h.replace(/ data-down="(\d+)"/, (x, n) => { y = +n; return ' data-down="1"'; });
	if (c.crop) frame = `<div class="fvw fvc${c.side ? ' fvk' : ''} mp t-${c.theme}" style="width:${t.box.w}px;height:${t.box.h}px" data-screen-label="${cap}"><div class="fv fv-${device} t-${c.theme}" ${attrs} style="${size};width:${W}px;height:${H}px;left:${-t.box.x}px;top:${-t.box.y}px;position:absolute">${t.html}</div></div>`;
	else if (device === 'iphone') { frame = down(t.html).split('class="fv fv-iphone').join(`${attrs} style="${size}" class="t-${c.theme} fv fv-iphone`).replace(/ id="[^"]*-dev"/, ` data-screen-label="${cap}" style="--down:${-y}px"`); }
	else { const still = down(t.html); frame = `<div class="fvw mp t-${c.theme}" style="width:${W}px;height:${H}px" data-screen-label="${cap}"><div class="fv fv-${device} t-${c.theme}" ${attrs} style="${size};width:${W}px;height:${H}px;--down:${-y}px">${still}</div></div>`; }
	const play = frame.includes('data-fx=') ? `<div class="fm-try"><button type="button" data-fmplay="1">${m.press.length ? 'Play the move' : 'Play the arrival'}</button></div>` : '';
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
			css = {}; extras = {}; layers = ''; shared = {};
			const all = f.sections.flatMap((s) => s.frames).filter((x) => x.moment), done = {}, left = all.slice();
			await Promise.all(Array.from({ length: 5 }, async () => { for (let c; (c = left.shift());) done[c.fid] = await shoot(b, base, c).catch((e) => { if (!/Timeout/.test(e.message)) throw e; console.log('  once more, the Mac was busy:', c.fid); return shoot(b, base, c); }).catch((e) => { throw new Error(`${c.fid}: ${e.message}`); }); }));
			const parts = f.sections.map((s) => `<section class="dv-turn" id="t-${s.id}" data-screen-label="${s.title}"><div class="dv-opt" id="${s.id}"><div class="dv-olabel"><a class="dv-oid" href="#${s.id}">${f.pick}</a><span class="dv-oname">${s.title}</span><span class="dv-keys">${s.keys || f.keys}</span></div><p class="dv-lead">${s.lead}</p><div class="dv-row">${s.frames.map((c) => done[c.fid] || `<div class="dv-col" id="${c.fid}"><div class="dv-cap">${c.cap}</div><div class="fm-words mp t-light" data-screen-label="${c.cap}">${c.words}</div></div>`).join('')}</div><div class="bnotes">${s.notes.map((n) => `<p>${n}</p>`).join('')}</div></div></section>`);
			const app = Object.entries(css).filter(([, m]) => m.size).map(([k, m]) => sheet(m, k === 'dev' ? '@scope (.dev) to (.fv)' : `@scope (.fv-${k})`)).join('');
			const used = Object.entries(extras).filter(([k]) => app.includes(k.split(' ')[1])).map(([, t]) => t).join('\n');
			const js = fs.readFileSync(__dirname + '/board.js', 'utf8'); if (/\s[a-z]+[A-Z]\w*\s*=[^=]/.test(js)) throw new Error('a camel-case name before "=" is renamed by support.js');
			const store = keeping(shared, f.pick);
			const html = `<!DOCTYPE html>\n<html lang="en">\n  <head>\n    <meta charset="utf-8" />\n    <meta name="viewport" content="width=device-width, initial-scale=1" />\n    <title>${f.name}</title>\n    <script src="./support.js"></script>\n  </head>\n  <body>\n    <x-dc>\n      <helmet data-dc-atomics>\n        <meta name="design_doc_mode" content="canvas" />\n        <link rel="stylesheet" href="tokens.css" />\n${f.folder === 'ios-v1' ? '        <link rel="stylesheet" href="ios.css" />\n' : ''}        <link rel="stylesheet" href="motion.css" />\n        <script src="motion.js"></script>\n        <style>\n${layers}\n${fs.readFileSync(__dirname + '/board.css', 'utf8')}\n${used}\n${app}${store.css}</style>\n        <script>\n${js}</script>\n      </helmet>\n<section class="dv-turn" id="t0" data-screen-label="${f.name}: intro"><div class="dv-thd"><a class="dv-tid" href="#t0">${f.keys}</a><span class="dv-tname">${f.title}</span></div>${f.intro.map((n) => `<p class="dv-intro">${n}</p>`).join('')}</section>${store.html}${near(paths(parts.join('')))}\n    </x-dc>\n  </body>\n</html>\n`;
			if (Object.keys(shared).some((k) => !html.includes(`href="#${k}"`))) throw new Error('a drawing nobody uses');
			const ids = [...html.matchAll(/ id="([^"]+)"/g)].map((x) => x[1]), twice = ids.filter((x, i) => ids.indexOf(x) !== i); if (twice.length) throw new Error('ids twice: ' + [...new Set(twice)].slice(0, 8));
			const caps = f.sections.flatMap((s) => s.frames).map((c) => c.cap), bad = caps.filter((x, i) => x.length > 100 || caps.indexOf(x) !== i || x.includes('. ')); if (bad.length) throw new Error('a caption is too long, twice, or two sentences: ' + bad[0]);
			if (/\{\{|\}\}/.test(html.slice(html.indexOf('</helmet>')))) throw new Error('{{ or }} in the markup');
			if (html.slice(html.indexOf('</helmet>')).includes('\u2014')) console.log('  an em dash is in', f.name);
			fs.writeFileSync(`${DESIGN}/${f.folder}/${f.name}.dc.html`, html); console.log(f.name, Math.round(html.length / 1024) + ' KB', all.length, 'canvases, css', Math.round(app.length / 1024) + ' KB');
		}
	} finally { await b.close(); server.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
