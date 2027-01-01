/* MA-501, option 2b, One place to look: Find(o), the search that opens over the page, the same on Assets and on Debts.
   On a laptop the field stands in the page's head and its panel opens over the picture, as high as what it holds; on a phone the field stands at the top of the standing sheet and opens a tall sheet of its own, with the field at its foot, over the keyboard.
   One question makes one answer: what is typed and what is pressed (its marks) give the wall of types, one type and its records, or what was found. A record's or a type's node is kept from one answer to the next, so it moves to its new place.
   A page gives o: one, many (its words), types [{ id, name, each, one, many, words, narrow, nearby }], subs (the finer types inside a type, the same with of: its type; may be left out), rows [{ id, of, type, sub, name, held, who, where, year, ends, says, worth, say, tags, facts, line, extra }], facets [{ id, title, of(row), name(value), order }],
   pic(holder, item, px) draws a picture (small(sub) the small one for a chip), paint(node, type, row) sets its kind's colour, go(row, land), island(type, land), light(test | null), at(row | type) the live box on the picture, words(node, text), plain(text), say(text), eye(go), ask(). */
(function () {
	'use strict';
	var K = window.K, Sheet = window.Sheet, NS = 'http://www.w3.org/2000/svg', STOP = {}, uid = 0;
	'a an in the my our of and at to on for with by that which can be is are ends end ending mature maturing due held who whose from s'.split(' ').forEach(function (w) { STOP[w] = 1; });
	var MONTH = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'], LONG = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
	var ART = { look: 'M10.500 3.500a7 7 0 1 0 0 14a7 7 0 0 0 0-14M15.600 15.600 21 21', no: 'M18 6 6 18M6 6l12 12', go: 'M5 12h14M13 6l6 6-6 6', sort: 'M7.500 4.500v14M4 15l3.500 3.500L11 15M16.500 19.500v-14M13 9l3.500-3.500L20 9', chat: 'M20 11.500a7.500 7.500 0 0 1-11.200 6.500L4 19.500l1.500-4.300A7.500 7.500 0 1 1 20 11.500', eye: 'M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12M12 9.200a2.800 2.800 0 1 0 0 5.600a2.800 2.800 0 0 0 0-5.600' };

	function el(tag, cls, kids, at) {
		var n = document.createElement(tag); if (cls) n.className = cls;
		[].concat(kids == null ? [] : kids).forEach(function (k) { if (k == null || k === false) return; n.appendChild(k.nodeType ? k : document.createTextNode(String(k))); });
		Object.keys(at || {}).forEach(function (k) { if (k === 'go') n.addEventListener('click', at.go); else if (at[k] != null) n.setAttribute(k, at[k]); }); return n;
	}
	function icon(name) { var s = document.createElementNS(NS, 'svg'), p = document.createElementNS(NS, 'path'); [['viewBox', '0 0 24 24'], ['fill', 'none'], ['stroke', 'currentColor'], ['stroke-width', 2.2], ['stroke-linecap', 'round'], ['stroke-linejoin', 'round'], ['aria-hidden', 'true'], ['class', 'f-ic']].forEach(function (a) { s.setAttribute(a[0], a[1]); }); p.setAttribute('d', ART[name]); s.appendChild(p); return s; }
	function empty(n) { while (n.firstChild) n.firstChild.remove(); return n; }
	function sum(l) { return l.reduce(function (a, r) { return a + r.worth; }, 0); }
	/* a whole type keeps the figure its page has for it; any other set is added here */
	function total(l, types) { return types.reduce(function (a, t) { var its = l.filter(function (r) { return r.type === t.id; }); return a + (t.total != null && its.length === t.count ? t.total : sum(its)); }, 0); }

	/* ---------- words: what is typed is only ever compared, letter by letter ---------- */
	function plainWord(s) { s = s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); return s.length > 4 && /ies$/.test(s) ? s.slice(0, -3) + 'y' : s.length > 3 && /[^su]s$/.test(s) ? s.slice(0, -1) : s; }
	/* a text into its words, each with where it stands */
	function cut(text) { var out = [], re = /[A-Za-z0-9\u00c0-\u024f]+(?:\.\d+)?/g, m; text = String(text).replace(/[\u2019'](?=s\b)/g, ' '); while ((m = re.exec(text))) out.push({ w: plainWord(m[0]), i: m.index, n: m[0].length }); return out; }
	function list(text) { return cut(text).map(function (x) { return x.w; }); }
	/* one letter wrong, missing, too many, or two the wrong way round */
	function near(a, b) {
		if (a === b) return true; if (Math.abs(a.length - b.length) > 1) return false; var i = 0; while (i < a.length && i < b.length && a[i] === b[i]) i++;
		if (a.length === b.length) return a.slice(i + 1) === b.slice(i + 1) || (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2)); return a.length > b.length ? a.slice(i + 1) === b.slice(i) : a.slice(i) === b.slice(i + 1);
	}
	function slip(w, v) { return near(w, v) || (v.length > w.length && near(w, v.slice(0, w.length))) || (v.length > w.length + 1 && near(w, v.slice(0, w.length + 1))); }

	window.Find = function (o) {
		var rows = o.rows, types = o.types, subs = o.subs || [], each = types.concat(subs), byType = {}, bySub = {}, byRow = {}, facets = {}, vocab = {}, me = {};
		var text = '', marks = [], sort = 'big', before = null, open = false, wide = null, on = null, opts = [], nodes = new Map(), anims = [], view = null, sheet = null, foot = null, rev = 0, quiet = 0, from = null, lit = false, mode = '', far = null, tall = 0, night = dark(), STORE = 'mp.find.' + o.page;
		function isA(r, t) { return t.f === 'sub' ? r.sub === t.id : r.type === t.id; }
		function kindOf(r) { return bySub[r.sub] || byType[r.type]; }
		function called(t, n) { return n === 1 && t.each ? t.each : t.name; }
		each.forEach(function (t) { t.each = t.each || t.name; t.f = subs.indexOf(t) < 0 ? 'type' : 'sub'; (t.f === 'sub' ? bySub : byType)[t.id] = t; t.count = rows.filter(function (r) { return isA(r, t); }).length; t.called = list(t.name); t.main = t.called.concat(list(t.words.join(' '))); t.bag = (t.f === 'sub' ? t.main : list(t.words.join(' '))).concat(list((t.narrow || []).join(' '))); t.near = list((t.nearby || []).join(' ')); t.weak = list((t.also || []).join(' ')); }); o.facets.forEach(function (f) { facets[f.id] = f; });

		/* ---------- the index: each word of a record, with where it stands and why it would be the answer ---------- */
		rows.forEach(function (r) {
			byRow[r.id] = r; r.bag = [];
			function add(field, words, why) { list(words).forEach(function (w) { r.bag.push({ w: w, f: field, why: why || '' }); vocab[w] = 1; }); }
			add('name', r.name); add('held', r.held || ''); add('who', r.who || ''); add('where', r.where || ''); add('where', r.where === 'UK' ? 'britain united kingdom' : r.where ? 'indian' : ''); add('line', r.line || ''); add('type', byType[r.type].words.join(' ')); if (bySub[r.sub]) add('sub', bySub[r.sub].name + ' ' + bySub[r.sub].words.join(' '), bySub[r.sub].each); if (bySub[r.sub]) bySub[r.sub].weak.forEach(function (w) { r.bag.push({ w: w, f: 'also', why: '' }); });
			if (r.year) { var m = r.month == null ? -1 : r.month; add('when', r.year + ' ' + (m < 0 ? '' : MONTH[m] + ' ' + LONG[m]), r.ends); } (r.tags || []).forEach(function (t) { add('tag', t.words, t.say); }); (r.extra || []).forEach(function (x) { add('sub', x.words, x.say); });
		});
		each.forEach(function (t) { t.bag.forEach(function (w) { vocab[w] = 1; }); }); vocab = Object.keys(vocab);

		function parse(t) {
			var all = cut(t); /* this year, next year */ all = all.filter(function (x, i) { var n = all[i + 1]; if (!n || n.w !== 'year' || (x.w !== 'thi' && x.w !== 'next') || !o.year) return !(x.w === 'year' && i && all[i - 1].year); x.year = true; x.w = String(o.year + (x.w === 'next' ? 1 : 0)); return true; }); var q = all.filter(function (x) { return !STOP[x.w]; }); if (!q.length) q = all;
			return q.map(function (x) {
				var w = x.w, hit = vocab.some(function (v) { return v.indexOf(w) === 0; }); if (hit || w.length < 4 || /^\d/.test(w)) return { w: w }; var like = vocab.filter(function (v) { return v.length > 2 && slip(w, v); }); return { w: w, like: like.length ? like : null };
			});
		}
		function fits(q, w) { return q.like ? q.like.indexOf(w) >= 0 : w.indexOf(q.w) === 0; }
		var FIRST = { name: 0, held: 1, who: 2, where: 3, line: 4, type: 5, when: 6, tag: 7, sub: 8, also: 9 };
		function hit(r, q) { var best = null; r.bag.forEach(function (b) { if ((!best || FIRST[b.f] < FIRST[best.f]) && fits(q, b.w)) best = b; }); return best; }
		function ofFacet(id, r) { var v = facets[id].of(r); return v == null || v === '' ? [] : [].concat(v); }
		function passes(r, but) { return marks.every(function (m) { return m.f === but || ofFacet(m.f, r).indexOf(m.v) >= 0; }); }
		function marked(f) { return marks.filter(function (m) { return m.f === f; })[0]; }

		/* ---------- the answer ---------- */
		function answer() {
			var q = parse(text), fine = marked('sub'), m_ = fine || marked('type'), t = m_ ? (fine ? bySub : byType)[m_.v] : null, bare = !q.length, a = { q: q, types: [], rows: [], mode: 'wall', slip: q.some(function (x) { return x.like; }) }, start = text.trim().toLowerCase();
			if (bare && !marks.length) return a;
			a.rows = rows.filter(function (r) { if (!passes(r)) return false; r.why = ''; r.hits = q.map(function (x) { return hit(r, x); }); if (r.hits.some(function (h) { return !h; }) || (r.hits.length && r.hits.every(function (h) { return h.f === 'also'; }))) return false; r.hits.forEach(function (h) { if (h.why && r.why.indexOf(h.why) < 0) r.why = h.why; }); r.first = !bare && (r.name.toLowerCase().indexOf(start) === 0 || (q[0].like && r.bag[0] && fits(q[0], r.bag[0].w))) ? 0 : 1; return true; });
			if (!t && !bare && !a.rows.length) { var only = each.filter(function (k) { return q.every(function (x) { return k.bag.some(function (w) { return x.w.length > 2 && fits(x, w); }); }); }); if (only.length) a.rows = rows.filter(function (r) { if (!only.some(function (k) { return isA(r, k); }) || !passes(r)) return false; r.why = ''; r.first = 1; r.hits = []; return true; }); }
			var soon = (sort === 'soon' && (t || text)) || (bare && !t && marked('year')); if (marked('year')) a.rows.forEach(function (r) { r.why = r.ends; });
			/* with the amounts hidden nothing may stand in the order of its size: that would tell which is the largest */
			var shut_ = o.hidden(), named = function (x, y) { return x.name.localeCompare(y.name); }, size = shut_ ? named : function (x, y) { return y.worth - x.worth; };
			a.rows.sort(function (x, y) { return (sort === 'big' && !soon ? x.first - y.first : 0) || (sort === 'name' ? named(x, y) : soon ? (x.on || '9') < (y.on || '9') ? -1 : (x.on || '9') > (y.on || '9') ? 1 : size(x, y) : size(x, y)); });
			if (soon) a.rows.forEach(function (r) { r.why = r.ends || r.why; });
			if (!t && !bare) {
				var can = each.filter(function (k) { var is = function (x, l) { return l.some(function (w) { return fits(x, w) && (x.like || x.w.length > 3 || w === x.w || k.called.indexOf(w) >= 0); }); }; return q.every(function (x) { return is(x, k.bag) || is(x, k.weak); }) && q.some(function (x) { return is(x, k.bag); }) && rows.some(function (r) { return isA(r, k) && passes(r); }); }), sure = function (k) { return q.every(function (x) { return k.bag.indexOf(x.w) >= 0 || k.weak.indexOf(x.w) >= 0; }); };
				if (can.some(sure)) can = can.filter(sure);
				/* a word for the whole kind (deposit) is the kind, not each finer type that has the word in its name */
				var ks = can.filter(function (k) { return k.f === 'type'; }); a.types = ks.concat(can.filter(function (k) { return k.f === 'sub' && !ks.some(function (p) { return p.id === k.of; }); })).slice(0, 3);
				/* where there is only one, the answer is the record itself and not its type */
				if (a.rows.length === 1) a.types = [];
			}
			/* under its own type's card a record need not say that it is one */
			if (a.types.length || (t && t.f === 'sub')) a.rows.forEach(function (r) { if (bySub[r.sub] && r.why === bySub[r.sub].each) r.why = ''; });
			/* the words are one type and nothing but it: that type opens, as if its tile had been pressed */
			a.whole = t && bare ? (a.rows.length > 1 ? t : null) : a.types.length === 1 && a.rows.length && a.rows.every(function (r) { return isA(r, a.types[0]); }) && a.rows.length === rows.filter(function (r) { return isA(r, a.types[0]) && passes(r); }).length ? a.types[0] : null;
			a.mode = a.whole ? 'type' : a.rows.length || a.types.length ? 'found' : 'none';
			if (a.mode === 'none') { var c = null; a.over = o.over ? o.over(q.map(function (x) { return x.w; })) : null; if (!t && !a.over) types.forEach(function (k) { if (c) return; if (q.some(function (x) { return x.w.length > 2 && !vocab.some(function (v) { return v.indexOf(x.w) === 0; }) && k.bag.concat(k.near).some(function (w) { return fits(x, w) || (x.w.length > 3 && slip(x.w, w)) || (x.w.length > 4 && w.length > 3 && (x.w.indexOf(w) >= 0 || slip(x.w.slice(1), w) || slip(x.w.slice(0, -1), w))); }); })) c = k; }); a.close = c; a.year = q.length === 1 && /^(19|20)\d\d$/.test(q[0].w) ? q[0].w : ''; a.money = !a.year && /^[\s\u00a3\u20b9$]*[\d.,]+\s*(?:k|cr|lakh)?\s*$/i.test(text); }
			return a;
		}

		/* ---------- one option: a type, a record or a way in. Its node is made once; what is in it is made again when its form or its words change ---------- */
		function node(key) { var n = nodes.get(key); if (!n) { n = el('div', 'f-o', null, { role: 'option', id: 'f-o' + ++uid, 'aria-selected': 'false' }); n._key = key; nodes.set(key, n); } return n; }
		/* the letters that answer are heavier and underlined, so the mark does not rest on colour */
		function mark(n, t, q) {
			if (!q || !q.length || (o.hidden() && /\d/.test(t))) return o.words(n, t); var at = 0; cut(t).forEach(function (c) { var x = q.filter(function (k) { return fits(k, c.w); })[0]; if (!x) return; if (c.i > at) o.words(n, t.slice(at, c.i)); var len = x.like ? c.n : Math.min(c.n, x.w.length); n.appendChild(el('mark', '', t.slice(c.i, c.i + len))); at = c.i + len; }); if (at < t.length) o.words(n, t.slice(at)); return n;
		}
		function txt(tag, cls, t, q) { return mark(el(tag, cls), t, q); }
		function count(n, t) { return n + ' ' + (n === 1 ? t.one : t.many); }
		function pic(n, item, px) { if (!n._pic) n._pic = el('span', 'f-pic', null, { 'aria-hidden': 'true' }); if (n._px !== px || n._rev !== rev) { n._px = px; n._rev = rev; o.pic(n._pic, item, px); } return n._pic; }
		function typeNode(t, form, a, l) {
			var sub = t.f === 'sub', n = node((sub ? 'S:' : 'T:') + t.id), all = l || rows.filter(function (r) { return isA(r, t); }), worth = sub ? sum(all) : total(all, types), key = [form, all.length, worth, rev, wide].join(); n._go = function () { if (form === 'whole') toIsland(t, n); else put({ f: t.f, v: t.id }, true); }; n._item = { type: t }; if (n._was === key) return n; n._was = key;
			n.className = 'f-o ' + (form === 'cell' ? '' : 'f-t ') + 'f-' + form; o.paint(n, t); empty(n); var see = !wide ? 'On the picture' : sub ? 'See them on the picture' : o.see, do_ = form === 'whole' ? see : form === 'card' ? all.length === 1 ? 'See it' : 'See all ' + all.length : '', name = called(t, all.length);
			(form === 'cell' ? [pic(n, { type: t }, 48), el('span', 'f-tx', [el('b', 'f-nm', name), el('span', 'f-n', all.length)])] : [pic(n, { type: t }, wide ? form === 'tile' ? 220 : 300 : 150), el('span', 'f-tx', [el('b', 'f-nm', name), el('span', 'f-l2', [String(all.length), el('span', 'f-w1', '\u00a0' + (all.length === 1 ? t.one : t.many))])]), o.words(el('b', 'f-fg'), K.pounds(worth)), do_ ? el('span', 'f-do', [do_, icon('go')]) : null]).forEach(function (x) { if (x) n.appendChild(x); });
			n.setAttribute('aria-label', o.plain(name + ', ' + count(all.length, t) + ', ' + K.pounds(worth)) + (form === 'whole' ? '. ' + see : '')); return n;
		}
		function note(r) { return r.ends || r.state || ''; }
		function rowNode(r, form, a) {
			var n = node('R:' + r.id), q = a.q, l2 = [r.held && r.name.indexOf(r.held) < 0 ? r.held : '', r.who, form === 'mini' ? kindOf(r).each : r.where].concat(r.line || []).filter(Boolean), why = form === 'mini' ? '' : r.why || '', key = [form, text, why, rev, wide, !!a.same].join('|'); n._go = function () { go(r, n); }; n._item = { row: r }; if (n._was === key) return n; n._was = key;
			n.className = 'f-o f-r f-' + form; o.paint(n, byType[r.type], r); empty(n); var second = el('span', 'f-l2'); if (why && form === 'row' && !wide) second.appendChild(o.words(el('span', 'f-why'), why)); l2.forEach(function (t, i) { if (second.firstChild) second.appendChild(document.createTextNode('\u00a0\u00b7 ')); mark(second, t, q); });
			var tx = el('span', 'f-tx', [form === 'best' ? el('span', 'f-eb', kindOf(r).each) : null, txt('b', 'f-nm', r.name, q), second]);
			[pic(n, { row: r }, form === 'best' ? (wide ? 300 : 150) : 48), tx, form === 'row' && wide ? o.words(el('span', 'f-wn' + (why ? ' f-why' : '')), why || (a.same ? '' : note(r))) : null, o.words(el('b', 'f-fg'), r.say)].forEach(function (x) { if (x) n.appendChild(x); });
			if (form === 'best') { n.appendChild(el('span', 'f-fs', r.facts.slice(0, 2).map(function (f) { return el('span', '', [el('span', '', f[0]), o.words(el('b'), f[1])]); }))); n.appendChild(el('span', 'f-do', ['Go to it', icon('go')])); }
			n.setAttribute('aria-label', o.plain([r.name, kindOf(r).one, r.held && r.name.indexOf(r.held) < 0 ? r.held : '', r.who, r.where, r.say, why].filter(Boolean).join(', '))); return n;
		}
		function wayNode(f, v, n_) { var n = node('W:' + f.id + ':' + v), key = [n_, rev].join(); n._go = function () { put({ f: f.id, v: v }, true); }; n._item = null; if (n._was === key) return n; n._was = key; n.className = 'f-o f-w'; empty(n).appendChild(el('span', '', f.name(v))); n.appendChild(el('span', 'f-n', n_)); n.setAttribute('aria-label', f.name(v) + ', ' + (n_ === 1 ? '1 ' + o.one : n_ + ' ' + o.many)); return n; }
		/* what a facet holds in these records, with how many: only what is there */
		function values(f, l) { var c = {}, order = []; l.forEach(function (r) { ofFacet(f.id, r).forEach(function (v) { if (!c[v]) { c[v] = 0; order.push(v); } c[v]++; }); }); return order.sort(f.order === 'up' ? undefined : f.order ? function (a, b) { return f.order.indexOf(a) - f.order.indexOf(b); } : function (a, b) { return c[b] - c[a]; }).map(function (v) { return [v, c[v]]; }); }
		function group(title, kids, cls, aside) { var id = 'f-g' + ++uid, h = el('div', 'f-gh', [el('span', '', title, { id: id }), aside ? el('span', 'f-ga', aside) : null]); return el('div', 'f-g ' + (cls || ''), [h, el('div', 'f-gi', kids, { role: 'presentation' })], { role: 'group', 'aria-labelledby': id }); }

		/* ---------- what is on this place: its line of narrowing, and its answers ---------- */
		var top_ = el('div', 'f-top'), box = el('div', 'f-lb', null, { role: 'listbox', id: 'f-list' + ++uid, 'aria-label': 'Answers' }), scroll = el('div', 'f-scroll', box, { 'data-scrolls': '' }), place = el('div', 'f-place', [top_, scroll]);
		var said = el('p', 'sr-only', null, { role: 'status' }); place.appendChild(said);
		var input = el('input', 'f-in', null, { type: 'text', role: 'combobox', 'aria-expanded': 'false', 'aria-controls': box.id, 'aria-autocomplete': 'list', 'aria-label': 'Find ' + (/^[aeiou]/.test(o.one) ? 'an ' : 'a ') + o.one, autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', enterkeyhint: 'search', 'data-testid': 'mp.find.input' });
		var pill = el('span', 'f-pill'), wipe = el('button', 'f-wipe', el('span', '', icon('no')), { type: 'button', 'aria-label': 'Clear the search', go: function (e) { e.stopPropagation(); clear(); if (open) input.focus({ preventScroll: true }); else if (sheetField.isConnected) sheetField.focus({ preventScroll: true }); } });
		var key = el('kbd', 'f-key', '/', { 'aria-hidden': 'true' }), field = el('div', 'f-field', [icon('look'), pill, input, wipe, key]);
		/* on the page itself, on a phone: the same capsule, which opens the tall sheet */
		var shown = el('span', 'f-sh'), sheetField = el('button', 'f-open', [icon('look'), shown], { type: 'button', 'aria-haspopup': 'dialog', 'data-testid': 'mp.find.open', go: function () { show(true); } }), home = el('div', 'f-home', null, { role: 'search' });

		function chip(f, v, n, pressed) { var b = el('button', 'f-chip' + (pressed ? ' on' : ''), [f.id === 'sub' && o.small ? o.small(v) : null, el('span', '', f.name(v)), pressed ? icon('no') : el('span', 'f-n', n)], { type: 'button', 'aria-pressed': String(!!pressed), 'aria-label': pressed ? f.name(v) + ', take away' : f.name(v) + ', ' + n, 'data-chip': f.id + ':' + v, go: function () { if (pressed) drop(f.id); else put({ f: f.id, v: v }); } }); if (f.id === 'sub') b.classList.add('pic'); if (pressed && f.id === 'type') { b.classList.add('dyed'); o.paint(b, byType[v]); } return b; }
		var HOW = { big: ['Largest', 'Largest first'], soon: ['Soonest', 'Soonest first'], name: ['Name', 'By name'] };
		function sorts(a) { return a.mode !== 'type' || a.rows.length < 3 ? [] : ['big', 'soon', 'name'].filter(function (h) { return h === 'big' ? !o.hidden() : h !== 'soon' || a.rows.filter(function (r) { return r.on; }).length > 1; }); }
		function roomy() { return field.offsetWidth >= 900; }
		function bar(a) {
			var by = sort === 'big' && o.hidden() ? 'name' : sort, held = top_.contains(document.activeElement) && document.activeElement.dataset.chip, how = sorts(a), one = a.rows.length && a.rows.every(function (r) { return r.type === a.rows[0].type; }), x = K.$('.f-chips', top_), left = x ? x.scrollLeft : 0; empty(top_); if (a.mode === 'wall' || (a.mode === 'none' && !marks.length)) { top_.hidden = true; return; } top_.hidden = false;
			var l = el('div', 'f-chips', marks.map(function (m) { return chip(facets[m.f], m.v, 0, true); }), { role: 'group', 'aria-label': 'Narrow what is found', 'data-scrolls': '' });
			o.facets.filter(function (f) { return !marked(f.id) && (f.id !== 'sub' || one) && (f.narrow || (a.mode === 'type' && f.id !== 'type')); }).forEach(function (f) { var v = values(f, a.rows); if (v.length < 2) return; v = v.filter(function (x) { return x[1] < a.rows.length; }); if (!v.length) return; l.appendChild(el('i', 'f-sep')); v.slice(0, f.id === 'type' || f.id === 'sub' ? 7 : f.id === 'year' ? 5 : 4).forEach(function (x) { l.appendChild(chip(f, x[0], x[1])); }); }); if (l.firstChild && l.firstChild.className === 'f-sep') l.firstChild.remove(); top_.appendChild(l); l.scrollLeft = left; l.addEventListener('wheel', function (e) { if (l.scrollWidth <= l.clientWidth || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return; e.preventDefault(); l.scrollLeft += e.deltaY; }, { passive: false }); edge(l); l.addEventListener('scroll', function () { edge(l); });
			if (wide && how.length) top_.appendChild(el('div', 'f-sort', how.map(function (h) { return el('button', '', HOW[h][0], { type: 'button', 'aria-pressed': String(by === h), 'data-chip': 'sort:' + h, go: function () { sort = h; draw(); } }); }), { role: 'group', 'aria-label': 'Sort' }));
			/* on a phone the order is one chip beside the thumb, which goes round */
			if (!wide && how.length) { var next = how[(how.indexOf(by) + 1) % how.length]; l.insertBefore(el('button', 'f-chip f-turn', [icon('sort'), HOW[by][1]], { type: 'button', 'data-chip': 'sort', 'aria-label': 'Sorted: ' + HOW[by][1] + '. Change to: ' + HOW[next][1], go: function () { sort = next; draw(); } }), l.children[marks.length] || null); }
			if (!l.firstChild) { l.remove(); if (!top_.firstChild) top_.hidden = true; }
			if (held) { var b = K.$$('[data-chip]', top_).filter(function (n) { return n.dataset.chip === held; })[0]; (b || input).focus({ preventScroll: true }); }
		}
		function edge(l) { l.classList.toggle('more', l.scrollWidth - l.clientWidth - l.scrollLeft > 6); }
		function lately() { var l = []; try { l = JSON.parse(localStorage.getItem(STORE) || '[]'); } catch (e) {} return l.map(function (id) { return byRow[id]; }).filter(Boolean).slice(0, 4); }
		function keep(id) { try { localStorage.setItem(STORE, JSON.stringify([id].concat(JSON.parse(localStorage.getItem(STORE) || '[]').filter(function (x) { return x !== id; })).slice(0, 4))); } catch (e) {} }
		function save() { try { sessionStorage.setItem(STORE, JSON.stringify({ text: text, marks: marks, sort: sort })); } catch (e) {} }

		function fill(a) {
			var kids = [];
			if (a.mode === 'wall') {
				kids.push(el('div', 'f-tiles n' + types.length, types.map(function (t) { return typeNode(t, 'tile', a); }), { role: 'group', 'aria-label': 'Types' }));
				var fines = types.reduce(function (l, t) { return l.concat(subs.filter(function (k) { return k.of === t.id && k.count; })); }, []); if (fines.length) { var cells = el('div', 'f-cells', fines.map(function (t) { return typeNode(t, 'cell', a); }), { role: 'group', 'aria-label': 'What it is' }); cells._n = fines.length; kids.push(cells); }
				var ways = o.facets.filter(function (f) { return f.title; }).map(function (f) { var v = values(f, rows).filter(function (x) { return x[1] < rows.length && (!f.least || x[1] >= f.least); }).slice(0, 12); return v.length > 1 || (v.length && f.id !== 'where') ? group(f.title, v.map(function (x) { return wayNode(f, x[0], x[1]); }), 'f-way w-' + f.id) : null; }), late = lately();
				kids.push(el('div', 'f-low', [el('div', 'f-ways', ways, { role: 'presentation' }), late.length ? group('Looked at lately', late.map(function (r) { return rowNode(r, 'mini', a); }), 'f-late', 'On this device') : null], { role: 'presentation' }));
			} else if (a.mode === 'none') {
				var t = text.trim(), over = a.over, n = el('div', 'f-none', [el('p', 'f-n1', t ? 'Nothing here matches \u201c' + t + '\u201d.' : 'Nothing here is all of that.'), el('p', 'f-n2', a.year ? 'Nothing on record ends in ' + a.year + '.' : a.money ? 'Amounts are not searched. Try a name, a type, a bank or a year.' : over ? over.say : a.close ? 'The nearest type is ' + a.close.name + '.' : marks.length ? 'Take one of the marks above away, or start again.' : 'Try a name, a type, a bank or a year.')], { role: 'presentation' });
				if (a.close) n.appendChild(typeNode(a.close, 'card', a)); else if (!marks.length) n.appendChild(el('div', 'f-start', types.map(function (k) { return wayNode(facets.type, k.id, k.count); }), { role: 'group', 'aria-label': 'Or start from a type' })); n.appendChild(el('div', 'f-acts', [over ? el('a', 'f-b f-ask', [over.go, icon('go')], { href: over.href }) : null, el('button', 'f-b', 'Clear', { type: 'button', go: function () { clear(); input.focus({ preventScroll: true }); } }), el('button', 'f-b' + (over ? '' : ' f-ask'), [icon('chat'), 'Ask MyPaisa'], { type: 'button', go: function () { hide(true); o.ask(t); } })])); kids.push(n);
			} else {
				var lead = [], rest = a.rows, tone = a.whole; /* a note every row would carry says nothing */ a.same = rest.length > 2 && rest.every(function (r) { return note(r) === note(rest[0]); }); if (a.mode === 'type') lead.push(typeNode(tone, 'whole', a, a.rows)); else if (a.types.length) lead = a.types.map(function (k) { return typeNode(k, 'card', a, rows.filter(function (r) { return isA(r, k) && passes(r); })); }); else { lead.push(rowNode(rest[0], 'best', a)); rest = rest.slice(1); }
				var head = el('div', 'f-found', [el('span', '', (a.mode === 'type' ? count(a.rows.length, tone) : a.rows.length + ' found') + (a.slip ? ' for \u201c' + like(a) + '\u201d' : '')), o.words(el('b'), K.pounds(total(a.rows, types)))]); if (o.light && a.rows.length && a.rows.length < rows.length && a.mode === 'found') head.appendChild(el('button', 'f-see', [icon('eye'), wide ? 'See ' + (a.rows.length === 1 ? 'it' : 'them') + ' on the picture' : 'On the picture'], { type: 'button', go: function () { lights(a.rows); hide(true); } }));
				var g = []; if (a.mode === 'type') g.push(el('div', 'f-g', el('div', 'f-gi', rest.map(function (r) { return rowNode(r, 'row', a); }), { role: 'presentation' }), { role: 'group', 'aria-label': tone.name })); else { var seen = []; rest.forEach(function (r) { if (seen.indexOf(r.type) < 0) seen.push(r.type); }); seen.forEach(function (id) { var l = rest.filter(function (r) { return r.type === id; }).map(function (r) { return rowNode(r, 'row', a); }); g.push(seen.length > 1 || (a.rows[0] !== rest[0] && a.rows[0].type !== id) ? group(byType[id].name, l, 'f-of', String(l.length)) : el('div', 'f-g', el('div', 'f-gi', l, { role: 'presentation' }), { role: 'group', 'aria-label': byType[id].name })); }); }
				/* beside a long list the answer stands as tall as the panel; over a short one it lies across it, so neither leaves an empty half */
				a.side = wide && roomy() && lead.length === 1 && rest.length > 5; place._roomy = roomy(); kids.push(el('div', 'f-lead' + (lead.length > 1 ? ' two' : !rest.length ? ' solo' : a.side ? ' beside' : ' over'), lead, { role: 'presentation' }), rest.length ? el('div', 'f-list', [a.mode === 'type' && !a.slip ? null : head].concat(g), { role: 'presentation' }) : null);
			}
			return kids;
		}
		function like(a) { return a.q.map(function (x) { return x.like ? x.like.slice().sort(function (p, q) { return Math.abs(p.length - x.w.length) - Math.abs(q.length - x.w.length); })[0] : x.w; }).join(' '); }

		/* ---------- the answer is there in the same frame; what was on the screen goes to its new place ---------- */
		function pane() { return wide ? scroll : sheet ? sheet.body : scroll; }
		function where() { var m = new Map(), v = pane().getBoundingClientRect(); nodes.forEach(function (n, k) { if (!n.isConnected || !n._pic) return; var r = n.getBoundingClientRect(); if (r.width && r.bottom > v.top - 40 && r.top < v.bottom + 40) m.set(k, { r: r, p: n._pic.getBoundingClientRect() }); }); return m; }
		function draw(still) {
			var a = view = answer(), was = open && !still && !K.reduced() ? where() : null, old = mode, moved = on; anims.splice(0).forEach(function (x) { x.cancel(); }); mode = a.mode; place.className = 'f-place is-' + a.mode + (wide ? ' wide' : '');
			bar(a); var kids = fill(a); place.classList.toggle('is-side', !!a.side); empty(box); kids.forEach(function (k) { if (k) box.appendChild(k); }); fit(); opts = K.$$('.f-o', box); if (!still) pane().scrollTop = 0;
			on = null; opts.forEach(function (n) { n.classList.remove('is-on'); n.setAttribute('aria-selected', 'false'); }); aim(a.mode === 'wall' || (a.mode === 'none' && !a.close) ? null : opts[0], true); head();
			if (was) flow(was, old === 'wall' && a.mode !== 'wall'); clearTimeout(quiet); quiet = setTimeout(function () { if (open) said.textContent = a.mode === 'wall' ? '' : a.mode === 'none' ? 'Nothing found' : a.rows.length + ' found' + (opts[0] ? '. ' + opts[0].getAttribute('aria-label') : ''); }, 500); if (o.after) o.after(); void moved;
		}
		function play(n, keys, ms, more) { var x = n.animate(keys, Object.assign({ duration: ms, easing: K.ease.smooth, fill: 'backwards' }, more || {})); anims.push(x); return x; }
		function flow(was, out) {
			var now = where(), i = 0; now.forEach(function (b, k) {
				var n = nodes.get(k), a = was.get(k), s; if (a) {
					var dx = a.r.left - b.r.left, dy = a.r.top - b.r.top; if (Math.abs(dx) + Math.abs(dy) > 0.5) play(n, [{ transform: 'translate(' + dx + 'px,' + dy + 'px)' }, { transform: 'none' }], 260); if (Math.abs(a.p.width - b.p.width) > 1) { s = a.p.width / b.p.width; play(n._pic, [{ transformOrigin: '0 0', transform: 'translate(' + (a.p.left - a.r.left - b.p.left + b.r.left) + 'px,' + (a.p.top - a.r.top - b.p.top + b.r.top) + 'px) scale(' + s + ')' }, { transformOrigin: '0 0', transform: 'none' }], 260); } return;
				}
				/* out of the wall: a record's picture comes from its type's own picture, or its tile */
				var it = out && n._item && n._item.row, c = it && was.get('S:' + it.sub), t = c || (it && was.get('T:' + it.type)); i++; if (t && i < 14) { s = c ? t.p.width / b.p.width : Math.min(1.6, t.p.width * 0.4 / b.p.width); play(n._pic, [{ transform: 'translate(' + (t.p.left + t.p.width / 2 - b.p.left - b.p.width / 2) + 'px,' + (t.p.top + t.p.height * (c ? 0.5 : 0.4) - b.p.top - b.p.height / 2) + 'px) scale(' + s + ')' }, { transform: 'none' }], 320, { delay: Math.min(i, 8) * 12 }); } else play(n, [{ transform: 'translateY(8px)', opacity: 0.35 }, { transform: 'none', opacity: 1 }], 200);
			});
		}
		function aim(n, quietly) { if (on === n) return; if (on) { on.classList.remove('is-on'); on.setAttribute('aria-selected', 'false'); } on = n || null; if (!on) { input.removeAttribute('aria-activedescendant'); return; } on.classList.add('is-on'); on.setAttribute('aria-selected', 'true'); input.setAttribute('aria-activedescendant', on.id); if (o.ready && on._item) o.ready(on._item); if (quietly) return; var p = pane(), v = p.getBoundingClientRect(), r = on.getBoundingClientRect(), t = v.top + 8, b = v.bottom - 12; if (r.top < t) p.scrollTop += r.top - t; else if (r.bottom > b) p.scrollTop += Math.min(r.bottom - b, r.top - t); }
		/* the arrows: down a list one at a time; on the wall, to what is nearest that way */
		function step(k) {
			if (!opts.length) return; if (!on) return aim(k === 'ArrowUp' ? opts[opts.length - 1] : opts[0]); if (mode !== 'wall') { var i = opts.indexOf(on) + (k === 'ArrowUp' ? -1 : 1); return aim(opts[(i + opts.length) % opts.length]); }
			var a = on.getBoundingClientRect(), best = null, least = 1e9, side = k === 'ArrowLeft' || k === 'ArrowRight', way = k === 'ArrowLeft' || k === 'ArrowUp' ? -1 : 1; opts.forEach(function (n) { if (n === on) return; var b = n.getBoundingClientRect(), dx = b.left + b.width / 2 - a.left - a.width / 2, dy = b.top + b.height / 2 - a.top - a.height / 2, same = b.top < a.bottom - 4 && b.bottom > a.top + 4, d; if (side) { if (!same || dx * way <= 0) return; d = Math.abs(dx); } else { if (same || dy * way <= 0) return; d = Math.abs(dy) * 3 + Math.max(0, b.left - a.right, a.left - b.right) * 2 + Math.abs(b.left - a.left) * 0.2; } if (d < least) { least = d; best = n; } });
			if (best) aim(best); else if (side) { var j = opts.indexOf(on) + way; if (opts[j]) aim(opts[j]); } else if (way < 0) aim(null);
		}

		/* ---------- what is asked ---------- */
		function put(m, fresh) { if (m.f === 'type' || m.f === 'sub') { before = { text: text, marks: marks.slice() }; if (fresh) { text = ''; input.value = ''; } } marks = marks.filter(function (x) { return x.f !== m.f && !(m.f === 'type' && x.f === 'sub'); }).concat(m); sort = 'big'; save(); draw(); }
		function drop(f) { marks = marks.filter(function (m) { return m.f !== f && !(f === 'type' && m.f === 'sub'); }); if ((f === 'type' || f === 'sub') && before && !text) { text = input.value = before.text; } before = null; sort = 'big'; save(); draw(); }
		function clear() { text = input.value = ''; marks = []; before = null; sort = 'big'; lights(null); save(); draw(); }
		function lights(l) { if (!o.light) return; if (!l) { if (lit) o.light(null); lit = false; return; } var ids = {}; l.forEach(function (r) { ids[r.of || r.id] = 1; }); lit = true; o.light(ids, l); o.say(l.length + ' shown on the picture'); }
		function head() { var m = marks.map(function (x) { return facets[x.f].name(x.v); }).join(', '), has = !!(text || m); field.classList.toggle('has', has); home.classList.toggle('has', has); pill.hidden = !m || open; pill.textContent = m; var hint = wide ? o.hint : innerWidth < 360 ? 'Find ' + (/^[aeiou]/.test(o.one) ? 'an ' : 'a ') + o.one : o.brief; input.placeholder = m ? open ? 'Narrow it' : '' : hint; shown.textContent = [m, text].filter(Boolean).join(' \u00b7 ') || hint; sheetField.classList.toggle('has', has); }

		/* ---------- opening and closing: a panel under the field on a laptop, a tall sheet on a phone ---------- */
		function show(byHand, take) {
			if (open) return; open = true; from = null; lights(null); if (wide) {
				if (K.scroller && K.scroller.scrollTop > 0) K.scroller.scrollTop = 0; place.style.minHeight = ''; home.appendChild(place); fitPanel(); home.classList.add('is-open'); draw(true); input.setAttribute('aria-expanded', 'true'); input.focus({ preventScroll: true }); if (take) input.select(); if (o.hush) o.hush(true);
				if (!K.reduced()) { var x = place.animate([{ transform: 'translateY(-10px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 200, easing: K.ease.smooth }); anims.push(x); rise(); }
			} else {
				/* as on an iPhone: the field is at the foot, over the keyboard, what narrows it right above it, and the answers have the whole of the rest */
				var cancel = el('button', 'f-cancel', 'Cancel', { type: 'button', go: function () { hide(true); } }); foot = el('div', 'f-foot', [top_, el('div', 'f-bar', [field, cancel])]); place.style.minHeight = '100vh'; sheet = Sheet.open({ title: 'Find ' + o.many, body: place, foot: foot, from: sheetField, onclose: function () { sheet = null; if (open) shut(); } }); sheet.node.classList.add('f-sht'); sheet.to(1); place.style.minHeight = ''; draw(true); input.setAttribute('aria-expanded', 'true');
				/* Safari would push the whole page up to show a field at the foot; out of its sight for the one frame it is given the keyboard, it stays where it is */
				input.style.transform = 'translateY(-100vh)'; input.focus({ preventScroll: true }); requestAnimationFrame(function () { input.style.transform = ''; }); if (take && text) input.select(); sheet.body.addEventListener('touchmove', function () { if (document.activeElement === input) input.blur(); }, { passive: true }); keys(); rise();
			}
		}
		/* the wall comes up tile after tile, once */
		function rise() { if (K.reduced() || mode !== 'wall') return; K.$$('.f-tile', box).forEach(function (n, i) { play(n, [{ transform: 'translateY(26px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 340, { delay: i * 26 }); play(n._pic, [{ transform: 'translateY(18px) scale(0.86)' }, { transform: 'none' }], 420, { delay: 40 + i * 30, easing: K.ease.spring }); }); K.$$('.f-cell', box).forEach(function (n, i) { play(n._pic, [{ transform: 'translateY(16px) scale(0.7)', opacity: 0 }, { transform: 'none', opacity: 1 }], 360, { delay: 120 + i * 13, easing: K.ease.spring }); }); }
		function fitPanel() { var a = field.getBoundingClientRect(), s = o.stage.getBoundingClientRect(); tall = Math.round(Math.max(420, Math.min(s.bottom, innerHeight - 20) - a.bottom - 12)); place.style.setProperty('--tall', tall + 'px'); }
		/* the panel ends where what it holds ends. The five tiles take what room is over, up to their best height; the answer beside a list is as tall as the panel */
		function fit() {
			if (!wide) return; var c = K.$('.f-cells', box); if (c) { var most = Math.max(4, Math.min(11, Math.floor(box.clientWidth / 86))); c.style.setProperty('--n', Math.ceil(c._n / Math.ceil(c._n / most))); }
			if (mode !== 'wall') { place.style.setProperty('--pane', tall - (top_.hidden ? 0 : top_.offsetHeight) - 24 + 'px'); return; } place.style.setProperty('--tile', '184px'); place.style.setProperty('--tile', Math.round(Math.max(184, Math.min(260, box.querySelector('.f-tile').offsetWidth + 76, 184 + tall - scroll.scrollHeight))) + 'px');
		}
		/* how much of the page the keyboard covers */
		function keys() { var v = window.visualViewport, k, was; if (!sheet || !v || !foot) return; k = Math.max(0, Math.round(innerHeight - v.height - v.offsetTop)); if (k < 80) k = 0; was = foot._k || 0; if (k === was) return; foot._k = k; foot.parentNode.style.setProperty('--keys', k + 'px'); if (!K.reduced()) foot.animate([{ transform: 'translateY(' + (k - was) + 'px)' }, { transform: 'none' }], { duration: 250, easing: K.ease.sheet }); if (on) { var n = on; on = null; aim(n); } }
		function shut() { open = false; input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant'); if (o.hush) o.hush(false); head(); }
		function hide(back) {
			if (!open) return; if (!wide) { var s = sheet; if (s) s.close(); shut(); return; } shut(); if (back && home.contains(document.activeElement)) input.focus({ preventScroll: true }); else if (place.contains(document.activeElement)) document.activeElement.blur();
			home.classList.remove('is-open'); function off() { if (!open) place.remove(); } if (K.reduced()) return off(); place.animate([{ transform: 'none', opacity: 1 }, { transform: 'translateY(30px)', opacity: 0 }], { duration: 220, easing: K.ease.out, fill: 'forwards' }).finished.then(function (x) { off(); x.cancel(); }, off);
		}

		/* ---------- the one moment: the picture leaves its row and becomes the thing on the island ---------- */
		function fly(n, item) {
			if (K.reduced() || !n._pic) return null; var a = n._pic.getBoundingClientRect(), size = 420, c = o.copy(n._pic, item, size), t0 = 0, MS = 760, last = null; if (!c || !a.width) return null;
			if (o.gone) o.gone(item, true); var left = n._pic; left.style.visibility = 'hidden'; var f = el('div', 'k-over f-fly', c); f.style.width = f.style.height = size + 'px'; document.body.appendChild(f); function put_(x, y, w) { f.style.transform = 'translate3d(' + x.toFixed(2) + 'px,' + y.toFixed(2) + 'px,0) scale(' + (w / size).toFixed(4) + ')'; } put_(a.left, a.top, a.width);
			return new Promise(function (ok) {
				function done() { left.style.visibility = ''; if (o.gone) o.gone(item, false); if (!f.isConnected) return ok(); f.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, easing: 'linear', fill: 'forwards' }).finished.then(function () { f.remove(); }, function () { f.remove(); }); ok(); }
				requestAnimationFrame(function run(t) {
					if (!t0) t0 = t; if (!f.isConnected) return done(); var p = Math.min(1, (t - t0) / MS), e = p < 0.4 ? 2.5 * p * p : 1 - Math.pow(1 - p, 2) / 0.6, b = o.at(item, c) || last; if (b) last = b; else if (p > 0.5) return done(); b = b || { x: a.left, y: a.top, w: a.width };
					/* it lifts a little toward the hand before it goes, and comes down on its place */
					var up = Math.sin(Math.PI * Math.min(1, p * 1.15)), w = a.width + (b.w - a.width) * e + up * Math.min(70, a.width * 0.5), cx = a.left + a.width / 2 + (b.x + b.w / 2 - a.left - a.width / 2) * e, cy = a.top + a.width / 2 + (b.y + b.w / 2 - a.top - a.width / 2) * e - up * 26; put_(cx - w / 2, cy - w / 2, w); if (p < 1) requestAnimationFrame(run); else done();
				});
			});
		}
		function land(p, last) { var end = function () { if (last) last(); }; if (p) p.then(end); else end(); }
		function go(r, n) { keep(r.id); save(); lights(null); var p = fly(n, { row: r }); hide(false); o.go(r, function (focus) { land(p, focus); }); }
		function toIsland(t, n) { save(); lights(null); var l = view.rows, sub = t.f === 'sub', p = fly(n, sub ? { row: l[0] } : { type: t }); hide(false); o.island(sub ? byType[t.of] : t, function (focus) { land(p, focus); }, l); if (sub) lights(l); }

		/* ---------- the hand and the keys ---------- */
		input.addEventListener('input', function () { text = input.value; if (!open) show(); save(); draw(); });
		field.addEventListener('pointerdown', function (e) { if (e.target.closest('button')) return; if (e.target !== input) { e.preventDefault(); input.focus({ preventScroll: true }); } }); field.addEventListener('click', function (e) { if (!e.target.closest('button') && !open) show(true); });
		input.addEventListener('keydown', function (e) {
			if (e.isComposing) return; var k = e.key; /* the key that opens the search is not a word in it */ if (k === '/' && !text) { e.preventDefault(); if (!open) show(true); return; } if (k === 'Escape') { e.preventDefault(); e.stopPropagation(); if (text || marks.length) clear(); else if (open) hide(true); return; }
			if (k === 'ArrowDown' || k === 'ArrowUp' || ((k === 'ArrowLeft' || k === 'ArrowRight') && mode === 'wall' && open && on && !text)) { e.preventDefault(); if (!open) return show(); step(k); } else if (k === 'Enter') { e.preventDefault(); if (!open) return show(); if (on) on._go(); } else if (k === 'Backspace' && !text && marks.length && !e.repeat) { e.preventDefault(); drop(marks[marks.length - 1].f); }
		});
		[place, top_].forEach(function (n) { n.addEventListener('keydown', back); }); function back(e) { if (e.key !== 'Escape' || e.target === input) return; e.preventDefault(); e.stopPropagation(); input.focus({ preventScroll: true }); if (text || marks.length) clear(); else hide(true); }
		box.addEventListener('click', function (e) { var n = e.target.closest('.f-o'); if (n && box.contains(n)) { aim(n, true); n._go(); } }); box.addEventListener('pointerdown', function (e) { if (e.pointerType === 'mouse' && e.target.closest('.f-o')) e.preventDefault(); });
		box.addEventListener('pointermove', function (e) { if (e.pointerType !== 'mouse') return; if (far && Math.abs(e.clientX - far[0]) + Math.abs(e.clientY - far[1]) < 2) return; far = [e.clientX, e.clientY]; var n = e.target.closest('.f-o'); if (n) aim(n, true); });
		document.addEventListener('pointerdown', function (e) { if (open && wide && !home.contains(e.target)) hide(false); }, true); home.addEventListener('focusout', function (e) { if (open && wide && e.relatedTarget && !home.contains(e.relatedTarget)) hide(false); });
		document.addEventListener('keydown', function (e) { if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey || !home.isConnected || !home.firstChild || Sheet.now()) return; var t = e.target; if (t && t.closest && t.closest('input,textarea,select,[contenteditable]')) return; e.preventDefault(); show(true, true); });
		if (window.visualViewport) ['resize', 'scroll'].forEach(function (e) { visualViewport.addEventListener(e, keys); });
		addEventListener('resize', function () { if (!open) return; if (wide) { fitPanel(); if (mode !== 'wall' && place._roomy !== roomy()) draw(true); else fit(); } else if (sheet) { /* the sheet measures itself again: it stays the tall one */ place.style.minHeight = '100vh'; setTimeout(function () { place.style.minHeight = ''; }, 60); } });
		new MutationObserver(function () { if (night === dark()) return; night = dark(); me.again(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });

		/* ---------- where the field stands: in the head on a laptop, first in the standing sheet on a phone ---------- */
		function seat() { var w = Sheet.wide(); if (w === wide) return; if (open) hide(false); wide = w; rev++; empty(home); home.className = 'f-home' + (w ? '' : ' low'); if (w) { place.insertBefore(top_, place.firstChild); home.appendChild(field); K.$('.mp-pagehead').appendChild(home); } else { home.appendChild(sheetField); home.appendChild(wipe.cloneNode(true)); home.lastChild.addEventListener('click', function (e) { e.stopPropagation(); clear(); sheetField.focus({ preventScroll: true }); }); } head(); }
		me.type = function (id) { if (!byType[id]) return show(true); text = input.value = ''; before = null; marks = [{ f: 'type', v: id }]; sort = 'big'; save(); show(true); };
		me.home = home; me.seat = seat; me.show = show; me.hide = hide; me.again = function () { rev++; nodes.forEach(function (n) { n._was = null; }); if (open) draw(true); }; Object.defineProperty(me, 'open', { get: function () { return open; } });
		o.eye(function () { me.again(); });
		/* on the way back from a record's own page, what was asked is still in the field */
		try { var nav = performance.getEntriesByType('navigation')[0]; if ((nav && nav.type === 'back_forward') || (o.back && o.back(document.referrer))) { var s = JSON.parse(sessionStorage.getItem(STORE) || 'null'); if (s) { text = input.value = s.text || ''; marks = (s.marks || []).filter(function (m) { return facets[m.f] && (m.f === 'sub' ? bySub[m.v] : m.f === 'type' ? byType[m.v] : true); }); sort = s.sort || 'big'; } } } catch (e) {}

		/* a phone's sheet is stood again when the page is drawn again: the field goes in with it, before its height is taken */
		var stand = Sheet.stand; Sheet.stand = function (q) { seat(); return stand(wide ? q : Object.assign({}, q, { head: [home].concat(q.head) })); };
		addEventListener('resize', seat); seat(); return me;
	};
	function dark() { return document.documentElement.classList.contains('t-dark'); }
	/* a small picture of a type, for a row, a chip or a suggestion: the flat twin, drawn once and copied after */
	var drawn = new Map(); window.Find.small = function (type, q) { q = q || {}; var k = [type, q.tone || '', q.country || '', q.form || '', dark()].join('|'), s = drawn.get(k); if (!s) { s = window.Flat.draw(type, { size: 48, small: true, night: dark(), tone: q.tone, country: q.country, form: q.form }); drawn.set(k, s); } return s.cloneNode(true); };
	/* with no 3D: one, two or three flat twins on a flat island, pale, for a card of their kind's own colour */
	window.Find.island = function (list, tone) {
		var s = document.createElementNS(NS, 'svg'), night = dark(), n = list.length, at = n === 1 ? [[48, 18, 104]] : n === 2 ? [[96, 38, 66], [30, 22, 90]] : [[16, 50, 56], [128, 50, 56], [56, 14, 88]]; s.setAttribute('viewBox', '0 0 200 200'); s.setAttribute('aria-hidden', 'true');
		var f = window.Flat.pen(s, tone, night, false); f.path('tone-lit', 'M14 122L42 150L66 156L88 190L112 172L136 160L162 146L186 122Z'); f.path('tone', 'M88 190L112 172L136 160L162 146L186 122L120 130L100 150Z'); f.path('tone-pale', 'M14 122L30 108L72 100L128 100L170 108L186 122L160 134L104 139L48 135Z'); f.path('tone-wash', 'M26 120L40 110L76 104L126 104L162 110L174 120L150 128L104 132L54 129Z');
		list.map(function (q, i) { return [q, at[n === 1 ? 0 : n === 2 ? 1 - i : 2 - i]]; }).reverse().forEach(function (x) { var t = window.Flat.draw(x[0].type, { size: x[1][2], small: false, night: night, country: x[0].country, form: x[0].form }); t.setAttribute('x', x[1][0]); t.setAttribute('y', x[1][1]); s.appendChild(t); }); return s;
	};
	/* for the flight: the picture that was in the row, and over it the large one that takes its place while it leaves */
	window.Find.turn = function (holder, big) {
		var was = holder.firstChild, box = el('div'), ALL = 'position:absolute;inset:0;width:100%;height:100%;display:block'; box.style.cssText = 'position:relative;width:100%;height:100%'; box.box = big.box; big.style.cssText = ALL; if (!was) { box.appendChild(big); return box; }
		var old = was.cloneNode(true); if (was.getContext) old.getContext('2d').drawImage(was, 0, 0); old.style.cssText = ALL; box.appendChild(old); box.appendChild(big); old.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 240, easing: 'linear', fill: 'forwards' }); big.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160, easing: 'linear', fill: 'backwards' }); return box;
	};
	/* the page draws itself again as for the round's own Play, so that a phone's picture makes room for the field */
	window.Find.redraw = function () { var h = location.hash; history.replaceState(null, '', location.pathname + location.search + (h || '#light') + '-play0'); dispatchEvent(new Event('hashchange')); history.replaceState(null, '', location.pathname + location.search + h); dispatchEvent(new Event('hashchange')); };
	window.Find.month = function (y, m) { return MONTH[m].charAt(0).toUpperCase() + MONTH[m].slice(1) + ' ' + y; };
})();
