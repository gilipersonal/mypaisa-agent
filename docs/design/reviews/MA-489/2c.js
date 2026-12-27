/* 2c, a real tag: a plate on two pins, or a label on a string. */
(function () {
	'use strict';
	var D = K.data, NS = 'http://www.w3.org/2000/svg', recs = D.records, tw = K.$('.tw'), tags = [], open = null, sort = null;
	var ICON = {
		liquid: ['M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5S5 13 5 15a7 7 0 0 0 7 7'],
		marketable: ['M8 3 4 7l4 4', 'M4 7h16', 'm16 21 4-4-4-4', 'M20 17H4'],
		fixed_term: ['M8 2v4', 'M16 2v4', 'M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z', 'M3 10h18'],
		locked_in: ['M5 11h14a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2Z', 'M7 11V7a5 5 0 0 1 10 0v4'],
		illiquid: ['M5 22h14', 'M5 2h14', 'M17 22v-4.172a2 2 0 0 0-.586-1.414L12 12l-4.414 4.414A2 2 0 0 0 7 17.828V22', 'M7 2v4.172a2 2 0 0 0 .586 1.414L12 12l4.414-4.414A2 2 0 0 0 17 6.172V2']
	};
	var COUNT = ['None', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve'];
	var REST = 'A plate is fixed to the ground; a label can move. The second word says how near it is to cash.';

	function el(kind, cls, text) { var n = document.createElement(kind); if (cls) n.className = cls; if (text) n.textContent = text; return n; }
	function add(to) { for (var i = 1; i < arguments.length; i++) if (arguments[i]) to.appendChild(arguments[i]); return to; }
	function svg(box, paths, cls) {
		var s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', box); s.setAttribute('aria-hidden', 'true'); if (cls) s.setAttribute('class', cls);
		paths.forEach(function (d) { var p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); s.appendChild(p); });
		return s;
	}
	function pin(side) {
		var s = svg('0 0 10 10', [], 'twg-pin ' + side), c = document.createElementNS(NS, 'circle'), l = document.createElementNS(NS, 'path');
		c.setAttribute('cx', 5); c.setAttribute('cy', 5); c.setAttribute('r', 4); l.setAttribute('d', side === 'a' ? 'M2 8 8 2' : 'M2 2 8 8');
		s.appendChild(c); s.appendChild(l); return s;
	}
	function fittings(to, plate) { if (plate) add(to, pin('a'), pin('z')); else to.appendChild(el('span', 'twg-eye')); }
	/* a name breaks before its last bracket, never inside it */
	function named(s) { var n = el('span', 'mp-sub mp-w6'), at = s.lastIndexOf('('); if (at < 1) { n.textContent = s; return n; } return add(n, document.createTextNode(s.slice(0, at)), el('span', 'tw-nw', s.slice(at))); }
	function date(r) { return r.when.replace(/^(Until|Pays) /, ''); }
	function when(r) { return r.liquidity === 'fixed_term' ? date(r) : r.liquidity === 'locked_in' ? 'to ' + date(r) : ''; }

	/* the back: one sentence, both words, and when it would be cash */
	function sentence(r) {
		var d = date(r), age = /^\d+$/.test(d), a = r.nature === 'immovable' ? ['Immovable', ', as it is land or a building fixed to it, and '] : ['Movable', ', as it is not land or a building, and '];
		var b = {
			liquid: ['liquid', ': it is cash you can spend today.'],
			marketable: ['marketable', ': it is sold on a market, and is cash in a few days at that day\u2019s price.'],
			fixed_term: ['on a fixed term', ': it pays on ' + (d || 'a date already agreed') + ', and taking it early usually costs some of the interest.'],
			locked_in: ['locked in', ': it cannot be cash before ' + (d ? (age ? 'age ' : '') + d : 'a set date or age') + '.'],
			illiquid: ['illiquid', ': it has no date and has to be sold, which can take months.']
		}[r.liquidity];
		return a.concat(b);
	}

	/* one tag; `word` alone makes the key's own plate or label */
	function tag(o) {
		var plate = o.nature === 'immovable', t = { r: o.r, plate: plate, big: o.big, seen: false }, n = el('span', 'twg ' + (plate ? 'plate' : 'label') + (o.big ? ' big' : ''));
		var b = el('button', 'twg-b'), sw = el('span', 'twg-sw twg-front'), face = el('span', 'twg-face'), inn = el('span', 'twg-in');
		b.type = 'button'; t.node = n; t.b = b; t.sw = sw;
		inn.appendChild(el('span', '', D.nature[o.nature].word));
		if (o.r) {
			var q = el('span', 'twg-liq'), w = when(o.r);
			add(q, svg('0 0 24 24', ICON[o.r.liquidity]), el('span', '', D.liquidity[o.r.liquidity].word), w ? el('span', 'twg-when', w) : null);
			add(inn, el('span', 'twg-rule'), q);
			b.setAttribute('aria-expanded', 'false');
			b.setAttribute('aria-label', D.nature[o.nature].word + ', ' + D.liquidity[o.r.liquidity].word.toLowerCase() + (w ? ', ' + o.r.when.charAt(0).toLowerCase() + o.r.when.slice(1) : '') + '. What this means for ' + o.r.name);
		} else inn.appendChild(el('span', 'tw-n', String(o.count)));
		add(face, inn); add(sw, face); fittings(sw, plate); add(b, sw); add(n, b);
		if (o.r) {
			var back = el('span', 'twg-back'), f2 = el('span', 'twg-face'), i2 = el('span', 'twg-in'), s = sentence(o.r);
			add(i2, el('b', '', s[0]), document.createTextNode(s[1]), el('b', '', s[2]), document.createTextNode(s[3]));
			add(f2, i2); add(back, f2); fittings(back, plate); back.setAttribute('aria-hidden', 'true');
			t.back = back; t.say = s.join(''); add(n, back);
			b.addEventListener('click', function () { turn(t); });
			back.addEventListener('click', function () { turn(t); b.focus({ preventScroll: true }); });
		}
		if (!plate) n.appendChild(svg('0 0 28 20', ['M26 14C19 13.5 11 11 5.5 7.5 2 5 1.6 2 4.2 1.8 7.4 1.6 11 4.5 15 8.2 19 11.8 22.5 13.6 26 14'], 'twg-str'));
		tags.push(t); return t;
	}

	/* a label swings once from its eyelet; its far end travels about 9 px whatever its length */
	function swing(t, delay, far) {
		if (t.plate || t === open) return;
		var a = Math.min(5, (far || 9) / t.sw.offsetWidth * 57.3);
		return K.play(t.sw, [{ rotate: '0deg', easing: 'cubic-bezier(0.33, 0, 0.3, 1)' }, { rotate: a + 'deg', offset: 0.26, easing: 'cubic-bezier(0.45, 0, 0.4, 1)' }, { rotate: -a * 0.42 + 'deg', offset: 0.55, easing: 'cubic-bezier(0.45, 0, 0.4, 1)' }, { rotate: a * 0.14 + 'deg', offset: 0.8, easing: 'cubic-bezier(0.45, 0, 0.5, 1)' }, { rotate: '0deg' }], 560, { delay: delay || 0, easing: 'linear' });
	}
	/* a plate holds; each pin takes a quarter turn, as if tried with a screwdriver */
	function pins(at, delay) { K.$$('.twg-pin', at).forEach(function (p, i) { K.play(p, [{ rotate: '-90deg' }, { rotate: '0deg' }], 320, { delay: (delay || 0) + i * 40 }); }); }

	function shut(t) { open = null; t.node.classList.remove('on'); t.b.setAttribute('aria-expanded', 'false'); K.$('#tw-live').textContent = ''; }
	function turn(t) {
		K.stop();
		var was = open; if (was) { shut(was); if (was === t) { home(t); return; } home(was); }
		open = t; t.node.classList.add('on'); t.b.setAttribute('aria-expanded', 'true'); K.$('#tw-live').textContent = t.say;
		t.back.style.setProperty('--up', '0px');
		var over = t.back.getBoundingClientRect().bottom - tw.getBoundingClientRect().bottom - 20;
		if (over > 0) t.back.style.setProperty('--up', Math.ceil(over) + 'px');
		if (t.plate) {
			var h = t.sw.offsetHeight, up = Math.max(0, over);
			K.play(t.back, [{ clipPath: 'inset(' + up + 'px 0 ' + (t.back.offsetHeight - h - up) + 'px 0 round 5px)' }, { clipPath: 'inset(-1px -1px -1px -1px round 5px)' }], 300);
			pins(t.back);
		} else {
			K.play(t.sw, [{ visibility: 'visible', transform: 'perspective(700px) rotateX(0deg)' }, { visibility: 'visible', transform: 'perspective(700px) rotateX(-88deg)' }], 110, { easing: 'cubic-bezier(0.4, 0, 1, 1)' });
			K.play(t.back, [{ opacity: 0, transform: 'perspective(700px) rotateX(82deg)' }, { opacity: 1, offset: 0.02 }, { opacity: 1, transform: 'none' }], 240, { delay: 105 });
		}
	}
	/* back to its front */
	function home(t) {
		if (t.plate) {
			var h = t.sw.offsetHeight, up = parseFloat(t.back.style.getPropertyValue('--up')) || 0;
			K.play(t.back, [{ visibility: 'visible', clipPath: 'inset(0 0 0 0 round 5px)' }, { visibility: 'visible', clipPath: 'inset(' + up + 'px 0 ' + (t.back.offsetHeight - h - up) + 'px 0 round 5px)' }], 200);
			pins(t.sw, 60);
		} else {
			K.play(t.back, [{ visibility: 'visible', transform: 'perspective(700px) rotateX(0deg)' }, { visibility: 'visible', transform: 'perspective(700px) rotateX(82deg)' }], 110, { easing: 'cubic-bezier(0.4, 0, 1, 1)' });
			K.play(t.sw, [{ opacity: 0, transform: 'perspective(700px) rotateX(-88deg)' }, { opacity: 1, offset: 0.02 }, { opacity: 1, transform: 'none' }], 180, { delay: 105 }).then(function () { if (open !== t) swing(t, 0, 5); });
		}
	}

	/* the key sorts: press a word and its tags answer */
	var keys = [];
	function say() {
		var p = K.$('#tw-say'); p.textContent = ''; p.classList.toggle('of-liq', !!sort && sort.of === 'liquidity');
		if (!sort) { p.textContent = REST; return; }
		var n = recs.filter(fits).length, w = sort.of === 'nature' ? D.nature[sort.id] : D.liquidity[sort.id];
		var is = (n === 1 ? ' is ' : ' are ') + (sort.id === 'fixed_term' ? 'on a ' : '') + w.word.toLowerCase() + '.';
		add(p, el('b', '', (COUNT[n] || String(n)) + ' of the ' + (COUNT[recs.length] || String(recs.length)).toLowerCase() + is), el('span', 'm', ' ' + w.means.replace(/'/g, '\u2019')));
	}
	function fits(r) { return r[sort.of] === sort.id; }
	/* one that is off the screen answers when it comes into view */
	function answer(t, now, i) { K.seen(t.node, function () { if (sort !== now) return; if (t.plate) pins(t.sw, i * 28); else swing(t, i % 6 * 28); }); }
	function pick(k) {
		K.stop(); if (open) shut(open);
		sort = k && !(sort && sort.of === k.of && sort.id === k.id) ? k : null;
		tw.classList.toggle('sort', !!sort);
		keys.forEach(function (x) { x.b.setAttribute('aria-pressed', String(!!sort && sort.of === x.k.of && sort.id === x.k.id)); });
		var i = 0;
		tags.forEach(function (t) {
			if (!t.row) return;
			var on = !!sort && fits(t.r); t.row.classList.toggle('fwd', on);
			if (on) answer(t, sort, i++);
		});
		if (k && k.t) { if (k.t.plate) pins(k.t.sw); else swing(k.t); }
		say();
	}

	/* the page, from the records */
	var f = recs[0];
	K.$('#tw-who').textContent = f.kind + ' \u00b7 ' + f.note; K.$('#tw-t').textContent = f.name; K.$('#tw-fig').textContent = f.fig;
	K.$('#tw-alt').textContent = [f.alt, f.when].filter(Boolean).join(' \u00b7 ');
	K.$('#tw-big').appendChild(tag({ nature: f.nature, r: f, big: true }).node);
	Object.keys(D.nature).forEach(function (id) {
		var k = { of: 'nature', id: id }, t = tag({ nature: id, count: recs.filter(function (r) { return r.nature === id; }).length });
		k.t = t; keys.push({ k: k, b: t.b }); t.b.setAttribute('aria-pressed', 'false'); t.b.addEventListener('click', function () { pick(k); }); K.$('#tw-nat').appendChild(t.node);
	});
	Object.keys(D.liquidity).forEach(function (id) {
		var k = { of: 'liquidity', id: id }, b = el('button', 'tw-l'), face = el('span', 'tw-li'), L = D.liquidity[id]; b.type = 'button'; b.setAttribute('aria-pressed', 'false');
		add(face, svg('0 0 24 24', ICON[id]), el('span', '', L.word), el('span', 'tw-n', String(recs.filter(function (r) { return r.liquidity === id; }).length)), el('span', 'far', L.means.replace(/'/g, '\u2019'))); b.appendChild(face);
		keys.push({ k: k, b: b }); b.addEventListener('click', function () { pick(k); }); K.$('#tw-liq').appendChild(b);
	});
	var last = '', rows;
	recs.forEach(function (r, i) {
		if (r.kind !== last) {
			last = r.kind; var kind = el('div', 'tw-kind'), h = el('h3', 'tw-kn', r.kind); h.id = 'tw-k' + i; rows = el('ul', 'tw-rows'); rows.setAttribute('aria-labelledby', h.id);
			K.$('#tw-list').appendChild(add(kind, h, rows));
		}
		var li = el('li', 'tw-r'), t = tag({ nature: r.nature, r: r }); t.row = li;
		add(li, add(el('div', 'tw-id'), named(r.name), el('span', 'mp-foot mp-ink2', r.note)), add(el('div', 'tw-am'), el('span', 'mp-sub mp-w6', r.fig), r.alt ? el('span', 'mp-foot mp-ink2', r.alt) : null), add(el('div', 'tw-tag'), t.node));
		rows.appendChild(li);
	});
	say();

	document.addEventListener('keydown', function (e) {
		if (e.key !== 'Escape') return;
		if (open) { var t = open; turn(t); t.b.focus({ preventScroll: true }); } else if (sort) pick(null);
	});
	document.addEventListener('click', function (e) { if (open && !open.node.contains(e.target)) turn(open); }, true);

	/* arrival: each label comes to rest once, when it is first seen; the plates are simply there */
	function arrive() { var i = 0; tags.forEach(function (t) { if (t.r && !t.plate) { t.seen = false; K.seen(t.node, function () { if (t.seen) return; t.seen = true; swing(t, 120 + (i++ % 10) * 26); }); } }); }
	function calm() { document.documentElement.classList.toggle('tw-calm', K.reduced()); }
	addEventListener('hashchange', calm); calm();
	K.onPlay(function () { if (open) shut(open); if (sort) pick(null); arrive(); });
	arrive();
})();
