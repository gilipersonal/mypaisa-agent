// MA-496 (from MA-489): what runs inside a live view: it takes the page as it stands, with the css it uses, for build.cjs to write down still.
const take = ({ fid, see, till, crop, pad, moves, W, H }) => {
	const dev = document.querySelector('#device'), over = dev && !crop ? [...document.body.children].filter((n) => n !== dev && n.id !== 'look-end' && !n.matches('script,template,.k-over')) : [];
	const ends = [see, till || see].map((s) => document.querySelector(s)), box = ends.map((n) => n.getBoundingClientRect()), target = { left: Math.min(...box.map((r) => r.left)), top: box[0].top, right: Math.max(...box.map((r) => r.right)), bottom: box[1].bottom }, view = crop ? { left: Math.max(0, target.left - pad[0]), top: Math.max(0, target.top - pad[1]), right: Math.min(W, target.right + pad[2]), bottom: target.bottom + pad[3] } : { left: 0, top: 0, right: W, bottom: H };
	const SKIP = /^(SCRIPT|TEMPLATE|STYLE|LINK|META|TITLE)$/, fx = new Map(), pops = [], rec = document.getElementById('rec');
	(window.__log || []).forEach(([n, k, x, t]) => { if (n.isConnected) fx.set(n, (fx.get(n) || []).concat([[k, Object.assign({}, x, { delay: Math.round((x.delay || 0) + (t > 30 ? t : 0)) })]])); });
	const copy = (n) => {
		if (n.nodeType === 3) return document.createTextNode(n.nodeValue);
		if (n.nodeType !== 1 || SKIP.test(n.tagName) || n.matches('.k-over')) return null;
		if (n.tagName === 'SLOT') return Object.assign(document.createElement('div'), { className: 'fv fv-iphone', id: 'SLOT' });
		const r = n.getBoundingClientRect(), s = getComputedStyle(n), html = n instanceof HTMLElement, pop = n.tagName === 'DIALOG', c = pop || n.tagName === 'FORM' ? document.createElement('div') : n.cloneNode(false);
		if (c.tagName !== n.tagName) [...n.attributes].forEach((a) => { if (a.name !== 'open') c.setAttribute(a.name, a.value); });
		c.removeAttribute('title'); if (n.tagName === 'INPUT') c.setAttribute('value', n.value);
		/* support.js drops an attribute that is there but empty */
		['hidden', 'disabled', 'inert'].forEach((a) => { if (c.hasAttribute(a)) c.setAttribute(a, a); });
		if (n.id === 'rec') c.classList.add('k-rec');
		const away = r.bottom <= view.top || r.top >= view.bottom || r.right <= view.left || r.left >= view.right;
		if (html && !pop && s.display === 'none') return c;
		if (html && away && !(dev && !crop) && !pop && s.display !== 'contents' && s.position !== 'fixed' && r.height > 1 && !ends.some((x) => n.contains(x)) && !n.querySelector('dialog')) { c.classList.add('fvx'); c.style.width = r.width + 'px'; c.style.height = r.height + 'px'; return c; }
		if (moves && fx.has(n)) c.setAttribute('data-fx', JSON.stringify(fx.get(n)));
		if (n.scrollTop) c.setAttribute('data-down', Math.round(n.scrollTop));
		if (/auto|scroll/.test(s.overflowY + s.overflowX) && !pop) c.setAttribute('data-fvs', '');
		n.childNodes.forEach((k) => { const q = copy(k); if (q) c.appendChild(q); });
		if (!pop) return c;
		/* a pop-up is over the page here too, but by its place and not by the browser's top layer */
		if (!n.open) return null;
		const vars = [...n.style].filter((k) => k.startsWith('--')).map((k) => `${k}:${n.style.getPropertyValue(k)};`).join('');
		c.style.cssText = `${vars}position:absolute;z-index:96;margin:0;display:${s.display};flex-direction:${s.flexDirection};box-sizing:border-box;left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;max-height:none`;
		const both = document.createElement('div'), back = document.createElement('div'); back.style.cssText = 'position:absolute;inset:0;z-index:95;background:var(--mp-scrim)';
		/* one that the page keeps inside its record is lifted out of it, with an empty record of the same width to measure by */
		if (rec.contains(n)) { const f = document.createElement('div'), b = rec.getBoundingClientRect(); f.className = 'k-rec'; f.style.cssText = `position:absolute;left:0;top:0;z-index:96;display:block;width:${b.width}px;height:0;min-height:0;margin:0;padding:0;border:0;background:none;box-shadow:none;overflow:visible`; f.append(c); both.append(back, f); } else both.append(back, c);
		both.style.display = 'contents'; pops.push(both); return null;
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
	const inner = flat(dev ? [...dev.childNodes] : [...document.body.childNodes].filter((n) => n.id !== 'look-end')), top = flat(over), shell = dev && !crop ? flat([...dev.shadowRoot.childNodes]) : null;
	pops.forEach((b) => (dev ? top : inner).append(b));
	const ids = new Set([inner, top, shell].filter(Boolean).flatMap((b) => [...b.querySelectorAll('[id]')].map((n) => n.id)));
	[inner, top, shell].filter(Boolean).forEach((b) => own(b, ids));
	/* a drawing that says how it is painted on itself is the same words on every canvas: it is kept once, and used */
	const kept = {}, name = (s) => { let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < s.length; i++) { a = Math.imul(a ^ s.charCodeAt(i), 2654435761); b = Math.imul(b ^ s.charCodeAt(i), 1597334677); } return 'a' + (a >>> 0).toString(36) + (b >>> 0).toString(36); };
	const plain = (n) => [n, ...n.querySelectorAll('*')].every((x) => /^(g|path|rect|circle|ellipse|line)$/.test(x.localName) && [...x.attributes].every((a) => (a.name === 'class' ? /^(i[0-4]|l[0-3]|lt|w|ink|rk)$/.test(a.value) && x.closest('.i-isle') : !/^(id|data-|aria-)/.test(a.name)) && !a.value.includes('url(')));
	const share = (at) => {
		let run = []; const flush = () => { const l = run; run = []; const s = l.map((n) => n.outerHTML).join(''); if (s.length < 300) return; const u = document.createElementNS('http://www.w3.org/2000/svg', 'use'); kept[name(s)] = s; u.setAttribute('href', '#' + name(s)); l[0].before(u); l.forEach((n) => n.remove()); };
		[...at.children].forEach((n) => { if (!plain(n)) { flush(); share(n); return; } if (n.outerHTML.length > 500) { flush(); run = [n]; flush(); } else run.push(n); }); flush();
	};
	[inner, top].forEach((b) => b.querySelectorAll(document.documentElement.dataset.option === '1c' ? 'svg' : 'svg.i-isle').forEach((s) => { if (!s.closest('.pm-w, .look-sw') && !s.parentElement.closest('svg')) share(s); }));
	let html = inner.innerHTML;
	if (shell) { const s = shell.querySelector('#SLOT'); s.append(...inner.childNodes); s.removeAttribute('id'); if (top.childNodes.length) { const t = document.createElement('div'); t.className = 'fv fv-iphone fv-over'; t.append(...top.childNodes); shell.querySelector('.dev').append(t); } html = shell.querySelector('.dev').outerHTML; }

	/* the css this view uses, each rule with its file and its place in it, so the sheet keeps the order it was written in */
	const seen = (root) => (sel) => { try { const q = sel.replace(/::[\w-]+(\([^()]*\))?/g, '').replace(/:(focus-visible|focus-within|focus|active)\b/g, '').replace(/:root|:host/g, '*').replace(/(^|[>+~(,]\s*)(?=\s*(?:[,)]|$))/g, '$1*'); return !!root.querySelector(q) || (root === document && document.documentElement.matches(q)); } catch (e) { return true; } };
	/* a canvas that shows a key's focus or a finger held down marks the control data-fvq; nothing else is made to look so */
	/* dark is said on the scope's own element, and a scoped rule that does not name the scope looks only inside it */
	const toScope = (sel) => sel.replace(/^\.t-dark(?=[\s>]|$)/, ':where(:scope).t-dark').replace(/:root\b/g, ':scope').replace(/(^|[\s,(>])(html|body)(?=$|[\s,.:[)>])/g, '$1:scope').replace(/:host\b/g, ':scope').replace(/#device\b/g, ':is(:scope, #device)').replace(/#rec\b/g, ':is(.k-rec, #rec)').replace(/:focus-visible\b/g, ':is(:focus-visible, [data-fvq="focus"])').replace(/:active\b/g, ':is(:active, [data-fvq="held"])');
	const units = (t) => t.replace(/\b100(d|s|l)?vh\b/g, 'var(--fvh)').replace(/\b100(d|s|l)?vw\b/g, 'var(--fvw)').replace(/\b(\d+)(d|s|l)?vh\b/g, (m, n) => `calc(var(--fvh) * ${n / 100})`);
	const rules = [], extra = {}; let order = '', nth, at;
	const count = (list, by) => { for (const r of list) { if (r instanceof CSSStyleRule) { const k = r.selectorText; by[k] = (by[k] || 0) + 1; nth.set(r, [at++, by[k] - 1]); } else if (r.cssRules) count(r.cssRules, by); } };
	const walk = (list, has, wrap) => { for (const r of list) {
		if (r instanceof CSSStyleRule) {
			if (/:hover|::view-transition|::part|^[^,]*::backdrop$/.test(r.selectorText) || r.selectorText === '#device') continue;
			if (/--mp-[\w-]+\s*:/.test(r.style.cssText) && /:root|^\.t-(light|dark)\s*(,|$)/.test(r.selectorText) && wrap.where === 'app') continue;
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
	const short = (s) => new URL(s.href).pathname.split('/reviews/')[1];
	/* a page's css may begin with another page's: `page` is whose view it is in */
	const read = (s, has, where, file, page) => { for (const r of s.cssRules) if (r instanceof CSSImportRule && r.styleSheet) read(r.styleSheet, has, where, short(r.styleSheet), page); nth = new Map(); at = 0; count(s.cssRules, {}); walk(s.cssRules, has, { where, file, page, layer: '', at: '' }); };
	const shade = {};
	for (const s of document.styleSheets) if (s.href) read(s, seen(document), 'app', short(s), /\/1[bc]\/\w+\.css$/.test(s.href) ? document.documentElement.dataset.page : '');
	if (dev && !crop) { let i = 0; for (const s of dev.shadowRoot.styleSheets) if (!s.href) { shade['dev' + i] = s.ownerNode.textContent; read(s, seen(dev.shadowRoot), 'dev', 'dev' + i++); } else if (s.href.includes('/switch.css')) read(s, seen(dev.shadowRoot), 'dev', 'MA-496/switch.css'); }
	return { html, kept, rules, extra, order, shade, box: crop ? { x: Math.round(view.left), y: Math.round(view.top), w: Math.round(view.right - view.left), h: Math.round(view.bottom - view.top) } : null };
};
module.exports = { take };
