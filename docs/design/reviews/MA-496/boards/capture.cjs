// MA-496 (from MA-497): what runs inside a live view. `take` copies the page as it stands, with the css it uses, for build.cjs to write down still. The one thing it
// does not copy is what the picture is drawn with (the paper range, the islands, the card on its raft): build.cjs has a picture of it, laid in the same box, and the
// words and buttons that stand on it are copied over that. A small island on a card or a tab is a canvas: what is on it goes along as a picture of its own.
const take = ({ fid, see, crop, pad, pic, scene, over: upon, W, H }) => {
	/* loading is put on in the same breath, before a sheet can measure itself again */
	if (window.atOnce) window.atOnce();
	const dev = document.querySelector('#device'), box = document.querySelector(see).getBoundingClientRect();
	const view = crop ? { left: Math.max(0, box.left - pad), top: Math.max(0, box.top - pad), right: Math.min(W, box.right + pad), bottom: box.bottom + pad } : { left: 0, top: 0, right: W, bottom: H };
	const SKIP = /^(SCRIPT|TEMPLATE|STYLE|LINK|META|TITLE)$/, keep = document.querySelector(see);
	const small = {};
	const vars = (n) => [...n.style].filter((k) => k.startsWith('--')).map((k) => `${k}:${n.style.getPropertyValue(k)};`).join('');
	const over = [document.documentElement, document.body].map(vars).join('') + (document.body.style.background ? `background:${document.body.style.background};` : '');
	/* a slot of the iPhone's screen holds what the page hung there */
	const hung = (name) => { const f = Object.assign(document.createElement('div'), { className: 'fv fv-iphone' + (name ? ' fv-hung' : '') }); [...dev.childNodes].filter((k) => (k.nodeType === 1 ? k.slot === name : !name)).forEach((k) => { const q = copy(k); if (q) f.append(q); }); return f; };
	const copy = (n) => {
		if (n.nodeType === 3) return document.createTextNode(n.nodeValue);
		if (n.nodeType !== 1 || SKIP.test(n.tagName) || n.matches('.k-over')) return null;
		if (n.tagName === 'SLOT') return hung(n.name);
		const r = n.getBoundingClientRect(), s = getComputedStyle(n), html = n instanceof HTMLElement, c = n.cloneNode(false);
		c.removeAttribute('title'); if (n.tagName === 'INPUT') c.setAttribute('value', n.value);
		/* support.js drops an attribute that is there but empty */
		['hidden', 'disabled', 'inert'].forEach((a) => { if (c.hasAttribute(a)) c.setAttribute(a, a); });
		if (n.id === 'rec') c.classList.add('k-rec');
		if (html && s.display === 'none') return c;
		if (scene && n.matches(scene)) {
			/* the picture lies in the scene's own box, whatever the page around it has been scaled to; what stands on it keeps the boxes it stands in */
			c.classList.add('fvs'); if (pic) { if (pic.whole) Object.assign(pic, { x: r.left, y: r.top, w: r.width, h: Math.min(H, r.bottom) - r.top }); const k = r.width / n.offsetWidth || 1, p = document.createElement('div'); p.className = 'fvp ' + pic.name; p.style.cssText = `left:${(pic.x - r.left) / k}px;top:${(pic.y - r.top) / k}px;width:${pic.w / k}px;height:${pic.h / k}px`; c.append(p); }
			const only = (from, to) => [...from.children].forEach((k) => { if (k.matches(upon)) { const q = copy(k); if (q) to.append(q); } else if (k.querySelector(upon)) { const q = k.cloneNode(false); to.append(q); only(k, q); } }); only(n, c); return c;
		}
		if (n.tagName === 'CANVAS') {
			if (!n.width || !r.width || r.bottom <= view.top || r.top >= view.bottom) return c;
			const url = n.toDataURL('image/webp', 0.86); let h = 5381; for (let i = 0; i < url.length; i++) h = ((h * 33) ^ url.charCodeAt(i)) >>> 0; const name = 'fvc-' + h.toString(36) + url.length.toString(36); small[name] = url; c.classList.add('fvc', name); return c;
		}
		const away = r.bottom <= view.top || r.top >= view.bottom || r.right <= view.left || r.left >= view.right;
		if (html && away && s.display !== 'contents' && s.position !== 'fixed' && r.height > 1 && !n.contains(keep) && !n.matches('option, select')) { c.classList.add('fvx'); c.style.width = n.offsetWidth + 'px'; c.style.height = n.offsetHeight + 'px'; return c; }
		if (/auto|scroll/.test(s.overflowY + s.overflowX)) c.setAttribute('data-fvs', 'y');
		n.childNodes.forEach((k) => { const q = copy(k); if (q) c.appendChild(q); });
		/* scrolled: the first thing in it stands that much higher */
		if (n.scrollTop && c.firstElementChild) { c.firstElementChild.classList.add('fv-up'); c.firstElementChild.style.setProperty('--fv-up', parseFloat(getComputedStyle(n.firstElementChild).marginTop) - n.scrollTop + 'px'); }
		return c;
	};
	const flat = (nodes) => { const b = document.createElement('div'); nodes.forEach((k) => { const q = copy(k); if (q) b.appendChild(q); }); return b; };
	/* the phone's sheets hang beside the page in its own body; the iPhone's hang in its screen, by slot */
	const out = flat(dev && !crop ? [...dev.shadowRoot.childNodes] : dev ? [...dev.childNodes] : [...document.body.childNodes]);
	out.querySelectorAll('.fv .tab').forEach((n) => n.classList.replace('tab', 'fv-tab')); if (!dev) out.querySelectorAll('.tab').forEach((n) => n.classList.replace('tab', 'fv-tab'));
	/* ids are the frame's own */
	const was = new Set([...out.querySelectorAll('[id]')].map((n) => n.id));
	out.querySelectorAll('*').forEach((n) => { for (const a of [...n.attributes]) {
		if (a.name === 'id') n.setAttribute('id', fid + '-' + a.value);
		else if (/^(aria-(controls|labelledby|describedby|owns)|for)$/.test(a.name)) { const v = a.value.split(/\s+/).filter((x) => was.has(x)).map((x) => fid + '-' + x).join(' '); if (v) n.setAttribute(a.name, v); else n.removeAttribute(a.name); }
		else if (/url\(["']?#|^#./.test(a.value)) n.setAttribute(a.name, a.value.replace(/(url\(["']?#|^#)([\w-]+)/g, (m, p, i) => (was.has(i) ? p + fid + '-' + i : m)));
	} n.removeAttribute('tabindex'); });
	const shell = dev && !crop ? out.querySelector('.dev') : null; /* the sky goes on behind the iPhone's own bar, in the colour the page has worked out for it */
	if (shell) { const n = dev.shadowRoot.querySelector('.dev'); if (n.style.background) shell.style.background = getComputedStyle(n).backgroundColor; }

	/* the css this view uses, each rule with its file and its place in it, so the sheet keeps the order it was written in */
	const seen = (root) => (sel) => { try { const q = sel.replace(/::[\w-]+(\([^()]*\))?/g, '').replace(/:(focus-visible|focus-within|focus|active)\b/g, '').replace(/:root|:host/g, '*').replace(/(^|[>+~(,]\s*)(?=\s*(?:[,)]|$))/g, '$1*'); return !!root.querySelector(q) || (root === document && document.documentElement.matches(q)); } catch (e) { return true; } };
	/* what the root says (dark, hidden amounts) is said on the scope's own element, and a scoped rule that does not name the scope looks only inside it */
	const toScope = (sel) => sel.replace(/^\.(t-dark|t-light|p-hid|p-air|p-calm|dev|scrolled)(?=[\s>.:[]|$)/, ':where(:scope).$1').replace(/:root\b/g, ':scope').replace(/(^|[\s,(>])(html|body)(?=$|[\s,.:[)>])/g, '$1:scope').replace(/:host\b/g, ':scope').replace(/#device\b/g, ':is(:scope, #device)').replace(/#rec\b/g, ':is(.k-rec, #rec)');
	const units = (t) => t.replace(/\b100(d|s|l)?vh\b/g, 'var(--fvh)').replace(/\b100(d|s|l)?vw\b/g, 'var(--fvw)').replace(/\b(\d+)(d|s|l)?vh\b/g, (m, n) => `calc(var(--fvh) * ${n / 100})`);
	/* the iPhone's kit has a .tab of its own (ios.css), which the page's must not take on */
	const mine = (sel) => sel.replace(/\.tab(?![\w-])/g, '.fv-tab');
	const rules = [], extra = {}; let order = '', nth, at;
	const count = (list, by) => { for (const r of list) { if (r instanceof CSSStyleRule) { const k = r.selectorText; by[k] = (by[k] || 0) + 1; nth.set(r, [at++, by[k] - 1]); } else if (r.cssRules) count(r.cssRules, by); } };
	const walk = (list, has, wrap) => { for (const r of list) {
		if (r instanceof CSSStyleRule) {
			if (/:hover|::view-transition|::part|^[^,]*::backdrop$/.test(r.selectorText) || r.selectorText === '#device') continue;
			if (/--mp-[\w-]+\s*:/.test(r.style.cssText) && /:root|^\.t-(light|dark)\s*(,|$)/.test(r.selectorText) && wrap.where === 'app') continue;
			const keepers = r.selectorText.split(/,(?![^(]*\))/).filter((s) => has(s.trim())); if (!keepers.length) continue;
			rules.push({ ...wrap, sels: keepers.map((s) => (wrap.where === 'app' ? mine : String)(toScope(s.trim()))), body: units(r.cssText.slice(r.cssText.indexOf('{'))), raw: r.cssText, was: r.selectorText, idx: nth.get(r)[0], occ: nth.get(r)[1] });
		} else if (r instanceof CSSMediaRule) { if (/prefers-|print|contrast/.test(r.conditionText)) { if (/reduced-motion: no-preference/.test(r.conditionText) && matchMedia(r.conditionText).matches) walk(r.cssRules, has, wrap); } else if (matchMedia(r.conditionText).matches) walk(r.cssRules, has, wrap); }
		else if (r instanceof CSSLayerBlockRule) walk(r.cssRules, has, { ...wrap, layer: r.name });
		else if (r instanceof CSSLayerStatementRule) order = order || r.cssText;
		else if (r instanceof CSSContainerRule) walk(r.cssRules, has, { ...wrap, at: r.cssText.slice(0, r.cssText.indexOf('{')).trim() });
		else if (r instanceof CSSSupportsRule) { if (CSS.supports(r.conditionText)) walk(r.cssRules, has, wrap); }
		else if (r instanceof CSSKeyframesRule) extra['@keyframes ' + r.name] = r.cssText;
		else if (window.CSSPropertyRule && r instanceof CSSPropertyRule) extra['@property ' + r.name] = r.cssText;
	} };
	const short = (s) => new URL(s.href).pathname.split('/reviews/')[1], shade = {};
	const read = (s, has, where, file, page) => { nth = new Map(); at = 0; count(s.cssRules, {}); walk(s.cssRules, has, { where, file, page, layer: '', at: '' }); };
	for (const s of document.styleSheets) {
		if (s.href) read(s, seen(document), 'app', short(s), /\/1d\/(debts|mortgage|homeloan|card)\.css$/.test(s.href) ? document.documentElement.dataset.page : '');
		else { const f = 'made:' + s.ownerNode.id; shade[f] = s.ownerNode.textContent; read(s, seen(document), 'app', f, ''); } /* a part that brings its own few lines (sky.js) */
	}
	if (dev && !crop) { let i = 0; for (const s of dev.shadowRoot.styleSheets) if (!s.href) { shade['dev' + i] = s.ownerNode.textContent; read(s, seen(dev.shadowRoot), 'dev', 'dev' + i++); } }
	return { html: shell ? shell.outerHTML : out.innerHTML, over, says: [...document.documentElement.classList].filter((k) => !k.startsWith('t-')).join(' '), small, rules, extra, order, shade, box: crop ? { x: Math.round(view.left), y: Math.round(view.top), w: Math.round(view.right - view.left), h: Math.round(view.bottom - view.top) } : null };
};

/* before the figures: every word and picture that comes from the records goes, and a soft block of its size stays. The page's own headings are known, so they are there */
const wait = () => {
	const KNOWN = '.d-every h2, .d-coming h2, .d-whose h2, .r-back, .sht-keys *, .k-key', $ = (q, f) => document.querySelectorAll(q).forEach(f), SHAPE = '.p-pick .pic, .d-card .ic, .p-leaf, .d-w .pc, .p-cc, .p-ev .mp-icontile', gone = '.p-plate, .sky-tag, .d-yr, .m-ground, .d-raft, .d-hill, .p-ic, .m-bar, .d-ctl > *, .m-look, .p-pen, .tinychip, .sw';
	$(gone, (n) => { n.style.visibility = 'hidden'; }); $('.r-back, .r-back *', (n) => { n.style.visibility = 'visible'; }); $('.p-pick .tab', (n) => n.setAttribute('aria-selected', 'false'));
	/* a small picture leaves its own shape */
	$(SHAPE, (n) => { [...n.children].forEach((k) => (k.style.visibility = 'hidden')); n.style.cssText += ';background:var(--mp-skel-fill);border-radius:14px;box-shadow:none;border-color:transparent'; }); $('.mp-chip', (n) => { n.style.background = 'none'; n.style.boxShadow = 'none'; });
	/* no loan is in front yet, so nothing has a loan's colour */
	$('.sht, .d-card, .d-open, .r-stats', (n) => { ['--c', '--sht-field'].forEach((k) => n.style.setProperty(k, 'var(--mp-surface)')); ['--on', '--sht-on'].forEach((k) => n.style.setProperty(k, 'var(--mp-ink-2)')); n.style.color = 'var(--mp-ink-2)'; });
	$('#rec, .sht, .mp-pagehead .pp', (root) => {
		const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), found = []; while (w.nextNode()) if (w.currentNode.nodeValue.trim()) found.push(w.currentNode);
		found.map((t) => { const r = document.createRange(); r.selectNodeContents(t); const b = r.getClientRects(); return [t, b.length ? Math.max(...[...b].map((x) => x.width)) : 0]; }).forEach(([t, wide]) => {
			const p = t.parentElement; if (p.closest('svg') || p.closest(KNOWN)) return; if (p.closest('.sr-only') || p.closest(gone) || p.closest(SHAPE)) { if (/\d/.test(t.nodeValue)) t.nodeValue = 'Reading'; return; }
			const s = document.createElement('span'); s.className = 'fv-wait'; s.style.width = Math.round(wide) + 'px'; t.replaceWith(s);
		});
	});
	$('#rec [aria-label], .sht [aria-label], [aria-valuetext]', (n) => ['aria-label', 'aria-valuetext'].forEach((a) => { if (/\d/.test(n.getAttribute(a) || '')) n.setAttribute(a, 'Reading'); }));
};
module.exports = { take, wait };
