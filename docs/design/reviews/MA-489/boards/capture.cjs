// MA-489: what runs inside a live view: it takes the page as it stands, with the css it uses, for build.cjs to write down still.
/* a part of the page as plain data, and that data as a part of another page */
const tree = (n) => (n.nodeType === 3 ? n.nodeValue : n.nodeType !== 1 ? null : { t: n.localName, s: n.namespaceURI.endsWith('svg') ? 1 : 0, a: [...n.attributes].map((x) => [x.name, x.value]), c: [...n.childNodes].map(tree).filter((x) => x !== null) });
const grow = (x) => { if (typeof x === 'string') return document.createTextNode(x); const n = x.s ? document.createElementNS('http://www.w3.org/2000/svg', x.t) : document.createElement(x.t); x.a.forEach(([k, v]) => n.setAttribute(k, v)); x.c.forEach((k) => n.appendChild(grow(k))); return n; };

/* 3a's Assets, as it stands: the total's badge, each kind's, the card of how it got there, and one record's */
const lit = () => {
	const $ = (s) => document.querySelector(s), out = { kinds: {} };
	out.lead = tree($('.bigr .rf-w')); out.card = tree($('.trl-read').closest('section'));
	document.querySelectorAll('.l5-kth').forEach((k) => { out.kinds[k.querySelector('.rf-cover').dataset.kind] = [...k.querySelector('.trl-pct').childNodes].map(tree); });
	const row = $('.l5-kbody .rr:has(.rf-w)'); if (row) out.row = { name: row.querySelector('.mp-w6').textContent.trim(), badge: tree(row.querySelector('.rf-w')) };
	return out;
};
/* 2a's list with 3a's badges in it: both were picked, so the page wears both */
const wear = (o) => {
	const $ = (s) => document.querySelector(s);
	/* a kind's heading is one press on the board, and a button holds no button */
	const still = (b) => { const was = b.querySelector('button.rf-b'), n = document.createElement('span'); n.className = 'rf-b'; n.append(...was.childNodes); was.replaceWith(n); return b; };
	$('.bigr .mp-num-hero').after(grow(o.lead)); $('.trl-read').closest('section').replaceWith(grow(o.card));
	document.querySelectorAll('.l5-kth').forEach((k) => { const at = k.querySelector('.trl-pct'), is = o.kinds[k.dataset.kind]; k.classList.add('rf-row'); if (!at) return; at.textContent = ''; is.forEach((b) => at.appendChild(still(grow(b)))); });
	document.querySelectorAll('.lt-gain').forEach((g) => {
		const pct = g.textContent.trim().slice(1).trim(), up = g.classList.contains('mp-up'), p = parseFloat(pct), b = grow(o.shape), name = g.closest('.lt-row').querySelector('.lt-nm').textContent.trim();
		g.textContent = ''; if (o.row && o.row.name === name && o.pressed) { g.appendChild(grow(o.row.badge)); g.closest('.lt-row').style.zIndex = 5; return; }
		b.classList.remove('open', 'over', 'end'); b.dataset.dir = up ? 'up' : 'down'; b.dataset.means = up ? 'good' : 'bad'; b.dataset.grade = p >= 50 ? 'l' : p >= 10 ? 'm' : 's';
		b.querySelector('.rf-f').textContent = pct; b.querySelector('.rf-n').textContent = ''; b.querySelector('.rf-b').setAttribute('aria-label', (up ? 'Up ' : 'Down ') + pct + '. What it is measured against'); g.appendChild(b);
	});
};

/* the page, or the part `see` names, as markup; and the css it uses at this size */
const take = ({ fid, see, crop, W, H }) => {
	const dev = document.querySelector('#device'), over = dev && !crop ? [...document.body.children].filter((n) => n !== dev && !n.matches('script,template,.k-over')) : [];
	const o = dev && crop ? dev.querySelector('.mp-app, #rec').getBoundingClientRect() : { left: 0, top: 0 }, target = document.querySelector(see).getBoundingClientRect(), pad = dev ? 0 : 16;
	const view = crop ? { left: target.left - pad, top: target.top - 16, right: target.right + pad, bottom: target.bottom + 16 } : { left: 0, top: 0, right: W, bottom: H };
	const SKIP = /^(SCRIPT|TEMPLATE|STYLE|LINK|META|TITLE)$/, fx = new Map();
	(window.__log || []).forEach(([n, k, x, t]) => { if (n.isConnected) fx.set(n, (fx.get(n) || []).concat([[k, Object.assign({}, x, { delay: Math.round((x.delay || 0) + (t > 30 ? t : 0)) })]])); });
	const copy = (n) => {
		if (n.nodeType === 3) return document.createTextNode(n.nodeValue);
		if (n.nodeType !== 1 || SKIP.test(n.tagName) || n.matches('.k-over')) return null;
		if (n.tagName === 'SLOT') return Object.assign(document.createElement('div'), { className: 'fv fv-iphone', id: 'SLOT' });
		const r = n.getBoundingClientRect(), s = getComputedStyle(n), html = n instanceof HTMLElement, pop = n.tagName === 'DIALOG', c = pop || n.tagName === 'FORM' ? document.createElement('div') : n.cloneNode(false);
		if (c.tagName !== n.tagName) [...n.attributes].forEach((a) => { if (a.name !== 'open') c.setAttribute(a.name, a.value); });
		c.removeAttribute('title'); if (n.tagName === 'INPUT') c.setAttribute('value', n.value);
		/* support.js drops an attribute that is there but empty */
		c.removeAttribute('data-say');
		['hidden', 'disabled', 'inert'].forEach((a) => { if (c.hasAttribute(a)) c.setAttribute(a, a); });
		if (n.id === 'rec') c.classList.add('k-rec');
		const away = r.bottom <= view.top || r.top >= view.bottom || r.right <= view.left || r.left >= view.right;
		if (html && away && !(dev && !crop) && s.display !== 'contents' && s.position !== 'fixed' && r.height > 1 && !n.contains(document.querySelector(see))) { c.classList.add('fvx'); c.style.width = r.width + 'px'; c.style.height = r.height + 'px'; return c; }
		if (fx.has(n)) c.setAttribute('data-fx', JSON.stringify(fx.get(n)));
		if (n.scrollTop) c.setAttribute('data-down', Math.round(n.scrollTop));
		if (/auto|scroll/.test(s.overflowY + s.overflowX) && !pop) c.setAttribute('data-fvs', '');
		n.childNodes.forEach((k) => { const q = copy(k); if (q) c.appendChild(q); });
		if (!pop) return c;
		/* a pop-up is over the page here too, but by its place and not by the browser's top layer */
		if (!n.open) return null;
		c.style.cssText = `position:absolute;z-index:96;margin:0;display:flex;flex-direction:column;box-sizing:border-box;left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;max-height:none`;
		const both = document.createElement('div'), back = document.createElement('div'); both.style.display = 'contents'; back.style.cssText = 'position:absolute;inset:0;z-index:95;background:var(--mp-scrim)'; both.append(back, c); return both;
	};
	const flat = (nodes) => { const box = document.createElement('div'); nodes.forEach((k) => { const q = copy(k); if (q) box.appendChild(q); }); return box; };
	/* ids are the frame's own */
	const own = (box, was) => {
		box.querySelectorAll('*').forEach((n) => { for (const a of [...n.attributes]) {
			if (a.name === 'id') { if (a.value !== 'SLOT') n.setAttribute('id', fid + '-' + a.value); }
			else if (/^(aria-(controls|labelledby|describedby|owns)|for)$/.test(a.name)) { const v = a.value.split(/\s+/).filter((x) => was.has(x)).map((x) => fid + '-' + x).join(' '); if (v) n.setAttribute(a.name, v); else n.removeAttribute(a.name); }
			else if (/url\(["']?#|^#./.test(a.value) && a.name !== 'data-fx') n.setAttribute(a.name, a.value.replace(/(url\(["']?#|^#)([\w-]+)/g, (m, p, i) => (was.has(i) ? p + fid + '-' + i : m)));
		} });
		box.querySelectorAll('[tabindex]').forEach((n) => n.removeAttribute('tabindex')); return box;
	};
	const inner = flat(dev ? [...dev.childNodes] : [...document.body.childNodes]), top = flat(over), shell = dev && !crop ? flat([...dev.shadowRoot.childNodes]) : null;
	const ids = new Set([inner, top, shell].filter(Boolean).flatMap((b) => [...b.querySelectorAll('[id]')].map((n) => n.id)));
	[inner, top, shell].filter(Boolean).forEach((b) => own(b, ids));
	let html = inner.innerHTML;
	if (shell) { const s = shell.querySelector('#SLOT'); s.append(...inner.childNodes); s.removeAttribute('id'); if (top.childNodes.length) { const t = document.createElement('div'); t.className = 'fv fv-iphone fv-over'; t.append(...top.childNodes); shell.querySelector('.dev').append(t); } html = shell.querySelector('.dev').outerHTML; }

	/* the css this view uses, each rule with its file and its place in it, so the sheet keeps the order it was written in */
	const seen = (root) => (sel) => { try { const q = sel.replace(/::[\w-]+(\([^()]*\))?/g, '').replace(/:(focus-visible|focus-within|focus|active)\b/g, '').replace(/:root|:host/g, '*').replace(/(^|[>+~(,]\s*)(?=\s*(?:[,)]|$))/g, '$1*'); return !!root.querySelector(q) || (root === document && document.documentElement.matches(q)); } catch (e) { return true; } };
	const toScope = (sel) => sel.replace(/:root\b/g, ':scope').replace(/(^|[\s,(>])(html|body)(?=$|[\s,.:[)>])/g, '$1:scope').replace(/:host\b/g, ':scope').replace(/#device\b/g, ':is(:scope, #device)').replace(/#rec\b/g, ':is(.k-rec, #rec)');
	const units = (t) => t.replace(/\b100(d|s|l)?vh\b/g, 'var(--fvh)').replace(/\b100(d|s|l)?vw\b/g, 'var(--fvw)').replace(/\b(\d+)(d|s|l)?vh\b/g, 'calc(var(--fvh) * .$1)');
	const rules = [], extra = {}; let order = '', nth, at;
	const count = (list, by) => { for (const r of list) { if (r instanceof CSSStyleRule) { const k = r.selectorText; by[k] = (by[k] || 0) + 1; nth.set(r, [at++, by[k] - 1]); } else if (r.cssRules) count(r.cssRules, by); } };
	const walk = (list, has, wrap) => { for (const r of list) {
		if (r instanceof CSSStyleRule) {
			if (/:hover/.test(r.selectorText) || r.selectorText === '#device') continue;
			if (/--mp-[\w-]+\s*:/.test(r.style.cssText) && /:root|\.t-(light|dark)\s*(,|$)/.test(r.selectorText) && wrap.where === 'app') continue;
			const keep = r.selectorText.split(/,(?![^(]*\))/).filter((s) => has(s.trim())); if (!keep.length) continue;
			rules.push({ ...wrap, sels: keep.map((s) => toScope(s.trim())), body: units(r.cssText.slice(r.cssText.indexOf('{'))), raw: r.cssText, was: r.selectorText, idx: nth.get(r)[0], occ: nth.get(r)[1] });
		} else if (r instanceof CSSMediaRule) { if (/prefers-|print|contrast/.test(r.conditionText)) { if (/reduced-motion: no-preference/.test(r.conditionText) && matchMedia(r.conditionText).matches) walk(r.cssRules, has, wrap); } else if (matchMedia(r.conditionText).matches) walk(r.cssRules, has, wrap); }
		else if (r instanceof CSSLayerBlockRule) walk(r.cssRules, has, { ...wrap, layer: r.name });
		else if (r instanceof CSSLayerStatementRule) order = order || r.cssText;
		else if (r instanceof CSSContainerRule) walk(r.cssRules, has, { ...wrap, at: r.cssText.slice(0, r.cssText.indexOf('{')).trim() });
		else if (r instanceof CSSSupportsRule) { if (CSS.supports(r.conditionText)) walk(r.cssRules, has, wrap); }
		else if (r instanceof CSSKeyframesRule) extra['@keyframes ' + r.name] = r.cssText;
		else if (window.CSSPropertyRule && r instanceof CSSPropertyRule) extra['@property ' + r.name] = r.cssText;
	} };
	const read = (s, has, where, file) => { nth = new Map(); at = 0; count(s.cssRules, {}); walk(s.cssRules, has, { where, file, layer: '', at: '' }); };
	const shade = {};
	for (const s of document.styleSheets) read(s, seen(document), 'app', s.href ? new URL(s.href).pathname.split('/reviews/')[1] : 'lit');
	if (dev) [...dev.shadowRoot.styleSheets].filter((s) => !s.href).forEach((s, i) => { shade['dev' + i] = s.ownerNode.textContent; read(s, seen(dev.shadowRoot), 'dev', 'dev' + i); });
	return { html, rules, extra, order, shade, box: crop ? { x: Math.round(view.left - o.left), y: Math.round(view.top - o.top), w: Math.round(view.right - view.left), h: Math.round(view.bottom - view.top) } : null };
};
module.exports = { tree, grow, lit, wear, take };
