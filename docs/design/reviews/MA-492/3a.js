/* MA-492 · 3a, Lit figures. Every change on Home and Assets becomes a solid badge with a bold arrow. All figures come
   from K.data; two may be added up or taken from each other, nothing else. */
(function () {
	'use strict';
	var $ = K.$, $$ = K.$$, home = K.page === 'home', desk = K.device === 'desk';
	var hidden = false, badges = [], open = null, SVG = 'http://www.w3.org/2000/svg';
	function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
	function sv(tag, at) { var n = document.createElementNS(SVG, tag); Object.keys(at).forEach(function (k) { n.setAttribute(k, at[k]); }); return n; }
	function num(f) { return Number(f.amount); }
	function pct(p) { p = Math.abs(p) * 100; return (p >= 1 || p === 0 ? String(Math.round(p)) : Math.max(0.1, p).toFixed(1)) + '%'; }
	function short(n) { return n >= 1000 ? '\u00a3' + (n / 1000).toFixed(1) + 'k' : K.pounds(n); }
	/* the scale, in one place: under 10% small, 10% to 50% medium, 50% and over large */
	function grade(p) { p = Math.abs(p); return p >= 0.5 ? 'l' : p >= 0.1 ? 'm' : 's'; }

	/* ---- Hide amounts: every amount on the page goes behind its mask, its own words kept to come back to ---- */
	var raw = new WeakMap(), said = new WeakMap(), AMT = /([\u00a3\u20b9$\u20ac])\s?\d[\d,.]*(?:\s?(?:Cr|bn|k|m|L)\b)?/g;
	function veil(t) { return t.indexOf(' = ') >= 0 ? t : t.replace(AMT, '$1\u2022\u2022\u2022\u2022'); }
	function put(node, text) { var t = node.nodeType === 3 ? node : node.firstChild; if (!t) { t = document.createTextNode(''); node.appendChild(t); } raw.set(t, text); t.data = hidden ? veil(text) : text; }
	function name(node, key, text) { var m = said.get(node) || {}; m[key] = text; said.set(node, m); node.setAttribute(key, hidden ? veil(text) : text); }
	function mask(to, part) {
		if (!part) { K.stop(); shut(); } hidden = to;
		var w = document.createTreeWalker(part || document.body, NodeFilter.SHOW_TEXT), all = [];
		while (w.nextNode()) if (!w.currentNode.parentElement.closest('script,template,style,.vcoin,.rf-w')) all.push(w.currentNode);
		all.forEach(function (t) { if (to) { raw.set(t, t.data); t.data = veil(t.data); } else if (raw.has(t)) t.data = raw.get(t); });
		/* a kind opened while hidden named its rows as they were drawn */
		if (!part) $$('[aria-label],[aria-valuetext]').forEach(function (n) { ['aria-label', 'aria-valuetext'].forEach(function (k) {
			var v = n.getAttribute(k); if (v == null) return;
			if (to) { name(n, k, v); } else { var m = said.get(n); if (m && m[k] != null) n.setAttribute(k, m[k]); }
		}); });
		badges.forEach(function (b) { draw(b, b.is); });
	}
	/* a figure moves to its new amount; behind the mask it is simply there */
	function roll(node, from, to, ms) { if (hidden || from === to || ms === 0) return put(node, K.pounds(to)); K.roll(node, from, to, K.pounds, ms || 560); }

	/* ---- one badge ----
	   {dir, means, grade, text or amount, pct, words, note, at, still} */
	function arrow() {
		var s = sv('svg', { viewBox: '4 2.6 16 18.8', 'aria-hidden': 'true', class: 'rf-ar' });
		['M12 19.8V4.6', 'M12 4.6 5.6 11', 'M12 4.6 18.4 11'].forEach(function (d) { s.appendChild(sv('path', { d: d, pathLength: '1' })); });
		return s;
	}
	function badge(d) {
		var w = el('span', 'rf-w'), b = el(d.still ? 'span' : 'button', 'rf-b' + (d.still ? ' rf-still' : '')), r = el('span', 'rf');
		r.appendChild(arrow()); r.appendChild(el('span', 'rf-f', '')); r.appendChild(el('span', 'rf-t', ''));
		b.appendChild(r); w.appendChild(b);
		if (!d.still) {
			b.type = 'button'; b.setAttribute('aria-expanded', 'false');
			var n = el('span', 'rf-n'); n.setAttribute('role', 'status'); w.appendChild(n);
			b.addEventListener('click', function (e) { e.stopPropagation(); e.preventDefault(); if (open === w) shut(); else show(w); });
		}
		badges.push(w); draw(w, d); return w;
	}
	function drop(w) { if (open === w) shut(); badges = badges.filter(function (x) { return x !== w; }); w.remove(); }
	function draw(w, d) {
		w.is = d; w.dataset.dir = d.dir; w.dataset.means = d.means || 'good'; w.dataset.grade = d.grade; w.dataset.at = d.at || 'row';
		var r = $('.rf:not(.rf-under):not(.rf-old)', w), full = d.text || K.pounds(d.amount);
		$('.rf-f', r).textContent = hidden ? d.pct : full;
		$('.rf-t', r).textContent = d.words || '';
		var b = $('.rf-b', w);
		if (!d.still) b.setAttribute('aria-label', (d.dir === 'up' ? 'Up ' : 'Down ') + (hidden ? d.pct : full) + (d.words ? ' ' + d.words : '') + '. What it is measured against');
		if (open === w) put($('.rf-n', w), d.note);
	}
	/* arriving: the arrow draws itself the way it went, and the colour fills from the side it came from */
	function light(w, wait, ms) {
		if (!w || K.reduced() || !w.isConnected) return;
		ms = ms || 420;
		var r = $('.rf:not(.rf-under):not(.rf-old)', w), up = w.is.dir === 'up';
		$$('.rf-under', w).forEach(function (n) { n.remove(); });
		var u = r.cloneNode(true); u.classList.add('rf-under'); u.setAttribute('aria-hidden', 'true'); r.before(u);
		K.play(r, [{ clipPath: up ? 'inset(100% 0 0 0)' : 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0 0)' }], ms, { delay: wait || 0, easing: 'cubic-bezier(0.5, 0, 0.2, 1)' }).then(function () { u.remove(); });
		[u, r].forEach(function (x) { $$('path', x).forEach(function (p, i) {
			K.play(p, [{ strokeDasharray: '1 2', strokeDashoffset: '1', opacity: 0 }, { opacity: 1, offset: 0.05 }, { opacity: 1, strokeDasharray: '1 2', strokeDashoffset: '0' }], ms * (i ? 0.45 : 0.55), { delay: (wait || 0) + (i ? ms * 0.5 : 0), easing: i ? K.ease.smooth : 'cubic-bezier(0.4, 0, 0.6, 1)' });
		}); });
	}
	/* a badge takes a new change: the figure rolls, a larger or smaller move grows or shrinks it, and if the way it
	   went turned, the arrow turns over and the new colour wipes across from that side */
	function change(w, d, how) {
		var was = w.is, r = $('.rf:not(.rf-under):not(.rf-old)', w), calm = how === 'now' || K.reduced();
		if (calm) { draw(w, d); return; }
		var turned = was.dir !== d.dir || was.means !== d.means, tall = parseFloat(getComputedStyle(r).fontSize), old;
		if (turned) { old = r.cloneNode(true); old.classList.add('rf-old'); old.dataset.dir = was.dir; old.style.setProperty('background-color', getComputedStyle(r).backgroundColor); old.style.setProperty('color', getComputedStyle(r).color); old.setAttribute('aria-hidden', 'true'); }
		draw(w, d);
		if (!turned && !hidden && was.amount != null && d.amount != null && !d.text) K.roll($('.rf-f', r), was.amount, d.amount, K.pounds, 560);
		var now = parseFloat(getComputedStyle(r).fontSize);
		if (turned) {
			r.before(old);
			K.play(r, [{ clipPath: d.dir === 'up' ? 'inset(100% 0 0 0)' : 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0 0)' }], 340).then(function () { old.remove(); });
			K.play($('.rf-ar', r), [{ transform: 'rotate(' + (was.dir === 'up' ? 0 : 180) + 'deg)' }, { transform: 'rotate(' + (was.dir === 'up' ? 180 : 360) + 'deg)' }], 420, { easing: K.ease.spring });
		} else if (Math.abs(tall - now) > 0.5) K.play(r, [{ transformOrigin: '0 50%', transform: 'scale(' + tall / now + ')' }, { transformOrigin: '0 50%', transform: 'none' }], 380, { easing: K.ease.spring });
	}

	/* pressed, a badge opens into a few words: what it is measured against */
	function show(w) {
		shut(); open = w; var n = $('.rf-n', w), b = $('.rf-b', w), scr = K.scroller ? K.scroller.getBoundingClientRect() : { right: innerWidth, left: 0, bottom: innerHeight };
		var card = (w.closest('section') || document.body).getBoundingClientRect(), at = $('.rf', w).getBoundingClientRect();
		var right = Math.min(scr.right, card.right) - 10, left = Math.max(scr.left, card.left) + 10, floor = Math.min(innerHeight - (desk ? 0 : 104), card.bottom) - 4;
		put(n, w.is.note);
		n.style.setProperty('--room', Math.min(250, Math.max(right - at.left, at.right - left)) + 'px');
		w.classList.add('open'); b.setAttribute('aria-expanded', 'true');
		w.classList.toggle('end', at.left + n.offsetWidth > right);
		w.classList.toggle('over', at.bottom + n.offsetHeight > floor && at.top - n.offsetHeight > 0);
		var over = w.classList.contains('over');
		K.play(n, [{ clipPath: over ? 'inset(100% 0 0 0)' : 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0 0)' }], 220);
	}
	function shut() {
		if (!open) return; var w = open; open = null;
		w.classList.remove('open', 'over', 'end'); $('.rf-b', w).setAttribute('aria-expanded', 'false'); $('.rf-n', w).textContent = '';
	}
	document.addEventListener('click', function (e) { if (open && !open.contains(e.target)) shut(); }, true);
	document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && open) { var b = $('.rf-b', open); shut(); b.focus({ preventScroll: true }); } });
	/* a badge further down the page lights once, when it is first seen; those on screen light together, the largest first */
	function arrive(first) {
		var rest = badges.filter(function (w) { return w !== first && w.offsetParent; });
		light(first, 60, 760);
		var near = rest.filter(function (w) { var r = w.getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0; });
		near.forEach(function (w, i) { light(w, 420 + Math.min(i, 8) * 60); });
		rest.forEach(function (w) { if (near.indexOf(w) < 0 && !w.seen) { w.seen = true; K.seen(w, function () { light(w, 60); }); } });
	}

	var shell = K.device === 'iphone' && $('#device').shadowRoot, eye = shell ? shell.querySelector('[aria-label="Hide amounts"]') : $('[data-testid="mp.head.hide"]');
	if (eye) eye.addEventListener('click', function () { mask(!hidden); eye.setAttribute('aria-pressed', String(hidden)); });

	if (home) drawHome(); else drawAssets();

	/* ======================== Assets ======================== */
	function drawAssets() {
		var groups = K.data.groups, trail = K.data.trail, all = [], by = {};
		groups.forEach(function (g) { by[g.id] = g; g.rows.forEach(function (r) { if (r.moved) all.push(r); }); });
		function step(t, way) { var s = ((t && t.steps) || []).filter(function (x) { return x.way === way; })[0]; return s ? num(s.fig) : 0; }
		/* what went in, by kind: the trail's own step, or what the homes with a gain on record cost */
		function base(g) {
			if (g.trail) return step(g.trail, 'in');
			if (!g.bar || !(g.bar.rose || g.bar.fell)) return 0;
			var worth = g.rows.reduce(function (s, r) { return s + (r.gain ? num(r.alt || r.fig) : 0); }, 0);
			return worth - (g.bar.rose ? num(g.bar.rose) : 0) + (g.bar.fell ? num(g.bar.fell) : 0);
		}
		var WAS = { property: 'was paid for the homes with a price on record', deposits: 'was put in' };
		function kindBadges(g) {
			var on = base(g), out = [], bar = g.bar || {}, what = WAS[g.id] || 'went in';
			if (bar.rose) out.push({ dir: 'up', grade: grade(num(bar.rose) / on), text: short(num(bar.rose)), pct: pct(num(bar.rose) / on), note: pct(num(bar.rose) / on) + ' more than ' + what + ', ' + K.pounds(on) });
			if (bar.fell) out.push({ dir: 'down', means: 'bad', grade: grade(num(bar.fell) / on), text: short(num(bar.fell)), pct: pct(num(bar.fell) / on), note: 'Lost on some of them: ' + pct(num(bar.fell) / on) + ' of the ' + K.pounds(on) + ' that ' + what });
			return out;
		}
		function part(r, way) { var p = (r.moved || []).filter(function (x) { return x.way === way; })[0]; return p ? num(p.fig) : 0; }
		function rowBadge(r, money) {
			var up = r.gain.up, p = parseFloat(r.gain.pct) / 100, amount = part(r, up ? 'up' : 'down'), put = part(r, 'in'), word = up ? ' more than ' : ' less than ';
			return { dir: up ? 'up' : 'down', means: up ? 'good' : 'bad', grade: grade(p), text: money ? K.pounds(amount) : r.gain.pct, pct: r.gain.pct,
				note: !put ? r.gain.pct + word + 'was paid for it' : (money ? r.gain.pct : K.pounds(amount)) + word + 'the ' + K.pounds(put) + ' put in' };
		}
		/* the row keeps its press: its button or its link goes under its words, so the badge can have its own */
		function under(old, tag) {
			var row = el('span', old.className + ' rf-row'), cover = el(tag, 'rf-cover');
			Array.prototype.slice.call(old.attributes).forEach(function (a) { if (a.name === 'style') row.setAttribute('style', a.value); else if (a.name !== 'class' && a.name !== 'title') cover.setAttribute(a.name, a.value); });
			while (old.firstChild) row.appendChild(old.firstChild);
			row.prepend(cover); old.replaceWith(row); return { row: row, cover: cover };
		}
		$$('.l5-kth').forEach(function (b) {
			var g = by[b.dataset.kind], x = under(b, 'button'), slot = $('.trl-pct', x.row);
			name(x.cover, 'aria-label', g.label.replace(' \u00b7', ',') + ' records, ' + K.pounds(num(g.total)));
			slot.textContent = ''; kindBadges(g).forEach(function (d) { slot.appendChild(badge(d)); });
			x.row.addEventListener('click', function () { toggle(g.id); });
		});
		function dressRow(a, r, money) {
			var x = under(a, 'a'), v = $('.rv', x.row), old = $('.mp-up, .mp-dq', v);
			name(x.cover, 'aria-label', r.name + ', ' + r.note + ', ' + $$('.rv > *', x.row).map(function (n) { var t = n.firstChild; return (t && raw.get(t)) || n.textContent; }).join(' ').replace(/[\u25b2\u25bc]/g, '').trim());
			if (r.gain && old) { var w = badge(rowBadge(r, money)); old.replaceWith(w); }
			return x.row;
		}

		/* a kind opens into its records, one at a time */
		function toggle(id) {
			K.stop(); shut();
			var was = $('.l5-kbody'), same = was && was.dataset.kind === id;
			if (was) { $$('.rf-w', was).forEach(drop); was.remove(); }
			$$('.l5-kt').forEach(function (k) { k.classList.remove('open'); $('.rf-cover', k).setAttribute('aria-expanded', 'false'); });
			if (same) return;
			var from = K.state('open-' + id), body = from && $('.l5-kbody', from); if (!body) return;
			var cover = $('.rf-cover[data-kind="' + id + '"]'), k = cover.closest('.l5-kt');
			body.dataset.kind = id; k.classList.add('open'); cover.setAttribute('aria-expanded', 'true'); k.after(body);
			$$('.rr', body).forEach(function (a, i) { dressRow(a, by[id].rows[i], false); });
			if (hidden) mask(true, body);
			$$(':scope > .rr, :scope > .l5-more', body).forEach(function (n, i) { K.play(n, [{ transform: 'translateY(-10px)' }, { transform: 'none' }], 300, { delay: i * 30 }); });
			$$('.rf-w', body).forEach(function (w, i) { light(w, 120 + i * 70); });
		}

		/* the headline: what all of it rose by, less what fell */
		var rose = 0, fell = 0, went = 0, count = 0;
		groups.forEach(function (g) { var b = g.bar || {}; if (b.rose) rose += num(b.rose); if (b.fell) fell += num(b.fell); went += base(g); g.rows.forEach(function (r) { if (part(r, 'in') || (g.id === 'property' && r.gain)) count++; }); });
		var net = rose - fell, lead = null;
		if (went && net) {
			lead = badge({ at: 'head', dir: net > 0 ? 'up' : 'down', means: net > 0 ? 'good' : 'bad', grade: grade(net / went), amount: Math.abs(net), pct: pct(net / went), words: (net > 0 ? 'gained' : 'lost') + ', on record',
				note: K.pounds(rose) + ' up and ' + K.pounds(fell) + ' down, on the ' + count + ' records that say what went in' });
			$('.bigr .mp-num-hero').after(lead);
		}

		/* the steps of the trail: Rose and Fell are badges, and the reading above is one that turns over */
		var steps = trail.steps, inn = step(trail, 'in'), read = $('.trl-read'), wide = !!$('.trl-wide'), at = 'up';
		function stepBadge(s, still) {
			var up = s.way === 'up', n = num(s.fig), p = n / inn, few = all.filter(function (r) { return part(r, s.way); }).length;
			return { still: still, at: still ? 'row' : 'fig', dir: up ? 'up' : 'down', means: up ? 'good' : 'bad', grade: grade(p), text: still && wide ? short(n) : null, amount: n, pct: pct(p),
				note: pct(p) + ' of the ' + K.pounds(inn) + ' put in, ' + (up ? 'gained' : 'lost') + ' on ' + few + ' records' };
		}
		$$('.trl-step').forEach(function (b) {
			var s = steps.filter(function (x) { return x.way === b.dataset.way; })[0];
			if (s.way === 'up' || s.way === 'down') { var a = $('.trl-a', b); a.textContent = ''; a.appendChild(badge(stepBadge(s, true))); }
			b.addEventListener('click', function () { pick(s.way); });
		});
		$('[role=tablist].trl-pic').addEventListener('keydown', function (e) {
			var d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d) return; e.preventDefault();
			var ways = steps.map(function (s) { return s.way; }), to = ways[(ways.indexOf(at) + d + ways.length) % ways.length]; pick(to); $('.trl-step[data-way="' + to + '"]').focus();
		});
		read.removeAttribute('aria-hidden');
		var reading = badge(stepBadge(steps.filter(function (s) { return s.way === 'up'; })[0], false)), plain = $('.trl-f', read);
		plain.after(reading); plain.hidden = true; plain.className = 'trl-f';
		var marks = {}; $$('.trl-step').forEach(function (b) { var m = $('.wm', b); if (m) { m = m.cloneNode(true); m.classList.remove('wm-s'); marks[b.dataset.way] = m; } });
		$('.trl-rows') && $$('.trl-rows .rr').forEach(function (a) { var r = all.filter(function (x) { return x.name === $('.rt .mp-sub', a).textContent; })[0]; dressRow(a, r, true); });
		function pick(way) {
			if (way === at) return; K.stop(); shut();
			var s = steps.filter(function (x) { return x.way === way; })[0], tint = way === 'up' || way === 'down', had = at === 'up' || at === 'down'; at = way;
			$$('.trl-step').forEach(function (b) { var on = b.dataset.way === way; b.classList.toggle('on', on); b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; });
			var m = $('.wm', read); if (m) m.remove(); if (marks[way]) read.prepend(marks[way].cloneNode(true));
			put($('.trl-t b', read), s.name); put($('.trl-t .mp-foot', read), s.note.map(function (n) { return n.text || ''; }).join(''));
			reading.hidden = !tint; reading.style.display = tint ? '' : 'none'; plain.hidden = tint; plain.className = 'trl-f' + (way === 'in' || way === 'out' ? ' way way-' + way : '');
			if (!tint) put(plain, (way === 'out' ? '\u2212' : '') + K.pounds(num(s.fig)));
			else if (had) change(reading, stepBadge(s, false)); else { draw(reading, stepBadge(s, false)); light(reading, 0); }
			behind(s);
		}
		function pic(p) {
			var s = sv('svg', { class: 'minipic', viewBox: '0 0 48 48', 'aria-hidden': 'true' }), h = 38 * (p.share || 0);
			if (p.kind === 'block') { s.appendChild(sv('rect', { x: 6, y: 6, width: 36, height: 38 - h, class: p.up === false ? 'm-down' : 'm-up' })); s.appendChild(sv('rect', { x: 6, y: 44 - h, width: 36, height: h, class: 'm-in' })); }
			else { s.appendChild(sv('rect', { x: 6, y: 7, width: 36, height: 37, rx: 5, class: 'm-gap' })); s.appendChild(sv('rect', { x: 15, y: 20, width: 18, height: 24, class: 'm-fig' })); }
			return s;
		}
		var firstRows = $(".trl-behind");
		function behind(s) {
			var list = all.map(function (r) { return { r: r, n: s.way === 'now' ? num(r.alt || r.fig) : part(r, s.way) }; }).filter(function (x) { return x.n > 0; }).sort(function (a, b) { return b.n - a.n; });
			var rows = $('.trl-rows', firstRows), more = $('.ll-all', firstRows); $$('.rf-w', rows).forEach(drop); rows.textContent = '';
			put($('.sr-only', firstRows), s.name + ': ' + s.note.map(function (n) { return n.text || ''; }).join(''));
			put($('.trl-h', firstRows), s.name + ': ' + (list.length > 3 ? 'the largest 3 of ' + list.length : list.length === 1 ? 'one record' : list.length + ' records'));
			list.slice(0, 3).forEach(function (x, i) {
				var a = el('a', 'rr'), t = el('div', 'rt'), v = el('div', 'rv'), tint = s.way === 'up' || s.way === 'down'; a.href = '#';
				t.appendChild(el('span', 'mp-sub mp-w6', x.r.name)); t.appendChild(el('span', 'mp-foot mp-ink2', x.r.note)); a.appendChild(pic(x.r.pic)); a.appendChild(t);
				var f = el('span', 'mp-sub mp-w6 nowrap' + (tint ? ' mp-up' : '')); put(f, K.pounds(x.n)); v.appendChild(f); a.appendChild(v); rows.appendChild(a);
				var row = dressRow(a, x.r, true); $$('.rf-w', row).forEach(function (w) { light(w, 90 + i * 70); });
			});
			more.style.display = list.length > 3 ? '' : 'none'; put(more.firstChild, 'Show all ' + list.length + ' records');
		}
		K.onPlay(function () { shut(); var b = $('.l5-kbody'); if (b) toggle(b.dataset.kind); if (at !== 'up') pick('up'); K.stop(); if (K.scroller) K.scroller.scrollTop = 0; arrive(lead); });
		arrive(lead);
	}

	/* ======================== Home ======================== */
	function drawHome() {
		var page = K.data.page, months = page.months, last = months.length - 1, owed0 = num(months[0].owed), net0 = num(months[0].net), total = num(page.total.figs[0].fig);
		var kept = 0, at = 0, T = function (s) { return $('[data-testid="mp.home.' + s + '"]'); };
		var figO = T('owed'), figN = T('net'), plot = T('line'), hint = $('.hm-hint'), back = el('button', 'hm-back', 'Back to today'); back.type = 'button'; back.addEventListener('click', function () { go(0); plot.focus({ preventScroll: true }); });

		/* today nothing has changed yet, so the badge says what is on its way: where the line ends, and when */
		function moved(i, key, start) {
			var m = i || last, d = num(months[m][key]) - start, owe = key === 'owed', p = d / start; if (!d) return null;
			return { at: 'fig', dir: d > 0 ? 'up' : 'down', means: (d > 0) === owe ? 'bad' : 'good', grade: grade(p), amount: Math.abs(d), pct: pct(p),
				words: (d > 0 ? 'more' : 'less') + (owe ? ' owed' : '') + ' by ' + months[m].label,
				note: pct(p) + (d > 0 ? ' more' : ' less') + ' than the ' + K.pounds(start) + (owe ? ' owed today' : ' that is ours today') + ', if every payment is made' };
		}
		function beside(fig, key, start) {
			var dd = el('dd', 'rf-dd'), d = moved(0, key, start); fig.after(dd); if (!d) return null; var w = badge(d); dd.appendChild(w); return w;
		}
		var bO = beside(figO, 'owed', owed0), bN = beside(figN, 'net', net0);
		/* still to come is itself a change: what the deposits add, when they pay */
		var stat = $('[data-stat="to_come"]'), come = num(page.total.stats.filter(function (s) { return s.id === 'to_come'; })[0].fig);
		if (come) { var dd = $('dd', stat); dd.textContent = ''; dd.appendChild(badge({ at: 'fig', dir: 'up', grade: grade(come / total), amount: come, pct: pct(come / total), note: pct(come / total) + ' more than the ' + K.pounds(total) + ' of today, once every deposit pays out' })); put($('small', stat), 'from deposits, as each one pays'); }

		var loans = page.loans.map(function (l, i) { return { is: l, node: $$('.hm-loan')[i], piece: $$('.hm-owe i')[i], badge: null }; });
		function left(l, i) { if (l.atMonth != null && i >= l.atMonth) return { n: 0, share: 0 }; var x = l.left[Math.min(i, l.left.length - 1)]; return { n: num(x.fig), share: x.share }; }
		function tick() { var s = sv('svg', { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', class: 'lucide lucide-check lucide-icon lc', 'aria-hidden': 'true' }); s.appendChild(sv('path', { d: 'M20 6 9 17l-5-5' })); return s; }
		function loan(x, i, how) {
			var l = x.is, now = left(l, i), was = left(l, 0), v = $('.hm-v', x.node), bar = $('.hm-bar', x.node), slid = 'translateX(' + (now.share ? (now.share - 1) * 100 : -102) + '%)';
			x.node.classList.toggle('done', !now.n); v.textContent = '';
			if (now.n) put(v, K.pounds(now.n)); else { v.appendChild(tick()); v.appendChild(document.createTextNode('Paid off')); }
			bar.classList.toggle('thin', !i); $('i', bar).style.transform = slid; if (x.piece) $('u', x.piece).style.transform = slid;
			var go2 = $('.hm-go', x.node); go2.classList.toggle('thin', !i); go2.style.width = now.share * 100 + '%';
			var pill = $('.hm-pill', x.node); if (pill) pill.setAttribute('aria-pressed', String(i > 0 && l.atMonth === i && kept === i));
			var d = now.n - was.n, p = d / was.n;
			if (!d) { if (x.badge) { drop(x.badge); x.badge = null; } return null; }
			var is = { dir: d > 0 ? 'up' : 'down', means: d > 0 ? 'bad' : 'good', grade: grade(p), text: pct(p), pct: pct(p), note: !now.n ? 'All ' + K.pounds(was.n) + ' owed today is paid off by ' + months[l.atMonth].label : K.pounds(Math.abs(d)) + (d > 0 ? ' more' : ' less') + ' owed by ' + months[i].label + ' than today\u2019s ' + K.pounds(was.n) };
			if (x.badge) { change(x.badge, is, how); return null; }
			x.badge = badge(is); $('.hm-s', x.node).appendChild(x.badge); return x.badge;
		}
		var days = $$('.hm-day'), waits = days.map(function (n) { return $('.hm-wait', n).textContent; }), labels = days.map(function (n) { return $('.hm-leaf', n).getAttribute('aria-label'); }), pays = page.payouts.items, isNext = 0;
		function payouts(i) {
			var paid = pays.filter(function (p) { return i && p.atMonth <= i; }).length;
			days.forEach(function (n, k) { var on = k < paid; n.classList.toggle('hm-paid', on); n.classList.toggle('hm-next', k === paid); put($('.hm-wait', n), on ? 'paid' : waits[k]); $('.hm-leaf', n).setAttribute('aria-label', on ? pays[k].day + ', paid by ' + months[i].label + '. About this payout' : labels[k]); });
			$$('.hm-strip u').forEach(function (u, k) { u.classList.toggle('in', k < paid); });
			put($('.hm-pay h2'), i ? 'Paying out by ' + months[i].label : 'Paying out next');
			put($('.hm-pay .hm-fig'), K.pounds(i ? (paid ? num(pays[paid - 1].soFar) : 0) : num(page.payouts.total)));
			var say = $('.hm-say'); say.classList.toggle('one', !i); say.textContent = '';
			if (!i) say.textContent = 'from the next ' + pays.length + ' deposits';
			else { say.appendChild(el('b', '', paid === pays.length ? 'These ' + paid + ' paid' : paid ? paid + ' paid' : 'paid so far')); say.appendChild(document.createTextNode(paid < pays.length ? ' Next ' + pays[paid].day : page.payouts.more ? ' ' + page.payouts.more + ' more in Assets' : '')); }
		}
		/* the whole page at one month. how: 'now' under a finger or the mouse, else the figures roll there */
		function set(i, how) {
			var m = months[i], from = months[at], calm = how === 'now', far = at === i; if (far && how !== 'again') return;
			K.stop(); shut(); at = i;
			$('.hm-panel').classList.toggle('hm-still', calm);
			$$('.hm-now').forEach(function (n) { n.textContent = m.label; n.classList.toggle('on', i > 0); });
			$$('[data-testid$="arlier"]').forEach(function (n) { n.setAttribute('aria-disabled', String(!i)); }); $$('[data-testid$="ater"]').forEach(function (n) { n.setAttribute('aria-disabled', String(i === last)); });
			if (kept && hint.isConnected) hint.replaceWith(back); else if (!kept && back.isConnected) back.replaceWith(hint);
			hint.textContent = i && !kept ? 'Click to keep it' : 'Slide along the line';
			roll(figO, num(from.owed), num(m.owed), calm ? 0 : 560); roll(figN, num(from.net), num(m.net), calm ? 0 : 560);
			if (bO) change(bO, moved(i, 'owed', owed0) || bO.is, how); if (bN) change(bN, moved(i, 'net', net0) || bN.is, how);
			var x = i / last * 100; $('.hm-gone i').style.transform = 'translateX(' + (x - 100) + '%)'; $('.hm-cur').style.transform = 'translateX(' + x + '%)'; $('.hm-up').style.transform = 'translateY(' + (100 - m.up * 100) + '%)';
			plot.setAttribute('aria-valuenow', i); name(plot, 'aria-valuetext', m.label + ': owed ' + K.pounds(num(m.owed)) + ', net worth ' + K.pounds(num(m.net)));
			$$('.hm-ends button').forEach(function (b) { var e = +b.dataset.month; b.classList.toggle('done', i > 0 && e <= i); b.classList.toggle('on', i > 0 && e === i); b.setAttribute('aria-pressed', String(kept === e && i === e)); });
			$('.hm-share').textContent = m.owedPct + ' of what we own is owed'; $('.hm-kept').classList.toggle('on', i > 0);
			var o = T('oursHalf'); if (o) { o.textContent = m.oursPct + ' ours'; T('owedHalf').textContent = m.owedPct + ' owed'; var two = $$('.hm-two i'); two[0].style.transform = 'translateX(' + (1 - m.owedShare) * 100 + '%)'; two[1].style.transform = 'translateX(' + -m.owedShare * 100 + '%)'; }
			put($('.hm-loans .hm-sub span'), i ? K.pounds(num(m.owed)) + ' left in ' + m.label + ', if every payment is made' : K.pounds(num(m.owed)) + ' today. A bar empties as its loan is paid.');
			loans.map(function (l) { return loan(l, i, how); }).filter(Boolean).forEach(function (w, k) { if (!calm) light(w, 120 + k * 60); });
			payouts(i);
		}
		function go(i) { i = Math.max(0, Math.min(last, i)); kept = i; set(i, at === i ? 'again' : 'roll'); }
		$$('.hm-step').forEach(function (b) { b.addEventListener('click', function () { go(at + (/earlier/i.test(b.dataset.testid) ? -12 : 12)); }); });
		$$('.hm-dock .hm-back').forEach(function (b) { b.addEventListener('click', function () { go(0); }); });
		$$('.hm-ends button').forEach(function (b) { b.addEventListener('click', function () { var e = +b.dataset.month; go(kept === e ? 0 : e); }); });
		loans.forEach(function (x) { var p = $('.hm-pill', x.node); if (p) p.addEventListener('click', function () { go(kept === x.is.atMonth ? 0 : x.is.atMonth); }); });
		function under(e) { var r = plot.getBoundingClientRect(); return Math.max(0, Math.min(last, Math.round((e.clientX - r.left) / r.width * last))); }
		var held = null;
		plot.addEventListener('pointerdown', function (e) { held = { x: e.clientX, on: e.pointerType === 'mouse' }; });
		plot.addEventListener('pointermove', function (e) {
			if (e.pointerType !== 'mouse') { if (!held) return; if (!held.on && Math.abs(e.clientX - held.x) < 8) return; if (!held.on) { held.on = true; plot.setPointerCapture(e.pointerId); } }
			set(under(e), 'now');
		});
		plot.addEventListener('pointerup', function (e) { if (!held) return; held = null; var i = under(e); if (at === i) { kept = i; set(i, 'again'); } else go(i); });
		plot.addEventListener('pointercancel', function () { held = null; set(kept, 'now'); });
		plot.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse' && !held) set(kept, 'roll'); });
		plot.addEventListener('keydown', function (e) { var by = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 12, PageDown: -12 }[e.key], to = e.key === 'Home' ? 0 : e.key === 'End' ? last : by ? at + by : null; if (to == null) return; e.preventDefault(); to = Math.max(0, Math.min(last, to)); kept = to; set(to, 'now'); });
		K.onPlay(function () { shut(); kept = 0; set(0, 'now'); K.stop(); if (K.scroller) K.scroller.scrollTop = 0; arrive(bO); });
		arrive(bO);
	}
})();
