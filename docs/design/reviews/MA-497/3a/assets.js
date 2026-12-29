/* MA-497, option 3a, The turning islands: Assets. Level 1 of the ring: one island fills the sky, its records stand on it. Swipe goes to the next one, a press goes
   nearer, back goes away. The words and figures are on one card (laptop) or in the standing sheet (phone); every figure is K.all.assets, a member's part of a kind K.all.home's. */
(function () {
	'use strict';
	var A = K.all.assets, S = A.summary, HM = K.all.home.page, el = U.el, sv = U.sv, $ = U.host, G = {}, R = {}, all = [], phone = null, sh = null, w = null, lab = null, pick = null;
	var cur = null, rec = null, F = { q: '', who: '', where: '', soon: '', when: '' }, wideAll = false, tall = 'low', moving = false;
	A.groups.forEach(function (g) { G[g.id] = g; g.rows.forEach(function (r) { r.kind = g.id; R[r.id] = r; all.push(r); }); });
	var kinds = U.kinds(), order = kinds.map(function (k) { return k.id; }), PART = {}; S.chart.switches[0].parts.forEach(function (p) { PART[p.id] = p; });
	var LINES = { search: ['m21 21-4.340-4.340', 'M19 11a8 8 0 1 1-16 0 8 8 0 0 1 16 0Z'], rise: ['M22 7 13.500 15.500 8.500 10.500 2 17', 'M16 7h6v6'] }; function ICO(n) { return sv('svg', { 'class': 'u-ic', viewBox: '0 0 24 24', width: 18, height: 18, fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' }, LINES[n].map(function (d) { return sv('path', { d: d }); })); }
	function worth(r) { return U.worth(r); }
	function gbp(r) { return r.fig.currency === A.currency ? r.fig : r.alt || r.fig; }
	function own(r) { return r.fig.currency === A.currency ? null : r.fig; }
	function big(l) { return l.slice().sort(function (a, b) { return worth(b) - worth(a); }); }
	function count(n, g) { return n + ' ' + (n === 1 ? g.noun.one : g.noun.many); }
	function full() { return phone ? tall === 'full' : wideAll; }

	/* ---- finding: by words, owner, country, tag and day ---- */
	/* whose a joint record is: the documents give each member's part of a kind, not each record's owners, so a joint one counts for a member whose part is more than their own records come to */
	var MEM = HM.picks[0].whose.members, joint = {};
	MEM.forEach(function (m) { var p = HM.picks.filter(function (x) { return x.id === m.id; })[0]; if (!p) return; p.own.kinds.forEach(function (k) { var id = k.id.split(':')[1], own1 = 0; if (!G[id]) return; G[id].rows.forEach(function (r) { if (r.about.indexOf(m.label) === 0) own1 += worth(r); }); joint[m.label + id] = +k.fig.amount > own1 + 2; }); });
	function theirs(r, m) { return r.about.indexOf(m) === 0 || (/^Joint|^Being built/.test(r.about) && !!joint[m + r.kind]); }
	function soonOf(r) { var l = r.tags.liquidity; return l === 'liquid' || l === 'marketable' ? 'liquid' : l === 'fixed_term' ? 'fixed' : 'locked'; }
	function whenOf(r) { if (r.kind === 'pensions') return 'later'; if (!r.when) return 'none'; return r.when <= '2027-12-02' ? 'year' : r.when <= '2031-12-02' ? 'five' : 'later'; }
	function on() { return !!(F.q || F.who || F.where || F.soon || F.when); }
	function fits(r) { return (!F.q || (r.name + ' ' + r.about + ' ' + G[r.kind].name).toLowerCase().indexOf(F.q.toLowerCase()) >= 0) && (!F.who || theirs(r, F.who)) && (!F.where || (F.where === 'UK') === (r.fig.currency === 'GBP')) && (!F.soon || soonOf(r) === F.soon) && (!F.when || whenOf(r) === F.when); }
	function hits(k) { return big(G[k].rows.filter(fits)); }
	function clear() { F = { q: '', who: '', where: '', soon: '', when: '' }; sift(); }
	function set(key, v) {
		F[key] = F[key] === v ? '' : v; if (rec && !fits(R[rec])) rec = null;
		if (on() && !hits(cur).length) { var to = order.slice().sort(function (a, b) { return hits(b).length - hits(a).length; })[0]; if (to && hits(to).length) { sift(true); go(to); return; } } sift();
	}
	function sift(quiet) {
		w.light(on() ? function (id) { return !!R[id] && fits(R[id]); } : null); reach(); order.forEach(function (k) { var t = K.$('[data-kind="' + k + '"]', pick); if (t) t.classList.toggle('nil', on() && !hits(k).length); });
		if (!quiet) { card(); labels(); } var n = all.filter(fits).length; if (on()) U.say(n + ' of ' + all.length + ' records');
	}

	/* ---- a record's own small drawing: its form is its kind's, and what it is filled with is a figure ---- */
	function P(c, d) { return sv('path', { 'class': c, d: d }); }
	function mark(r) {
		var p = r.pic || {}, h = U.hidden, k = [], i = G[r.kind].rows.indexOf(r), up;
		if (r.kind === 'property') k = p.kind === 'floors' ? [P('b', 'M7 13h12v13H7z'), P('a', 'M7 13h12M7 17.400h12M7 21.800h12M7 26h12M7 9v17M13 9v17M19 9v17'), P('a', 'M24 27V5M9 6.500h19M24 5l-5 1.500M27 6.500V11')] : /^Home/.test(r.name) ? [P('f', 'M8 15h16v12H8z'), P('g', 'M4.500 16 16 5.500 27.500 16z'), P('c', 'M13.500 20h5v7h-5z'), P('g', 'M21 6h3v6l-3-2.600z')] : i % 2 ? [P('f', 'M8 7h16v20H8z'), P('g', 'M6.500 5h19v3h-19z'), P('c', 'M11 11h3.500v4H11zM17.500 11H21v4h-3.500zM11 18h3.500v4H11zM17.500 18H21v4h-3.500z')] : [P('f', 'M6 12h20v15H6z'), P('g', 'M4.500 12 9 6h14l4.500 6z'), P('c', 'M9 27v-7a3 3 0 0 1 6 0v7zM17 27v-7a3 3 0 0 1 6 0v7z')];
		else if (r.kind === 'pensions') k = [P('f', 'M12 27 13.500 12h5L20 27z'), P('g', 'M12.800 20 13.200 16h5.600l.4 4z'), P('g', 'M11.500 9.500h9V12h-9zM13 6l3-3 3 3z'), P('l', 'M13.500 6h5v3.500h-5z'), P('a', 'M22 7.500 28 5M22 9.500l6 2')];
		else if (r.kind === 'investments') { up = !h && r.change && r.change.way === 'up' ? Math.min(1, worthOf(r, 'up') / (worth(r) || 1)) : 0; k = [P('g', 'M14.700 18h2.600v9h-2.600z'), P('b', 'M16 3l7 3.500 3 6-2.500 6L16 21l-7.500-2.500L6 12.500l3-6z')].concat(up ? [crown(up)] : []); }
		else if (r.kind === 'deposits') { up = h || p.share == null ? null : Math.max(0, Math.min(1, p.share)); k = [P('b', 'M8 10h16v14a3 3 0 0 1-3 3H11a3 3 0 0 1-3-3z')]; if (up != null) k.push(sv('rect', { 'class': 'f', x: 8, y: (10 + 17 * (1 - up)).toFixed(1), width: 16, height: (17 * up).toFixed(1), rx: up > 0.9 ? 1 : 0 })); k.push(P('g', 'M6.500 5.500h19V10h-19z')); if (r.tags.liquidity === 'locked_in') k.push(P('c', 'M12 16h8v6.500h-8z'), P('d', 'M13.800 16v-1.800a2.200 2.200 0 0 1 4.400 0V16')); }
		else k = [P('b', 'M4 15h24c0 7-5 11-12 11S4 22 4 15z'), P('f', 'M5.500 18q2.600-2 5.250 0t5.250 0 5.250 0 5.250 0C25.500 23 21.500 26 16 26S6.500 23 5.500 18z'), P('f', 'M16 4c2.600 3.200 3.600 4.800 3.600 6.300a3.600 3.600 0 0 1-7.200 0C12.400 8.800 13.400 7.200 16 4z')];
		return el('span', 'mk tile i-k ' + U.tone(r.kind), sv('svg', { width: 32, height: 32, viewBox: '0 0 32 32', 'aria-hidden': 'true' }, k));
	}
	/* a crown's risen part, cut off at the height its share reaches */
	function crown(up) { var y = 3 + 18 * up, pts = [[16, 3], [23, 6.5], [26, 12.5], [23.5, 18.5], [16, 21], [8.5, 18.5], [6, 12.5], [9, 6.5]], out = []; pts.forEach(function (a, i) { var b = pts[(i + 1) % pts.length]; if (a[1] <= y) out.push(a); if ((a[1] <= y) !== (b[1] <= y)) out.push([a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]), y]); }); return P('u', 'M' + out.map(function (q) { return q[0].toFixed(1) + ' ' + q[1].toFixed(1); }).join('L') + 'z'); }
	function worthOf(r, way) { var m = (r.moved || []).filter(function (x) { return x.way === way; })[0]; return m ? +m.fig.amount : 0; }
	function row(r, side, go1) { var o = own(r); return el('button', 'r-row pic', [mark(r), el('span', 'nm', r.name), side ? el('span', 'am', side) : el('span', 'am', U.fig(gbp(r))), el('span', 'no', r.about), el('span', 'al', side ? 'now ' + U.fig(gbp(r)) : o ? U.fig(o) : '')], { type: 'button', 'data-row': r.id, go: go1 || function () { near(r.id); } }); }

	/* ---- going: to the next one, nearer, and away again ---- */
	function go(k, ms) { if (!G[k]) return; wideAll = false; hush(); if (w.level === 2) w.near(k); if (w.front !== k) w.go(k, ms === 0 ? { ms: 0 } : undefined); if (!w.level) w.near(k); show(k, null); }
	function near(id) { var r = R[id]; if (!r) return; hush(); w.near({ kind: r.kind, record: id }); if (phone && sh) { if (tall !== 'half') sh.to('half'); } wideAll = false; show(r.kind, id); if (K.scroller && !phone) K.scroller.scrollTo({ top: 0, behavior: K.reduced() ? 'auto' : 'smooth' }); }
	function back() { if (!rec) return; var was = rec; hush(); w.near(cur); show(cur, null); var b = phone ? K.$('.nm', head) : K.$('[data-row="' + was + '"]') || pick.querySelector('[aria-selected="true"]'); if (b) { if (phone) b.tabIndex = -1; b.focus({ preventScroll: true }); } }
	function step(d) { if (rec) { var l = on() ? hits(cur) : big(G[cur].rows), i = l.indexOf(R[rec]); near(l[(i + d + l.length) % l.length].id); } else { hush(); w.go(d); } }
	function hush() { /* the plates step aside by themselves while the picture moves */ }
	function rest() { if (lab) lab.hide(false); }
	/* what is in front changed, by whatever hand: the words follow */
	function show(k, id, dir) { if (k === cur && id === rec) return; var kind = k !== cur; cur = k; rec = id; pick.set(k); card(kind ? 'kind' : 'near', dir); labels(); turns(); var r = R[id]; U.say(r ? r.name + ', ' + U.fig(gbp(r)) : G[k].name + ', ' + U.fig(G[k].total) + ', ' + count(G[k].rows.length, G[k])); }
	function thing() { var t = w.thing; return !t || w.level !== 2 ? null : typeof t === 'object' ? t.record || t.id || null : t; }
	function follow() { var k = w.front || cur, t = thing(); if (G[k] && w.level) show(k, t && R[t] ? t : null); }

	/* ---- over the picture: the total, how soon it can be reached, the five, the arrows, the names ---- */
	function reach() { var b = U.empty($('reach')), H = { liquid: 'liquid', fixed: 'fixed_term', locked: 'locked_in' }; S.hero.parts.forEach(function (p) { var y = F.soon === p.id, n = all.filter(function (r) { return soonOf(r) === p.id; }).length; b.appendChild(el('button', 's-r' + (y ? ' on' : ''), [el('span', 'nm', [U.tagArt(H[p.id]), p.label]), el('b', '', U.fig(p.fig))], { type: 'button', 'aria-pressed': String(y), 'data-soon': p.id, 'aria-label': p.label + ', ' + U.plain(U.fig(p.fig)) + ', ' + n + (n === 1 ? ' record, ' : ' records, ') + p.note, title: p.note, go: function () { set('soon', p.id); var q = K.$('[data-soon="' + p.id + '"]'); if (q) q.focus({ preventScroll: true }); } })); }); }
	function turns() { var i = order.indexOf(cur), l, j, a, z; if (rec) { l = on() ? hits(cur) : big(G[cur].rows); j = l.indexOf(R[rec]); a = l[(j - 1 + l.length) % l.length].name; z = l[(j + 1) % l.length].name; } else { a = G[order[(i - 1 + order.length) % order.length]].name; z = G[order[(i + 1) % order.length]].name; } U.empty($('turn')).append(el('button', 's-go', U.icon('left'), { type: 'button', 'data-turn': '-1', 'aria-label': 'Back to ' + a, go: function () { step(-1); again(-1); } }), el('button', 's-go', U.icon('right'), { type: 'button', 'data-turn': '1', 'aria-label': 'On to ' + z, go: function () { step(1); again(1); } })); $('turn').hidden = rec ? G[cur].rows.length < 2 : order.length < 2; }
	function again(d) { var b = K.$('[data-turn="' + d + '"]'); if (b) b.focus({ preventScroll: true }); }
	function short(r) { if (r.kind === 'deposits' && r.tags.when) return r.tags.when; var n = r.name.replace(/ \([^)]*\)/g, '').split(' \u00b7 ')[0].replace(/^Workplace pension$/, phone || stage.clientWidth < 1000 ? 'Workplace' : '$&'); return r.kind === 'cash' || r.kind === 'pensions' ? n + ' \u00b7 ' + r.about.split(' \u00b7 ')[0] : n; }
	/* the largest thing carries its own plate, low on itself: beside it the plate would point at a neighbour */
	var bulk = null;
	function eyes() {
		function wide(b) { return b && b.r - b.l > (cur === 'property' ? 40 : phone ? 104 : 200); }
		return { o: w.o, on: function (e, f) { w.on(e, f); }, at: function (id) {
			if (id === '#big') return bulk ? { x: 0, y: 0, box: bulk } : null; var a = w.at(id), first = hits(cur)[0]; if (!first || first.id !== id) return a; var b = a && a.box; if (!wide(b)) { bulk = null; return a; } bulk = b;
			var c = covers(), x = (Math.max(b.l, 60) + Math.min(b.r, $('world').clientWidth - c.right)) / 2, y = Math.min(b.b, $('world').clientHeight - c.bottom - 8) - (b.b - b.t) * 0.04; return { x: x, y: y, seen: a.seen, front: a.front, box: { l: x - 12, r: x + 12, t: y, b: y + 4 } };
		} };
	}
	function labels() { if (!lab) return; if (rec && w.level) { var one1 = R[rec]; lab.set(one1 ? [{ id: rec, name: short(one1), fig: U.fig(gbp(one1)), tone: U.tone(cur), small: true, on: true, up: 8, say: 'Back to all of ' + G[cur].name, go: back }] : []); return; } var l = !w.level ? [] : hits(cur).filter(function (r) { return worth(r) > 0; }).slice(0, !phone ? (stage.clientWidth < 900 ? 3 : 5) : tall === 'low' ? 3 : 2); lab.set(l.map(function (r, i) { return { id: r.id, kind: cur, name: short(r), fig: U.fig(gbp(r)), tone: U.tone(cur), small: true, up: i ? (phone ? 14 : 22) : 6, say: r.name + ', ' + U.fig(gbp(r)) + ', ' + r.about, go: function () { near(r.id); } }; })); }

	/* ---- the card: what is in front, in words. head is always seen; body has the rest ---- */
	var head = el('div', 's-hd'), body = el('div', 's-bd');
	function lits(l) { return el('span', 's-lits', (l || []).map(function (c) { return U.lit(Object.assign({}, c, { size: 'medium' }), c.pct); })); }
	function card(moved) {
		var g = G[cur], r = rec && R[rec], tone = 'i-field i-k ' + U.tone(cur); head.className = 's-hd ' + tone + (r ? ' is-rec' : ''); body.className = 's-bd i-k ' + U.tone(cur) + (r ? ' is-rec' : '') + (full() ? ' is-full' : ''); dress();
		U.empty(head); var keep = K.$('input[type="search"]', body), was = keep && document.activeElement === keep;
		if (r) {
			head.append(el('button', 's-back', U.icon('left'), { type: 'button', 'data-back': '', 'aria-label': 'Back to ' + g.name, go: back }), el('h2', 'nm', r.name), el('b', 'fg', U.fig(gbp(r))), el('span', 'no', r.about), el('span', 'alt', own(r) ? U.fig(own(r)) : '')); U.empty(body); one(r);
		} else {
			var m = on() ? hits(cur) : null; head.append(el('h2', 'nm', g.name), el('b', 'fg', U.fig(m ? add(m) : g.total)), el('span', 'no', m ? m.length + ' of ' + g.rows.length + ' fit' : PART[cur] ? PART[cur].sub + ' \u00b7 ' + PART[cur].shareText + (phone ? ' of it all' : ' of what we own') : count(g.rows.length, g)), lits(m ? [] : g.changes)); if (!m && (g.changes || []).length > 1) head.className += ' is-two'; U.empty(body); kind(g);
			if (was) { var i = K.$('input[type="search"]', body); if (i) { i.focus({ preventScroll: true }); i.setSelectionRange(i.value.length, i.value.length); } }
		}
		if (moved && !K.reduced()) { [head, body].forEach(function (n, i) { Array.prototype.slice.call(n.children, 0, 6).forEach(function (c, j) { K.play(c, [{ opacity: 0.25, transform: 'translate3d(0,' + (moved === 'kind' ? 8 : 10) + 'px,0)' }, { opacity: 1, transform: 'none' }], 300, { delay: i * 30 + j * 20 }); }); }); }
	}
	function dress() { if (!sh) return; var n = sh.node; n.className = n.className.replace(/ ?(s-sh|i-k|k-c\d|k-stone)\b/g, '') + ' s-sh i-k ' + U.tone(cur); }
	/* a set the document has added up keeps its own figure; any other is added here, to the pound */
	function add(l) { var g = G[cur]; if (l.length === g.rows.length) return g.total; if (F.soon && !F.q && !F.who && !F.where && !F.when) { var t = (g.split || []).filter(function (x) { return x.count === l.length; })[0]; if (t) return t.fig; } if (F.who && !F.q && !F.where && !F.soon && !F.when) { var o = facts('Whose').filter(function (x) { return x.label === F.who; })[0]; if (o) return o.fig; } return { amount: Math.round(l.reduce(function (a, r) { return a + worth(r); }, 0)), currency: A.currency }; }
	function facts(t) { var p = PART[cur], l = p && p.lists.filter(function (x) { return x.title === t; })[0]; return l ? l.lines : []; }
	function strip(name, key, l, more1) {
		if (!l.length) return more1 ? el('div', 's-f', el('div', 's-cells', more1)) : null; var sum = l.reduce(function (a, x) { return a + +x.fig.amount; }, 0) || 1;
		return el('div', 's-f', [el('div', 's-cells', l.map(function (x, i) { var y = F[key] === x.id; return el('button', 's-c' + (y ? ' on' : ''), [el('span', 'nm', x.label), el('b', '', U.fig(x.fig)), el('i', 'sh', null, { css: 'transform:scaleX(' + (U.hidden ? 1 : Math.max(0.015, +x.fig.amount / sum)).toFixed(4) + ')' })], { type: 'button', 'aria-pressed': String(y), 'data-f': x.id, go: function () { set(key, x.id); var q = K.$('[data-f="' + x.id + '"]', body); if (q) q.focus({ preventScroll: true }); } }); }).concat(more1 || []))], { role: 'group', 'aria-label': name });
	}
	function kind(g) {
		var id = g.id, l = hits(id), cut = 3, f = full(), who = facts('Whose').map(function (x) { return { id: x.label, label: x.label, fig: x.fig }; }), where = facts('Where').map(function (x) { return { id: x.label === 'UK' ? 'UK' : 'IN', label: x.label, fig: x.fig }; }), split = (g.split || []).length > 1 ? g.split.map(function (t) { return { id: { fixed_term: 'fixed', locked_in: 'locked', liquid: 'liquid', marketable: 'liquid', illiquid: 'locked' }[t.id], label: U.TAGS[t.id][0], fig: t.fig }; }) : [];
		if (f) body.append(finder());
		var only = (g.split && g.split[0] || { id: g.rows[0].tags.liquidity }).id, soon = split.length ? null : el('div', 's-c is-fact', [el('span', 'nm', [U.tagArt(only), U.TAGS[only][0]]), el('span', 'no', SOON[only])]);
		body.append(el('div', 's-facts', [strip('Whose', 'who', who), strip('Where', 'where', where, soon), split.length ? strip('How soon', 'soon', split) : null]));
		if (on()) body.append(el('div', 's-found', [el('span', '', [el('b', '', String(all.filter(fits).length)), ' of ' + all.length + ' records fit']), el('button', 's-x', [U.icon('x', 's'), 'Clear'], { type: 'button', 'data-clear': '', go: clear })]));
		body.append(el('div', 's-list', (f ? l : l.slice(0, cut)).map(function (r) { return row(r); })));
		if (!l.length) body.append(el('p', 's-none', 'Nothing here fits.'));
		if (on()) { var o = order.filter(function (k) { return k !== id && hits(k).length; }); if (o.length) body.append(el('div', 's-else', [el('span', '', l.length ? 'And on' : 'Look on')].concat(o.map(function (k) { return el('button', 's-e i-k ' + U.tone(k), G[k].name + ' \u00b7 ' + hits(k).length, { type: 'button', 'data-else': k, go: function () { go(k); } }); })))); }
		if (!f || !phone) body.append(el('button', 's-all', f ? [U.icon('up', 's'), 'Only the largest'] : [ICO('search'), l.length > cut ? 'Find one of ' + (on() ? l.length : count(g.rows.length, g)) : 'Search and filter'], { type: 'button', 'data-all': '', go: function () { if (phone) sh.to('full'); else { wideAll = !wideAll; card(); var i = K.$('input[type="search"]', body); if (i && wideAll) i.focus({ preventScroll: true }); else if (!wideAll) K.$('[data-all]', body).focus({ preventScroll: true }); } } }));
		if (phone) body.append(more());
	}
	var SOON = { illiquid: 'months to sell', locked_in: 'until 57 or 60', liquid: 'ready today', marketable: 'in a few days', fixed_term: 'on its day' };
	function finder() {
		var i = el('input', '', null, { type: 'search', placeholder: 'Find one of ' + all.length, 'aria-label': 'Find a record by name, bank or owner', autocomplete: 'off' }); i.value = F.q; var m = A.menus.filter(function (x) { return x.id === 'matures'; })[0], s = el('select', '', m.options.map(function (o) { return el('option', '', o.id === 'any' ? 'Any time' : o.title, { value: o.id === 'any' ? '' : o.id }); }), { 'aria-label': m.heading }); s.value = F.when;
		i.addEventListener('input', function () { F.q = i.value.trim(); sift(); }); i.addEventListener('keydown', function (e) { if (e.key === 'Enter') { var b = hits(cur)[0] || big(all.filter(fits))[0]; if (b) near(b.id); } });
		s.addEventListener('change', function () { F.when = s.value; if (F.when && !hits(cur).length) { F.when = ''; set('when', s.value); } else sift(); var q = K.$('select', body); if (q) q.focus({ preventScroll: true }); });
		return el('div', 's-find', [el('label', 's-q', [ICO('search'), i]), el('label', 's-w' + (F.when ? ' on' : ''), [el('span', '', m.label), s, U.icon('down', 's')])]);
	}

	/* ---- one record: what went in and what it grew, its state, whose, its rate, its day ---- */
	function one(r) {
		var c = r.change, t = r.tags, T = U.TAGS[t.liquidity], figs = c ? c.note.filter(function (p) { return p.fig; }).map(function (p) { return p.fig; }) : [], paid = figs[1] || null, verb = r.kind === 'property' ? 'Paid' : 'Put in', out = (r.moved || []).filter(function (m) { return m.way === 'out'; })[0], alone = (r.moved || []).filter(function (m) { return m.way === 'in'; })[0], rest1 = (r.moved || []).some(function (m) { return m.way === 'rest'; }), m = S.maturing.rows.filter(function (x) { return x.id === r.id; })[0], fx = [];
		if (paid) body.append(grew(verb, paid, c)); else if (alone) body.append(el('p', 's-in', [el('b', '', U.fig(alone.fig)), ' put in, and no gain on record yet'])); else if (rest1) body.append(el('p', 's-in', 'What went in is not on record.'));
		if (r.chip) fx.push(['clock', r.chip.text, '', 'warn']); fx.push([U.tagArt(t.liquidity), T[0], r.kind === 'pensions' || r.when ? t.says || T[1] : T[1]]);
		/* the day is said by the tag; what it will pay is said only when it is not what it is worth today */
		if (m && +(m.sub || m.fig).amount !== +gbp(r).amount) fx.push(['calendar', U.fig(m.sub || m.fig), 'is what it pays on the day' + (m.sub ? ' \u00b7 ' + U.fig(m.fig) : '')]);
		if (out) fx.push(['turn', U.fig(out.fig), 'paid out to you so far']); if (r.xirr) fx.push(['sum', r.xirr.text.replace(/^XIRR ?(\u00b7 )?/, 'XIRR ').replace(/ \u00b7 .*$/, '').replace('XIRR Not', 'XIRR not'), r.xirr.method === 'default' ? 'the default, until its pay-ins are on record' : r.xirr.method === 'xirr' ? 'from its own pay-ins' : 'what was paid in is not on record']);
		body.append(el('ul', 's-fx', fx.map(function (q) { return el('li', q[3] || '', [typeof q[0] === 'string' ? U.icon(q[0]) : q[0], el('span', '', [el('b', '', q[1]), q[2] ? el('span', '', q[2]) : null])]); })));
		body.append(el('a', 's-open', ['Open this record', U.icon('right')], { href: '#', 'data-open': '', go: function (e) { e.preventDefault(); U.say('Its own page'); } }));
	}
	/* a length of ground: what was put in, and what grew on it (or what it lost), end to end on one scale from zero */
	function grew(verb, paid, c) { var p = +paid.amount, d = +c.fig.amount, up = c.way === 'up', whole = up ? p + d : p, a = U.hidden ? 0.5 : (up ? p : p - d) / (whole || 1); return el('div', 's-gr' + (up ? '' : ' fell'), [el('div', 'bar', [el('i', 'in', null, { css: 'flex:' + Math.max(0.004, a).toFixed(4) }), el('i', 'up', null, { css: 'flex:' + Math.max(0.004, 1 - a).toFixed(4) })]), el('div', 'say', [el('span', '', [el('span', '', [el('i', 'k1'), verb]), el('b', '', U.fig(paid))]), el('span', '', [el('span', '', [el('i', 'k2'), up ? 'Rose' : 'Fell']), lits([c])])])]); }

	/* ---- the ground, cut open: every layer is an amount, its height on one scale; what left is a bite out of it ---- */
	var LAY = { up: 'g-up', 'in': 'g-in', rest: 'g-rest', out: 'g-out', down: 'g-down' };
	function cut(o) {
		var ids = ['both'].concat(['investments', 'deposits'].filter(function (k) { return G[k] && G[k].trail; })), at = o.at || 'both', lay = null, n = el('div', 's-cut'), can = ids.length > 2;
		function draw() {
			var T = at === 'both' ? A.trail : G[at].trail, s = {}; T.steps.forEach(function (x) { s[x.way] = x; }); if (!s[lay]) lay = s.up ? 'up' : 'in'; U.empty(n);
			if (can) n.append(el('div', 's-seg', ids.map(function (k) { return el('button', '', k === 'both' ? 'Both' : G[k].name, { type: 'button', 'aria-pressed': String(at === k), 'data-seg': k, go: function () { at = k; draw(); K.$('[data-seg="' + k + '"]', n).focus({ preventScroll: true }); } }); }), { role: 'group', 'aria-label': 'Which' }));
			var keep = ['up', 'in', 'rest'].filter(function (k) { return s[k] && +s[k].fig.amount > 0; }), gone = ['out', 'down'].filter(function (k) { return s[k] && +s[k].fig.amount > 0; }), rows = gone.concat(keep), H = 210, tot = keep.reduce(function (a, k) { return a + +s[k].fig.amount; }, 0) || 1, hid = U.hidden;
			var X = 150, dx = 34, dy = 20, y = 46, top = y, kids = [], mid = {}, bite = 0;
			/* what left was cut from the top corner: as much of the face as its amount */
			gone.forEach(function (k) { var side = hid ? 18 : Math.sqrt(X * H * +s[k].fig.amount / tot); mid[k] = [X - bite - side / 2, side]; bite += side + 3; });
			keep.forEach(function (k, i) { var h = hid ? H / keep.length : H * +s[k].fig.amount / tot, c = LAY[k], z = y + h, e1 = i ? 0 : 1, last = i === keep.length - 1; mid[k] = [0, h, y + h / 2];
				var g = sv('g', { 'class': 'lay ' + c + (lay === k ? ' on' : ''), 'data-l': k }, [P('fa', 'M0 ' + y + 'H' + X + 'V' + z + (last ? 'L' + X * 0.8 + ' ' + (z + 10) + 'L' + X * 0.46 + ' ' + (z + 5) + 'L' + X * 0.2 + ' ' + (z + 12) + 'L0 ' + (z + 2) : 'H0') + 'z'), P('si', 'M' + X + ' ' + y + 'l' + dx + ' ' + -dy + 'V' + (z - dy) + 'L' + X + ' ' + z + 'z')]); if (e1) g.appendChild(P('to', 'M0 ' + y + 'l' + dx + ' ' + -dy + 'h' + X + 'L' + X + ' ' + y + 'z'));
				if (h > 30) { g.appendChild(P('f1', 'M0 ' + y + 'H' + X * 0.44 + 'L' + X * 0.3 + ' ' + (y + h * 0.62) + 'L0 ' + (y + h * 0.86) + 'z')); g.appendChild(P('f2', 'M' + X + ' ' + z + 'V' + (y + h * 0.42) + 'L' + X * 0.6 + ' ' + (y + h * 0.56) + 'L' + X * 0.72 + ' ' + z + 'z')); } kids.push(g); y = z; });
			var x1 = X; gone.forEach(function (k) { var a = mid[k][1]; kids.push(sv('g', { 'class': 'lay ' + LAY[k] + (lay === k ? ' on' : ''), 'data-l': k }, [P('ho', 'M' + (x1 - a) + ' ' + top + 'h' + a + 'v' + a + 'h' + -a + 'z'), P('gh', 'M' + (x1 - a) + ' ' + (top - 44) + 'h' + a + 'v' + a + 'h' + -a + 'z')])); mid[k][2] = top - 44 + a / 2; x1 -= a + 3; });
			var pic = sv('svg', { 'class': 's-pic', viewBox: '-2 -2 ' + (X + dx + 6) + ' ' + (H + 64), 'aria-hidden': 'true' }, kids), list = el('div', 's-cl');
			function rec1(k) { return all.filter(function (r) { return (at === 'both' || r.kind === at) && (r.moved || []).some(function (m) { return m.way === k; }); }).map(function (r) { return { r: r, f: r.moved.filter(function (m) { return m.way === k; })[0].fig }; }).sort(function (a, b) { return +b.f.amount - +a.f.amount; }); }
			function rowOf(x) { return row(x.r, U.fig(x.f), function () { if (U.open()) U.shut(); near(x.r.id); }); }
			var btn = el('div', 's-rows', rows.map(function (k) { var x = s[k]; return el('button', 's-l ' + LAY[k], [el('i', 'sw'), el('span', 'nm', x.name), x.change ? U.lit(Object.assign({}, x.change, { size: 'medium', note: null }), x.change.pct).firstChild : el('b', '', U.fig(x.fig)), el('span', 'no', U.note(x.note))], { type: 'button', 'aria-pressed': String(lay === k), 'data-layer': k, go: function () { lay = k; paint(); } }); }).concat(el('p', 's-now', [el('span', '', 'Now'), el('b', '', U.fig(s.now.fig))])));
			function paint() { K.$$('.lay', pic).forEach(function (g) { g.classList.toggle('on', g.dataset.l === lay); }); K.$$('.s-l', btn).forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.layer === lay)); }); U.empty(list); var l = rec1(lay); list.append(el('h3', '', o.all ? s[lay].name + ' \u00b7 ' + l.length + (l.length === 1 ? ' record' : ' records') : s[lay].name)); if (s[lay].change) list.append(el('p', 'no', U.note(s[lay].change.note))); if (o.all) list.append(el('div', '', l.map(rowOf))); else list.append(U.more(l.length === 1 ? 'See the record' : 'See the ' + l.length + ' records', function () { U.sheet(s[lay].name, l.map(rowOf), { big: U.fig(s[lay].fig), sub: U.note(s[lay].note) }); })); }
			n.append(el('div', 's-cg', [pic, btn, list])); paint();
		}
		draw(); return n;
	}
	function cutSheet() { U.sheet('How it got here', cut({ all: true, at: G[cur].trail ? cur : 'both' }), { sub: A.trail.aside }); }

	/* ---- needs a look, what matures next, how each XIRR is worked out ---- */
	function lookRow(l) { return el('button', 'r-row s-lk', [el('span', 'ic', U.icon(l.icon === 'calendar' ? 'calendar' : 'clock')), el('span', 'nm', l.title), U.icon('right'), el('span', 'no', l.note)], { type: 'button', 'data-look': l.id, go: function () { if (U.open()) U.shut(); if (l.to.record) near(l.to.record); else { go(l.to.kind); if (phone && tall === 'low') sh.to('half'); if (!phone && K.scroller) K.scroller.scrollTo({ top: 0, behavior: K.reduced() ? 'auto' : 'smooth' }); } } }); }
	function leaf(m) { var d = m.note.split(' \u00b7 ')[0].split(' '), r = R[m.id], y = m.under || (r && r.when || '').slice(0, 4); return el('button', 's-m', [el('span', 's-lf i-k ' + U.tone('deposits'), [el('span', 'mo', d[2]), el('b', '', d[1]), el('span', 'yr', y)], { 'aria-hidden': 'true' }), el('span', 'nm', m.title), el('span', 'am', U.fig(m.sub || m.fig)), el('span', 'no', m.note.split(' \u00b7 ')[1]), el('span', 'al', m.sub ? U.fig(m.fig) : '')], { type: 'button', 'data-mat': m.id, 'aria-label': m.title + ', ' + m.note.split(' \u00b7 ').slice(0, 2).join(', ') + ', ' + y + ', ' + U.plain(U.fig(m.sub || m.fig)), go: function () { if (U.open()) U.shut(); if (r) near(m.id); } }); }
	/* the whole sum, taken apart three ways: each kind in both currencies, each person, each country */
	function sums() {
		function part(title, rows) { return [el('h3', 's-gh', title)].concat(rows); }
		function row(name, f, note) { return el('div', 'r-row', [el('span', 'nm', name), el('span', 'am', U.fig(f)), el('span', 'no', note)]); }
		U.sheet('What we own', [].concat(part('By kind', S.chart.switches[0].parts.map(function (p) { return row(p.label, p.fig, [p.shareText, p.sub, p.alt ? U.fig(p.alt) : ''].filter(Boolean).join(' \u00b7 ')); })), part('Whose', S.whose.members.map(function (p) { return row(p.label, p.fig, p.note); })), part('Where', S.whose.places.map(function (p) { return row(p.label, p.fig, p.note); }))), { big: U.fig(S.hero.total), sub: S.hero.aside });
	}
	$('cur').hidden = !kinds.length; $('cur').addEventListener('click', sums); $('cur').appendChild(U.icon('right', 's'));
	function allDue() { U.sheet('Maturing next', S.maturing.rows.map(leaf).concat(el('p', 's-note', S.maturing.foot)), { sub: S.maturing.rows.length + ' deposits, the soonest first' }); }
	function rates() { var M = S.methods; U.sheet(M.title, M.rows.map(function (r) { return el('div', 'r-row s-xr', [el('span', 'nm', r.label), el('span', 'am', r.count), el('span', 'no', r.note)]); }).concat(el('p', 's-note', M.foot)), { sub: M.aside }); }
	function looks() { U.sheet('Needs a look', S.look.map(lookRow), {}); }
	/* on a phone: the rest of the page, each a press away */
	function more() {
		var M = S.maturing.rows, L = S.look, r = function (ic, t, note, go1, k) { return el('button', 'r-row s-lk', [el('span', 'ic', ic === 'rise' ? ICO('rise') : U.icon(ic)), el('span', 'nm', t), U.icon('right'), el('span', 'no', note)], { type: 'button', 'data-more': k, go: go1 }); };
		return el('div', 's-more', [el('h3', '', 'All that we own'), L.length ? r('clock', 'Needs a look \u00b7 ' + L.length, L[0].title + (L.length > 1 ? ' and ' + (L.length - 1) + ' more' : ''), looks, 'look') : null, M.length ? r('calendar', 'Maturing next', M[0].note.split(' \u00b7 ')[0] + ', ' + U.fig(M[0].sub || M[0].fig), allDue, 'due') : null, A.trail ? r('rise', 'How it got here', 'investments and deposits, put in and grown', cutSheet, 'cut') : null, r('sum', S.methods.title, S.methods.aside, rates, 'xirr'), el('p', 's-note', S.hero.line + '. ' + K.all.home.foot)]);
	}
	/* on a laptop: three cards under the picture */
	function under() {
		var b = U.empty($('under')), M = S.maturing.rows; $('end').textContent = ''; if (phone) return; var card1 = function (cls, t, side, kids) { return el('section', 'mp-card s-u ' + cls, [el('div', 'u-head', [el('h2', 'mp-hl', t), side])].concat(kids)); };
		if (A.trail) b.append(card1('s-trail', 'How ' + U.fig(A.trail.steps[A.trail.steps.length - 1].fig) + ' got here', el('span', 'far', 'investments and deposits, ' + A.trail.aside), [cut({})]));
		b.append(el('div', 's-side', [card1('s-look', 'Needs a look', null, S.look.length ? S.look.map(lookRow) : [el('p', 's-note', 'Nothing today.')]), M.length ? card1('s-due', 'Maturing next', el('button', 'u-link s-lb', ['All ' + M.length, U.icon('right', 's')], { type: 'button', 'data-due': '', go: allDue }), M.slice(0, 2).map(leaf)) : null, el('button', 's-rate', [U.icon('sum'), el('span', '', [el('b', '', S.methods.title), el('span', '', S.methods.aside)]), U.icon('right')], { type: 'button', 'data-xirr': '', go: rates })]));
		U.put($('end'), S.hero.line + '. ' + K.all.home.foot);
	}

	/* ---- the page ---- */
	var stage = $('stage'), box = null;
	/* on a phone the picture is as tall as the screen under its clock; when the sheet comes up the page's own heading goes, so that the island keeps its room */
	var at0 = 0, view = 0;
	function covers() { if (!phone) return { top: topH(), right: (box ? box.offsetWidth : 0) + 24, bottom: 84, left: 0 }; var up = tall === 'low' ? K.scroller ? Math.min(K.scroller.scrollTop, at0) : 0 : at0, y = at0 - up; return { top: topH(), right: 0, bottom: Math.max(0, y + stage.offsetHeight - (view - (sh ? sh.cover() : 0))), left: 0 }; }
	function topH() { var t = $('top').offsetHeight; return stage.classList.contains('tuck') ? K.$('.s-sum').offsetTop + K.$('.s-sum').offsetHeight + 2 : phone ? t + 2 : t - 8; }
	function pad(ms) { var c = covers(); w.pad(c, ms); stage.classList.toggle('is-full', !!phone && tall === 'full'); stage.classList.toggle('is-near', !!phone && !!rec); if (!phone || tall !== 'full') stage.style.setProperty('--mid', ((c.top + stage.clientHeight - c.bottom) / 2 - 22).toFixed(0) + 'px'); stage.style.setProperty('--side', c.right + 'px'); stage.style.setProperty('--veil', (phone ? c.top + (rec ? 32 : 6) : 176) + 'px'); if (sh && phone) sh.node.style.setProperty('--hd', sh.head.parentNode.offsetHeight + 18 + 'px'); }
	function size() { phone = !Sheet.wide(); var s = K.scroller; if (phone && s) { var b = s.getBoundingClientRect(); at0 = Math.round(stage.getBoundingClientRect().top - b.top + s.scrollTop); view = s.clientHeight; stage.style.height = Math.max(520, view) + 'px'; stage.style.marginBottom = '0px'; /* the page ends where the picture does: what a screen keeps free for its tab bar is under the sheet here */ stage.style.marginBottom = Math.min(0, at0 + stage.offsetHeight - s.scrollHeight) + 'px'; } else stage.style.height = stage.style.marginBottom = ''; }
	function lift(h) { if (!phone || !K.scroller) return; var y = h === 'low' ? 0 : at0; if (Math.abs(K.scroller.scrollTop - y) > 1) K.scroller.scrollTo({ top: y, behavior: K.reduced() ? 'auto' : 'smooth' }); }
	function stand() {
		if (sh) sh.free(); if (box) box.remove(); box = null; if (!phone) { box = el('div', 's-card'); stage.appendChild(box); } tall = phone ? 'low' : 'half';
		sh = Sheet.stand({ into: phone ? stage : box, head: head, body: body, heights: ['low', 'half', 'full'], at: tall, label: 'What is in front', onswipe: step, onheight: function (h) { var f = full(); tall = h; stage.classList.toggle('tuck', phone && h !== 'low'); if (f !== full()) card(); if (h !== 'full') { lift(h); labels(); } pad(420); } });
	}
	function heading() { U.above(phone ? 'var(--u-sky-a)' : ''); }
	function draw() { heading(); U.put($('sum'), U.fig(S.hero.total)); U.put($('alt'), U.fig(S.hero.alt)); reach(); U.put($('key'), U.hidden ? 'All one size while amounts are hidden' : 'A thing\u2019s size is its amount'); under(); card(); }
	function make() {
		w = U.world({ host: $('world'), kinds: kinds, stones: [] }); lab = U.labels(eyes(), [], { lead: function () { return '#big'; }, solid: function () { return bulk && !rec ? [bulk] : []; }, box: function () { var c = covers(); return [8, c.top, $('world').clientWidth - c.right - 8, $('world').clientHeight - c.bottom - 6]; }, avoid: function () { var m = parseFloat(stage.style.getPropertyValue('--mid')) || 0, W = $('world').clientWidth - covers().right; var b = bulk && !rec ? [[bulk.l, bulk.t, bulk.r - bulk.l, (bulk.b - bulk.t) * 0.72]] : []; return [[0, m, 56, 44], [W - 56, m, 56, 44]].concat(b); } });
		w.on('front', follow); w.on('level', function (l) { if (!l) { labels(); if (rec) show(cur, null); } else follow(); }); w.on('thing', follow); w.on('settle', function () { follow(); rest(); });
		w.on('pick', function (p) { hit = true; if (p && p.record && R[p.record]) { if (p.record !== rec) near(p.record); } else if (p && p.kind && p.kind !== cur) go(p.kind); else if (rec) back(); });
	}
	/* its first line opens it: from low the kit does that, from half it goes on to the whole list */
	head.addEventListener('click', function (e) { if (phone && tall === 'half' && !rec && !e.target.closest('button,a')) sh.to('full'); });
	/* a press on the sky, on nothing at all, comes away from a thing */
	var hit = false, dn = null; stage.addEventListener('pointerdown', function (e) { hit = false; dn = $('world').contains(e.target) && !e.target.closest('button') ? [e.clientX, e.clientY] : null; }, true); stage.addEventListener('pointerup', function (e) { if (dn && !hit && rec && Math.hypot(e.clientX - dn[0], e.clientY - dn[1]) < 8) back(); dn = null; });
	function start(fly) {
		size(); if (!order.length) { stage.classList.add('is-none'); heading(); $('sum').textContent = U.fig({ amount: 0, currency: A.currency }); if (!K.$('.u-none', stage)) stage.appendChild(U.none()); return; } if (!pick) { pick = U.picker({ kinds: kinds, label: 'The five kinds', most: phone ? 50 : 56, go: function (k) { if (rec && k === cur) back(); else if (phone && k === cur) sh.to(tall === 'low' ? 'half' : 'low'); else go(k); } }); $('pick').appendChild(pick); }
		make(); pick.set(cur); card(); stand(); draw(); turns(); pad(0); w.go(cur, { ms: 0 });
		var id = rec; function in1() { if (in1.done) return; in1.done = true; w.near(id ? { kind: cur, record: id } : cur); labels(); if (phone && id) sh.to('half'); }
		w.on('ready', in1); setTimeout(in1, 1200); arrive();
	}
	function arrive() { if (K.reduced()) return; K.$$('.tab', pick).forEach(function (t, i) { K.play(t, [{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }], 420, { delay: 60 + i * 45, easing: K.ease.spring }); }); K.$$('.s-r').forEach(function (t, i) { K.play(t, [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], 320, { delay: 40 + i * 45 }); }); if (box) K.play(box, [{ opacity: 0, transform: 'translateX(28px)' }, { opacity: 1, transform: 'none' }], 460, { delay: 120, easing: K.ease.sheet }); }
	function read() { var k = U.arg('kind'), r = U.arg('rec'); cur = G[k] && order.indexOf(k) >= 0 ? k : order[0]; rec = null; if (r && R[r]) { rec = r; cur = R[r].kind; } }
	if (K.scroller) K.scroller.addEventListener('scrollend', function () { if (phone && w && tall === 'low') pad(200); });
	/* Esc on the picture steps back here as it does everywhere else on the page: from the thing to its island, and no further, for a ring with no names is no place to be left */
	document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !U.open() && w && ((rec && phone) || (!rec && $('world').contains(e.target)))) { e.preventDefault(); e.stopPropagation(); esc(); } }, true);
	function esc() { if (rec) back(); else if (phone && tall !== 'low') sh.to(tall === 'full' ? 'half' : 'low'); else if (wideAll) { wideAll = false; card(); } else if (on()) clear(); }
	document.addEventListener('keydown', function (e) { if (e.defaultPrevented || U.open()) return; if (e.key === 'Escape') esc(); });
	read(); start();
	U.eye(function () { if (!w) return; kinds = U.kinds(); w.free(); U.empty($('world')); if (lab) lab.free(); var k = cur, r = rec; make(); pick.draw(kinds); pick.set(k); draw(); pad(0); w.go(k, { ms: 0 }); w.near(r ? { kind: k, record: r } : k); labels(); if (on()) sift(); });
	K.onPlay(function () { F = { q: '', who: '', where: '', soon: '', when: '' }; read(); wideAll = false; if (w) w.free(); U.empty($('world')); if (lab) lab.free(); lab = null; start(); });
	var W0 = innerWidth, T0 = 0; addEventListener('resize', function () { clearTimeout(T0); T0 = setTimeout(function () { if (!w) return; var was = phone; size(); if (was !== phone) { card(); stand(); draw(); turns(); } W0 = innerWidth; w.fit(); pad(0); lab.size(); }, 80); });
	window.S3 = { get w() { return w; }, near: near, back: back, step: step, to: function (h) { sh.to(h); } };
})();
