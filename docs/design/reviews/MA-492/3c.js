/* MA-492, option 3c: The row takes the colour. What moved is filled as far across as it moved: a full row is 100 per
   cent of what was there before, and past that a second, deeper coat starts again. Up from the left, down from the
   right; green is good for the household, red is not; a dashed foot has not happened yet. */
(function () {
	'use strict';
	var K = window.K, D = K.data, NS = 'http://www.w3.org/2000/svg';
	var hidden = false;

	/* ---------- small makers ---------- */
	function el(tag, cls, text) {
		var n = document.createElement(tag);
		if (cls) n.className = cls;
		if (text !== undefined) n.textContent = text;
		return n;
	}
	function svg(tag, at) {
		var n = document.createElementNS(NS, tag);
		Object.keys(at).forEach(function (k) { n.setAttribute(k, at[k]); });
		return n;
	}
	function icon(cls, paths) {
		var s = svg('svg', { viewBox: '0 0 24 24', class: cls, 'aria-hidden': 'true', fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
		paths.forEach(function (d) { s.append(svg('path', { d: d })); });
		return s;
	}
	function tri(up) {
		var s = svg('svg', { viewBox: '0 0 24 24', class: 'rf-tri' + (up ? '' : ' rf-turn'), 'aria-hidden': 'true' });
		s.append(svg('path', { d: 'M12 5 21 20H3Z' }));
		return s;
	}
	function num(fig) { return Number(fig.amount); }
	function short(n) { return '£' + (n >= 1000 ? (n / 1000).toFixed(1) + 'k' : String(Math.round(n))); }
	function per(share) { return (share * 100 < 10 && share * 100 % 1 >= 0.05 ? (share * 100).toFixed(1) : String(Math.round(share * 100))) + '%'; }
	function money(fig) {
		var sign = { GBP: '£', INR: '₹', USD: '$', EUR: '€' }[fig.currency];
		return sign + Math.round(num(fig)).toLocaleString(fig.currency === 'INR' ? 'en-IN' : 'en-GB');
	}

	/* an arrow, a figure, a quiet word. `up` is the way it went; `good` what it means for the household */
	function change(up, good, figure, words, said) {
		var n = el('span', 'rf-ch' + (good ? '' : ' rf-bad'));
		n.append(tri(up), el('span', 'sr-only', said || (up ? 'up ' : 'down ')), el('b', '', figure));
		if (words) n.append(' ', typeof words === 'string' ? el('small', '', words) : words);
		return n;
	}

	/* ---------- the fill ---------- */
	/* each part: up (from the left) or down (from the right), good or not, how much, and whether it is still to come */
	function wash(host, parts) {
		var box = host.querySelector(':scope > .rf-wash');
		if (box) box.remove();
		host.classList.add('rf');
		box = el('span', 'rf-wash');
		box.setAttribute('aria-hidden', 'true');
		parts.forEach(function (p) {
			var cls = 'rf-coat ' + (p.up ? 'rf-l' : 'rf-r') + (p.good ? '' : ' rf-bad') + (p.soon ? ' rf-soon' : '');
			box.append(el('i', cls));
			if (p.share > 1) box.append(el('i', cls + ' rf-two'));
		});
		host.prepend(box);
		var all = K.$$('.rf-coat', box), i = 0;
		parts.forEach(function (p) {
			pour(all[i++], Math.min(1, p.share));
			if (p.share > 1) pour(all[i++], Math.min(1, p.share - 1));
		});
		return box;
	}
	function away(coat, share) {
		return 'translateX(' + (coat.classList.contains('rf-l') ? -1 : 1) * (1 - share) * 100 + '%)';
	}
	function pour(coat, share) {
		coat.dataset.share = String(share);
		/* an empty one is well clear of the row, so nothing of it shows */
		coat.style.transform = share > 0 ? away(coat, share) : away(coat, -0.05);
	}
	/* the colour sweeps in once: the largest first, 30 ms apart; a second coat follows its first */
	function sweep(hosts, from) {
		var coats = [];
		hosts.forEach(function (h) { h.classList.remove('rf-wait'); coats = coats.concat(K.$$(':scope > .rf-wash > .rf-coat', h)); });
		function size(c) { return Number(c.dataset.share) + (c.classList.contains('rf-two') ? 1 : c.nextSibling && c.nextSibling.classList.contains('rf-two') ? Number(c.nextSibling.dataset.share) + 1 : 0); }
		coats.filter(function (c) { return Number(c.dataset.share) > 0; }).sort(function (a, b) { return size(b) - size(a); }).forEach(function (c, i) {
			var two = c.classList.contains('rf-two');
			K.play(c, [{ transform: away(c, -0.02) }, { transform: c.style.transform }], two ? 420 : 640, { delay: (from || 0) + Math.min(i, 14) * 30 + (two ? 380 : 0) });
		});
	}
	var watch = new IntersectionObserver(function (seen) {
		var now = seen.filter(function (s) { return s.isIntersecting; }).map(function (s) { watch.unobserve(s.target); return s.target; });
		if (now.length) sweep(now);
	}, { rootMargin: '0px 0px -24px 0px' });
	function arrive(hosts) {
		if (K.reduced()) return;
		hosts.forEach(function (h) { h.classList.add('rf-wait'); watch.observe(h); });
	}

	/* ---------- Hide amounts: the arrow, the words and a per cent stay ---------- */
	var was = new Map(), said = new Map(), PLACES = ['aria-label', 'aria-valuetext', 'title'];
	function cover(t) { return t.replace(/([£₹$€])\d[\d,.]*\d?(?:\s?(?:k|m|bn|Cr|L)\b)?/g, '$1••••'); }
	function mask() {
		if (!hidden) return;
		var w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), n;
		while ((n = w.nextNode())) {
			if (n.parentElement.closest('script,template,style')) continue;
			var c = cover(n.data);
			/* an exchange rate is not an amount of theirs */
			if (c !== n.data && n.data.indexOf('£1 = ') < 0) { was.set(n, n.data); n.data = c; }
		}
		K.$$('[aria-label],[aria-valuetext],[title]').forEach(function (e) {
			PLACES.forEach(function (a) {
				var v = e.getAttribute(a);
				if (!v || cover(v) === v) return;
				if (!said.has(e)) said.set(e, {});
				said.get(e)[a] = v; e.setAttribute(a, cover(v));
			});
		});
	}
	/* the page's own button in a browser, the bar's on the iPhone */
	var phone = document.getElementById('device'), eyes = K.$$('[data-testid="mp.head.hide"]').concat(phone && phone.shadowRoot ? K.$$('[aria-label="Hide amounts"]', phone.shadowRoot) : []);
	eyes.forEach(function (b) {
		b.addEventListener('click', function () {
			hidden = !hidden;
			b.setAttribute('aria-pressed', String(hidden));
			b.setAttribute('aria-label', hidden ? 'Show amounts' : 'Hide amounts');
			var t = K.$('span', b); if (t) t.textContent = hidden ? 'Show amounts' : 'Hide amounts';
			if (hidden) { K.stop(); return mask(); }
			was.forEach(function (v, n) { n.data = v; }); was.clear();
			said.forEach(function (v, e) { Object.keys(v).forEach(function (a) { e.setAttribute(a, v[a]); }); }); said.clear();
		});
	});

	if (K.page === 'assets') assets(); else home();
	document.addEventListener('pointerdown', function (e) { if (!e.target.closest('.rf-end')) unfind(); });
	function unfind() { K.$$('.rf-found').forEach(function (n) { n.classList.remove('rf-found'); }); }

	/* ================================================= Assets ================================================= */
	function assets() {
		var groups = D.groups, trail = D.trail.steps;
		function step(way) { return trail.find(function (s) { return s.way === way; }); }
		function pct(r) { return parseFloat(r.gain.pct) / 100; }
		/* what went in, for the records where it is on record. The server does not send it for homes: worked back here */
		function putIn(g) {
			var s = g.trail && g.trail.steps.find(function (x) { return x.way === 'in'; });
			if (s) return num(s.fig);
			return g.rows.reduce(function (t, r) { return r.gain ? t + num(r.alt || r.fig) / (1 + (r.gain.up ? 1 : -1) * pct(r)) : t; }, 0);
		}
		function part(up, share) { return { up: up, good: up, share: share }; }

		/* by kind */
		var card = K.$('.l5-kinds'), key = el('p', 'mp-foot mp-ink2 rf-key', 'A full row is 100% of what went in');
		K.$('.l5-ch', card).append(key);
		function kindRow(g) { return K.$('[data-kind="' + g.id + '"]', card); }
		function dressKind(g) {
			var b = kindRow(g), at = K.$('.trl-pct', b), inn = putIn(g), parts = [];
			var box = el('span', 'rf-chs');
			[['rose', true], ['fell', false]].forEach(function (x) {
				var fig = g.bar && g.bar[x[0]];
				if (!fig) return;
				var share = num(fig) / inn;
				parts.push(part(x[1], share));
				box.append(change(x[1], x[1], short(num(fig)), per(share)), ' ');
			});
			if (!parts.length) { at.remove(); return; }
			at.replaceWith(box);
			wash(b, parts);
		}
		groups.forEach(dressKind);

		/* the whole of it, in the navy card: only where what went in is on record */
		var hero = K.$('.mp-hero.hero'), up = 0, down = 0, inn = 0, count = 0;
		groups.forEach(function (g) {
			var had = g.rows.filter(function (r) { return r.gain; }).length;
			if (!had) return;
			up += num((g.bar.rose || { amount: 0 })); down += num((g.bar.fell || { amount: 0 })); inn += putIn(g); count += had;
		});
		hero.classList.add('rf-navy');
		var band = el('div', 'rf-band'), says = el('p'), both = el('span'), on = el('small', '', count + ' records');
		on.append(el('span', 'rf-long', ' with a gain or a loss')); says.append(el('b', 'rf-long', 'On what went in'), ' ', on);
		both.append(change(true, true, short(up), per(up / inn)), change(false, false, short(down), per(down / inn)));
		band.append(says, both);
		K.$('.hsp', hero).before(band);
		wash(band, [part(true, up / inn), part(false, down / inn)]);

		/* a record's row: its per cent large, its fill behind it */
		function dress(row, r, figure) {
			if (!r.gain) return row;
			var at = K.$('.trl-pct', row) || K.$('.rv > .mp-up, .rv > .mp-dq', row);
			var c = change(r.gain.up, r.gain.up, figure || r.gain.pct, figure ? r.gain.pct : '', r.gain.up ? 'rose ' : 'fell ');
			if (at) at.replaceWith(c); else K.$('.rv', row).append(c);
			wash(row, [part(r.gain.up, pct(r))]);
			return row;
		}
		function pic(r) {
			var s = svg('svg', { class: 'minipic', viewBox: '0 0 48 48', 'aria-hidden': 'true' }), p = r.pic || {};
			function rect(c, x, y, w, h) { s.append(svg('rect', { class: c, x: x, y: y, width: w, height: h })); }
			if (p.kind === 'block') { rect(p.up ? 'm-up' : 'm-down', 6, 6, 36, 38 * (1 - p.share)); rect('m-in', 6, 6 + 38 * (1 - p.share), 36, 38 * p.share); }
			else if (p.kind === 'months') { for (var i = 0; i < 25; i++) rect(i / 25 < p.share ? 'm-up' : 'm-soft', 5 + (i % 5) * 8, 5 + Math.floor(i / 5) * 8, 6, 6); }
			else if (p.kind === 'steps') { for (var j = 0; j < 6; j++) { rect('m-in' + ((j + 0.5) / 6 > p.share ? ' m-next' : ''), 4 + j * 7, 26, 5.5, 18); if (p.up && j) rect('m-up' + ((j + 0.5) / 6 > p.share ? ' m-next' : ''), 4 + j * 7, 25 - j * 3.4, 5.5, j * 3.4); } }
			else if (p.kind === 'policy') { s.append(svg('path', { class: 'm-fig', d: 'M24 6A20 18 0 0 1 44 24H4A20 18 0 0 1 24 6Z' }), svg('path', { class: 'm-line', d: 'M24 24V38a4 4 0 0 0 8 0' })); }
			else { s.append(svg('rect', { class: 'm-gap', x: 6, y: 7, width: 36, height: 37, rx: 5 })); rect('m-fig', 15, 20, 18, 24); }
			return s;
		}
		function rowOf(r, way) {
			var a = el('a', 'rr'), t = el('div', 'rt'), v = el('div', 'rv');
			a.href = '#'; a.title = r.name; a.dataset.id = r.id;
			t.append(el('span', 'mp-sub mp-w6', r.name), ' ', el('span', 'mp-foot mp-ink2', r.note));
			a.append(pic(r), t, v);
			var moved = way && way !== 'now' && (r.moved || []).find(function (m) { return m.way === way; });
			if (moved && (way === 'up' || way === 'down') && r.gain) return dress(a, r, money(moved.fig));
			v.append(el('span', 'mp-sub mp-w6 nowrap', money(moved ? moved.fig : way ? r.alt || r.fig : r.fig)));
			if (!way && r.alt) v.append(' ', el('span', 'mp-foot mp-ink2 nowrap', money(r.alt)));
			return way ? a : dress(a, r);
		}

		/* the two ends of a list, named at its top; a press takes you to the record */
		function ends(rows, go) {
			var had = rows.filter(function (r) { return r.gain; }), box = el('div', 'rf-ends');
			if (had.length < 2) return null;
			[true, false].forEach(function (way) {
				var side = had.filter(function (r) { return r.gain.up === way; }).sort(function (a, b) { return pct(b) - pct(a); });
				if (!side.length) return;
				var b = el('button', 'rf-end');
				b.type = 'button';
				b.append(el('small', '', way ? 'Biggest rise' : 'Biggest fall'), ' ', change(way, way, side[0].gain.pct, '', ' '), ' ', el('strong', '', side[0].name));
				b.addEventListener('click', function () { go(side[0]); });
				box.append(b);
			});
			return box;
		}
		function found(row, scroller) {
			unfind();
			var a = row.getBoundingClientRect(), b = scroller.getBoundingClientRect();
			var by = a.top - b.top - (scroller.clientHeight - a.height) / 2;
			if (a.top < b.top + 8 || a.bottom > b.bottom - 120) scroller.scrollTo({ top: scroller.scrollTop + by, behavior: 'instant' });
			row.classList.add('rf-found'); row.focus({ preventScroll: true });
			watch.unobserve(row); K.stop(); sweep([row]);
		}

		/* a kind opens into its records, as the app draws them */
		var opened = null;
		function moving() {
			var m = {};
			K.$$('.l5-kt', card).forEach(function (n, i) { m['k' + i] = n; });
			for (var n = card.nextElementSibling, i = 0; n; n = n.nextElementSibling) m['c' + i++] = n;
			return m;
		}
		function shut() {
			if (!opened) return;
			var b = kindRow(opened.g);
			opened.body.remove(); b.setAttribute('aria-expanded', 'false'); b.closest('.l5-kt').classList.remove('open');
			opened = null;
		}
		function openKind(g) {
			var b = kindRow(g), again = opened && opened.g === g;
			K.stop(); unfind();
			K.flip(moving, function () {
				shut();
				if (again) return;
				var from = K.state('open-' + g.id), body = from && from.querySelector('#kb-' + g.id);
				if (!body) return;
				body = document.importNode(body, true);
				b.closest('.l5-kt').after(body);
				b.setAttribute('aria-expanded', 'true'); b.setAttribute('aria-controls', body.id); b.closest('.l5-kt').classList.add('open');
				var rows = K.$$('.rr', body);
				rows.forEach(function (n, i) { n.dataset.id = g.rows[i].id; dress(n, g.rows[i]); });
				var line = ends(g.rows, function (r) {
					var here = rows.find(function (n) { return n.dataset.id === r.id; });
					if (here) return found(here, K.scroller);
					list(g.name, money(g.total) + ' in ' + g.count + ' records', g.rows, '', r, document.activeElement);
				});
				if (line) body.prepend(line);
				var all = K.$('.ll-all', body);
				if (all) all.addEventListener('click', function () { list(g.name, money(g.total) + ' in ' + g.count + ' records', g.rows, '', null, all); });
				opened = { g: g, body: body };
				mask();
				sweep(rows.filter(function (n) { return n.classList.contains('rf'); }), 90);
			}, K.ms.base);
			K.$('[role="status"]', card).textContent = again ? g.name + ' closed' : g.name + ' opened into its records';
		}
		groups.forEach(function (g) { kindRow(g).addEventListener('click', function () { openKind(g); }); });

		/* the whole list, over the page: a sheet on a phone, a dialog on a laptop */
		var over = null;
		function list(title, sub, rows, way, to, back) {
			close();
			var scrim = el('div', 'mp-scrim vscrim'), box = el('div', 'mp hm'), hx = el('div', 'hx adp'), hl = el('div', 'hl'), hh = el('div', 'hh');
			var t = el('div', 'hh-t'), x = el('button', 'iconbtn rnd'), hs = el('div', 'hs'), hr = el('div', 'hrows'), grab = el('div', 'hgrab');
			box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', title); box.dataset.state = 'open';
			grab.append(el('div', 'mp-grabber')); grab.setAttribute('aria-hidden', 'true');
			t.append(el('h2', 'm-0', title), el('p', 'mp-foot mp-ink2 m-0', sub));
			x.type = 'button'; x.setAttribute('aria-label', 'Close'); x.append(icon('lc', ['M18 6 6 18', 'm6 6 12 12']));
			hh.append(t, x);
			var nodes = rows.map(function (r) { return rowOf(r, way); });
			function go(r) { found(nodes[rows.indexOf(r)], hs); }
			var line = ends(rows, go); if (line) hh.append(line);
			hs.tabIndex = 0; hs.setAttribute('role', 'region'); hs.setAttribute('aria-label', title);
			nodes.forEach(function (n) { hr.append(n); });
			hs.append(hr); hl.append(hh, hs, el('p', 'hf mp-foot', 'All ' + rows.length + '. A full row is 100% of what went in; past that, a deeper green starts again.')); hx.append(hl); box.append(grab, hx);
			document.body.append(scrim, box);
			over = { scrim: scrim, box: box, back: back };
			scrim.addEventListener('click', close); x.addEventListener('click', close);
			var y; grab.addEventListener('pointerdown', function (e) { y = e.clientY; grab.setPointerCapture(e.pointerId); });
			grab.addEventListener('pointerup', function (e) { if (y !== undefined && e.clientY - y > 60) close(); y = undefined; });
			box.addEventListener('keydown', function (e) {
				if (e.key === 'Escape') return close();
				if (e.key !== 'Tab') return;
				var can = K.$$('button, a, [tabindex="0"]', box), first = can[0], last = can[can.length - 1];
				if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
			});
			mask();
			if (to) go(to); else x.focus({ preventScroll: true });
			arrive(nodes.filter(function (n) { return n.classList.contains('rf') && !n.classList.contains('rf-found'); }));
		}
		function close() {
			if (!over) return;
			var o = over; over = null;
			K.stop(); o.scrim.remove(); o.box.remove();
			if (o.back && o.back.isConnected) o.back.focus({ preventScroll: true });
		}

		/* how it got to what it is now: a step's own reading and records */
		var all = groups.reduce(function (t, g) { return g.id === 'investments' || g.id === 'deposits' ? t.concat(g.rows) : t; }, []);
		var tabs = K.$$('.trl-step'), read = K.$('.trl-read'), behind = K.$('.trl-behind');
		function pick(way, quiet) {
			var s = step(way), tab = tabs.find(function (t) { return t.dataset.way === way; }), moves = way === 'up' || way === 'down';
			K.stop(); unfind();
			tabs.forEach(function (t) { var on = t === tab; t.classList.toggle('on', on); t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1; });
			var share = num(s.fig) / num(step('in').fig), mark = K.$('.wm', tab), words = el('span', 'trl-t'), note = s.note.map(function (b) { return b.text; }).join('');
			words.append(el('b', 'mp-sub mp-w6', s.name), ' ', el('span', 'mp-foot mp-ink2', note));
			read.replaceChildren(); read.classList.remove('rf', 'rf-wait');
			if (mark) { mark = mark.cloneNode(true); mark.classList.remove('wm-s'); read.append(mark); }
			read.append(words, moves ? change(way === 'up', way === 'up', money(s.fig), per(share) + ' of what went in') : el('b', 'trl-f', (way === 'out' ? '−' : '') + money(s.fig)));
			if (moves) wash(read, [part(way === 'up', share)]);
			var mine = all.filter(function (r) { return way === 'now' || (r.moved || []).some(function (m) { return m.way === way; }); });
			function worth(r) { return num(way === 'now' ? r.alt || r.fig : r.moved.find(function (m) { return m.way === way; }).fig); }
			mine.sort(function (a, b) { return worth(b) - worth(a); });
			var top = mine.slice(0, 3).map(function (r) { return rowOf(r, way); }), rows = el('div', 'trl-rows');
			top.forEach(function (n) { rows.append(n); });
			behind.setAttribute('aria-labelledby', tab.id);
			behind.replaceChildren(el('span', 'sr-only', s.name + ': ' + note), el('h3', 'trl-h', s.name + ': ' + (mine.length > 3 ? 'the largest 3 of ' + mine.length : mine.length + ' records')), rows);
			if (mine.length > 3) {
				var b = el('button', 'll-all', 'Show all ' + mine.length + ' records');
				b.type = 'button'; b.append(icon('lc', ['m9 18 6-6-6-6']));
				b.addEventListener('click', function () { list(s.name, money(s.fig) + ' in ' + mine.length + ' records', mine, way, null, b); });
				behind.append(b);
			}
			mask();
			var lit = [read].concat(top).filter(function (n) { return n.classList.contains('rf'); });
			if (quiet) arrive(lit); else sweep(lit);
		}
		tabs.forEach(function (t, i) {
			t.addEventListener('click', function () { pick(t.dataset.way); });
			t.addEventListener('keydown', function (e) {
				var to = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
				if (to === undefined || !tabs[to]) return;
				e.preventDefault(); tabs[to].focus(); pick(tabs[to].dataset.way);
			});
		});

		function begin() {
			pick('up', true);
			arrive(groups.map(kindRow).concat(band).filter(function (n) { return n.classList.contains('rf'); }));
		}
		begin();
		K.onPlay(function () { close(); shut(); K.scroller.scrollTop = 0; begin(); });
	}

	/* ================================================= Home ================================================= */
	function home() {
		var P = D.page, months = P.months, last = months.length - 1, at = 0;
		var panel = K.$('.hm-panel'), figs = K.$$('.hm-figs > div'), plot = K.$('.hm-plot'), loans = K.$$('.hm-loan'), pay = K.$('.hm-pay');
		var owed = K.$('[data-testid="mp.home.owed"]'), net = K.$('[data-testid="mp.home.net"]'), first = months[0];
		panel.classList.add('rf-navy');
		var shown = { owed: num(first.owed), net: num(first.net) };

		/* the two tiles: what leaves Owed, by its right edge, comes into Net worth by its left */
		var ending = P.loans.length;
		var tiles = figs.map(function (n) { var s = el('dd', 'rf-say'); n.append(s); wash(n, [{ up: n === figs[1], good: true, share: 0, soon: true }]); return { box: n, say: s, name: K.$('dt', n), word: K.$('dt', n).textContent }; });
		function tell(tile, by, base, goodUp, words, rest, label, glide) {
			tile.name.textContent = at ? tile.word + ' in ' + label : tile.word;
			tile.say.replaceChildren();
			var share = Math.abs(by) / base, up = by > 0, coat = K.$('.rf-coat', tile.box);
			if (!at || !by) tile.say.append(at ? 'as it is today' : rest);
			else {
				var w = el('small', '', words[up ? 0 : 1]);
				w.append(el('span', 'rf-long', words[2]));
				tile.say.append(change(up, up === goodUp, K.pounds(Math.abs(by)), w));
			}
			/* a debt that grows is the other way round, and red */
			var cls = 'rf-coat ' + (up ? 'rf-l' : 'rf-r') + (up === goodUp ? '' : ' rf-bad') + ' rf-soon';
			if (by && coat.className !== cls) { coat.className = cls; }
			tile.box.classList.toggle('rf-glide', glide);
			pour(coat, at ? Math.min(1, share) : 0);
		}

		/* at maturity: what every deposit still pays, against today */
		var stat = {}, whole = num(P.total.figs[0].fig);
		K.$$('[data-stat]').forEach(function (n) { stat[n.dataset.stat] = n; });
		var more = num(P.total.stats.find(function (s) { return s.id === 'to_come'; }).fig);
		wash(stat.maturity, [{ up: true, good: true, share: more / whole, soon: true }]);
		var small = K.$('dt small', stat.maturity);
		small.textContent = per(more / whole) + ' up, once every deposit pays';
		K.$('dd', stat.to_come).replaceChildren(change(true, true, money({ amount: more, currency: 'GBP' })));

		/* each loan: the row turns green, from its right edge, by what has been paid */
		loans.forEach(function (n) {
			wash(n, [{ up: false, good: true, share: 0, soon: true }]);
			var p = el('span', 'rf-paid'); p.hidden = true; n.append(p);
		});
		function left(l) { return l.stays || at < l.left.length ? l.left[Math.min(at, l.left.length - 1)] : { fig: { amount: 0, currency: 'GBP' }, share: 0 }; }
		function drawLoans(glide) {
			P.loans.forEach(function (l, i) {
				var n = loans[i], now = left(l), v = K.$('.hm-v', n), bar = K.$('.hm-bar', n), pill = K.$('.hm-pill', n), chg = K.$('.rf-paid', n), done = now.share === 0;
				var gone = num(l.left[0].fig) - num(now.fig);
				v.replaceChildren(); if (done) v.append(icon('lucide lc', ['M20 6 9 17l-5-5']), 'Paid off'); else v.append(money(now.fig));
				n.classList.toggle('done', done); bar.classList.toggle('thin', !at);
				K.$('i', bar).style.transform = 'translateX(' + (done ? -102 : (now.share - 1) * 100) + '%)';
				if (pill) pill.setAttribute('aria-pressed', String(at > 0 && at === l.atMonth));
				chg.hidden = !gone; n.classList.toggle('rf-moved', gone > 0); chg.replaceChildren();
				if (gone) chg.append(change(false, true, money({ amount: gone, currency: 'GBP' }), 'less owed'));
				n.classList.toggle('rf-glide', glide);
				pour(K.$('.rf-coat', n), 1 - now.share);
			});
		}

		var days = K.$$('.hm-day', pay), paysTitle = K.$('.hm-head h2', pay), paysSum = K.$('.hm-fig', pay), paysSay = K.$('.hm-say', pay), bars = K.$$('.hm-strip u', pay), waits = days.map(function (d) { return K.$('.hm-wait', d).textContent; });
		var saysNow = paysSay.textContent, sub = K.$('.hm-loans .hm-sub span'), subNow = sub.textContent, nexts = days.map(function (d) { return d.classList.contains('hm-next'); });
		function drawPays() {
			var items = P.payouts.items, paid = items.filter(function (p) { return at && p.atMonth <= at; }), next = items[paid.length];
			items.forEach(function (p, i) {
				var on = i < paid.length, w = K.$('.hm-wait', days[i]);
				days[i].classList.toggle('hm-paid', on); days[i].classList.toggle('hm-next', at ? p === next : nexts[i]);
				w.textContent = on ? 'paid' : waits[i]; if (bars[i]) bars[i].classList.toggle('in', on);
			});
			paysTitle.textContent = at ? 'Paying out by ' + months[at].label : 'Paying out next';
			paysSum.textContent = money(!at ? P.payouts.total : paid.length ? paid[paid.length - 1].soFar : { amount: 0, currency: 'GBP' });
			paysSay.classList.toggle('one', !at); paysSay.replaceChildren();
			if (!at) paysSay.textContent = saysNow;
			else if (next) paysSay.append(el('b', '', paid.length ? paid.length + ' paid' : 'paid so far'), ' ' + (paid.length ? 'Next ' : 'The first ') + next.day);
			else paysSay.append(el('b', '', 'These ' + items.length + ' paid'), ' ' + P.payouts.more + ' more in Assets');
		}

		var hint = K.$('.hm-hint'), back = el('button', 'hm-back', 'Back to today'), halves = K.$$('.hm-half'), two = K.$$('.hm-two i'), pieces = K.$$('.hm-owe u'), ends = K.$$('.hm-ends button'), dock = K.$('.hm-dock');
		back.type = 'button'; back.hidden = true; hint.after(back);
		function go(to, how) {
			to = Math.max(0, Math.min(last, to));
			if (to === at && how !== 'rest') return;
			K.stop();
			var m = months[to], glide = how === 'step' && !K.reduced(), x = (to / last) * 100, o = num(m.owed), w = num(m.net);
			at = to;
			panel.classList.toggle('hm-still', !glide);
			K.$$('.hm-now').forEach(function (n) { n.textContent = m.label; n.classList.toggle('on', at > 0); });
			K.$$('.hm-step').forEach(function (n) { n.setAttribute('aria-disabled', String(at === (n.getAttribute('aria-label') === 'A year earlier' ? 0 : last))); });
			hint.hidden = at > 0; back.hidden = !at;
			var kept = K.$('.hm-kept'); if (kept) kept.classList.toggle('on', at > 0);
			tell(tiles[0], o - num(first.owed), num(first.owed), false, ['more', 'less', ' owed'], 'on ' + ending + ' loans', m.label, glide);
			tell(tiles[1], w - num(first.net), num(first.net), true, ['more', 'less', ' than today'], 'after what is owed', m.label, glide);
			if (glide && !hidden) { K.roll(owed, shown.owed, o, K.pounds, 420); K.roll(net, shown.net, w, K.pounds, 420); } else { owed.textContent = K.pounds(o); net.textContent = K.pounds(w); }
			shown = { owed: o, net: w };
			halves[0].textContent = m.oursPct + ' ours'; halves[1].textContent = m.owedPct + ' owed';
			two[0].style.transform = 'translateX(' + (1 - m.owedShare) * 100 + '%)'; two[1].style.transform = 'translateX(' + -m.owedShare * 100 + '%)';
			var spoken = m.label + ': owed ' + K.pounds(o) + ', net worth ' + K.pounds(w);
			plot.setAttribute('aria-valuenow', String(at)); plot.setAttribute('aria-valuetext', spoken);
			K.$('.hm-gone i').style.transform = 'translateX(' + (x - 100) + '%)'; K.$('.hm-cur').style.transform = 'translateX(' + x + '%)'; K.$('.hm-up').style.transform = 'translateY(' + (1 - m.up) * 100 + '%)';
			ends.forEach(function (b) { var e = Number(b.dataset.month); b.classList.toggle('done', at >= e); b.classList.toggle('on', at === e); b.setAttribute('aria-pressed', String(at === e)); });
			var share = K.$('.hm-share'); if (share) share.textContent = m.owedPct + ' of what we own is owed';
			sub.textContent = at ? K.pounds(o) + ' left in ' + m.label + ', if every payment is made' : subNow;
			P.loans.forEach(function (l, i) { if (pieces[i]) pieces[i].style.transform = 'translateX(' + (left(l).share ? (left(l).share - 1) * 100 : -102) + '%)'; });
			drawLoans(glide); drawPays();
			if (how === 'step') K.$('.hm-owed > [role="status"]').textContent = at ? spoken + ', ' + K.pounds(num(first.owed) - o) + ' less owed than today' : 'Today';
			docked(); mask();
		}
		K.$$('.hm-step').forEach(function (n) { n.addEventListener('click', function () { go(at + (n.getAttribute('aria-label') === 'A year earlier' ? -12 : 12), 'step'); }); });
		function today() { go(0, 'step'); plot.focus({ preventScroll: true }); }
		back.addEventListener('click', today); K.$('[data-testid="mp.home.dockToday"]').addEventListener('click', today);
		ends.forEach(function (b) { b.addEventListener('click', function () { go(Number(b.dataset.month), 'step'); }); });
		P.loans.forEach(function (l, i) { var p = K.$('.hm-pill', loans[i]); if (p) p.addEventListener('click', function () { go(l.atMonth, 'step'); }); });

		/* along the line, by a finger, a mouse or the keys */
		var held = false;
		function along(e) { var r = plot.getBoundingClientRect(); go(Math.round((e.clientX - r.left) / r.width * last), 'slide'); }
		plot.addEventListener('pointerdown', function (e) { held = true; plot.setPointerCapture(e.pointerId); along(e); });
		plot.addEventListener('pointermove', function (e) { if (held) along(e); });
		['pointerup', 'pointercancel'].forEach(function (n) { plot.addEventListener(n, function () { held = false; }); });
		plot.addEventListener('keydown', function (e) {
			var by = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 12, PageDown: -12, Home: -last, End: last }[e.key];
			if (by === undefined) return;
			e.preventDefault(); go(at + by, 'slide');
		});
		var gone = false;
		function docked() { dock.classList.toggle('on', gone && at > 0); }
		new IntersectionObserver(function (s) { gone = !s[s.length - 1].isIntersecting; docked(); }, { rootMargin: '0px 0px 1000000px 0px' }).observe(K.$('.hm-past'));

		go(0, 'rest');
		arrive([stat.maturity]);
		K.onPlay(function () { K.scroller.scrollTop = 0; go(0, 'rest'); arrive([stat.maturity]); K.later(function () { go(24, 'step'); }, 500); });
	}
})();
