/* MA-502, option 2a, Ask the picture: the search that Assets and Debts share. The words are matched here, once; what the picture does with an answer is each page's own
   (2a/assets.js, 2a/debts.js), through the few calls it gives to Ask():

   Ask({ page, ask: 'Find an asset', one: 'asset', many: 'assets', kinds: 'The five kinds', ground: 'Every island',
         types: [{ id, name, count, noun, fig, n, words: [...], own: [...], tile(px) }],   words: what people call it (each finds the type); own: those its records answer to as well.
                 One with of: 'deposits' is a sort within that kind (fixed deposits): it stands on the shelf of pictures, and its list opens here. sorts: the shelf's heading
         recs:  [{ id, type, sort, tag, name, who, fig, n, facts: [{ words: [...], why }], tile(px) }],   tile: its picture, px wide (46 in a row)
         spot(x) -> { x, y, h } or null   where a record or a kind stands on the screen now, so that its picture can go there when it is chosen
         words(node, text)  puts text into a node, amounts masked while they are hidden        hidden()  are they?
         sum(recs) -> text or null       icon(name) -> svg       stage, column() (a laptop's), sheet() (a phone's standing sheet)
         open(), answer(a), point(row), close(), type(id), rec(id), raise(), room(px or null), lower() })
   a = { typed, words, recs, types, by: { type: how many }, into }   the same frame as the letter.

   Nothing typed ever becomes a regular expression, a url or markup. */
(function () {
	'use strict';
	var root = document.documentElement, NS = 'http://www.w3.org/2000/svg', host = document.getElementById('device'), inside = host && host.shadowRoot;
	function el(tag, cls, kids, at) { var n = document.createElement(tag); if (cls) n.className = cls; [].concat(kids == null ? [] : kids).forEach(function (k) { if (k != null && k !== false) n.appendChild(k.nodeType ? k : document.createTextNode(String(k))); }); Object.keys(at || {}).forEach(function (k) { if (at[k] != null) n.setAttribute(k, at[k]); }); return n; }
	function glyph(d, size, w) { var s = document.createElementNS(NS, 'svg'); [['width', size || 20], ['height', size || 20], ['viewBox', '0 0 24 24'], ['fill', 'none'], ['stroke', 'currentColor'], ['stroke-width', w || 2.2], ['stroke-linecap', 'round'], ['stroke-linejoin', 'round'], ['aria-hidden', 'true']].forEach(function (a) { s.setAttribute(a[0], a[1]); }); d.forEach(function (x) { var p = document.createElementNS(NS, 'path'); p.setAttribute('d', x); s.appendChild(p); }); return s; }
	var GLASS = ['m21 21-4.34-4.34', 'M19 11a8 8 0 1 1-16 0 8 8 0 0 1 16 0Z'], CROSS = ['M18 6 6 18', 'M6 6l12 12'], ON = ['m9 18 6-6-6-6'], BACK = ['m15 18-6-6 6-6'], SAY = ['M21 11.5a8.4 8.4 0 0 1-12.300 7.400L3 21l2.100-5.700A8.400 8.400 0 1 1 21 11.500Z'];

	/* ================= the words ================= */
	var DROP = {}; 'a an the my our of in on at for to with and by is are that this which what all from it'.split(' ').forEach(function (w) { DROP[w] = 1; });
	/* small letters, no accents, and only what a word is made of */
	function plain(t) { var s = String(t).toLowerCase().normalize('NFD'), out = '', i, c; for (i = 0; i < s.length; i++) { c = s.charCodeAt(i); if (c >= 0x300 && c <= 0x36f) continue; out += (c > 47 && c < 58) || (c > 96 && c < 123) || c > 127 && c !== 0xb7 && c !== 0x2019 && c !== 0x2013 || s[i] === '.' || s[i] === '%' ? s[i] : ' '; } return out; }
	function split(t) { return plain(t).split(' ').map(function (w) { while (w && w[0] === '.') w = w.slice(1); while (w && w[w.length - 1] === '.') w = w.slice(0, -1); return w; }).filter(Boolean); }
	/* one letter wrong, missing, too many, or two that changed places */
	function slip(a, b) {
		if (a === b) return true; var n = a.length, m = b.length, i = 0; if (Math.abs(n - m) > 1) return false; while (i < n && i < m && a[i] === b[i]) i++;
		if (n === m) return a.slice(i + 1) === b.slice(i + 1) || (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2)); return n > m ? a.slice(i + 1) === b.slice(i) : a.slice(i) === b.slice(i + 1);
	}
	function far(a, b) { var p = [], i, j, q, t; for (j = 0; j <= b.length; j++) p[j] = j; for (i = 1; i <= a.length; i++) { q = p[0]; p[0] = i; for (j = 1; j <= b.length; j++) { t = p[j]; p[j] = Math.min(p[j] + 1, p[j - 1] + 1, q + (a[i - 1] === b[j - 1] ? 0 : 1)); q = t; } } return p[b.length]; }
	function digits(w) { return w[0] >= '0' && w[0] <= '9'; }

	window.Ask = function (P) {
		var recs = P.recs, types = P.types, T = {}, R = {}, bag = {}, ios = K.device === 'iphone';
		types.forEach(function (t) { T[t.id] = t; t.key = 't:' + t.id; t.toks = []; [t.name].concat(t.words || []).forEach(function (w) { split(w).forEach(function (x) { if (t.toks.indexOf(x) < 0) t.toks.push(x); }); }); t.names = split(t.name); });
		recs.forEach(function (r) {
			R[r.id] = r; r.key = 'r:' + r.id; r.low = plain(r.name).trim(); r.toks = split(r.name).map(function (x) { return [x, -1]; }); var t = T[r.type]; [t.name].concat(t.own || []).forEach(function (w) { split(w).forEach(function (x) { r.toks.push([x, -2]); }); });
			(r.facts || []).forEach(function (f, i) { f.words.forEach(function (w) { split(w).forEach(function (x) { r.toks.push([x, i]); }); }); }); r.toks.forEach(function (x) { bag[x[0]] = 1; });
		});
		types.forEach(function (t) { t.toks.forEach(function (x) { bag[x] = 1; }); }); var all = Object.keys(bag), kinds = types.filter(function (t) { return !t.of; }), sorts = types.filter(function (t) { return t.of; });
		function within(r, id) { return r.type === id || r.sort === id; }

		/* does a word stand in this record, and where? In its name first; a part of a name counts from three letters on */
		function meets(r, w, alt) { var i, x, best = null; for (i = 0; i < r.toks.length; i++) { x = r.toks[i]; if (P.hidden() && x[0].indexOf('%') >= 0) continue; if (alt ? alt.indexOf(x[0]) >= 0 : x[0].lastIndexOf(w, 0) === 0 && (w.length > 1 || x[1] < 0)) { if (x[1] === -1) return -1; if (best == null) best = x[1]; } } if (best == null && !alt && w.length > 2 && !digits(w) && r.low.indexOf(w) >= 0) return -1; return best; }
		function known(w) { return all.some(function (t) { return t.lastIndexOf(w, 0) === 0 && !(P.hidden() && t.indexOf('%') >= 0); }) || (w.length > 2 && !digits(w) && recs.some(function (r) { return r.low.indexOf(w) >= 0; })); }
		function big(a, b) { return P.hidden() ? (a.name < b.name ? -1 : a.name > b.name ? 1 : 0) : b.n - a.n; }
		function find(text, only) {
			var ws = split(text), a = { text: text.trim(), typed: ws.length > 0 || !!text.trim() || !!only, recs: [], types: [], by: {}, into: only || null, slip: null, words: ws }; if (ws.length > 1) ws = ws.filter(function (w, i) { return i === ws.length - 1 || !DROP[w]; });
			var alt = ws.map(function (w) { if (known(w) || w.length < 4 || digits(w)) return null; var l = all.filter(function (t) { /* in a short word the first letter is nearly always right: "gold" is not a slip for "sold" */ if (w.length < 6 && t[0] !== w[0] && !(t[0] === w[1] && t[1] === w[0])) return false; return !digits(t) && (slip(w, t) || (t.length > w.length && slip(w, t.slice(0, w.length)))); }); if (l.length && !a.slip) a.slip = l.slice().sort(function (x, y) { return Math.abs(x.length - w.length) - Math.abs(y.length - w.length); })[0]; return l.length ? l : null; });
			if (!a.typed) { kinds.forEach(function (t) { a.by[t.id] = t.count; }); a.recs = recs; a.types = types; return a; }
			var start = [], rest = [], head = plain(text).trim();
			/* a kind said in full means that kind, and not one that also answers to the word: "home loan" is not the mortgage */
			function one(t) { return t.replace(/s$/, ''); } var said = only ? null : types.filter(function (t) { return (!t.of || t.count > 1) && one(plain(t.name).trim()) === one(head); })[0];
			recs.forEach(function (r) {
				if (only && !within(r, only)) return; if (said && !within(r, said.id) && r.low.indexOf(one(head)) < 0) return; var why = [], ok = only || (ws.length && ws.every(function (w, i) { var f = meets(r, w, alt[i]); if (f == null) return false; if (f >= 0 && r.facts[f].why && why.indexOf(r.facts[f].why) < 0) why.push(r.facts[f].why); return true; })); if (!ok) return;
				a.by[r.type] = (a.by[r.type] || 0) + 1; (head && r.low.lastIndexOf(head, 0) === 0 ? start : rest).push(r); r.why = only ? '' : why.slice(0, 2).join(', ');
			});
			a.recs = start.sort(big).concat(rest.sort(big));
			if (!only && ws.length) a.types = types.filter(function (t) { /* a sort with one in it is that one: the record itself is the answer */ return said ? t === said : !(t.of && t.count < 2) && ws.every(function (w, i) { return t.toks.some(function (x) { return alt[i] ? alt[i].indexOf(x) >= 0 : x.lastIndexOf(w, 0) === 0 && (w.length > 1 || t.names[0].lastIndexOf(w, 0) === 0); }); }); }).sort(function (x, y) { /* its own name first; then, for a word people use, the closer fit: "FD" is a fixed deposit before it is a deposit */ function own(t) { return alt[0] ? alt[0].indexOf(t.names[0]) >= 0 : t.names[0].lastIndexOf(ws[0], 0) === 0; } var p = own(x), q = own(y); return q - p || (p ? 0 : !!y.of - !!x.of) || big(x, y); });
			a.marks = ws.map(function (w, i) { return alt[i] ? alt[i] : [w]; }).reduce(function (x, y) { return x.concat(y); }, []); return a;
		}
		/* the type a thing nobody has is nearest to: by its letters, and never a wild guess */
		function nearest(text) { var ws = split(text), best = null, d = 9; ws.forEach(function (w) { if (w.length < 3 || digits(w)) return; types.forEach(function (t) { t.toks.forEach(function (x) { var q = Math.min(far(w, x), x.length > w.length ? far(w, x.slice(0, w.length)) + 0.5 : 9); if (q < d && q <= Math.max(1, Math.floor(w.length * 0.4))) { d = q; best = t; } }); }); }); return best; }

		/* ================= what is drawn ================= */
		var open = false, text = '', ans = null, at = -1, opts = [], into = null, was = null, rows = {}, more = 0, rest = 0, moved = false, kb = null, phone = null, gone = false;
		var input = el('input', 'q-in', null, { type: 'text', role: 'combobox', id: 'q-in', 'aria-label': P.ask, 'aria-autocomplete': 'list', 'aria-haspopup': 'listbox', 'aria-expanded': 'false', 'aria-controls': 'q-list', autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', enterkeyhint: 'search', inputmode: 'search', placeholder: P.ask, tabindex: '-1', 'data-hold': '' });
		var go = el('button', 'q-go', [el('span', 'q-w', P.ask), el('kbd', 'q-slash', '/', { 'aria-hidden': 'true' })], { type: 'button', 'aria-label': P.ask, 'aria-keyshortcuts': '/', 'data-ask': '' });
		var clear = el('button', 'q-x', el('span', '', glyph(CROSS, 14, 2.8)), { type: 'button', 'aria-label': 'Clear what you typed', 'data-clear-q': '' }), cancel = el('button', 'q-no', 'Cancel', { type: 'button', 'data-cancel': '' });
		var cap = el('div', 'q-cap', [el('span', 'q-gl', glyph(GLASS, 20)), go, input, clear]), bar = el('div', 'q-bar', [cap, cancel], { role: 'search' });
		var list = el('div', 'q-list', null, { role: 'listbox', id: 'q-list', 'aria-label': 'What was found', 'data-scrolls': '', 'data-hold': '' }), top = el('div', 'q-top'), foot = el('div', 'q-pane', [top, list], { 'data-hold': '' }), told = el('p', 'sr-only', '', { role: 'status' });
		var say = el('div', 'q-say', [el('p', 'q-l'), el('p', 'q-s')], { 'aria-hidden': 'true' });

		function seen() { return P.words(document.createDocumentFragment(), Array.prototype.join.call(arguments, '')); }
		/* a name with what matched in it set heavier; masked parts are left whole */
		function marked(node, name, marks) {
			node.textContent = ''; var low = '', map = [], i, ch; for (i = 0; i < name.length; i++) { ch = plain(name[i]); low += ch.length === 1 ? ch : ' '; map.push(i); }
			if (!marks || !marks.length || (P.hidden() && name.indexOf('%') >= 0)) { P.words(node, name); return; } var on = new Array(name.length);
			marks.forEach(function (m) { var k = -1, from = 0; while ((k = low.indexOf(m, from)) >= 0) { if (k === 0 || low[k - 1] === ' ' || m.length > 2) { for (i = k; i < k + m.length; i++) on[i] = 1; from = k + m.length; } else from = k + 1; } });
			for (i = 0; i < name.length;) { var j = i; while (j < name.length && !!on[j] === !!on[i]) j++; if (on[i]) node.appendChild(el('b', '', name.slice(i, j))); else node.appendChild(document.createTextNode(name.slice(i, j))); i = j; }
		}
		function row(x) {
			var c = rows[x.key]; if (c) return c; var type = !!T[x.id] && x.key[0] === 't'; c = rows[x.key] = { x: x, nm: el('span', 'nm'), no: el('span', 'no'), am: el('span', 'am'), was: '' };
			c.n = el('div', 'q-o' + (type ? ' is-type' : ''), [el('span', 'pic', x.tile(46)), c.nm, c.am, c.no], { role: 'option', id: 'q-' + x.key.replace(':', '-'), 'aria-selected': 'false', 'data-o': x.key }); if (type) c.n.appendChild(el('span', 'on', glyph(ON, 18, 2)));
			c.n.addEventListener('click', function () { choose(x, true); }); return c;
		}
		function fill(c) {
			var x = c.x, type = x.key[0] === 't', marks = ans.typed && !ans.into ? ans.marks : null, own = type && marks && !ans.words.some(function (w) { return x.names.some(function (n) { return n.lastIndexOf(w, 0) === 0; }); }), key = [P.hidden(), marks && marks.join(' '), x.why, type && ans.text].join('|'); if (c.was === key) return; c.was = key;
			marked(c.nm, x.name, marks); c.no.textContent = ''; c.am.textContent = ''; P.words(c.am, x.fig);
			if (type) P.words(c.no, (own ? '\u201c' + ans.text + '\u201d \u00b7 ' : '') + x.count + ' ' + x.noun); else { if (x.why) { var y = el('span', 'y'); P.words(y, x.why); c.no.appendChild(y); } P.words(c.no, [x.why ? '' : null, x.tag, x.who].filter(function (q) { return q != null; }).join(' \u00b7 ')); }
		}
		function plainRow(key, icon, name, note, act) { var c = rows[key]; if (!c) { c = rows[key] = { x: { key: key, act: act }, nm: el('span', 'nm'), no: el('span', 'no') }; c.n = el('div', 'q-o is-do', [el('span', 'pic', el('span', 'q-do', icon)), c.nm, c.no], { role: 'option', id: 'q-' + key.replace(':', '-'), 'aria-selected': 'false', 'data-o': key }); c.n.addEventListener('click', function () { choose(c.x); }); } c.x.act = act; c.nm.textContent = name; c.no.textContent = note; return c; }

		/* the last few he opened, on this device and nowhere else */
		function lately(add) { var k = 'mp-q2-lately-' + P.page, l = []; try { l = JSON.parse(localStorage.getItem(k) || '[]').filter(function (id) { return typeof id === 'string' && R[id]; }); if (add) { l = [add].concat(l.filter(function (x) { return x !== add; })).slice(0, 3); localStorage.setItem(k, JSON.stringify(l)); } } catch (e) { l = []; } return l; }

		/* ---- the list: what stays moves to its new place, what is new comes in; the letter before this one is simply overtaken ---- */
		function paint(quiet) {
			var before = {}, view = list.getBoundingClientRect(), groups = []; if (open && !quiet && !K.reduced()) opts.slice(0, 14).forEach(function (c) { var b = c.n.getBoundingClientRect(); if (c.n.isConnected && b.top < view.bottom + 60 && b.bottom > view.top - 60) before[c.x.key] = { y: b.top, shelf: !!c.shelf }; });
			opts.forEach(function (c) { c.n.getAnimations().forEach(function (a) { a.cancel(); }); }); opts = []; top.textContent = ''; top.hidden = true;
			function put(title, l, shelf) { l = l.filter(Boolean); l.forEach(function (c) { c.shelf = !!shelf; }); if (!l.length) return; var id = 'q-g' + groups.length; groups.push(el('div', 'q-g', [title ? el('p', 'q-h', title, { id: id, 'aria-hidden': 'true' }) : null].concat(l.map(function (c) { opts.push(c); return c.n; })), { role: 'group', 'aria-label': title || P.many })); if (shelf) groups[groups.length - 1].classList.add('q-shelf'); }
			function draw(x) { var c = row(x); fill(c); return c; }
			if (ans.into) { var t = T[ans.into]; put('', ans.recs.map(draw)); head(t); }
			else if (!ans.typed) { put(P.kinds, kinds.map(draw)); put('Looked at lately', lately().map(function (id) { R[id].why = ''; return draw(R[id]); })); put(P.sorts || '', sorts.map(draw), true); }
			else if (!ans.recs.length && !ans.types.length) { nothing(put); }
			else {
				if (ans.slip) line(['Nothing says \u201c' + ans.text + '\u201d. This is \u201c' + ans.slip + '\u201d.']);
				put(ans.types.length ? (ans.types.length > 1 ? 'Kinds' : 'Kind') : '', ans.types.map(draw)); put(ans.types.length ? 'One of them' : '', ans.recs.slice(0, 40 + more).map(draw));
			}
			list.textContent = ''; groups.forEach(function (g) { list.appendChild(g); }); opts.forEach(function (c, i) { c.n.setAttribute('aria-posinset', i + 1); c.n.setAttribute('aria-setsize', ans.typed ? ans.recs.length + ans.types.length || opts.length : opts.length); }); if (!moved) list.scrollTop = 0;
			opts.slice(0, 14).forEach(function (c) { if (K.reduced() || quiet || !open) return; var b = c.n.getBoundingClientRect().top, a = before[c.x.key]; if (b > view.bottom) return; a = a && a.shelf === !!c.shelf ? a.y : null; if (a == null) K.play(c.n, [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], 180); else if (Math.abs(a - b) > 1) K.play(c.n, [{ transform: 'translateY(' + (a - b).toFixed(1) + 'px)' }, { transform: 'none' }], 240, { easing: K.ease.sheet }); });
		}
		function line(kids) { top.hidden = false; top.appendChild(el('p', 'q-note', kids)); }
		function head(t) { top.hidden = false; var b = el('button', 'q-back', [glyph(BACK, 22), el('span', 'big', t.tile(64)), el('span', 'tt', [el('b', '', t.name), el('span', '', t.count + ' ' + t.noun)])], { type: 'button', 'aria-label': t.name + ', ' + t.count + ' ' + t.noun + '. Back to what was found', 'data-back-q': '' }), f = el('b', 'q-f'); P.words(f, t.fig); b.addEventListener('click', function () { leave(); }); top.appendChild(el('div', 'q-into', [b, f])); }
		function nothing(put) {
			var near = nearest(ans.text), money = ans.words.length && ans.words.every(digits); line([el('b', '', 'Nothing here fits \u201c' + ans.text + '\u201d.'), money ? ' Amounts are not searched; a name, a kind, a person or a year is.' : ' Try a name, a kind, who holds it, or a year.']);
			put('', [near ? (function () { near.why = ''; var c = row(near); fill(c); return c; })() : null, plainRow('d:clear', glyph(CROSS, 20), 'Clear it', P.ground + ' comes back', function () { type(''); }), plainRow('d:chat', glyph(SAY, 20, 2), 'Ask MyPaisa', 'about \u201c' + ans.text + '\u201d, in the chat', function () { P.say('The chat opens with \u201c' + ans.text + '\u201d in it.'); close({ stay: true }); })]);
		}
		/* over the picture: how many, and what they come to, in the place of the page's own total */
		function answer() { var typed = ans.typed || ans.into, n = ans.recs.length, l = say.firstChild, s = say.lastChild, sum = P.sum(ans); l.textContent = ''; s.textContent = ''; if (typed) { l.appendChild(el('b', '', String(n))); l.appendChild(document.createTextNode(' of ' + recs.length + ' ' + P.many + (ans.into ? '' : ' fit'))); l.appendChild(el('span', 'q-t', ans.into ? T[ans.into].name : '\u201c' + ans.text + '\u201d')); } else l.appendChild(document.createTextNode(recs.length + ' ' + P.many)); P.words(s, sum == null ? (n ? n + ' found' : 'None') : sum); root.classList.toggle('q-typed', !!typed); }
		function tell() { clearTimeout(rest); rest = setTimeout(function () { if (!open) return; var n = ans.recs.length; told.textContent = !ans.typed ? opts.length + ' choices' : !n && !ans.types.length ? 'Nothing fits ' + ans.text + '. ' + opts.length + ' ways on.' : n + ' of ' + recs.length + ' ' + P.many + (ans.types.length ? ', and ' + ans.types.map(function (t) { return t.name; }).join(' and ') : '') + (P.sum(ans) && !P.hidden() ? ', ' + P.sum(ans) + ' together' : ''); }, 600); }
		function ask(quiet) { ans = find(text, into); more = moved ? more : 0; paint(quiet); mark(ans.typed && !into && opts.length ? 0 : -1, true); answer(); cap.classList.toggle('has', !!text); go.firstChild.textContent = text || P.ask; go.setAttribute('aria-label', text ? P.ask + ', \u201c' + text + '\u201d is typed' : P.ask); go.classList.toggle('typed', !!text); if (open) { P.answer(ans); tell(); } }
		function mark(i, quiet) {
			if (opts[at] && opts[at].n) opts[at].n.setAttribute('aria-selected', 'false'); opts.forEach(function (c) { if (c.n.getAttribute('aria-selected') === 'true') c.n.setAttribute('aria-selected', 'false'); }); at = i; var c = opts[i]; if (!c) { input.removeAttribute('aria-activedescendant'); return; }
			c.n.setAttribute('aria-selected', 'true'); input.setAttribute('aria-activedescendant', c.n.id); if (quiet) return; var a = c.n.getBoundingClientRect(), b = list.getBoundingClientRect(); if (a.bottom > b.bottom - 6) list.scrollTop += a.bottom - b.bottom + 14; else if (a.top < b.top + 6) list.scrollTop -= b.top - a.top + (i ? 14 : 60); P.point(c.x);
		}
		function type(t) { text = t; if (input.value !== t) input.value = t; into = null; moved = false; ask(); }
		function leave() { into = null; moved = false; ask(); if (!phone || kb && kb.on) input.focus({ preventScroll: true }); }

		/* ================= coming, and going ================= */
		function show(from) {
			if (open || gone) return; if (window.Sheet && Sheet.now()) return; open = true; was = from || document.activeElement; into = null; moved = false; root.classList.add('q-on'); cap.classList.add('open'); input.tabIndex = 0; input.setAttribute('aria-expanded', 'true'); input.value = text; foot.hidden = false; go.tabIndex = -1;
			input.focus({ preventScroll: true }); if (text) input.select(); if (phone) board(true); P.open(); if (phone) raise(); ask(true);
			if (!phone && !K.reduced()) { K.play(foot, [{ opacity: 0, transform: 'translateY(-10px)' }, { opacity: 1, transform: 'none' }], 220); opts.slice(0, 7).forEach(function (c, i) { K.play(c.n, [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], 240, { delay: i * 22 }); }); }
		}
		/* o.to: what was chosen; o.stay: he pressed elsewhere, so his words are kept; neither: he left it */
		function close(o) {
			if (!open) return; o = o || {}; open = false; clearTimeout(rest); told.textContent = ''; var held = bar.contains(document.activeElement) || foot.contains(document.activeElement) || document.activeElement === document.body; root.classList.remove('q-on', 'q-typed'); cap.classList.remove('open'); input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant'); input.tabIndex = -1; go.tabIndex = 0; at = -1; into = null;
			if (!phone) foot.hidden = true; if (phone) { board(false); fall(o.to); } if (!o.to) { P.close(); if (held) (was && was.isConnected && was !== document.body && was !== input && !foot.contains(was) ? was : go).focus({ preventScroll: true }); else input.blur(); } else input.blur(); ans = find(text); cap.classList.toggle('has', !!text); go.firstChild.textContent = text || P.ask; go.classList.toggle('typed', !!text);
		}
		function choose(x, row) {
			if (x.act) { x.act(); if (open) input.focus({ preventScroll: true }); return; } if (x.key[0] === 't') { pick(x.id, row); return; } lately(x.id); keep(); var f = row ? lift(x) : null; close({ to: x }); P.rec(x.id); land(f, x);
		}
		/* a kind: near to it, with the list of them. Where the page has no such place the list stands here */
		function pick(id, row) { var f = row ? lift(T[id]) : null; if (P.type(id) === false) { if (T[id].count === 1) { var one = recs.filter(function (r) { return within(r, id); })[0]; f = f && { x: f.x, y: f.y, h: f.h, n: one.tile(140) }; choose(one); land(f, one); return; } into = id; moved = false; ask(); if (!phone) input.focus({ preventScroll: true }); else { board(false); input.blur(); } mark(-1, true); return; } /* P.type has gone there already */ keep(); close({ to: T[id] }); P.arrive(id); land(f, T[id]); }
		/* the picture he pressed goes to its place: out of the list, in a low arc, to where the real one stands while the page is still on its way there, and into it. It follows the real one, so it is never wrong about where that is */
		var air = null, sky = null;
		function lift(x) { var c = rows[x.key], p = c && c.n.isConnected && K.$('.pic', c.n), b = p && p.getBoundingClientRect(), v = list.getBoundingClientRect(); if (!b || !P.spot || K.reduced() || b.bottom < v.top + 8 || b.top > v.bottom - 8) return null; return { x: b.left + b.width / 2, y: b.top + b.height / 2, h: b.height, n: x.tile(140) }; }
		function land(f, x) {
			if (air) air(); if (!f || !f.n) return; if (!sky) { sky = kb ? kb.lay : el('div', 'mp q-kbl'); if (!kb) document.body.appendChild(sky); } var n = el('span', 'q-fly', f.n, { 'aria-hidden': 'true' }), t0 = performance.now(), T = 680, raf = 0, aim = null, size = 140; sky.appendChild(n); air = function () { cancelAnimationFrame(raf); n.remove(); air = null; removeEventListener('pointerdown', stop, true); }; function stop() { if (air) air(); } addEventListener('pointerdown', stop, true);
			(function tick(t) { var p = Math.min(1, Math.max(0, (t || t0) - t0) / T), q = P.spot(x), e, b = sky.getBoundingClientRect(), h; if (q) aim = q; if (!aim) { if (p < 1) { raf = requestAnimationFrame(tick); return; } air(); return; } e = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(2 - 2 * p, 3) / 2; h = f.h + (Math.max(40, Math.min(250, aim.h)) - f.h) * e; n.style.transform = 'translate3d(' + (f.x + (aim.x - f.x) * e - b.left - size / 2).toFixed(1) + 'px,' + (f.y + (aim.y - f.y) * e - Math.sin(Math.PI * e) * 46 - b.top - size / 2).toFixed(1) + 'px,0) scale(' + (h / size).toFixed(3) + ')'; n.style.opacity = p < 0.7 ? 1 : ((1 - p) / 0.3).toFixed(3); if (p < 1) raf = requestAnimationFrame(tick); else air(); })();
		}
		function keep() { try { sessionStorage.setItem('mp-q2-' + P.page, text); } catch (e) { /* private: nothing is kept */ } }
		function wipe() { text = ''; input.value = ''; try { sessionStorage.removeItem('mp-q2-' + P.page); } catch (e) { /* nothing was kept */ } if (open) { into = null; ask(); } else { ans = find(''); cap.classList.remove('has'); go.firstChild.textContent = P.ask; go.classList.remove('typed'); go.setAttribute('aria-label', P.ask); } }

		/* ---- the hand and the keys ---- */
		go.addEventListener('click', function () { show(go); }); cancel.addEventListener('click', function () { wipe(); close(); }); clear.addEventListener('pointerdown', function (e) { e.preventDefault(); }); clear.addEventListener('click', function () { wipe(); (open ? input : go).focus({ preventScroll: true }); });
		input.addEventListener('input', function () { type(input.value); }); input.addEventListener('focus', function () { if (open && phone) board(true); });
		foot.addEventListener('pointerdown', function (e) { if (!phone && e.target.closest('.q-o')) e.preventDefault(); }); foot.addEventListener('wheel', function (e) { e.stopPropagation(); }, { passive: true });
		list.addEventListener('scroll', function () { if (!open) return; if (list.scrollTop > 24 && phone && kb && kb.on && moved) { board(false); input.blur(); } if (list.scrollTop + list.clientHeight > list.scrollHeight - 300 && ans.recs.length > 40 + more && ans.typed) { more += 40; var y = list.scrollTop, k = moved; moved = true; paint(true); mark(at, true); list.scrollTop = y; moved = k; } }); list.addEventListener('pointerdown', function () { moved = true; }); list.addEventListener('wheel', function () { moved = true; }, { passive: true });
		input.addEventListener('keydown', function (e) {
			if (e.isComposing) return; var n = opts.length, k = { ArrowDown: at + 1 >= n ? 0 : at + 1, ArrowUp: at <= 0 ? n - 1 : at - 1, PageDown: Math.min(n - 1, at + 6), PageUp: Math.max(0, at - 6) }[e.key];
			if (k != null && n) { e.preventDefault(); if (k > n - 6 && ans.typed && ans.recs.length > 40 + more) { more += 40; var y = list.scrollTop; moved = true; paint(true); list.scrollTop = y; } mark(k); } else if (e.key === 'Enter') { e.preventDefault(); if (opts[at]) choose(opts[at].x, true); }
		});
		/* Esc: out of a kind, then the words, then the search itself. It is heard before the page's own */
		addEventListener('keydown', function (e) {
			if (e.key === 'Escape' && open) { e.preventDefault(); e.stopImmediatePropagation(); if (into) leave(); else if (text) { wipe(); input.focus({ preventScroll: true }); } else close(); return; }
			if (e.key === '/' && !open && !phone && !e.metaKey && !e.ctrlKey && !e.altKey && !e.defaultPrevented) { var t = e.target; if (t && t.matches && t.matches('input,textarea,select,[contenteditable]')) return; if (window.Sheet && Sheet.now()) return; e.preventDefault(); show(document.activeElement); if (K.scroller) K.scroller.scrollTo({ top: 0, behavior: K.reduced() ? 'auto' : 'smooth' }); }
		}, true);
		function mine(n) { return bar.contains(n) || foot.contains(n) || (kb && kb.n.contains(n)) || P.stage.contains(n); }
		document.addEventListener('pointerdown', function (e) { if (open && !mine(e.target)) close({ stay: true }); }, true); bar.addEventListener('focusout', function (e) { if (open && !phone && e.relatedTarget && !mine(e.relatedTarget)) close({ stay: true, tab: true }); });

		/* ================= a phone: the standing sheet fills with the answers, over the keys ================= */
		var ROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'], NUMS = ['1234567890', '-/:;()&@.', ',?!\u2019'];
		/* the system's own keyboard comes up with the field. In a drawing on a big screen there is none, so one stands in for it, and its keys do type */
		function board(on) {
			if (!kb) {
				kb = { n: el('div', 'q-kb' + (ios ? ' is-ios' : ''), null, { 'aria-hidden': 'true' }), on: false, num: false }; keys(); kb.lay = el('div', 'mp q-kbl' + (inside ? ' ios' : ''), kb.n); if (inside) { var slot = document.createElement('slot'); slot.name = 'q-kb'; inside.getElementById('dev').appendChild(slot); kb.lay.slot = 'q-kb'; host.appendChild(kb.lay); } else document.body.appendChild(kb.lay);
				kb.n.addEventListener('pointerdown', function (e) { e.preventDefault(); var k = e.target.closest('[data-k]'); if (!k) return; k = k.dataset.k; if (k === 'num') { kb.num = !kb.num; keys(); return; } if (k === 'go') { if (opts[at]) choose(opts[at].x); else { board(false); input.blur(); } return; } var a = input.selectionStart, z = input.selectionEnd, v = input.value; if (k === 'del') { if (a === z && a > 0) a--; v = v.slice(0, a) + v.slice(z); } else { v = v.slice(0, a) + k + v.slice(z); a++; } input.value = v; input.setSelectionRange(a, a); type(v); });
			}
			if (kb.on === on) return; kb.on = on; kb.lay.classList.toggle('on', on && !real()); fit();
		}
		function keys() { var n = kb.n, R1 = kb.num ? NUMS : ROWS; n.textContent = ''; R1.forEach(function (r, i) { var l = el('div', 'r'); if (i === 2) l.appendChild(el('span', 'k g', '\u21e7')); r.split('').forEach(function (c) { l.appendChild(el('span', 'k', c, { 'data-k': c })); }); if (i === 2) l.appendChild(el('span', 'k g', '\u232b', { 'data-k': 'del' })); n.appendChild(l); }); n.appendChild(el('div', 'r', [el('span', 'k g w', kb.num ? 'ABC' : '123', { 'data-k': 'num' }), el('span', 'k s', 'space', { 'data-k': ' ' }), el('span', 'k g w', 'search', { 'data-k': 'go' })])); }
		/* a true keyboard has come up: how much of the screen it takes */
		function real() { var v = window.visualViewport; return v && innerHeight - v.height > 120 ? innerHeight - v.height : 0; }
		if (window.visualViewport) visualViewport.addEventListener('resize', function () { if (!phone || !open || !kb) return; kb.lay.classList.toggle('on', kb.on && !real()); fit(); });
		/* where the sheet stands while he types: the picture keeps its window, the list the rest */
		function fit() {
			if (!phone || !open) return; var s = P.sheet(); if (!s) return; var lay = s.parentNode, S = lay.clientHeight, base = lay.getBoundingClientRect().top, top0 = P.stage0() - base, bot = kb && kb.on ? real() || kb.n.offsetHeight : P.bar(), win = Math.round(Math.min(ios ? 178 : 206, S * 0.26)), y = Math.round(Math.max(top0 + 44 + 110, Math.min(top0 + 44 + win, S - bot - 214)));
			s.style.setProperty('--q-dy', y - P.half() + 'px'); foot.style.height = Math.max(96, S - y - bot - (bar.offsetTop + bar.offsetHeight + bar.parentNode.offsetTop + 2)) + 'px'; P.room(y - top0);
		}
		function raise() { var s = P.sheet(); if (!s) return; s.classList.add('q-up'); P.raise(); fit(); requestAnimationFrame(fit); }
		function fall(to) { var s = P.sheet(); if (!s) return; s.classList.remove('q-up'); s.classList.add('q-down'); s.style.setProperty('--q-dy', '0px'); P.room(null); foot.hidden = true; /* what the sheet says of its own comes in as it goes down */ if (!K.reduced()) Array.prototype.forEach.call(K.$('.sht-body', s).children, function (n) { if (n !== foot) K.play(n, [{ opacity: 0 }, { opacity: 1 }], 220); }); setTimeout(function () { if (!open) s.classList.remove('q-down'); }, K.reduced() ? 0 : 340); if (!to) P.lower(); }
		/* pulled down by its head, the search goes with it; pulled up, it is the whole screen's */
		function watch(s) { if (!s || s.q2) return; s.q2 = true; new MutationObserver(function () { if (!open) return; var h = s.dataset.at; if (h === 'low') { wipe(); close(); } else if (h === 'full' && kb && kb.on) { board(false); input.blur(); } }).observe(s, { attributes: true, attributeFilter: ['data-at'] }); }

		/* ---- its place: the same on both pages. On a laptop over the column of words, at the picture's right; on a phone in the first line of the standing sheet, over the tab bar ---- */
		function mount() {
			phone = !Sheet.wide(); if (recs.length <= 5) { gone = true; root.classList.add('q-few'); bar.remove(); foot.remove(); say.remove(); return; } if (!say.isConnected) P.stage.appendChild(say); if (!told.isConnected) document.body.appendChild(told); bar.classList.toggle('is-in', phone); foot.classList.toggle('is-in', phone);
			if (!phone) { if (bar.parentNode !== P.stage) { P.stage.appendChild(bar); P.stage.appendChild(foot); foot.style.height = ''; } } else { var s = P.sheet(); if (s && !s.contains(bar)) { K.$('.sht-in', s).appendChild(bar); K.$('.sht-body', s).insertBefore(foot, K.$('.sht-body', s).firstChild); watch(s); } } if (!open) foot.hidden = true;
		}
		try { text = sessionStorage.getItem('mp-q2-' + P.page) || ''; } catch (e) { text = ''; } input.value = text;
		mount(); ans = find(text); cap.classList.toggle('has', !!text); if (text) { go.firstChild.textContent = text; go.classList.add('typed'); }
		var T1 = 0; addEventListener('resize', function () { clearTimeout(T1); T1 = setTimeout(function () { var p = phone; if (open && p === Sheet.wide()) close({ stay: true }); mount(); fit(); }, 200); });
		return { open: show, close: close, type: type, pick: pick, choose: function (id) { if (R[id]) choose(R[id]); }, find: find, get on() { return open; }, get answer() { return ans; }, get phone() { return phone; }, get text() { return text; }, get gone() { return gone; }, again: function () { Object.keys(rows).forEach(function (k) { rows[k].was = ''; if (rows[k].x.tile) { var p = K.$('.pic', rows[k].n); p.textContent = ''; p.appendChild(rows[k].x.tile(46)); } }); mount(); if (open) ask(true); else say.lastChild.textContent = ''; /* the last sum is not left behind in the page */ }, mount: mount };
	};
})();
