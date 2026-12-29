/* MA-501, option 1a, The climb: an asset's own page. Its land rises to today, with the thing you own on its island over the top, held to the day it is worth what it says by a light chain.
   The land is 1a/land.js, the thing 1a/thing.js, the facts kit/facts.js; here is what each record's land is made of, where the island hangs, what the walker says, and the page round it.
   A record with one figure has no land: it is an island on calm water (still(), below). */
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
			top.push([TODAY, rest.n]); var owed = part('owed'), i = stops.indexOf(rest), o = [{ id: 'whole', css: 'var(--own)', pts: top, inner: true }]; if (owed && owed.v[i]) o.push({ id: 'owed', css: 'var(--f-owed)', pts: [[rest.x, owed.v[i]], [TODAY, owed.v[i]]], from: rest.x });
			return { t0: first.x, t1: TODAY, sheets: o, ghost: null, owed: owed ? owed.v[i] : 0 };
		}
		if (KIND === 'deposits') {
			top.push([TODAY, rest.n]); var put = first.n, on = [[TODAY, rest.n]].concat(stops.filter(function (q) { return !q.done; }).map(function (q) { return [q.x, q.n]; }));
			return { t0: first.x, t1: last.x, sheets: [{ id: 'grew', css: 'var(--f-grew)', pts: top, step: true, inner: false }, { id: 'in', css: 'var(--own)', pts: [[first.x, put], [TODAY, put]], inner: true }], ghost: { pts: on, step: true, base: put }, put: put };
		}
		var f = S.flows.filter(function (q) { return q.done; }), sum = 0, steps = []; f.forEach(function (q) { sum += q.way === 'out' ? -q.n : q.n; steps.push([q.x, sum]); }); steps.push([TODAY, sum]); top.unshift([f[0].x, f[0].n]); top.push([TODAY, rest.n]);
		return { t0: f[0].x, t1: TODAY, sheets: [{ id: 'grew', css: 'var(--f-grew)', pts: top, inner: true, snow: false }, { id: 'in', css: 'var(--own)', pts: steps, step: true, inner: true }], ghost: null, put: sum };
	}

	/* ---------- the thing, live ---------- */
	function share(id) { var q = F.stop(id), g = q && q.n && q.put != null ? Math.max(0, q.n - q.put) / q.n : 0; return D.hidden ? 0 : g; }
	function gone(id) { if (D.hidden) return 0.5; var q = F.stop(id); return clamp(((q.id === here ? TODAY : q.x) - first.x) / (last.x - first.x), 0, 1); }
	function grow(id) { return D.hidden ? 1 : Math.sqrt(clamp(V(id) / rest.n, 0.05, 1)); }
	var tree = null, built = here, THING = {
		property: { flat: 'house', angle: -0.5, make: function (G) { return Models.debt(G, { what: R.pic === 'flat' ? 'flats' : 'house', tone: TONE }); } },
		deposits: { flat: 'jar', angle: -0.16, more: function () { return gone(here); }, make: function (G) { var o = Models.deposits(G, { r: 3, now: K.all.today, recs: [{ id: 'x', size: 1, when: last.iso, full: gone(here) }] }), n = o.things.x.node; n.scale.setScalar(1.9); n.position.x += 0.42; n.position.z += 0.1; return o; } },
		investments: { flat: 'tree', angle: -0.3, more: function () { return { size: grow(here), up: share(here) }; }, make: function (G) { var o = Models.investments(G, { r: 3, recs: [{ id: 'x', size: 1, up: share(here) }] }), n = o.things.x.node; n.scale.setScalar(grow(here)); tree = n; return o; } },
		cash: { flat: 'boat', angle: -0.35, make: function (G) { return Models.cash(G, { r: 5, recs: [{ id: 'x', size: 1 }] }); } }
	};

	/* ---------- the words of the date the walker is on ---------- */
	function name(q) { return q.id === here && KIND !== 'property' ? 'Today' : q.name; }
	function spoken(id) { var q = F.at(id); return D.plain(q.name + (q.day ? ', ' + q.day : '') + '. ' + q.say + '. ' + (q.line || q.note || '')); }
	var mo = el('b', 'cl-mo'), dy = el('span', 'cl-dy'), prs = el('div', 'cl-prs'), ln = el('p', 'cl-ln'), prev = go('left', 'The date before', -1), next = go('right', 'The next date', 1), home = el('button', 'r-btn cl-home', [D.icon('today', 's'), el('span', '', 'Today')], { type: 'button', 'aria-label': 'Back to today', go: function () { walk(S.here); } });
	function go(ic, label, by) { return el('button', 'cl-go', D.icon(ic), { type: 'button', 'aria-label': label, 'data-stop': by, go: function () { if (ONE) return look2(by > 0 ? 1 : 0); var id = F.next(here, by); if (id) walk(id); } }); }
	/* on a phone the one useful act of a balance that has aged stands on the water, over the sheet */
	var now_ = el('button', 'fx-btn main cl-now', [D.icon('update'), el('span', '', 'Update the balance')], { type: 'button', 'aria-haspopup': 'dialog', go: function (e) { F.chat('Update ' + R.title, e.currentTarget); } });
	var step = el('div', 'cl-step', [prev, el('div', 'cl-at', [mo, dy]), next]), read = el('section', 'cl-read', [step, prs, ln], { 'aria-label': 'The date the walker is on' }), acts = F.actions(), lead = null, head = el('div', 'cl-hd p-fld'), body = el('div', 'cl-bd'), who = F.lead({ plain: true }); who.classList.add('cl-who');
	function tell(id, first_) {
		here = id; var q = F.at(id), a = F.next(id, -1), b = F.next(id, 1); D.put(mo, q.name); D.put(dy, q.day || ''); prev.disabled = !a; next.disabled = !b; home.hidden = id === S.here;
		D.empty(prs); q.pairs.slice(0, 4).forEach(function (p) { prs.appendChild(el('div', 'cl-pr ' + (p[2] === 'up' ? 'grew' : p[2] === 'down' ? 'fell' : p[2] || ''), [el('i', '', null, { 'aria-hidden': 'true' }), el('span', '', p[0]), el('b', '', p[1])])); }); prs.hidden = !q.pairs.length; D.put(ln, q.line || q.note || ''); ln.hidden = !(q.line || q.note);
		if (!first_) { if (asked && asked.id === id && asked.n != null) F.figure.to(asked.n, 'What if, on ' + q.day); else F.figure(id); F.light(id === S.here || !q.done || (id === first.id && KIND !== 'investments') ? q.keys || null : null); D.say(spoken(id)); }
	}
	function walk(id, ms) { if (near) closer(false); asked = null; if (land && id) return land.go(id, ms); }

	/* ---------- the picture ---------- */
	var asked = null, isle = { x: 0, y: 0, k: 1, px: 300, tilt: 0, lift: 0, free: 0 }, SC = null, M = null, tried = null;
	function usable() { return phone || getComputedStyle(side).position !== 'absolute' ? scene.clientWidth : scene.clientWidth - side.offsetWidth - 16; }
	function fit(W, H_, big) {
		if (ONE) { var u = usable(); return big ? { left: 0, edge: W, ground: 124, tall: 1, sunx: Math.round(u * 0.86), sun: 58, hills: 120, gull: 0.3, clouds: [[0.3, 0.34, 130], [0.44, 0.2, 92]] } : { left: 0, edge: W, ground: 156, tall: 1, sunx: Math.round(W * 0.84), sun: 34, hills: 90, gull: 0.34, clouds: [[0.3, 0.3, 120], [0.5, 0.2, 80]] }; }
		var U = usable(); if (big) { var e = KIND === 'deposits' ? U * 0.8 : U * 0.665; return { left: 34, edge: Math.round(e), ground: 52, tall: Math.round((H_ - 52) * (KIND === 'deposits' ? 0.33 : 0.335)), sunx: Math.round(mix(e, U, 0.7)), sun: 56, hills: 190, gull: 0.2, clouds: [[0.1, 0.3, 130], [0.33, 0.17, 92]] }; }
		var e2 = KIND === 'deposits' ? W - 26 : Math.round(W * 0.66); return { left: 14, edge: e2, ground: 80, tall: Math.round(clamp((H_ - 80) * 0.35, 60, 190)), sunx: Math.round(mix(e2, W, KIND === 'deposits' ? 0.4 : 0.62)), sun: 30, hills: 120, gull: 0.3, clouds: [[0.1, 0.26, 120], [0.34, 0.14, 80]] };
	}
	/* where the island hangs: over the land's high end, as high over it as the land is tall there. It sinks and rises with the figure, on the land's own scale */
	function berth() {
		if (ONE) return afloat();
		var b = land.box, U = usable(), px = b.big ? Math.min(KIND === 'deposits' ? 306 : 322, b.H * 0.55) : Math.round(clamp(b.H * 0.42, 130, 236)), top = land.Y(D.hidden ? land.has(TODAY) : rest.n), cx = KIND === 'deposits' ? (b.big ? b.x1 - px * 0.1 : b.W - px * 0.5 - 2) : (b.big ? Math.min(b.x1 + px * 0.27, U - px * 0.5 + 10) : Math.min(b.x1 + px * 0.3, b.W - px * 0.5 + 4)); isle.px = px; isle.x0 = cx - px / 2; isle.y0 = Math.max(b.big ? 6 : -6, top - px - (b.big ? KIND === 'deposits' ? 34 : 24 : KIND === 'deposits' ? 26 : 46)); isle.top = top;
	}
	function hang() {
		if (!thing || !land) return; if (ONE) return sail(); var p = land.pos, d = p <= rest.x ? (rest.x - p) / (rest.x - first.x || 1) : (p - rest.x) / (last.x - rest.x || 1), gonePast = D.hidden ? 0 : land.Y(tried != null ? tried : land.has(p)) - isle.top; land.day(d); thing.hour(d);
		var c = near ? 0 : 1, x = isle.x0 + isle.pull * c, y = Math.max(4, isle.y0 + gonePast * c - isle.lift), k = 1; if (isle.k) { var b = land.box, U = usable(), nx = U / 2 - isle.px / 2, ny = (b.H - (b.big ? 0 : 20)) / 2 - isle.px * 0.52, big = b.big ? 1.42 : 1.3; x = mix(x, nx, isle.k); y = mix(y, ny, isle.k); k = mix(1, big, isle.k); }
		thing.node.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0) scale(' + k.toFixed(4) + ')'; thing.turn(THING[KIND].angle + (near ? isle.tilt : (KIND === 'property' ? -0.4 : -0.24) * (1 - (p - first.x) / (last.x - first.x || 1))) + isle.pull * 0.004); isle.at = { x: x, y: y, k: k };
		var h = thing.hook, half = isle.px / 2, hx = x + half + (h.x * isle.px - half) * k, hy = y + half + (h.y * isle.px - half) * k - 3, ax = land.box.x1 - 7, ay = land.top(M.t1); land.chain(ax, ay - 1, hx, hy, 0.1 + 0.16 * (1 - isle.k), (1 - Math.min(1, isle.k * 2.5)) * (1 - isle.free)); if (L) plates();
	}
	var due = 0; function plates() { if (due) return; due = requestAnimationFrame(function () { due = 0; if (L && land) L.put(tags()); }); }
	function money(n) { return F.money(n); }
	/* at most five names on the picture: the date the walker is on, what the cut end is made of, and the days that mattered */
	function tags() {
		if (land.playing) return []; if (near) return close(); if (ONE) return gauge.tags(); var b = land.box, big = b.big, at = F.at(here), q = F.stop(here), a = [], mid = function (v) { return land.Y(v); }, last_ = here === S.here;
		if (KIND === 'deposits' && here === 'end') return [{ id: 'end', text: 'Yours on ' + last.day.replace(/^\w{3} /, ''), sub: last.say, x: b.x1 - 4, y: land.top(last.x) + (big ? 2 : 4), r: 4, side: 'left' }, { id: 'in', text: 'Put in', sub: first.say, x: b.x0 + 8, y: land.top(first.x) - 34, r: 2, side: 'up' }];
		a.push({ id: 'at', text: last_ && KIND !== 'property' ? (KIND === 'deposits' ? 'Worth today' : 'Worth on ' + short(q)) : at.name + (KIND === 'deposits' ? '' : ' ' + short(q)), sub: q.say, x: land.man.x, y: land.man.y - (big ? 62 : 48) * b.S / 0.86, r: 2, side: 'up' });
		if (KIND === 'property' && last_ && M.owed && !D.hidden) { a.push({ id: 'own', text: 'Yours', sub: money(rest.n - M.owed), x: b.x1 + 8, y: mid((rest.n + M.owed) / 2), r: 3, side: 'right', only: true }, { id: 'owed', text: 'Still owed', sub: money(M.owed), x: b.x1 + 8, y: mid(M.owed / 2), r: 3, side: 'right', only: true }); }
		if (KIND === 'investments' && last_ && !D.hidden) a.push({ id: 'grew', text: 'It grew', sub: money(rest.n - M.put), x: b.x1 + 8, y: mid((rest.n + M.put) / 2) + (big ? 0 : 0), r: 3, side: 'right', only: true }, { id: 'put', text: 'Put in', sub: money(M.put), x: b.x1 + 8, y: mid(M.put * 0.42), r: 3, side: 'right', only: true });
		if (KIND === 'deposits' && here !== 'end') a.push({ id: 'end', text: 'Yours on ' + last.day.replace(/^\w{3} /, ''), sub: last.say, x: b.x1 - 4, y: mix(b.B, land.top(last.x), 0.55), r: 4, side: 'left', go: function () { walk('end'); }, label: 'Walk to the last day' });
		if (big || KIND !== 'investments') FLAGS.forEach(function (f) { if (f.id === here || a.length > 4) return; if (!big && KIND === 'property' && f.id !== first.id) return; a.push({ id: 'f' + f.id, text: f.text, sub: f.sub, x: land.X(f.x) + (big ? 6 : 4), y: land.top(f.x) - (big ? 40 : 32), r: 2, side: 'up', go: F.stop(f.id) ? function () { walk(f.id); } : null, label: F.stop(f.id) ? 'Walk to ' + f.text : '' }); });
		return a;
	}
	function short(q) { return (q.day || '').replace(/^\w{3} /, ''); }
	/* nearer: what the thing itself has to say */
	function close() {
		var b = land.box, p = isle.at, r = isle.px * p.k, cx = p.x + isle.px / 2, cy = p.y + isle.px / 2, a = [], o = (b.big ? 0.4 : 0.3) * r; function put(id, t, s, x, y, sd) { if (!b.big && KIND !== 'property') { x *= 0.8; y = y < 0 ? -1.02 : 0.98; sd = y < 0 ? 'up' : 'down'; } a.push({ id: 'n' + id, text: t, sub: s, x: cx + x * o, y: cy + y * r * 0.5, r: 2, side: sd }); }
		if (KIND === 'property') { if (R.each) put('w', R.each_word || 'Each half', R.each, 0, -0.88, 'up'); if (M.owed) { put('o', 'Yours', money(rest.n - M.owed), 1, -0.1, 'right'); put('l', 'Still owed', money(M.owed), -1, 0.2, 'left'); } }
		if (KIND === 'investments') (F.parts || []).slice(0, 4).forEach(function (q, i) { if (!b.big) { a.push({ id: 'n' + i, text: q.name, sub: q.say || money(q.n), x: b.W * (i % 2 ? 0.75 : 0.25), y: cy + r * (i < 2 ? -0.4 : 0.34), r: 2, side: i < 2 ? 'up' : 'down' }); return; } put(i, q.name, q.say || money(q.n), [-1, 1, -1, 1][i], [-0.45, -0.5, 0.3, 0.34][i], i % 2 ? 'right' : 'left'); });
		if (KIND === 'cash') { put('h', R.whose.split(', ')[1] ? 'Each half' : 'Yours', R.each_half, -1, -0.1, 'left'); put('i', 'Ready to spend', 'Today', 1, -0.1, 'right'); }
		if (KIND === 'deposits') { put('d', 'Days gone', R.days_gone + ' of ' + R.days_in_all, -1, -0.1, 'left'); put('r', 'The rate', R.rate + ' a year', 1, -0.1, 'right'); }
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
	function face() { D.empty(look).appendChild(D.icon(near ? 'away' : 'near')); look.setAttribute('aria-label', near ? 'Step back to the land' : 'Look closer at the ' + { property: 'house', deposits: 'jar', investments: 'tree', cash: 'boat' }[KIND]); look.setAttribute('aria-expanded', String(near)); }
	/* nearer and away: the island comes to the middle, and turns under the finger; the land waits, faded */
	function closer(on) { if (near === on || !land) return; near = on; land.lock = on; hero.classList.toggle('near', on); face(); isle.tilt = 0; var from = isle.k, to = on ? 1 : 0; land.move('isle', 380, function (p) { isle.k = mix(from, to, soft(p)); }, function () { plates(); }); D.say(on ? 'Closer. Drag to turn it.' : spoken(here)); }

	function climb() {
		M = ONE ? null : made(); if (land) land.off(); if (L) L.free(); L = null; D.empty(scene); near = false; hero.classList.remove('near'); isle.k = 0; isle.pull = 0; isle.free = isle.lift = 0; tried = null; face();
		land = window.Climb(ONE ? { host: scene, still: true, sea: 'wide', tone: TONE, seed: R.pic, t0: 0, t1: 1, now: 1, rest: here, stops: [{ id: here, x: 1 }], sheets: [], marks: [], fit: fit, say: spoken, hidden: D.hidden } : { host: scene, tone: TONE, seed: R.pic, t0: M.t0, t1: M.t1, now: TODAY, rest: here, stops: stops.filter(function (q) { return q.n != null; }).map(function (q) { return { id: q.id, x: q.x }; }), sheets: M.sheets, ghost: M.ghost, marks: flags(), fit: fit, label: 'Walk along the land, date by date', say: spoken, hidden: D.hidden });
		var y = scene.appendChild(el('div', 'cl-years', null, { 'aria-hidden': 'true' })); view = { years: y }; berth(); if (ONE) water(); else years(y);
		if (thing) { scene.appendChild(thing.node); thing.size(isle.px); thing.again(); } else thing = window.Thing(Object.assign({ host: scene, size: isle.px, tone: TONE }, THING[KIND])); if (ONE) view.front && scene.appendChild(view.front); scene.appendChild(look); scene.appendChild(ONE ? now_ : home); spot(); L = D.labels(scene, [], { avoid: avoid }); wire(); hang(); thing.ready(function () { hang(); plates(); });
	}
	function spot() { look.style.left = (phone ? 12 : usable() - 52) + 'px'; look.style.top = (phone ? 10 : 16) + 'px'; home.style.left = (phone ? 64 : 16 + H('back').offsetWidth + 8) + 'px'; home.style.top = (phone ? 10 : 16) + 'px'; }
	/* the ground says the years, and one line how to read the picture */
	function years(host) {
		D.empty(host); var b = land.box, a = Math.ceil(M.t0 / 12), z = Math.floor(M.t1 / 12), i, gap = (b.x1 - b.x0) / (M.t1 - M.t0) * 12, by = gap > 56 ? 1 : 2; host.style.top = b.B + 'px'; for (i = z; i >= a; i -= by) if (land.X(i * 12) > b.x0 + 12) host.appendChild(el('span', 'yr', String(i), { css: 'left:' + land.X(i * 12).toFixed(1) + 'px' }));
		host.appendChild(el('span', 'ky', D.hidden ? 'Heights are not drawn to the figures' : b.big ? READ[KIND][0] : READ[KIND][1], { css: 'left:' + (b.big ? 16 : 14) + 'px' }));
	}
	var READ = { property: ['Height: its worth, from £0. Straight folds between dates, level since the last.', 'Height: its worth, from £0'], deposits: ['Height: its worth, from ' + R.value.charAt(0) + '0. Pale paper is still to come, fixed by its terms.', 'Height: its worth. Pale: still to come'], investments: ['Height: its worth, from ' + R.value.charAt(0) + '0. Straight folds between two balances.', 'Height: its worth, from ' + R.value.charAt(0) + '0'] };
	function wire() {
		land.on('frame', function () { hang(); }); land.on('move', function (id) { if (land.playing) return; tell(id); if (!asked) tried = null; if (tree && !D.hidden) { tree.scale.setScalar(grow(id)); thing.draw(); } free(id === 'end' && KIND === 'deposits'); plates(); }); land.on('let', function () { if ((KIND === 'investments' || KIND === 'deposits') && built !== here) { built = here; thing.again(); } plates(); }); land.on('theme', function () { hang(); });
		land.on('pull', function (dx, end) { if (ONE && !near) { if (!end) swept = dx; else { if (Math.abs(swept) > 36) look2(swept < 0 ? 1 : 0); swept = 0; } } if (near) { if (end) return; if (isle.was == null) isle.was = isle.tilt; isle.tilt = clamp(isle.was + dx * 0.007, -2.6, 2.6); } else if (!end) isle.pull = clamp(dx * 0.22, -30, 30); if (end) { isle.was = null; var f = isle.pull; if (f) land.move('pull', 320, function (p) { isle.pull = f * (1 - soft(p)); }); } hang(); });
		land.on('press', function (e) { var p = isle.at, r = isle.px * p.k, on = Math.hypot(e.x - p.x - isle.px / 2, e.y - p.y - isle.px / 2) < r * 0.44; if (near) return closer(false); if (on) return closer(true); if (e.land) walk(e.id); });
	}
	/* the last day of a deposit: the chain lets go, and the island is yours */
	function free(on) { var a = isle.free, b = on ? 1 : 0; if (a === b) return; land.move('free', on ? 520 : 260, function (p) { isle.free = mix(a, b, Math.min(1, p * 2)); isle.lift = mix(a, b, soft(p)) * (land.box.big ? 26 : 14); }); }
	function refit() { if (!land || !scene.clientHeight) return; near = false; land.lock = false; isle.k = 0; hero.classList.remove('near'); face(); land.fit(); berth(); thing.size(isle.px); scene.insertBefore(thing.node, view.years.nextSibling); if (ONE) water(); else years(view.years); spot(); hang(); plates(); }

	/* What if: the land's edge as it would be, in dashes, and the island goes to that height */
	function tryIt(q) {
		if (!land) return; asked = q || null; if (near) closer(false); if (q && here !== q.id && F.stop(q.id)) land.go(q.id, 260); else if (q && q.n != null) F.figure.to(q.n, 'What if, on ' + F.stop(here).day); else if (!q) F.figure(here); var was = tried == null ? land.has(land.pos) : tried, to = q ? q.n : null, i;
		if (!q) land.sketch(null); else { var pts = []; stops.forEach(function (s, k) { if (KIND !== 'deposits' && s.x < rest.x) { if (stops[k + 1] && stops[k + 1].x >= rest.x) pts.push([s.x, s.n]); return; } if (KIND === 'deposits' && s.x < rest.x) return; pts.push([s.x, q.all[k]]); }); if (KIND !== 'deposits') pts.push([TODAY, q.n]); land.sketch(pts, KIND === 'deposits'); }
		var goal = to == null ? land.has(F.stop(here).x) : to; if (D.hidden) return; land.move('try', 220, function (p) { tried = p < 1 || to != null ? mix(was, goal, soft(p)) : null; });
	}


	/* ---------- one figure on record: no land can be drawn. The island floats on calm water, its turf as high up the tide post as its share of all the cash ---------- */
	var all = 0, swept = 0, gauge = null, C = R.context || null, WHOLE = C ? +C.value.replace(/[^\d.]/g, '') : 0, PART = C ? rest.n / WHOLE : 0.3;
	function afloat() { var b = land.box, U = usable(), px = b.big ? 352 : Math.round(clamp(b.H * 0.42, 150, Math.min(246, b.W * 0.62))); isle.px = px; isle.x0 = (b.big ? U * 0.53 : b.W - px / 2 - 4) - px / 2; isle.water = b.B + (b.big ? 46 : 34); isle.tall = isle.water - (b.big ? 104 : 92); }
	function level() { return isle.water - isle.tall * (D.hidden ? 0.3 : PART); }
	function sail() {
		land.day(D.dark() ? 0.26 : 0.56); thing.hour(0.5); var x = isle.x0 + isle.pull * (near ? 0 : 1), y = level() - thing.turf * isle.px + isle.lift, k = 1, U = usable(), b = land.box; if (isle.k) { var nx = U / 2 - isle.px / 2, ny = (b.H - (b.big ? 0 : 30)) / 2 - isle.px * 0.52; x = mix(x, nx, isle.k); y = mix(y, ny, isle.k); k = mix(1, b.big ? 1.42 : 1.22, isle.k); }
		thing.node.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0) scale(' + k.toFixed(4) + ')'; thing.turn(THING.cash.angle + (near ? isle.tilt : 0) + isle.pull * 0.004); isle.at = { x: x, y: y, k: k }; if (view.front) view.front.style.opacity = 1 - Math.min(1, isle.k * 3); land.chain(0, 0, 40, 0, 0, 0); if (L) plates();
	}
	/* the water in front of it, the post it is read on, and the other accounts as quiet islands on the horizon */
	function water() {
		var b = land.box, W = b.W, H_ = b.H, w = isle.water, i, d = 'M-10 ' + w, x = -10, step_ = b.big ? 46 : 36, post = b.big ? 74 : 40, y1 = w - isle.tall, yl = level(), old = scene.querySelectorAll('.cl-front, .cl-post, .cl-far3'); old.forEach(function (n) { n.remove(); });
		while (x < W + 10) { d += ' q' + step_ / 2 + ' ' + -step_ / 6 + ' ' + step_ + ' 0'; x += step_; } view.front = sv('svg', { 'class': 'cl-front', width: W, height: H_, viewBox: '0 0 ' + W + ' ' + H_, 'aria-hidden': 'true' }, [sv('path', { d: d + ' V' + H_ + ' H-10 Z', 'class': 'f0' }), sv('path', { d: d, 'class': 'f1' })]);
		var g = [], n = 10; if (C && !D.hidden) { g.push(sv('path', { d: 'M' + post + ' ' + (w + 16) + ' V' + (y1 - 10), 'class': 'ph' }), sv('path', { d: 'M' + post + ' ' + (w + 16) + ' V' + (y1 - 10), 'class': 'p' })); for (i = 0; i <= n; i++) g.push(sv('path', { d: 'M' + (post - (i % 5 ? 5 : 9)) + ' ' + (w - isle.tall * i / n).toFixed(1) + ' h' + (i % 5 ? 10 : 18), 'class': 't' })); g.push(sv('path', { d: 'M' + post + ' ' + w + ' V' + yl.toFixed(1), 'class': 'mine' }), sv('path', { d: 'M' + post + ' ' + (yl - 3).toFixed(1) + ' V' + y1, 'class': 'rest' }), sv('path', { d: 'M' + (post + 12) + ' ' + yl.toFixed(1) + ' H' + (isle.x0 + isle.px * 0.06).toFixed(1), 'class': 'lead' })); }
		var P = sv('svg', { 'class': 'cl-post' + (all ? ' all' : ''), width: W, height: H_, viewBox: '0 0 ' + W + ' ' + H_, 'aria-hidden': 'true' }, g), far = el('div', 'cl-far3' + (all ? ' all' : ''), null, { 'aria-hidden': 'true' }), many = C ? C.accounts - 1 : 0, s = b.big ? 92 : 58, spots = b.big ? [0.2, 0.31, 0.83] : [0.2, 0.33, 0.93]; for (i = 0; i < many; i++) { var q = window.Thing.paper('bare'); q.style.cssText = 'width:' + s + 'px;height:' + s + 'px;left:' + (spots[i % 3] * usable() - s / 2).toFixed(1) + 'px;top:' + (b.B - s * (0.62 + 0.05 * (i % 2))).toFixed(1) + 'px'; far.appendChild(q); }
		scene.insertBefore(far, thing ? thing.node : null); scene.insertBefore(P, far); if (thing) scene.insertBefore(view.front, thing.node.nextSibling); view.post = P; view.far = far;
		gauge = { tags: function () {
			if (!C || D.hidden) return []; var a = [{ id: 'mine', text: 'This account', sub: rest.say, x: post + 8, y: yl, r: 3, side: 'right' }, { id: 'all', text: 'All the cash', sub: C.value, x: post + 8, y: y1, r: 3, side: 'right', go: function () { look2(all ? 0 : 1); }, label: all ? 'Back to this account' : 'Show all the cash' }]; if (all) a.push({ id: 'rest', text: 'The other ' + ['', 'one', 'two', 'three', 'four', 'five'][many], sub: C.rest, x: post + 8, y: (yl + y1) / 2, r: 3, side: 'right' }); return a;
		} };
	}
	/* two things to look at: this account, and all the cash it is part of */
	function look2(v, quiet) {
		if (near) closer(false); all = v; prev.disabled = !v; next.disabled = !!v || !C; prev.setAttribute('aria-label', 'This account'); next.setAttribute('aria-label', 'All the cash'); home.hidden = true; D.put(mo, v ? 'All the cash' : 'This account'); D.put(dy, v ? 'you can use now' : R.as_of_age); D.empty(prs);
		(v ? [['This account', rest.say, 'in'], ['The other ' + (C.accounts - 1) + ' accounts', C.rest, ''], ['Together', C.value, '']] : [['Each half', R.each_half, 'in'], ['Its share of the cash', C ? C.this_pct : '', '']]).forEach(function (p) { if (p[1]) prs.appendChild(el('div', 'cl-pr ' + p[2], [el('i', '', null, { 'aria-hidden': 'true' }), el('span', '', p[0]), el('b', '', p[1])])); });
		D.put(ln, v ? 'What each of the others holds is on its own page.' : 'One balance is on record, from ' + rest.day + '. With a second, its change could be drawn.'); if (view && view.post) { view.post.classList.toggle('all', !!v); view.far.classList.toggle('all', !!v); plates(); }
		if (quiet) return; if (v) F.figure.to(WHOLE, 'in ' + C.accounts + ' accounts'); else F.figure(null); if (lead) { var ov = lead.querySelector('.fx-over'), ti = lead.querySelector('.fx-title'); if (ti) D.put(ti, v ? 'All the cash' : R.title); if (ov) D.put(ov, v ? 'Cash the household can use now' : R.over); [].forEach.call(sh.node.querySelectorAll('.fx-who, .fx-figs > .p-pen'), function (n) { n.style.visibility = v ? 'hidden' : ''; }); } F.light(v ? 'share' : null); D.say(v ? 'All the cash: ' + C.value + ' in ' + C.accounts + ' accounts. This one is ' + C.this_pct + ' of it.' : R.title + ', ' + rest.say);
	}

	/* ---------- the arrival, once: the island comes down from the middle, the land unrolls under it, the figure climbs with it ---------- */
	function arrive() {
		if (K.reduced() || !land) { hero.classList.remove('wait'); return; } hero.classList.add('wait'); setTimeout(function () { hero.classList.remove('wait'); }, 2500); thing.ready(function () {
			var f = lead && lead.fig, from = ONE ? 0 : land.has(first.x), to = rest.n; land.playing = true; plates(); isle.k = 1; hero.classList.remove('wait'); land.play(860).then(function () { land.playing = false; plates(); }); land.move('isle', 860, function (p) { isle.k = p < 0.16 ? 1 : 1 - (function (q) { return q < 0.5 ? 4 * q * q * q : 1 - Math.pow(-2 * q + 2, 3) / 2; })((p - 0.16) / 0.84); }); if (f && !D.hidden) K.roll(f, from, to, money, 860);
		});
	}
	/* and away again: the land rolls up, the island comes back to the middle */
	function leave() { if (K.reduced() || !land || land.playing) return; if (near) closer(false); land.playing = true; plates(); var a = isle.k; K.play(land.stage.querySelector('.cl-roll'), [{ clipPath: 'inset(-40px 0 0 -20px)' }, { clipPath: 'inset(-40px 100% 0 -20px)' }], 420, { fill: 'forwards' }).then(function () { }); land.move('isle', 420, function (p) { isle.k = mix(a, 1, soft(p)); }).then(function () { setTimeout(function () { land.playing = false; land.fit(); berth(); hang(); arrive(); }, 380); }); }

	/* ---------- the page round it ---------- */
	var at0 = 0, low = 0, tall = 'low', tail = 0, later = 0;
	function size() {
		phone = !Sheet.wide(); var s = K.scroller; hero.style.height = hero.style.marginBottom = scene.style.height = scene.style.transform = ''; if (!phone || !s) return;
		at0 = Math.round(hero.getBoundingClientRect().top - s.getBoundingClientRect().top + s.scrollTop); var full = s.clientHeight, seen = full - at0 - (low = sh ? sh.px('low') : 200) + 34; hero.style.height = full + 'px'; tail = Math.min(0, at0 + hero.offsetHeight - s.scrollHeight); scene.style.height = Math.max(300, seen) + 'px'; room(tall);
	}
	function room(h) { if (!phone) return; var full = K.scroller.clientHeight; clearTimeout(later); hero.style.height = (h === 'low' || K.device === 'iphone' ? full - at0 : full) + 'px'; hero.style.marginBottom = tail + 'px'; }
	function lift(h) {
		if (!phone || !K.scroller || h === 'full') return; var s = K.scroller, up = h !== 'low', y = up && K.device !== 'iphone' ? at0 : 0, was = scene.offsetHeight, now = Math.max(280, s.clientHeight - at0 + y - sh.px(h) + 34); clearTimeout(later); if (up) room(h); else later = setTimeout(function () { room('low'); }, K.reduced() ? 0 : 480);
		if (Math.abs(now - was) > 2) { scene.style.height = now + 'px'; again(); if (!K.reduced()) K.play(scene, [{ transform: 'translateY(' + (was - now) + 'px)' }, { transform: 'none' }], 420, { easing: K.ease.sheet }); } if (Math.abs(s.scrollTop - y) > 1) s.scrollTo({ top: y, behavior: K.reduced() ? 'auto' : 'smooth' });
	}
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
	function begin() { if (near) closer(false); if (ONE) look2(0, true); if (here !== S.here) { tell(S.here, true); F.figure(null); land.fit({ rest: S.here }); refit(); } arrive(); } K.onPlay(begin); begin();
})();
