/* MA-505, option d1: a credit card. It has no end to walk to, so it is a tide: the sea comes in with a statement, as high as what is owed, and goes out when it is paid. The card rides it on a raft,
   and rests on dry sand when nothing is owed. The finger moves through the days; the post says how high. What the next statement will bring is not drawn, for it is not known. */
(function () {
	'use strict';
	var K = window.K, D = window.D, P = window.Paper, el = D.el, sv = P.sv, pt = P.pt, r1 = P.r1, clamp = P.clamp, mix = P.mix, R = K.data, st = {}, ev = {}, page = null, map = null;
	R.stats.rows.forEach(function (r) { st[r.id] = r; }); R.events.rows.forEach(function (r) { ev[r.id] = r; }); var owed = +st.statement.say.replace(/[^\d.]/g, ''), least = +st.minimum.say.replace(/[^\d.]/g, '');
	/* the days from the statement to the next one */
	var M = { Jan: 0, Feb: 1, Mar: 2, Apr: 3, May: 4, Jun: 5, Jul: 6, Aug: 7, Sep: 8, Oct: 9, Nov: 10, Dec: 11 }; function day(s) { var q = s.match(/(\d+) (\w{3})/); return Math.round(Date.UTC(2026, M[q[2]], +q[1]) / 864e5); } function sayDay(d) { var x = new Date(d * 864e5); return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][x.getUTCDay()] + ' ' + x.getUTCDate() + ' ' + Object.keys(M)[x.getUTCMonth()]; }
	var first = day(st.statement.note), paid = day(ev.paid.title), last = day(ev.next.title), t = [], v = [], d; for (d = first; d <= last; d++) { t.push(d); v.push(d < paid ? owed : 0); } var STOPS = [first, paid, last];

	function Tide(o) {
		var c = { at: o.at, pos: o.at, playing: false }, ears = {}, w = null, G = {}, thing = null, pos = o.at, kn = 0, tilt = 0, lift = 1, walks = false;
		c.on = function (k, f) { (ears[k] = ears[k] || []).push(f); return c; }; function say(k, a, b) { (ears[k] || []).forEach(function (f) { f(a, b); }); }
		/* how high the sea stands on a day, 0 to 1: it goes out on the day it was paid */
		function level(p) { return D.hidden ? 0.5 : 1 - P.smooth(p - paid + 1); } c.level = level;
		function sand(x) { var q = G.beach, i; for (i = 1; i < q.length; i++) if (x <= q[i][0]) { var a = q[i - 1], b = q[i]; return G.z - mix(a[1], b[1], P.smooth((x - a[0]) / (b[0] - a[0])) * 0.6 + (x - a[0]) / (b[0] - a[0]) * 0.4); } return G.z + 60; }
		function fit(W, H, big) {
			var U = big ? o.use() : W, room = H - (big ? 150 : 140), tall = big ? Math.round(Math.min(150, room * 0.35)) : Math.round(clamp(room * 0.36, 60, 134)), T = tall / 150; Object.assign(G, { use: U, z: room, tall: tall, px: big ? Math.round(Math.min(262, room * 0.61)) : Math.round(clamp(room * 0.56, 96, 206)), rx: U * (big ? 0.535 : 0.56), gx: U * (big ? 0.83 : 0.87), S: big ? 1 : 0.8 });
			G.beach = [[-80, 214 * T], [0, 196 * T], [U * 0.12, 166 * T], [U * 0.2, 112 * T], [U * 0.29, 40 * T], [U * 0.37, 9 * T], [U * 0.5, 5], [U * 0.66, 0], [U * 0.74, -12], [U * 0.88, -32], [U * 1.1, -46], [W + 120, -60]];
			return { ground: H - room + tall + (big ? 26 : 20), sunx: Math.round(U * 0.3), sun: big ? 50 : 30, noon: 1.3, walker: G.S, clouds: [[0.5, 0.3, 120], [0.68, 0.56, 90], [0.1, 0.24, 70]], gull: big ? 0.4 : 0, cams: [-30, 30], hills: [{ f: 0.3, high: big ? 92 : 62, wide: big ? 80 : 54, cls: 'a', end: U * 0.5 }] };
		}
		function draw() {
			var W = w.W, H = w.H, big = w.big, Z = G.z, hz = w.B, U = G.use, defs, i, x, dd;
			/* the far sea, which does not move, and the sun's road on it */
			var far = w.plane(0.3, 'w-sea'); w.sea(far, -60, hz); w.road(hz);
			/* the post, in the sea: from nothing up to the statement */
			var gp = w.plane(1, 't-post'), top = Z - G.tall, marks = ''; for (i = 0; i <= 6; i++) marks += 'M' + pt(G.gx - 5, Z - G.tall * i / 6) + ' h10 '; w.svg(gp, '', G.gx - 30, G.gx + 30, top - 30, G.tall + 90, [sv('path', { d: 'M' + pt(G.gx, Z + 50) + ' V' + (top - 18), 'class': 'tp-h' }), sv('path', { d: 'M' + pt(G.gx, Z + 50) + ' V' + (top - 18), 'class': 'tp' })].concat(D.hidden ? [] : [sv('path', { d: marks, 'class': 'tp-m' }), sv('path', { d: 'M' + pt(G.gx - 12, top) + ' h24', 'class': 'tp-t' })]));
			/* the sea that comes in and goes out: behind the sand, in front of the far one */
			G.tide = w.plane(1, 't-sea').n; G.in = G.tide.appendChild(el('div', 't-in')); G.in.appendChild(water('back', Z, W, [[0, 'tw0'], [15, 'tw1'], [40, 'tw2']]));
			G.seat = w.stage.appendChild(el('div', 'w-seat')); G.fr = w.plane(1, 't-front').n; G.in2 = G.fr.appendChild(el('div', 't-in')); G.in2.appendChild(water('front', Z + 7, W, [[0, 'tf0']]));
			/* the sand, cut through, with the line the last tide left on it */
			var pl = w.plane(1, 't-sand'), pts = []; for (x = -80; x <= W + 100; x += 8) pts.push([x, sand(x)]); dd = 'M' + pts.map(function (q) { return pt(q[0], q[1]); }).join(' L'); defs = sv('defs'); var wet = [], dry = 1e9; pts.forEach(function (q) { if (q[1] >= Z - G.tall - 1) wet.push(q); }); var wl = 'M' + wet.map(function (q) { return pt(q[0], q[1] + 5); }).join(' L');
			function band(by, cls) { var e = 'M' + pt(-80, H + 6); pts.forEach(function (q, j) { e += ' L' + pt(q[0], Math.min(H + 6, q[1] + by + 5 * Math.sin(q[0] / 60 + by) + (q[0] > 0 ? q[0] * 0.01 : 0))); }); return sv('path', { d: e + ' V' + (H + 6) + ' Z', 'class': cls }); }
			w.svg(pl, '', -80, W + 100, Z - G.beach[0][1] - 20, H, [defs, sv('path', { d: dd + ' V' + (H + 8) + ' H-80 Z', 'class': 'sd-sh', filter: w.blur(defs, 6, [-90, Z - 260, W + 220, H]) }), sv('path', { d: dd + ' V' + (H + 6) + ' H-80 Z', 'class': 'sd0' }), band(22, 'sd1'), band(56, 'sd2'), band(104, 'sd3')]);
			G.wet = w.svg(pl, 't-wet', -80, W + 100, Z - G.beach[0][1] - 20, H, [sv('path', { d: wl, 'class': 'sd-w' }), sv('path', { d: wl, 'class': 'sd-wl' })]); w.svg(pl, '', -80, W + 100, Z - G.beach[0][1] - 20, H, [sv('path', { d: dd, 'class': 'sh-e' })]);
			if (!D.hidden) { var zx = U * 0.68; w.svg(pl, '', zx - 20, W + 100, Z - 6, 12, [sv('path', { d: 'M' + pt(zx, Z) + ' H' + (W + 90), 'class': 'tz' })]); }
			/* grass on the dune, shells on the sand */
			var gr = '', R2 = P.dice(41); for (i = 0; i < (big ? 15 : 9); i++) { x = U * (0.005 + 0.2 * R2()); var gy = sand(x) + 3, h = (big ? 20 : 14) * (0.6 + 0.7 * R2()); gr += 'M' + pt(x - 2, gy) + ' q' + r1(-h * 0.1) + ' ' + r1(-h * 0.6) + ' ' + r1(-h * 0.45 * R2()) + ' ' + r1(-h) + ' q' + r1(h * 0.35) + ' ' + r1(h * 0.4) + ' ' + r1(h * 0.36) + ' ' + r1(h) + ' Z '; } w.svg(pl, '', -10, U * 0.3, Z - G.beach[0][1] - 40, 160, [sv('path', { d: gr, 'class': 'sd-g' })]);
			G.who = P.walker(w.stage, w.S, w.night);
			var ml = []; [[0.16, -0.72, 0.2], [0.66, -0.98, 0.26], [0.95, -0.8, 0.2]].forEach(function (q) { ml.push([U * q[0], Z + G.tall * q[1], U * q[2], 11, 0.5]); }); P.mist(w, w.plane(0.6, 'w-low'), '', -200, W + 200, hz - 30, 120, ml); G.fog = P.mist(w, w.plane(1.2, 't-fog'), '', -200, W + 200, hz - 40, H - hz, [[U * 0.92, Z - G.tall * 0.42, U * 0.24, G.tall * 0.4], [U * 0.84, Z - G.tall * 0.8, U * 0.24, G.tall * 0.2], [U * 0.9, Z - 4, U * 0.28, 26]]); P.near(w, 1.8, 'n1', 'cardnear', big ? 46 : 44, big ? 20 : 22, big ? 34 : 24, big ? 220 : 150); seat();
		}
		function water(kind, y, W, list) { var a = -140, b = W + 200, s = kind === 'back' ? 34 : 44, h = G.tall + 260; return sv('svg', { width: b - a, height: h, viewBox: a + ' ' + (y - 12) + ' ' + (b - a) + ' ' + h, style: 'left:' + a + 'px;top:' + (y - 12) + 'px', 'aria-hidden': 'true' }, list.map(function (q, i) { var x = a - i * 13, dd = 'M' + pt(x, y + q[0]); while (x < b) { dd += ' q' + s / 2 + ' ' + r1(-s / 4.6) + ' ' + s + ' 0'; x += s; } return sv('path', { d: dd + ' V' + (y + h) + ' H' + a + ' Z', 'class': q[1] }); })); }
		function seat() { if (thing) { G.seat.appendChild(thing.node); thing.size(G.px); thing.again(); } else { thing = c.thing = window.Thing({ host: G.seat, size: G.px, what: 'raft', country: 'UK', tone: 'hero', onswap: function () { w.paint(); say('frame'); }, angle: -0.36, pitch: 0.2 }); thing.ready(function () { w.paint(); say('frame'); }); } }

		var lastx = null; function frame() {
			var L = level(pos) * lift, Z = G.z, px = G.px, U = G.use; c.L = L; w.cam = ((pos - first) / (last - first) - 0.5) * 44 * (1 - kn); w.day = clamp(0.16 + 0.66 * (1 - L), 0, 1);
			G.in.style.transform = G.in2.style.transform = 'translate3d(' + r1((L - 1) * 26) + 'px,' + (-L * G.tall).toFixed(2) + 'px,0)'; G.wet.style.opacity = r1(10 * (1 - L) * 1.0) / 10;
			/* the raft floats where there is water for it, and rests on the sand where there is not */
			var rx = G.rx + (w.big ? 20 : 0) * L, bed = sand(rx) - Z - px * 0.07, sea = -L * G.tall + 2, y = Z + Math.min(bed, sea) - (thing.turf - 0.5) * px, k = 1, x = rx - w.cam, lean = P.smooth(1 - (bed - sea) / 26) * 0.07; if (kn) { x = mix(x, U / 2, kn); y = mix(y, w.H * (w.big ? 0.44 : 0.42), kn); k = mix(k, w.big ? 1.42 : 1.3, kn); }
			G.seat.style.zIndex = kn > 0.3 ? 3 : ''; thing.node.style.transform = 'translate3d(' + (x - px / 2).toFixed(1) + 'px,' + (y - px / 2).toFixed(1) + 'px,0) rotate(' + (lean * (1 - kn)).toFixed(4) + 'rad) scale(' + k.toFixed(4) + ')'; thing.turn(-0.36 + tilt + (1 - kn) * L * 0.16); thing.hour(Math.round(w.day * 24) / 24); c.isle = { x: x, y: y, k: k, r: px * k / 2 };
			/* the walker keeps his feet dry: up the beach while the sea is in, down to the raft when it has gone */
			var mx = mix(U * (w.big ? 0.262 : 0.235), U * (w.big ? 0.1 : 0.1), P.smooth(L * 1.05)), my = sand(mx), sl = (sand(mx + 8) - sand(mx - 8)) / 16; c.man = { x: mx - w.cam, y: my }; G.who.go(mx, walks && lastx !== null && Math.abs(lastx - mx) > 0.02, sl * 0.7); lastx = mx; G.who.light(w.day); G.who.man.style.transform = 'translate3d(' + r1(c.man.x) + 'px,' + r1(my) + 'px,0)'; G.who.man.style.opacity = 1 - kn; G.who.glow.style.transform = 'translate3d(' + r1(c.man.x + 18 * w.S) + 'px,' + r1(my - 20 * w.S) + 'px,0)'; G.who.glow.style.opacity = (1 - kn) * (w.night ? 1 : 0.4);
			G.fog.style.opacity = r1(10 * P.smooth(P.part(pos, last - 7, last))) / 10; c.pos = pos; say('frame');
		}
		function step(by) { var m = clamp(Math.round(pos), first, last); if (m !== c.at) { c.at = m; say('step', m, by); } } function rest() { walks = false; G.who.stand(); w.paint(); say('rest', c.at); }
		c.go = function (m, ms) { m = clamp(Math.round(m), first, last); if (kn) c.near(false); var a = pos; walks = true; if (c.at !== m) { c.at = m; say('step', m); } if (Math.abs(a - m) < 0.01) { rest(); return Promise.resolve(); } var cross = (a < paid) !== (m < paid); return w.move('walk', ms == null ? (cross ? 860 : 420) : ms, function (p) { pos = p >= 1 ? m : cross ? sea(a, m, p) : mix(a, m, P.inout(p)); }, rest); };
		/* most of the time of a move is given to the day the sea goes out on */
		function sea(a, b, p) { var lo = paid - 1, hi = paid, s = a < b ? [a, lo, hi, b] : [a, hi, lo, b], q = [0, 0.16, 0.86, 1], i; if (a < b ? a > lo : a < hi) s[1] = a; for (i = 1; i < 4; i++) if (p <= q[i]) return mix(s[i - 1], s[i], i === 2 ? (p - q[1]) / (q[2] - q[1]) : P.part(p, q[i - 1], q[i])); return b; }
		c.set = function (m) { w.halt('walk'); if (kn) c.near(false); walks = true; pos = clamp(m, first, last); w.wake(); step(); };
		var grab = null, hand = {
			start: function () { if (kn) { grab = { tilt: tilt }; return; } w.halt('walk'); walks = true; grab = { at: pos }; }, pan: function (p, q) { if (!grab) return; if (kn) { tilt = clamp(grab.tilt + q.x * 0.008, -2.8, 2.8); w.wake(); return; } pos = clamp(grab.at - q.x / G.use * (last - first) * 1.15, first, last); if (K.reduced()) pos = Math.round(pos); w.wake(); step('hand'); },
			up: function (p, q) { if (!grab) return; if (kn) { var a = tilt, s = clamp(q.v, -2, 2); w.move('spin', 420, function (u) { tilt = clamp(a + s * 0.7 * P.out(u), -2.8, 2.8); }); return; } var to = clamp(pos - q.v * 200 / G.use * 30, first, last), near = to; STOPS.forEach(function (z) { if (Math.abs(z - to) < 3.2) near = z; }); grab = null; var ms = Math.round(near); c.go(ms, (pos < paid - 0.02) !== (ms < paid) ? 620 : 260); },
			press: function (p) { var I = c.isle; if (kn) { c.near(false); return; } if (Math.hypot(p.x - I.x, p.y - I.y) < I.r * 0.72) { c.near(true); return; } c.go(p.x > G.use * 0.5 ? (c.at < paid ? paid : last) : (c.at > paid ? paid : first)); }
		};
		c.near = function (on) { on = !!on; if (on === !!c.close) return; c.close = on; w.stage.classList.toggle('near', on); var a = kn, b = on ? 1 : 0, s = tilt; w.move('near', on ? 380 : 320, function (p) { kn = mix(a, b, P.out(p)); if (!on) tilt = s * (1 - P.out(p)); }, function () { say('frame'); }); say('near', on); };
		/* the arrival is the whole story of a statement: the sea is in, the card on it; it is paid, and the sea goes out */
		c.arrive = function (ms) { if (K.reduced()) return Promise.resolve(); w.still(); c.close = false; c.playing = true; w.stage.classList.remove('near'); kn = 1; pos = first; walks = true; return w.move('walk', ms || 880, function (p) { kn = 1 - P.cubic(P.part(p, 0, 0.42)); pos = p >= 1 ? paid : mix(paid - 1, paid, P.part(p, 0.3, 1)); if (p >= 1) kn = 0; }, function () { c.playing = false; c.at = paid; rest(); }); };
		c.leave = function () { if (K.reduced()) return Promise.resolve(); c.playing = true; var a = kn; say('frame'); return w.move('near', 400, function (p) { kn = mix(a, 1, P.inout(p)); lift = 1; }); };
		c.fit = function () { w.still(); kn = tilt = 0; c.close = false; pos = c.at; w.build(); w.paint(); };
		c.avoid = function () { var I = c.isle, a = []; if (!I || c.close) return a; a.push({ l: I.x - I.r * 0.78, r: I.x + I.r * (w.big ? 0.72 : 0.6), t: I.y - I.r * 0.72, b: I.y + I.r * 0.4 }, { l: c.man.x - 14, r: c.man.x + 20, t: c.man.y - 56 * w.S, b: c.man.y }); return a; };
		c.mark = function () { return { x: G.gx - w.cam, top: G.z - G.tall, zero: G.z }; }; c.raft = function () { return G.px; };
		c.off = function () { w.off(); if (thing) thing.off(); }; w = window.World({ host: o.host, css: o.css, seed: 'card', cls: 'tide', fit: fit, draw: draw, frame: frame, hand: hand, theme: function () { say('theme'); } }); w.build(); return c;
	}

	/* ---------- the words ---------- */
	function at(k) {
		var q = { name: k === first ? 'Statement' : k === paid ? 'Paid in full' : k === last ? 'Next statement' : sayDay(k), day: k === first || k === paid || k === last ? sayDay(k) : k < paid ? st.minimum.note : 'clear', fig: k === last ? 'Not known' : K.pounds(v[k - first]), note: k === last ? 'until it is read in' : k < paid ? 'owed on ' + sayDay(k) : R.valueNote, keys: k === first ? 'statement minimum' : k === paid ? 'paid' : k === last ? 'next' : '', yours: k >= paid && k < last };
		q.sub = k < paid ? 'At least ' + st.minimum.say + ', ' + st.minimum.note : 'It was ' + st.statement.say + ' on ' + st.statement.note.split('Sun ').join('');
		q.pairs = k < paid ? [['Statement', st.statement.say, 'a'], ['At least', st.minimum.say, 't'], ['Due', ev.statement.note.split('due ')[1], 't']] : k === last ? [['Comes', st.next.say, 't'], ['Due', st.next.note.split('due ').join(''), 't'], ['How much', 'Not read in yet', 't']] : [['Statement', st.statement.say, 'a'], ['Paid', st.paid.say, 'a'], ['Interest', 'None', 't']];
		q.line = k === first ? 'The sea comes in with the statement and stands as high as what is owed.' : k < paid ? 'The statement stands until it is paid.' : k === paid ? 'Paid in full, so no interest is charged, and the sea went out. It is ' + ev.paid.note + '.' : k === last ? 'How high it will be is not known until the statement is read in. MyPaisa asks then: in full, the minimum, or part?' : 'Nothing is owed. The next statement comes on ' + st.next.say + '.'; return q;
	}
	var ride = el('button', 'r-btn', [D.icon('today'), el('span', '', 'See it again')], { type: 'button', go: function () { var l = page.land; page.sheet('low'); if (K.reduced()) { l.go(l.at === first ? paid : first); return; } l.go(first, l.at === first ? 1 : 620).then(function () { if (l.at === first) setTimeout(function () { if (l.at === first && !l.close) l.go(paid); }, 120); }); } });
	page = Debt({
		tone: 'hero', first: paid, thing: 'the card', rows: R.stats.rows, acts: [ride, Debt.update()], at: at, home: 'Paid', homeward: 'Back to the day it was paid', reads: 'The day the picture is at', back: 'The day before that matters', on: 'The next day that matters',
		words: R.line + ' The picture: the sea stands as high as what is owed. It came in with the statement, and it went out when it was paid; the card rests on the sand.',
		next: function (m, by) { return by > 0 ? STOPS.filter(function (s) { return s > m; })[0] : STOPS.filter(function (s) { return s < m; }).pop(); }, go: function (land, m) { land.go(m); },
		scene: function (host, q) { return Tide({ host: host, css: q.css, use: q.use, at: q.at }); },
		foot: function (host, land, phone) {
			if (map) map.remove(); map = WayMap({ t: t, v: v, now: paid, hidden: D.hidden, key: D.hidden ? 'The sea is not drawn to the figure' : 'Height of the sea: what is owed, from £0', label: 'The month, day by day', say: function (m) { return m === last ? sayDay(m) + ', the next statement, not read in yet' : sayDay(m) + ', ' + K.pounds(v[m - first]) + ' owed'; }, seen: function (m) { return [m - 0.9, m + 0.9]; }, on: function (m) { land.set(m); }, let: function (m) { land.go(m); } });
			host.appendChild(map); map.style.width = ((page ? page.use() : host.clientWidth - (phone ? 0 : 360)) - (phone ? 24 : 32)) + 'px'; map.draw(); map.set(land.pos);
		},
		wire: function (land) { land.on('frame', function () { if (map && land.pos != null) map.set(land.pos); }); },
		plates: function (land, m, phone) {
			var a = [], I = land.isle; if (!I) return a; if (land.close) return [{ id: 'n1', text: 'Harbour card', sub: m < paid ? st.statement.say + ' owed' : 'Nothing owed', x: I.x, y: I.y - I.r * 0.8, r: 2, side: 'up' }]; var q = land.mark();
			if (!D.hidden) { if (m < paid) a.push({ id: 'high', text: 'Owed', sub: st.statement.say, x: q.x, y: q.top - 20, r: 1, side: 'up' }); else { a.push({ id: 'was', text: 'Was ' + sayDay(first).slice(4), sub: st.statement.say, x: q.x, y: q.top - 20, r: 1, side: 'up', go: function () { page.land.go(first); }, label: 'The statement of ' + sayDay(first) + ', ' + st.statement.say + '. Go to that day' }); } }
			a.push({ id: 'raft', text: m < paid ? 'Due' : m === last ? 'Not read in yet' : 'Owed today', sub: m < paid ? ev.statement.note.split('due ')[1] : m === last ? sayDay(last) : R.value.say, x: I.x + I.r * 0.05, y: I.y - I.r * 0.7, r: 2, side: 'up' }); return a;
		},
		cols: function () { return [[Debt.events(4)], [Debt.details()]]; }
	});
})();
