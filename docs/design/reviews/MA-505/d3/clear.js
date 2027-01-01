/* MA-505, option d3: a loan that is paid. Twenty-four sheets lie folded flat, one for each payment, like a pop-up book that is closed, and for each of them a tree came up along the road. The car stands at the end of it, in the sun.
   A finger on the road drives the car back to that payment: the trees after it go down again, and what was still owed then stands up in front of the car, as tall as it was. It folds away payment by payment as the finger goes on.
   Every height of a sheet is the record's own balance; every tree is the same, as every payment was. */
(function () {
	'use strict';
	var C = Cake, R = C.R, el = D.el, sv = D.sv, scene = D.host('scene'), money = C.money, c = null, was = null, ev = {}, st = {}, past = R.past.map(function (p) { return { m: D.month(p.month), left: p.left }; }), N = past.length - 1;
	R.events.rows.forEach(function (r) { ev[r.id] = r; }); R.stats.rows.forEach(function (r) { st[r.id] = r; });
	/* one payment: what was owed before it, and what was left after */
	var pays = past.slice(1).map(function (p, i) { return { id: 'p' + i, m: p.m, nth: i + 1, before: past[i].left, left: p.left, paid: past[i].left - p.left }; });
	function on(m) { var d = new Date(Date.UTC(Math.floor(m / 12), m % 12, 1)); return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getUTCDay()] + ' 1 ' + D.sayMonth(m); }
	function rows() { return pays.map(function (p, i) { var n = pays[i + 1], q = { id: p.id, x0: i, x1: i + 1, done: true, cost: [0, 0] }; if (D.hidden) { q.top = [1, 1]; q.off = [0.14, 0.14]; } else { q.top = [p.before, p.left]; q.off = [p.paid, n ? n.paid : 0]; } return q; }); }
	/* the road: from before the first payment to where the car stands now. REST is the car's place at the end, BACK how far behind a sheet it stops */
	var trees = [], EACH = 0.36, REST = 2.05, BACK = 1.75, ROAD = 2.12, FROM = -2.5;
	function picture(host, env) {
		EACH = env.phone ? 0.27 : 0.36; c = Slices({
			host: host, tone: 'c4', night: env.night, calm: env.calm, flat: env.flat, high: 4.6, each: EACH, gap: 0.03, near: 0.5, wide: 0.5, back: true, faded: 0.03, laid: 0.3, near1: 0.3, plot: 4.2, land: { x0: FROM, z1: 3.05, z0: -2.2, step: 1.25 },
			thing: function (end, yaw, pitch) { var sl = Math.sin(-yaw) * Math.sin(pitch) / Math.cos(yaw); return { type: 'car_loan', k: 1.62, box: [2, 1.2, 0.95], wide: 2.3, skew: sl - 0.07, thin: Math.cos(yaw) / 0.92, at: [end + REST, 0.02, ROAD] }; }, extra: along, pose: drive
		}); return c;
	}
	/* what lies along the road, and the trees: one for each payment, all as tall as each other */
	function along(q) {
		var s = q.s, S = q.S, tar = S.c('stone', S.night ? 'deep' : 'lit').to(S.c('c4', 'pale'), S.night ? 0.16 : 0.42), line = S.c('cream', 'wash'), r = s.add(Paper.Part('road', { order: 1 })), x0 = FROM + 0.12, x1 = q.end + 4.05, a = ROAD - 0.74, b = ROAD + 0.68, i, die = S.dice('avenue');
		r.face([[x0, 0.012, b], [x1 - 0.1, 0.012, b], [x1, 0.012, a + 0.2], [x1 - 0.1, 0.012, a], [x0, 0.012, a]], tar); for (i = x0 + 0.3; i < x1 - 0.6; i += 0.62) r.face([[i, 0.02, ROAD + 0.03], [i + 0.34, 0.02, ROAD + 0.03], [i + 0.34, 0.02, ROAD - 0.05], [i, 0.02, ROAD - 0.05]], line);
		var wood = S.c('c4', 'deep'), ink = [[S.c('leaf'), S.c('leaf', 'lit')], [S.c('leaf', 'deep').to(S.c('leaf'), 0.5), S.c('leaf')], [S.c('c3'), S.c('leaf', 'lit')]], bloom = [S.c('gold'), S.c('gold', 'pale')]; trees = [];
		for (i = 0; i < N; i++) { var t = s.add(Paper.Part('tree' + i, { order: 2 + i, pick: false, sort: true })), x = q.X(i + 0.5), z = i % 2 ? -1.98 : -1.5, c2 = i % 6 === 4 ? bloom : ink[i % 3]; t.tree(x, z, 1.28, c2[0], c2[1], wood, die() * 6); t.piv = [x, 0, z]; trees.push(t); }
		/* round the place where the car stands: the bushes that were always there */
		var g = s.add(Paper.Part('green', { order: 30, sort: true })); [[q.end + 0.7, -1.25, 0.3], [q.end + 3.5, -1.0, 0.36], [q.end + 3.05, -1.5, 0.28], [FROM + 0.8, -0.9, 0.32], [FROM + 1.35, -1.4, 0.24]].forEach(function (q, i) { g.ball(q[0], q[2] * 0.5, q[1], q[2], ink[i % 3][0], ink[i % 3][1], i); }); g.tree(q.end + 2.1, -1.35, 1.75, ink[0][0], ink[0][1], wood, 2);
	}
	/* the car and the trees follow the cut's own place, so the arrival, the finger and the way back are one and the same movement */
	function drive(q) { var at = q.pose.at, on = q.pose.on, end = q.end(); trees.forEach(function (t, i) { var k = Paper.clamp(at + 1 - i, 0, 1); k = k * k * (3 - 2 * k); t.grow = 1 - on * (1 - k); t.dim = 1; }); if (q.thing) { var x = Math.max(FROM + 1.55, at * EACH - BACK); q.thing.at[0] = (x - end - REST) * on; q.thing.dim = 1; } }
	function moved() { if (!c) return; if (!was) { was = sv('svg', { 'class': 'o-was', 'aria-hidden': 'true' }, [sv('path')]); scene.insertBefore(was, scene.querySelector('.o-notes')); } was.setAttribute('width', scene.clientWidth); was.setAttribute('height', scene.clientHeight); var d = ''; if (!D.hidden && !C.arriving()) past.forEach(function (p, i) { var q = c.spot(i, p.left); d += (i ? ' L' : 'M') + q.x.toFixed(1) + ' ' + q.y.toFixed(1); }); was.firstChild.setAttribute('d', d || 'M0 0'); }

	function tags(sel, phone) {
		var w = C.arriving(), q, a = []; if (sel >= 0) { q = c.at(sel); var p = pays[sel], n = sel < N - 1 ? c.at(sel + 1).left : null; if (n) a.push({ id: 'then', nm: 'Left to pay', vl: money(p.left), sub: phone ? null : 'then', x: n.foot.x - 2, y: n.top.y, br: [n.top.y, n.foot.y], side: 'up', gap: phone ? 16 : 20, dx: phone ? 20 : 36, paint: 'var(--c)' }); a.push({ id: 'nth', nm: D.sayMonth(p.m), sub: 'payment ' + p.nth + ' of ' + N, x: q.foot.x, y: q.foot.y, side: 'down', gap: phone ? 12 : 16, paint: 'var(--c)', due: true }); return a; }
		q = c.spot(0, D.hidden ? 0.2 : past[0].left); a.push({ id: 'lent', nm: 'Borrowed', vl: R.borrowed.say, sub: phone ? null : 'Jun 2024', x: q.x, y: q.y, side: phone || D.hidden ? 'up' : 'right', gap: D.hidden ? phone ? 56 : 84 : phone ? 12 : 24, dx: D.hidden ? 30 : 40, dy: -18, paint: 'var(--c)', wait: w, go: function () { C.go(0); }, label: 'Borrowed ' + R.borrowed.say + ' in Jun 2024. Open the first payment' });
		q = c.spot(N * 0.3, 0, 3.05); a.push({ id: 'paid', nm: N + ' payments', sub: 'a tree for each', x: q.x, y: q.y + 4, side: 'down', gap: phone ? 20 : 24, paint: 'var(--c)', due: true, wait: w, go: function () { C.go(9); }, label: N + ' payments, folded flat, a tree for each. Open one' });
		q = c.place(c.end() + REST, 2.02, ROAD); a.push({ id: 'own', nm: 'Mashu\u2019s, all paid', sub: phone ? '1 Jun 2026' : ev.end.title.split(' \u00b7 ')[1], x: q.x, y: q.y, side: 'up', gap: !phone ? 66 : scene.clientHeight < 420 ? 20 : 72, paint: 'var(--c)', wait: w, go: function () { C.go(N - 1); }, label: 'Mashu\u2019s car, paid off on ' + ev.end.title.split(' \u00b7 ')[1] + '. Open the last payment' }); return a;
	}
	function line(p) { return p.nth === N ? 'The last one. Nothing is owed, and the car is Mashu\u2019s.' : money(p.paid) + ' paid on ' + on(p.m) + ', all of it off the loan.'; }
	function list(e) {
		var out = [el('div', 'p', [el('span', '', ev.start.title), el('b', '', ev.start.say), el('span', 'w', ev.start.note)])]; pays.forEach(function (p) { out.unshift(el('div', 'p', [el('span', '', (p.nth === N ? 'Last payment' : 'Payment') + ' \u00b7 ' + on(p.m)), el('b', '', money(p.paid)), el('span', 'w', p.left ? money(p.left) + ' left after it' : ev.end.note)])); }); D.pop('Every payment', R.events.aside, el('div', 'o-list', out), e.currentTarget, 'c4');
	}
	C.page({
		tone: 'c4', railName: 'Go through the payments', key: 'Height: what was still owed. A tree: a payment made', keyHidden: 'Drawn alike while amounts are hidden', sun: function (d) { return d ? { x: 690, y: 190, clouds: [[610, 262, 0.7], [470, 120, 0.6]] } : { x: 560, y: 186, clouds: [[600, 262, 1], [330, 120, 0.8]] }; },
		scene: picture, items: function () { return pays; }, tags: tags, moved: moved, rail: function () { return pays.map(function () { return { w: 1, low: 'var(--c)' }; }); },
		card: function (sel) { if (sel < 0) return { title: 'Every payment', line: 'It was paid in ' + N + ' payments, and none of it was interest. The road is clear.', pairs: [['Borrowed', R.borrowed.say], ['Paid', st.paid.say], ['Ended', st.ended.say], ['Freed each month', st.frees.say]] }; var p = pays[sel]; return { title: D.sayMonth(p.m), big: [money(p.left), 'left after it'], line: line(p), pairs: [['Payment', p.nth + ' of ' + N], ['Paid by then', money(past[0].left - p.left)]] }; },
		say: function (sel) { if (sel < 0) return 'All folded flat again. ' + R.value.say + ' ' + R.valueNote + '.'; var p = pays[sel]; return 'Payment ' + p.nth + ' of ' + N + ', ' + on(p.m) + '. ' + money(p.left) + ' left after it.'; },
		face: function (sel) { if (sel < 0) return { nm: 'Car finance', fg: R.value.say, nt: R.valueNote, sb: 'Paid off ' + st.ended.say }; var p = pays[sel]; return { nm: D.sayMonth(p.m), fg: money(p.left), nt: 'left after it', sb: 'payment ' + p.nth + ' of ' + N }; },
		light: function (sel) { return sel < 0 ? '' : sel === 0 ? 'start borrowed' : sel === N - 1 ? 'end ended' : sel === N - 2 ? 'p23' : 'paid'; }, press: function () { C.go(N - 1); }, events: function () { D.events(R, 3, { text: 'Show all ' + R.events.aside, go: list }); },
		draw: function (phone) { c.angle(phone ? -0.78 : -0.42, phone ? 0.4 : 0.33); c.show(rows(), D.hidden ? 1.9 : past[0].left, [C.pad(), 3.4, phone ? 7.6 : 5]); },
		pad: function (phone) { return phone ? { bottom: 76, top: 74 } : { bottom: 50, top: 80 }; },
		/* it drives the whole way once: the sheets fold in front of it, and behind it the trees come up */
		arrive: function (ms) { var q = c.pose; q.at = -0.5; q.on = 1; return c.stage.move('at', -0.5, N + 0.6, ms * 0.84, function (v) { q.at = v; }, Paper.soft).then(function () { return C.sel() >= 0 || C.held() ? null : c.stage.move('on', q.on, 0, ms * 0.16, function (v) { q.on = v; }, Paper.out); }); },
		leave: function (ms) { var q = c.pose; q.at = N; q.on = 1; c.stage.move('at', N, 0, ms, function (v) { q.at = v; }, Paper.soft); }
	});
})();
