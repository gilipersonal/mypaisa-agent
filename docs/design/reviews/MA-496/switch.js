/* MA-496: the switch between the two looks. In these drawings each look is a page of its own, so a press goes from views/1b-... to views/1c-...
   and back; the address carries the theme, Reduce Motion, the month being read, the debt, hidden amounts and the scroll, all as plain numbers.
   A page says what it is reading through LOOK.page({ get, set, debt, parts }), its last line. */
(function () {
	'use strict';
	var NS = 'http://www.w3.org/2000/svg', root = document.documentElement, mine = root.dataset.option, LOOKS = ['1b', '1c'], WORD = { '1b': 'Islands', '1c': 'Tickets' };
	var hash = location.hash.slice(1).split('-'), arrived = hash.some(function (t) { return /^from1[bc]$/.test(t); }), going = false, page = null, came = {}, revealed = false, real = K.reduced, settling = arrived, sw = null, opts = {}, dev = document.getElementById('device'), inner = dev && dev.shadowRoot;
	function read(key) { var t = hash.filter(function (x) { return x.slice(0, key.length) === key && /^\d+$/.test(x.slice(key.length)); })[0]; return t ? t.slice(key.length) : ''; }
	/* a page that was turned to is already where the reader was: nothing in it plays its arrival again */
	K.reduced = function () { return settling || real(); };

	/* ---- the control ---- */
	function make(tag, cls, kids) { var n = document.createElement(tag); if (cls) n.className = cls; (kids || []).forEach(function (k) { n.appendChild(typeof k === 'string' ? document.createTextNode(k) : k); }); return n; }
	var ART = {
		'1b': [['b', 'M10 12.500V7.200L17 1.500l7 5.700v5.300z'], ['b', 'M29 3.500a3.500 3.500 0 0 1 1 6.900v2.100h-2v-2.100a3.500 3.500 0 0 1 1-6.900z'], ['a', 'M2 12.500h32c0 2.300-1.800 3.900-4.500 4.400l-4 .900-3.500 5.200-4 4.500-4-4.500-3.500-5.200-4-.900C3.800 16.400 2 14.800 2 12.500z'], ['l', 'M17 12.300V9']],
		'1c': [['c', 'M4.500 7h27A1.500 1.500 0 0 1 33 8.500v3a3 3 0 0 0 0 6v3a1.500 1.500 0 0 1-1.500 1.500h-27A1.500 1.500 0 0 1 3 20.500v-3a3 3 0 0 0 0-6v-3A1.500 1.500 0 0 1 4.500 7z'], ['l', 'M24 9.500v1.500M24 13.800v1.500M24 18v1.500'], ['l', 'M9.500 12h9.500M9.500 17h6']]
	};
	function picture(k) { var s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', '0 0 36 29'); s.setAttribute('aria-hidden', 'true'); ART[k].forEach(function (p) { var n = document.createElementNS(NS, 'path'); n.setAttribute('class', p[0]); n.setAttribute('d', p[1]); s.appendChild(n); }); return s; }
	function mark(on) { sw.dataset.on = on; LOOKS.forEach(function (k) { opts[k].setAttribute('aria-checked', String(k === on)); opts[k].tabIndex = k === on ? 0 : -1; }); }
	var said = make('span', 'look-sr'); said.setAttribute('role', 'status');
	sw = make('div', 'look-sw', [make('i', 'look-th')]); sw.setAttribute('role', 'radiogroup'); sw.setAttribute('aria-label', 'Look'); sw.dataset.testid = 'mp.look';
	LOOKS.forEach(function (k) { var b = opts[k] = make('button', 'look-o', [picture(k), make('span', '', [WORD[k]])]); b.type = 'button'; b.setAttribute('role', 'radio'); b.dataset.look = k; b.addEventListener('click', function (e) { turn(k, e.detail === 0); }); sw.appendChild(b); });
	sw.addEventListener('keydown', function (e) { if (/^Arrow/.test(e.key)) { e.preventDefault(); e.stopPropagation(); turn(mine === '1b' ? '1c' : '1b', true); } });
	mark(mine); if (real()) sw.classList.add('look-still');
	/* its one place on each device */
	var box = make('div', 'look-box', [sw, said]), wide = matchMedia('(min-width: 1024px)');
	function place() {
		if (inner) { var nav = inner.querySelector('.nav'); box.className = 'look-bar'; nav.insertBefore(box, nav.lastElementChild); return; }
		var foot = document.querySelector('.side-foot'), head = document.querySelector('.mp-pagehead');
		if (wide.matches && foot) { box.className = 'look-side'; foot.parentNode.insertBefore(box, foot); } else { box.className = 'look-head'; head.appendChild(box); }
	}
	place(); wide.addEventListener('change', place);

	/* ---- where the reader is ---- */
	function scrollers() { return [K.scroller, document.scrollingElement].filter(Boolean); }
	function eye() { return (inner || document).querySelector('[data-testid="mp.head.hide"], button[aria-label="Hide amounts"]'); }
	function kept(name) { var v = String(page && page[name] ? page[name]() || '' : ''); return came[name] && came[name].was === v ? came[name].sent : v; }
	function at(calm, key) {
		var id = kept('debt'), i = id ? K.all.debts.debts.findIndex(function (d) { return d.id === id; }) : -1, m = kept('get'), e = eye(), y = Math.round(Math.max.apply(null, scrollers().map(function (s) { return s.scrollTop; })));
		return '#' + (root.classList.contains('t-dark') ? 'dark' : 'light') + (calm ? '-calm' : '') + '-from' + mine + (/^\d+$/.test(m) ? '-at' + m : '') + (i >= 0 ? '-debt' + i : '') + (y ? '-y' + y : '') + (e && e.getAttribute('aria-pressed') === 'true' ? '-hid1' : '') + (key ? '-key1' : '');
	}

	/* ---- the change ---- */
	function seen(n, far) { if (!n || !n.isConnected || (n.checkVisibility && !n.checkVisibility({ opacityProperty: true, visibilityProperty: true }))) return false; var r = n.getBoundingClientRect(); return r.width > 4 && r.height > 4 && r.bottom > 8 && r.top < innerHeight * (far === true ? 2 : 1) - 8; }
	function sheets() { var rec = document.getElementById('rec'); return (K.page === 'debts' ? Array.prototype.slice.call(rec.children) : [rec]).filter(function (n) { return seen(n); }).slice(0, 4); }
	var named = [], FRONT = ['.island', '.sbar', '.nav', '.tabdock', '.homebar'];
	function name(n, as, cls) { n.style.viewTransitionName = as; n.style.viewTransitionClass = cls; named.push(n); }
	/* what has a partner in the other look travels to it; `there` lists what the page before had to give. What has none falls away, or comes up with its sheet */
	function names(there) {
		var gave = [], p = page && page.parts ? page.parts() : {}, tabs = document.querySelector('.mp-tabbar');
		sheets().forEach(function (n, i) { name(n, 'look-s' + i, 'look-sheet'); });
		Object.keys(p).forEach(function (k) { if (there && there.indexOf(k) < 0) return; var all = p[k].filter(Boolean), n = all.filter(function (x) { return seen(x); })[0] || (k !== 'sum' && all.filter(function (x) { return seen(x, true); })[0]); if (!n) return; gave.push(k); name(n, 'look-p-' + k.replace(/[^\w-]/g, ''), k === 'sum' ? 'look-sum' : 'look-fly'); });
		if (!there) try { sessionStorage.setItem('mypaisa-look', gave.join(' ')); } catch (x) { /* no store: everything simply fades */ }
		if (p.sum && p.sum[0]) { var g = p.sum[0], c; do { g = g.parentElement; c = g && getComputedStyle(g).backgroundColor; } while (g && /^(transparent|rgba\(0, 0, 0, 0\))$/.test(c)); if (c) root.style.setProperty('--look-ground', c); }
		if (!inner && seen(tabs)) name(tabs, 'look-tabs', 'look-front');
		if (inner) FRONT.forEach(function (s, i) { var n = inner.querySelector(s); if (n) n.setAttribute('part', 'look-f' + i); });
	}
	function clean() { if (inner) FRONT.forEach(function (s) { var n = inner.querySelector(s); if (n) n.removeAttribute('part'); }); named.splice(0).forEach(function (n) { n.style.viewTransitionName = n.style.viewTransitionClass = ''; }); root.classList.remove('look-vt', 'look-calm', 'look-up'); root.style.removeProperty('--look-ground'); }
	/* where a browser cannot carry one page into the next (or a frame with no origin of its own), the sheets fold here and unfold there */
	function fold(out, ms) {
		var calm = real(), up = (out ? mine : mine === '1b' ? '1c' : '1b') === '1c', all = sheets(), s = up ? 1 : -1;
		return Promise.all(all.map(function (n, i) {
			var flat = calm ? { opacity: 0 } : { opacity: 0, transform: 'perspective(1500px) rotateX(' + (out ? -84 * s : 82 * s) + 'deg)' }, open = calm ? { opacity: 1 } : { opacity: 1, transform: 'perspective(1500px) rotateX(0deg)' }, was = n.style.transformOrigin; n.style.transformOrigin = (out ? !up : up) ? '50% 100%' : '50% 0';
			return n.animate(out ? [open, flat] : [flat, open], { duration: calm ? 90 : ms, delay: i * (calm ? 0 : 25), fill: out ? 'both' : 'backwards', easing: out ? 'cubic-bezier(0.5,0,0.9,0.6)' : 'cubic-bezier(0.15,0.75,0.3,1)' }).finished.then(function () { if (!out) n.style.transformOrigin = was; });
		}));
	}
	/* never inside a frame: there, one page carried into the next takes the whole tab down in Chromium 159.0.8154.6 */
	var carries = window === parent && 'onpagereveal' in window && (location.protocol === 'file:' || self.origin !== 'null');
	function turn(to, key) {
		if (to === mine || going) return; going = true; mark(to); var calm = location.hash.indexOf('calm') > 0, url = to + '-' + K.page + '-' + K.device + '.html' + location.search + at(calm, key), go = function () { location.replace(url); };
		if (carries) go(); else { var t = setTimeout(go, 220); fold(true, 130).then(function () { clearTimeout(t); go(); }); }
	}
	addEventListener('pageswap', function (e) { if (!e.viewTransition) return; if (!carries) { var t = e.viewTransition; [t.ready, t.finished, t.updateCallbackDone].forEach(function (p) { if (p) p.catch(function () { /* skipped on purpose */ }); }); t.skipTransition(); return; } if (going && !real()) names(); });
	addEventListener('pagereveal', function (e) {
		var vt = e.viewTransition; revealed = true; if (vt) [vt.ready, vt.updateCallbackDone].forEach(function (p) { if (p) p.catch(function () { /* it was cut short: the page is simply there */ }); }); if (!arrived) { if (vt) vt.skipTransition(); return; } if (!page && vt) { vt.skipTransition(); vt = null; } if (!page) return;
		if (!vt) { unfold(); return; } root.classList.remove('look-in'); if (real()) root.classList.add('look-calm'); else { root.classList.add('look-vt'); root.classList.toggle('look-up', mine === '1b'); var gave = null; try { gave = sessionStorage.getItem('mypaisa-look'); } catch (x) { /* none */ } names((gave || 'sum').split(' ')); } vt.finished.then(done, done);
	});
	addEventListener('pageshow', function (e) { if (e.persisted) { going = false; mark(mine); document.getElementById('rec').getAnimations({ subtree: true }).forEach(function (a) { a.cancel(); }); } });
	function unfold() { if (over || unfold.on) return; unfold.on = true; root.classList.remove('look-in'); fold(false, 210).then(done, done); }
	var over = false; function done() { if (over) return; over = true; clean(); var end = function () { settling = false; dispatchEvent(new Event('hashchange')); said.textContent = WORD[mine]; }; if (document.fonts) document.fonts.ready.then(function () { setTimeout(end, 60); }); else end(); }

	window.LOOK = { page: function (p) {
		page = p; if (parent !== window) parent.postMessage({ mypaisaLook: mine, page: K.page, device: K.device }, '*');
		if (!arrived) return; var m = read('at'), d = K.all.debts.debts[+read('debt')], id = read('debt') && d ? d.id : '', e = eye();
		if (read('hid') && e && e.getAttribute('aria-pressed') !== 'true') e.click();
		if (m || id) p.set(m, id); came = { get: { was: String(p.get() || ''), sent: m }, debt: { was: String(p.debt ? p.debt() || '' : ''), sent: id } };
		var y = +read('y'); if (y) scrollers().forEach(function (s) { s.scrollTop = y; }); if (read('key')) opts[mine].focus({ preventScroll: true, focusVisible: true });
		if (revealed || !('onpagereveal' in window)) requestAnimationFrame(unfold); setTimeout(function () { if (root.classList.contains('look-in')) unfold(); }, 1500);
	} };
})();
