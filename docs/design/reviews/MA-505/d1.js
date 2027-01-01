/* MA-505, option d1, The climb: a debt's own page. Debt(o) is what the four pages share: the picture and its room, the card (a laptop) or the standing sheet (a phone), the place the walker is at and the step
   to the next one, the names on the picture, and the facts under it. What the land is made of, and what it says, is each page's own (d1/<page>.js); the land is d1/land.js and d1/way.js.

   Debt({ tone, nth, scene(host, phone) -> a land with on, arrive, leave, fit, near, avoid; at(key) -> { name, day, fig, note, sub, pairs, bar, line, say, keys }; first: the key the page opens at;
          next(key, by); go(key); plates(land, at, phone); foot(host, land); thing: what 'Look closer' looks at; acts: [nodes]; rows: the strip; cols() -> [[nodes], [nodes]]; words }) */
(function () {
	'use strict';
	var K = window.K, D = window.D, Sheet = window.Sheet, el = D.el, sv = D.sv, H = D.host, R = K.data;
	function clamp(a, v, b) { return Math.max(a, Math.min(b, v)); }

	window.Debt = function (o) {
		var hero = H('hero'), scene = H('scene'), side = H('side'), under = H('under'), phone = false, sh = null, L = null, land = null, near = false, here = o.first, drawn = false, d = {};
		D.field(D.rec, o.tone, o.nth || 0); var css = D.paint(o.tone, o.nth || 0);

		/* ---------- the words: the name, the figure, and the place the walker is at ---------- */
		var over = el('p', 'd-ov', R.over), title = el('h2', 'd-nm', R.title), fig = el('b', 'd-fg'), note = el('span', 'd-nt'), alt = el('span', 'd-al'), sub = el('p', 'd-sb'), chips = el('div', 'd-ch', D.chips(R)), lead = el('div', 'd-ld', [over, title, el('p', 'd-vl', [fig, el('span', 'd-by', [alt, note])]), sub, chips]);
		var mo = el('b', 'd-mo'), dy = el('span', 'd-dy'), prev = arrow('left', o.back || 'The stop before', -1), next = arrow('right', o.on || 'The next stop', 1), step = el('div', 'd-step', [prev, el('div', 'd-at', [mo, dy]), next]);
		var prs = el('div', 'd-prs'), ln = el('p', 'd-ln'), more = el('div', 'd-more'), acts = el('div', 'd-acts', o.acts || []), read = el('section', 'd-read', [prs, more, ln], { 'aria-label': o.reads || 'The place the walker is at' }), who = el('div', 'd-who', [el('p', 'd-ov', R.over), el('div', 'd-ch', D.chips(R))]), head = el('div', 'd-hd p-fld'), body = el('div', 'd-bd');
		function arrow(ic, label, by) { return el('button', 'd-go', D.icon(ic), { type: 'button', 'aria-label': label, 'data-stop': by, go: function () { var k = o.next(here, by); if (k != null) o.go(land, k); } }); }
		d.figure = function (t, n, two) { D.put(fig, t); D.put(note, n || ''); D.put(alt, two || ''); alt.hidden = !two; };
		function bar(b) { return el('div', 'd-bar', b.map(function (q) { return el('i', q[0], null, { css: 'flex:' + Math.max(0.0001, D.hidden ? 1 : q[1]) + ' 1 0' }); }), { 'aria-hidden': 'true' }); }
		function tell(key, done) {
			here = key; var q = o.at(key); D.put(mo, q.name); D.put(dy, q.day || ''); dy.hidden = !q.day; prev.disabled = o.next(key, -1) == null; next.disabled = o.next(key, 1) == null; d.figure(q.fig, q.note, q.alt); D.put(sub, q.sub || ''); D.empty(prs); prs.classList.toggle('plain', !q.bar || D.hidden);
			if (q.bar && !D.hidden) prs.appendChild(bar(q.bar)); (q.pairs || []).forEach(function (p) { prs.appendChild(el('div', 'd-pr ' + (p[2] || ''), [el('i', '', null, { 'aria-hidden': 'true' }), el('span', '', p[0]), el('b', '', p[1])])); }); prs.hidden = !(q.pairs || []).length; D.put(ln, q.line || ''); ln.hidden = !q.line;
			if (o.extra) o.extra(more, key, done); hero.classList.toggle('yours', !!q.yours); home.hidden = key === o.first || near || !!o.nohome; if (done) { K.$$('[data-stat],[data-ev]').forEach(function (n) { n.classList.toggle('p-on', (q.keys || '').split(' ').indexOf(n.dataset.stat || n.dataset.ev) >= 0); }); D.say(q.name + (q.day ? ', ' + q.day : '') + '. ' + q.fig + ' ' + q.note + '. ' + (q.line || '')); }
			if (o.told) o.told(key, q); plates();
		}
		d.tell = tell; Object.defineProperty(d, 'here', { get: function () { return here; } }); Object.defineProperty(d, 'phone', { get: function () { return phone; } }); Object.defineProperty(d, 'land', { get: function () { return land; } });

		/* ---------- the names on the picture ---------- */
		var due = 0; function plates() { if (due) return; due = requestAnimationFrame(function () { due = 0; if (L && land) L.put(land.playing ? [] : o.plates(land, here, phone).filter(Boolean)); }); } d.plates = plates;
		function avoid() { var b = scene.getBoundingClientRect(), a = land.avoid ? land.avoid() : []; [side, H('back'), look, home].concat(K.$$('[data-keep]', scene)).forEach(function (n) { var c = n.getBoundingClientRect(); if (c.width && c.height && c.top < b.bottom) a.push({ l: c.left - b.left, r: c.right - b.left, t: c.top - b.top, b: c.bottom - b.top }); }); return a; }
		var look = el('button', 'p-go d-look', null, { type: 'button', go: function () { land.near(!near); } }), home = el('button', 'r-btn d-home', [D.icon('today', 's'), el('span', '', o.home || 'Today')], { type: 'button', 'aria-label': o.homeward || 'Back to today', go: function () { o.go(land, o.first); } });
		function face() { D.empty(look).appendChild(D.icon(near ? 'away' : 'near')); look.setAttribute('aria-label', near ? 'Step back to the land' : 'Look closer at ' + o.thing); look.setAttribute('aria-expanded', String(near)); }
		d.use = function () { return phone || getComputedStyle(side).position !== 'absolute' ? scene.clientWidth : scene.clientWidth - side.offsetWidth - 16; };

		function build() {
			if (land) land.off(); if (L) L.free(); D.empty(scene); near = false; hero.classList.remove('near'); face(); land = o.scene(scene, { css: css.split('--k').join('--z'), use: d.use, phone: phone, at: here });
			if (here !== o.first && land.at !== here) { land.at = here; land.fit(); }
			scene.appendChild(look); scene.appendChild(home); if (o.nolook) look.hidden = true; spot(); L = D.labels(scene, [], { avoid: avoid }); if (o.foot) o.foot(scene, land, phone);
			land.on('frame', plates); land.on('step', function (k, by, far) { if (!land.playing) tell(k, false); }); land.on('rest', function (k) { tell(k == null ? here : k, true); }); land.on('near', function (on) { near = on; hero.classList.toggle('near', on); face(); home.hidden = on || here === o.first || !!o.nohome; D.say(on ? 'Closer. Drag to turn it.' : 'Back to the land.'); plates(); }); if (o.wire) o.wire(land); plates();
		}
		function spot() { look.style.left = (phone ? 12 : d.use() - 52) + 'px'; look.style.top = (phone ? 10 : 16) + 'px'; home.style.left = (phone ? 64 : 16 + H('back').offsetWidth + 8) + 'px'; home.style.top = (phone ? 10 : 16) + 'px'; }
		function refit() { if (!land || !scene.clientHeight) return; near = false; hero.classList.remove('near'); face(); land.fit(); spot(); if (o.foot) o.foot(scene, land, phone); plates(); }

		/* ---------- the room: a laptop's card at the right of the picture, a phone's standing sheet under it ---------- */
		var at0 = 0, low = 0, tall = 'low', tail = 0, later = 0;
		function size() {
			phone = !Sheet.wide(); var s = K.scroller; hero.style.height = hero.style.marginBottom = scene.style.height = scene.style.transform = ''; if (!phone || !s) return;
			at0 = Math.round(hero.getBoundingClientRect().top - s.getBoundingClientRect().top + s.scrollTop); var full = s.clientHeight, seen = full - at0 - (low = sh ? sh.px('low') : 200) + 34; hero.style.height = full + 'px'; tail = Math.min(0, at0 + hero.offsetHeight - s.scrollHeight); scene.style.height = Math.max(300, seen) + 'px'; room(tall);
		}
		function room(h) { if (!phone) return; var full = K.scroller.clientHeight; clearTimeout(later); hero.style.height = (h === 'low' || K.device === 'iphone' ? full - at0 : full) + 'px'; hero.style.marginBottom = tail + 'px'; }
		function lift(h) {
			if (!phone || !K.scroller || h === 'full') return; var s = K.scroller, up = h !== 'low', y = up && K.device !== 'iphone' ? at0 : 0, was = scene.offsetHeight, now = Math.max(280, s.clientHeight - at0 + y - sh.px(h) + 34); clearTimeout(later); if (up) room(h); else later = setTimeout(function () { room('low'); }, K.reduced() ? 0 : 480);
			if (Math.abs(now - was) > 2) { scene.style.height = now + 'px'; refit(); if (!K.reduced()) K.play(scene, [{ transform: 'translateY(' + (was - now) + 'px)' }, { transform: 'none' }], 420, { easing: K.ease.sheet }); } if (Math.abs(s.scrollTop - y) > 1) s.scrollTo({ top: y, behavior: K.reduced() ? 'auto' : 'smooth' });
		}
		d.sheet = function (h) { if (phone && sh) sh.to(h); };
		function stand() {
			if (sh) sh.free(); D.empty(head); head.appendChild(lead); if (phone) head.appendChild(step); else read.insertBefore(step, read.firstChild); [phone ? who : null, read, acts, phone ? under : null].filter(Boolean).forEach(function (n) { body.appendChild(n); }); if (!phone) { who.remove(); D.rec.insertBefore(under, H('status')); }
			sh = Sheet.stand({ into: side, head: head, body: body, at: 'low', half: 0.52, label: R.title, onswipe: function (by) { var k = o.next(here, by); if (k != null) o.go(land, k); }, onheight: function (h) { tall = h; if (phone && Math.abs(sh.px('low') - low) > 1) { size(); refit(); } lift(h); } }); sh.node.classList.add('d-sht'); D.field(sh.node, o.tone, o.nth || 0); tint();
		}
		/* the sheet's paint stops where its first lines stop */
		function tint() { if (sh) sh.node.style.setProperty('--hd', head.offsetHeight + 30 + 'px'); }
		function lower() {
			D.empty(under); under.appendChild(el('section', 'd-strip p-fld', D.stats(o.rows), { 'aria-label': R.stats.title })); var c = o.cols(); under.appendChild(el('div', 'd-two', c.map(function (list) { return el('div', 'd-col', list.filter(Boolean)); })));
		}
		/* the shell was lifted with another loan's own words: the day under the title and the Ask button say this record's */
		function shell() {
			var p = document.querySelector('.mp-pagehead .pp'), a = document.querySelector('.askp-t'); if (p && p.textContent && phone) p.textContent = R.sub; if (a) { a.textContent = phone ? 'Ask' : D.dots(R.ask); var b = a.closest('button, a'); if (b) b.setAttribute('aria-label', R.ask); if (!phone && a.scrollWidth > a.clientWidth + 1) a.textContent = K.page === 'card' ? 'Ask about this card' : 'Ask about this loan'; }
			K.$$('.mp-pagehead .mp-foot').forEach(function (n) { if (/Lake View|ends Jan 2030|under construction/.test(n.textContent)) n.textContent = D.dots(R.sub); });
		}
		function paint() { phone = !Sheet.wide(); D.above(phone); if (!sh || sh.wide === phone) stand(); shell(); tell(here); size(); build(); tell(here, false); tint(); }
		D.draw(function () { D.empty(H('words')).appendChild(el('p', '', o.words)); D.empty(chips); D.chips(R).forEach(function (c) { chips.appendChild(c); }); if (!drawn) { D.empty(H('back')).appendChild(el('a', 'r-back', [D.icon('left'), el('span', '', 'All debts')], { href: '#' })); lower(); drawn = true; } else lower(); paint(); });
		[H('back'), document.querySelector('.crumb')].forEach(function (n) { if (n) n.addEventListener('click', function (e) { e.preventDefault(); if (!land || land.playing || K.reduced()) return; hero.classList.add('going'); land.leave().then(function () { setTimeout(function () { hero.classList.remove('going'); land.playing = false; here = o.first; if (land.at != null) land.at = here; tell(here); refit(); arrive(); }, 360); }); }); });
		document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && near && !Sheet.now()) { e.preventDefault(); land.near(false); look.focus({ preventScroll: true }); } });

		/* the room may change under the page: a window drawn wider, a phone turned over, the type arriving late */
		var wide = 0, soon = 0; function again() { clearTimeout(soon); soon = setTimeout(function () { if (Sheet.wide() === phone) paint(); else { size(); refit(); tint(); } }, 120); }
		new ResizeObserver(function () { var n = hero.clientWidth; if (wide && Math.abs(n - wide) > 1) again(); wide = n; }).observe(hero); new ResizeObserver(function () { if (phone && sh && Math.abs(sh.px('low') - low) > 2 && tall === 'low') again(); }).observe(head);

		/* ---------- the arrival, once ---------- */
		function arrive() {
			if (K.reduced() || !land) { hero.classList.remove('wait'); tell(here, true); return; } hero.classList.add('wait'); var go = function () { if (!hero.classList.contains('wait')) return; hero.classList.remove('wait'); land.arrive().then(function () { tell(here, true); plates(); }); plates(); }; if (land.thing) land.thing.ready(go); else requestAnimationFrame(go); setTimeout(go, 2400);
		}
		function begin() { if (near) land.near(false); if (here !== o.first) { here = o.first; land.at = here; refit(); tell(here); } arrive(); } K.onPlay(begin); begin(); return d;
	};

	/* ---------- the map: the whole way, small and flat, under the picture. It is the slider: drawn along with a finger, a mouse or the arrow keys, and it says the month and what is left ----------
	   o: { t, v, now, hidden, key, label, say(m), seen(m) -> [from, to] in months, on(m), let(m) } */
	window.WayMap = function (o) {
		var n = el('div', 'd-map', null, { role: 'slider', tabindex: '0', 'aria-label': o.label, 'aria-valuemin': 0, 'aria-valuemax': o.t.length - 1, 'data-hold': '1', 'data-keep': '' }), cap = el('span', 'd-key', o.key), box = el('div', 'd-mini'), t0 = o.t[0], N = o.t.length - 1, at = 0, aim = null, late = 0, held = false, W = 0, win = null, dot = null, Hh = 24;
		n.appendChild(cap); n.appendChild(box);
		n.draw = function () {
			D.empty(box); W = Math.max(40, box.clientWidth); var top = Math.max.apply(null, o.v), x = function (i) { return (i / N * (W - 4) + 2).toFixed(1); }, y = function (v) { return (Hh - (o.hidden ? (v ? 0.7 : 0) : v / top) * (Hh - 3)).toFixed(1); }, d = '', p = '', i, done = o.now - t0; for (i = 0; i <= N; i++) { var q = (i ? ' H' + x(i) + ' V' : 'M' + x(0) + ' ') + y(o.v[i]); d += q; if (i <= done) p += q; }
			win = sv('rect', { y: 0.75, height: Hh - 1.5, rx: 5, 'class': 'mn-w' }); dot = sv('g', { 'class': 'mn-d' }, [sv('path', { d: 'M0 0 V' + Hh }), sv('circle', { r: 5 })]);
			box.appendChild(sv('svg', { width: W, height: Hh, viewBox: '0 0 ' + W + ' ' + Hh, 'aria-hidden': 'true' }, [sv('path', { d: d + ' V' + Hh + ' H2 Z', 'class': 'mn-a' }), sv('path', { d: p + ' V' + Hh + ' H2 Z', 'class': 'mn-p' }), sv('path', { d: 'M1 ' + (Hh - 0.5) + ' H' + (W - 1), 'class': 'mn-g' }), win, dot])); n.set(at, true);
			n.y = function (v) { return +y(v); };
		};
		n.set = function (m) { at = m; var i = clamp(0, m - t0, N), a = Math.floor(i), v = o.v[Math.round(i)]; if (!dot) return; dot.setAttribute('transform', 'translate(' + (i / N * (W - 4) + 2).toFixed(1) + ' 0)'); dot.lastChild.setAttribute('cy', n.y ? clamp(5, n.y(v), Hh - 5) : 5); var s = o.seen(m), l = clamp(0, s[0] - t0, N), r = clamp(0, s[1] - t0, N); win.setAttribute('x', (l / N * (W - 4) + 1).toFixed(1)); win.setAttribute('width', Math.max(6, (r - l) / N * (W - 4) + 2).toFixed(1)); if (aim != null && Math.abs(aim - m) < 0.02) aim = null; tell(aim == null ? t0 + Math.round(i) : aim); };
		/* a key says where it is going at once, and the next key counts from there, though the walker is still on his way */
		function tell(m) { n.setAttribute('aria-valuenow', m - t0); n.setAttribute('aria-valuetext', D.plain(o.say(m))); }
		function to(e) { var r = box.getBoundingClientRect(); return t0 + clamp(0, (e.clientX - r.left - 2) / Math.max(1, r.width - 4) * N, N); }
		n.addEventListener('pointerdown', function (e) { aim = null; held = { x: e.clientX, go: false }; try { n.setPointerCapture(e.pointerId); } catch (q) { /* a made-up pointer */ } e.stopPropagation(); }); n.addEventListener('pointermove', function (e) { if (!held) return; if (!held.go && Math.abs(e.clientX - held.x) < 4) return; held.go = true; o.on(to(e)); }); n.addEventListener('pointerup', function (e) { if (!held) return; var h = held; held = false; o.let(Math.round(to(e)), h.go); }); n.addEventListener('pointercancel', function () { held = false; });
		n.addEventListener('keydown', function (e) { var s = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 12, PageDown: -12 }[e.key], m = s ? clamp(t0, (aim == null ? Math.round(at) : aim) + s, t0 + N) : e.key === 'Home' ? t0 : e.key === 'End' ? t0 + N : null; if (m == null) return; e.preventDefault(); aim = m; clearTimeout(late); late = setTimeout(function () { aim = null; tell(clamp(t0, Math.round(at), t0 + N)); }, 1000); tell(m); o.let(m, false); });
		return n;
	};

	/* ---------- the facts under the picture, the same on every page ---------- */
	Debt.events = function (few, all) { return el('section', 'd-sec', [D.head('Events', all ? el('button', 'p-all', [el('span', '', all.text), D.icon('right')], { type: 'button', 'aria-haspopup': 'dialog', go: all.go }) : null), el('ul', 'r-ev', R.events.rows.slice(0, few || 9).map(function (r) { return D.event(r, D.EVIC[r.id] || { balance: 'clip', end: 'flag', start: 'flag' }[r.id] || 'paid'); }))]); };
	Debt.details = function () {
		var f = R.files.empty, r = R; if (f.indexOf('. ') < 0) { r = Object.assign({}, R, { files: { empty: f + ' A statement sent in the chat is kept with this record, and opens from here.' } }); } var n = D.details(r), say = R.stats.note; return el('section', 'd-sec', [n, say ? el('p', 'p-note r-note', [D.icon('info'), el('span', '', say, { raw: 1 })]) : null]);
	};
	Debt.inside = function (go, text) { return el('button', 'r-btn d-in', [D.icon('layers'), el('span', '', text || 'Look inside')], { type: 'button', 'aria-expanded': 'false', go: go }); };
	Debt.update = function () { var b = D.update(R); b.classList.add('d-up'); return b; };
})();
