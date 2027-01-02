/* MA-497: the sheets that come out from the bottom, for 3a and for Tickets. One engine under both kinds, written once, no library.

   var s = Sheet.stand({ into, head, body, heights: ['low', 'half', 'full'], at: 'half', onheight, onswipe })
       On a phone it stands over the page, between the page and the tab bar: it is mounted in the screen itself, never inside `into` (so a transform, a
       clip or a container there cannot catch it), and its content is styled by the document's css, which must not lean on #rec. On a laptop it is a card in `into`.
       s.to('full')            goes there                         s.height        'low' | 'half' | 'full'
       s.cover()               px of the screen it covers (where it is going, or where the finger holds it), tab bar included; 0 on a laptop
       s.px('low')             px it will cover at that height    s.wide          true while it is a card
       s.head, s.body          its two boxes, to fill again       s.free()        takes it away
       onheight(name, px)      as it sets off for a height        onmove(px)      on every frame it moves, for the picture behind
       onswipe(+1 | -1)        its head was swept to the next or the one before     onslide(dx, v, ended)   the same, live, one to one, for a picture that follows
       label                   what a screen reader calls it      half            how much of the screen half is, 0.5
   var o = Sheet.open({ title, sub, tone, body, foot, from, onclose })     tone: 'c1' to 'c5', 'stone', or none
       Over everything, from the bottom on a phone, a window on a laptop, or, with `into`, a panel over that box. o.close(), o.body, o.node, o.to(0 | 1).
       A second one takes the first one's place; there is never a third.
   Sheet.wide()                true where a sheet is a card.
   Anything in a sheet with a drag of its own carries data-hold (or role=slider). */
(function () {
	'use strict';
	var K = window.K, root = document.documentElement, host = document.getElementById('device'), inside = host && host.shadowRoot, WIDE = matchMedia('(min-width: 760px)'), top = null, uid = 0;
	var NAME = { low: ['Low', 'Low, the first line'], half: ['Half', 'Half height'], full: ['Full', 'Full height'] };
	function el(tag, cls, kids, at) { var n = document.createElement(tag); if (cls) n.className = cls; add(n, kids); Object.keys(at || {}).forEach(function (k) { if (at[k] != null) n.setAttribute(k, at[k]); }); return n; }
	function add(n, kids) { [].concat(kids == null ? [] : kids).forEach(function (k) { if (k == null || k === false) return; n.appendChild(k.nodeType ? k : document.createTextNode(String(k))); }); return n; }
	function clamp(a, x, b) { return Math.max(a, Math.min(b, x)); }
	/* the end of its travel gives like rubber: 0.55 is the system's own stiffness */
	function rubber(x, room) { return x <= 0 ? 0 : (x * 0.55 * room) / (room + 0.55 * x); }
	function cross() { var ns = 'http://www.w3.org/2000/svg', g = document.createElementNS(ns, 'svg'), p = document.createElementNS(ns, 'path'); [['width', 18], ['height', 18], ['viewBox', '0 0 24 24'], ['fill', 'none'], ['stroke', 'currentColor'], ['stroke-width', 2.6], ['stroke-linecap', 'round'], ['aria-hidden', 'true']].forEach(function (a) { g.setAttribute(a[0], a[1]); }); p.setAttribute('d', 'M18 6 6 18M6 6l12 12'); g.appendChild(p); return g; }

	/* ---------- where a sheet is put. Standing: under the tab bar. Over: above everything but the island ---------- */
	function screen_() { return inside ? inside.querySelector('.scrn') : document.querySelector('.mp-app') || document.body; }
	function layer(kind) {
		var n = el('div', 'mp sht-lay sht-' + kind + (inside ? ' ios' : ''));
		if (inside) { var name = 'sht-' + kind, home = kind === 'over' ? inside.getElementById('dev') : screen_(), slot = inside.querySelector('slot[name="' + name + '"]'); if (!slot) { slot = document.createElement('slot'); slot.name = name; home.appendChild(slot); } n.slot = name; host.appendChild(n); }
		else if (kind === 'over') document.body.appendChild(n);
		else { var bar = document.querySelector('.mp-shell > .mp-tabbar'); if (bar) bar.parentNode.insertBefore(n, bar); else document.body.appendChild(n); }
		return n;
	}
	/* how much of the foot of the screen the tab bar takes */
	function bar(lay) { var b = inside ? inside.querySelector('.tabdock') : document.querySelector('.mp-shell > .mp-tabbar'), r = b && b.getBoundingClientRect(); return r && r.height ? Math.max(0, Math.round(lay.getBoundingClientRect().bottom - r.top)) + (inside ? 10 : 0) : 0; }

	/* ---------- the engine: y is how far below full it stands. It is held one to one, and let go it goes on with the finger's own speed ---------- */
	function Mover(o) {
		var m = { y: 0 }, spin = 0, glide = 0, moving = false, body = o.body, box = o.box, d = null, dead = false;
		function put(y) { m.y = y; box.style.transform = 'translate3d(0,' + y.toFixed(2) + 'px,0)'; var full = y < 0.6; if (full !== m.full) { m.full = full; box.classList.toggle('is-full', full); } o.moved(y); }
		function halt() { var was = moving; cancelAnimationFrame(spin); cancelAnimationFrame(glide); moving = false; return was; }
		/* a spring that starts at the finger's speed; it settles once. v is px a millisecond */
		function spring(to, v, then, gone) {
			halt(); if (K.reduced() || document.hidden) { put(to); if (then) then(); return; }
			var z = 0.9, w = Math.PI * 2 / 420, wd = w * Math.sqrt(1 - z * z), A = m.y - to, B = ((v || 0) + z * w * A) / wd, t0 = 0; moving = true;
			spin = requestAnimationFrame(function step(t) {
				if (!t0) t0 = t - 8; var q = t - t0, e = Math.exp(-z * w * q), x = e * (A * Math.cos(wd * q) + B * Math.sin(wd * q));
				if (q > 1400 || (gone && to + x >= gone) || (q > 120 && Math.abs(x) < 0.35 && e < 0.04)) { moving = false; put(to); if (then) then(); return; }
				put(to + x); spin = requestAnimationFrame(step);
			});
		}
		function scrolls() { return body.scrollHeight > body.clientHeight + 1; }
		function coast(v) { if (K.reduced()) return; var last = 0; glide = requestAnimationFrame(function step(t) { if (last) { var q = Math.min(34, t - last); body.scrollTop += v * q; v *= Math.pow(0.9978, q); } last = t; if (Math.abs(v) > 0.02 && body.scrollTop > 0) glide = requestAnimationFrame(step); }); }
		function speed(i, t) { var a = d.marks[0], z = d.marks[d.marks.length - 1], q = z[0] - a[0]; return q > 4 && t - z[0] < 70 ? (z[i] - a[i]) / q : 0; }
		function down(x, y, t, target, touch) {
			if (d || !target.closest || target.closest('[data-hold],[role="slider"]') || (!touch && target.closest('input,textarea,select'))) return;
			var was = halt(); d = { x0: x, y0: y, from: m.y, mode: was ? 'move' : '', body: body.contains(target), head: o.head.contains(target) || o.grip.contains(target), touch: touch, marks: [[t, x, y]], far: false };
		}
		function go(x, y, t, e) {
			if (!d) return; var was = d.marks[d.marks.length - 1]; d.marks.push([t, x, y]); while (d.marks.length > 2 && t - d.marks[0][0] > 90) d.marks.shift();
			var dx = x - d.x0, dy = y - d.y0;
			if (!d.mode) {
				if (Math.abs(dx) < 7 && Math.abs(dy) < 7) return;
				if (Math.abs(dx) > Math.abs(dy) * 1.15) d.mode = d.head && o.side ? 'side' : 'none'; else if (d.body && m.full && scrolls() && (dy < 0 || body.scrollTop > 0)) { d.mode = 'scroll'; d.s0 = body.scrollTop; } else d.mode = 'move';
				/* from here, so that nothing jumps by what it took to tell */
				d.x0 = x; d.y0 = y; d.from = m.y; dx = dy = 0;
			}
			if (Math.abs(dx) + Math.abs(dy) > 3) d.far = true; if (d.mode === 'none') return;
			if (d.mode === 'scroll') {
				if (!d.touch) body.scrollTop = d.s0 - dy;
				/* the content is at its top and the finger still comes down: the sheet takes it from here */
				if (body.scrollTop <= 0 && y > was[2]) { d.mode = 'move'; d.y0 = y; d.from = m.y; dy = 0; } else return;
			}
			if (e && e.cancelable) e.preventDefault(); if (!d.lit) { d.lit = true; box.classList.add('held'); if (o.held) o.held(true); }
			if (d.mode === 'side') { o.side(dx, speed(1, t), false); return; }
			var to = d.from + dy, low = o.low();
			if (to < 0) { if (d.body && scrolls()) { body.scrollTop = -to; to = 0; } else to = -rubber(-to, 220); } else { if (d.body && body.scrollTop > 0 && m.y <= 0) body.scrollTop = 0; if (to > low && !o.loose) to = low + rubber(to - low, 260); }
			put(to);
		}
		function up(t, off) {
			if (!d) return; var g = d, v = off ? 0 : speed(2, t), vx = off ? 0 : speed(1, t); if (g.far) { dead = true; setTimeout(function () { dead = false; }, 60); } var dx = g.marks[g.marks.length - 1][1] - g.x0; d = null;
			if (g.lit) { box.classList.remove('held'); if (o.held) o.held(false); }
			if (g.mode === 'side') { o.side(dx, vx, true); return; } if (g.mode === 'scroll') { if (!g.touch) coast(-v); return; } if (g.mode !== 'move') return;
			if (body.scrollTop > 0 && m.y <= 0 && g.body) { put(0); coast(-v); return; } o.let(v);
		}
		var T = { passive: true }, F = { passive: false };
		box.addEventListener('touchstart', function (e) { if (e.touches.length > 1) return; var p = e.touches[0]; down(p.clientX, p.clientY, e.timeStamp, e.target, true); }, T);
		box.addEventListener('touchmove', function (e) { var p = e.touches[0]; go(p.clientX, p.clientY, e.timeStamp, e); }, F);
		box.addEventListener('touchend', function (e) { up(e.timeStamp); }, T); box.addEventListener('touchcancel', function (e) { up(e.timeStamp, true); }, T);
		box.addEventListener('pointerdown', function (e) {
			if (e.pointerType === 'touch' || e.button) return; down(e.clientX, e.clientY, e.timeStamp, e.target, false); if (!d) return;
			function mv(f) { go(f.clientX, f.clientY, f.timeStamp, f); } function end(f) { removeEventListener('pointermove', mv); removeEventListener('pointerup', end); removeEventListener('pointercancel', end); up(f.timeStamp, f.type === 'pointercancel'); }
			addEventListener('pointermove', mv); addEventListener('pointerup', end); addEventListener('pointercancel', end);
		});
		box.addEventListener('dragstart', function (e) { e.preventDefault(); });
		box.addEventListener('click', function (e) { if (dead) { dead = false; e.preventDefault(); e.stopPropagation(); } }, true);
		/* a wheel: one height for each push of the fingers, then the content's own scroll once it is full */
		var last = 0, sum = 0, kind = '';
		box.addEventListener('wheel', function (e) {
			var side = Math.abs(e.deltaX) > Math.abs(e.deltaY) * 1.2, fresh = e.timeStamp - last > 170; last = e.timeStamp; if (fresh) { sum = 0; kind = side ? (o.head.contains(e.target) && o.side ? 'side' : 'none') : m.full && scrolls() && body.contains(e.target) && (e.deltaY > 0 || body.scrollTop > 0) ? 'scroll' : 'step'; }
			if (kind === 'none') return; if (kind === 'scroll') return; e.preventDefault(); if (kind === 'done') return; sum += kind === 'side' ? e.deltaX : e.deltaY; if (Math.abs(sum) < 26) return; var by = sum > 0 ? 1 : -1; if (kind === 'side') o.sweep(by); else o.step(by); kind = 'done';
		}, F);
		m.put = put; m.spring = spring; m.halt = halt; m.scrolls = scrolls; return m;
	}
	/* where a thing let go at y with speed v comes to rest: the stop nearest to where it was heading */
	function nearest(stops, y, v) { var at = y + v * 190, best = 0; stops.forEach(function (s, i) { if (Math.abs(s - at) < Math.abs(stops[best] - at)) best = i; }); return best; }

	/* ---------- the sheet that stands ---------- */
	function stand(o) {
		var names = o.heights || ['low', 'half', 'full'], at = names.indexOf(o.at) < 0 ? names[0] : o.at, stops = [], lay = null, m = null, held = false, seen = 0, own = 0, gone = false, H = 0, fall = 0;
		var head = add(el('div', 'sht-head'), o.head), inner = el('div', 'sht-in'), body = add(el('div', 'sht-body', null, { 'data-scrolls': '' }), o.body), grip = el('div', 'sht-grip', el('i'), { 'aria-hidden': 'true' }), keys = el('div', 'sht-keys', null, { role: 'group', 'aria-label': 'How high this sheet stands' });
		var box = el('section', 'sht', [grip, keys, add(inner, head), body], { 'aria-label': o.label || 'Details' }), veil = el('div', 'sht-veil'), fade = el('div', 'sht-fade'), s = { head: head, body: body, node: box, wide: false };
		names.forEach(function (n) { var b = el('button', '', NAME[n][0], { type: 'button', 'aria-label': NAME[n][1], 'data-h': n }); b.addEventListener('click', function () { to(n); }); keys.appendChild(b); });
		function px(n) { return s.wide || !lay ? 0 : H - stops[names.indexOf(n)]; }
		/* the three heights, from the screen and from what the first line needs */
		function size() {
			if (!lay) return; var S = lay.clientHeight, gap = inside ? 60 : 36, foot = bar(lay); H = S - gap; fall = foot; box.style.top = gap + 'px'; box.style.height = H + 'px'; box.style.setProperty('--clear', foot + 'px'); fade.style.height = foot + 22 + 'px';
			var low = Math.min(H * 0.5, inner.offsetTop + inner.offsetHeight - 4 + foot), half = clamp(low + 90, Math.round(S * (o.half || 0.5)), H - 90); stops = names.map(function (n) { return n === 'full' ? 0 : H - (n === 'half' ? half : low); });
			s.low = low;
		}
		function look() { K.$$('button', keys).forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.h === at); }); box.dataset.at = at; }
		function to(n, v, quiet) {
			var i = names.indexOf(n); if (i < 0) return; var was = at; at = n; look(); if (!lay) return; veil.classList.toggle('on', n === 'full'); if (n !== 'full' && body.scrollTop) own = performance.now() + 900; if (n !== 'full' && body.scrollTop) K.reduced() ? (body.scrollTop = 0) : body.scrollTo({ top: 0, behavior: 'smooth' });
			if (!quiet && o.onheight) o.onheight(n, px(n), was); m.spring(stops[i], v || 0);
		}
		function step(by) { var i = names.indexOf(at) + by; if (i >= 0 && i < names.length) to(names[i]); }
		/* swept sideways, its first line goes a little with the finger and comes back; what is in front changes behind it */
		function side(dx, v, end) { if (o.onslide) o.onslide(dx, v, end); if (!end) { inner.style.transform = 'translateX(' + (dx < 0 ? -1 : 1) * rubber(Math.abs(dx), 90) + 'px)'; inner.style.opacity = Math.max(0.35, 1 - Math.abs(dx) / 260); return; } var by = Math.abs(dx + v * 120) > 46 ? (dx < 0 ? 1 : -1) : 0; sweep(by, dx); }
		function sweep(by, dx) { var a = inner.style.transform, op = inner.style.opacity; inner.style.transform = ''; inner.style.opacity = ''; if (by && o.onswipe) o.onswipe(by); K.play(inner, by ? [{ transform: 'translateX(' + by * 34 + 'px)', opacity: 0 }, { transform: 'none', opacity: 1 }] : [{ transform: a || 'none', opacity: op || 1 }, { transform: 'none', opacity: 1 }], 340, { easing: K.ease.sheet }); }
		function mount() {
			s.wide = Sheet.wide(); box.classList.toggle('sht-card', s.wide); if (s.wide) { if (m) m.halt(); if (lay) { lay.remove(); lay = null; } box.style.cssText = body.style.cssText = ''; (o.into || document.body).appendChild(box); return; }
			lay = layer('stand'); lay.appendChild(veil); lay.appendChild(box); lay.appendChild(fade); size(); look();
			if (!m) m = Mover({ box: box, body: body, head: inner, grip: grip, low: function () { return stops[0] > stops[stops.length - 1] ? Math.max.apply(null, stops) : 0; }, step: step, side: o.onswipe || o.onslide ? side : null, sweep: sweep, held: function (on) { held = on; root.classList.toggle('sht-held', on); },
				let: function (v) { to(names[nearest(stops, m.y, v)], v); }, moved: function (y) { var c = H - y, a = H - (stops[names.indexOf('half')] || 0); veil.style.opacity = clamp(0, (c - a) / Math.max(1, H - a), 1).toFixed(3); body.style.opacity = names[0] === 'low' ? clamp(0, (c - s.low - 4) / 90, 1).toFixed(3) : ''; if (Math.abs(c - seen) > 0.2) { seen = c; if (o.onmove) o.onmove(c); } } });
			function goal() { return stops[names.indexOf(at)]; } veil.classList.toggle('on', at === 'full'); if (o.still || K.reduced()) m.put(goal()); else { m.put(H - fall); K.later(function () { if (!gone && !s.wide && !held) m.spring(goal()); }, 140); }
		}
		function again() { if (gone) return; if (s.wide !== Sheet.wide()) { mount(); if (o.onheight) o.onheight(at, px(at), at); return; } if (!lay || held) return; var was = s.low, hh = H; size(); if (Math.abs(was - s.low) > 0.5 || hh !== H) { m.spring(stops[names.indexOf(at)]); if (o.onheight) o.onheight(at, px(at), at); } }
		/* a tap on the grabber goes round the heights, as the system's does; a tap on the first line, when that is all there is, opens it */
		function tap() { var i = names.indexOf(at); to(names[i === names.length - 1 ? 0 : i + 1]); }
		grip.addEventListener('click', tap); inner.addEventListener('click', function (e) { if (s.wide || at !== names[0] || e.target.closest('a,button,input,[role="button"]')) return; tap(); }); veil.addEventListener('click', function () { step(-1); });
		box.addEventListener('keydown', function (e) { if (s.wide) return; if (e.key === 'Escape' && at !== names[0]) { e.stopPropagation(); step(-1); } else if (keys.contains(e.target) && /^Arrow(Up|Down)$/.test(e.key)) { e.preventDefault(); step(e.key === 'ArrowUp' ? 1 : -1); var b = K.$('[data-h="' + at + '"]', keys); if (b) b.focus(); } });
		/* a thing in it that takes the keyboard's place is brought up into sight; one on the page behind it is never left covered */
		body.addEventListener('focusin', function (e) { if (s.wide || !lay || held) return; var r = e.target.getBoundingClientRect(), b = lay.getBoundingClientRect(); if (at !== 'full' && r.bottom > b.bottom - fall + 2) { to(at === 'low' && names.indexOf('half') > 0 && r.top - box.getBoundingClientRect().top < stops[0] * 0.5 ? 'half' : 'full'); } });
		body.addEventListener('scroll', function () { if (!s.wide && lay && at !== 'full' && !held && performance.now() > own && body.scrollTop > 40 && names.indexOf('full') >= 0) { var k = body.scrollTop; to('full'); body.scrollTop = k; } });
		function out(e) { if (gone || s.wide || at !== 'full' || box.contains(e.target) || !K.scroller || !e.target.matches || !e.target.matches(':focus-visible')) return; to(names[0]); } document.addEventListener('focusin', out);
		s.to = function (n) { to(n); }; s.px = px; s.cover = function () { return s.wide ? 0 : held ? H - m.y : px(at); }; Object.defineProperty(s, 'height', { get: function () { return at; } });
		s.free = function () { gone = true; if (m) m.halt(); if (lay) lay.remove(); box.remove(); ro.disconnect(); WIDE.removeEventListener('change', again); document.removeEventListener('focusin', out); root.classList.remove('sht-held'); };
		mount(); var ro = new ResizeObserver(again); ro.observe(inner); if (lay) ro.observe(lay); WIDE.addEventListener('change', again); return s;
	}

	/* ---------- the sheet that comes over the page ---------- */
	/* the page settles back and darkens by p, 0 to 1 */
	var was = null; /* the grounds as they were before the page settled back: a page that colours its own ground gets it back */
	function behind(lay, p) { var n = screen_(), on = p > 0.002, back = n.parentNode && inside ? inside.getElementById('dev') : document.body, k = K.reduced() ? 0 : p; K.$('.sht-scrim', lay).style.opacity = p.toFixed(3); n.style.transform = on && k ? 'translate3d(0,' + (k * (inside ? 14 : 8)).toFixed(2) + 'px,0) scale(' + (1 - 0.055 * k).toFixed(4) + ')' : ''; n.style.transformOrigin = '50% 0'; n.style.borderRadius = on && k ? (inside ? 56 : 30 * k).toFixed(1) + 'px' : ''; n.style.overflow = on && k ? 'clip' : ''; if (on && k) { if (!was) was = [n, n.style.background, back, back.style.background]; n.style.background = 'var(--sky-top, var(--mp-bg))'; back.style.background = 'var(--mp-hero)'; } else if (was) { was[0].style.background = was[1]; was[2].style.background = was[3]; was = null; } }
	function open(o) {
		var from = o.from || document.activeElement, kept = null; if (from && from.nodeType !== 1) from = null; if (top) { kept = top; if (top.node.contains(from)) from = top.from; top.swap(); }
		var wide = Sheet.wide(), id = 'sht-t' + ++uid, name = add(el('h2', 'sht-title', null, { id: id }), o.title), shut = el('button', 'sht-x', el('span', '', cross()), { type: 'button', 'aria-label': 'Close' }), text = el('div', 'sht-tx', [name, o.sub ? add(el('p', 'sht-sub'), o.sub) : null]), inner = el('div', 'sht-in', [text, shut]), grip = el('div', 'sht-grip', el('i'), { 'aria-hidden': 'true' }), keys = el('div', 'sht-keys', null, { role: 'group', 'aria-label': 'How high this sheet stands' });
		var body = add(el('div', 'sht-body', null, { 'data-scrolls': '', tabindex: '-1' }), o.body), foot = o.foot ? add(el('div', 'sht-foot'), o.foot) : null, panel = wide && o.into, box = el('section', 'sht sht-up' + (panel ? ' sht-panel' : wide ? ' sht-win' : ''), [grip, keys, inner, body, foot], { role: 'dialog', 'aria-modal': panel ? null : 'true', 'aria-labelledby': id, tabindex: '-1' }), lay = null, going = false, stops = [0], at = 0, m = null, H = 0, me;
		if (o.tone) { box.dataset.tone = o.tone; }
		if (panel) { o.into.appendChild(box); K.play(box, [{ transform: 'translateX(28px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 340, { easing: K.ease.sheet }); }
		else { lay = layer('over'); lay.appendChild(el('div', 'sht-scrim')); lay.appendChild(box); screen_().inert = true; K.$('.sht-scrim', lay).addEventListener('click', function () { close(); }); }
		function grow() { var a = from && from.getBoundingClientRect(), r = box.getBoundingClientRect(); return a && a.width ? 'translate(' + (a.left + a.width / 2 - r.left - r.width / 2) + 'px,' + (a.top + a.height / 2 - r.top - r.height / 2) + 'px) scale(' + clamp(0.14, a.width / r.width, 0.6) + ')' : 'translateY(24px) scale(0.98)'; }
		/* as high as what it holds; if that is more than most of the screen, it first stands at a good half and goes up from there */
		function size() { var S = lay.clientHeight, gap = inside ? 60 : 36, need; H = S - gap; box.style.top = gap + 'px'; box.style.height = H + 'px'; box.style.setProperty('--clear', inside ? '30px' : '16px'); body.style.flex = '0 0 auto'; var full = body.offsetHeight; body.style.flex = ''; need = Math.min(H, inner.offsetTop + inner.offsetHeight + full + (foot ? foot.offsetHeight : 0)); var few = S * 0.62; stops = need <= few + 40 ? [H - need] : [H - Math.round(few), H - need < 60 ? 0 : H - need]; }
		function look() { K.$$('button', keys).forEach(function (b, i) { b.setAttribute('aria-pressed', i === at); }); }
		function to(i, v) { at = clamp(0, i, stops.length - 1); look(); m.spring(stops[at], v || 0); }
		function close(v) {
			if (going) return; going = true; if (top === me) top = null; if (lay) screen_().inert = false; if (from && from.isConnected && from.focus && box.contains(document.activeElement)) from.focus({ preventScroll: true });
			function off() { if (lay) { if (!top) behind(lay, 0); lay.remove(); } else box.remove(); if (o.onclose) o.onclose(); }
			if (m) { m.spring(H + 90, Math.max(0.8, +v || 0), off, H + 24); return; }
			if (K.reduced()) { off(); return; } if (lay) K.play(K.$('.sht-scrim', lay), [{ opacity: 1 }, { opacity: 0 }], 190, { fill: 'forwards' }); K.play(box, [{ transform: 'none', opacity: 1 }, { transform: panel ? 'translateX(28px)' : grow(), opacity: 0 }], 190, { easing: K.ease.out, fill: 'forwards' }).then(off);
		}
		me = { node: box, body: body, from: from, close: function () { close(); }, to: function (i) { if (m) to(i); }, swap: function () { going = true; if (m) m.halt(); if (lay) lay.remove(); else box.remove(); if (o.onclose) o.onclose(); } }; top = me;
		if (lay && !wide) {
			size(); if (stops.length > 1) ['half', 'full'].forEach(function (n, i) { var b = el('button', '', NAME[n][0], { type: 'button', 'aria-label': NAME[n][1] }); b.addEventListener('click', function () { to(i); }); keys.appendChild(b); }); else keys.remove();
			m = Mover({ box: box, body: body, head: inner, grip: grip, loose: true, low: function () { return stops[0]; }, step: function (by) { if (by < 0 && at === 0) return; to(at + by); }, side: null,
				moved: function (y) { if (!going || top === null) behind(lay, clamp(0, (H - y) / Math.max(1, H - stops[0]), 1) * clamp(0.5, (H - y) / H + 0.12, 1)); if (foot) foot.style.transform = 'translateY(' + -clamp(0, y, stops[0]) + 'px)'; },
				let: function (v) { if (m.y + v * 190 > stops[0] + (H - stops[0]) * 0.42) close(v); else to(nearest(stops, m.y, v), v); } });
			look(); grip.addEventListener('click', function () { if (stops.length > 1) to(at ? 0 : 1); else close(); });
			body.addEventListener('focusin', function (e) { if (stops.length > 1 && !at && (e.target.matches('input,textarea') || e.target.getBoundingClientRect().bottom > lay.getBoundingClientRect().bottom - 40)) to(1); });
			body.addEventListener('scroll', function () { if (stops.length > 1 && !at && body.scrollTop > 40) to(1); });
			if (kept || K.reduced()) m.put(stops[0]); else { m.put(H + 20); m.spring(stops[0]); } if (kept) K.play(inner.parentNode, [{ opacity: 0.4 }, { opacity: 1 }], 220);
			new ResizeObserver(function () { if (going || !lay.isConnected) return; if (H !== lay.clientHeight - (inside ? 60 : 36)) { size(); to(Math.min(at, stops.length - 1)); } }).observe(lay);
		} else if (lay) { K.$('.sht-scrim', lay).style.opacity = 1; K.play(K.$('.sht-scrim', lay), [{ opacity: 0 }, { opacity: 1 }], 240); K.play(box, [{ transform: grow(), opacity: 0 }, { opacity: 1, offset: 0.4 }, { transform: 'none', opacity: 1 }], 340, { easing: K.ease.sheet }); }
		shut.addEventListener('click', function () { close(); }); (lay || box).addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); } });
		box.focus({ preventScroll: true }); return me;
	}
	addEventListener('keydown', function (e) { if (e.key === 'Escape' && top) { e.preventDefault(); top.close(); } });

	var Sheet = (window.Sheet = { stand: stand, open: open, wide: function () { return K.device !== 'iphone' && WIDE.matches; }, now: function () { return top; } });
})();
