/* MA-502, option 2a, Ask the picture: Debts. While he searches every loan's island stands in the sky at once, kind by kind, each on a chain to the place in the paper where it ends. The ones
   that fit rise on their chains and are named, and their sheets of paper brighten; the rest sink back to the ridge.
   The page itself (../MA-496/1d) is not changed: it is asked through window.Debts and D. Its own sky shows a few islands round the one in front and cannot raise several, or dim some (no hook), so
   these stand in a layer of their own while its sky is away. */
(function () {
	'use strict';
	if (K.page !== 'debts' || !window.Debts || !window.Ask) return;
	var el = D.el, root = document.documentElement, rec = D.rec, TR = D.trial, all = K.data.debts, R = K.data;
	var stage = K.$('[data-host="stage"]'), pic = K.$('[data-host="pic"]'), tot = K.$('[data-host="tot"]'), NAME = { Mortgage: 'Mortgage', 'Home loan': 'Home loans', 'Car loan': 'Car loans', 'Personal loan': 'Personal loans', 'Buy now, pay later': 'Buy now, pay later', Card: 'Cards' };
	var SAY = {
		Mortgage: { words: ['mortgages home house loan'], own: ['mortgages home house loan'] }, 'Home loan': { words: ['house flat flats property emi'], own: ['loans house flat flats property'] }, 'Car loan': { words: ['cars auto vehicle finance'], own: ['loans cars vehicle'] },
		'Personal loan': { words: ['loan personal'], own: ['loans'] }, 'Buy now, pay later': { words: ['bnpl instalments plan phone'], own: ['bnpl instalments'] }, Card: { words: ['credit card cards'], own: ['credit cards'] }
	}, MON = 'january february march april may june july august september october november december'.split(' ');
	root.classList.toggle('q-calm', K.reduced());

	/* the same households the page itself makes for #few, #many and #none, so that both speak of the same records (no hook: it keeps the list it made to itself) */
	if (TR) (function () {
		var some = all.filter(function (d) { return d.last_month_owed; }), use = TR === 'few' ? some.filter(function (d) { return d.id === 'home_loan_2' || d.id === 'car'; }) : TR === 'none' ? [] : some.slice(), i, c;
		if (TR === 'many') for (i = 0; use.length < 24; i++) { c = JSON.parse(JSON.stringify(some[1 + i % 8])); c.id += '_x' + i; c.name = c.name.replace(/\)$/, ' ' + (i + 2) + ')').replace(/([^)\d])$/, '$1 ' + (i + 2)); use.push(c); } all = use.concat(TR === 'many' ? K.data.debts.slice(-1) : []);
	})();
	function when(d) { return d.last_month_owed ? D.end(d) : null; }
	function who(d) { return d.note.split(' \u00b7 ')[0]; }
	function half(d, m) { return !TR && (R.member_debts && R.member_debts[m] || []).some(function (q) { return q.label === d.name + ' (half)'; }); }
	function facts(d) {
		var f = [{ words: [who(d), d.country, d.country === 'UK' ? 'britain british pounds gbp' : 'indian rupees inr'] }], m = when(d), t = m ? D.sayMonth(m) : '', y, n = /ends (\w{3} \d{4})/.exec(d.note);
		if (m) { y = t.split(' '); f.push({ words: [y[1], MON.filter(function (x) { return x.slice(0, 3) === y[0].toLowerCase(); })[0], 'ends ending free paid off payoff'], why: (/to be paid off/.test(d.note) ? 'Planned payoff ' : 'Ends ') + t }); if (n && n[1] !== t && !TR) f.push({ words: [n[1]], why: 'Its note says ' + n[1] }); }
		Object.keys(R.member_debts || {}).forEach(function (p) { if (half(d, p)) f.push({ words: [p], why: 'Half is ' + p + '\u2019s' }); }); if (/paid in full/.test(d.note)) f.push({ words: ['clear paid in full nothing owed'], why: 'Clear today' }); return f;
	}
	/* kind by kind, the kind whose first loan ends soonest first; within a kind the same. An island never changes its place while he types */
	var kinds = [], BY = {}, byId = {}; all.slice().sort(function (a, b) { return (when(a) || 1e9) - (when(b) || 1e9) || a.in_pounds.n - b.in_pounds.n; }).forEach(function (d) { byId[d.id] = d; if (!BY[d.kind]) { BY[d.kind] = []; kinds.push(d.kind); } BY[d.kind].push(d); });
	var row = kinds.reduce(function (a, k) { return a.concat(BY[k]); }, []);
	function noun(k, n) { return k === 'Card' ? (n === 1 ? 'card' : 'cards') : k === 'Buy now, pay later' ? (n === 1 ? 'plan' : 'plans') : n === 1 ? 'loan' : 'loans'; }
	function total(l) { return l.reduce(function (s, d) { return s + (d.n == null ? d.in_pounds.n : d.n); }, 0); }
	/* an island at the sizes this page draws anyway, so that none is ever waited for: 46 in a row, and the sky's own size for anything larger */
	function tile(d, px) { return Isle.picture(D.what(d), d.tone, !px || px < 60 ? 46 : matchMedia('(max-width: 759px)').matches ? 96 : 140); }
	var recs = row.map(function (d) { return { id: d.id, type: d.kind, tag: d.name.indexOf(d.kind) === 0 || /card/i.test(d.name) ? null : d.kind, name: d.name, who: who(d) + ' \u00b7 ' + d.country, fig: d.in_pounds.say, n: d.in_pounds.n, facts: facts(d), tile: function (px) { return tile(d, px); } }; });
	var types = kinds.map(function (k) { var l = BY[k], big = l.slice().sort(function (a, b) { return b.in_pounds.n - a.in_pounds.n; })[0], s = SAY[k] || { words: [], own: [] }; return { id: k, name: NAME[k] || k, count: l.length, noun: noun(k, l.length), fig: K.pounds(total(l)), n: total(l), words: s.words, own: s.own, tile: function (px) { return tile(big, px); } }; });

	/* what they come to, in the page's own figures: its total, a member's part, or the figures of the debts themselves added up */
	function sum(a) {
		var l = a.recs, one; if (!l.length) return null; if (l.length === recs.length) return TR ? K.pounds(total(recs)) : R.total.say; if (TR) return K.pounds(total(l));
		one = (R.by_member || []).filter(function (q) { var own = (R.member_debts[q.who] || []).map(function (x) { return x.label; }), n = l.filter(function (r) { return r.type !== 'Card'; }); return !q.total && own.length && own.length === n.length && n.every(function (r) { return own.indexOf(r.name) >= 0 || own.indexOf(r.name + ' (half)') >= 0; }); })[0]; if (one) return one.owes.say;
		if (l.some(function (r) { return (r.why || '').indexOf('Half is') >= 0; })) return null; return K.pounds(total(l));
	}

	/* ================= every island at once ================= */
	var up = null, now = null, aim = null, room = null, was = null, shift = 0;
	function wide() { return !ask.phone; }
	function build() {
		if (up) up.free(); var box = el('div', 'q-sky'), cv = el('canvas', 'q-ch'), x = cv.getContext('2d'), I = {}, raf = 0, W = pic.clientWidth, H = pic.clientHeight, dpr = Math.min(2, devicePixelRatio || 1), lab = null, PX = wide() ? 140 : 96, line = [], me; pic.appendChild(box); box.appendChild(cv); cv.width = W * dpr; cv.height = H * dpr;
		/* the card has a raft of its own in the sea on a laptop; a phone's window does not reach so far down, so it comes up with the rest */
		var list = row.filter(function (d) { return d.kind !== 'Card' || !wide(); });
		list.forEach(function (d) { /* a press on an island is a press on what it stands for: before he types, on a phone, its kind, whose plate and islands make one place to press */
			var b = el('span', 'q-isle', Isle.picture(D.what(d), d.tone, PX), { 'aria-hidden': 'true', 'data-isle': d.id, go: function () { if (wide() || (now && now.typed)) ask.choose(d.id); else ask.pick(d.kind); } }); b.style.width = b.style.height = PX + 'px'; box.appendChild(b); I[d.id] = { d: d, n: b, x: 0, y: 0, s: 0.3, o: 0, c: 0, t: null, ink: '', foot: d.kind === 'Card' ? null : Debts.ridge.foot(d.id) }; });
		var probe = el('i'); probe.hidden = true; rec.appendChild(probe); list.forEach(function (d) { probe.style.color = d.tone ? D.paint(d.tone, D.nth[d.id]) : 'var(--mp-ink)'; I[d.id].ink = getComputedStyle(probe).color; }); probe.remove();
		(function () { var r = Debts.ridge, m0 = Debts.at.m, i, last = Math.max.apply(null, row.map(function (d) { return when(d) || 0; })); for (i = m0; i <= last; i += Math.max(1, Math.floor((last - m0) / 60))) line.push([r.x(i), r.y(i)]); line.push([W, r.ground ? r.ground.y : H * 0.8]); })();
		function ground(px) { var i; for (i = 1; i < line.length; i++) if (px <= line[i][0]) { var a = line[i - 1], b = line[i], f = (px - a[0]) / Math.max(1, b[0] - a[0]); return a[1] + (b[1] - a[1]) * Math.max(0, f); } return line[line.length - 1][1]; }
		/* a chain of links along a slack line: one flat, one on its edge */
		function chain(q) { if (!q.foot || q.o < 0.02) return; var x0 = q.x, y0 = q.y + PX * q.s * 0.36, x1 = q.foot.x, y1 = q.foot.y - 2, far = Math.hypot(x1 - x0, y1 - y0), sag = Math.min(46, far * 0.16) * (1 - 0.5 * q.c), n = Math.max(2, Math.round(far / (q.c > 0.5 ? 9 : 7))), i, t, px = x0, py = y0; x.globalAlpha = q.o * (0.34 + 0.66 * q.c); x.strokeStyle = q.ink; x.lineWidth = 1.2 + 1.2 * q.c; for (i = 1; i <= n; i++) { t = i / n; var nx = x0 + (x1 - x0) * t, ny = y0 + (y1 - y0) * t + sag * 4 * t * (1 - t), a = Math.atan2(ny - py, nx - px), l = Math.hypot(nx - px, ny - py) * 0.62; x.beginPath(); if (i % 2) x.ellipse((px + nx) / 2, (py + ny) / 2, l, 1.6 + 1.7 * q.c, a, 0, 7); else { x.moveTo((px + nx) / 2 - Math.cos(a) * l, (py + ny) / 2 - Math.sin(a) * l); x.lineTo((px + nx) / 2 + Math.cos(a) * l, (py + ny) / 2 + Math.sin(a) * l); } x.stroke(); px = nx; py = ny; } }
		function paint() { x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, W, H); Object.keys(I).forEach(function (id) { var q = I[id]; chain(q); q.n.style.transform = 'translate3d(' + (q.x - PX / 2).toFixed(1) + 'px,' + (q.y - PX / 2).toFixed(1) + 'px,0) scale(' + q.s.toFixed(3) + ')'; q.n.style.opacity = q.o.toFixed(3); }); }
		/* one movement for all of them: from wherever they are to where this answer has them; a new letter takes over from there */
		function to(ms) { cancelAnimationFrame(raf); var T = K.reduced() ? 0 : ms, t0 = performance.now(), from = {}; Object.keys(I).forEach(function (id) { var q = I[id]; from[id] = { x: q.x, y: q.y, s: q.s, o: q.o, c: q.c }; }); (function tick(t) { var p = T ? Math.min(1, Math.max(0, (t || t0) - t0) / T) : 1; Object.keys(I).forEach(function (id) { var q = I[id], a = from[id], b = q.t; if (!b) return; var e = 1 - Math.pow(1 - p, 3), y = b.c && T ? 1 + 1.9 * Math.pow(p - 1, 3) + 0.9 * Math.pow(p - 1, 2) : e; q.x = a.x + (b.x - a.x) * e; q.y = a.y + (b.y - a.y) * y; q.s = a.s + (b.s - a.s) * e; q.o = a.o + (b.o - a.o) * e; q.c = a.c + (b.c - a.c) * e; }); paint(); if (p < 1) raf = requestAnimationFrame(tick); })(); }
		/* where each stands for this answer */
		function set(a, first) {
			var typed = a.typed || a.into, hit = {}, n = 0; a.recs.forEach(function (r) { hit[r.id] = 1; n++; }); if (typed && n === recs.length) typed = false;
			/* too many to stand side by side: those of a kind stand together, one before the other, and only the ones that fit come out of the pack */
			var L = wide() ? 22 : 6, Z = wide() ? W - (W < 1000 ? 350 : 410) : W - 6, pack = list.length > (Z - L) / 52, some = list.filter(function (d) { return hit[d.id]; }).length, apart = typed && some <= (Z - L) / 74, slots = [];
			if (!pack) list.forEach(function (d) { slots.push({ l: [d], on: !typed || !!hit[d.id] }); });
			else kinds.forEach(function (k) { var own = list.filter(function (d) { return d.kind === k; }), yes = own.filter(function (d) { return !typed || hit[d.id]; }), no = own.filter(function (d) { return typed && !hit[d.id]; }); if (apart) yes.forEach(function (d) { slots.push({ l: [d], on: true }); }); else if (yes.length) slots.push({ l: yes, on: true }); if (no.length) slots.push({ l: no, on: false }); });
			var big = !typed || !n ? 1 : n <= 3 ? 2.6 : n <= 5 ? 2.1 : 1.3, all1 = slots.reduce(function (q, v) { return q + (v.on ? big : 0.62); }, 0), at = L, th = wide() ? tot.offsetHeight : shift + 44, small = !wide() && (room || 178) < 130, cap = wide() ? 138 : small ? 54 : 70, low = wide() ? 60 : 38;
			slots.forEach(function (v) {
				var sl = (Z - L) * (v.on ? big : 0.62) / all1, cx = at + sl / 2, on = v.on, z = on ? Math.min(typed ? cap : wide() ? 104 : small ? 54 : 66, sl * 1.1) : Math.min(low, sl * 1.2), top = th + (wide() ? 66 : typed ? 52 : 50), g = ground(cx), y = on ? top + (typed ? 0 : 8) + z / 2 : Math.min(g - z * 0.42 - 12, wide() ? th + 330 : shift + 44 + 112); at += sl; y = Math.min(y, g - z * 0.4);
				v.l.forEach(function (d, j) { var q = I[d.id], m = v.l.length, side = Math.min(j, 2) * z * 0.2; q.t = { x: cx + (m > 1 ? side - Math.min(m - 1, 2) * z * 0.1 : 0), y: y - Math.min(j, 2) * z * 0.07, s: z * (1 - 0.13 * Math.min(j, 2)) / PX, o: j > 2 ? 0 : on ? 1 : 0.42, c: on && typed ? 1 : 0, z: z, j: j }; q.n.style.zIndex = 5 - Math.min(j, 4); if (first) { q.x = q.t.x; q.y = q.t.y + 26; q.s = q.t.s * 0.8; } q.n.classList.toggle('dim', !on); });
			});
			to(first ? 420 : 340); K.$$('.rz-sheet', pic).forEach(function (s) { var h = typed && hit[s.dataset.sheet]; s.classList.toggle('q-up', !!h); s.classList.toggle('q-dn', !!typed && !h); }); var raft = K.$('.d-raft', pic); if (raft) { var c = row.filter(function (d) { return d.kind === 'Card'; })[0]; raft.classList.toggle('q-up', !!(typed && c && hit[c.id])); raft.classList.toggle('q-dn', !!(typed && c && !hit[c.id])); }
			names(a, typed, hit, n);
		}
		function names(a, typed, hit, n) {
			if (!lab) { lab = D.labels(pic, [], { pad: 6, avoid: function () { return Object.keys(I).filter(function (id) { return I[id].t && I[id].t.o > 0.5 && !I[id].t.j; }).map(function (id) { var t = I[id].t, r = t.z * 0.34; return { l: t.x - r, r: t.x + r, t: t.y - r, b: t.y + r * 0.8 }; }).concat(wide() ? [{ l: W - (W < 1000 ? 336 : 380), t: 0, r: W, b: H }] : [{ l: 0, t: 0, r: W, b: shift + 40 }, { l: 0, t: shift + 46 + (room || 178), r: W, b: H + 900 }]); } }); lab.box.classList.add('q-labs'); }
			var had = {}, most = wide() ? 5 : 3, l; K.$$('.p-plate:not(.off)', lab.box).forEach(function (p) { had[p.textContent] = 1; });
			function spot(id) { var t = I[id].t; return { x: t.x, y: t.y, r: t.z * (wide() ? 0.42 : 0.36) }; }
			/* one plate for each kind before he types, or while more fit than there is room to name; then one for each that fits. On a phone they stand by turns over and under the islands */
			if (!typed || n > most) l = kinds.filter(function (k) { return a.by[k] && (wide() ? k !== 'Card' : true); }).map(function (k) {
				var own = BY[k].filter(function (d) { return I[d.id] && (!typed || hit[d.id]); }); if (!own.length) return null; var s = spot(own[0].id), e = spot(own[own.length - 1].id), f = own[0], word = k === 'Buy now, pay later' ? 'Pay later' : NAME[k] || k, c = own.length + (typed && own.length < BY[k].length ? ' of ' + BY[k].length : '');
				return { id: 'k' + k, text: wide() ? word : word.split(' loans').join('') + ' ' + c, sub: wide() ? c + ' ' + noun(k, c.indexOf('of') > 0 ? BY[k].length : own.length) : null, x: (s.x + e.x) / 2, y: Math.min(s.y, e.y), r: s.r, tone: f.tone, nth: 0, label: (NAME[k] || k) + ', ' + own.length, go: function () { ask.pick(k); } };
			}).filter(Boolean).slice(0, 5);
			else { l = a.recs.filter(function (r) { return I[r.id]; }).map(function (r) { var s = spot(r.id), d = byId[r.id], y = (r.why || '').match(/(?:Ends|payoff|says) (\w{3} \d{4})/); return { id: r.id, text: D.short(d), sub: y ? (wide() ? y[1] + ' \u00b7 ' + d.in_pounds.say : y[1]) : d.in_pounds.say, x: s.x, y: s.y, r: s.r, tone: aim && aim.id === r.id ? d.tone : null, nth: D.nth[d.id], label: d.name + ', ' + d.in_pounds.say, go: function () { ask.choose(r.id); } }; }).sort(function (p, q) { return p.x - q.x; }); }
			l.forEach(function (p, i) { p.side = (wide() && W >= 1000) || (typed && n <= most) || i % 2 ? 'up' : 'down'; });
			lab.put(l.filter(Boolean)); if (!K.reduced()) K.$$('.p-plate:not(.off)', lab.box).forEach(function (p, i) { if (!had[p.textContent]) K.play(p, [{ opacity: 0, translate: '0 10px' }, { opacity: 1, translate: '0 0' }], 260, { delay: 60 + i * 30 }); });
		}
		me = { set: set, I: I, box: box, free: function () { cancelAnimationFrame(raf); box.remove(); if (lab) lab.free(); K.$$('.rz-sheet, .d-raft', pic).forEach(function (s) { s.classList.remove('q-up', 'q-dn'); }); if (up === me) up = null; } }; return (up = me);
	}
	/* on a phone the window is small: the range comes up under the islands, by a move of the whole picture */
	function frame() { if (wide()) { shift = 0; stage.style.setProperty('--q-py', '0px'); return; } var top = parseFloat(pic.style.top) || 0, lift = parseFloat(stage.style.getPropertyValue('--lift')) || 0, r = Debts.ridge, y = r.y(r.t), want = 44 + (room || 178) * 0.66; shift = Math.max(0, y - want); stage.style.setProperty('--q-py', (-(top + lift + shift)).toFixed(0) + 'px'); }
	function answer(a) { now = a; aim = null; if (!up) { frame(); build(); up.set(a, true); return; } up.set(a); }
	function point(x) { aim = x.key && x.key[0] === 'r' ? x : null; if (up && now) up.set(now); }
	function sheet() { return K.$('.sht-stand > .sht.d-sh'); }
	function tidy() { if (up) { var o = up; up = null; o.free(); } stage.style.setProperty('--q-py', '0px'); now = aim = null; room = null; }
	function settle(q) { var n = 0; (function wait() { var b = K.$$(q).filter(function (x) { return x.getClientRects().length; }).pop(); var s = sheet(), low = b && ask.phone && s && s.contains(b) && b.getBoundingClientRect().bottom > s.parentNode.getBoundingClientRect().bottom - (parseFloat(getComputedStyle(s).getPropertyValue('--clear')) || 84); if (b && (!low || n > 28)) b.focus({ preventScroll: true }); else if (n++ < 40) setTimeout(wait, 30); })(); }

	var ask = window.Ask({
		page: 'debts', ask: 'Find a debt', one: 'debt', many: 'debts', kinds: 'The kinds of debt', ground: 'Every loan', types: types, recs: recs, stage: stage, sheet: sheet,
		words: function (n, t) { D.words(n, t); return n; }, hidden: function () { return D.hidden; }, sum: sum, say: D.say,
		open: function () { var a = Debts.at, s = K.$('[data-host="status"]'); was = { front: a.front, m: a.m, level: a.level, tall: sheet() ? sheet().dataset.at : null }; if (s) s.setAttribute('aria-live', 'off'); if (a.level) Debts.away(); if (a.m !== Debts.ridge.t0 && K.$('[data-do="today"]:not([hidden])')) Debts.today(); },
		answer: answer, point: point,
		close: function () { var x = was || {}; tidy(); quiet(); if (x.level) near(x.front); else if (x.moved) Debts.take(x.front); },
		type: function () { return false; }, arrive: function () { /* a kind of debt has no place of its own on this page: its list stands in the search */ },
		rec: function (id) { var d = byId[id]; tidy(); quiet(); if (d.kind === 'Card') { var b = K.$('[data-raft]'); if (b) { b.click(); settle('.sht.p-up .d-open, .sht-up .d-open'); } return; } if (ask.phone && Debts.sheet.height !== 'half') Debts.sheet.to('half'); near(id); settle('.d-open[data-open]'); },
		spot: function (x) { var s = Debts.sky, a = x.key[0] === 'r' && s && s.at && byId[x.id].kind !== 'Card' ? s.at(x.id) : null, h = pic.getBoundingClientRect(), b; if (x.type === 'Card') { b = K.$('[data-raft]'); b = b && b.firstChild.getBoundingClientRect(); return b && b.width ? { x: b.left + b.width / 2, y: b.top + b.height / 2, h: b.height } : null; } return a && isFinite(a.x) ? { x: h.left + a.x, y: h.top + a.y, h: a.r ? a.r * 2 : 140 } : null; },
		stage0: function () { return K.scroller ? K.scroller.getBoundingClientRect().top : 0; }, half: function () { var s = sheet(), S1 = s.parentNode.clientHeight, gap = s.offsetTop; return S1 - Math.min(S1 - gap - 90, Math.round(S1 * 0.53)); }, bar: function () { var s = sheet(); return parseFloat(s.parentNode.style.getPropertyValue('--clear')) || parseFloat(getComputedStyle(s).getPropertyValue('--clear')) || 0; },
		raise: function () { Debts.sheet.to('half'); }, room: function (px) { room = px == null ? null : px - 44; if (up && px != null) { frame(); if (now) up.set(now); } }, lower: function () { if (was && was.tall && was.tall !== 'half') Debts.sheet.to(was.tall); }
	});
	window.Q2 = ask;
	function quiet() { var s = K.$('[data-host="status"]'); if (s) s.removeAttribute('aria-live'); }
	/* the page goes on to a loan's own page when it is asked to go near one it is near already: that is his press to make, not ours */
	function near(id) { var a = Debts.at; if (a.level && a.front === id) return; Debts.near(id); }

	/* their pictures are drawn once, while nothing else is going on, so that the first press has them ready */
	function warm() { var px = matchMedia('(max-width: 759px)').matches ? 96 : 140, todo = []; row.forEach(function (d) { todo.push([d, px]); todo.push([d, 46]); }); (function next() { var q = todo.shift(); if (!q || ask.on) return; Isle.picture(D.what(q[0]), q[0].tone, q[1]); (window.requestIdleCallback || setTimeout)(next, { timeout: 400 }); })(); }
	if (recs.length > 5) setTimeout(function () { (Isle.ready && Isle.ready.then ? Isle.ready : Promise.resolve()).then(warm, function () {}); }, 900);

	/* the page draws its picture again when amounts are hidden, or its width or its light changes: so are these */
	/* the page's own small row of loans keeps each one's amount in the words a screen reader is given, hidden or not (a fault of 1d's, on a phone): put right from here */
	function hush() { K.$$('.sht .tab[aria-label], .d-dock .tab[aria-label]').forEach(function (n) { if (n.q2say == null) n.q2say = n.getAttribute('aria-label'); n.setAttribute('aria-label', D.plain(n.q2say)); }); }
	D.draw(function (first) { setTimeout(hush, 0); if (first) return; if (up) { var a = now; up = null; now = a; } ask.mount(); ask.again(); if (ask.on && ask.phone) requestAnimationFrame(function () { frame(); if (up && now) up.set(now); }); });
	addEventListener('hashchange', function () { if (ask.on) { up = null; ask.again(); } }); K.onPlay(function () { up = null; if (ask.on) ask.close({ stay: true }); ask.mount(); });
})();
