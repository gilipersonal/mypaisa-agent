/* 3b, It climbs. One drawing does all of it: a short run where the figure was, the climb or the drop, and the ledge it
   stands on now. Height is the per cent it moved, on one scale a page. */
(function () {
	'use strict';
	var NS = 'http://www.w3.org/2000/svg', desk = K.device === 'desk', home = K.page === 'home', app = K.$('.mp-app') || document.body;
	var masked = false, FLAT = 8, hits = [], tip = null, arrivals = [];
	/* px for 100%, the same for every slope of a kind on the page */
	var SCALE = home ? (desk ? 50 : 38) : (desk ? 40 : 34), LOAN = 24;

	/* ---- small helpers ---- */
	function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
	function sv(tag, at) { var n = document.createElementNS(NS, tag); Object.keys(at || {}).forEach(function (k) { n.setAttribute(k, at[k]); }); return n; }
	function put(at) { for (var i = 1; i < arguments.length; i++) if (arguments[i]) at.appendChild(arguments[i]); return at; }
	function num(f) { return Number(f && f.amount != null ? f.amount : f); }
	function cash(n) { return masked ? '\u00a3\u2022\u2022\u2022\u2022' : K.pounds(n); }
	function short(n) { return masked ? '\u00a3\u2022\u2022\u2022\u2022' : n >= 1000 ? '\u00a3' + (n / 1000).toFixed(1) + 'k' : K.pounds(n); }
	function pct(p) { var n = Math.abs(p) * 100; return (n >= 10 || n === 0 ? Math.round(n) : n.toFixed(1).replace('.0', '')) + '%'; }
	function arrow(up) { return put(sv('svg', { viewBox: '0 0 11 10', 'class': 'rf-a', 'aria-hidden': 'true' }), sv('path', { d: up ? 'M5.5 1.2 10 8.8H1Z' : 'M5.5 8.8 1 1.2h9Z' })); }
	function tall(p, per) { return masked ? FLAT : Math.abs(p) * per; }

	/* ---- the slope ---- */
	/* o: p, the share it moved by (-0.05 is a fall of 5%); good, what that means here; r, the climb's width; per, its scale; soon, not made yet */
	function Slope(o, inner) {
		var n = el('span', 'rf ' + (o.good ? 'rf-good' : 'rf-bad') + (o.p < 0 ? ' falls' : '') + (o.soon ? ' rf-soon' : ''));
		n.o = o; n.t = el('span', 'rf-t'); n.g = el('span', 'rf-g'); n.g.setAttribute('aria-hidden', 'true');
		n.s = sv('svg'); n.f = sv('path', { 'class': 'rf-fill' }); n.l = sv('path', { 'class': 'rf-line' });
		put(n.s, n.f, n.l); put(n.g, n.s, el('i', 'rf-l')); put(n.t, inner); put(n, n.g, n.t); shape(n); return n;
	}
	function shape(n) {
		var o = n.o, run = 6, r = o.r || 18, w = run + r, h = tall(o.p, o.per || SCALE), H = h + 3, up = o.p >= 0, a = up ? h + 1.5 : 1.5, b = up ? 1.5 : h + 1.5;
		n.h = h; n.r = r; n.w = w;
		n.style.setProperty('--h', h.toFixed(2) + 'px'); n.style.setProperty('--w', w + 'px');
		n.s.setAttribute('width', w); n.s.setAttribute('height', H.toFixed(2)); n.s.setAttribute('viewBox', '0 0 ' + w + ' ' + H.toFixed(2));
		n.l.setAttribute('d', 'M1.5 ' + a + 'H' + run + 'L' + w + ' ' + b);
		n.f.setAttribute('d', 'M1.5 ' + a + 'H' + run + 'L' + (w + 0.5) + ' ' + b + 'V' + H + 'H1.5Z');
	}
	var GO = 'cubic-bezier(0.5, 0, 0.2, 1)';
	/* the line climbs, the figure rides on its tip, then the ledge runs out under it */
	function climb(n, wait, ms) {
		if (!n.isConnected || !n.offsetWidth) return;
		var T = n.offsetWidth, up = n.o.p >= 0, o = { delay: wait || 0, easing: 'linear' }, d = ms || 720;
		function cut(x) { return 'inset(-4px ' + x + 'px -4px -4px)'; }
		K.play(n.g, [{ clipPath: cut(T - 6), easing: GO }, { clipPath: cut(T - n.w), offset: 0.66, easing: K.ease.smooth }, { clipPath: cut(-4) }], d, o);
		K.play(n.t, [{ transform: 'translate(' + -n.r + 'px,' + (up ? n.h : -n.h) + 'px)', easing: GO }, { transform: 'none', offset: 0.66 }, { transform: 'none' }], d, o);
	}
	/* a slope's figure: its arrow, then its words */
	function figure(up, text, said) { var f = document.createDocumentFragment(); return put(f, arrow(up), el('span', 'sr-only', said), el('span', 'rf-n', text)); }

	/* ---- was and is ---- */
	function sum(d) { return (d.p >= 0 ? '\u25b2 ' : '\u25bc ') + (masked ? '' : cash(Math.abs(d.now - d.was)) + ' ') + d.word + (masked ? '' : ', ' + (d.pct || pct(d.p)) + ' ' + (d.of || 'of what went in')); }
	function shut(back) { if (!tip) return; var t = tip; tip = null; t.by.setAttribute('aria-expanded', 'false'); t.node.remove(); if (back) t.by.focus(); }
	function show(by, d) {
		var same = tip && tip.by === by; shut(); if (same) return;
		var up = d.p >= 0, h = masked ? 14 : Math.min(120, Math.abs(d.p) * 64), n = el('div', 'rf-tip ' + (d.good ? 'rf-good' : 'rf-bad')), big = el('div', 'rf-big');
		n.setAttribute('role', 'status'); n.style.setProperty('--h', h + 'px');
		function end(cls, label, v, high) { return put(el('div', 'rf-end ' + cls + (high ? ' high' : '')), el('small', '', label), el('b', '', cash(v)), el('i')); }
		var a = up ? h + 1.5 : 1.5, b = up ? 1.5 : h + 1.5, H = h + 3, s = sv('svg', { width: 44, height: H, viewBox: '0 0 44 ' + H, 'aria-hidden': 'true' });
		put(s, sv('path', { 'class': 'rf-fill', d: 'M-0.5 ' + a + 'L44.5 ' + b + 'V' + H + 'H-0.5Z' }), sv('path', { 'class': 'rf-line', d: 'M0 ' + a + 'L44 ' + b }));
		var was = end('was', d.wasL, d.was, !up), now = end('is', d.nowL, d.now, up);
		put(big, was, s, now); put(n, el('p', 'rf-say', sum(d)), big, d.note && el('p', 'rf-note', d.note)); app.appendChild(n);
		var r = by.getBoundingClientRect(), W = innerWidth, side = W < 700 ? 16 : 12, low = innerHeight - (desk ? 12 : 116), nh = n.offsetHeight, nw = n.offsetWidth;
		var y = r.bottom + 8 + nh <= low ? r.bottom + 8 : Math.max(70, r.top - 8 - nh);
		n.style.left = Math.max(side, Math.min(W - side - nw, r.width > 200 ? r.left : r.right - nw + 8)) + 'px'; n.style.top = y + 'px';
		tip = { by: by, node: n }; by.setAttribute('aria-expanded', 'true');
		K.play(n, [{ opacity: 0, transform: 'translateY(' + (y < r.top ? 6 : -6) + 'px)' }, { opacity: 1, transform: 'none' }], 160);
		var move = now.querySelectorAll('small,b');
		K.play(s, [{ clipPath: 'inset(-4px 44px -4px -4px)' }, { clipPath: 'inset(-4px -4px -4px -4px)' }], 420, { easing: GO });
		K.play(now.querySelector('i'), [{ clipPath: 'inset(-4px 100% -4px 0)' }, { clipPath: 'inset(-4px 0 -4px 0)' }], 300, { delay: 380 });
		Array.prototype.forEach.call(move, function (m) { K.play(m, [{ transform: 'translate(-44px,' + (up ? h : -h) + 'px)' }, { transform: 'none' }], 420, { easing: GO }); });
	}
	document.addEventListener('keydown', function (e) { if (e.key === 'Escape') shut(true); });
	document.addEventListener('pointerdown', function (e) { if (tip && !e.target.closest('.rf-tip, .rf-hit')) shut(); });
	addEventListener('scroll', function () { shut(); }, true);

	/* a press on a slope: a real button laid over it, 44 px at the least; `get` gives was and is, at the moment it is pressed */
	function hit(box, over, name, get, grow) {
		var b = el('button', 'rf-hit'); b.type = 'button'; b.setAttribute('aria-expanded', 'false');
		b.addEventListener('click', function (e) { e.stopPropagation(); e.preventDefault(); show(b, get()); });
		box.appendChild(b); hits.push({ b: b, box: box, over: over, name: name, grow: grow }); return b;
	}
	function place() {
		hits = hits.filter(function (h) { return h.b.isConnected; });
		hits.forEach(function (h) {
			var o = typeof h.over === 'function' ? h.over() : h.over, a = o && o.isConnected ? o.getBoundingClientRect() : null, c = h.box.getBoundingClientRect(), s = getComputedStyle(h.box);
			h.b.hidden = !a || !a.width; if (h.b.hidden) return;
			var w = Math.max(44, a.width + 8), t = Math.max(44, a.height + 4), y = h.grow === 'up' ? a.bottom - t + 2 : (a.top + a.bottom - t) / 2;
			h.b.style.cssText = 'left:' + (a.right + 4 - w - c.left - parseFloat(s.borderLeftWidth)) + 'px;top:' + (y - c.top - parseFloat(s.borderTopWidth)) + 'px;width:' + w + 'px;height:' + t + 'px';
			h.b.setAttribute('aria-label', h.name() + ' See where it was and where it is');
		});
	}
	/* each slope is climbed once, as it is seen */
	function arrive(nodes, first) {
		nodes.forEach(function (n, i) { var k = { n: n, wait: first + i * 90 }; arrivals.push(k); });
	}
	function watch() { arrivals.splice(0).forEach(function (k) { K.seen(k.n, function () { (k.n.go || climb)(k.n, k.wait); }); all.push(k); }); }
	var all = [];

	/* ================= Assets ================= */
	var D = K.data;
	function assets() {
		var by = {}; D.groups.forEach(function (g) { by[g.id] = g; });
		function step(t, way) { var s = t && t.steps.filter(function (x) { return x.way === way; })[0]; return s ? num(s.fig) : 0; }
		function worth(r) { return num(r.alt || r.fig); }
		function ways(r) { var o = {}; (r.moved || []).forEach(function (m) { o[m.way] = num(m.fig); }); return o; }
		/* what went in, on the records that say so: the trail's own figure, or for homes each value less its rise */
		function putIn(g) {
			if (g.trail) return step(g.trail, 'in');
			var v = 0; g.rows.forEach(function (r) { if (r.gain) v += worth(r); });
			return v - num(g.bar.rose || 0) + num(g.bar.fell || 0);
		}
		var R = desk ? 18 : 11;

		function kinds(card, fresh) {
			K.$$('.l5-kth', card).forEach(function (b) {
				var g = by[b.dataset.kind], box = K.$('.trl-pct', b), base = putIn(g), made = [];
				[['rose', 1, '.mp-up'], ['fell', -1, '.mp-dq']].forEach(function (w) {
					var old = K.$(w[2], box); if (!old || !g.bar[w[0]]) return;
					var much = num(g.bar[w[0]]), up = w[1] > 0, p = w[1] * much / base;
					var n = Slope({ p: p, good: up, r: R }, figure(up, short(much), up ? 'rose ' : 'fell ')); n.data = much; n.say = short; old.replaceWith(n); made.push(n);
				});
				if (fresh) arrive(made, 200);
			});
			story(K.$('.l5-kbody', card)); rows(K.$('.l5-kbody', card), fresh);
		}
		/* an open kind says it in figures: what went in, the climb, and the drop after it, in one line */
		function story(body) {
			var g = body && by[body.id.slice(3)]; if (!g || !(g.bar.rose || g.bar.fell)) return;
			var base = putIn(g), rose = num(g.bar.rose || 0), fell = num(g.bar.fell || 0), n = el('div', 'rf-story'), few = g.rows.filter(function (r) { return g.trail ? ways(r).in : r.gain; }).length;
			n.paint = function () {
				var up = masked ? 14 : rose / base * SCALE, down = masked ? 6 : fell / base * SCALE; n.textContent = '';
				var line = el('div', 'rf-line3'); n.style.setProperty('--h', up + 'px');
				function end(cls, label, v, lift) { var e = put(el('div', 'rf-end ' + cls), el('small', '', label), el('b', '', cash(v)), el('i')); e.style.setProperty('--h', lift + 'px'); return e; }
				function ramp(a, b, cls) { var w = 26, H = Math.max(a, b) + 3, s = sv('svg', { width: w, height: H, viewBox: '0 0 ' + w + ' ' + H, 'class': cls, 'aria-hidden': 'true' }); put(s, sv('path', { 'class': 'rf-fill', d: 'M-0.5 ' + (H - a - 1.5) + 'L' + (w + 0.5) + ' ' + (H - b - 1.5) + 'V' + H + 'H-0.5Z' }), sv('path', { 'class': 'rf-line', d: 'M0 ' + (H - a - 1.5) + 'L' + w + ' ' + (H - b - 1.5) })); return s; }
				put(line, end('was', 'Put in', base, 0), rose && ramp(0, up, 'rf-good'), rose && end('high rf-good', desk ? 'With the gains' : 'With gains', base + rose, up), fell && ramp(up, up - down, 'rf-bad'), fell && end('high rf-bad', desk ? 'After the losses' : 'After losses', base + rose - fell, up - down));
				put(n, line, el('p', 'rf-note', (masked ? '' : (rose ? '\u25b2 ' + pct(rose / base) + (fell ? ', then ' : ' ') : '') + (fell ? '\u25bc ' + pct(fell / base) + ' ' : '') + 'of what went in. ') + (few === g.rows.length ? '' : 'Only the ' + few + (g.id === 'property' ? ' homes' : '') + ' whose cost is on record.')));
			};
			n.go = function (x, wait) { var l = K.$('.rf-line3', n); K.play(l, [{ clipPath: 'inset(-4px 72% -4px 0)' }, { clipPath: 'inset(-4px 0 -4px 0)' }], 900, { delay: wait, easing: GO }); };
			n.paint(); body.insertBefore(n, body.firstChild); arrive([n], 60);
		}
		/* the records of an open kind: the per cent is the page's own figure */
		function rows(body, fresh) {
			if (!body) return; var made = [], g = by[body.id.slice(3)];
			K.$$('.rr', body).forEach(function (a) {
				var r = g.rows.filter(function (x) { return x.name === a.title && x.gain && a.textContent.indexOf(x.gain.pct) > -1; })[0], old = K.$('.trl-pct', a);
				if (!r || !old) return;
				var m = ways(r), up = r.gain.up, p = (up ? 1 : -1) * parseFloat(r.gain.pct) / 100, now = worth(r) + (m.out || 0), was = m.in || now / (1 + p);
				var n = Slope({ p: p, good: up, r: 18 }, figure(up, r.gain.pct, up ? 'rose ' : 'fell ')); old.className = ''; old.textContent = ''; old.appendChild(n); made.push(n);
				hit(body, n, function () { return r.name + (up ? ' rose ' : ' fell ') + r.gain.pct + '.'; }, function () { return { p: p, pct: r.gain.pct, good: up, was: was, now: now, wasL: 'Put in', nowL: m.out ? 'With its gains' : 'Now', word: up ? 'more' : 'less', note: m.out && !masked ? K.pounds(m.out) + ' of it is already paid out.' : '' }; });
			});
			arrive(made, fresh ? 120 : 200);
		}

		/* the lead: every rise and fall on record, against what went in on those records */
		var rose = 0, fell = 0, went = 0; D.groups.forEach(function (g) { if (!g.bar.rose && !g.bar.fell) return; rose += num(g.bar.rose || 0); fell += num(g.bar.fell || 0); went += putIn(g); });
		var gained = rose - fell, hero = K.$('.hero'), lead = Slope({ p: gained / went, good: gained >= 0, r: 30 }, figure(gained >= 0, K.pounds(gained), 'gained '));
		lead.data = gained; lead.say = cash; put(K.$('.bigr', hero), put(el('div', 'rf-lead'), lead, el('small', '', 'gained, where on record')));
		hit(hero, lead, function () { return 'What we own gained ' + (masked ? 'a hidden amount.' : K.pounds(gained) + ', ' + pct(gained / went) + ' of what went in.'); }, function () { return { p: gained / went, good: true, was: went, now: went + gained, wasL: 'Put in', nowL: 'Now', word: 'more', note: masked ? 'Where what went in is on record.' : K.pounds(rose) + ' rose and ' + K.pounds(fell) + ' fell. The rest of what we own has no cost on record, so it says nothing.' }; });
		lead.ms = 900; lead.go = function (n, w) { climb(n, w, 900); }; arrive([lead], 0);

		/* the waterfall */
		var T = D.trail, trail = K.$('.moneytrail'), base = step(T, 'in'), read = K.$('.trl-read', trail), list = K.$('.trl-rows', trail), head = K.$('.trl-h', trail), more = K.$('.ll-all', trail), rr = K.$('.rr', list).cloneNode(true);
		var marks = {}; K.$$('.trl-step', trail).forEach(function (s) { var w = K.$('.wm', s); marks[s.dataset.way] = w && w.cloneNode(true); });
		function clean(f) { return (f < 0 ? '\u2212' : '') + cash(Math.abs(f)); }
		K.$$('.trl-step', trail).forEach(function (s) {
			var way = s.dataset.way, up = way === 'up'; s.addEventListener('click', function () { pick(way); });
			if (!up && way !== 'down') return;
			var amt = step(T, way), a = K.$('.trl-a', s), bar = K.$('.trl-b', s), p = (up ? 1 : -1) * amt / base; a.textContent = '';
			if (desk) {
				put(a, figure(up, short(amt), up ? 'rose ' : 'fell ')); K.$('.rf-n', a).money = [amt, short];
				/* its bar is already on the picture's own scale of pounds: the climb goes from the last level to the next */
				var w = parseFloat(bar.style.width), h = parseFloat(bar.style.height), x = w * 0.42, y0 = up ? h - 1.5 : 1.5, y1 = up ? 1.5 : h - 1.5, g = sv('svg', { width: w, height: h, viewBox: '0 0 ' + w + ' ' + h });
				bar.classList.add('rf-in', up ? 'rf-good' : 'rf-bad');
				put(g, sv('path', { 'class': 'rf-fill', d: 'M0 ' + y0 + 'L' + x + ' ' + y1 + 'H' + w + 'V' + h + 'H0Z' }), sv('path', { 'class': 'rf-line', d: 'M1.5 ' + y0 + 'L' + x + ' ' + y1 + 'H' + (w - 1.5) })); bar.appendChild(g);
				bar.go = function (n, wait) {
					K.play(g, [{ clipPath: 'inset(-4px 100% -4px -4px)', easing: GO }, { clipPath: 'inset(-4px 58% -4px -4px)', offset: 0.6, easing: K.ease.smooth }, { clipPath: 'inset(-4px -4px -4px -4px)' }], 760, { delay: wait, easing: 'linear' });
					K.play(a, [{ transform: 'translate(calc(-50% - 20px),' + (up ? h : -h) + 'px)', easing: GO }, { transform: 'translate(-50%, 0)', offset: 0.6 }, { transform: 'translate(-50%, 0)' }], 760, { delay: wait, easing: 'linear' });
				}; arrive([bar], up ? 200 : 620);
			} else { var n = Slope({ p: p, good: up, r: 18 }, figure(up, K.pounds(amt), up ? 'rose ' : 'fell ')); n.data = amt; n.say = cash; a.className = 'trl-a'; a.appendChild(n); arrive([n], up ? 150 : 350); }
		});
		function behind(way) { return D.groups.filter(function (g) { return g.trail; }).reduce(function (l, g) { return l.concat(g.rows); }, []).map(function (r) { return { r: r, m: way === 'now' ? worth(r) : ways(r)[way] || 0 }; }).filter(function (x) { return x.m > 0; }).sort(function (a, b) { return b.m - a.m; }); }
		function pick(way, still) {
			var s = T.steps.filter(function (x) { return x.way === way; })[0], up = way === 'up', moved = up || way === 'down', amt = num(s.fig), p = (up ? 1 : -1) * amt / base, made = [];
			shut(); trail.way = way;
			K.$$('.trl-step', trail).forEach(function (b) { var on = b.dataset.way === way; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; if (on) K.$('.trl-behind', trail).setAttribute('aria-labelledby', b.id); });
			var old = K.$('.wm', read); if (old) old.remove();
			if (marks[way]) { var m = marks[way].cloneNode(true); m.classList.remove('wm-s'); read.insertBefore(m, read.firstChild); }
			K.$('.trl-t b', read).textContent = s.name; K.$('.trl-t .mp-foot', read).textContent = s.note[0].text + (moved && !masked ? (desk ? ', ' + pct(p) + ' of what went in' : ', ' + (up ? 'up ' : 'down ') + pct(p)) : '');
			var f = K.$('.trl-f', read); f.className = 'trl-f'; f.textContent = '';
			if (moved) { var n = Slope({ p: p, good: up, r: 24 }, figure(up, cash(amt), up ? 'rose ' : 'fell ')); f.appendChild(n); made.push(n); } else f.textContent = (way === 'out' ? '\u2212' : '') + cash(amt);
			var rows = behind(way), few = rows.slice(0, 3); list.textContent = '';
			head.textContent = s.name + ': ' + (rows.length > 3 ? 'the largest 3 of ' + rows.length : rows.length === 1 ? 'the one record' : 'all ' + rows.length);
			few.forEach(function (x) {
				var a = rr.cloneNode(true), r = x.r, w = ways(r), v = K.$('.rv', a), pic = K.$('.minipic', a), c = 'http://www.w3.org/2000/svg'; a.title = r.name; K.$('.rt .mp-w6', a).textContent = r.name; K.$('.rt .mp-foot', a).textContent = r.note;
				var share = r.pic && r.pic.kind === 'block' ? r.pic.share : w.in && !w.out ? Math.min(1, w.in / (w.in + (w.up || 0))) : 1; pic.textContent = '';
				put(pic, sv('rect', { x: 6, y: 6, width: 36, height: 38 * (1 - share), 'class': w.down ? 'm-down' : 'm-up' }), sv('rect', { x: 6, y: 6 + 38 * (1 - share), width: 36, height: 38 * share, 'class': way === 'rest' ? 'm-soft' : 'm-in' }));
				v.textContent = ''; list.appendChild(a);
				if (!moved) return void put(v, el('span', 'mp-sub mp-w6 nowrap', cash(x.m)));
				var q = (up ? 1 : -1) * x.m / w.in, n = Slope({ p: q, good: up, r: 18 }, figure(up, cash(x.m), up ? 'rose ' : 'fell ')); v.appendChild(n); made.push(n);
				hit(list, n, function () { return r.name + (up ? ' rose ' : ' fell ') + (r.gain ? r.gain.pct : pct(q)) + '.'; }, function () { return { p: q, pct: r.gain && r.gain.pct, good: up, was: w.in, now: w.in + (up ? 1 : -1) * x.m, wasL: 'Put in', nowL: w.out ? 'With its gains' : 'Now', word: up ? 'more' : 'less', note: '' }; });
			});
			more.hidden = rows.length <= 3; if (!more.hidden) more.firstChild.textContent = 'Show all ' + rows.length + ' records ';
			if (still) arrive(made, 250); else { place(); made.forEach(function (n, i) { climb(n, i * 90, i ? 640 : 760); }); }
		}
		var tabs = K.$('.trl-pic', trail);
		tabs.addEventListener('keydown', function (e) {
			var l = K.$$('.trl-step', trail), i = l.findIndex(function (b) { return b.dataset.way === trail.way; }), to = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: l.length - 1 }[e.key];
			if (to == null || !l[to]) return; e.preventDefault(); l[to].focus(); pick(l[to].dataset.way);
		});
		pick('up', true);
		hit(read, function () { return K.$('.trl-f .rf', read); }, function () { return trail.way === 'up' ? 'Investments and deposits rose.' : 'Investments and deposits fell.'; }, function () { var up = trail.way === 'up', a = step(T, trail.way); return { p: (up ? 1 : -1) * a / base, good: up, was: base, now: base + (up ? a : -a), wasL: 'Put in', nowL: up ? 'With the gains' : 'With the losses', word: up ? 'more' : 'less', note: '' }; });
		read.removeAttribute('aria-hidden');

		/* a kind opens into its records, as the page draws them */
		var card = K.$('.l5-kinds'), nav = K.$('nav', card), rest = Array.prototype.map.call(nav.childNodes, function (n) { return n.cloneNode(true); }), opened = null;
		function turn(kind) {
			shut(); opened = opened === kind ? null : kind; var from = opened ? K.$('.l5-kinds nav', K.state('open-' + opened)) : null;
			nav.replaceChildren.apply(nav, from ? Array.prototype.slice.call(from.childNodes) : rest.map(function (n) { return n.cloneNode(true); }));
			wire(false); var b = K.$('.l5-kth[data-kind="' + kind + '"]', nav); b.focus({ preventScroll: true }); if (masked) veil(true);
			place(); var mine = arrivals.splice(0); mine.forEach(function (k, i) { (k.n.go || climb)(k.n, 60 + i * 110, 700); });
			K.$('.sr-only[role="status"]', card).textContent = opened ? by[kind].name + ' opened into its records' : by[kind].name + ' closed';
		}
		function wire(fresh) { kinds(card, fresh); K.$$('.l5-kth', nav).forEach(function (b) { b.addEventListener('click', function () { turn(b.dataset.kind); }); }); }
		wire(true);
		return function () { if (trail.way) pick(trail.way, true); arrivals.length = 0; };
	}

	/* ================= Home ================= */
	function homePage() {
		var P = D.page, M = P.months, last = M.length - 1, now = 0, hero = K.$('.hm-panel'), own = K.$('.hm-owed', hero), dl = K.$('.hm-figs', own), o0 = num(M[0].owed), n0 = num(M[0].net), RW = desk ? 40 : 18;
		var box = el('div', 'rf-figs'); dl.replaceWith(box); box.appendChild(dl);
		var most = 0, deep = 0; M.forEach(function (m) { most = Math.max(most, (num(m.net) - n0) / n0, (num(m.owed) - o0) / o0); deep = Math.max(deep, (o0 - num(m.owed)) / o0, (n0 - num(m.net)) / n0); });
		box.style.cssText = '--r:' + RW + 'px;--top:' + Math.ceil(most * SCALE) + 'px;--base:' + (Math.ceil(deep * SCALE) + 4) + 'px';
		var cols = [['owed', o0, false], ['net', n0, true]].map(function (c, i) {
			var d = dl.children[i], dt = K.$('dt', d), dd = K.$('dd', d), label = dt.textContent.trim(), endP = (num(M[last][c[0]]) - c[1]) / c[1];
			d.classList.add('rf-col'); d.style.setProperty('--end', (endP * SCALE).toFixed(2));
			dt.textContent = ''; var name = el('span', '', label), chg = el('span', 'rf-chg'); var under = el('span', 'rf-chg rf-under'); put(dt, name, c[2] ? null : chg);
			var land = el('span', 'rf-land'), s = sv('svg', { width: RW, height: 1, viewBox: '0 0 ' + RW + ' 1', 'class': 'rf-ramp' }); land.setAttribute('aria-hidden', 'true');
			put(s, sv('path', { 'class': 'rf-fill up', d: 'M0 0L' + RW + ' -1V0Z' }), sv('path', { 'class': 'rf-fill dn', d: 'M0 0L' + RW + ' 1H0Z' }), sv('path', { 'class': 'rf-line', d: 'M0 0L' + RW + ' -1' }), sv('path', { 'class': 'rf-ahead', d: 'M0 0L' + RW + ' -1' }));
			put(land, el('i', 'rf-ground'), el('i', 'rf-block'), s, el('i', 'rf-edge')); d.appendChild(land); d.appendChild(under); under.setAttribute('aria-hidden', 'true');
			return { d: d, dd: dd, chg: chg, under: under, key: c[0], from: c[1], up: c[2], label: label, land: land, ramp: s };
		});
		function moved(c, m) { return (num(M[m][c.key]) - c.from) / c.from; }
		cols.forEach(function (c) {
			hit(box, c.d, function () { var m = now || last, p = moved(c, m); return c.label + (p < 0 ? ' falls' : ' rises') + (masked ? '' : ' by ' + K.pounds(Math.abs(num(M[m][c.key]) - c.from))) + ' by ' + M[m].label + '.'; }, function () {
				var m = now || last, p = moved(c, m); return { p: p, good: c.up ? p >= 0 : p <= 0, was: c.from, now: num(M[m][c.key]), wasL: 'Today', nowL: M[m].label, word: (p < 0 ? 'less' : 'more') + (c.up ? '' : ' owed'), of: p < 0 ? 'less than today' : 'more than today', note: c.up ? 'What stops being owed becomes ours: the same pounds, off one and on to the other.' : 'If every payment is made.' }; });
		});

		/* at maturity, against today: not made yet, so its slope is an outline */
		var stat = K.$('[data-stat="maturity"]'), sdd = K.$('dd', stat), total = num(P.total.figs[0].fig), then = num(P.total.stats[1].fig), mp = (then - total) / total;
		var sl = Slope({ p: mp, good: true, r: desk ? 24 : 12, soon: true }, null); put(sl.t, arrow(true), el('span', 'rf-n', sdd.textContent.trim())); sdd.textContent = ''; sdd.appendChild(sl);
		var sm = K.$('small', stat); if (sm) put(sm, document.createTextNode(', '), el('span', 'rf-pct', '\u25b2 ' + pct(mp) + ' more than today'));
		hit(K.$('.hm-lead', hero), sl, function () { return 'At maturity, ' + pct(mp) + ' more than today.'; }, function () { return { p: mp, good: true, was: total, now: then, wasL: 'Today', nowL: 'At maturity', word: 'more', of: 'more than today', note: 'Still to come from deposits, when each one pays.' }; }); arrive([sl], 500);

		/* the loans */
		var loans = K.$$('.hm-loan').map(function (li, i) {
			var L = P.loans[i], v = K.$('.hm-v', li), s = K.$('.hm-s', li), less = el('span', 'rf-less rf-good'), t0 = num(L.left[0].fig);
			less.hidden = true; if (L.atMonth) { put(s, document.createTextNode(' '), less); hit(li, function () { return K.$('.rf', v); }, function () { var l = L.left[now]; return L.name + ', ' + (l ? pct(1 - num(l.fig) / t0) + ' less owed' : 'paid off') + ' by ' + M[now].label + '.'; }, function () { var l = L.left[now], n = l ? num(l.fig) : 0; return { p: (n - t0) / t0, good: true, was: t0, now: n, wasL: 'Today', nowL: M[now].label, word: 'less owed', of: 'less than today', note: 'If every payment is made.' }; }, 'up'); }
			return { li: li, L: L, v: v, less: less, bar: K.$('.hm-bar', li), go: K.$('.hm-go', li), was: 0, t0: t0, tick: null };
		});
		var tick = K.$('.hm-v svg', K.state('at-mortgage'));
		function slid(x) { return 'translateX(' + (x <= 0 ? -102 : -(1 - x) * 100).toFixed(2) + '%)'; }
		function loan(x, m, how) {
			var l = x.L.left[m], left = l ? num(l.fig) : 0, p = (left - x.t0) / x.t0, ended = !l;
			x.li.classList.toggle('done', ended); x.bar.classList.toggle('thin', m === 0); K.$('i', x.bar).style.transform = slid(l ? l.share : 0);
			if (x.go) { x.go.classList.toggle('thin', m === 0); x.go.style.width = (l ? l.share : 0) * 100 + '%'; }
			var pill = K.$('.hm-pill', x.li); if (pill) pill.setAttribute('aria-pressed', x.L.atMonth === m);
			if (!x.L.atMonth) { x.v.textContent = cash(left); return; }
			x.v.textContent = '';
			if (!p) { x.v.textContent = cash(left); x.less.hidden = true; x.was = 0; return; }
			var n = Slope({ p: p, good: true, r: 16, per: LOAN }, null); if (ended) put(n.t, tick.cloneNode(true), document.createTextNode('Paid off')); else n.t.textContent = cash(left);
			x.v.appendChild(n); x.less.hidden = ended; x.less.textContent = ''; if (!ended) put(x.less, arrow(false), document.createTextNode(pct(p) + ' less owed'));
			if (how === 'step' && !masked) {
				if (!x.was) climb(n, 80, 640);
				else if (x.was !== p) { var was = Math.abs(x.was) * LOAN + 3, h = n.h + 3; K.play(n.g, [{ transform: 'scaleY(' + was / h + ')' }, { transform: 'none' }], 560); }
			}
			x.was = p;
		}

		/* the month shown, everywhere it is read */
		var ctl = K.$('.hm-ctl', own), hint = K.$('.hm-hint', ctl), back = el('button', 'hm-back', 'Back to today'); back.type = 'button'; back.dataset.testid = 'mp.home.today'; back.addEventListener('click', function () { to(0, 'step'); K.$('[data-testid="mp.home.later"]').focus(); });
		var plot = K.$('.hm-plot', own), voice = K.$('.hm-owed > .sr-only[role="status"]', hero) || own.appendChild(el('p', 'sr-only')), dock = K.$('.hm-dock');
		function text(n, t) { if (n) n.textContent = t; }
		function set(m, how) {
			var r = M[m], was = now; now = m; if (tip) shut();
			box.classList.toggle('rf-direct', how !== 'step' || K.reduced());
			cols.forEach(function (c) {
				var p = moved(c, m), e = moved(c, last), q = m ? p : e, good = c.up ? q >= 0 : q <= 0, to = num(r[c.key]);
				c.d.classList.toggle('now', m === 0); c.d.classList.toggle('rf-good', good); c.d.classList.toggle('rf-bad', !good);
				c.d.style.setProperty('--y', m ? (masked ? (p < 0 ? -FLAT : FLAT) : (p * SCALE).toFixed(2)) : 0);
				if (masked) c.d.style.setProperty('--end', e < 0 ? -FLAT : FLAT); else c.d.style.setProperty('--end', (e * SCALE).toFixed(2));
				if (how === 'step' && !masked) K.roll(c.dd, num(M[was][c.key]), to, K.pounds, 560); else c.dd.textContent = cash(to);
				/* the words stand where there is ground for them: under the figure, and beside its name once that ground is gone */
				var much = Math.abs(num(M[m || last][c.key]) - c.from), way = q < 0 ? 'less' : 'more'; var slim = hero.clientWidth < 346; much = masked || (slim && !m) ? '' : (desk || (m && !slim) ? cash(much) : short(much)) + ' ';
				var words = much + (m ? way + (c.up ? '' : ' owed') : desk ? way + ' by ' + M[last].label : (much ? '' : way + ' ') + 'by ' + M[last].label.slice(-4));
				if (!desk && m && !c.up) words = much + way;
				c.chg.textContent = ''; c.under.textContent = ''; put(c.chg, arrow(q >= 0), el('span', '', words)); put(c.under, arrow(q >= 0), el('span', '', words)); c.said = (q < 0 ? 'less' : 'more') + ' by ' + (masked ? 'a hidden amount' : K.pounds(Math.abs(num(M[m || last][c.key]) - c.from)));
			});
			var ahead = m > 0; K.$$('.hm-now').forEach(function (n) { n.textContent = r.label; n.classList.toggle('on', ahead); });
			if (ahead && !back.isConnected) hint.replaceWith(back); if (!ahead && back.isConnected) back.replaceWith(hint);
			K.$$('.hm-step').forEach(function (b) { b.setAttribute('aria-disabled', b.getAttribute('aria-label') === 'A year earlier' ? m === 0 : m === last); });
			K.$('.hm-kept').classList.toggle('on', ahead);
			K.$('.hm-gone i', plot).style.transform = 'translateX(' + (m / last * 100 - 100) + '%)'; K.$('.hm-cur', plot).style.transform = 'translateX(' + m / last * 100 + '%)'; K.$('.hm-up', plot).style.transform = 'translateY(' + (1 - r.up) * 100 + '%)';
			var say = r.label + ': owed ' + (masked ? 'hidden' : K.pounds(num(r.owed))) + ', net worth ' + (masked ? 'hidden' : K.pounds(num(r.net))); plot.setAttribute('aria-valuenow', m); plot.setAttribute('aria-valuetext', say); if (how === 'step') voice.textContent = m ? say + '. Owed ' + cols[0].said + ', net worth ' + cols[1].said + ', than today' : say;
			K.$$('.hm-ends button').forEach(function (b) { var at = +b.dataset.month; b.classList.toggle('done', m >= at); b.classList.toggle('on', m === at); b.setAttribute('aria-pressed', m === at); });
			text(K.$('.hm-share'), r.owedPct + ' of what we own is owed'); var half = K.$$('.hm-half'); text(half[0], r.oursPct + ' ours'); text(half[1], r.owedPct + ' owed');
			var two = K.$$('.hm-two i'); if (two[1]) { two[0].style.transform = 'translateX(' + (1 - r.owedShare) * 100 + '%)'; two[1].style.transform = 'translateX(' + -r.owedShare * 100 + '%)'; }
			loans.forEach(function (x) { loan(x, m, how); });
			text(K.$('.hm-loans .hm-sub span'), cash(num(r.owed)) + (ahead ? ' left in ' + r.label + ', if every payment is made' : ' today. A bar empties as its loan is paid.'));
			K.$$('.hm-owe u').forEach(function (u, i) { var l = P.loans[i].left[m]; u.style.transform = slid(l ? l.share : 0); });
			text(K.$('.hm-pay .mp-hl'), ahead ? 'Paying out by ' + r.label : 'Paying out next');
			K.$$('.hm-day').forEach(function (li, i) { var y = P.payouts.items[i]; if (!y) return; var paid = ahead && m >= y.atMonth; li.classList.toggle('hm-paid', paid); text(K.$('.hm-wait', li), paid ? 'paid' : y.wait); var u = K.$$('.hm-strip u')[i]; if (u) u.classList.toggle('in', paid); });
			place();
		}
		function to(m, how) { m = Math.max(0, Math.min(last, Math.round(m))); if (m === now) return; if (how === 'step') K.stop(); set(m, how); }
		K.$$('.hm-step').forEach(function (b) { b.addEventListener('click', function () { to(now + (b.getAttribute('aria-label') === 'A year earlier' ? -12 : 12), 'step'); }); });
		K.$$('.hm-ends button').forEach(function (b) { b.addEventListener('click', function () { to(+b.dataset.month === now ? 0 : +b.dataset.month, 'step'); }); });
		K.$$('.hm-loan .hm-pill').forEach(function (b, i) { b.addEventListener('click', function () { var at = P.loans[i].atMonth; to(at === now ? 0 : at, 'step'); }); });
		K.$$('.hm-dock .hm-back').forEach(function (b) { b.addEventListener('click', function () { to(0, 'step'); }); });
		plot.addEventListener('keydown', function (e) { var d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 12, PageDown: -12, Home: -last, End: last }[e.key]; if (!d) return; e.preventDefault(); to(now + d, Math.abs(d) > 1 ? 'step' : 'key'); });
		var held = false; function at(e) { var r = plot.getBoundingClientRect(); to((e.clientX - r.left) / r.width * last, 'drag'); }
		plot.style.touchAction = 'pan-y';
		plot.addEventListener('pointerdown', function (e) { held = true; K.stop(); plot.setPointerCapture(e.pointerId); at(e); });
		plot.addEventListener('pointermove', function (e) { if (held) at(e); });
		['pointerup', 'pointercancel'].forEach(function (n) { plot.addEventListener(n, function () { held = false; }); });
		if (dock) new IntersectionObserver(function (x) { var i = x[x.length - 1]; dock.classList.toggle('on', !i.isIntersecting && i.boundingClientRect.top < 0); }, { threshold: 0 }).observe(K.$('.hm-past') || hero);
		set(0, 'set');
		/* the arrival: the ground is laid under both, then the way down and the way up are drawn, together */
		cols.forEach(function (c, i) {
			c.d.go = function () {
				K.play(c.land, [{ clipPath: 'inset(-120px 100% 0 -3px)' }, { clipPath: 'inset(-120px -3px 0 -3px)' }], 620, { delay: i * 120 });
				K.play(K.$('.rf-a', c.under), [{ transform: 'translateY(' + (c.up ? 9 : -9) + 'px)' }, { transform: 'none' }], 520, { delay: 260 + i * 120, easing: K.ease.spring });
			}; arrive([c.d], 0);
		});
		K.onPlay(function () { set(0, 'set'); });
		return function () { set(now, 'set'); };
	}

	/* ---- Hide amounts: every amount behind the app's own mask, and every slope flat to one height, so none can be worked out ---- */
	var again, kept = new Map(), AMOUNT = /[\u2212+-]?([\u00a3\u20b9$\u20ac])\s?\d+(?:,\d+)*(?:\.\d+)?(?:\s?(?:k|m|bn|L|Cr)\b)?/g;
	function veil(on) {
		var w = document.createTreeWalker(app, NodeFilter.SHOW_TEXT), n;
		while ((n = w.nextNode())) {
			if (n.data.indexOf('\u00a31 =') > -1) continue;
			if (on) { var t = n.data.replace(AMOUNT, function (all, s) { return s + '\u2022\u2022\u2022\u2022'; }); if (t !== n.data) { kept.set(n, n.data); n.data = t; } }
			else if (kept.has(n)) n.data = kept.get(n);
		}
		if (!on) kept.clear();
	}
	/* the iPhone's own bar holds its button */
	var dev = document.getElementById('device'), eyes = dev && dev.shadowRoot ? K.$$('button[aria-label="Hide amounts"]', dev.shadowRoot) : K.$$('[data-testid="mp.head.hide"]');
	if (dev && dev.shadowRoot) K.$$('[data-testid="mp.head.hide"]').forEach(function (b) { b.removeAttribute('data-testid'); });
	eyes.forEach(function (b) { b.dataset.testid = 'mp.head.hide'; b.addEventListener('click', hide); });
	function hide() {
		masked = !masked; shut(); K.stop();
		if (!masked) veil(false);
		eyes.forEach(function (b) { b.setAttribute('aria-pressed', masked); b.setAttribute('aria-label', masked ? 'Show amounts' : 'Hide amounts'); b.classList.toggle('on', masked); });
		K.$$('.rf-story').forEach(function (n) { n.paint(); }); K.$$('.rf').forEach(function (n) { shape(n); if (n.data != null) K.$('.rf-n', n).textContent = n.say(n.data); });
		again(); K.$$('.rf-n').forEach(function (n) { if (n.money) n.textContent = n.money[1](n.money[0]); });
		if (masked) veil(true); place();
	}
	document.documentElement.classList.toggle('rf-calm', K.reduced());

	again = home ? homePage() : assets();
	place(); if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { place(); watch(); }); else watch();
	addEventListener('resize', function () { shut(); place(); });
	K.onPlay(function () { all.forEach(function (k) { if (!k.n.isConnected) return; var r = k.n.getBoundingClientRect(); if (r.bottom > 0 && r.top < innerHeight) (k.n.go || climb)(k.n, k.wait); }); });
})();
