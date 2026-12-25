// MA-484: carries the pick 2a, Follow the money, into the two board folders as the spec.
//   python3 ../kit/build.py 2a      (the option's live views, if they are not built)
//   perl -e 'alarm shift; exec @ARGV' 170 node build.cjs [views folder's round]
// Each canvas is the option's own live view taken to the moment its caption names, and written down still: the page as it
// stands, the app's css for that size, and what the press moved, so Play shows the same trip and comes back to the moment.
const path = require('path'), fs = require('fs'), os = require('os'), http = require('http');
const ROUND = path.resolve(__dirname, '..'), DESIGN = path.resolve(ROUND, '../..'), REPO = path.resolve(DESIGN, '../..');
const { chromium } = require(REPO + '/web/node_modules/@playwright/test');
const FROM = path.resolve(process.argv[2] || (fs.existsSync(ROUND + '/views') ? ROUND : REPO + '/.claude/worktrees/MA-484/docs/design/reviews/MA-484')), ROOT = path.resolve(FROM, '../..');
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.woff2': 'font/woff2' };
const server = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (!f.startsWith(ROOT) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': (TYPES[path.extname(f)] || 'application/octet-stream') + ';charset=utf-8' }); r.end(fs.readFileSync(f)); });
const cache = os.homedir() + '/Library/Caches/ms-playwright/', shell = fs.readdirSync(cache).filter((d) => d.startsWith('chromium_headless_shell-')).sort().pop();

const LONG = 'Home loan · Willow and Harbour Cooperative Building Society, Lake View and Park Road (…7310)';
const LONGHOME = 'Flat, Lake View Garden Residences, Tower Four, on the corner of Park Road and Harbour Street';
/* page, the presses, what must be in the picture; half: stop the last press there (ms); crop: only that; edit: before the option's script */
const M = {
	kind: { page: 'assets', press: ['[data-kind=property]'], see: '.l5-kinds' },
	part: { page: 'assets', press: ['.pc-lrow[data-part=investments]'], see: '[data-testid="mp.parts.chart"]' },
	half: { page: 'assets', press: ['.pc-segc .mp-seg-i:nth-child(2)'], half: 330, see: '[data-testid="mp.parts.chart"]' },
	loan: { page: 'debts', press: ['.pc-lrow[data-part=home_loan_1]'], see: '[data-testid="mp.parts.chart"]' },
	member: { page: 'debts', press: ['.pc-segc .mp-seg-i:nth-child(2)'], see: '[data-testid="mp.parts.chart"]' },
	owed: { page: 'home', press: ['.fm-half:nth-child(2):visible, .fm-press:visible'], see: '.hm-loans' },
	rest: { page: 'home', press: [], see: '.hm-loans', crop: true },
	out: { page: 'home', press: ['.fm-press'], see: '.hm-loans', crop: true },
	ring: { page: 'home', press: ['.hm-kr:nth-child(3)'], see: '.hm-own', crop: true },
	hideKind: { page: 'assets', press: ['[data-kind=property]'], see: '.l5-kinds', crop: true, hide: true },
	hideLoans: { page: 'home', press: [], see: '.hm-loans', crop: true, hide: true },
	one: { page: 'home', press: [], see: '.hm-loans', crop: true, edit: 'one' },
	longLoan: { page: 'debts', press: ['.pc-lrow[data-part=home_loan_1]'], see: '[data-testid="mp.parts.chart"]', crop: true, edit: 'long' },
	longKind: { page: 'assets', press: ['[data-kind=property]'], see: '.l5-kinds', crop: true, edit: 'longKind' }
};

/* ---- in the page ---- */
const edit = ([what, LONG, LONGHOME]) => {
	const $$ = (s, at) => [...(at || document).querySelectorAll(s)];
	if (what === 'one') {
		const all = $$('.hm-loans .hm-loan'), v = all[0].querySelector('.hm-v').textContent.trim(); all.slice(1).forEach((n) => n.remove());
		$$('.hm-loans [data-testid="mp.lists.more"], .hm-loans .sa-open').forEach((n) => n.remove());
		const s = document.querySelector('.hm-loans .hm-sub'), w = document.createTreeWalker(s, NodeFilter.SHOW_TEXT); while (w.nextNode()) w.currentNode.nodeValue = w.currentNode.nodeValue.replace(/£[\d,]+/, v);
	}
	if (what === 'long') $$('.pc-lrow[data-part=home_loan_1] .pc-ln .mp-sub').forEach((n) => { n.textContent = LONG; });
	if (what === 'longKind') { const t = document.querySelector('template[data-state="open-property"]').content, row = t.querySelectorAll('.rr')[1], w = document.createTreeWalker(row, NodeFilter.SHOW_TEXT); while (w.nextNode()) if (/^\s*Flat, Pune\s*$/.test(w.currentNode.nodeValue)) w.currentNode.nodeValue = LONGHOME; }
};
const take = ({ fid, see, crop, hide, device, W, H }) => {
	const dev = document.querySelector('#device');
	const o = dev && crop ? dev.querySelector('.mp-app').getBoundingClientRect() : { left: 0, top: 0 }, target = document.querySelector(see).getBoundingClientRect(), view = crop ? { left: target.left - 16, top: target.top - 16, right: target.right + 16, bottom: target.bottom + 16 } : { left: 0, top: 0, right: W, bottom: H };
	const SKIP = /^(SCRIPT|TEMPLATE|STYLE|LINK|META|TITLE)$/;
	document.querySelectorAll('[data-dc-fx]').forEach((n) => n.removeAttribute('data-dc-fx'));
	const fx = new Map(); (window.__log || []).forEach(([n, k, o]) => { if (n.isConnected) fx.set(n, (fx.get(n) || []).concat([[k, o]])); });
	const AMOUNT = /([£₹$€])\s?\d+(?:,\d+)*(?:\.\d+)?(?:\s?(?:k|m|bn|L|Cr|lakh|crore)\b)?/g;
	const copy = (n) => {
		if (n.nodeType === 3) return document.createTextNode(hide && !/ = /.test(n.nodeValue) ? n.nodeValue.replace(AMOUNT, '$1••••') : n.nodeValue);
		if (n.nodeType !== 1 || SKIP.test(n.tagName)) return null;
		if (n.tagName === 'SLOT') return Object.assign(document.createElement('div'), { className: 'fv fv-iphone', id: 'SLOT' });
		const c = n.cloneNode(false), r = n.getBoundingClientRect(), s = getComputedStyle(n), html = n instanceof HTMLElement;
		c.removeAttribute('title');
		if (hide && c.getAttribute('aria-label')) c.setAttribute('aria-label', c.getAttribute('aria-label').replace(AMOUNT, 'hidden'));
		const away = r.bottom <= view.top || r.top >= view.bottom || r.right <= view.left || r.left >= view.right;
		if (html && away && !(dev && !crop) && s.display !== 'contents' && s.position !== 'fixed' && r.height > 1 && !n.contains(document.querySelector(see))) { c.classList.add('fvx'); c.style.width = r.width + 'px'; c.style.height = r.height + 'px'; return c; }
		if (fx.has(n)) {
			c.setAttribute('data-fx', JSON.stringify(fx.get(n)));
			if (window.__half) { if (s.transform !== 'none') c.style.transform = s.transform; if (s.clipPath !== 'none') c.style.clipPath = s.clipPath; }
		}
		if (n.scrollTop) c.setAttribute('data-down', Math.round(n.scrollTop));
		if (/auto|scroll/.test(s.overflowY + s.overflowX)) c.setAttribute('data-fvs', '');
		n.childNodes.forEach((k) => { const q = copy(k); if (q) c.appendChild(q); });
		return c;
	};
	const flat = (root) => { const box = document.createElement('div'); root.childNodes.forEach((k) => { const q = copy(k); if (q) box.appendChild(q); }); return box; };
	/* ids are the frame's own */
	const own = (box) => {
		const ids = [...box.querySelectorAll('[id]')].map((n) => n.id).filter((i) => i !== 'SLOT'), was = new Set(ids);
		box.querySelectorAll('*').forEach((n) => { for (const a of [...n.attributes]) {
			if (a.name === 'id' && was.has(a.value)) n.setAttribute('id', fid + '-' + a.value);
			else if (/^(aria-(controls|labelledby|describedby|owns)|for)$/.test(a.name)) { const v = a.value.split(/\s+/).filter((x) => was.has(x)).map((x) => fid + '-' + x).join(' '); if (v) n.setAttribute(a.name, v); else n.removeAttribute(a.name); }
			else if (/url\(["']?#|^#./.test(a.value) && a.name !== 'data-fx') n.setAttribute(a.name, a.value.replace(/(url\(["']?#|^#)([\w-]+)/g, (m, p, i) => (was.has(i) ? p + fid + '-' + i : m)));
		} });
		return box;
	};
	let html;
	const inner = own(flat(dev ? dev : document.body));
	inner.querySelectorAll('[tabindex]').forEach((n) => n.removeAttribute('tabindex'));
	if (dev && !crop) { const d = own(flat(dev.shadowRoot)); d.querySelector('#SLOT').append(...inner.childNodes); d.querySelector('#SLOT').removeAttribute('id'); html = d.querySelector('.dev').outerHTML; }
	else html = inner.innerHTML;

	/* the css this view uses, for this size */
	const seen = (root) => (sel) => { try { const q = sel.replace(/::[\w-]+(\([^()]*\))?/g, '').replace(/:(focus-visible|focus-within|focus|active)\b/g, '').replace(/:root|:host/g, '*').replace(/(^|[>+~(,]\s*)(?=\s*(?:[,)]|$))/g, '$1*'); return !!root.querySelector(q) || (root === document && document.documentElement.matches(q)); } catch (e) { return true; } };
	const toScope = (sel) => sel.replace(/:root\b/g, ':scope').replace(/(^|[\s,(>])(html|body)(?=$|[\s,.:[)>])/g, '$1:scope').replace(/:host\b/g, ':scope').replace(/#device\b/g, ':scope');
	const units = (t) => t.replace(/\b100(d|s|l)?vh\b/g, 'var(--fvh)').replace(/\b100(d|s|l)?vw\b/g, 'var(--fvw)').replace(/\b(\d+)(d|s|l)?vh\b/g, 'calc(var(--fvh) * .$1)');
	const rules = [], extra = {}; let order = '';
	const walk = (list, has, wrap) => { for (const r of list) {
		if (r instanceof CSSStyleRule) {
			if (/:hover/.test(r.selectorText) || r.selectorText === '#device') continue;
			if (/--mp-[\w-]+\s*:/.test(r.style.cssText) && /:root|\.t-(light|dark)\s*(,|$)/.test(r.selectorText) && wrap.where === 'app') continue;
			const keep = r.selectorText.split(/,(?![^(]*\))/).filter((s) => has(s.trim())); if (!keep.length) continue;
			const body = r.cssText.slice(r.cssText.indexOf('{')); rules.push([wrap.where, wrap.layer, wrap.at, toScope(keep.map((s) => s.trim()).join(', ')) + ' ' + units(body), r.cssText]);
		} else if (r instanceof CSSMediaRule) { if (/prefers-|print|contrast/.test(r.conditionText)) { if (/reduced-motion: no-preference/.test(r.conditionText) && matchMedia(r.conditionText).matches) walk(r.cssRules, has, wrap); } else if (matchMedia(r.conditionText).matches) walk(r.cssRules, has, wrap); }
		else if (r instanceof CSSLayerBlockRule) walk(r.cssRules, has, { ...wrap, layer: r.name });
		else if (r instanceof CSSLayerStatementRule) order = order || r.cssText;
		else if (r instanceof CSSContainerRule) walk(r.cssRules, has, { ...wrap, at: r.cssText.slice(0, r.cssText.indexOf('{')).trim() });
		else if (r instanceof CSSSupportsRule) { if (CSS.supports(r.conditionText)) walk(r.cssRules, has, wrap); }
		else if (r instanceof CSSKeyframesRule) extra['@keyframes ' + r.name] = r.cssText;
		else if (window.CSSPropertyRule && r instanceof CSSPropertyRule) extra['@property ' + r.name] = r.cssText;
	} };
	for (const s of document.styleSheets) walk(s.cssRules, seen(document), { where: 'app', layer: '', at: '' });
	if (dev) for (const s of dev.shadowRoot.styleSheets) if (!s.href) walk(s.cssRules, seen(dev.shadowRoot), { where: 'dev', layer: '', at: '' });
	return { html, rules, extra, order, box: crop ? { x: Math.round(view.left - o.left), y: Math.round(view.top - o.top), w: Math.round(view.right - view.left), h: Math.round(view.bottom - view.top) } : null };
};

/* ---- the canvases ---- */
const canvases = require('./canvases.cjs');
/* a rule whose shorthand holds a var() cannot be written back by the browser: its own words come from the source */
const source = {}; for (const f of ['kit/pages/app.css', 'kit/kit.css', '2a.css']) for (const m of fs.readFileSync(`${FROM}/${f}`, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{};]+)\{([^{}]*)\}/g)) (source[m[1].replace(/\s+/g, '')] = source[m[1].replace(/\s+/g, '')] || []).push(m[2].replace(/\s+/g, ' ').trim());
const words = (raw) => {
	if (!/: ;/.test(raw)) return null;
	const at = raw.indexOf('{'), all = source[raw.slice(0, at).replace(/\s+/g, '')] || [], bare = (s) => s.replace(/\s+/g, '');
	const known = raw.slice(at + 1, raw.lastIndexOf('}')).split(';').map(bare).filter((d) => d && !d.endsWith(':')), score = (b) => known.filter((d) => bare(b).includes(d)).length + (/var\(/.test(b) ? 0.5 : 0);
	if (!all.length) throw new Error('no source for ' + raw.slice(0, 120));
	return all.slice().sort((a, b) => score(b) - score(a))[0];
};
const css = { desk: new Map(), phone: new Map(), iphone: new Map(), dev: new Map() }, extras = {}; let layers = '';
async function shoot(b, base, c) {
	const m = M[c.moment], device = c.device, W = { desk: 1440, phone: 390, iphone: 402 }[device];
	const ctx = await b.newContext({ viewport: { width: W, height: device === 'iphone' ? 874 : 1000 } }), p = await ctx.newPage(), errors = [];
	p.on('pageerror', (e) => errors.push(e.message));
	await p.addInitScript(() => { const go = Element.prototype.animate; window.__log = []; Element.prototype.animate = function (k, o) { window.__log.push([this, k, o]); const a = go.call(this, k, o); if (window.__half) { a.pause(); a.currentTime = window.__half; } return a; }; });
	await p.route('**/2a.js', async (r) => { if (m.edit) await p.waitForFunction(() => document.querySelector('script[src$="2a.js"]'), null, { polling: 20 }).then(() => p.evaluate(edit, [m.edit, LONG, LONGHOME])); await r.continue(); });
	await p.goto(`${base}2a-${m.page}-${device}.html${c.theme === 'dark' ? '#dark' : ''}`, { waitUntil: 'load' });
	await p.waitForTimeout(700);
	let H = 874;
	const bottom = () => p.evaluate((s) => { const r = document.querySelector(s).getBoundingClientRect(); return Math.ceil(r.bottom + (document.querySelector('#main') ? document.querySelector('#main').scrollTop : 0)); }, m.see);
	if (device !== 'iphone') { H = Math.max(device === 'desk' ? 900 : 844, await bottom() + (device === 'desk' ? 40 : 110)); await p.setViewportSize({ width: W, height: H }); await p.waitForTimeout(150); }
	else if (!c.top) await p.evaluate((s) => { const r = document.querySelector(s).getBoundingClientRect(); K.scroller.scrollTop += r.top - 178; }, m.see);
	await p.waitForTimeout(500);
	for (let i = 0; i < m.press.length; i++) {
		if (i === m.press.length - 1) await p.evaluate((h) => { window.__log = []; window.__half = h; }, m.half || 0);
		await p.locator(m.press[i]).first().evaluate((n) => n.click());
		if (!m.half) await p.waitForTimeout(900);
	}
	if (!m.press.length) await p.evaluate(() => { window.__log = []; });
	if (device !== 'iphone') { const h = Math.max(device === 'desk' ? 900 : 844, await bottom() + (device === 'desk' ? 40 : 110)); if (h !== H && !m.half) { H = h; await p.setViewportSize({ width: W, height: H }); await p.waitForTimeout(200); } }
	if (m.hide || m.edit === 'one') await p.evaluate(() => { document.querySelectorAll('.fm-fall,.fm-press').forEach((n) => n.remove()); document.querySelectorAll('.fm-wrap').forEach((n) => { n.className = ''; }); document.querySelectorAll('.l5-kt.open').forEach((n) => { n.classList.remove('open'); n.classList.add('stays-open'); }); });
	const t = await p.evaluate(take, { fid: c.fid, see: m.see, crop: !!m.crop, hide: !!m.hide, device, W, H });
	for (const [where, layer, at, was, raw] of t.rules) { const own = where === 'dev' ? null : words(raw), text = (own ? was.slice(0, was.indexOf(' {')) + ' { ' + own + ' }' : was).replace(/rgb\(246, 244, 241\)/g, 'var(--mp-bg)').replace(/--color-white: #fff;/, '').replace(/ box-shadow: rgba\(0, 0, 0, 0\.12\) 0px 1px 3px;/, ''); const to = css[where === 'dev' ? 'dev' : device], k = [layer, at, raw].join('|'); if (!to.has(k)) to.set(k, { layer, at, text, sels: new Set() }); to.get(k).sels.add(text.slice(0, text.indexOf(' {'))); }
	Object.assign(extras, t.extra); layers = layers || t.order; if (errors.length) throw new Error(c.fid + ': ' + errors.join('; '));
	await ctx.close();
	const attrs = `data-page="${m.page}" data-device="${device}" data-option="2a"`, size = `--fvw:${W}px;--fvh:${H}px`;
	const cap = c.cap, down = (h) => h.replace(/ data-down="(\d+)"/, (x, y) => { t.y = +y; return ' data-down=""'; });
	let frame;
	if (m.crop) frame = `<div class="fvw fvc mp t-${c.theme}" style="width:${t.box.w}px;height:${t.box.h}px" data-screen-label="${cap}"><div class="fv fv-${device} t-${c.theme}" ${attrs} style="${size};width:${W}px;height:${device === 'iphone' ? 6000 : H}px;left:${-t.box.x}px;top:${-t.box.y}px;position:absolute">${t.html}</div></div>`;
	else if (device === 'iphone') { frame = down(t.html).replace('class="fv fv-iphone"', `class="fv fv-iphone t-${c.theme}" ${attrs} style="${size}"`).replace(/ id="[^"]*-dev"/, ` data-screen-label="${cap}" style="--down:${-(t.y || 0)}px"`); }
	else frame = `<div class="fvw mp t-${c.theme}" style="width:${W}px;height:${H}px" data-screen-label="${cap}"><div class="fv fv-${device} t-${c.theme}" ${attrs} style="${size};width:${W}px;height:${H}px">${t.html}</div></div>`;
	const play = m.press.length && !m.hide ? `<div class="fm-try"><button type="button" data-fmplay="${m.half ? 'half' : ''}">Play the move</button></div>` : '';
	return `<div class="dv-col" id="${c.fid}"><div class="dv-cap">${cap}</div>${play}${frame}</div>`;
}
function sheet(map, open) {
	let out = '', last = null; const flush = () => { if (last) out += (last.at ? '}' : '') + (last.layer ? '}' : '') + '\n'; };
	for (const r of map.values()) {
		if (!last || last.layer !== r.layer || last.at !== r.at) { flush(); out += (r.layer ? `@layer ${r.layer} {` : '') + (r.at ? r.at + ' {' : ''); last = r; }
		out += `${[...new Set([...r.sels].join(', ').split(/,\s*(?![^(]*\))/))].join(', ')}${r.text.slice(r.text.indexOf(' {'))}\n`;
	}
	flush(); return `${open} {\n${out}}\n`;
}
(async () => {
	await new Promise((ok) => server.listen(0, '127.0.0.1', ok)); const base = `http://127.0.0.1:${server.address().port}/reviews/MA-484/views/`;
	const b = await chromium.launch({ executablePath: `${cache}${shell}/chrome-headless-shell-mac-arm64/chrome-headless-shell` });
	try {
		for (const f of canvases) {
			Object.values(css).forEach((m) => m.clear()); Object.keys(extras).forEach((k) => delete extras[k]);
			const all = f.sections.flatMap((s) => s.frames).filter((x) => x.moment), done = {};
			for (let i = 0; i < all.length; i += 6) await Promise.all(all.slice(i, i + 6).map(async (c) => { done[c.fid] = await shoot(b, base, c); }));
			const parts = f.sections.map((s) => `<section class="dv-turn" id="t-${s.id}" data-screen-label="${s.title}"><div class="dv-opt" id="${s.id}"><div class="dv-olabel"><a class="dv-oid" href="#${s.id}">2a</a><span class="dv-oname">${s.title}</span><span class="dv-keys">MA-484</span></div><p class="dv-lead">${s.lead}</p><div class="dv-row">${s.frames.map((c) => done[c.fid] || `<div class="dv-col" id="${c.fid}"><div class="dv-cap">${c.cap}</div><div class="fm-words mp t-light" data-screen-label="${c.cap}">${c.words}</div></div>`).join('')}</div><div class="bnotes">${s.notes.map((n) => `<p>${n}</p>`).join('')}</div></div></section>`);
			let app = Object.entries(css).filter(([, m]) => m.size).map(([k, m]) => sheet(m, k === 'dev' ? '@scope (.dev) to (.fv)' : `@scope (.fv-${k})`)).join('');
			const used = Object.entries(extras).filter(([k]) => app.includes(k.split(' ')[1])).map(([, t]) => t).join('\n');
			const js = fs.readFileSync(__dirname + '/board.js', 'utf8'); if (/\s[a-z]+[A-Z]\w*\s*=[^=]/.test(js)) throw new Error('a camel-case name before "=" is renamed by support.js');
			const ios = f.folder === 'ios-v1';
			const html = `<!DOCTYPE html>\n<html lang="en">\n  <head>\n    <meta charset="utf-8" />\n    <meta name="viewport" content="width=device-width, initial-scale=1" />\n    <title>${f.name}</title>\n    <script src="./support.js"></script>\n  </head>\n  <body>\n    <x-dc>\n      <helmet data-dc-atomics>\n        <meta name="design_doc_mode" content="canvas" />\n        <link rel="stylesheet" href="tokens.css" />\n${ios ? '        <link rel="stylesheet" href="ios.css" />\n' : ''}        <link rel="stylesheet" href="motion.css" />\n        <script src="motion.js"></script>\n        <style>\n${layers}\n${fs.readFileSync(__dirname + '/board.css', 'utf8')}\n${used}\n${app}</style>\n        <script>\n${js}</script>\n      </helmet>\n<section class="dv-turn" id="t0" data-screen-label="${f.name}: intro"><div class="dv-thd"><a class="dv-tid" href="#t0">MA-484</a><span class="dv-tname">${f.title}</span></div>${f.intro.map((n) => `<p class="dv-intro">${n}</p>`).join('')}</section>${parts.join('')}\n    </x-dc>\n  </body>\n</html>\n`;
			const ids = [...html.matchAll(/ id="([^"]+)"/g)].map((x) => x[1]), twice = ids.filter((x, i) => ids.indexOf(x) !== i); if (twice.length) throw new Error('ids twice: ' + [...new Set(twice)].slice(0, 8));
			if (/\{\{|\}\}/.test(html.slice(html.indexOf('</helmet>')))) throw new Error('{{ or }} in the markup');
			if (html.includes('\u2014')) console.log('  an em dash is in', f.name);
			fs.writeFileSync(`${DESIGN}/${f.folder}/${f.name}.dc.html`, html); console.log(f.name, Math.round(html.length / 1024) + ' KB', all.length, 'canvases, css', Math.round(app.length / 1024) + ' KB');
		}
	} finally { await b.close(); server.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
