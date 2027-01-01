/* MA-501, option 1c, Cut open: an asset's own page. The thing itself is cut open - a home's land, a deposit's safe, the room under a bank or a market hall - and the facts sit beside the layer they belong to.
   The picture is Cut's (1c/cut.js); the facts are Facts' (kit/facts.js); here are the sky, the notes and their brackets, the card, the finger, and how the page arrives.
   A page's own js says what each layer means:   O.page({ modes, name(l), line(l), pairs(l), light(l), rest(), under(U) })   every one of them optional. */
(function () {
	'use strict';
	var R = K.data, el = D.el, sv = D.sv, H = D.host, SIGN = String(R.value)[0], P = {}, F = null, S = null, c = null, sh = null, notes = null, phone = false, O = (window.O = {});
	var mode = 'parts', here = null, real = null, arriving = false, away = false, tone = 'c1', hero = H('hero'), scene = H('scene'), side = H('side'), under = H('under'), bar = H('bar');

	/* ---------- words and amounts ---------- */
	function num(s) { return +String(s).replace(/[^\d.]/g, '') || 0; }
	function money(n) { var q = Math.round(Math.abs(n)); return (n < 0 ? '\u2212' : '') + SIGN + q.toLocaleString(SIGN === '\u20b9' ? 'en-IN' : 'en-GB'); }
	function share(v, of) { var p = 100 * v / of; return (p >= 99.95 ? '100' : p.toFixed(1)) + '%'; }
	var ALL = num(R.value); O.num = num; O.money = money; O.share = share; O.all = ALL;
	function layers() { return (c && c.layers) || []; }
	function layer(id) { return layers().filter(function (l) { return l.id === id; })[0] || null; }
	/* what a layer is called, what it comes to and when: beside it, in the card and read out, always the same words */
	/* a What if about a whole term (a deposit's rate) changes all of its interest, what is in already too: so it is said as one amount, never as what is in and what is to come */
	function whole(l) { return real != null && mode === 'what' && layers().some(function (x) { return x.done === false; }) && (!l || l.done === false); }
	function name(l) { return whole(l) ? 'Interest in all' : (P.name && P.name(l, amount(l), phone)) || l.say; }
	function amount(l) { var L = layers(); return whole(l) ? real - L[0].to : real == null ? l.v : l === L[L.length - 1] ? real - l.from : Math.max(0, Math.min(l.to, real) - l.from); }
	function when(l) { if (whole(l)) return 'if so'; if (real != null && l.done !== false && amount(l) !== l.v) return 'if so'; var w = P.when && P.when(l); return typeof w === 'string' ? w : (l.owed ? 'still owed' : l.m == null ? '' : (l.done === false ? 'by ' : '') + D.sayMonth(l.m)); }
	/* a layer's plate and its share of the bar are the colour it is drawn in, only deep enough for white words to stand on */
	var deep = {}; function dye(l) {
		if (amount(l) < 0 || l.tone === 'down') return 'var(--o-down)'; if (l.tone === 'up' && l.done !== false) return layers().filter(function (x) { return x.tone === 'up'; }).indexOf(l) % 2 ? 'var(--o-up2)' : 'var(--o-up)'; if (l.tone === 'up') return 'var(--o-up)'; if (!l.paint) return D.paint(l.tone, l.nth || 0); if (deep[l.paint]) return deep[l.paint];
		var q = [1, 3, 5].map(function (i) { return Math.pow(parseInt(l.paint.slice(i, i + 2), 16) / 255, 2.2); }), lum = q[0] * 0.2126 + q[1] * 0.7152 + q[2] * 0.0722, k = Math.min(1, 0.158 / Math.max(lum, 0.001)); return (deep[l.paint] = 'rgb(' + q.map(function (v) { return Math.round(255 * Math.pow(v * k, 1 / 2.2)); }).join(',') + ')');
	}
	function fig(l) { var v = amount(l); return (v < 0 || l.tone === 'down' ? '\u25bc ' : l.tone === 'up' && l.done !== false ? '\u25b2 ' : '') + money(Math.abs(v)); }

	/* ---------- the sky: cut paper, rings of it round the sun, and far folds of land in the kind's own colour. It stands still; the light on the island is Cut's ---------- */
	function sky() {
		var W = 1116, T = 640, old = K.$('.o-sky', hero), d = !Sheet.wide(), rnd = 7, stars = [], i; if (old) old.remove();
		function r(a, b) { rnd = (rnd * 9301 + 49297) % 233280; return a + (b - a) * rnd / 233280; }
		function fold(y, h, n, seed, cls) { rnd = seed; var x = -20, w = (W + 40) / n, s = 'M-20 ' + T + ' L-20 ' + y; for (i = 0; i < n; i++) { var a = r(0.25, 0.75), up = h * r(0.45, 1); s += ' C' + (x + w * a * 0.6).toFixed(0) + ' ' + y + ' ' + (x + w * a * 0.7).toFixed(0) + ' ' + (y - up).toFixed(0) + ' ' + (x + w * a).toFixed(0) + ' ' + (y - up).toFixed(0) + ' S' + (x + w * 0.86).toFixed(0) + ' ' + y + ' ' + (x + w).toFixed(0) + ' ' + y; x += w; } return sv('path', { d: s + ' L' + (W + 20) + ' ' + T + ' Z', 'class': cls }); }
		function cloud(x, y, k, cls) { return sv('path', { 'class': cls, d: 'M' + x + ' ' + y + ' h' + 92 * k + ' a' + 9 * k + ' ' + 9 * k + ' 0 0 0 0 ' + -18 * k + ' h' + -14 * k + ' a' + 9 * k + ' ' + 9 * k + ' 0 0 0 0 ' + -18 * k + ' h' + -46 * k + ' a' + 9 * k + ' ' + 9 * k + ' 0 0 0 0 ' + 18 * k + ' h' + -32 * k + ' a' + 9 * k + ' ' + 9 * k + ' 0 0 0 0 ' + 18 * k + ' Z' }); }
		for (i = 0; i < 34; i++) stars.push(sv('circle', { cx: r(20, W - 20).toFixed(0), cy: r(10, 330).toFixed(0), r: r(0.8, 1.9).toFixed(1) }));
		var x = d ? 648 : 575, y = d ? 150 : 236;
		var svg = sv('svg', { 'class': 'o-sky', viewBox: '0 0 ' + W + ' ' + T, preserveAspectRatio: 'xMidYMax slice', 'aria-hidden': 'true' }, [560, 420, 300, 196, 118].map(function (q, n) { return sv('circle', { cx: x, cy: y, r: q, 'class': 'ring', style: '--p:' + (12 + n * 13) + '%' }); }).concat([
			sv('g', { 'class': 'star' }, stars), sv('circle', { cx: x, cy: y, r: 58, 'class': 'sun' }), sv('path', { 'class': 'moon', d: 'M' + (x + 14) + ' ' + (y - 50) + ' a52 52 0 1 0 38 66 a42 42 0 0 1 -38 -66 Z' }),
			cloud(d ? 672 : 634, d ? 190 : 300, d ? 0.62 : 1.1, 'cl a'), cloud(d ? 392 : 34, d ? 132 : 292, d ? 0.76 : 0.9, 'cl b'), fold(500, 92, 5, 11, 'f1'), fold(548, 70, 4, 23, 'f2'), fold(600, 46, 3, 5, 'f3')
		]));
		hero.insertBefore(svg, hero.firstChild);
	}

	/* ---------- the notes beside the layers: a bracket as tall as the layer, a line, and a solid plate ---------- */
	function Notes() {
		var box = el('div', 'o-notes'), ties = sv('svg', { 'class': 'o-ties', 'aria-hidden': 'true' }), node = {}, due = 0, N = { shown: {} }; box.appendChild(ties); scene.appendChild(box);
		/* at most five at once, and fewer where a small screen has no room for five: the one that is out and what lies next to it, or else the thickest */
		var most = 5, tight = false;
		function few() { var L = layers(), at; if (whole()) return L.filter(function (l) { return l === L[0] || l.done === false; }); if (L.length <= most) return L; at = L.findIndex(function (l) { return l.id === here; }); if (at >= 0) { at = Math.max(0, Math.min(L.length - most, at - (most >> 1))); return L.slice(at, at + most); } if (L.length > 8) return [L[0]].concat(L.filter(function (l) { return l.tone !== 'up' && l.done !== false; }).slice(-1), L.slice(-1)).filter(function (l, i, z) { return z.indexOf(l) === i; }); var top = L.slice().sort(function (a, b) { return b.v - a.v; }).slice(0, most); return L.filter(function (l) { return top.indexOf(l) >= 0; }); }
		function make(l) {
			var n = node[l.id] || (node[l.id] = { b: el('button', 'o-note', null, { type: 'button', go: function () { go(here === l.id ? null : l.id, 'press'); } }), p: ties.appendChild(sv('path', {})), key: '' });
			if (!n.b.isConnected) box.appendChild(n.b); if (!n.p.isConnected) ties.appendChild(n.p);
			var key = [name(l), fig(l), when(l), dye(l), D.hidden, phone, layers().length > 3, tall, tight].join('|'); if (key === n.key) return n; n.key = key; D.empty(n.b);
			var few3 = !phone || layers().length <= 3 && tall === 'low' && !tight; n.b.appendChild(el('span', 'nm', name(l))); n.b.appendChild(el('span', 'vl', [el('b', '', fig(l)), when(l) && few3 ? el('span', '', when(l)) : null])); n.b.style.setProperty('--lc', dye(l)); n.b.classList.toggle('due', l.done === false); n.b.setAttribute('aria-label', D.plain(name(l) + ', ' + fig(l) + (when(l) ? ', ' + when(l) : ''))); n.w = n.b.offsetWidth; n.h = n.b.offsetHeight; return n;
		}
		N.put = function () {
			due = 0; if (!c || away) return; var W = scene.clientWidth, HH = scene.clientHeight; tight = phone && HH < 400; hero.classList.toggle('tight', tight); most = phone ? Math.max(2, Math.min(5, Math.floor((HH - 44 - 70 + 7) / 55))) : 5; read.hidden = !(tight || phone && tall !== 'low'); var list = few().slice().reverse(), seen = {}, pd = pad(), sides = { right: [], left: [] }; ties.setAttribute('width', W); ties.setAttribute('height', HH);
			list.forEach(function (l) { var a = c.at(l.id); if (!a) return; if (whole(l)) { var first0 = c.at(layers()[0].id); if (first0) a = Object.assign({}, a, { bottom: first0.top }); } seen[l.id] = true; var n = make(l); n.a = a; n.l = l; sides[a.side === 'left' ? 'left' : 'right'].push(n); });
			var w = Math.max.apply(null, sides.right.concat(sides.left).map(function (n) { return n.w; }).concat(0)); if (phone && w && Math.abs(w - (N.wide || 122)) > 5) { N.wide = w; fit(); return; }
			['right', 'left'].forEach(function (s) {
				var q = sides[s], i; if (!q.length) return; var right = s === 'right', wide = Math.max.apply(null, q.map(function (n) { return n.w; })), rest = q.filter(function (n) { return n.l.id !== here; }), gap = phone ? 24 : 40, xs = (rest.length ? rest : q).map(function (n) { return n.a.x; });
				var col = right ? Math.min(Math.max.apply(null, xs) + gap, W - (phone ? 10 : pd.edge) - wide) : Math.max(Math.min.apply(null, xs) - gap, 10 + wide), low = HH - pd.foot, high = pd.head;
				/* each plate as near the middle of its own layer as the others leave room for */
				var gang = []; q.forEach(function (n) { var g = { ns: [n], off: [0], sum: (n.a.top + n.a.bottom) / 2 }, p; while ((p = gang[gang.length - 1]) && p.at + p.off[p.off.length - 1] + (p.ns[p.ns.length - 1].h + g.ns[0].h) / 2 + 7 > g.sum / g.ns.length) { var d = p.off[p.off.length - 1] + (p.ns[p.ns.length - 1].h + g.ns[0].h) / 2 + 7; gang.pop(); p.sum += g.sum - d * g.ns.length; g.ns.forEach(function (x, j) { p.ns.push(x); p.off.push(d + g.off[j]); }); g = p; } g.at = g.sum / g.ns.length; gang.push(g); });
				gang.forEach(function (g) { g.ns.forEach(function (n, j) { n.y = g.at + g.off[j]; }); }); for (i = 0; i < q.length; i++) q[i].y = Math.max(q[i].y, i ? q[i - 1].y + (q[i - 1].h + q[i].h) / 2 + 7 : high + q[i].h / 2);
				for (i = q.length - 1; i >= 0; i--) q[i].y = Math.min(q[i].y, i === q.length - 1 ? low - q[i].h / 2 : q[i + 1].y - (q[i + 1].h + q[i].h) / 2 - 7);
				q.forEach(function (n) {
					var k = right ? 1 : -1, x = n.a.x + 5 * k, a = n.a.top + 1.5, b = Math.max(n.a.bottom - 1.5, a + 2), m = (a + b) / 2, e = col - 3 * k, bend = Math.min(Math.abs(e - x) * 0.5, phone ? 9 : 16) * k;
					n.p.setAttribute('d', 'M' + [x.toFixed(1), a.toFixed(1)].join(' ') + ' h' + 6 * k + ' V' + b.toFixed(1) + ' h' + -6 * k + ' M' + (x + 6 * k).toFixed(1) + ' ' + m.toFixed(1) + ' H' + (x + bend).toFixed(1) + ' L' + (e - (phone ? 2 : 7) * k).toFixed(1) + ' ' + n.y.toFixed(1) + ' H' + e.toFixed(1));
					n.b.style.transform = 'translate3d(' + (right ? col : col - n.w).toFixed(1) + 'px,' + (n.y - n.h / 2).toFixed(1) + 'px,0)'; n.b.classList.toggle('on', n.l.id === here); n.b.classList.toggle('back', !!here && n.l.id !== here); n.b.setAttribute('aria-pressed', n.l.id === here); n.p.setAttribute('class', n.l.id === here ? 'on' : here ? 'back' : '');
					var hush = arriving && !N.shown[n.l.id]; n.b.classList.toggle('wait', hush); n.p.classList.toggle('wait', hush);
				});
			});
			Object.keys(node).forEach(function (id) { if (!seen[id]) { node[id].b.remove(); node[id].p.remove(); } });
		};
		N.ask = function () { if (!due) due = requestAnimationFrame(N.put); };
		N.show = function (id) { if (N.shown[id]) return; N.shown[id] = true; var n = node[id]; if (!n) return N.ask(); n.b.classList.remove('wait'); n.p.classList.remove('wait'); K.play(n.b.firstChild.parentNode, [{ opacity: 0 }, { opacity: 1 }], 220, { easing: 'linear' }); };
		N.fresh = function () { N.shown = {}; }; N.redo = function () { Object.keys(node).forEach(function (id) { node[id].key = ''; }); N.ask(); }; N.free = function () { cancelAnimationFrame(due); box.remove(); }; N.node = function (id) { return node[id] && node[id].b; }; return N;
	}

	/* ---------- the core: every layer end to end in one bar, which is also the slider that goes through them ---------- */
	function Core() {
		var rail = el('div', 'o-rail'), n = el('div', 'o-core', rail, { role: 'slider', tabindex: '0', 'aria-label': 'Go through the layers', 'aria-valuemin': 0, 'data-hold': '1' }), down = false, parts = [];
		n.fill = function () { D.empty(rail); var top = layers()[layers().length - 1]; parts = layers().map(function (l) { return rail.appendChild(el('i', l.done === false ? 'due' : '', null, { css: 'flex:' + (D.hidden ? 1 : Math.max(amount(l), top ? top.to * 0.012 : 0)) + ' 1 0;--lc:' + dye(l) })); }); n.setAttribute('aria-valuemax', parts.length); n.hidden = parts.length < 2; n.set(); };
		n.set = function () { var i = layers().findIndex(function (l) { return l.id === here; }); parts.forEach(function (q, k) { q.classList.toggle('on', k === i); }); rail.classList.toggle('some', i >= 0); n.setAttribute('aria-valuenow', i + 1); n.setAttribute('aria-valuetext', i < 0 ? 'All of it' : D.plain(name(layers()[i]) + ', ' + fig(layers()[i]))); };
		function at(e) { var hit = -1; parts.forEach(function (q, k) { var r = q.getBoundingClientRect(); if (e.clientX >= r.left) hit = k; }); hit = Math.max(0, hit); if (layers()[hit] && layers()[hit].id !== here) go(layers()[hit].id, 'drag'); }
		n.addEventListener('pointerdown', function (e) { down = true; try { n.setPointerCapture(e.pointerId); } catch (x) { /* a made-up pointer */ } at(e); }); n.addEventListener('pointermove', function (e) { if (down) at(e); }); ['pointerup', 'pointercancel'].forEach(function (k) { n.addEventListener(k, function () { down = false; }); });
		n.addEventListener('keydown', function (e) { var by = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (by) { e.preventDefault(); e.stopPropagation(); step(by); } else if (e.key === 'Home') { e.preventDefault(); go(null); } else if (e.key === 'End') { e.preventDefault(); go(layers()[layers().length - 1].id); } });
		return n;
	}

	/* ---------- the card: on a laptop beside the island, on a phone the sheet that stands on the tab bar ---------- */
	var nm = el('b', 'nm'), sb = el('span', 'sb'), fg = el('b', 'fg'), nt = el('span', 'nt'), short = el('div', 'o-hd', [nm, fg, sb, nt]), head = el('div', 'o-head p-fld'), body = el('div', 'o-bd');
	var core = Core(), title = el('b', 'mo'), back1 = arrow('left', 'The layer below', -1), next1 = arrow('right', 'The next layer up', 1), all = el('button', 'o-all', [D.icon('today', 's'), el('span', '', 'All')], { type: 'button', 'aria-label': 'Back to all of it', go: function () { go(null); } }), big = el('div', 'o-big'), line = el('p', 'o-line'), read = el('p', 'o-line o-read', null, { hidden: true }), pairs = el('dl', 'o-pairs'), more = el('div', 'o-more');
	var steps = el('div', 'o-step', [back1, el('div', 'at', [title, all]), next1]), story = el('section', 'o-story', [steps, core, big, line, read, pairs, more], { 'aria-label': 'What it is made of' }), what = el('section', 'o-what', null, { 'aria-label': 'What if' }), acts = el('div', 'o-acts');
	function arrow(ic, label, by) { return el('button', 'o-go', D.icon(ic), { type: 'button', 'aria-label': label, 'data-step': by, go: function () { step(by); } }); }
	function order() { return [null].concat(layers().map(function (l) { return l.id; })); }
	function step(by) { var o = order(), i = o.indexOf(here) + by; if (i >= 0 && i < o.length) go(o[i]); }

	/* one layer comes out and tells its story; null puts it back */
	var trip = 0;
	function go(id, how) {
		if (!c || away || D.hidden && id) return; if (mode === 'what' && id) turnTo('parts', true); if (id === here && how !== 'again') return; here = id; var my = ++trip, ms = K.reduced() ? 0 : how === 'drag' ? 220 : 320; if (arriving) { arriving = false; layers().forEach(function (l) { notes.show(l.id); }); figures().forEach(function (n) { D.put(n, R.value); }); }
		var done = c.lift(id, ms); near(id, ms); if (phone && sh && sh.height === 'full') sh.to('half'); tell(); Promise.resolve(done).then(function () { if (my === trip) { notes.ask(); settled(); } });
	}
	/* a layer too thin to read where it lies is looked at from nearer: everything grows alike, so no height is ever untrue */
	function near(id, ms) { var a = id && c.at(id), l = id && layer(id); if (!c.near) return; var thin = l && a && c.scale(l.v) < (phone ? 24 : 34) / (c.zoomed ? 2 : 1); if (!id) { c.zoomed = false; c.near(null, ms); } else if (thin || c.zoomed && l.v < ALL * 0.1) { c.zoomed = true; c.near(id, ms); } else { c.zoomed = false; c.near(null, ms); } }
	/* a press further down the page: the picture comes back into view with its layer out */
	function up() { if (phone) { if (sh && sh.height === 'full') sh.to('half'); return; } var r = hero.getBoundingClientRect(); if (r.top < 0) hero.scrollIntoView({ block: 'start', behavior: K.reduced() ? 'auto' : 'smooth' }); }
	O.go = go;
	function settled() { var l = here && layer(here); D.say(l ? name(l) + ', ' + fig(l) + (when(l) ? ', ' + when(l) : '') + '. ' + (P.line ? P.line(l) || '' : '') : 'All of it, ' + R.value + '.'); }
	function tell() {
		var l = here && layer(here), rest = (P.rest && P.rest()) || {}, L = layers(); hero.classList.toggle('one', !!l);
		D.put(title, l ? name(l) : rest.name || 'All of it'); all.hidden = !l; core.set(); D.empty(big); D.empty(pairs); D.empty(more);
		if (l) { big.appendChild(el('b', l.tone === 'up' && l.done !== false ? 'up' : l.tone === 'down' ? 'down' : '', fig(l))); var w = when(l); if (w) big.appendChild(el('span', '', w)); }
		big.hidden = !l; D.put(line, l ? (P.line && P.line(l)) || '' : D.hidden ? 'It is shut while amounts are hidden, and opens when they are shown.' : rest.line || ''); line.hidden = !line.firstChild;
		((l ? P.pairs && P.pairs(l) : rest.pairs) || []).forEach(function (q) { pairs.appendChild(el('div', '', [el('dt', '', q[0]), el('dd', q[2] || '', q[1])])); }); pairs.hidden = !pairs.firstChild; if (mode === 'years' && P.fine && !l && !D.hidden) more.appendChild(finer()); more.hidden = !more.firstChild;
		var o = order(), i = o.indexOf(here); back1.disabled = i <= 0; next1.disabled = i >= o.length - 1; steps.hidden = L.length < 2;
		first(l); if (F.light) F.light((l && P.light && P.light(l)) || ''); notes.ask();
	}
	/* a phone's first line: the asset and its value, or the layer that is out */
	function first(l) {
		if (mode === 'what' && real != null) { D.put(nm, 'What if'); D.put(sb, P.whatSub || 'it is ' + R.value + ' now'); D.put(fg, money(real)); D.put(nt, P.whatDay || 'not a forecast'); return; }
		D.put(nm, l ? name(l) : R.title.split(' \u00b7 ')[0]); D.put(fg, l ? fig(l) : R.value); D.put(nt, l ? when(l) : P.day || ''); D.put(sb, l ? (l.done === false ? 'fixed by its own terms' : share(amount(l), ALL) + ' of ' + R.value) : P.sub || '');
	}

	/* ---------- by parts, by year, what if: the same ground cut another way ---------- */
	var MODES = [['parts', 'By parts'], ['years', 'By year'], ['what', 'What if']], tabs = {};
	/* every payment, every quarter: the finest cut there is, asked for under By year */
	var fine = false; function cut(m) { return m === 'years' ? fine && P.fine ? 'all' : 'years' : 'parts'; }
	function finer() { var b = el('button', 'o-fine', [D.icon('layers', 's'), el('span', '', fine ? 'Year by year' : P.fine)], { type: 'button', go: function () { fine = !fine; here = null; Promise.resolve(c.group(cut('years'), K.reduced() ? 0 : 420)).then(notes.ask); core.fill(); tell(); var n = K.$('.o-fine', story); if (n) n.focus({ preventScroll: true }); } }); return b; }
	function turnTo(m, quiet) {
		if (m === mode && !quiet) return; var was = mode; mode = m; Object.keys(tabs).forEach(function (k) { tabs[k].setAttribute('aria-pressed', k === m); }); hero.dataset.mode = m;
		if (was === 'what' && real != null) { given(null); wif(); }
		var group = cut(m), wasGroup = c.by || cut(was); if (here && (!quiet || group !== wasGroup)) { here = null; c.lift(null, 0); }
		story.hidden = m === 'what'; what.hidden = m !== 'what'; if (phone && sh && m === 'what' && sh.height === 'low') sh.to('half');
		if (group !== wasGroup) Promise.resolve(c.group(group, K.reduced() ? 0 : 420)).then(function () { notes.ask(); }); core.fill(); tell(); notes.ask();
	}
	/* the page's What if starts from the record each time it is opened */
	function wif() { D.empty(what); var w = F.whatif(given); if (w) what.appendChild(w); }
	O.turn = turnTo;
	function given(stop) { real = stop == null || stop.n == null ? null : stop.n; if (c.what) c.what(real, K.reduced() ? 0 : 160); if (F.figure.to) { if (real == null) F.figure(null); else F.figure.to(real, P.whatNote || 'What if, not a forecast'); } first(null); notes.redo(); core.fill(); }
	function controls() {
		D.empty(bar).appendChild(el('button', 'r-back', [D.icon('left'), el('span', '', 'All assets')], { type: 'button', go: leave, 'data-back': '1' })); tabs = {};
		var list = MODES.filter(function (m) { return P.modes ? P.modes.indexOf(m[0]) >= 0 : true; }); if (list.length > 1) bar.appendChild(el('div', 'o-sw', list.map(function (m) { return (tabs[m[0]] = el('button', '', m[1], { type: 'button', 'aria-pressed': m[0] === mode, 'data-mode': m[0], go: function () { turnTo(m[0]); } })); }), { role: 'group', 'aria-label': 'How it is cut' }));
	}

	/* ---------- the finger: across goes to the next layer and the island turns a little with it; up and down goes through them; a press brings one out ---------- */
	(function () {
		var d = null; function own() { return !!K.$('canvas', scene); } function under_(e) { var y = e.clientY - scene.getBoundingClientRect().top, hit = null; layers().forEach(function (l) { var a = c.at(l.id); if (a && y >= a.top - 1 && y <= a.bottom + 1) hit = l.id; }); return hit; }
		scene.addEventListener('pointerdown', function (e) { if (e.button || !c || away || e.target.closest('button,[data-hold]')) return; d = { x: e.clientX, y: e.clientY, way: '', last: e, vx: 0 }; if (!own()) try { scene.setPointerCapture(e.pointerId); } catch (x) { /* a made-up pointer */ } });
		scene.addEventListener('pointermove', function (e) {
			if (!d) return; var dx = e.clientX - d.x, dy = e.clientY - d.y; if (!d.way && Math.hypot(dx, dy) > 8) { d.way = Math.abs(dx) > Math.abs(dy) ? 'turn' : 'pass'; hero.classList.add('held'); }
			if (!own()) { if (d.way === 'turn') c.look(Math.max(-0.5, Math.min(0.5, dx * 0.0032)), 0); else if (d.way === 'pass' && mode !== 'what') { var id = under_(e); if (id && id !== here) go(id, 'drag'); } } d.vx = (e.clientX - d.last.clientX) / Math.max(1, e.timeStamp - d.last.timeStamp); d.last = e;
		});
		function up(e) { if (!d) return; var g = d, dx = e.clientX - g.x; d = null; hero.classList.remove('held'); if (g.way === 'turn') { c.look(0, K.reduced() ? 0 : 420); if (e.type === 'pointerup' && mode !== 'what' && Math.abs(dx + g.vx * 120) > 46) step(dx < 0 ? 1 : -1); } else if (!g.way && e.type === 'pointerup' && !own()) { var id = under_(e); go(id && id !== here ? id : null, 'press'); } }
		scene.addEventListener('pointerup', up); scene.addEventListener('pointercancel', up);
	})();
	document.addEventListener('keydown', function (e) { if (Sheet.now() || e.defaultPrevented) return; if (e.key === 'Escape' && here) { e.preventDefault(); go(null); } else if (hero.contains(document.activeElement) && !document.activeElement.closest('input,[role=slider]') && /^Arrow(Up|Down|Left|Right)$/.test(e.key) && mode !== 'what') { e.preventDefault(); step(/Up|Right/.test(e.key) ? 1 : -1); var a = document.activeElement; if (a.classList.contains('o-note') && here) { notes.put(); a = notes.node(here); if (a) a.focus({ preventScroll: true }); } } });

	/* ---------- room: a laptop has the card at the right; a phone's picture is the screen down to the sheet's edge ---------- */
	function pad() { return phone ? { top: 68, right: (notes && notes.wide || 122) + 38, bottom: 26, left: 4, edge: 10, head: 70, foot: 44 } : { top: 82, right: side.offsetWidth + 16 + 196, bottom: 30, left: 18, edge: side.offsetWidth + 34, head: 78, foot: 26 }; }
	function fit() { if (!c) return; var p = pad(); c.fit({ top: p.top, right: p.right, bottom: p.bottom, left: p.left }); notes.ask(); }
	var at0 = 0, low = 0, tall = 'low', tail = 0, later = 0;
	function size() {
		phone = !Sheet.wide(); var s = K.scroller; hero.style.height = hero.style.marginBottom = scene.style.height = ''; if (!phone || !s) return;
		at0 = Math.round(hero.getBoundingClientRect().top - s.getBoundingClientRect().top + s.scrollTop); var view = s.clientHeight; low = sh ? sh.px('low') : 200; hero.style.height = view + 'px'; tail = Math.min(0, at0 + hero.offsetHeight - s.scrollHeight); scene.style.height = Math.max(300, view - at0 - low + 34) + 'px'; room(tall);
	}
	function room(h) { if (!phone) return; var view = K.scroller.clientHeight; clearTimeout(later); hero.style.height = (h === 'low' || K.device === 'iphone' ? view - at0 : view) + 'px'; hero.style.marginBottom = tail + 'px'; }
	/* the sheet comes up: the page goes up under its own head, and the island stands on the sheet's edge as before */
	function lift(h) {
		if (!phone || !K.scroller || h === 'full') return; var s = K.scroller; at0 = Math.round(hero.getBoundingClientRect().top - s.getBoundingClientRect().top + s.scrollTop); var up = h !== 'low', y = up && K.device !== 'iphone' ? at0 : 0, was = scene.offsetHeight, now = Math.max(300, s.clientHeight - at0 + y - sh.px(h) + 34); clearTimeout(later); if (up) room(h); else later = setTimeout(function () { room('low'); }, K.reduced() ? 0 : 480);
		if (Math.abs(now - was) > 2) { scene.style.height = now + 'px'; fit(); if (!K.reduced()) K.play(scene, [{ transform: 'translateY(' + (was - now) + 'px)' }, { transform: 'none' }], 420, { easing: K.ease.sheet }); } if (Math.abs(s.scrollTop - y) > 1) s.scrollTo({ top: y, behavior: K.reduced() ? 'auto' : 'smooth' });
	}
	function stand() {
		if (sh) sh.free(); D.empty(head); D.empty(body); head.appendChild(phone ? short : F.lead()); body.appendChild(story); body.appendChild(what); var aside = P.aside && P.aside(); if (aside && !phone) body.appendChild(aside); body.appendChild(acts); if (aside && phone) body.appendChild(aside); if (phone) body.appendChild(under); else D.rec.insertBefore(under, H('status'));
		sh = Sheet.stand({ into: side, head: head, body: body, at: 'low', half: 0.52, label: R.title, onheight: function (h) { tall = h; hero.classList.toggle('risen', phone && h !== 'low'); notes && notes.ask(); if (phone && Math.abs(sh.px('low') - low) > 1) { size(); fit(); } lift(h); } });
		sh.node.classList.add('o-sht'); sh.node.dataset.tone = tone; D.field(sh.node, tone, 0); sh.node.style.setProperty('--hd', head.offsetHeight + 34 + 'px');
	}

	/* ---------- the page ---------- */
	function parts() {
		var U = { events: F.events(phone ? 3 : 3), history: F.history(), inside: F.inside(), returns: F.returns(), notes: F.notes && F.notes(), details: F.details(), files: F.files(), strip: F.strip(), lead: phone ? F.lead({ plain: true }) : null, el: el };
		D.empty(under); D.empty(acts).appendChild(F.actions()); wif();
		if (P.under) { P.under(U, under, phone); return; } under.appendChild(U.strip); if (U.lead) under.insertBefore(el('div', 'o-lead2', U.lead), U.strip);
var rows = P.rows ? P.rows(U, el) : [[[U.history, U.events], [U.inside, U.notes, U.details, U.files]]]; rows.forEach(function (row) { under.appendChild(el('div', 'o-two' + (row.length < 2 ? ' one' : ''), row.map(function (q) { return el('section', '', [].concat(q).filter(Boolean)); }))); });
	}
	function key() { var k = K.$('.o-key', hero) || scene.appendChild(el('p', 'o-key')); [k, read].forEach(function (n) { D.put(n, D.hidden ? 'Shut while amounts are hidden' : P.key || 'A layer\u2019s height is its amount'); }); }
	function paint(firstTime) {
		phone = !Sheet.wide(); D.above(phone); parts(); stand(); size();
		if (!c) { sky(); c = window.Cut({ host: scene, record: R, story: S, night: D.dark(), calm: K.reduced() }); notes = Notes(); if (c.ready) c.ready.then(function () { core.fill(); notes.redo(); }); c.on('frame', notes.ask); c.on('move', notes.ask); c.on('layer', function (id) { if (away) return; if (mode === 'what') { c.lift(null, 0); return; } go(id, 'hand'); }); c.on('thing', function () { if (!away) go(null); }); }
		/* with amounts hidden it is shut, and there is nothing to cut by: how many parts and years there are, and where What if turns from a gain to a loss, would give the amounts away */
		Object.keys(tabs).forEach(function (k) { tabs[k].parentNode.hidden = D.hidden; }); if (D.hidden) { here = null; if (mode !== 'parts') { fine = false; turnTo('parts'); } }
		c.hide(D.hidden); if (phone) lift(tall); fit(); key(); core.fill(); tell(); notes.redo(); story.hidden = mode === 'what'; what.hidden = mode !== 'what';
	}

	/* the arrival: the closed island, large and in the middle; it takes its place, its front swings open, the layers settle from the ground up and the figure adds itself up with them */
	var sum = 0; function figures() { var a = K.$('.fx-fig', sh.node), b = phone ? fg : null; return [phone ? null : a, b].filter(function (n, i, z) { return n && z.indexOf(n) === i; }); }
	function arrivedAt(id) { var l = layer(id); if (!l) return; notes.show(id); if (l.done === false || D.hidden) return; var was = sum; sum = Math.min(ALL, l.to); figures().forEach(function (n) { K.roll(n, was, sum, money, 260); }); }
	function arrive() {
		away = false; hero.classList.remove('shut'); if (K.reduced()) { arriving = false; notes.ask(); return; } arriving = true; sum = 0; notes.fresh(); var W = scene.clientWidth, p = pad(), dx = phone ? p.right / 2 : (p.right - p.left) / 2 - 20;
		K.play(scene, [{ transform: 'translateX(' + dx.toFixed(0) + 'px) scale(1)' }, { transform: 'none' }], 620, { easing: K.ease.sheet }); if (!phone) K.play(side, [{ transform: 'translateX(26px)' }, { transform: 'none' }], 420, { easing: K.ease.sheet });
		var L = layers(), my = ++trip, gap = Math.min(130, 520 / L.length); c.arrive(900); L.forEach(function (l, i) { K.later(function () { if (arriving && my === trip) arrivedAt(l.id); }, 380 + i * gap); }); K.later(end, 400 + L.length * gap);
		function end() { if (my !== trip) { arriving = false; notes.ask(); return; } L.forEach(function (l) { notes.show(l.id); }); arriving = false; notes.ask(); if (!here && mode !== 'what' && !D.hidden) K.later(function () { if (!here && real == null) figures().forEach(function (n) { D.put(n, R.value); }); }, 300); }
	}
	/* the way back does the reverse: the layers go home, the front closes, and the island stands whole in the middle, as it stood on Assets. A press goes nearer again */
	function leave() {
		if (away) return; if (phone && sh) { if (sh.height !== 'low') sh.to('low'); sh.node.classList.add('still'); } if (here) { here = null; c.lift(null, 0); tell(); } if (mode !== 'parts') turnTo('parts'); away = true; hero.classList.add('shut'); notes.node && K.$$('.o-note,.o-ties', scene).forEach(function (n) { n.classList.add('wait'); });
		var p = pad(), dx = phone ? p.right / 2 : (p.right - p.left) / 2 - 20, ms = K.reduced() ? 0 : 420; Promise.resolve(c.close(ms)); var to = 'translateX(' + dx.toFixed(0) + 'px) scale(' + (phone ? 1.12 : 1.1) + ')'; K.play(scene, [{ transform: 'none' }, { transform: to }], ms, { easing: K.ease.sheet }); scene.style.transform = to;
		var b = el('button', 'r-btn o-open', [el('span', '', 'Open ' + R.title), D.icon('right')], { type: 'button', go: function () { b.remove(); if (sh) sh.node.classList.remove('still'); scene.style.transform = ''; hero.classList.remove('shut'); away = false; Promise.resolve(c.open(0)); K.$$('.o-note,.o-ties', scene).forEach(function (n) { n.classList.remove('wait'); }); arrive(); } }); hero.appendChild(b); function place() { if (phone && b.isConnected) b.style.bottom = Math.max(28, hero.getBoundingClientRect().bottom - sh.node.getBoundingClientRect().top + 16) + 'px'; } place(); K.later(place, 560); b.focus({ preventScroll: true });
	}

	/* what the shell round the record says of it on a phone is the record's own */
	function shell() { var h = K.$('.mp-pagehead'), q = h && K.$('.mp-foot', h), a = h && K.$('.askp', h), up1 = h && K.$('.crumb', h); if (up1) up1.addEventListener('click', function (e) { e.preventDefault(); leave(); }); if (q && P.day && K.device === 'phone') D.put(q, P.day.charAt(0).toUpperCase() + P.day.slice(1)); if (a) { a.setAttribute('aria-label', 'Ask about ' + R.title); var t = K.$('.askp-t', a); if (t && /loan/.test(t.textContent)) t.textContent = 'Ask about ' + R.title.split(' \u00b7 ')[0]; } }
	function words() { var h = D.empty(H('words')); [el('h2', '', R.title), el('p', '', R.over + '.'), el('p', '', R.value + '. ' + ((P.rest && P.rest().line) || ''))].forEach(function (n) { h.appendChild(n); }); }
	O.mode = function () { return mode; }; O.fine = function () { return fine; }; O.stop = function (m) { return S.stops.filter(function (q) { return q.m === m; })[0] || null; }; O.layer = layer; O.layers = layers; O.el = el;
	O.page = function (p) {
		P = p; F = O.facts = window.Facts(R); S = F.story; tone = /^c[1-5]$/.test(S.tone || '') ? S.tone : 'c1'; D.rec.style.setProperty('--c', D.paint(tone, 0)); D.rec.dataset.kind = tone; if (P.modes && P.modes.length < 2) hero.classList.add('single');
		controls(); if (P.ready) P.ready(F, S); F.on('stop', function (id) { if (D.hidden) return; var q = F.stop(id), l = q && ((P.find && P.find(q)) || layers().filter(function (x) { return x.m === q.m; })[0]); if (l) { if (typeof l === 'string') l = layer(l); go(l.id); up(); } }); F.on('press', function (k) { if (D.hidden) return; var id = P.press && P.press(k); if (id) { go(id); up(); } }); 
		shell(); D.draw(function (f) { words(); paint(f); }); var dark = D.dark(); addEventListener('hashchange', function () { if (D.dark() !== dark) { dark = D.dark(); c.night(dark); notes.redo(); } });
		K.onPlay(function () { if (away) return; here = null; c.lift(null, 0); if (mode !== 'parts') turnTo('parts'); tell(); arrive(); }); arrive();
	};
})();
