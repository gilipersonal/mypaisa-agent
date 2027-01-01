/* MA-505, option d3: a credit card. It has no end, so it has no mountain; it has statements, and each is a page in a small book. On its page a statement stands as tall as what it asked, with the least it would take marked
   at its foot. Paid, it folds flat and its page is turned. The next page is blank: what it will ask is not known. The card itself stands at the back of the book. */
(function () {
	'use strict';
	var C = Cake, R = C.R, sv = D.sv, scene = D.host('scene'), st = {}, ev = {}, c = null, mix = Paper.mix, clamp = Paper.clamp, PI = Math.PI; R.stats.rows.forEach(function (r) { st[r.id] = r; }); R.events.rows.forEach(function (r) { ev[r.id] = r; });
	var ASKED = C.num(st.statement.say), LEAST = C.num(st.minimum.say), due = st.minimum.note.replace('due ', ''), X0 = 3.25, W = 2.75, ZA = -1.2, ZF = 1.45, TOP = 0.35, TALL = 3.1, SX = 0.72, SW = 1.5, SZ = 0.86, pen = null, draw = { on: 0 };
	var ITEMS = [{ id: 'last', name: '1 Nov' }, { id: 'next', name: '1 Dec' }];

	function picture(host, env) {
		var s = Paper.Stage({ host: host, night: env.night, calm: env.calm, flat: env.flat, yaw: -0.42, pitch: 0.36 }), q = { turn: 1, up: 0, lean: 0, peek: 0 }, pad = null, night = env.night, leaf, slip, plate; c = { stage: s, q: q, ready: s.ready, on: s.on, ask: s.ask, free: s.free }; var S, blue, navy, cream, pale;
		/* a place on the page that turns: u from the fold to its edge, v from its back to its front. It bends a little on its way */
		var M = 7; function bend(t) { var a = [[0, TOP]], i, x = 0, y = TOP; for (i = 0; i < M; i++) { var g = t * PI + Math.sin(t * PI) * 0.62 * (1 - 2 * (i + 0.5) / M); x += W / M * Math.cos(g); y += W / M * Math.sin(g); a.push([x, Math.max(TOP - 0.005, y)]); } return a; }
		function page(t) {
			var b = bend(t); leaf.faces.length = 0; function at(u, v, up) { var k = Math.min(M - 1, Math.floor(u * M + 1e-6)), f = u * M - k, A = b[k], B = b[k + 1], nx = -(B[1] - A[1]), ny = B[0] - A[0], l = Math.hypot(nx, ny) || 1; return [X0 + mix(A[0], B[0], f) + nx / l * up, mix(A[1], B[1], f) + ny / l * up, mix(ZA, ZF, v)]; }
			function quad(u0, v0, u1, v1, ink, back, up) { var h = back ? -(up || 0.006) : up || 0.006, p = [at(u0, v1, h), at(u1, v1, h), at(u1, v0, h), at(u0, v0, h)]; leaf.face(back ? p.reverse() : p, ink); }
			function strip(u0, v0, u1, v1, ink, back, up) { var k; for (k = 0; k < M; k++) { var a = Math.max(u0, k / M), z = Math.min(u1, (k + 1) / M); if (z - a > 1e-4) quad(a + 1e-6, v0, z - 1e-6, v1, ink, back, up); } }
			strip(0, 0, 1, 1, cream, false, 0.002); strip(0, 0, 1, 1, cream.to(pale, 0.35), true, 0.002);
			/* its face: a heading, the place the statement folds down into, and its lines */
			strip(0.1, 0.08, 0.92, 0.15, blue, false); strip(SX / W, 0.52, (SX + SW) / W, 0.79, pale, false); [0.25, 0.33, 0.41].forEach(function (v, i) { strip(0.1, v, i === 2 ? 0.6 : 0.92, v + 0.025, S.c('stone', 'pale'), false); });
			/* its back: paid */
			function mark(a, z, w) { var dx = z[0] - a[0], dy = z[1] - a[1], l = Math.hypot(dx * W, dy * (ZF - ZA)), nx = -dy * (ZF - ZA) / l * w / W, ny = dx * W / l * w / (ZF - ZA), p = [[a[0] - nx, a[1] - ny], [z[0] - nx, z[1] - ny], [z[0] + nx, z[1] + ny], [a[0] + nx, a[1] + ny]].map(function (q) { return at(q[0], q[1], -0.014); }); var n = Paper.cross(p[0], p[1], p[2]), up = at(0.5, 0.5, -1), o = at(0.5, 0.5, 0), f = n[0] * (up[0] - o[0]) + n[1] * (up[1] - o[1]) + n[2] * (up[2] - o[2]); leaf.face(f < 0 ? p.reverse() : p, S.c('leaf')); } mark([0.72, 0.46], [0.56, 0.66], 0.13); mark([0.585, 0.69], [0.26, 0.26], 0.13); leaf.no++;
		}
		/* the statement: one sheet, folded over and over until it lies flat */
		var P = 4; function sheet(u) {
			slip.faces.length = 0; var h = D.hidden ? 2.3 : TALL, T = Math.cos(mix(PI / 2, 0, Math.pow(u, 0.8))), Q = Math.sin(mix(PI / 2, 0, Math.pow(u, 0.8))), m = D.hidden ? 0 : LEAST / ASKED, rows = [0, m, 1], i, k; for (i = 1; i < P; i++) rows.push(i / P); [0.3, 0.55, 0.8].forEach(function (r) { rows.push(r); }); rows.sort(function (a, b) { return a - b; });
			function at(x, r, n) { var z = r * P - n; if (n % 2) z = 1 - z; return [X0 + x, TOP + 0.02 + r * h * T + n * (1 - u) * 0.03, SZ - z * Q * h / P]; }
			for (k = 0; k < rows.length - 1; k++) { var a = rows[k], b = rows[k + 1], mid = (a + b) / 2, n = Math.min(P - 1, Math.floor(mid * P)); if (b - a < 1e-5) continue; var ink = mid < m ? S.c('gold') : (mid < 0.3 ? S.c('c2', 'deep').to(blue, 0.35) : mid < 0.55 ? blue.to(S.c('c2', 'deep'), 0.3) : mid < 0.8 ? blue : blue.to(Paper.tint(S, 'c2', 0.2), 0.55)).to(cream, mix(0.5, 0, u)); slip.face([at(SX, a, n), at(SX + SW, a, n), at(SX + SW, b, n), at(SX, b, n)], ink); }
			if (m) { var y = m; slip.face([at(SX, y, 0), at(SX + SW, y, 0), at(SX + SW, y + 0.012, 0), at(SX, y + 0.012, 0)].map(function (v) { return [v[0], v[1], v[2] + 0.006]; }), cream); } slip.no++;
		}
		function build() {
			s.sweep(); S = Paper.inks(night); blue = S.c('c2'); navy = night ? S.c('c2', 'deep') : S.c('c2', 'dark'); cream = S.c('cream', 'wash'); pale = S.c('cream').to(S.c('sand'), 0.45); var land = s.add(Paper.Part('land', { order: 0 })); Cuts.land(land, S, { tone: 'c2', x0: -0.45, x1: 7.35, z0: -2.75, z1: 2.25, deep: 1.7, word: 'harbour' }); Cuts.stone(land, S, 6.75, -1.7, 0.34, 'c2'); land.pine(0.2, -1.9, 0, 1.25, S.c('leaf', 'deep'), S.c('leaf'), S.c('c4', 'deep')); land.pine(6.9, -0.7, 0, 0.95, S.c('leaf', 'deep'), S.c('leaf'), S.c('c4', 'deep'));
			/* the card: navy, a gold chip, the sea along its foot */
			plate = s.add(Paper.Part('thing', { order: 10, pick: true })); var w = 2.15, h = 2.7, r = 0.2, cx = X0 + 0.25, z = -1.9, pts = [], i; [[w - r, r, -PI / 2], [w - r, h - r, 0], [-w + r, h - r, PI / 2], [-w + r, r, PI]].forEach(function (k) { for (i = 0; i <= 3; i++) pts.push([cx + k[0] + Math.cos(k[2] + i / 3 * PI / 2) * r, k[1] + Math.sin(k[2] + i / 3 * PI / 2) * r + 0.3]); }); plate.cut(pts, z - 0.09, z, navy, S.c('c2', 'pale'), navy);
			function on(p, ink, lift) { plate.face(p.map(function (v) { return [cx + v[0], v[1] + 0.3, z + (lift || 0.008)]; }), ink); } on([[-w + 0.02, 1.62], [0.4, 2.69], [-w + 0.3, 2.69], [-w + 0.02, 2.45]], S.c('c2', 'deep').to(navy, night ? 0.1 : 0.35)); on([[0.55, 2.69], [-w + 0.02, 1.5], [-w + 0.02, 1.36], [0.86, 2.69]], S.c('c1'));
			on([[-w + 0.06, 0.1], [w - 0.06, 0.1], [w - 0.02, 0.56], [1.2, 0.78], [0.3, 0.48], [-0.8, 0.82], [-1.5, 0.52], [-w + 0.02, 0.66]], blue, 0.01); on([[-w + 0.16, 0.05], [w - 0.16, 0.05], [w - 0.02, 0.3], [0.9, 0.42], [-0.2, 0.24], [-1.1, 0.46], [-w + 0.02, 0.26]], Paper.tint(S, 'c2', 0.25), 0.014);
			on([[-1.72, 1.2], [-1.12, 1.2], [-1.12, 1.66], [-1.72, 1.66]], S.c('gold'), 0.016); on([[-1.72, 1.41], [-1.12, 1.41], [-1.12, 1.45], [-1.72, 1.45]], S.c('gold', 'deep'), 0.02); on([[-1.44, 1.2], [-1.4, 1.2], [-1.4, 1.66], [-1.44, 1.66]], S.c('gold', 'deep'), 0.02); [0, 1, 2].forEach(function (k) { on([[1.35 + k * 0.17, 2.1 - k * 0.06], [1.41 + k * 0.17, 2.1 - k * 0.06], [1.47 + k * 0.17, 2.24], [1.41 + k * 0.17, 2.38 + k * 0.06], [1.35 + k * 0.17, 2.38 + k * 0.06], [1.41 + k * 0.17, 2.24]], cream, 0.016); });
			on([[0.5, 1.36], [1.72, 1.36], [1.72, 1.46], [0.5, 1.46]], cream, 0.016); on([[0.5, 1.12], [1.25, 1.12], [1.25, 1.2], [0.5, 1.2]], S.c('c2', 'pale'), 0.016); plate.piv = [cx, 0.3, z]; plate.rot = [-0.16, 0, 0]; var foot = s.add(Paper.Part('foot', { order: 11 })); foot.box(cx, 0, z + 0.03, 2.5, 0.42, 0.42, S.c('c2', 'deep'), S.c('c2', 'lit'), S.c('c2', 'dark'));
			/* the book, open */
			var book = s.add(Paper.Part('book', { order: 20, pick: true })), zc = (ZA + ZF) / 2, d = ZF - ZA; book.box(X0, 0, zc, W * 2 + 0.3, 0.09, d + 0.26, S.c('c1'), S.c('c1'), S.c('c1', 'deep')); [-1, 1].forEach(function (k) { [0, 1, 2].forEach(function (j) { book.box(X0 + k * (W / 2 + 0.015), 0.09 + j * 0.083, zc, W - 0.03, 0.083, d - j * 0.02, j % 2 ? pale : cream, cream, j % 2 ? cream : pale); }); });
			book.face([[X0 - 0.03, TOP - 0.006, ZF], [X0 + 0.03, TOP - 0.006, ZF], [X0 + 0.03, TOP - 0.006, ZA], [X0 - 0.03, TOP - 0.006, ZA]], S.c('sand')); book.face([[X0 + 0.28, TOP - 0.005, -0.77], [X0 + W - 0.22, TOP - 0.005, -0.77], [X0 + W - 0.22, TOP - 0.005, -0.98], [X0 + 0.28, TOP - 0.005, -0.98]], S.c('c2', 'pale'));
			slip = s.add(Paper.Part('slip', { order: 40, pick: true, both: true })); leaf = s.add(Paper.Part('leaf', { order: 30, pick: true })); leaf.was = slip.was = null; place();
		}
		function place() { var t = clamp(q.turn - q.peek * (q.turn > 0.5 ? 1 : -1), 0, 1), u = Math.round(q.up * 400) / 400; t = Math.round(t * 1000) / 1000; if (leaf.was !== t) { page(t); leaf.was = t; } slip.show = t < 0.004 && u > 0; if (slip.was !== u + '|' + D.hidden) { sheet(u); slip.was = u + '|' + D.hidden; } plate.rot[0] = -0.16 + q.lean; plate.dim = 1 - 0.16 * q.up; }
		s.on('pose', place); c.build = build;
		function go(k, to, ms, ease, wait) { return s.move(k, q[k], to, ms, function (v) { q[k] = v; }, ease, wait); } c.ease = go;
		/* the page turns back and the statement stands up on it; or it folds and the page is turned */
		c.open = function (yes, ms) { go('peek', 0, 120); if (yes) return Promise.all([go('turn', 0, ms * 0.62, Paper.soft), go('up', 1, ms * 0.55, Paper.out, q.turn > 0.02 ? ms * 0.5 : 0)]); return Promise.all([go('up', 0, ms * 0.42, Paper.soft), go('turn', 1, ms * 0.66, Paper.soft, q.up > 0.02 ? ms * 0.36 : 0)]); };
		c.go = function (i, ms) { return c.open(i === 0, ms); }; c.hold = function () { s.ask(); };
		c.under = function (px, py) { var id = s.pick(px, py, 0); if (id === 'book') return s.along(px, 0) > X0 ? q.turn > 0.5 ? 'next' : 'leaf' : q.turn > 0.5 ? 'leaf' : 'left'; return id; }; c.index = function (id) { return { leaf: 0, slip: 0, next: 1 }[id] === undefined ? -1 : { leaf: 0, slip: 0, next: 1 }[id]; }; c.along = function (px) { return s.along(px, 0) > X0 ? 1 : 0; };
		c.peek = function (at) { var to = at === 0 ? 0.07 : 0; if (Math.abs((c.aim || 0) - to) > 0.001) { c.aim = to; go('peek', to, 200); } };
		c.place = function (x, y, z) { return s.project(x, y, z); }; c.angle = function (a, b) { s.yaw = a; s.pitch = b; }; c.dark = function (x) { night = !!x; s.night(x); build(); s.ask(); }; c.width = function () { return Math.abs(s.project(X0 + W, TOP, 0).x - s.project(X0 - W, TOP, 0).x); };
		c.fit = function (p) { s.fit(p, [[-0.45, 0, 2.25], [-0.45, 0, -2.75], [7.35, 0, 2.25], [7.35, 0, -2.75], [X0 - 1.9, 3.05, -2.3], [X0 + 2.4, 3.05, -2.3], [X0 + SX, TOP + TALL, SZ], [3.4, -1.7, 0.4]]); }; return c;
	}

	/* the page to come: where its statement will stand, in pencil, and open at the top because nobody knows how tall */
	function pencil() {
		if (!c) return; if (!pen) { pen = sv('svg', { 'class': 's-pen', 'aria-hidden': 'true' }, [sv('path', { 'class': 'under' }), sv('path', { 'class': 'under' }), sv('path'), sv('path')]); scene.insertBefore(pen, scene.querySelector('.o-notes')); } pen.setAttribute('width', scene.clientWidth); pen.setAttribute('height', scene.clientHeight); var k = draw.on, h = 1.9 * k; function at(x, y) { var p = c.place(X0 + x, TOP + y, SZ); return p.x.toFixed(1) + ' ' + p.y.toFixed(1); }
		var lines = [k > 0.01 ? 'M' + at(SX, h) + ' L' + at(SX, 0) + ' L' + at(SX + SW, 0) + ' L' + at(SX + SW, h) : 'M0 0', k > 0.6 ? 'M' + at(SX + SW * 0.3, 1.75) + ' L' + at(SX + SW * 0.5, 2.1) + ' L' + at(SX + SW * 0.7, 1.75) + ' M' + at(SX + SW * 0.5, 2.1) + ' L' + at(SX + SW * 0.5, 0.7) : 'M0 0']; Array.prototype.forEach.call(pen.childNodes, function (n, i) { n.setAttribute('d', lines[i % 2]); });
	}
	function tags(sel, phone) {
		var w = C.arriving(), q = c.place(X0 - W * 0.5, TOP, ZF), a = []; if (sel === 0) {
			var t = c.place(X0 + SX, TOP + (D.hidden ? 2.3 : TALL) * c.q.up, SZ), f = c.place(X0 + SX, TOP, SZ), m = c.place(X0 + SX + SW, TOP + 0.03, SZ), busy = c.q.up < 0.9; return [{ id: 'ask', nm: 'Statement', vl: st.statement.say, sub: phone ? null : st.statement.note, x: t.x, y: (t.y + f.y) / 2, br: [t.y, f.y], side: 'left', gap: phone ? 14 : 20, paint: 'var(--k2)', wait: busy }, { id: 'min', nm: 'Minimum', vl: st.minimum.say, x: m.x, y: m.y, side: phone ? 'down' : 'right', gap: phone ? 46 : 40, dx: 10, dy: 34, paint: 'var(--k4)', due: true, wait: busy }];
		}
		if (sel === 1) { var n = c.place(X0 + SX + SW * 0.5, TOP + 2.2, SZ); return [{ id: 'due', nm: 'Not known yet', sub: st.next.note, x: n.x, y: n.y, side: 'up', gap: phone ? 10 : 12, paint: 'var(--c)', due: true, wait: draw.on < 0.9 }]; }
		a.push({ id: 'last', nm: 'Paid in full', sub: phone ? 'Fri 20 Nov' : 'Fri 20 Nov, page turned', x: q.x, y: q.y, side: 'down', gap: phone ? 30 : 34, dx: phone ? -10 : -30, paint: 'var(--o-up)', wait: w, go: function () { C.go(0); }, label: 'The ' + st.statement.note + ' statement, paid in full on Fri 20 Nov. Turn its page back' });
		q = c.place(X0 + W * 0.55, TOP, ZF); a.push({ id: 'next', nm: 'Next: ' + st.next.say, sub: st.next.note, x: q.x, y: q.y, side: 'down', gap: phone ? 26 : 30, dx: 10, paint: 'var(--c)', due: true, wait: w, go: function () { C.go(1); }, label: 'Next statement, ' + st.next.say + ', ' + st.next.note + '. Open its page' });
		q = c.place(X0 - 1.2, 3.02, -2.3); a.push({ id: 'owed', nm: 'Owed today', vl: R.value.say, x: q.x, y: q.y, side: 'up', gap: phone ? 10 : 14, paint: 'var(--c)', wait: w }); return a;
	}
	C.page({
		tone: 'hero', railName: 'Go through the statements', key: 'Gold at the foot: the least it would take.', keyHidden: 'Height stands for nothing while amounts are hidden.', sun: function (d) { return d ? { x: 690, y: 200, clouds: [[620, 280, 0.7], [470, 130, 0.6]] } : { x: 640, y: 190, clouds: [[650, 262, 1], [215, 200, 0.8]] }; },
		scene: picture, items: function () { return ITEMS; }, tags: tags, moved: pencil,
		out: function (i, ms) { var p = [c.open(i === 0, ms ? 760 : 0)]; p.push(c.stage.move('draw', draw.on, i === 1 ? 1 : 0, ms ? i === 1 ? 420 : 140 : 0, function (v) { draw.on = v; }, Paper.out, i === 1 && ms ? 120 : 0)); return Promise.all(p); },
		rail: function () { return [{ w: 1, low: 'var(--o-up)' }, { w: 1, low: 'color-mix(in oklab, var(--mp-chart-2) 40%, var(--mp-surface))' }]; },
		card: function (sel) { if (sel < 0) return { title: 'Its statements', line: 'Nothing is owed and no interest is charged.', pairs: [['Last statement', st.statement.say], ['Paid in full', due], ['Next statement', st.next.say], ['Due', st.next.note.replace('due ', '')]] }; if (sel === 0) return { title: st.statement.note, big: [st.statement.say, 'was asked'], line: st.minimum.say + ' at the least, by ' + due + '. All of it was paid that day.', pairs: [['Minimum', st.minimum.say], ['Paid', st.paid.say]] }; return { title: st.next.say, line: 'What it asks is not known yet. ' + ev.next.note.split('; ')[1], pairs: [['Due', st.next.note.replace('due ', '')]] }; },
		say: function (sel) { return sel < 0 ? 'The page is turned. ' + R.line : sel === 0 ? 'The ' + st.statement.note + ' statement asked ' + st.statement.say + ', ' + st.minimum.say + ' at the least, by ' + due + '. ' + st.paid.say + ' was paid ' + st.paid.note + '.' : 'The next statement comes ' + st.next.say + ', ' + st.next.note + '. What it asks is not known yet.'; },
		face: function (sel) { return sel < 0 ? { nm: 'Harbour card', fg: R.value.say, nt: R.valueNote, sb: 'Paid in full' } : sel === 0 ? { nm: st.statement.note, fg: st.statement.say, nt: 'paid in full', sb: 'due ' + due } : { nm: st.next.say, fg: '', nt: '', sb: st.next.note }; },
		light: function (sel) { return sel === 0 ? 'statement minimum paid' : sel === 1 ? 'next' : ''; }, events: function () { D.events(R, 3); },
		/* the page follows the finger, and falls to the side it is nearer */
		drag: function (q, d, dx) { var w = c.width(), was = d.sel === 0 ? 0 : 1; c.stage.halt('turn'); c.stage.halt('up'); c.q.peek = 0; draw.on = 0; c.q.turn = clamp(was - dx / w, 0, 1); c.q.up = clamp(1 - c.q.turn * 9, 0, 1); c.ask(); return null; },
		dropped: function (d) { var t = c.q.turn, i = d.v > 0.5 ? 0 : d.v < -0.5 ? -1 : t < 0.5 ? 0 : -1; C.go(i, 'again'); }, press: function (id) { if (id === 'thing') { c.stage.move('lean', 0, 1, 520, function (v) { c.q.lean = Math.sin(v * PI) * 0.2; }, Paper.plain); } else if (C.sel() >= 0) C.go(-1); },
		pad: function (phone) { return phone ? { bottom: 74, top: 70 } : { left: 30, bottom: 62, top: 84 }; }, draw: function (phone) { c.angle(phone ? -0.56 : -0.4, phone ? 0.46 : 0.38); c.build(); },
		arrive: function (ms) { var q = c.q; q.turn = 0; q.up = 1; c.ask(); return Promise.all([c.ease('up', 0, ms * 0.48, Paper.soft, ms * 0.08), c.ease('turn', 1, ms * 0.56, Paper.soft, ms * 0.44)]); },
		leave: function (ms) { draw.on = 0; c.open(false, ms); }
	});
})();
