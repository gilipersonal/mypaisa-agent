/* MA-505, option d3, Cut open: a debt's own page, the twin of 1c for an asset. The debt is a paper mountain, cut like a cake along the years; each slice is as tall as what was owed in it, and its layers
   are the loan and the lender's interest. Here is what the four pages share: the sky, the plates beside the cut, the card, the finger, the sheet and how a page arrives.
   A page's own js says the rest:
     Cake.page({ tone, sun, scene(host, env), items() -> [{ id, name }], rail() -> [{ w, top, low, cut, done }], tags(sel), face(sel), card(sel), say(sel), press(name), arrive(ms), leave(ms), draw(phone), moved() })
   sel is the place in items() of what is out, or -1 when nothing is. */
(function () {
	'use strict';
	var R = K.data, el = D.el, sv = D.sv, H = D.host, P = null, C = (window.Cake = {}), c = null, sh = null, tags = null, phone = false, sel = -1, away = false, arriving = false, tone = 'c2', held = false, hero = H('hero'), scene = H('scene'), side = H('side'), under = H('under'), bar = H('bar');
	var SIGN = R.value.in === 'INR' ? '\u20b9' : '\u00a3', PLACE = R.value.in === 'INR' ? 'en-IN' : 'en-GB';
	C.money = function (n) { return SIGN + Math.round(n).toLocaleString(PLACE); }; C.num = function (s) { return +String(s).replace(/[^\d.]/g, '') || 0; }; C.R = R;
	/* what stands after a word in something the record says: 'due Fri 20 Nov' -> 'Fri 20 Nov' */
	C.after = function (s, w) { var i = s.indexOf(w); return i < 0 ? s : s.slice(i + w.length); };
	C.sel = function () { return sel; }; C.phone = function () { return phone; }; C.held = function () { return held; }; C.arriving = function () { return arriving; };

	/* ---------- the sky: cut paper, rings of it round the sun, and far folds of land in the kind's own colour. It stands still ---------- */
	function sky() {
		var W = 1116, T = 640, old = K.$('.o-sky', hero), d = phone, rnd = 7, stars = [], i, q = (P.sun && P.sun(d)) || {}; if (old) old.remove();
		function r(a, b) { rnd = (rnd * 9301 + 49297) % 233280; return a + (b - a) * rnd / 233280; }
		function fold(y, h, n, seed, cls) { rnd = seed; var x = -20, w = (W + 40) / n, s = 'M-20 ' + T + ' L-20 ' + y; for (i = 0; i < n; i++) { var a = r(0.25, 0.75), up = h * r(0.45, 1); s += ' C' + (x + w * a * 0.6).toFixed(0) + ' ' + y + ' ' + (x + w * a * 0.7).toFixed(0) + ' ' + (y - up).toFixed(0) + ' ' + (x + w * a).toFixed(0) + ' ' + (y - up).toFixed(0) + ' S' + (x + w * 0.86).toFixed(0) + ' ' + y + ' ' + (x + w).toFixed(0) + ' ' + y; x += w; } return sv('path', { d: s + ' L' + (W + 20) + ' ' + T + ' Z', 'class': cls }); }
		function cloud(p, cls) { var x = p[0], y = p[1], k = p[2]; return sv('path', { 'class': cls, d: 'M' + x + ' ' + y + ' h' + 92 * k + ' a' + 9 * k + ' ' + 9 * k + ' 0 0 0 0 ' + -18 * k + ' h' + -14 * k + ' a' + 9 * k + ' ' + 9 * k + ' 0 0 0 0 ' + -18 * k + ' h' + -46 * k + ' a' + 9 * k + ' ' + 9 * k + ' 0 0 0 0 ' + 18 * k + ' h' + -32 * k + ' a' + 9 * k + ' ' + 9 * k + ' 0 0 0 0 ' + 18 * k + ' Z' }); }
		for (i = 0; i < 34; i++) stars.push(sv('circle', { cx: r(20, W - 20).toFixed(0), cy: r(10, 330).toFixed(0), r: r(0.8, 1.9).toFixed(1) }));
		var x = q.x || 620, y = q.y || 260, cl = q.clouds || [[640, 330, 1], [300, 190, 0.8]];
		hero.insertBefore(sv('svg', { 'class': 'o-sky', viewBox: '0 0 ' + W + ' ' + T, preserveAspectRatio: 'xMidYMax slice', 'aria-hidden': 'true' }, [560, 420, 300, 196, 118].map(function (q, n) { return sv('circle', { cx: x, cy: y, r: q, 'class': 'ring', style: '--p:' + (12 + n * 13) + '%' }); }).concat([
			sv('g', { 'class': 'star' }, stars), sv('circle', { cx: x, cy: y, r: 58, 'class': 'sun' }), sv('path', { 'class': 'moon', d: 'M' + (x + 14) + ' ' + (y - 50) + ' a52 52 0 1 0 38 66 a42 42 0 0 1 -38 -66 Z' }), cloud(cl[0], 'cl a'), cloud(cl[1], 'cl b'), fold(520, 92, 5, 11, 'f1'), fold(564, 70, 4, 23, 'f2'), fold(610, 46, 3, 5, 'f3')
		])), hero.firstChild);
	}

	/* ---------- the plates beside the cut: solid, in the colour of what they name, each tied to it by a line or a bracket as tall as it is ----------
	   { id, nm, vl, sub, x, y, side: 'left' | 'right' | 'up' | 'down', gap, br: [top, bottom], paint, due, go, label, dx, dy } */
	function Tags() {
		var box = el('div', 'o-notes'), ties = sv('svg', { 'class': 'o-ties', 'aria-hidden': 'true' }), node = {}, N = {}; box.appendChild(ties); scene.appendChild(box); N.box = box;
		N.put = function () {
			if (!c || away) return; var W = scene.clientWidth, HH = scene.clientHeight, pd = pad(), seen = {}, list = (P.tags(sel, phone) || []).filter(function (t) { return t && !t.skip; }); ties.setAttribute('width', W); ties.setAttribute('height', HH);
			list.forEach(function (t) {
				var n = node[t.id]; if (!n) { n = node[t.id] = { b: el(t.go ? 'button' : 'div', 'o-note', null, t.go ? { type: 'button', 'data-tag': t.id, go: function () { n.t.go(); } } : { 'data-tag': t.id }), p: sv('path', {}), key: '' }; } n.t = t; if (!n.b.isConnected) { box.appendChild(n.b); ties.appendChild(n.p); if (!arriving && !K.reduced()) K.play(n.b, [{ opacity: 0 }, { opacity: 1 }], 160, { easing: 'linear' }); } seen[t.id] = true;
				var key = [t.nm, t.vl, t.sub, t.paint, t.due, D.hidden, phone].join('|'); if (key !== n.key) { n.key = key; D.empty(n.b); if (t.ic) n.b.appendChild(D.icon(t.ic, 's')); var w = n.b.appendChild(el('span', 'tx')); w.appendChild(el('span', 'nm', t.nm)); if (t.vl || t.sub) w.appendChild(el('span', 'vl', [t.vl ? el('b', '', t.vl) : null, t.sub ? el('span', '', t.sub) : null])); n.b.style.setProperty('--lc', t.paint || 'var(--mp-ink)'); n.b.classList.toggle('due', !!t.due); n.b.classList.toggle('pen', !!t.ic); if (t.go) n.b.setAttribute('aria-label', D.plain(t.label || [t.nm, t.vl, t.sub].filter(Boolean).join(', '))); n.w = n.b.offsetWidth; n.h = n.b.offsetHeight; }
				var g = t.gap === undefined ? (phone ? 14 : 22) : t.gap, s = t.side, x = s === 'left' ? t.x - g - n.w : s === 'right' ? t.x + g : t.x - n.w / 2 + (t.dx || 0), y = s === 'up' ? t.y - g - n.h : s === 'down' ? t.y + g : t.y - n.h / 2 + (t.dy || 0), lo = phone ? 8 : 12, hi = W - pd.edge; n.x = Math.max(lo, Math.min(hi - n.w, x)); n.y = Math.max(pd.head, Math.min(HH - pd.foot - n.h, y));
			});
			/* clear of each other: a plate that would lie on one before it steps aside if a step is enough, else it moves on past it; where there is no room for it at all it waits, and the card still says it */
			var laid = plate && plate.offsetWidth && getComputedStyle(plate).display !== 'none' ? [{ x: plate.offsetLeft, y: plate.offsetTop, w: plate.offsetWidth, h: plate.offsetHeight, key: true }] : []; list.forEach(function (t) { var n = node[t.id], k, hit; for (k = 0; k < 4; k++) { hit = laid.filter(function (m) { return n.x < m.x + m.w + 6 && m.x < n.x + n.w + 6 && n.y < m.y + m.h + 6 && m.y < n.y + n.h + 6; })[0]; if (!hit) break; var aside = hit.x + hit.w + 7; if (phone && aside - n.x < n.w * 0.62 && aside + n.w <= W - pd.edge) { n.x = aside; continue; } n.y = t.side === 'up' || hit.key ? hit.y - n.h - 7 : hit.y + hit.h + 7; } n.out = n.y < 0 || n.y + n.h > HH - pd.foot + 2; if (!n.out) laid.push(n); });
			list.forEach(function (t) {
				var n = node[t.id], s = t.side, d = ''; n.b.style.transform = 'translate3d(' + n.x.toFixed(1) + 'px,' + n.y.toFixed(1) + 'px,0)'; n.b.classList.toggle('wait', !!t.wait || n.out); n.p.classList.toggle('wait', !!t.wait || n.out); n.b.style.visibility = n.out ? 'hidden' : '';
				if (t.br && s === 'up') { var ux = t.x - 4, mx = Math.max(n.x + 10, Math.min(n.x + n.w - 10, ux - 6)); d = 'M' + ux.toFixed(1) + ' ' + t.br[0].toFixed(1) + ' h-6 V' + t.br[1].toFixed(1) + ' h6 M' + (ux - 6).toFixed(1) + ' ' + t.br[0].toFixed(1) + ' L' + mx.toFixed(1) + ' ' + (n.y + n.h).toFixed(1); } else if (t.br) { var k = s === 'left' ? -1 : 1, bx = t.x + 4 * k, e = s === 'left' ? n.x + n.w : n.x, m = Math.max(t.br[0] + 6, Math.min(t.br[1] - 6, n.y + n.h / 2)); d = 'M' + bx.toFixed(1) + ' ' + t.br[0].toFixed(1) + ' h' + 6 * k + ' V' + t.br[1].toFixed(1) + ' h' + -6 * k + ' M' + (bx + 6 * k).toFixed(1) + ' ' + m.toFixed(1) + ' H' + e.toFixed(1); }
				else if (t.tie !== false) { var ax = Math.max(n.x + 10, Math.min(n.x + n.w - 10, t.x)); d = s === 'up' ? 'M' + t.x.toFixed(1) + ' ' + t.y.toFixed(1) + ' L' + ax.toFixed(1) + ' ' + (n.y + n.h).toFixed(1) : s === 'down' ? 'M' + t.x.toFixed(1) + ' ' + t.y.toFixed(1) + ' L' + ax.toFixed(1) + ' ' + n.y.toFixed(1) : 'M' + t.x.toFixed(1) + ' ' + t.y.toFixed(1) + ' L' + (s === 'left' ? n.x + n.w : n.x).toFixed(1) + ' ' + (n.y + n.h / 2).toFixed(1); } n.p.setAttribute('d', d || 'M0 0');
			});
			Object.keys(node).forEach(function (id) { if (!seen[id] && node[id].b.isConnected) { node[id].b.remove(); node[id].p.remove(); node[id].key = ''; } });
		};
		N.redo = function () { Object.keys(node).forEach(function (id) { node[id].key = ''; }); N.put(); }; N.node = function (id) { return node[id] && node[id].b; }; return N;
	}

	/* how to read it, on the picture itself, as on an asset's page */
	var plate = null; function reading() { if (!plate) plate = scene.appendChild(el('p', 'o-key')); D.put(plate, (D.hidden ? P.keyHidden : P.key) || ''); }

	/* ---------- the rail: every stop side by side, its two layers in the shares they have; also the slider that goes through them ---------- */
	function Rail() {
		var rail = el('div', 'o-rail'), n = el('div', 'o-core', rail, { role: 'slider', tabindex: '0', 'aria-label': P.railName || 'Go through the years', 'aria-valuemin': 0, 'data-hold': '1' }), down = false, parts = [];
		n.fill = function () { D.empty(rail); parts = (P.rail ? P.rail() : []).map(function (q) { return rail.appendChild(el('i', q.done ? 'done' : '', null, { css: 'flex:' + (q.w || 1) + ' 1 0;--lc:' + q.low + ';--hc:' + (q.top || q.low) + ';--cut:' + (100 * (q.cut || 0)).toFixed(1) + '%' })); }); n.setAttribute('aria-valuemax', parts.length); n.hidden = parts.length < 2; n.set(); };
		n.set = function () { parts.forEach(function (q, k) { q.classList.toggle('on', k === sel); }); rail.classList.toggle('some', sel >= 0); n.setAttribute('aria-valuenow', sel + 1); n.setAttribute('aria-valuetext', D.plain(sel < 0 ? 'All of it' : P.say(sel))); };
		function at(e) { var hit = 0; parts.forEach(function (q, k) { if (e.clientX >= q.getBoundingClientRect().left) hit = k; }); if (hit !== sel) go(hit, 'drag'); }
		n.addEventListener('pointerdown', function (e) { down = true; try { n.setPointerCapture(e.pointerId); } catch (x) { /* a made-up pointer */ } at(e); }); n.addEventListener('pointermove', function (e) { if (down) at(e); }); ['pointerup', 'pointercancel'].forEach(function (k) { n.addEventListener(k, function () { if (down) { down = false; settled(); } }); });
		n.addEventListener('keydown', function (e) { var by = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (by) { e.preventDefault(); e.stopPropagation(); step(by); } else if (e.key === 'Home') { e.preventDefault(); go(-1); } else if (e.key === 'End') { e.preventDefault(); go(items().length - 1); } }); return n;
	}

	/* ---------- the card: on a laptop beside the mountain, on a phone the sheet that stands on the tab bar ---------- */
	var nm = el('b', 'nm'), sb = el('span', 'sb'), fg = el('b', 'fg'), nt = el('span', 'nt'), short = el('div', 'o-hd', [nm, fg, sb, nt]), lead = el('div', 'o-lead'), figure = el('b', 'fig'), head = el('div', 'o-head p-fld'), body = el('div', 'o-bd'), core = null;
	var title = el('b', 'mo'), back1 = arrow('left', 'Before', -1), next1 = arrow('right', 'Next', 1), all = el('button', 'o-all', [D.icon('today', 's'), el('span', '', 'All')], { type: 'button', 'aria-label': 'Put it back and see all of it', go: function () { go(-1); } }), big = el('div', 'o-big'), line = el('p', 'o-line'), pairs = el('dl', 'o-pairs'), more = el('div', 'o-more'), key = el('p', 'o-how p-lab'), acts = el('div', 'o-acts'), steps = el('div', 'o-step', [back1, el('div', 'at', [title, all]), next1]), story = el('section', 'o-story', null, { 'aria-label': 'What it is made of' });
	function arrow(ic, label, by) { return el('button', 'o-go', D.icon(ic), { type: 'button', 'aria-label': label, 'data-step': by, go: function () { step(by); } }); }
	function items() { return P.items(); }
	function step(by) { var i = sel + by; if (sel < 0 && by > 0 && P.first) i = P.first(); if (i >= -1 && i < items().length) go(i); } C.step = step;

	/* one slice comes out and tells its story; -1 puts it back */
	var trip = 0; C.go = go;
	function go(i, how) {
		if (!c || away) return; if (i === sel && how !== 'again') return; if (arriving) { arriving = false; D.put(figure, R.value.say); } var far = Math.abs(i - sel), ms = K.reduced() ? 0 : how === 'drag' ? 170 : sel < 0 || i < 0 ? 340 : Math.min(620, 260 + far * 24), my = ++trip; sel = i; if (phone && sh && sh.height === 'full') sh.to('half'); tell();
		Promise.resolve(P.out ? P.out(i, ms, how) : c.go(i, ms)).then(function () { if (my === trip && how !== 'drag') settled(); }); if (how === 'drag') c.ask();
	}
	function settled() { D.say(sel < 0 ? P.say(-1) : P.say(sel)); tags.put(); if (P.settled) P.settled(sel); }
	function tell() {
		var q = P.card(sel, phone) || {}, n = items().length; hero.classList.toggle('one', sel >= 0); D.put(title, q.title || ''); all.hidden = sel < 0; core.set(); D.empty(big); D.empty(pairs); D.empty(more);
		if (q.big) { big.appendChild(el('b', '', q.big[0], { raw: q.raw ? 1 : null })); if (q.big[1]) big.appendChild(el('span', '', q.big[1])); } big.hidden = !q.big; D.put(line, q.line || ''); line.hidden = !q.line; (q.pairs || []).forEach(function (p) { pairs.appendChild(el('div', '', [el('dt', '', p[0]), el('dd', '', p[1])])); }); pairs.hidden = !pairs.firstChild; if (q.more) more.appendChild(q.more); more.hidden = !q.more; D.put(key, (D.hidden ? P.keyHidden : P.key) || ''); key.hidden = !phone || sel >= 0 || !key.firstChild; reading();
		back1.disabled = sel < 0; next1.disabled = sel >= n - 1; steps.hidden = n < 2; first(); if (P.light) light(P.light(sel)); tags.put(); if (P.call) P.call(sel, phone);
	}
	C.tell = function () { tell(); };
	function light(ids) { ids = (ids || '').split(' '); K.$$('[data-stat],[data-ev]').forEach(function (n) { n.classList.toggle('p-on', ids.indexOf(n.dataset.stat || n.dataset.ev) >= 0); }); }
	function first() { var q = P.face(sel, phone); D.put(nm, q.nm); D.put(fg, q.fg); D.put(sb, q.sb || ''); D.put(nt, q.nt || ''); }

	/* ---------- the finger ----------
	   Along the mountain the cut goes with it, on the same frame; a press brings one slice out, a second press puts it back. A mouse that only passes over makes the slices lean */
	(function () {
		var d = null; function spot(e) { var b = scene.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; }
		scene.addEventListener('pointerdown', function (e) { if (e.button || !c || away || e.target.closest('button,[data-hold]')) return; d = { x: e.clientX, y: e.clientY, way: '', last: e, v: 0, sel: sel }; });
		scene.addEventListener('pointermove', function (e) {
			var q = spot(e); if (!d) { if (e.pointerType === 'mouse' && c && !away && !arriving && sel < 0 && c.peek) { var on = e.target.closest('button') ? null : c.under(q[0], q[1]); c.peek(on != null && c.index(on) >= 0 ? c.along(q[0]) : null); scene.style.cursor = on ? 'pointer' : ''; } return; }
			var dx = e.clientX - d.x, dy = e.clientY - d.y; if (!d.way && Math.hypot(dx, dy) > 7) { d.way = Math.abs(dx) > Math.abs(dy) * 0.8 ? 'along' : 'page'; if (d.way === 'along') { held = true; hero.classList.add('held'); try { scene.setPointerCapture(e.pointerId); } catch (x) { /* a made-up pointer */ } if (arriving) { arriving = false; D.put(figure, R.value.say); } trip++; } }
			if (d.way === 'along') { var at = P.drag ? P.drag(q, d, dx) : c.along(q[0]); if (at != null) { c.hold(at); var i = Math.max(0, Math.min(items().length - 1, Math.round(at))); if (i !== sel) { sel = i; tell(); } } } d.v = (e.clientX - d.last.clientX) / Math.max(1, e.timeStamp - d.last.timeStamp); d.last = e;
		});
		function up(e) { if (!d) return; var g = d, q = spot(e); d = null; held = false; hero.classList.remove('held'); if (g.way === 'along') { if (P.dropped) { P.dropped(g, e); return; } var i = sel; if (Math.abs(g.v) > 0.45) i = Math.max(0, Math.min(items().length - 1, sel + Math.round(g.v * 2.2))); sel = -2; go(i); } else if (!g.way && e.type === 'pointerup') { var id = c.under(q[0], q[1]), k = id == null ? -1 : c.index(id); if (k >= 0) { if (phone && P.near) k = P.near(q, k); go(k === sel ? -1 : k); } else if (id != null && P.press) P.press(id); else if (sel >= 0) go(-1); } }
		scene.addEventListener('pointerup', up); scene.addEventListener('pointercancel', up); scene.addEventListener('pointerleave', function () { if (!d && c && c.peek && sel < 0) c.peek(null); });
	})();
	document.addEventListener('keydown', function (e) { if (Sheet.now() || e.defaultPrevented) return; if (e.key === 'Escape' && sel >= 0) { e.preventDefault(); go(-1); } else if (hero.contains(document.activeElement) && !document.activeElement.closest('input,[role=slider]') && /^Arrow(Up|Down|Left|Right)$/.test(e.key)) { e.preventDefault(); step(/Up|Right/.test(e.key) ? 1 : -1); } });

	/* ---------- room: a laptop has the card at the right; a phone's picture is the screen down to the sheet's edge ---------- */
	function pad() { var q = phone ? { top: 62, right: 8, bottom: 44, left: 8, edge: 8, head: 10, foot: 40 } : { top: 84, right: side.offsetWidth + 34, bottom: 22, left: 18, edge: side.offsetWidth + 30, head: 74, foot: 12 }; return P.pad ? Object.assign(q, P.pad(phone, scene.clientWidth, scene.clientHeight)) : q; } C.pad = pad;
	function fit() { if (!c) return; c.fit(pad()); tags.put(); if (P.call) P.call(sel, phone); }
	var at0 = 0, low = 0, tall = 'low', tail = 0, later = 0;
	function size() {
		phone = !Sheet.wide(); var s = K.scroller; hero.style.height = hero.style.marginBottom = scene.style.height = ''; if (!phone || !s) return;
		at0 = Math.round(hero.getBoundingClientRect().top - s.getBoundingClientRect().top + s.scrollTop); var view = s.clientHeight; low = sh ? sh.px('low') : 200; hero.style.height = view + 'px'; tail = Math.min(0, at0 + hero.offsetHeight - s.scrollHeight); scene.style.height = Math.max(300, view - at0 - low + 34) + 'px'; room(tall);
	}
	function room(h) { if (!phone) return; var view = K.scroller.clientHeight; clearTimeout(later); hero.style.height = (h === 'low' || K.device === 'iphone' ? view - at0 : view) + 'px'; hero.style.marginBottom = tail + 'px'; }
	/* the sheet comes up: the page goes up under its own head, and the mountain stands on the sheet's edge as before */
	function lift(h) {
		if (!phone || !K.scroller || h === 'full') return; var s = K.scroller; at0 = Math.round(hero.getBoundingClientRect().top - s.getBoundingClientRect().top + s.scrollTop); var up = h !== 'low', y = up && K.device !== 'iphone' ? at0 : 0, was = scene.offsetHeight, now = Math.max(300, s.clientHeight - at0 + y - sh.px(h) + 34); clearTimeout(later); if (up) room(h); else later = setTimeout(function () { room('low'); }, K.reduced() ? 0 : 480);
		if (Math.abs(now - was) > 2) { scene.style.height = now + 'px'; fit(); if (!K.reduced()) K.play(scene, [{ transform: 'translateY(' + (was - now) + 'px)' }, { transform: 'none' }], 420, { easing: K.ease.sheet }); } if (Math.abs(s.scrollTop - y) > 1) s.scrollTo({ top: y, behavior: K.reduced() ? 'auto' : 'smooth' });
	}
	function stand() {
		if (sh) sh.free(); D.empty(head); D.empty(body); head.appendChild(phone ? short : lead); [steps, core, big, line, pairs, more, key].forEach(function (n) { story.appendChild(n); }); body.appendChild(story); body.appendChild(acts); if (phone) body.appendChild(under); else D.rec.insertBefore(under, H('status'));
		sh = Sheet.stand({ into: side, head: head, body: body, at: 'low', half: 0.52, label: R.title, onheight: function (h) { tall = h; hero.classList.toggle('risen', phone && h !== 'low'); if (phone && Math.abs(sh.px('low') - low) > 1) { size(); fit(); } lift(h); } }); sh.node.classList.add('o-sht'); sh.node.dataset.tone = tone; D.field(sh.node, tone, 0); sh.node.style.setProperty('--hd', head.offsetHeight + 34 + 'px');
	}
	C.sheet = function () { return sh; };

	/* ---------- the page ---------- */
	function facts() {
		D.empty(lead); lead.appendChild(el('p', 'ov', R.over)); lead.appendChild(el('h2', 'ttl', R.title)); D.put(figure, R.value.say); lead.appendChild(el('div', 'figs', [figure, el('span', 'nt', R.alt ? R.alt.say + ', ' + R.valueNote : R.valueNote)])); if (R.chips.length) lead.appendChild(el('div', 'r-chips', D.chips(R)));
		D.empty(H('stats')).appendChild(D.stats(P.stats ? P.stats() : R.stats.rows)); if (P.events) P.events(); else D.events(R, 3); D.side(R, P.note); var fl = H('chips'); if (fl) { D.empty(fl); if (phone) { fl.appendChild(el('p', 'p-lab', R.over)); fl.appendChild(el('div', 'figs', [el('b', 'fig', R.value.say), R.alt ? el('span', 'fig2', R.alt.say) : null])); fl.appendChild(el('p', 'p-lab', R.valueNote)); if (R.chips.length) fl.appendChild(el('div', 'r-chips', D.chips(R))); } fl.hidden = !phone; }
		D.empty(acts); acts.appendChild(D.update(R)); acts.appendChild(el('button', 'r-btn two', [bubble(), el('span', '', 'Ask'), el('span', 'sr-only', C.after(R.ask, 'Ask'))], { type: 'button', 'aria-haspopup': 'dialog', go: function (e) { C.ask('', e.currentTarget); } }));
	}
	function bubble() { return sv('svg', { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true', 'class': 'p-ic' }, [sv('path', { d: 'M7.9 20A9 9 0 1 0 4 16.1L2 22Z' })]); }
	/* the chat, over the page, with the first words already there */
	C.ask = function (text, from) {
		var f = el('form', 'p-form o-chat'), i = el('input', '', null, { type: 'text', id: 'o-say', 'aria-label': 'Your message', autocomplete: 'off' }); i.value = text || ''; f.appendChild(el('p', 'p-say', text ? P.asks || R.asks || '' : 'Ask anything about this record, or send a statement: a PDF or a photograph is read and kept with it.')); f.appendChild(i); f.appendChild(el('button', 'r-btn', 'Send', { type: 'submit' })); f.addEventListener('submit', function (e) { e.preventDefault(); D.shut(); }); D.pop(text ? 'Tell MyPaisa' : R.ask, 'In the chat', f, from, tone); i.focus(); try { i.setSelectionRange(i.value.length, i.value.length); } catch (x) { /* an old browser */ }
	};
	function paint() {
		phone = !Sheet.wide(); shell(); D.above(phone); facts(); stand(); size(); sky(); hero.classList.toggle('hid', D.hidden);
		if (!c) { c = C.c = P.scene(scene, { night: D.dark(), calm: K.reduced, flat: K.flat(), phone: phone }); tags = Tags(); c.on('frame', function () { tags.put(); if (P.moved) P.moved(); }); }
		if (P.draw) P.draw(phone); core.fill(); if (sel >= items().length) sel = -1; if (phone) lift(tall); fit(); tell(); tags.redo();
	}
	function arrive() {
		away = false; hero.classList.remove('shut'); if (K.reduced() || !P.arrive) { tell(); return; } arriving = true; var my = ++trip; tags.put(); if (!phone) K.play(side, [{ transform: 'translateX(26px)' }, { transform: 'none' }], 420, { easing: K.ease.sheet });
		Promise.race([c.ready, new Promise(function (ok) { setTimeout(ok, 1200); })]).then(function () { if (my !== trip) return; Promise.resolve(P.arrive(900, figure)).then(function () { if (my === trip) { arriving = false; D.put(figure, R.value.say); tags.put(); if (P.moved) P.moved(); } }); });
	}
	/* the way back does the reverse: the slice goes home and the mountain closes up, as it stands on Debts. A press goes nearer again */
	function leave() {
		if (away) return; if (sel >= 0) { sel = -1; c.go(-1, 0); tell(); } away = true; hero.classList.add('shut'); tags.box.classList.add('wait'); var ms = K.reduced() ? 0 : 420, dx = phone ? 0 : side.offsetWidth / 2 + 8, to = 'translateX(' + dx + 'px)'; if (P.leave) P.leave(ms); K.play(scene, [{ transform: 'none' }, { transform: to }], ms, { easing: K.ease.sheet }); scene.style.transform = to;
		var b = el('button', 'r-btn o-open', [el('span', '', 'Open ' + R.title.split(' \u00b7 ')[0]), D.icon('right')], { type: 'button', go: function () { b.remove(); scene.style.transform = ''; tags.box.classList.remove('wait'); if (!K.reduced()) K.play(scene, [{ transform: to }, { transform: 'none' }], 420, { easing: K.ease.sheet }); arrive(); } }); hero.appendChild(b); b.focus({ preventScroll: true });
	}
	/* what the shell round the record says of it on a phone is the record's own */
	function shell() { var h = K.$('.mp-pagehead'), a = h && K.$('.askp', h); if (a) { a.setAttribute('aria-label', R.ask); var t = K.$('.askp-t', a); if (t) t.textContent = phone ? 'Ask' : 'Ask about ' + R.title.split(' \u00b7 ')[0]; } var s = h && K.$('.pp', h); if (s && phone && R.sub) s.textContent = D.plain(R.sub); }
	function words() { var h = D.empty(H('words')); [el('h2', '', R.title), el('p', '', R.over + '.'), el('p', '', R.value.say + ' ' + R.valueNote + '. ' + R.line)].forEach(function (n) { h.appendChild(n); }); }
	C.page = function (p) {
		P = p; tone = p.tone; D.rec.style.setProperty('--c', D.paint(tone, 0)); D.rec.dataset.kind = tone; core = Rail(); D.empty(bar).appendChild(el('button', 'r-back', [D.icon('left'), el('span', '', 'All debts')], { type: 'button', go: leave, 'data-back': '1' })); if (P.bar) P.bar(bar); D.draw(function () { words(); paint(); });
		var dark = D.dark(); addEventListener('hashchange', function () { if (D.dark() !== dark) { dark = D.dark(); c.dark(dark); tags.redo(); core.fill(); tell(); } }); K.onPlay(function () { if (away) return; sel = -1; c.go(-1, 0); tell(); arrive(); }); arrive();
	};
})();
