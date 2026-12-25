/* 2a, Follow the money. One gesture everywhere: lift, travel, settle, return. Every piece is a node that already sits in its
   resting place, so K.stop() at any moment leaves the page true. */
(function () {
	'use strict';
	var after = [];
	function settle() { K.stop(); after.splice(0).forEach(function (go) { go(); }); }
	function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
	function box(n) { return n.getBoundingClientRect(); }
	function num(t) { return +String(t).replace(/[^\d.]/g, ''); }
	function toneOf(n) { return (String(n.className).match(/tone-c\d/) || ['tone-c1'])[0]; }
	/* the one gesture: `node` rests at its own place and is seen to come from `a`, lifting first */
	function fly(node, a, o) {
		var b = box(node); if (!b.width || !b.height) return Promise.resolve();
		o = o || {}; var fx = o.fx || 1, fy = o.fy || 1;
		var dx = (a.left - b.left) / fx, dy = (a.top - b.top) / fy, sx = a.width / b.width, sy = a.height / b.height, up = (o.lift == null ? 7 : o.lift) / fy, rest = o.rest || 'none';
		return K.play(node, [
			{ transform: 'translate(' + dx + 'px,' + dy + 'px) scale(' + sx + ',' + sy + ')', easing: K.ease.smooth },
			{ transform: 'translate(' + dx + 'px,' + (dy - up) + 'px) scale(' + sx + ',' + sy + ')', offset: 0.22, easing: 'cubic-bezier(0.45, 0, 0.15, 1)' },
			{ transform: rest }
		], o.ms || 560, { delay: o.delay || 0, easing: 'linear' });
	}
	function goTo(node, b, o) {
		var a = box(node); o = o || {}; if (!a.width) return Promise.resolve();
		var dx = b.left - a.left, dy = b.top - a.top;
		return K.play(node, [{ transform: 'none' }, { transform: 'translateY(' + -(o.lift || 5) + 'px)', offset: 0.2 }, { transform: 'translate(' + dx + 'px,' + dy + 'px) scale(' + b.width / a.width + ',' + b.height / a.height + ')' }], o.ms || 400, { delay: o.delay || 0, easing: 'cubic-bezier(0.45, 0, 0.15, 1)', fill: 'both' });
	}
	/* what stands after `node` on the page slides from where it was: called before the change, returns the play */
	function below(node, ms) {
		var list = [];
		for (var n = node; n && n.id !== 'main' && n.id !== 'device' && n !== document.body; n = n.parentElement) for (var s = n.nextElementSibling; s; s = s.nextElementSibling) if (box(s).height || getComputedStyle(s).display === 'contents') add(s);
		function add(s) { if (getComputedStyle(s).display === 'contents') Array.prototype.forEach.call(s.children, add); else if (!/TEMPLATE|SCRIPT/.test(s.tagName)) list.push([s, box(s).top, box(s).left]); }
		return function () {
			list.forEach(function (x) { var d = x[1] - box(x[0]).top; if (Math.abs(d) > 0.5 && Math.abs(x[2] - box(x[0]).left) < 1) K.play(x[0], [{ transform: 'translateY(' + d + 'px)' }, { transform: 'none' }], ms); });
		};
	}
	var live = el('p', 'sr-only'); live.setAttribute('role', 'status'); (K.$('.adp') || K.$('#main') || document.body).appendChild(live);

	/* ---- Assets, By kind ---- */
	var kinds = K.$('[data-testid="mp.list.kinds"]');
	function kindOf(b) { return b.dataset.kind; }
	function group(id) { return (K.data.groups || []).filter(function (g) { return g.id === id; })[0]; }
	function piecesFor(wrap, id) {
		var g = group(id), body = wrap.querySelector('.l5-kbody'), rows = K.$$('.rr', body), more = body.querySelector('.l5-more'), total = +g.total.amount, at = 0;
		var fall = el('div', 'fm-fall'); fall.setAttribute('aria-hidden', 'true'); wrap.appendChild(fall);
		var tone = 'tone-' + g.tone, worth = rows.map(function (r, i) { var d = g.rows[i], m = d.alt && d.alt.currency === 'GBP' ? d.alt : d.fig; return +m.amount; });
		if (more) worth.push(Math.max(0, total - worth.reduce(function (s, v) { return s + v; }, 0)));
		worth.forEach(function (v, i) {
			var p = el('i', tone); p.style.left = 100 * at / total + '%'; p.style.width = 'calc(' + 100 * v / total + '% - 2px)'; p.dataset.at = at / total; p.dataset.part = v / total; at += v; fall.appendChild(p);
		});
		fall.place = function () { var t = box(wrap).top; rows.concat(more ? [more] : []).forEach(function (r, i) { var b = box(r); fall.children[i].style.top = (r === more ? b.top - t + 10 : b.bottom - t - 14) + 'px'; }); };
		fall.place();
		return fall;
	}
	addEventListener('resize', function () { K.$$('.fm-fall').forEach(function (f) { if (f.place) f.place(); }); });
	function part(fill, p) { var b = box(fill), w = Math.max(b.width, 4); return { left: b.left + w * p.dataset.at, top: b.top, width: Math.max(1, w * p.dataset.part), height: b.height }; }
	function press(button) {
		settle();
		var kt = button.closest('.l5-kt'), nav = kt.parentElement, was = K.$('.l5-kt.open', nav), id = kindOf(button), opening = was !== kt; nav.classList.add('fm-nav');
		var ms = 420, tops = K.$$('.l5-kt', nav).map(function (n) { return box(n).top; }), first = nav.querySelector('.l5-kt'), slide = below(first, ms), leaving = null;
		if (was) {
			leaving = was.nextElementSibling; var top = box(leaving).top - box(nav).top; was.classList.remove('open'); K.$('.l5-kth', was).setAttribute('aria-expanded', 'false');
			leaving.classList.add('fm-leaving'); leaving.style.top = top + 'px';
			after.push(function () { leaving.remove(); });
		}
		var wrap = null, fall = null;
		if (opening) {
			var from = K.state('open-' + id), body = from && from.querySelector('.l5-kbody'); if (!body) return;
			kt.classList.add('open'); button.setAttribute('aria-expanded', 'true'); button.setAttribute('aria-controls', body.id);
			wrap = el('div', 'fm-wrap'); wrap.appendChild(body); kt.after(wrap); fall = piecesFor(wrap, id);
			var y = box(button).top, edge = K.scroller ? box(K.scroller).top + 8 : 8; if (y < edge && K.scroller) K.scroller.scrollTop += y - edge - 60;
		}
		live.textContent = opening ? group(id).name + ' opened into its records' : group(id).name + ' closed';
		var stood = tops[K.$$('.l5-kt', nav).indexOf(kt)] - box(kt).top;
		if (leaving) leaving.style.top = box(was).bottom - box(nav).top + 'px';
		if (opening) {
			K.play(wrap.querySelector('.l5-kbody'), [{ clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0% 0)' }], ms);
			var fill = K.$('.l5-bar > span', kt);
			Array.prototype.forEach.call(fall.children, function (p, i) { fly(p, part(fill, p), { delay: i * 30, ms: 540, lift: 8 }); });
		}
		if (leaving) {
			var f2 = K.$('.l5-bar > span', was), old = leaving.querySelector('.fm-fall');
			/* the header the pieces go back to keeps its own place, or slides with the list: aim at where it will rest */
			var done = Promise.all(Array.prototype.map.call(old.children, function (p) { return goTo(p, part(f2, p), { ms: 280, lift: 2 }); }));
			f2.style.visibility = 'hidden'; var gone = false, show = function () { if (gone) return; gone = true; f2.style.visibility = ''; leaving.remove(); };
			after.push(show); done.then(function () { if (!K.reduced()) show(); }); if (K.reduced()) show();
			K.play(leaving.querySelector('.l5-kbody'), [{ clipPath: 'inset(0 0 0% 0)' }, { clipPath: 'inset(0 0 100% 0)' }], ms, { fill: 'both' });
		}
		/* everything is measured where it rests; only now does the list slide, and what opened slides with its heading */
		slide();
		if (wrap && Math.abs(stood) > 0.5) K.play(wrap, [{ transform: 'translateY(' + stood + 'px)' }, { transform: 'none' }], ms);
	}
	if (kinds) {
		kinds.addEventListener('click', function (e) { var b = e.target.closest('.l5-kth'); if (b) press(b); });
	}

	/* ---- Assets and Debts: the part bar ---- */
	var chart = K.$('[data-testid="mp.parts.chart"]');
	var bar = function () { return K.$('.pc-bar', chart); }, segs = function () { return K.$$('.pc-seg', chart); }, rowsOf = function () { return K.$$('.pc-lrow', chart); };
	function clear() {
		segs().forEach(function (s) { s.classList.remove('fm-up'); }); rowsOf().forEach(function (r) { r.classList.remove('on'); r.setAttribute('aria-pressed', 'false'); });
		K.$$('.fm-slot,.fm-say', chart).forEach(function (n) { n.remove(); }); var l = K.$('.fm-lab', chart); if (l) l.classList.remove('fm-on');
	}
	function labels() { var l = K.$('.pc-barl', chart); if (l && !l.parentElement.classList.contains('fm-lab')) { var w = el('div', 'fm-lab'); l.before(w); w.appendChild(l); } return l && l.parentElement; }
	function choose(id) {
		settle();
		var seg = segs().filter(function (s) { return s.dataset.part === id; })[0], row = rowsOf().filter(function (r) { return r.dataset.part === id; })[0]; if (!seg || !row) return;
		var again = seg.classList.contains('fm-up'), old = K.$('.pc-seg.fm-up', chart), oldRow = K.$('.pc-lrow.on', chart), from = old && box(old), sw = oldRow && box(K.$('.pc-sw', oldRow));
		clear();
		if (old) { K.play(old, [{ transform: 'translateY(-9px)' }, { transform: 'none' }], 260); if (again) { live.textContent = 'Nothing picked'; return; } }
		var rest = box(seg), home = box(bar()), slot = el('span', 'fm-slot'); slot.style.left = rest.left - home.left + 'px'; slot.style.width = rest.width + 'px'; bar().appendChild(slot);
		seg.classList.add('fm-up'); row.classList.add('on'); row.setAttribute('aria-pressed', 'true');
		rowsOf().forEach(function (r) { r.tabIndex = r === row ? 0 : -1; });
		var lab = labels(), name = K.$('.pc-ln .mp-sub', row).textContent, say = el('span', 'fm-say', name + ' · ' + K.$('.pc-lv .mp-sub', row).textContent + ' · ' + K.$('.pc-ls', row).textContent);
		lab.classList.add('fm-on'); lab.appendChild(say); var room = box(lab).width, w = box(say).width; if (w > room) { say.textContent = K.$('.pc-lv .mp-sub', row).textContent + ' · ' + K.$('.pc-ls', row).textContent; w = box(say).width; }
		say.style.left = Math.max(0, Math.min(room - w, rest.left - home.left + rest.width / 2 - w / 2)) + 'px';
		live.textContent = row.getAttribute('aria-label') || name;
		K.play(seg, [{ transform: 'none' }, { transform: 'translateY(-9px)' }], 260, { easing: K.ease.snappy });
		/* its colour goes down to the row that explains it */
		var small = { left: rest.left + rest.width / 2 - Math.min(rest.width, 60) / 2, top: rest.top, width: Math.min(rest.width, 60), height: rest.height };
		fly(K.$('.pc-sw', row), small, { ms: 420, lift: 9 });
		K.play(say, [{ transform: 'translateY(-8px)' }, { transform: 'none' }], 260);
	}
	/* who owns each piece of each part, from the records' own notes; a joint record is halves */
	var people = ['akash', 'mashu', 'mani'];
	function cross() {
		var out = [];
		(K.data.groups || []).forEach(function (g) { (g.rows || []).forEach(function (r) {
			var m = r.alt && r.alt.currency === 'GBP' ? r.alt : r.fig, v = +(m && m.amount) || 0, first = String(r.note || '').toLowerCase(), who = people.filter(function (p) { return first.indexOf(p) >= 0; });
			if (first.indexOf('joint') >= 0) who = ['akash', 'mashu']; if (!who.length) who = ['akash'];
			var kind = K.page === 'assets' ? g.id : r.id; who.forEach(function (p) { if (v) out.push({ kind: kind, who: p, v: v / who.length }); });
		}); });
		var sum = {}; out.forEach(function (x) { var k = x.kind + '|' + x.who; sum[k] = (sum[k] || 0) + x.v; });
		return Object.keys(sum).map(function (k) { return { kind: k.split('|')[0], who: k.split('|')[1], v: sum[k] }; });
	}
	/* where each piece sits when the bar is split by `by`: inside that part, in the other's order */
	function spots(by, pieces, list) {
		var home = box(bar()), out = {};
		list.forEach(function (s) {
			var b = box(s), mine = pieces.filter(function (p) { return p[by] === s.dataset.part; }), all = mine.reduce(function (t, p) { return t + p.v; }, 0), at = b.left - home.left;
			mine.forEach(function (p) { var w = b.width * p.v / all; out[p.kind + '|' + p.who] = { left: at, width: Math.max(1, w - 1) }; at += w; });
		});
		return out;
	}
	var base = null;
	function regroup(button) {
		settle();
		if (button.classList.contains('on')) return;
		var toWho = K.$$('.mp-seg-i', chart).indexOf(button) === 1, was = toWho ? 'kind' : 'who', now = toWho ? 'who' : 'kind', pieces = cross();
		clear();
		var a = spots(was, pieces, segs()), tones = {}; if (!base) base = K.$('.pc-cols', chart).cloneNode(true);
		if (toWho) { regroup.tones = {}; segs().forEach(function (s) { regroup.tones[s.dataset.part] = toneOf(s); }); } tones = regroup.tones || {};
		var slide = below(chart, 420), next = toWho ? K.state(K.page === 'assets' ? 'owner' : 'member').querySelector('[data-testid="mp.parts.chart"] .pc-cols') : base.cloneNode(true);
		K.$('.pc-cols', chart).replaceWith(next); labels();
		K.$$('.mp-seg-i', chart).forEach(function (b) { b.classList.toggle('on', b === button); b.setAttribute('aria-pressed', b === button); });
		var p = K.$('.pc-cht p', chart); if (p && p.firstChild) p.firstChild.nodeValue = p.textContent.replace(/by \w+\./, 'by ' + button.textContent.toLowerCase() + '.');
		live.textContent = 'Split by ' + button.textContent.toLowerCase();
		slide(); if (K.reduced()) return;
		var b = spots(now, pieces, segs()), mix = el('div', 'fm-mix'), landed = [];
		bar().appendChild(mix); after.push(function () { mix.remove(); });
		Object.keys(b).forEach(function (k, i) {
			if (!a[k]) return; var n = el('i', tones[k.split('|')[0]]); n.style.left = b[k].left + 'px'; n.style.width = b[k].width + 'px'; mix.appendChild(n);
			var d = a[k].left - b[k].left, s = a[k].width / b[k].width, up = i % 2 ? 12 : -12;
			landed.push(K.play(n, [{ transform: 'translateX(' + d + 'px) scaleX(' + s + ')' }, { transform: 'translate(' + d + 'px,' + up + 'px) scaleX(' + s + ')', offset: 0.22 }, { transform: 'translate(0,' + up + 'px)', offset: 0.75 }, { transform: 'none' }], 640, { easing: 'cubic-bezier(0.45, 0, 0.15, 1)', fill: 'both' }));
		});
		/* then each new part closes over its pieces, left to right, in its own colour */
		segs().forEach(function (s) { K.play(s, [{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], 160, { delay: 640 }); });
		Promise.all(landed).then(function () { if (!mix.parentElement) return; bar().insertBefore(mix, bar().firstChild); mix.style.zIndex = 0; segs().forEach(function (s) { s.style.position = 'relative'; s.style.zIndex = 1; }); K.later(function () { mix.remove(); }, 200); });
	}
	if (chart) {
		labels();
		chart.addEventListener('click', function (e) {
			var sw = e.target.closest('.mp-seg-i'), r = e.target.closest('.pc-lrow'), b = e.target.closest('.pc-bar');
			if (sw) return regroup(sw); if (r) return choose(r.dataset.part);
			if (b) { var x = e.clientX, near = segs().map(function (s) { var q = box(s); return [Math.max(q.left - x, x - q.right, 0), s]; }).sort(function (m, n) { return m[0] - n[0]; })[0]; choose(near[1].dataset.part); }
		});
		chart.addEventListener('keydown', function (e) {
			var r = e.target.closest('.pc-lrow'), all = rowsOf(), i = all.indexOf(r), d = { ArrowDown: 1, ArrowUp: -1 }[e.key];
			if (r && d) { e.preventDefault(); var n = all[Math.max(0, Math.min(all.length - 1, i + d))]; all.forEach(function (x) { x.tabIndex = x === n ? 0 : -1; }); n.focus(); }
		});
	}
	/* Esc sends back whatever is out: the part picked, or else the kind that is open */
	document.addEventListener('keydown', function (e) {
		if (e.key !== 'Escape') return;
		var up = chart && K.$('.pc-seg.fm-up', chart), open = kinds && K.$('.l5-kt.open .l5-kth', kinds);
		if (up) choose(up.dataset.part); else if (open) { press(open); open.focus({ preventScroll: true }); }
	});
	window.FM = { settle: settle, el: el, box: box, num: num, fly: fly, clear: function () { if (chart) clear(); }, live: live, after: after };
})();
/* Home: ours and owed, the loans and the kinds */
(function () {
	'use strict';
	var F = window.FM, el = F.el, box = F.box, fly = F.fly, card = K.page === 'home' && K.$('.hm-loans'), loans = [], total = 0, owe, pressBar, two, halves = [], backHome;
	function list(n) { return Array.prototype.slice.call(n.children); }
	/* the pieces leave for the loans' own bars, or come home from them */
	function loansGo(out, from, hollow, home) {
		if (out) {
			hollow.classList.add('fm-out');
			loans.forEach(function (l, i) { fly(l.fill, from[i], { fy: 0.4, delay: i * 40, ms: 640 }); });
		} else {
			hollow.classList.remove('fm-out');
			home.forEach(function (n, i) { fly(n, box(loans[i].fill), { delay: i * 30, ms: 480, lift: 4 }); });
		}
	}
	function cardPress() {
		F.settle();
		var out = pressBar.getAttribute('aria-expanded') !== 'true';
		if (out) heroPress(null);
		pressBar.setAttribute('aria-expanded', out);
		F.live.textContent = out ? 'What is owed, split into its loans' : 'The loans are back in one bar';
		loansGo(out, list(owe).map(box), owe, list(owe));
	}
	function heroPress(b) {
		halves.forEach(function (h, i) {
			var was = h.getAttribute('aria-pressed') === 'true', on = h === b && !was, piece = two.children[i];
			h.setAttribute('aria-pressed', on);
			h.textContent = on ? h.dataset.full : h.dataset.rest;
			if (on === was) return;
			/* what came from the navy card keeps its red on the loans' bars until it goes back */
			if (i === 1) card.classList.toggle('fm-owing', on);
			if (i === 0) {
				piece.classList.toggle('fm-up', on);
				K.play(piece, [{ transform: on ? 'none' : 'translateY(-5px)' }, { transform: on ? 'translateY(-5px)' : 'none' }], 240, { easing: K.ease.snappy });
				return;
			}
			var r = box(piece), at = 0;
			if (on) loansGo(true, loans.map(function (l) { var w = r.width * l.v / total, q = { left: r.left + at, top: r.top, width: Math.max(2, w), height: r.height }; at += w; return q; }), piece);
			else loansGo(false, null, piece, [piece]);
		});
	}
	if (card) {
		loans = K.$$('.hm-loan', card).map(function (n) { return { v: F.num(K.$('.hm-v', n).textContent), fill: K.$('.hm-bar i', n) }; });
		total = loans.reduce(function (t, l) { return t + l.v; }, 0);
		pressBar = el('button', 'fm-press');
		pressBar.type = 'button';
		pressBar.setAttribute('aria-expanded', 'false');
		pressBar.setAttribute('aria-label', 'What is owed in one bar: split it into its loans');
		owe = el('span', 'fm-owe');
		loans.forEach(function (l) { var i = el('i'); i.style.flexGrow = l.v / total; owe.appendChild(i); });
		pressBar.appendChild(owe);
		K.$('.hm-sub', card).after(pressBar);
		pressBar.addEventListener('click', cardPress);
		var split = K.$('.hm-split'), old = split && K.$('.hm-two', split);
		if (old) {
			var share = parseFloat(K.$('i', old).style.transform.replace(/[^\d.]/g, '')) || 27;
			two = el('span', 'fm-two');
			two.setAttribute('aria-hidden', 'true');
			['ours', 'owed'].forEach(function (k, i) { var p = el('i', k); p.style.width = (i ? share : 100 - share) + '%'; two.appendChild(p); });
			halves = K.$$(':scope > div > span', split).map(function (w, i) {
				var b = el('button', 'fm-half', w.textContent);
				b.type = 'button';
				b.setAttribute('aria-pressed', 'false');
				b.dataset.rest = w.textContent;
				b.dataset.full = i ? K.$('[data-testid="mp.home.owed"]').textContent.trim() + ' owed, in ' + loans.length + ' loans' : K.$('[data-testid="mp.home.net"]').textContent.trim() + ' ours';
				w.replaceWith(b);
				b.addEventListener('click', function () {
					F.settle();
					pressBar.setAttribute('aria-expanded', 'false');
					owe.classList.remove('fm-out');
					heroPress(b);
					F.live.textContent = b.textContent;
				});
				return b;
			});
			old.replaceWith(two);
		}
		/* the ring: a part lifts out of the ring and its colour goes to its line */
		var own = K.$('.hm-own'), mid = K.$('.hm-mid', own), arcs = K.$$('.hm-arc', own), kinds = K.$$('.hm-kr', own), first = [K.$('span', mid).textContent, K.$('b', mid).textContent];
		var pick = function (n) {
			F.settle();
			var row = kinds[n], on = !!row && row.getAttribute('aria-pressed') !== 'true';
			kinds.forEach(function (r, i) {
				var me = on && i === n, was = r.classList.contains('on'), c = arcs[i];
				r.classList.toggle('on', me);
				r.setAttribute('aria-pressed', me);
				if (!c) return;
				var s = -parseFloat(c.style.strokeDashoffset), l = parseFloat(c.style.strokeDasharray), a = 2 * Math.PI * (s + l / 2) / 1000, out = 'translate(' + 5 * Math.cos(a) + 'px,' + 5 * Math.sin(a) + 'px)';
				c.style.transform = me ? out : '';
				if (me !== was) K.play(c, [{ transform: me ? 'none' : out }, { transform: me ? out : 'none' }], 280, { easing: K.ease.snappy });
				if (!me) return;
				var q = box(K.$('svg', own)), R = q.width * 49 / 120, t = a - Math.PI / 2;
				fly(K.$('.hm-sw', r), { left: q.left + q.width / 2 + R * Math.cos(t) - 9, top: q.top + q.height / 2 + R * Math.sin(t) - 9, width: 18, height: 18 }, { ms: 460 });
			});
			K.$('span', mid).textContent = on ? K.$('.hm-n', row).textContent : first[0];
			K.$('b', mid).textContent = on ? K.$('.hm-pc', row).textContent : first[1];
			F.live.textContent = on ? K.$('.hm-n', row).textContent + ', ' + K.$('.hm-v', row).textContent : '';
		};
		kinds.forEach(function (r, i) { r.addEventListener('click', function () { pick(i); }); });
		K.$$('.hm-hit', own).forEach(function (h, i) { h.addEventListener('click', function () { pick(i); }); });
		backHome = function () {
			if (pressBar.getAttribute('aria-expanded') === 'true') cardPress();
			if (halves.some(function (h) { return h.getAttribute('aria-pressed') === 'true'; })) { F.settle(); heroPress(null); }
			if (K.$('.hm-kr.on', own)) pick(-1);
		};
		document.addEventListener('keydown', function (e) { if (e.key === 'Escape') backHome(); });
	}
	/* the pieces come together once, when the bar is first seen; the figures never wait */
	function gather(all) { all.forEach(function (n, i) { K.play(n, [{ transform: 'translate(' + (i ? -10 : 0) + 'px,-12px)' }, { transform: 'none' }], 360, { delay: Math.min(i, 7) * 40 }); }); }
	var bars = [K.$('.pc-bar'), owe, two].filter(Boolean);
	bars.forEach(function (n) { K.seen(n, function () { gather(list(n)); }); });
	K.onPlay(function () {
		F.settle();
		if (backHome) backHome();
		var open = K.$('.l5-kt.open .l5-kth'), seg = K.$('.pc-segc .mp-seg-i');
		if (open) open.click();
		if (seg && !seg.classList.contains('on')) seg.click();
		F.clear();
		F.settle();
		bars = [K.$('.pc-bar'), owe, two].filter(Boolean);
		bars.forEach(function (n) { gather(list(n)); });
	});
})();
