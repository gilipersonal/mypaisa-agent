/* MA-497, option 2c: Assets. One floor is taken out of the house and turned to face us, with every record in it as a thing on a shelf. */
(function () {
	'use strict';
	var D = K.data, S = D.summary, el = I.el, H = I.host, GBP = { currency: D.currency }, wide = false, house = null, sky = null, lit = null, step = null, room = null;
	var groups = D.groups.filter(function (g) { return g.rows.length; }), byId = {}, all = [], total = I.n(S.hero.total);
	groups.forEach(function (g) { g.shapes = g.rows.map(function (r, i) { var s = I.shape(r, g.id, i); s.group = g; s.country = r.fig.currency === 'INR' ? 'IN' : 'UK'; s.owner = (r.about || r.note).split(' · ')[0]; byId[r.id] = s; all.push(s); return s; }); });
	var parts = {}; S.chart.switches[0].parts.forEach(function (p) { parts[p.id] = p; });
	/* where a thing is kept says how soon it can be reached */
	var KEPT = { liquid: { label: 'Liquid', icon: 'drop', how: 'Kept in a jar: it can be spent today' }, marketable: { label: 'Marketable', icon: 'shelf', how: 'On an open shelf: it can be sold any working day' }, fixed_term: { label: 'Fixed term', icon: 'drawers', how: 'In a drawer that opens on its day' }, locked_in: { label: 'Locked in', icon: 'lock', how: 'Behind a lock until its age or its date' }, illiquid: { label: 'Illiquid', icon: 'wall', how: 'Built into the wall: it has to be sold first' } };
	var HOLDS = { liquid: ['liquid', 'marketable'], fixed: ['fixed_term'], locked: ['locked_in', 'illiquid'] };
	var kept = {}; all.forEach(function (s) { var k = kept[s.rec.tags.liquidity] = kept[s.rec.tags.liquidity] || { n: 0, count: 0 }; k.n += s.n; k.count++; }); D.groups.forEach(function (g) { (g.split || []).forEach(function (p) { if (kept[p.id]) kept[p.id].fig = (kept[p.id].fig || 0) + I.n(p.fig); }); }); Object.keys(kept).forEach(function (k) { if (kept[k].fig) kept[k].n = kept[k].fig; });
	var at = { kind: groups.length ? groups[0].id : null, tag: null, country: 'all', matures: 'any', owner: 'all' };
	function menu(id) { return D.menus.filter(function (m) { return m.id === id; })[0]; }
	var LIMIT = {}; (menu('matures').options || []).forEach(function (o) { var m = (o.sub || '').match(/(\d+) (\w+) (\d+)$/); if (m) LIMIT[o.id] = m[3] + '-' + ('0' + (I.MONTHS.indexOf(m[2].slice(0, 3)) + 1)).slice(-2) + '-' + ('0' + m[1]).slice(-2); });
	function due(s) { var w = s.rec.when; if (!w) return s.kind === 'pensions' || s.age ? 'later' : 'none'; return LIMIT.year && w <= LIMIT.year ? 'year' : LIMIT.five && w <= LIMIT.five ? 'five' : 'later'; }
	function filtered() { return at.country !== 'all' || at.matures !== 'any' || at.owner !== 'all'; }
	function find(q) { q = q || at; return all.filter(function (s) { return (!q.kind || s.kind === q.kind) && (!q.tag || s.rec.tags.liquidity === q.tag) && (q.country === 'all' || s.country === q.country) && (q.matures === 'any' || due(s) === q.matures) && (q.owner === 'all' || s.owner === q.owner); }).sort(function (a, b) { return at.kind === 'deposits' || at.tag === 'fixed_term' || at.matures === 'year' ? (a.rec.when || '9') < (b.rec.when || '9') ? -1 : 1 : b.n - a.n; }); }
	function sum(l) { return l.reduce(function (a, s) { return a + s.n; }, 0); }
	function day(iso) { var p = iso.split('-'); return +p[2] + ' ' + I.MONTHS[p[1] - 1] + ' ' + p[0]; }
	function pct(x) { return x <= 0 ? '0%' : x < 0.01 ? 'under 1%' : Math.round(100 * x) + '%'; }

	/* ---- the house, small, and its lift ---- */
	var BASE = 0;
	function drawHouse() {
		var host = I.empty(H('house')), w = host.offsetWidth, h = host.offsetHeight, hw = wide ? 92 : 84, hh = wide ? h - 112 : h - 100, cx = w / 2 - 8, base = h - (wide ? 34 : 38), pw = hw * 1.62, up = pw / 224;
		var bg = H('bg'), W = bg.offsetWidth, Ht = bg.offsetHeight; sky = I.sky(bg, W, Ht, { moon: [W - 70, 26], clouds: wide ? [[0.02, 0.3, 1, 110, 0.6], [0.2, 0.2, 2, 70, 0.8], [0.8, 0.04, 0, 130, 0.7], [0.27, 0.52, 2, 60, 0.7]] : [[-0.05, 0.13, 1, 84, 0.7], [0.3, 0.2, 2, 50, 0.8], [0.72, 0.3, 0, 110, 0.7]] });
		house = I.house({ W: hw, H: hh, D: hw * 0.72, floors: groups.map(function (g) { return { id: g.id, n: I.n(g.total), recs: g.shapes }; }) }); if (!I.flat()) house.yaw(27);
		house.world.style.left = cx + 'px'; house.world.style.top = base + 'px'; house.node.style.perspectiveOrigin = cx + 'px ' + (base - hh / 2) + 'px';
		var plot = I.plot(pw), top = el('div', 'o-at', plot, { css: 'left:' + cx + 'px;top:' + base + 'px' }); plot.style.left = -pw / 2 + 'px'; plot.style.top = -34 * up + 'px'; host.appendChild(top); host.appendChild(house.node);
	}
	function lift() {
		var host = I.empty(H('btns')), list = groups.slice().sort(I.byReach).reverse();
		list.forEach(function (g) { host.appendChild(el('button', 'lb i-field i-k ' + I.KIND[g.id].tone, [I.icon(I.KIND[g.id].icon), el('span', 'lb-l', g.name), el('b', '', !I.hidden && I.n(g.total) >= 1e6 ? '\u00a3' + (I.n(g.total) / 1e6).toFixed(2) + 'm' : I.money(g.total)), el('span', 'lb-n', g.shareText === '100.0%' ? '100%' : g.shareText)], { type: 'button', 'data-kind': g.id, go: function () { go({ kind: g.id, tag: null }); } })); });
	}
	H('every').addEventListener('click', function () { go(at.kind || at.tag ? { kind: null, tag: null } : { kind: groups[0].id, tag: null }); });
	/* ---- how soon: three answers, five ways a thing is kept ---- */
	function reach() {
		var host = I.empty(H('reach')), cols = []; S.hero.parts.forEach(function (p) {
			var tags = (HOLDS[p.id] || []).filter(function (t) { return kept[t]; }); if (!tags.length) return; cols.push('minmax(0,' + (tags.length > 1 ? 7.4 : 4.2) + 'fr)');
			host.appendChild(el('div', 'rg', [el('div', 'rg-h', [el('span', '', p.label), el('b', '', I.money(p.fig)), el('span', 'rg-s', p.note)]), el('div', 'rg-b', tags.map(function (t) { return el('button', 'rtb', [el('i', 'rb-f', null, { css: 'transform:scaleX(' + (I.hidden ? 0 : kept[t].n / total) + ')' }), I.icon(KEPT[t].icon), el('span', '', KEPT[t].label), el('b', '', String(kept[t].count))], { type: 'button', 'data-tag': t, 'aria-label': KEPT[t].label + ', ' + kept[t].count + (kept[t].count === 1 ? ' record. ' : ' records. ') + KEPT[t].how, go: function () { go(at.tag === t ? { kind: groups[0].id, tag: null } : { kind: null, tag: t }); } }); }))]));
		});
		host.style.gridTemplateColumns = wide ? cols.join(' ') : 'repeat(' + cols.length + ',minmax(0,1fr))';
	}

	/* ---- the room: the floor that was taken out ---- */
	function choose(id, label, opts, val) { var s = el('select', 'sel', opts.map(function (o) { var n = el('option', '', o.title + (o.count != null ? ' (' + o.count + ')' : '')); n.value = o.id; return n; }), { 'aria-label': label }); s.value = val; s.addEventListener('change', function () { var x = {}; x[id] = s.value; go(x, true); }); var any = val === 'all' || val === 'any', on = opts.filter(function (o) { return o.id === val; })[0]; return el('span', 'selw' + (any ? '' : ' on'), [el('span', 'sel-l', any ? label : on ? on.title : label, { 'aria-hidden': 'true' }), I.icon('down', 's'), s]); }
	function owners() { var c = {}; all.forEach(function (s) { c[s.owner] = (c[s.owner] || 0) + 1; }); return [{ id: 'all', title: 'Everyone', count: all.length }].concat(Object.keys(c).map(function (k) { return { id: k, title: k, count: c[k] }; })); }
	/* a total the app already gives is used as it stands; adding rounded rupees would put it out by a pound or two */
	function totalOf(list) {
		var only = at.matures === 'any' && at.owner === 'all', any = at.country === 'all', place = { GB: /^(UK|United Kingdom)$/, UK: /^(UK|United Kingdom)$/, IN: /^India$/ }[at.country], hit = null;
		if (!filtered()) return at.tag && !at.kind ? kept[at.tag].n : !at.kind ? total : at.tag ? sum(list) : I.n(groups.filter(function (g) { return g.id === at.kind; })[0].total);
		if (only && !any && !at.tag && place) { if (!at.kind) hit = S.whose.places.filter(function (p) { return place.test(p.label); })[0]; else if (parts[at.kind]) parts[at.kind].lists.forEach(function (l) { l.lines.forEach(function (x) { if (place.test(I.dots(x.label))) hit = x; }); }); }
		return hit ? I.n(hit.fig) : sum(list);
	}
	function title() { return at.tag ? KEPT[at.tag].label : at.kind ? groups.filter(function (g) { return g.id === at.kind; })[0].name : 'All of it'; }
	function drawRoom() {
		var host = I.empty(H('room')), list = find(), g = at.kind && groups.filter(function (x) { return x.id === at.kind; })[0], plain = g && !filtered(), tone = g ? I.KIND[g.id].tone : 'k-hero', n = totalOf(list), nouns = list.length + ' ' + (g ? (list.length === 1 ? g.noun.one : g.noun.many) : list.length === 1 ? 'record' : 'records');
		var head = el('div', 'rm-h i-field i-k ' + tone, [el('div', 'rm-t', [I.icon(at.tag ? KEPT[at.tag].icon : g ? I.KIND[g.id].icon : 'home'), el('h2', '', title(), { id: 'a-rt' }), el('span', 'rm-c', nouns)]), el('div', 'rm-n', [el('b', '', plain ? I.money(g.total) : I.money(GBP, n)), el('span', '', [I.hidden ? 'amounts are hidden' : I.raw((plain ? g.shareText : pct(n / total)) + ' of what we own')])])]);
		var notes = el('p', 'rm-l'); if (plain) { notes.appendChild(document.createTextNode(I.dots(g.line))); } else if (at.tag) notes.appendChild(document.createTextNode(KEPT[at.tag].how + '.')); else notes.appendChild(document.createTextNode(filtered() ? 'Only what you asked for' : 'Every floor, the largest first')); var under = el('div', 'rm-u', notes); head.appendChild(under);
		if (plain && g.changes) { var ch = el('div', 'rm-ch'); g.changes.forEach(function (c) { ch.appendChild(el('span', 'rm-c1', [I.lit(c, { size: 'medium' }), el('span', 'rm-cn', I.said(c.note))])); }); head.appendChild(ch); }
		if (plain && parts[g.id]) { var w = el('div', 'rm-w8'); parts[g.id].lists.filter(function (l) { return l.kind === 'fact'; }).forEach(function (l) { l.lines.forEach(function (x) { if (+x.fig.amount) w.appendChild(el('span', '', [document.createTextNode(I.dots(x.label) + ' '), el('b', '', I.money(x.fig))])); }); }); if (parts[g.id].alt) w.appendChild(el('span', '', [document.createTextNode('In rupees '), el('b', '', I.money(parts[g.id].alt))])); under.appendChild(w); }
		if (!g && !filtered() && !at.tag) { var all8 = el('div', 'rm-w8'); S.whose.members.concat(S.whose.places).forEach(function (x) { all8.appendChild(el('span', '', [document.createTextNode(x.label + ' '), el('b', '', I.money(x.fig)), document.createTextNode(I.hidden ? '' : ' ' + x.note.split(' \u00b7 ').filter(function (q) { return !/record$/.test(q) || /^\d/.test(q); }).join(' \u00b7 '))])); }); under.appendChild(all8); }
		if (plain || (!g && !filtered() && !at.tag)) { var mo = el('button', 'rm-mo', ['Whose, where and how', I.icon('down', 's')], { type: 'button', 'aria-expanded': 'false', go: function () { var on = head.classList.toggle('open'); mo.setAttribute('aria-expanded', String(on)); } }); head.appendChild(mo); }
		host.appendChild(head);
		var c = menu('country'), m = menu('matures'), bar = el('div', 'rm-f', [choose('country', 'Country', c.options, at.country), choose('matures', 'Matures', m.options, at.matures), choose('owner', 'Owner', owners(), at.owner), filtered() ? el('button', 'fb', [I.icon('x', 's'), 'Clear'], { type: 'button', go: function () { go({ country: 'all', matures: 'any', owner: 'all' }, true); } }) : null, el('button', 'fb find', [I.icon('search', 's'), 'Find'], { type: 'button', go: search })]); host.appendChild(bar);
		room = el('div', 'rm-b i-k ' + (g ? tone : 'k-land'), null, { 'data-drawn': '' }); host.appendChild(room); shelves(list, g); host.appendChild(el('div', 'rm-r', null, { 'data-host': 'read', 'aria-live': 'polite' })); if (!list.some(function (s) { return s.id === lit; })) lit = list.length ? list.slice().sort(function (a, b) { return g && g.id === 'deposits' ? 0 : b.n - a.n; })[0].id : null; read();
		K.$$('.lb').forEach(function (b) { b.setAttribute('aria-pressed', String(!at.tag && b.dataset.kind === at.kind)); }); H('every').setAttribute('aria-pressed', String(!at.tag && !at.kind)); K.$$('.rtb').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.tag === at.tag)); });
	}
	/* things stand on shelves in one plane, each as big as its amount; the biggest here is as big as the shelf allows */
	function shelves(list, g) {
		var W = room.offsetWidth, phone = !wide, few = list.every(function (s) { return s.kind === 'property'; }) && list.length <= 7, max = phone ? 9 : 32, show = list.slice(0, max), n = show.length, box = el('div', 'rm-w'), lab = phone ? 62 : 58, HH = phone ? 372 : 424, DEEP = phone ? 44 : 70; if (!n) { room.appendChild(el('p', 'rm-0', 'Nothing in the house is like that. Clear a filter to see more.')); return; }
		var rows = [], cols = phone ? (n <= 4 ? 2 : 3) : n <= 5 ? Math.max(n, 3) : n <= 10 ? 5 : n <= 18 ? 6 : 8, top = Math.max.apply(null, show.map(function (s) { return s.n; })) || 1, size = function (s) { return I.hidden ? 0.62 : Math.sqrt(s.n / top); };
		if (few) { var per = phone ? 2 : 7; for (var i = 0; i < n; i += i ? 3 : per) rows.push(show.slice(i, i + (i ? 3 : per))); } else for (i = 0; i < n; i += cols) rows.push(show.slice(i, i + cols));
		/* one scale for every shelf: a shelf is only as high as the tallest thing on it */
		var LOW = phone ? 34 : 38, big = 1e9, tallest = function (r, b) { return Math.max(LOW, 16 + Math.max.apply(null, r.map(function (s) { return size(s) * (few ? b / I.aspect(s.what) : b); }))); };
		if (few) rows.forEach(function (r) { big = Math.min(big, (W - 14 * r.length) / r.reduce(function (a, s) { return a + size(s); }, 0)); }); else rows.forEach(function (r) { r.forEach(function (s) { big = Math.min(big, (W / r.length - 12) / I.aspect(s.what) / Math.max(size(s), 0.02)); }); });
		big = Math.min(big, phone ? 190 : 330); while (big > 24 && rows.reduce(function (a, r) { return a + tallest(r, big) + lab; }, 0) > HH) big *= 0.97;
		rows.forEach(function (r, q) {
			var tall = tallest(r, big), line = el('div', 'sh-r'), fr = few ? r.map(function (s) { return 'minmax(' + Math.floor(Math.min(phone ? 104 : 118, (W - 2) / r.length)) + 'px,' + Math.max(0.2, size(s)).toFixed(3) + 'fr)'; }).join(' ') : 'repeat(' + r.length + ',minmax(0,1fr))'; line.style.gridTemplateColumns = fr; line.style.gridTemplateRows = tall.toFixed(0) + 'px auto';
			r.forEach(function (s) { var h = few ? size(s) * big / I.aspect(s.what) : size(s) * big, a = I.art(s.what, s, { w: Math.max(7, h * I.aspect(s.what)), tone: s.tone, seed: 3 }), nm = s.kind === 'deposits' ? (s.rec.when ? day(s.rec.when) : 'No date') : s.rec.name; line.appendChild(el('button', 'ob i-k ' + s.tone, [el('span', 'ob-p', a), el('span', 'ob-t', [el('span', 'ob-n', [I.raw(nm)]), el('b', '', I.money(s.rec.alt && s.rec.alt.currency === 'GBP' ? s.rec.alt : s.rec.fig)), s.kind === 'pensions' || !g && s.kind !== 'deposits' ? null : null])], { type: 'button', 'data-rec': s.id, 'aria-label': s.rec.name + ', ' + (s.rec.note || '') + ', ' + I.plain(I.money(GBP, s.n)), go: function () { pick(s.id); } })); });
			line.appendChild(el('i', 'bd', null, { css: 'height:' + DEEP + 'px;top:' + tall.toFixed(0) + 'px' })); box.appendChild(line);
		});
		room.appendChild(box); if (list.length > n) room.appendChild(el('button', 'i-more rm-all', ['Show all ' + list.length, I.icon('right')], { type: 'button', go: function () { sheet(title(), list, nounsOf(list)); } }));
		var B = box.offsetHeight; if (!I.flat()) { box.insertBefore(el('i', 'pb', I.paper(g && g.id, W, B), { css: 'transform:translateZ(-' + DEEP + 'px)' }), box.firstChild); box.insertBefore(el('i', 'pw l', null, { css: 'width:' + DEEP + 'px' }), box.firstChild); box.insertBefore(el('i', 'pw r', null, { css: 'width:' + DEEP + 'px' }), box.firstChild); } else { box.insertBefore(el('i', 'pb', I.paper(g && g.id, W, B)), box.firstChild); box.classList.add('flat'); }
		lean(box);
	}
	function nounsOf(l) { return l.length + ' records, ' + I.money(GBP, sum(l)); }
	/* the room leans a little with the mouse or a finger, and goes back */
	function lean(box) {
		if (I.flat() || K.reduced()) return; var on = null; function set(x, y) { box.style.transform = 'rotateX(' + (y * -4).toFixed(2) + 'deg) rotateY(' + (x * 9).toFixed(2) + 'deg)'; }
		room.addEventListener('pointermove', function (e) { var r = room.getBoundingClientRect(); if (e.pointerType === 'mouse') set((e.clientX - r.left) / r.width - 0.5, (e.clientY - r.top) / r.height - 0.5); else if (on != null) set(Math.max(-1.2, Math.min(1.2, (e.clientX - on) / r.width * 1.6)), 0); });
		room.addEventListener('pointerdown', function (e) { on = e.clientX; }); ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (k) { room.addEventListener(k, function () { on = null; box.style.transform = ''; }); });
	}
	/* ---- the record that was pressed, in full ---- */
	function read() {
		var host = I.empty(H('read')); [].slice.call(H('room').querySelectorAll('.ob')).forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.rec === lit)); }); var s = byId[lit]; if (!s) { host.hidden = true; return; } host.hidden = false;
		var r = s.rec, t = r.tags, pounds = r.fig.currency !== 'GBP' && r.alt, chips = el('div', 'rd-c', [el('span', 'mp-chip rd-k', [I.icon(KEPT[t.liquidity].icon, 's'), KEPT[t.liquidity].label + (t.when ? ' · ' + t.when : '')])]); if (r.chip) chips.appendChild(el('span', 'mp-chip rd-w', [I.icon('clock', 's'), r.chip.text])); if (r.xirr) chips.appendChild(el('span', 'mp-chip rd-k', [I.raw(r.xirr.text)]));
		var says = el('p', 'rd-s'); if (r.change) { says.appendChild(I.lit(r.change, { size: 'medium' })); says.appendChild(el('span', '', I.said(r.change.note[0] && r.change.note[0].fig ? r.change.note.slice(1) : r.change.note).trim())); if (r.gain) says.appendChild(el('span', 'rd-g', r.gain.pct)); } else if (r.moved && r.moved.some(function (m) { return m.way === 'rest'; })) says.appendChild(el('span', '', 'What was put in is not on record.')); var more = t.says || KEPT[t.liquidity].how + '.'; if (more) says.appendChild(el('span', '', [I.raw(more)]));
		host.appendChild(el('span', 'rd-p i-k ' + s.tone, I.art(s.what, s, { w: s.what === 'clock' ? 30 : s.what === 'plant' ? 38 : s.what === 'jar' ? 40 : 66, tone: s.tone, seed: 3 }))); host.appendChild(el('div', 'rd-n', [el('h3', '', [I.raw(r.name)]), el('span', '', [I.raw(r.note)])])); host.appendChild(el('div', 'rd-a', [el('b', '', I.money(pounds ? r.alt : r.fig)), pounds ? el('span', '', I.money(r.fig)) : el('span', '', pct(s.n / total) + ' of all')])); host.appendChild(chips); host.appendChild(says);
	}
	function pick(id) { lit = id; read(); if (!wide) H('read').scrollIntoView({ block: 'nearest', behavior: K.reduced() ? 'auto' : 'smooth' }); if (!K.reduced()) K.play(H('read'), [{ transform: 'translateY(6px)' }, { transform: 'none' }], 220); var b = K.$('.ob[data-rec="' + id + '"] .ob-p'); K.play(b, [{ transform: 'none' }, { transform: 'translateY(-10px)', offset: 0.35 }, { transform: 'none' }], 420, { easing: 'ease-out' }); }

	/* ---- take a floor out ---- */
	function outs() { return at.kind ? [at.kind] : !at.tag && !filtered() ? [] : groups.filter(function (g) { var q = Object.assign({}, at, { kind: g.id }); return find(q).length; }).map(function (g) { return g.id; }); }
	function go(x, stay) {
		var back = stay ? null : leave(); Object.assign(at, x); if (at.kind && !stay) at.tag = null; var ids = outs(); if (!stay) step = null; house.out(ids, true); drawRoom(); trail(); if (back) back(); open(ids, stay); var l = find(); if (!wide && !stay) H('reach').scrollIntoView({ block: 'start', behavior: K.reduced() ? 'auto' : 'smooth' }); H('status').textContent = title() + ': ' + l.length + (l.length === 1 ? ' record, ' : ' records, ') + I.plain(I.money(GBP, totalOf(l))) + '.'; mark();
	}
	function mark() { try { var h = location.hash.replace(/&?at=\w*/, '').replace(/&?rec=\w*/, ''); history.replaceState(null, '', (h || '#') + (at.kind ? '&at=' + at.kind : '')); } catch (e) { /* a page that may not */ } }
	/* the floor that was out is put back while the next one comes */
	function leave() {
		if (K.reduced()) return null; var n = H('room'), f = at.kind && house.floors[at.kind], r = f && f.front.getBoundingClientRect(); if (!n.firstChild || !n.offsetHeight) return null;
		var c = n.cloneNode(true), css = 'position:absolute;margin:0;pointer-events:none;z-index:0;left:' + n.offsetLeft + 'px;top:' + n.offsetTop + 'px;width:' + n.offsetWidth + 'px;height:' + n.offsetHeight + 'px'; [c].concat([].slice.call(c.querySelectorAll('[data-host],[id],[data-rec]'))).forEach(function (e) { e.removeAttribute('data-host'); e.removeAttribute('id'); e.removeAttribute('data-rec'); }); c.removeAttribute('aria-labelledby'); c.setAttribute('aria-hidden', 'true'); c.inert = true; c.style.cssText = css; c.className = 'a-room gone'; c.querySelectorAll('.pw,.bd').forEach(function (e) { e.remove(); });
		return function () { K.$$('.gone').forEach(function (o) { o.remove(); }); n.parentNode.insertBefore(c, n); var b = c.getBoundingClientRect(), g = r && r.width && r.bottom > 0 ? [{ transform: 'none', opacity: 1 }, { opacity: 1, offset: 0.7 }, { transform: 'translate(' + (r.left - b.left) + 'px,' + (r.top - b.top) + 'px) scale(' + r.width / b.width + ',' + r.height / b.height + ')', opacity: 0 }] : [{ opacity: 1 }, { opacity: 0 }]; K.play(c, g, 420, { easing: 'cubic-bezier(0.4, 0, 0.7, 0.6)', fill: 'forwards' }).then(function () { c.remove(); }); };
	}
	/* the room grows out of the floor that slides forward, and what is in it lands on its shelves */
	function open(ids, stay) {
		if (K.reduced()) return; var n = H('room'), f = ids.length === 1 && house.floors[ids[0]], r = f && f.front.getBoundingClientRect(); if (!stay && r && r.width && r.bottom > 0) K.play(n, I.grow(n, r, 20), 460, { easing: K.ease.sheet });
		[].slice.call(H('room').querySelectorAll('.ob')).forEach(function (b, i) { if (i < 32) K.play(b.firstChild, [{ transform: 'translateY(-34px)', opacity: 0 }, { opacity: 1, offset: 0.4 }, { transform: 'none', opacity: 1 }], 380, { delay: (stay ? 0 : 160) + Math.min(i, 8) * 42, easing: K.ease.spring }); });
	}

	/* ---- find one of them ---- */
	function row(s) { var r = s.rec, p = r.fig.currency !== 'GBP' && r.alt; return el('button', 'fr', [el('span', 'fr-p i-k ' + s.tone, I.art(s.what, s, { w: s.what === 'clock' ? 16 : s.what === 'plant' ? 21 : s.what === 'jar' ? 22 : 34, tone: s.tone })), el('span', 'fr-n', [el('b', '', [I.raw(r.name)]), el('span', '', [I.raw(r.note)])]), el('span', 'fr-a', [el('b', '', I.money(p ? r.alt : r.fig)), p ? el('span', '', I.money(r.fig)) : null])], { type: 'button', go: function () { I.shut(); show(s.id); } }); }
	function show(id) { var s = byId[id]; if (!s) return; lit = id; at.country = 'all'; at.matures = 'any'; at.owner = 'all'; go({ kind: s.kind, tag: null }); lit = id; if (!K.$('.ob[data-rec="' + id + '"]')) { read(); } else pick(id); var n = H('room'); n.scrollIntoView({ block: 'nearest', behavior: K.reduced() ? 'auto' : 'smooth' }); }
	function sheet(t, list, sub) { I.sheet(t, el('div', 'i-rows', list.map(row)), { sub: sub }); }
	function search() {
		var q = el('input', 'fi', null, { type: 'search', placeholder: 'A name, a bank, a person', 'aria-label': 'Find a record', autocomplete: 'off' }), out = el('div', 'i-rows'), say = el('p', 'mp-foot mp-ink2', ''); function run() { var w = q.value.trim().toLowerCase().split(/\s+/).filter(Boolean), l = all.filter(function (s) { var t = (s.rec.name + ' ' + s.rec.note + ' ' + s.group.name + ' ' + (s.country === 'IN' ? 'India' : 'UK')).toLowerCase(); return w.every(function (x) { return t.indexOf(x) >= 0; }); }).sort(function (a, b) { return b.n - a.n; }); I.empty(out); l.forEach(function (s) { out.appendChild(row(s)); }); I.put(say, l.length ? l.length + (l.length === 1 ? ' record' : ' records') : 'No record has those words.'); }
		q.addEventListener('input', run); run(); I.sheet('Find a record', [q, say, out], { focus: q });
	}

	/* ---- how it got there ---- */
	function trail() {
		var g = at.kind && groups.filter(function (x) { return x.id === at.kind; })[0], t = (g && g.trail) || D.trail, sc = g && g.trail ? g.shapes : all, host = I.empty(H('steps')), run = 0; if (!t || !t.steps.length) { K.$('.a-trail').hidden = true; return; } K.$('.a-trail').hidden = false; I.put(H('trailt'), I.said(t.title)); I.put(H('trailas'), t.aside || '');
		var edge = t.steps.map(function (s) { var n = I.n(s.fig), a; if (s.way === 'now') return [0, n]; if (s.way === 'out' || s.way === 'down') { run -= n; a = [run, n]; } else { a = [run, n]; run += n; } return a; }), max = Math.max.apply(null, edge.map(function (e) { return e[0] + e[1]; })) || 1; if (step == null || step >= t.steps.length) step = wide ? Math.max(0, t.steps.map(function (s) { return s.way; }).indexOf('up')) : -1;
		t.steps.forEach(function (s, i) { var a = I.hidden ? 0.15 : edge[i][0] / max, b = I.hidden ? 0.5 : edge[i][1] / max; host.appendChild(el('button', 'tsb w-' + s.way, [el('span', 'ts-b', el('i', '', null, { css: '--a:' + a.toFixed(4) + ';--b:' + b.toFixed(4) })), el('span', 'ts-l', s.label), el('b', '', (s.way === 'out' || s.way === 'down' ? '\u2212' : s.way === 'up' || s.way === 'rest' ? '+' : '') + I.money(s.fig))], { type: 'button', 'aria-pressed': String(i === step), go: function () { step = step === i && !wide ? -1 : i; K.$$('.tsb').forEach(function (b, q) { b.setAttribute('aria-pressed', String(q === step)); }); tell(t.steps[step], sc); } })); });
		tell(t.steps[step], sc);
	}
	function tell(s, scope) {
		var host = I.empty(H('step')); host.hidden = !s; if (!s) return; var top = scope.map(function (x) { var m = (x.rec.moved || []).filter(function (q) { return q.way === s.way; })[0]; return { s: x, n: m ? +m.fig.amount : 0 }; }).filter(function (x) { return x.n > 0; }).sort(function (a, b) { return b.n - a.n; }); host.appendChild(el('p', 'st-w', [el('b', '', s.name), el('span', '', [': ' + I.said(s.note)]), s.change ? el('span', '', [' · ' + I.said(s.change.note)]) : null]));
		if (top.length) host.appendChild(el('div', 'st-l', top.slice(0, 3).map(function (x) { return el('button', 'sr', [el('span', '', [I.raw(x.s.rec.name)]), el('b', '', I.money(GBP, x.n))], { type: 'button', go: function () { show(x.s.id); } }); }).concat(top.length > 3 ? [el('button', 'sr sa', ['All ' + top.length, I.icon('right', 's')], { type: 'button', 'aria-label': s.name + ': show all ' + top.length + ' records', go: function () { I.sheet(s.name, el('div', 'i-rows', top.map(function (x) { return el('button', 'fr', [el('span', 'fr-p i-k ' + x.s.tone, I.art(x.s.what, x.s, { w: x.s.what === 'clock' ? 16 : x.s.what === 'plant' ? 21 : x.s.what === 'jar' ? 22 : 34, tone: x.s.tone })), el('span', 'fr-n', [el('b', '', [I.raw(x.s.rec.name)]), el('span', '', [I.raw(x.s.rec.note)])]), el('span', 'fr-a', el('b', '', I.money(GBP, x.n)))], { type: 'button', go: function () { I.shut(); show(x.s.id); } }); })), { sub: top.length + ' records, ' + I.said(s.note) }); } })] : [])));
	}
	/* ---- what needs a look, and what comes next ---- */
	function look() { var host = I.empty(H('look')); if (!S.look.length) host.appendChild(el('p', 'mp-sub', 'Nothing needs a look today.')); S.look.forEach(function (l) { host.appendChild(el('button', 'lk-r', [el('span', 'lk-i', I.icon(l.icon === 'calendar' ? 'calendar' : 'clock')), el('span', 'lk-t', [el('b', '', [I.raw(l.title)]), el('span', '', [I.raw(l.note)])])], { type: 'button', go: function () { if (l.to.record) show(l.to.record); else { at.matures = 'any'; at.country = 'all'; at.owner = 'all'; go({ kind: l.to.kind, tag: null }); H('room').scrollIntoView({ block: 'nearest', behavior: K.reduced() ? 'auto' : 'smooth' }); } } })); }); }
	function nextRow(r) { var s = byId[r.id], p = r.fig.currency !== 'GBP' && r.sub, w = s && s.rec.when; return el('button', 'nx', [w ? leaf(w) : el('span', 'nx-d'), el('span', 'fr-n', [el('b', '', [I.raw(r.title)]), el('span', '', [I.raw(r.note)])]), el('span', 'fr-a', [el('b', '', I.money(p ? r.sub : r.fig)), el('span', '', p ? I.money(r.fig) : r.subText || '')])], { type: 'button', go: function () { I.shut(); show(r.id); } }); }
	function leaf(iso) { var p = iso.split('-'); return el('span', 'nx-d i-k k-c5', [el('b', '', I.MONTHS[p[1] - 1]), el('i', '', String(+p[2])), el('span', '', p[0])], { 'aria-hidden': 'true' }); }
	function next() { var host = I.empty(H('next')), m = S.maturing; K.$('.a-cards').classList.toggle('noday', !m.rows.length); if (!m.rows.length) return; m.rows.slice(0, wide ? 4 : 3).forEach(function (r) { host.appendChild(nextRow(r)); }); H('allnext').hidden = m.rows.length <= 3; I.empty(H('allnext')).appendChild(document.createTextNode('Show all ' + m.rows.length)); H('allnext').appendChild(I.icon('right', 's')); }
	H('allnext').addEventListener('click', function () { var body = [], was = null; S.maturing.rows.forEach(function (r) { if (r.under !== was) { body.push(el('p', 'i-sub', r.under)); was = r.under; } body.push(nextRow(r)); }); I.sheet('Maturing next', [el('div', 'i-rows', body), el('p', 'mp-foot mp-ink2', S.maturing.foot)], { sub: S.maturing.rows.length + ' records with a day' }); });
	var X = S.methods; H('xirr').hidden = !X; if (X) { H('xirr').appendChild(document.createTextNode(X.title)); H('xirr').appendChild(I.icon('right', 's')); H('xirr').addEventListener('click', function () { I.sheet(X.title, [el('div', 'i-rows', X.rows.map(function (r) { return el('div', 'xrw', [el('span', 'fr-n', [el('b', '', r.label), el('span', '', [I.raw(r.note)])]), el('b', '', r.count)]); })), el('p', 'mp-foot mp-ink2', [I.raw(X.foot)])], { sub: X.aside }); }); }

	var tab = 'look'; function tabs() { K.$('.a-look').classList.toggle('off', tab !== 'look'); K.$('.a-next').classList.toggle('off', tab !== 'next'); K.$('.a-trail').classList.toggle('off', tab !== 'trail'); K.$$('.a-seg button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.show === tab)); }); }
	K.$$('.a-seg button').forEach(function (b) { b.addEventListener('click', function () { tab = b.dataset.show; tabs(); K.$('.a-' + tab + ' .a-seg button[data-show=' + tab + ']').focus({ preventScroll: true }); }); }); tabs();
	function draw() {
		wide = H('sky').offsetWidth >= 760; H('sky').classList.toggle('wide', wide); var lk = K.$('.a-look'), cards = K.$('.a-cards'); if (wide) K.$('.a-l').appendChild(lk); else cards.insertBefore(lk, cards.firstChild); I.put(H('sum'), I.money(S.hero.total)); I.put(H('inr'), I.money(S.hero.alt)); I.empty(H('alt')).appendChild(I.raw(S.hero.line)); I.empty(H('every')).appendChild(document.createTextNode('All ' + S.hero.aside));
		I.put(H('told'), 'The household as a house of ' + groups.length + ' floors, each as tall as its part of ' + I.plain(I.money(S.hero.total)) + '. The floor that is out faces us with every record in it on a shelf.');
		lift(); reach(); look(); next(); drawHouse(); house.out(outs(), false); drawRoom(); trail();
	}
	function arrive() { if (K.reduced()) return; house.build(); var ids = outs(); ids.forEach(function (id) { var F = house.floors[id]; F.node.getAnimations().forEach(function (a) { a.cancel(); }); K.play(F.node, [{ transform: 'translate3d(0px,' + -F.y + 'px,0px)' }, { transform: F.node.style.transform }], 460, { delay: 120, easing: K.ease.sheet }); }); open(ids, false); K.$$('.lb').forEach(function (b, i) { K.play(b, [{ transform: 'translateX(-14px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 300, { delay: i * 40 }); }); }
	var h0 = location.hash.match(/at=(\w+)/), r0 = location.hash.match(/rec=(\w+)/); if (h0 && groups.some(function (g) { return g.id === h0[1]; })) at.kind = h0[1]; if (r0 && byId[r0[1]]) { at.kind = byId[r0[1]].kind; lit = r0[1]; }
	draw(); I.eye(function () { draw(); }); var W0 = H('sky').offsetWidth; addEventListener('resize', function () { var w = H('sky').offsetWidth; if (w !== W0) { W0 = w; draw(); } });
	I.ready(function () { arrive(); }); K.onPlay(function () { at = { kind: groups.length ? groups[0].id : null, tag: null, country: 'all', matures: 'any', owner: 'all' }; lit = null; step = null; draw(); arrive(); });
})();
