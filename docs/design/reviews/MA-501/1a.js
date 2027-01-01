/* MA-501, option 1a, The climb: an asset's own page. Its land rises to today, with the thing you own on its island over the top, held to the day it is worth what it says by a light chain.
   The land is 1a/land.js, the thing 1a/thing.js (MA-503's picture of that very type), the facts kit/facts.js; here is what each record's land is made of, where the island hangs, what the
   walker says, and the page round it. The climb is told by the thing too: a safe's dial runs round with the days and its door opens on the last one, a market hall grows with what the account
   is worth and its green part is what it gained, a bank puts its coin over the door. A record with one figure is one step of land, with the rest of the household's cash to lay on top of it. */
(function () {
	'use strict';
	var K = window.K, D = window.D, Sheet = window.Sheet, Models = window.Models, R = K.data, F = window.Facts(R), S = F.story, H = D.host, el = D.el, sv = D.sv, stops = S.stops, here = S.here, KIND = S.kind, ONE = S.shape === 'one';
	var hero = H('hero'), scene = H('scene'), side = H('side'), under = H('under'), phone = false, sh = null, L = null, thing = null, land = null, near = false, view = null;
	function iso(t) { var d = +(t.slice(8, 10) || 1), m = D.month(t); return m + (d - 1) / new Date(Date.UTC(Math.floor(m / 12), m % 12 + 1, 0)).getUTCDate(); }
	function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
	function mix(a, b, p) { return a + (b - a) * p; }
	function soft(p) { return 1 - Math.pow(1 - p, 3); }
	var TODAY = iso(K.all.today), rest = F.stop(here), first = stops[0], last = stops[stops.length - 1], TONE = S.tone;
	function V(id) { var q = F.stop(id); return q ? q.n : null; }

	/* ---------- what the land is made of, for each kind ---------- */
	function made() {
		var a = stops.filter(function (q) { return q.done && q.n != null; }), top = a.map(function (q) { return [q.x, q.n]; }), part = function (id) { return S.parts.filter(function (p) { return p.id === id; })[0]; };
		if (KIND === 'property') {
			top.push([TODAY, rest.n]); var owed = part('owed'), i = stops.indexOf(rest), o = [{ id: 'whole', css: 'var(--own)', pts: top, inner: true }]; if (owed && owed.v[i]) o.push({ id: 'owed', css: 'var(--f-owed)', pts: [[rest.x, owed.v[i]], [TODAY, owed.v[i]]], from: Math.min(rest.x, TODAY - (TODAY - first.x) * 0.15), torn: true });
			return { t0: first.x, t1: TODAY, sheets: o, ghost: null, owed: owed ? owed.v[i] : 0 };
		}
		if (KIND === 'deposits') {
			top.push([TODAY, rest.n]); var put = first.n, on = [[TODAY, rest.n]].concat(stops.filter(function (q) { return !q.done; }).map(function (q) { return [q.x, q.n]; }));
			return { t0: first.x, t1: last.x, sheets: [{ id: 'grew', css: 'var(--f-grew)', pts: top, step: true, inner: false }, { id: 'in', css: 'var(--own)', pts: [[first.x, put], [TODAY, put]], inner: true }], ghost: { pts: on, step: true, base: put }, put: put };
		}
		if (ONE) return { t0: rest.x - 1, t1: rest.x + 0.14, sheets: [{ id: 'in', css: 'var(--own)', pts: [[rest.x - 1, rest.n], [rest.x + 1, rest.n]], inner: true }], ghost: null };
		var f = S.flows.filter(function (q) { return q.done; }), sum = 0, steps = []; f.forEach(function (q) { sum += q.way === 'out' ? -q.n : q.n; steps.push([q.x, sum]); }); steps.push([TODAY, sum]); top.unshift([f[0].x, f[0].n]); top.push([TODAY, rest.n]);
		return { t0: f[0].x, t1: TODAY, sheets: [{ id: 'grew', css: 'var(--f-grew)', pts: top, inner: true, snow: false }, { id: 'in', css: 'var(--own)', pts: steps, step: true, inner: true }], ghost: null, put: sum };
	}

	/* ---------- the thing, live: MA-503's picture of the record's own type and country, and what the record says of it on the day the walker is on ---------- */
	/* the type's picture in MA-503: its type, its country, and which of the two pictures of it (the page's words name that one: a market hall is b) */
	var PICTURE = new Map([['home', ['house', 'UK']], ['flat', ['flat', 'IN']], ['plot', ['plot', 'IN']], ['fd3', ['fixed_deposit', 'IN']], ['deposit', ['fixed_deposit', 'IN']], ['matured', ['fixed_deposit', 'IN']], ['mis', ['mis', 'IN']], ['ppf', ['ppf', 'IN']], ['policy', ['life_policy', 'IN']], ['account', ['investment_account', 'UK', 'b']], ['shares', ['share', 'UK']], ['fund', ['mutual_fund', 'IN']], ['pension', ['workplace_pension', 'UK']], ['savings', ['savings_account', 'IN']], ['bare', ['savings_account', 'UK']]]);
	var BASE = { property: { ground: 'garden', wide: 1.34, high: 1.5, angle: -0.46, word: 'home' }, deposits: { ground: 'vault', wide: 1.12, high: 1.4, flat: 1.12, angle: -0.3, word: 'safe' }, investments: { ground: 'market', wide: 1.5, angle: -0.4, word: 'market hall' }, pensions: { ground: 'garden', wide: 1.34, angle: -0.4, word: 'pension' }, cash: { ground: 'street', wide: 1.34, high: 1.5, angle: -0.42, word: 'bank' } }[KIND];
	var pic = PICTURE.get(R.pic) || ['house', 'UK'], inside = (F.parts || []).length, door = 1;
	function share(id) { var q = F.stop(id), g = q && q.n && q.put != null ? Math.max(0, q.n - q.put) / q.n : 0; return g; }
	/* the days gone at the walker's own place: true at every date, and at the newest one the day is today */
	function gone(p) { var i = stops.indexOf(rest), a = stops[i - 1], b = stops[i + 1], x = p; if (a && p > a.x && p <= rest.x) x = mix(a.x, TODAY, (p - a.x) / (rest.x - a.x)); else if (b && p > rest.x && p < b.x) x = mix(TODAY, b.x, (p - rest.x) / (b.x - rest.x)); else if (p === rest.x) x = TODAY; return clamp((x - first.x) / (last.x - first.x), 0, 1); }
	function facts(p) {
		var f = { country: pic[1], variant: pic[2] || 'a', hidden: !!D.hidden }; if (KIND === 'deposits') { f.full = D.hidden ? null : Math.round(gone(p) * 360) / 360; f.lock = here !== 'end'; f.t = door; }
		/* what it holds is on record for its newest day alone: on the others the hall is open, and no stall says more */
		if (KIND === 'investments') { var q = F.stop(here); f.up = D.hidden ? undefined : Math.round(share(here) * 200) / 200; f.down = D.hidden || !q || !q.n || q.put == null ? undefined : Math.round(Math.max(0, q.put - q.n) / q.n * 200) / 200; f.n = here === S.here && !D.hidden ? inside || undefined : undefined; } if (KIND === 'cash') f.t = door; return f;
	}
	function grow(p) { return D.hidden || KIND !== 'investments' ? 1 : Math.sqrt(clamp((tried != null ? tried : land.has(p)) / rest.n, 0.06, 1.12)); }

	/* ---------- the words of the date the walker is on ---------- */
	function name(q) { return q.id === here && KIND !== 'property' ? 'Today' : q.name; }
	function spoken(id) { var q = F.at(id); return D.plain(q.name + (q.day ? ', ' + q.day : '') + '. ' + q.say + '. ' + (q.line || q.note || '')); }
	var mo = el('b', 'cl-mo'), dy = el('span', 'cl-dy'), prs = el('div', 'cl-prs'), ln = el('p', 'cl-ln'), prev = go('left', 'The date before', -1), next = go('right', 'The next date', 1), home = el('button', 'r-btn cl-home', [D.icon('today', 's'), el('span', '', 'Today')], { type: 'button', 'aria-label': 'Back to today', go: function () { walk(S.here); } });
	function go(ic, label, by) { return el('button', 'cl-go', D.icon(ic), { type: 'button', 'aria-label': label, 'data-stop': by, go: function () { if (ONE) return look2(by > 0 ? 1 : 0); var id = F.next(here, by); if (id) walk(id); } }); }
	/* on a phone the one useful act of a balance that has aged stands on the water, over the sheet */
	var now_ = el('button', 'fx-btn main cl-now', [D.icon('update'), el('span', '', 'Update')], { type: 'button', 'aria-label': 'Update the balance', 'aria-haspopup': 'dialog', go: function (e) { F.chat('Update ' + R.title, e.currentTarget); } });
	var step = el('div', 'cl-step', [prev, el('div', 'cl-at', [mo, dy]), next]), read = el('section', 'cl-read', [step, prs, ln], { 'aria-label': 'The date the walker is on' }), acts = F.actions(), lead = null, head = el('div', 'cl-hd p-fld'), body = el('div', 'cl-bd'), who = F.lead({ plain: true }); who.classList.add('cl-who');
	function tell(id, first_) {
		here = id; var q = F.at(id), a = F.next(id, -1), b = F.next(id, 1); D.put(mo, q.name); D.put(dy, q.day || ''); prev.disabled = !a; next.disabled = !b; home.hidden = id === S.here;
		D.empty(prs); q.pairs.slice(0, 4).forEach(function (p) { prs.appendChild(el('div', 'cl-pr ' + (p[2] === 'up' ? 'grew' : p[2] === 'down' ? 'fell' : p[2] || ''), [el('i', '', null, { 'aria-hidden': 'true' }), el('span', '', p[0]), el('b', '', p[1])])); }); prs.hidden = !q.pairs.length; var say_ = (q.line || q.note || '') + (KIND === 'property' && M_owed() && id !== S.here && q.done ? ' What was owed on it then is not on record.' : ''); D.put(ln, say_); ln.hidden = !say_;
		if (!first_) { if (asked && asked.id === id && asked.n != null) F.figure.to(asked.n, 'What if, on ' + q.day); else F.figure(id); F.light(id === S.here || !q.done || (id === first.id && KIND !== 'investments') ? q.keys || null : null); D.say(spoken(id)); }
	}
	function M_owed() { return S.parts.some(function (p) { return p.id === 'owed'; }); }
	function walk(id, ms) { if (near) closer(false); asked = null; if (land && id) return land.go(id, ms); }

	/* ---------- the picture ---------- */
	var asked = null, isle = { x: 0, y: 0, k: 1, px: 300, tilt: 0, lift: 0, free: 0 }, SC = null, M = null, tried = null;
	function usable() { return phone || getComputedStyle(side).position !== 'absolute' ? scene.clientWidth : scene.clientWidth - side.offsetWidth - 16; }
	function fit(W, H_, big) {
		var U = usable(); if (big) { var e = KIND === 'deposits' ? U * 0.8 : U * 0.665; return { left: 34, edge: Math.round(e), ground: 52, tall: Math.round((H_ - 52) * (KIND === 'deposits' ? 0.33 : 0.335)), sunx: Math.round(mix(e, U, 0.7)), sun: 56, hills: 190, gull: 0.2, clouds: [[0.1, 0.3, 130], [0.33, 0.17, 92]] }; }
		var e2 = KIND === 'deposits' ? W - 26 : Math.round(W * 0.66), low_ = H_ < 260 ? 64 : 94; return { left: 14, edge: e2, ground: low_, tall: Math.round(clamp((H_ - low_) * 0.35, 44, 190)), sunx: Math.round(mix(e2, W, KIND === 'deposits' ? 0.4 : 0.62)), sun: 30, hills: 120, gull: 0.3, clouds: [[0.1, 0.26, 120], [0.34, 0.14, 80]] };
	}
	/* where the island hangs: over the land's high end, as high over it as the land is tall there. It sinks and rises with the figure, on the land's own scale */
	function berth() {
		var b = land.box, U = usable(), px = b.big ? Math.min(KIND === 'deposits' ? 312 : KIND === 'investments' ? 304 : 322, b.H * 0.56) : Math.round(clamp(b.H * 0.42, 108, 236)), top = land.Y(ONE ? D.hidden ? 40 : rest.n : D.hidden ? land.has(TODAY) : rest.n), cx = KIND === 'deposits' ? (b.big ? b.x1 - px * 0.1 : b.W - px * 0.5 - 2) : (b.big ? Math.min(b.x1 + px * (KIND === 'investments' ? 0.4 : 0.27), U - px * 0.5 + 10) : Math.min(b.x1 + px * 0.3, b.W - px * 0.5 + 4)); isle.px = px; isle.x0 = cx - px / 2; isle.y0 = Math.max(b.big ? 6 : -6, top - px - (b.big ? KIND === 'deposits' ? 34 : 24 : KIND === 'deposits' ? 26 : 46)); isle.top = top;
	}
	function hang() {
		if (!thing || !land) return; var p = land.pos, d = ONE ? 0.34 : p <= rest.x ? (rest.x - p) / (rest.x - first.x || 1) : (p - rest.x) / (last.x - rest.x || 1), gonePast = D.hidden && !ONE ? 0 : land.Y(tried != null ? tried : land.has(p)) - isle.top; thing.set(facts(p)); thing.grow(grow(p)); land.day(d); thing.hour(d);
		var c = near ? 0 : 1, x = isle.x0 + isle.pull * c, y = Math.max(4, isle.y0 + gonePast * c - isle.lift), k = 1; if (isle.k) { var b = land.box, U = usable(), nx = U / 2 - isle.px / 2, ny = (b.H - (b.big ? 0 : 20)) / 2 - isle.px * 0.52, big = b.big ? 1.42 : 1.3; x = mix(x, nx, isle.k); y = mix(y, ny, isle.k); k = mix(1, big, isle.k); }
		thing.node.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0) scale(' + k.toFixed(4) + ')'; thing.turn(BASE.angle + isle.tilt + (1 - isle.k) * (ONE ? -0.3 * heaped : -0.4 * (1 - (p - first.x) / (last.x - first.x || 1))) + isle.pull * 0.004); isle.at = { x: x, y: y, k: k };
		var h = thing.hook, half = isle.px / 2, hx = x + half + (h.x * isle.px - half) * k, hy = y + half + (h.y * isle.px - half) * k - 3, ax = land.box.x1 - 7, ay = ONE ? land.Y(D.hidden ? 40 : rest.n) : land.top(M.t1); land.chain(ax, ay - 1, hx, hy, 0.1 + 0.16 * (1 - isle.k), (1 - Math.min(1, isle.k * 2.5)) * (1 - isle.free)); if (L) plates();
	}
	var due = 0; function plates() { if (due) return; due = requestAnimationFrame(function () { due = 0; if (L && land) L.put(tags()); }); }
	function money(n) { return F.money(n); }
	/* at most five names on the picture: the date the walker is on, what the cut end is made of, and the days that mattered */
	function tags() {
		if (land.playing) return []; if (near) return close(); if (ONE) return levels(); var b = land.box, big = b.big, at = F.at(here), q = F.stop(here), a = [], mid = function (v) { return land.Y(v); }, last_ = here === S.here;
		if (KIND === 'deposits' && here === 'end') return [{ id: 'end', text: 'Yours on ' + short(last), sub: last.say, x: b.x1 - 4, y: land.top(last.x) + (big ? 2 : 4), r: 4, side: 'left' }, { id: 'in', text: 'Put in', sub: first.say, x: b.x0 + 8, y: land.top(first.x) - 34, r: 2, side: 'up' }];
		a.push({ id: 'at', text: last_ && KIND !== 'property' ? (KIND === 'deposits' ? 'Worth today' : 'Worth on ' + short(q)) : at.name + (KIND === 'deposits' ? '' : ' ' + short(q)), sub: q.say, x: land.man.x, y: land.man.y - (big ? 62 : 48) * b.S / 0.86, r: 2, side: 'up' });
		if (KIND === 'property' && last_ && M.owed && !D.hidden) { a.push({ id: 'own', text: 'Yours', sub: money(rest.n - M.owed), x: b.x1 + 8, y: mid((rest.n + M.owed) / 2), r: 3, side: 'right', only: true }, { id: 'owed', text: 'Owed today', sub: money(M.owed), x: b.x1 + 8, y: mid(M.owed / 2), r: 3, side: 'right', only: true }); }
		if (KIND === 'investments' && last_ && !D.hidden) a.push({ id: 'grew', text: 'It grew', sub: money(rest.n - M.put), x: b.x1 + 8, y: mid((rest.n + M.put) / 2) + (big ? 0 : 0), r: 3, side: 'right', only: true }, { id: 'put', text: 'Put in', sub: money(M.put), x: b.x1 + 8, y: mid(M.put * 0.42), r: 3, side: 'right', only: true });
		if (KIND === 'deposits' && here !== 'end') a.push({ id: 'end', text: 'Yours on ' + short(last), sub: last.say, x: b.x1 - 4, y: mix(b.B, land.top(last.x), 0.55), r: 4, side: 'left', go: function () { walk('end'); }, label: 'Walk to the last day' });
		if (big || KIND !== 'investments') FLAGS.forEach(function (f) { if (f.id === here || a.length > 4) return; if (!big && KIND === 'property' && f.id !== first.id) return; a.push({ id: 'f' + f.id, text: f.text, sub: f.sub, x: land.X(f.x) + (big ? 6 : 4), y: land.top(f.x) - (big ? 40 : 32), r: 2, side: 'up', go: F.stop(f.id) ? function () { walk(f.id); } : null, label: F.stop(f.id) ? f.text + ' ' + f.sub + (KIND === 'investments' ? ': walk to the first balance after it' : ': walk there') : '' }); });
		return a;
	}
	function short(q) { return (q.day || '').split(' ').slice(1).join(' '); }
	/* nearer: what the thing itself has to say */
	function close() {
		var b = land.box, p = isle.at, r = isle.px * p.k, cx = p.x + isle.px / 2, cy = p.y + isle.px / 2, a = [], o = (b.big ? 0.4 : 0.37) * r; function put(id, t, s, x, y, sd) { if (!b.big && KIND !== 'property') { x *= 0.8; y = y < 0 ? -1.02 : 0.98; sd = y < 0 ? 'up' : 'down'; } a.push({ id: 'n' + id, text: t, sub: s, x: cx + x * o, y: cy + y * r * 0.5, r: 2, side: sd }); }
		var q_ = F.stop(here), past = !ONE && here !== S.here; if (past && KIND !== 'deposits') { put('w', KIND === 'property' ? 'Worth then' : 'Balance then', q_.say, 0, -0.88, 'up'); put('o', KIND === 'property' ? 'Owed on it then' : 'What was inside', 'Not on record', 1, 0.3, 'right'); return a; }
		if (KIND === 'property') { if (R.each) put('w', R.each_word || 'Each half', R.each, 0, -0.88, 'up'); if (M.owed) { put('o', 'Yours', money(rest.n - M.owed), 1, -0.1, 'right'); put('l', 'Owed today', money(M.owed), -1, 0.2, 'left'); } }
		if (KIND === 'investments') (F.parts || []).slice(0, 4).forEach(function (q, i) { if (!b.big) { a.push({ id: 'n' + i, text: q.name, sub: q.say || money(q.n), x: b.W * (i % 2 ? 0.75 : 0.25), y: cy + r * (i < 2 ? -0.4 : 0.34), r: 2, side: i < 2 ? 'up' : 'down' }); return; } put(i, q.name, q.say || money(q.n), [-1, 1, -1, 1][i], [-0.45, -0.5, 0.3, 0.34][i], i % 2 ? 'right' : 'left'); });
		if (KIND === 'cash') { put('h', R.whose.split(', ')[1] ? 'Each half' : 'Yours', R.each_half, -1, -0.1, 'left'); put('i', 'Ready to spend', 'Today', 1, 0.1, 'right'); }
		if (KIND === 'deposits') { put('d', 'Days gone', (here === S.here ? R.days_gone : Math.round((Date.parse(q_.iso) - Date.parse(first.iso)) / 864e5)).toLocaleString('en-GB') + ' of ' + R.days_in_all.toLocaleString('en-GB'), -1, here === 'end' ? 0.5 : -0.1, 'left'); put('r', 'The rate', R.rate + ' a year', 1, here === 'end' ? -0.1 : 0.1, 'right'); }
		return a;
	}
	var FLAGS = [];
	function flags() {
		FLAGS = []; var m = []; function f(q, text, sub, kind, css) { m.push({ id: q.id, x: q.x, kind: kind || 'flag', css: css }); if (text) FLAGS.push({ id: q.id, x: q.x, text: text, sub: sub }); }
		if (KIND === 'property') stops.forEach(function (q) { f(q, q.id === here ? '' : q.kind === 'bought' ? 'Bought' : 'Valued', q.say); });
		else if (KIND === 'deposits') stops.forEach(function (q, i) { if (!i) f(q, 'Put in', q.say); else if (q !== last) f(q, '', '', 'peg'); });
		else { var a = S.flows[0], o = S.flows.filter(function (q) { return q.way === 'out'; }); f({ id: a.stop || 'f0', x: a.x }, 'First payment', money(a.n)); o.slice(0, 1).forEach(function (q) { f({ id: q.stop || 'out', x: q.x }, 'Taken out', money(q.n), 'flag', 'var(--mp-hero)'); }); }
		return m;
	}
	function avoid() {
		var b = scene.getBoundingClientRect(), a = [], p = isle.at, r = isle.px; if (p && !near) a.push({ l: p.x + r * 0.1, r: p.x + r * 0.9, t: p.y + r * 0.06, b: p.y + r * 0.95 }); if (land && land.man && !near) a.push({ l: land.man.x - 13, r: land.man.x + 18, t: land.man.y - 48, b: land.man.y });
		[side, H('back'), look, home, now_].forEach(function (n) { var c = n.getBoundingClientRect(); if (c.width && c.height && c.top < b.bottom) a.push({ l: c.left - b.left, r: c.right - b.left, t: c.top - b.top, b: c.bottom - b.top }); }); return a;
	}
	var look = el('button', 'p-go cl-look', null, { type: 'button', go: function () { closer(!near); } });
	function face() { D.empty(look).appendChild(D.icon(near ? 'away' : 'near')); look.setAttribute('aria-label', near ? 'Step back to the land' : 'Look closer at the ' + BASE.word); look.setAttribute('aria-expanded', String(near)); }
	function spin(by) { var a = isle.tilt; land.move('spin', 420, function (p) { isle.tilt = a + by * Math.PI / 2 * soft(p); hang(); }); }
	look.addEventListener('keydown', function (e) { var k = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (near && k) { e.preventDefault(); e.stopPropagation(); spin(k); } });
	/* nearer and away: the island comes to the middle, and turns under the finger; the land waits, faded */
	function closer(on) { if (near === on || !land) return; near = on; land.lock = on; hero.classList.toggle('near', on); face(); var from = isle.k, to = on ? 1 : 0, t = isle.tilt - Math.round(isle.tilt / 6.2832) * 6.2832; land.move('isle', on ? 380 : 320, function (p) { isle.k = mix(from, to, soft(p)); isle.tilt = t * (on ? 1 : 1 - soft(p)); }, function () { thing.zoom(on ? land.box.big ? 1.42 : 1.3 : 1); plates(); }); D.say(on ? 'Closer. Press it, or the arrow keys, to turn it.' : spoken(here)); }

	function climb() {
		if (land) land.off(); if (L) L.free(); L = null; D.empty(scene); near = false; hero.classList.remove('near'); isle.k = 0; isle.pull = 0; isle.free = isle.lift = 0; door = 1; tried = null; face();
		M = made(); var o = { host: scene, tone: TONE, seed: R.pic, t0: M.t0, t1: M.t1, now: ONE ? M.t1 : TODAY, rest: here, stops: stops.filter(function (q) { return q.n != null; }).map(function (q) { return { id: q.id, x: q.x }; }), sheets: M.sheets, ghost: M.ghost, marks: ONE ? [] : flags(), fit: fit, label: ONE ? 'This account, or all the cash' : 'Walk along the land, date by date', say: spoken, hidden: D.hidden };
		if (ONE) { o.stops = [{ id: here, x: rest.x }]; o.one = { at: function () { return all; }, say: said, go: function (by) { look2(by > 0 ? 1 : 0); } }; if (C) o.heap = { v: WHOLE, css: 'color-mix(in oklab, var(--own) 42%, var(--mp-surface))', things: others }; } land = window.Climb(o); if (ONE) land.heap(heaped = all);
		var y = scene.appendChild(el('div', 'cl-years', null, { 'aria-hidden': 'true' })); view = { years: y }; berth(); years(y);
		if (thing) { scene.appendChild(thing.node); thing.zoom(1); thing.size(isle.px); } else thing = window.Thing({ host: scene, size: isle.px, tone: TONE, type: pic[0], ground: BASE.ground, wide: BASE.wide, high: BASE.high, flat: BASE.flat, angle: BASE.angle, facts: facts(rest.x), onswap: function () { if (land) { hang(); plates(); } } }); scene.appendChild(look); scene.appendChild(ONE ? now_ : home); spot(); L = D.labels(scene, [], { avoid: avoid }); wire(); hang(); thing.ready(function () { hang(); plates(); });
	}
	function spot() { look.style.left = (phone ? 12 : usable() - 52) + 'px'; look.style.top = (phone ? 10 : 16) + 'px'; [home, now_].forEach(function (n) { n.style.left = (phone ? 64 : 16 + H('back').offsetWidth + 8) + 'px'; n.style.top = (phone ? 10 : 16) + 'px'; }); }
	/* the ground says the years, and one line how to read the picture */
	function years(host) {
		D.empty(host); var b = land.box; host.style.top = b.B + 'px'; if (ONE) { host.appendChild(el('span', 'yr', short(rest) || rest.day, { css: 'left:' + land.X(rest.x).toFixed(1) + 'px' })); if (b.big || b.H >= 260) host.appendChild(el('span', 'ky', D.hidden ? 'Heights are not drawn to the figures' : 'Height: the balance, from ' + R.value.charAt(0) + '0', { css: 'left:' + (b.big ? 16 : 14) + 'px' })); return; } var a = Math.ceil(M.t0 / 12), z = Math.floor(M.t1 / 12), i, gap = (b.x1 - b.x0) / (M.t1 - M.t0) * 12, by = gap > 56 ? 1 : 2; for (i = z; i >= a; i -= by) if (land.X(i * 12) > b.x0 + 12) host.appendChild(el('span', 'yr', String(i), { css: 'left:' + land.X(i * 12).toFixed(1) + 'px' }));
		if (b.big || b.H >= 260) host.appendChild(el('span', 'ky', D.hidden ? 'Heights are not drawn to the figures' : b.big ? READ[KIND][0] : READ[KIND][1], { css: 'left:' + (b.big ? 16 : 14) + 'px' })); if (!b.big && b.H >= 260 && KIND === 'property' && M.owed && !D.hidden) host.appendChild(el('span', 'ky two', 'Owed earlier: not on record', { css: 'left:14px' }));
	}
	var READ = { property: ['Height: its worth, from £0. What was owed before today is not on record.', 'Height: its worth, from £0'], deposits: ['Height: its worth, from ' + R.value.charAt(0) + '0. Pale paper is still to come, fixed by its terms.', 'Height: its worth. Pale: still to come'], investments: ['Height: its worth, from ' + R.value.charAt(0) + '0. Straight folds between two balances.', 'Height: its worth, from ' + R.value.charAt(0) + '0'] };
	function wire() {
		land.on('frame', function () { hang(); }); land.on('move', function (id) { if (land.playing) return; tell(id); if (!asked) tried = null; free(id === 'end' && KIND === 'deposits'); hang(); plates(); }); land.on('let', function () { hang(); plates(); }); land.on('theme', function () { if (ONE) land.heap(heaped); hang(); });
		land.on('pull', function (dx, end) { if (ONE && !near) { if (!end) swept = dx; else { if (Math.abs(swept) > 36) look2(swept < 0 ? 1 : 0); swept = 0; } } if (near) { if (end) { var t0 = isle.tilt, v = clamp(isle.v || 0, -0.16, 0.16) * 5; isle.v = 0; if (Math.abs(v) > 0.04) land.move('spin', 420, function (p) { isle.tilt = t0 + v * soft(p); }); } else { if (isle.was == null) { isle.was = isle.tilt; land.move('spin', 0, function () {}); } var t1 = isle.was + dx * 0.008; isle.v = t1 - isle.tilt; isle.tilt = t1; } } else if (!end) isle.pull = clamp(dx * 0.22, -30, 30); if (end) { isle.was = null; var f = isle.pull; if (f) land.move('pull', 320, function (p) { isle.pull = f * (1 - soft(p)); }); } hang(); });
		land.on('press', function (e) { var p = isle.at, r = isle.px * p.k, on = Math.hypot(e.x - p.x - isle.px / 2, e.y - p.y - isle.px / 2) < r * 0.44; if (near) return on ? spin(1) : closer(false); if (on) return closer(true); if (e.land) { if (ONE) look2(all ? 0 : 1); else walk(e.id); } });
	}
	/* the last day of a deposit: the chain lets go, the safe's door swings open on what is in it, and the island is yours */
	function free(on) { var a = isle.free, b = on ? 1 : 0, d = door, up = isle.lift; if (isle.to === b && a === b) return; isle.to = b; land.move('free', on ? 860 : 300, function (p) { isle.free = mix(a, b, Math.min(1, p * 2.4)); isle.lift = mix(up, b * (land.box.big ? 26 : 14), soft(p)); var q = on ? clamp((p - 0.3) / 0.7, 0, 1) : p; door = on ? 1 - Math.cbrt(mix(Math.pow(1 - d, 3), 1, q * q * (3 - 2 * q))) : mix(d, 1, q); }); }
	function refit() { if (!land || !scene.clientHeight) return; near = false; land.lock = false; isle.k = isle.tilt = 0; hero.classList.remove('near'); face(); land.fit(); berth(); thing.zoom(1); thing.size(isle.px); scene.insertBefore(thing.node, view.years.nextSibling); years(view.years); spot(); hang(); plates(); }

	/* What if: the land's edge as it would be, in dashes, and the island goes to that height */
	function tryIt(q) {
		if (!land) return; asked = q || null; if (near) closer(false); if (q && here !== q.id && F.stop(q.id)) land.go(q.id, 260); else if (q && q.n != null) F.figure.to(q.n, 'What if, on ' + F.stop(here).day); else if (!q) F.figure(here); var was = tried == null ? land.has(land.pos) : tried, to = q ? q.n : null, i;
		if (!q) land.sketch(null); else { var pts = []; stops.forEach(function (s, k) { if (KIND !== 'deposits' && s.x < rest.x) { if (stops[k + 1] && stops[k + 1].x >= rest.x) pts.push([s.x, s.n]); return; } if (KIND === 'deposits' && s.x < rest.x) return; pts.push([s.x, q.all[k]]); }); if (KIND !== 'deposits') pts.push([TODAY, q.n]); land.sketch(pts, KIND === 'deposits'); }
		var goal = to == null ? land.has(F.stop(here).x) : to; if (D.hidden) return; land.move('try', 220, function (p) { tried = p < 1 || to != null ? mix(was, goal, soft(p)) : null; });
	}


	/* ---------- one figure on record: one step of land, and the other accounts' cash to lay on top of it, with their banks on it ---------- */
	var all = 0, heaped = 0, swept = 0, C = R.context || null, WHOLE = C ? +C.value.replace(/[^\d.]/g, '') : 0, NUM = ['none', 'one', 'two', 'three', 'four', 'five'];
	function others() { var a = [], i; for (i = 1; i < C.accounts; i++) a.push(window.Flat.draw(pic[0], { country: pic[1], variant: pic[2] || 'a', tone: TONE, night: D.dark(), size: 92, small: !Sheet.wide() })); return a; }
	function said() { return D.plain(all ? 'All the cash: ' + C.value + ' in ' + C.accounts + ' accounts. This one is ' + C.this_pct + ' of it.' : R.title + ', ' + rest.say + ' on ' + rest.day); }
	function levels() {
		var b = land.box, mine = D.hidden ? 40 : rest.n, whole = D.hidden ? 80 : WHOLE, a = [{ id: 'mine', text: 'This account', sub: rest.say, x: b.x1 + 8, y: land.Y(mine / 2), r: 3, side: 'right', only: true }]; if (!C) return a;
		if (all) a.push({ id: 'rest', text: 'The other ' + (NUM[C.accounts - 1] || C.accounts - 1), sub: C.rest, x: b.x1 - 10, y: land.Y((mine + whole) / 2), r: 3, side: 'left', only: true }); else a.push({ id: 'all', text: 'All the cash', sub: C.value, x: mix(b.x0, b.x1, 0.22), y: land.Y(whole) - 2, r: 2, side: 'up', go: function () { look2(1); }, label: 'Lay the other accounts on top' }); return a;
	}
	/* two things to look at: this account, and all the cash it is part of */
	function look2(v, quiet) {
		if (near) closer(false); all = v; prev.disabled = !v; next.disabled = !!v || !C; prev.setAttribute('aria-label', 'This account'); next.setAttribute('aria-label', 'All the cash'); home.hidden = true; D.put(mo, v ? 'All the cash' : 'This account'); D.put(dy, v ? 'you can use now' : R.as_of_age); D.empty(prs);
		(v ? [['This account', rest.say, 'in'], ['The other ' + (C.accounts - 1) + ' accounts', C.rest, ''], ['Together', C.value, '']] : C ? [['All the cash', C.value, ''], ['Its share of it', C.this_pct, 'in']] : [['Each half', R.each_half, 'in']]).forEach(function (p) { if (p[1]) prs.appendChild(el('div', 'cl-pr ' + p[2], [el('i', '', null, { 'aria-hidden': 'true' }), el('span', '', p[0]), el('b', '', p[1])])); });
		D.put(ln, v ? 'What each of the others holds is on its own page.' : 'One balance is on record, from ' + rest.day + '. With a second, its change could be drawn.'); if (land && !quiet) { land.face(); var from = heaped; land.move('heap', 620, function (p) { land.heap(heaped = mix(from, v, soft(p))); }, function () { plates(); }); plates(); }
		if (quiet) return; if (v) F.figure.to(WHOLE, 'in ' + C.accounts + ' accounts'); else F.figure(null); if (lead) { var ov = lead.querySelector('.fx-over'), ti = lead.querySelector('.fx-title'); if (ti) D.put(ti, v ? 'All the cash' : R.title); if (ov) D.put(ov, v ? 'Cash the household can use now' : R.over); [].forEach.call(sh.node.querySelectorAll('.fx-who, .fx-figs > .p-pen'), function (n) { n.style.visibility = v ? 'hidden' : ''; }); } F.light(v ? 'share' : null); D.say(said());
	}

	/* ---------- the arrival, once: the island comes down from the middle, the land unrolls under it. The figure stands still and true from the first frame ---------- */
	function arrive() {
		if (K.reduced() || !land) { hero.classList.remove('wait'); return; } hero.classList.add('wait'); setTimeout(function () { hero.classList.remove('wait'); }, 2500); thing.ready(function () {
			if (KIND === 'deposits' || KIND === 'cash') { door = 0; land.move('door', 820, function (p) { door = p; }); }
			land.playing = true; plates(); isle.k = 1; hero.classList.remove('wait'); land.play(860).then(function () { land.playing = false; plates(); }); land.move('isle', 860, function (p) { isle.k = p < 0.16 ? 1 : 1 - (function (q) { return q < 0.5 ? 4 * q * q * q : 1 - Math.pow(-2 * q + 2, 3) / 2; })((p - 0.16) / 0.84); });
		});
	}
	/* and away again: the land rolls up, the island comes back to the middle */
	function leave() { if (K.reduced() || !land || land.playing) return; if (near) closer(false); land.playing = true; plates(); var a = isle.k; K.play(land.stage.querySelector('.cl-roll'), [{ clipPath: 'inset(-40px 0 0 -20px)' }, { clipPath: 'inset(-40px 100% 0 -20px)' }], 420, { fill: 'forwards' }).then(function () { }); land.move('isle', 420, function (p) { isle.k = mix(a, 1, soft(p)); }).then(function () { setTimeout(function () { land.playing = false; land.fit(); berth(); hang(); arrive(); }, 380); }); }

	/* ---------- the page round it ---------- */
	var at0 = 0, low = 0, tall = 'low', tail = 0, later = 0;
	function size() {
		phone = !Sheet.wide(); var s = K.scroller; hero.style.height = hero.style.marginBottom = scene.style.height = scene.style.transform = ''; if (!phone || !s) return;
		at0 = Math.round(hero.getBoundingClientRect().top - s.getBoundingClientRect().top + s.scrollTop); var full = s.clientHeight, seen = full - at0 - (low = sh ? sh.px('low') : 200) + 34; hero.style.height = full + 'px'; tail = Math.min(0, at0 + hero.offsetHeight - s.scrollHeight); scene.style.height = Math.max(200, seen) + 'px'; room(tall);
	}
	function room(h) { if (!phone) return; var full = K.scroller.clientHeight; clearTimeout(later); hero.style.height = (h === 'low' || K.device === 'iphone' ? full - at0 : full) + 'px'; hero.style.marginBottom = tail + 'px'; }
	function lift(h) {
		if (!phone || !K.scroller || h === 'full') return; var s = K.scroller, up = h !== 'low', y = up && K.device !== 'iphone' ? Math.max(0, at0 - 10 - inset()) : 0, was = scene.offsetHeight, now = Math.max(200, s.clientHeight - at0 + y - sh.px(h) + 34); clearTimeout(later); if (up) room(h); else later = setTimeout(function () { room('low'); }, K.reduced() ? 0 : 480);
		if (Math.abs(now - was) > 2) { scene.style.height = now + 'px'; again(); if (!K.reduced()) K.play(scene, [{ transform: 'translateY(' + (was - now) + 'px)' }, { transform: 'none' }], 420, { easing: K.ease.sheet }); } if (Math.abs(s.scrollTop - y) > 1) s.scrollTo({ top: y, behavior: K.reduced() ? 'auto' : 'smooth' });
	}
	/* an installed app has no browser bar: the picture stands clear of the clock */
	function inset() { return parseFloat(getComputedStyle(hero).getPropertyValue('scroll-margin-top')) || 0; }
	function again() { refit(); }
	function stand() {
		if (sh) sh.free(); D.empty(head); lead = F.lead(); head.appendChild(lead); if (phone) head.appendChild(step); else read.insertBefore(step, read.firstChild); [phone ? who : null, read, acts, phone ? under : null].filter(Boolean).forEach(function (n) { body.appendChild(n); }); if (!phone) { who.remove(); D.rec.insertBefore(under, H('status')); }
		sh = Sheet.stand({ into: side, head: head, body: body, at: 'low', half: 0.52, label: R.title, onswipe: function (by) { if (ONE) look2(by > 0 ? 1 : 0); else walk(F.next(here, by)); }, onheight: function (h) { tall = h; if (phone && Math.abs(sh.px('low') - low) > 1) { size(); again(); } lift(h); } }); sh.node.classList.add('cl-sht', 'fx-tone'); sh.node.dataset.tone = TONE; D.field(sh.node, TONE, 0); sh.node.style.setProperty('--hd', head.offsetHeight + 30 + 'px');
	}
	function words() { var h = D.empty(H('words')); h.appendChild(el('p', '', ONE ? R.title + '. ' + rest.say + ' on ' + rest.day + ', the one figure on record.' : 'The picture: land that rises from ' + money(first.n) + ' on ' + first.day + ' to ' + rest.say + ' on ' + rest.day + '. Every date on it is in the list below.')); }
	function sec(t, node, as) { return node ? el('section', 'cl-sec', [t ? el('div', 'fx-hd', [el('h3', '', t), as ? el('span', 'as', as) : null]) : null, node]) : null; }
	function lower() {
		D.empty(under); under.appendChild(F.strip()); var A = el('div', 'cl-col'), B = el('div', 'cl-col'), put = function (c, n) { if (n) c.appendChild(n); };
		var w = sec('What if', F.whatif(ONE ? null : tryIt)), d = sec('', F.details()), i = sec('', F.inside()), hist = F.history(i ? 2 : 3); put(A, sec('', F.events(i ? 2 : 3))); put(A, i); put(A, sec('', hist)); if (!i && !hist) put(A, d); put(B, w); var y = sec('Yearly return', F.returns()); if (y && i && hist) y.classList.add('again'); put(B, y); if (i || hist) put(B, d); put(B, sec('', F.notes())); put(hist ? A : B, sec('', F.files())); under.appendChild(el('div', 'cl-two' + (hist && !i ? ' even' : ''), [A, B]));
	}
	F.on('press', function (key) { var q = stops.filter(function (s) { return s.keys && s.keys.split(' ').indexOf(key) >= 0; }).pop(); F.light(key); if (ONE) return look2(key === 'share' ? 1 : 0); if (q) walk(q.id); }); F.on('stop', function (id) { if (ONE) return; if (phone && sh.height === 'full') sh.to('low'); else if (!phone) hero.scrollIntoView({ block: 'nearest', behavior: K.reduced() ? 'auto' : 'smooth' }); walk(id); });

	var drawn = false;
	/* the shell was lifted with the home's own words: the day under the title and the Ask button say this record's */
	function shell() { var p = document.querySelector('.mp-pagehead .pp'), a = document.querySelector('.askp-t'), t = lead && lead.note ? lead.note.textContent : ''; if (p && /^Valued/.test(p.textContent) && t) p.textContent = t.charAt(0).toUpperCase() + t.slice(1); if (a && /this loan/.test(a.textContent)) a.textContent = 'Ask about this account'; }
	function paint() { phone = !Sheet.wide(); D.above(phone); if (!sh || sh.wide === phone) stand(); shell(); size(); if (ONE) look2(all, true); else tell(here, true); climb(); }
	D.draw(function () { words(); if (!drawn) { drawn = true; D.empty(H('back')).appendChild(el('a', 'r-back', [D.icon('left'), el('span', '', 'All assets')], { href: '#' })); lower(); } paint(); });
	[H('back'), document.querySelector('.crumb')].forEach(function (n) { if (n) n.addEventListener('click', function (e) { e.preventDefault(); leave(); }); });
	document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && near && !Sheet.now()) { e.preventDefault(); closer(false); look.focus({ preventScroll: true }); } });
	function begin() { if (near) closer(false); if (ONE) { look2(0, true); if (land) land.heap(heaped = 0); } if (here !== S.here) { tell(S.here, true); F.figure(null); land.fit({ rest: S.here }); refit(); } arrive(); } K.onPlay(begin); begin();
})();
