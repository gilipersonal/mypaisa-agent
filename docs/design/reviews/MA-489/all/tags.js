/* MA-491, 2a "States of matter", as the app keeps it: the seven drawings, their movements, a record's two tags, and what a tag
   means. A record's own page asks for TAGS.chip(); the Assets page (list.js) uses the same drawings and the same pop-up.
   The drawings and MOVE are 2a.js's own; only their class is new, since a record's page has a .v already. Every part rests where it belongs, so K.stop() is safe. */
(function () {
	'use strict';
	var NS = 'http://www.w3.org/2000/svg', S = K.ease.smooth, SPRING = K.ease.spring, desk = K.device === 'desk';
	var W = JSON.parse(document.getElementById('data').textContent).words;
	function info(k) { return W.nature[k] || W.liquidity[k]; }
	function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
	function add(at) { for (var i = 1; i < arguments.length; i++) if (arguments[i]) at.appendChild(arguments[i]); return at; }

	/* ---- the seven drawings: [tag, class, attributes], on a 24 grid, one colour; `s` is a line, `f` a solid ---- */
	var BODY = 'M4.5 7.5V18a3 3 0 0 0 3 3h9a3 3 0 0 0 3-3V7.5';
	var DRAW = {
		liquid: [['rect', 'f water', { x: -8, y: 12.5, width: 40, height: 24 }, 'tg-in'], ['path', 's', { d: BODY }]],
		marketable: [['rect', 'f water', { x: -8, y: 10.5, width: 32, height: 24 }, 'tg-tap'], ['path', 's', { d: 'M2 4.5V18a3 3 0 0 0 3 3h5a3 3 0 0 0 3-3V4.5' }], ['path', 's', { d: 'M13 12h7v2.2M16.8 12V8.6M14.8 8.6h4' }], ['path', 'f drop', { d: 'M20 16.8c1.3 1.5 2 2.4 2 3.3a2 2 0 0 1-4 0c0-.9.7-1.8 2-3.3z' }]],
		fixed_term: [['path', 's', { d: BODY }], ['rect', 'f leaf', { x: 8.4, y: 11, width: 7.2, height: 6.4, rx: 1 }], ['rect', 'f lid', { x: 2.4, y: 3.6, width: 19.2, height: 4.4, rx: 1.3 }]],
		locked_in: [['path', 's clasp', { d: 'M8 10V6.6a4 4 0 0 1 8 0V10' }], ['path', 's', { d: 'M4.5 10h15v8a3 3 0 0 1-3 3h-9a3 3 0 0 1-3-3z' }], ['path', 's ice', { d: 'M12 12.6v5.8M9.5 14.05l5 2.9M14.5 14.05l-5 2.9' }]],
		illiquid: [['g', 'stone', {}, null, [['path', 'f', { d: 'M5.4 20 5 11.4 8.2 5.6l5.2-2.4 5 4.6.6 12.2z' }], ['path', 'cut', { d: 'M8.2 5.6l3.2 5.2 7-3M11.4 10.8 10.6 20' }]]], ['path', 's', { d: BODY.replace(/7\.5/g, '10.5') }]],
		immovable: [['g', 'house', {}, null, [['path', 's', { d: 'M5.5 16V4a1 1 0 0 1 1-1h11a1 1 0 0 1 1 1v12' }], ['path', 's', { d: 'M10 7.2h.01M14 7.2h.01M10 11.4h.01M14 11.4h.01' }]]], ['path', 's', { d: 'M1.8 16h20.4' }], ['path', 's', { d: 'M7 19l-2 2.6M13 19l-2 2.6M19 19l-2 2.6' }]],
		movable: [['path', 's', { d: 'M2 20.4h20' }], ['path', 's dash1', { d: 'M1.8 9.5h3.6' }], ['path', 's dash2', { d: 'M3 14.4h2.4' }], ['g', 'box', {}, null, [['rect', 's', { x: 9, y: 6.4, width: 11.5, height: 14, rx: 1.5 }], ['path', 's', { d: 'M14.75 6.4v4' }]]]]
	};
	function shape(d) {
		var n = document.createElementNS(NS, d[0]); n.setAttribute('class', d[1].split(' ').map(function (c) { return 'tgv-' + c; }).join(' '));
		Object.keys(d[2]).forEach(function (a) { n.setAttribute(a, d[2][a]); });
		(d[4] || []).forEach(function (x) { n.appendChild(shape(x)); });
		if (!d[3]) return n;
		var g = document.createElementNS(NS, 'g'); g.setAttribute('clip-path', 'url(#' + d[3] + ')'); g.appendChild(n); return g;
	}
	function draw(k, cls) {
		var s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'tgv ' + (cls || '')); s.setAttribute('aria-hidden', 'true'); s.dataset.k = k;
		DRAW[k].forEach(function (d) { s.appendChild(shape(d)); }); return s;
	}

	/* ---- each drawing's moment; `d` a delay, `hard` when a finger asked for it ---- */
	function P(s, part, keys, ms, d, ease) { return K.play(K.$('.tgv-' + part, s), keys, ms, { delay: d || 0, easing: ease || S }); }
	function T(v, at, ease) { var k = { transform: v }; if (at != null) k.offset = at; if (ease) k.easing = ease; return k; }
	var IO = 'cubic-bezier(0.45, 0, 0.55, 1)', FALL = 'cubic-bezier(0.55, 0, 0.9, 0.5)';
	var MOVE = {
		/* water is tipped, and finds its level */
		liquid: function (s, d, hard) { var a = hard ? 19 : 13; P(s, 'water', [T('rotate(' + -a + 'deg)', 0, IO), T('rotate(' + a * 0.55 + 'deg)', 0.34, IO), T('rotate(' + -a * 0.26 + 'deg)', 0.62, IO), T('rotate(' + a * 0.09 + 'deg)', 0.83, IO), T('rotate(0deg)', 1)], hard ? 880 : 640, d, 'linear'); },
		/* a drop runs out, the level sinks to where it is, the next one forms */
		marketable: function (s, d, hard) {
			if (hard) P(s, 'drop', [T('translateY(0) scale(1)', 0, FALL), T('translateY(9px) scale(1)', 0.32), T('translateY(-3px) scale(0)', 0.33, S), T('translateY(-1.6px) scale(0.8)', 0.7, FALL), T('translateY(0) scale(1)', 1)], 820, d, 'linear');
			else P(s, 'drop', [T('translateY(-3px) scale(0)', 0, S), T('translateY(-1.6px) scale(0.8)', 0.55, FALL), T('translateY(0) scale(1)', 1)], 560, d, 'linear');
			P(s, 'water', [{ transform: 'translateY(-2.8px)' }, { transform: 'none' }], hard ? 760 : 560, d);
		},
		/* the lid comes down and seats, then its date turns over */
		fixed_term: function (s, d, hard) {
			P(s, 'lid', [T('translateY(-' + (hard ? 3.4 : 3) + 'px) rotate(-9deg)', 0, FALL), T('translateY(0.7px) rotate(0deg)', 0.55, S), T('none', 1)], hard ? 420 : 340, d, 'linear');
			P(s, 'leaf', [T('scaleY(0)', 0), T('scaleY(1)', 1)], 300, d + (hard ? 260 : 200), SPRING);
		},
		/* the ice takes hold, the clasp snaps to; pulled, it gives nothing */
		locked_in: function (s, d, hard) {
			if (hard) P(s, 'clasp', [T('none', 0, S), T('translateY(-2.2px)', 0.2, FALL), T('none', 0.4, S), T('translateY(-1.5px)', 0.58, FALL), T('none', 0.78), T('none', 1)], 640, d, 'linear');
			else P(s, 'clasp', [T('translateY(-2.6px)', 0, FALL), T('translateY(0.5px)', 0.6, S), T('none', 1)], 360, d, 'linear');
			P(s, 'ice', [{ transform: 'scale(0) rotate(-60deg)' }, { transform: 'none' }], 460, d + (hard ? 120 : 100));
		},
		/* a stone comes to rest; pushed, it tips and falls back */
		illiquid: function (s, d, hard) {
			if (hard) P(s, 'stone', [T('none', 0, S), T('rotate(5deg)', 0.34, FALL), T('rotate(-1.4deg)', 0.62, S), T('none', 1)], 620, d, 'linear');
			else P(s, 'stone', [T('translateY(-3.2px) rotate(4deg)', 0, FALL), T('translateY(0.4px)', 0.6, S), T('none', 1)], 380, d, 'linear');
		},
		/* leaned on, the building gives a little and stands up again; its footing never moves */
		immovable: function (s, d, hard) {
			if (hard) P(s, 'house', [T('none', 0, S), T('skewX(-7deg)', 0.26, FALL), T('skewX(1.8deg)', 0.56, S), T('none', 1)], 560, d, 'linear');
			else P(s, 'house', [T('translateY(-1.6px)', 0, FALL), T('translateY(0.3px)', 0.6, S), T('none', 1)], 340, d, 'linear');
		},
		movable: function (s, d, hard) {
			P(s, 'box', [{ transform: 'translateX(-' + (hard ? 8 : 5) + 'px)' }, { transform: 'none' }], hard ? 620 : 460, d, SPRING);
			['dash1', 'dash2'].forEach(function (c, i) { P(s, c, [{ transform: 'scaleX(0)' }, { transform: 'none' }], 300, d + 140 + i * 60); });
		}
	};
	function move(svg, d, hard) { if (svg) MOVE[svg.dataset.k](svg, d || 0, hard); }

	/* the two shapes the water is cut to, once for the page */
	(function () {
		var s = document.createElementNS(NS, 'svg'), d = document.createElementNS(NS, 'defs'); s.setAttribute('width', 0); s.setAttribute('height', 0); s.setAttribute('aria-hidden', 'true'); s.style.position = 'absolute';
		[['tg-in', 'M4.5 0V18a3 3 0 0 0 3 3h9a3 3 0 0 0 3-3V0z'], ['tg-tap', 'M2 0V18a3 3 0 0 0 3 3h5a3 3 0 0 0 3-3V0z']].forEach(function (c) {
			var p = document.createElementNS(NS, 'clipPath'), q = document.createElementNS(NS, 'path'); p.id = c[0]; q.setAttribute('d', c[1]); p.appendChild(q); d.appendChild(p);
		});
		s.appendChild(d); document.body.appendChild(s);
	})();

	/* ---- what a tag means: a pop-up by the tag on a laptop, a sheet from the bottom on a phone ----
	   parts: [{k, name, dated, foot, act: [words, go]}], one for each thing the tag says */
	var open = null;
	function pop(b, parts) {
		K.stop(); shut(true);
		var lay = el('div', 'tg-over' + (desk ? '' : ' as-sheet')), box = el('div', 'tg-pop'), arts = [];
		box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', parts.map(function (p) { return info(p.k).word; }).join(' and ')); box.tabIndex = -1; if (!desk) box.setAttribute('aria-modal', 'true');
		if (!desk) add(box, el('span', 'mp-grabber tg-grab'));
		parts.forEach(function (p, i) {
			var part = el('section', 'tg-part' + (info(p.k).side === 'liquid' ? ' is-liquid' : '')), art = draw(p.k, 'tgv-l'), top = el('div', 'tg-top'); arts.push(art);
			add(top, art, add(el('div', 'tg-ph'), el('h3', 'mp-hl', info(p.k).word), p.name ? el('span', 'mp-foot mp-ink2', p.name) : null));
			if (!i) add(top, close());
			add(part, top, el('p', 'mp-sub', info(p.k).means)); if (p.dated) add(part, el('p', 'mp-sub mp-w6', p.dated));
			if (p.foot) add(part, el('p', 'mp-foot mp-ink2', p.foot));
			if (p.act) { var go = el('button', 'mp-btn mp-btn-tinted mp-btn-small', p.act[0]); go.type = 'button'; go.addEventListener('click', function () { shut(true); K.stop(); p.act[1](); }); add(part, go); }
			add(box, part);
		});
		if (!desk) { var sc = el('div', 'tg-scrim'); sc.addEventListener('click', function () { shut(); }); add(lay, sc); }
		add(lay, box); document.body.appendChild(lay); b.setAttribute('aria-expanded', 'true'); open = { tag: b, node: lay, box: box };
		if (desk) {
			var a = b.getBoundingClientRect(), p = box.getBoundingClientRect(), under = a.bottom + 2 + p.height < innerHeight - 8;
			box.style.left = Math.max(12, Math.min(a.left - 12, innerWidth - p.width - 12)) + 'px'; box.style.top = (under ? a.bottom + 2 : Math.max(8, a.top - p.height - 2)) + 'px';
			box.style.transformOrigin = '28px ' + (under ? '0' : '100%'); K.play(box, [T('translateY(' + (under ? -6 : 6) + 'px) scale(0.95)'), T('none')], 260);
		} else { K.play(sc, [{ opacity: 0 }, { opacity: 1 }], 200, { easing: 'linear' }); K.play(box, [T('translateY(105%)'), T('none')], 380, { easing: K.ease.sheet }); drag(box); }
		box.focus({ preventScroll: true });
		K.$$('svg.tgv', b).forEach(function (s, i) { move(s, 90 * i, true); }); arts.forEach(function (s, i) { move(s, (desk ? 90 : 240) + 160 * i, true); });
	}
	function close() {
		var x = el('button', 'tg-x'), s = document.createElementNS(NS, 'svg'); x.type = 'button'; x.setAttribute('aria-label', 'Close'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'tgv'); s.setAttribute('aria-hidden', 'true');
		s.appendChild(shape(['path', 's', { d: 'M18 6 6 18M6 6l12 12' }])); x.appendChild(s); x.addEventListener('click', function () { shut(); }); return x;
	}
	function shut(quiet) {
		if (!open) return; var o = open; open = null; o.tag.setAttribute('aria-expanded', 'false');
		if (o.node.contains(document.activeElement) || document.activeElement === document.body) o.tag.focus({ preventScroll: true });
		if (quiet || desk || K.reduced()) { o.node.remove(); return; }
		K.stop(); o.node.inert = true; o.node.classList.add('k-over', 'tg-leave');
		K.play(o.box, [T(getComputedStyle(o.box).transform), T('translateY(105%)')], 240, { easing: 'cubic-bezier(0.4, 0, 0.8, 0.5)', fill: 'both' }).then(function () { o.node.remove(); });
		K.play(K.$('.tg-scrim', o.node), [{ opacity: 1 }, { opacity: 0 }], 220, { easing: 'linear', fill: 'both' });
	}
	/* the sheet follows a finger, and closes when let go low enough */
	function drag(box) {
		var y0 = null, dy = 0;
		box.addEventListener('pointerdown', function (e) { if (e.target.closest('button')) return; y0 = e.clientY; dy = 0; box.setPointerCapture(e.pointerId); });
		box.addEventListener('pointermove', function (e) { if (y0 == null) return; dy = Math.max(0, e.clientY - y0); box.style.transform = 'translateY(' + dy + 'px)'; });
		function up() { if (y0 == null) return; y0 = null; if (dy > 70) { shut(); return; } box.style.transform = ''; if (dy) K.play(box, [T('translateY(' + dy + 'px)'), T('none')], 220); }
		box.addEventListener('pointerup', up); box.addEventListener('pointercancel', up);
	}
	/* before the page's own keys, so Escape closes this and nothing else */
	document.addEventListener('keydown', function (e) {
		if (!open) return;
		if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); shut(); return; }
		if (e.key !== 'Tab') return;
		var f = K.$$('button', open.box), at = f.indexOf(document.activeElement), to = e.shiftKey ? (at <= 0 ? f.length - 1 : at - 1) : (at + 1) % f.length; e.preventDefault(); f[to].focus();
	}, true);
	document.addEventListener('pointerdown', function (e) { if (desk && open && !open.node.contains(e.target) && !open.tag.contains(e.target)) shut(true); });
	document.addEventListener('scroll', function (e) { if (desk && open && !open.node.contains(e.target)) shut(true); }, { passive: true, capture: true });
	addEventListener('resize', function () { if (desk) shut(true); });
	/* a press on the tag it belongs to closes it again */
	function press(b, parts) { if (open && open.tag === b) shut(); else pop(b, parts()); }

	/* ---- a record's two tags, in its head ---- */
	var now = {}, here = [];
	function short(when) { return String(when).replace(/^(Mon|Tue|Wed|Thu|Fri|Sat|Sun) /, ''); }
	/* the words after the tag's own: a deposit's day, a lock's day or age, and what made an old deposit cash */
	function dated(k, when) { return !when ? '' : k === 'fixed_term' ? short(when) : k === 'locked_in' ? 'until ' + short(when) : k === 'liquid' ? when : ''; }
	function sentence(k, when) {
		if (k === 'fixed_term') return when ? 'Pays on ' + when + '.' : '';
		if (k === 'locked_in') return !when ? 'No date is on record.' : /^\d+$/.test(when) ? 'Opens at ' + when + '.' : 'Not before ' + when + '.';
		return k === 'liquid' && when === 'matured' ? 'It matured, so it is cash now.' : '';
	}
	function chip(tags, which) {
		var k = tags[which], when = which === 'liquidity' ? tags.when : '', b = el('button', 'tg-chip' + (info(k).side === 'liquid' ? ' is-liquid' : '')), d = dated(k, when), first = !now[which];
		b.type = 'button'; b.dataset.tag = which; b.dataset.k = k; b.setAttribute('aria-expanded', 'false'); b.setAttribute('aria-haspopup', 'dialog');
		var pill = add(el('span', 'tg-pill'), draw(k), el('span', 'tg-w', info(k).word)); if (d) add(pill, el('span', 'tg-d', d));
		add(b, pill, el('span', 'sr-only', '. What it means'));
		b.addEventListener('click', function () { press(b, function () { return [{ k: k, dated: sentence(k, when), foot: W.liquidity[k] && info(k).app_total !== info(k).word ? 'On Assets it is part of \u201c' + info(k).app_total + '\u201d.' : '' }]; }); });
		if (open && open.tag === now[which]) shut(true);
		now[which] = b; here = [now.nature, now.liquidity].filter(Boolean);
		if (first) requestAnimationFrame(function () { move(K.$('svg', b), which === 'nature' ? 260 : 380); });
		return b;
	}
	K.onPlay(function () { shut(true); here.forEach(function (b, i) { move(K.$('svg', b), 260 + 120 * i); }); });

	window.TAGS = { chip: chip, draw: draw, move: move, info: info, words: W, press: press, shut: shut };
})();
