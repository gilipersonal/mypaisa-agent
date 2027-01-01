/* MA-505, option d3: a loan that is paid. Twenty-four sheets lie folded flat, one for each payment, like a pop-up book that is closed. A finger on one goes back to that payment: what was still owed then stands up again, as tall as it was,
   and folds away payment by payment as the finger goes on. The car stands free in the sun. Every height is the record's own balance. */
(function () {
	'use strict';
	var C = Cake, R = C.R, el = D.el, sv = D.sv, scene = D.host('scene'), money = C.money, c = null, was = null, ev = {}, st = {}, past = R.past.map(function (p) { return { m: D.month(p.month), left: p.left }; }), N = past.length - 1, run = { on: 1 };
	R.events.rows.forEach(function (r) { ev[r.id] = r; }); R.stats.rows.forEach(function (r) { st[r.id] = r; });
	/* one payment: what was owed before it, and what was left after */
	var pays = past.slice(1).map(function (p, i) { return { id: 'p' + i, m: p.m, nth: i + 1, before: past[i].left, left: p.left, paid: past[i].left - p.left }; });
	function on(m) { var d = new Date(Date.UTC(Math.floor(m / 12), m % 12, 1)); return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getUTCDay()] + ' 1 ' + D.sayMonth(m); }
	function rows() { return pays.map(function (p, i) { var n = pays[i + 1], q = { id: p.id, x0: i, x1: i + 1, done: true, cost: [0, 0] }; if (D.hidden) { q.top = [1, 1]; q.off = [0.14, 0.14]; } else { q.top = [p.before, p.left]; q.off = [p.paid, n ? n.paid : 0]; } return q; }); }
	function picture(host, env) { return (c = Slices({ host: host, tone: 'c4', night: env.night, calm: env.calm, flat: env.flat, high: 4.6, each: env.phone ? 0.3 : 0.36, gap: 0.035, near: 0.5, wide: 0.5, back: true, faded: 0.03, plot: 6.2, thing: 'car', thingAt: { tone: 'c1', at: [N * (env.phone ? 0.3 : 0.36) + 3.1, 0, 0], k: 1.42 }, land: { z1: 2.1, z0: -1.9 }, pose: function (q) { if (q.thing) q.thing.at[0] = -(1 - run.on) * 1.9; } })); }
	function moved() { if (!c) return; if (!was) { was = sv('svg', { 'class': 'o-was', 'aria-hidden': 'true' }, [sv('path')]); scene.insertBefore(was, scene.querySelector('.o-notes')); } was.setAttribute('width', scene.clientWidth); was.setAttribute('height', scene.clientHeight); var d = ''; if (!D.hidden && !C.arriving()) past.forEach(function (p, i) { var q = c.spot(i, p.left); d += (i ? ' L' : 'M') + q.x.toFixed(1) + ' ' + q.y.toFixed(1); }); was.firstChild.setAttribute('d', d || 'M0 0'); }

	function tags(sel, phone) {
		var w = C.arriving(), q, a = []; if (sel >= 0) { q = c.at(sel); var p = pays[sel], n = sel < N - 1 ? c.at(sel + 1).left : null; if (n) a.push({ id: 'then', nm: 'Left to pay', vl: money(p.left), sub: phone ? null : 'then', x: n.foot.x - 2, y: phone ? n.top.y : (n.top.y + n.foot.y) / 2, br: [n.top.y, n.foot.y], side: phone ? 'up' : 'left', gap: phone ? 16 : 20, dx: phone ? 20 : 0, paint: 'var(--c)' }); a.push({ id: 'nth', nm: D.sayMonth(p.m), sub: 'payment ' + p.nth + ' of ' + N, x: q.foot.x, y: q.foot.y, side: 'down', gap: phone ? 12 : 16, paint: 'var(--c)', due: true }); return a; }
		q = c.spot(0, D.hidden ? 0.2 : past[0].left); a.push({ id: 'lent', nm: 'Borrowed', vl: R.borrowed.say, sub: phone ? null : 'Jun 2024', x: q.x, y: q.y, side: phone ? 'up' : 'right', gap: phone ? 12 : 24, dx: 40, dy: -18, paint: 'var(--c)', wait: w, go: function () { C.go(0); }, label: 'Borrowed ' + R.borrowed.say + ' in Jun 2024. Open the first payment' });
		q = c.spot(N * 0.42, 0, 1.9); a.push({ id: 'paid', nm: N + ' payments', sub: 'folded flat', x: q.x, y: q.y + 4, side: 'down', gap: phone ? 22 : 30, paint: 'var(--c)', due: true, wait: w, go: function () { C.go(9); }, label: N + ' payments, folded flat. Open one' });
		q = c.place(c.end() + 2.9, 2.5, 0); a.push({ id: 'own', nm: 'Mashu\u2019s, all paid', sub: phone ? '1 Jun 2026' : ev.end.title.split(' \u00b7 ')[1], x: q.x, y: q.y, side: 'up', gap: phone ? 14 : 20, paint: 'var(--c)', wait: w, go: function () { C.go(N - 1); }, label: 'Mashu\u2019s car, paid off on ' + ev.end.title.split(' \u00b7 ')[1] + '. Open the last payment' }); return a;
	}
	function line(p) { return p.nth === N ? 'The last one. Nothing is owed, and the car is Mashu\u2019s.' : money(p.paid) + ' paid on ' + on(p.m) + ', all of it off the loan.'; }
	function list(e) {
		var out = [el('div', 'p', [el('span', '', ev.start.title), el('b', '', ev.start.say), el('span', 'w', ev.start.note)])]; pays.forEach(function (p) { out.unshift(el('div', 'p', [el('span', '', (p.nth === N ? 'Last payment' : 'Payment') + ' \u00b7 ' + on(p.m)), el('b', '', money(p.paid)), el('span', 'w', p.left ? money(p.left) + ' left after it' : ev.end.note)])); }); D.pop('Every payment', R.events.aside, el('div', 'o-list', out), e.currentTarget, 'c4');
	}
	C.page({
		tone: 'c4', railName: 'Go through the payments', key: 'Height: what was still owed.', keyHidden: 'Every sheet is drawn alike while amounts are hidden.', sun: function (d) { return d ? { x: 690, y: 190, clouds: [[610, 262, 0.7], [470, 120, 0.6]] } : { x: 560, y: 186, clouds: [[600, 262, 1], [330, 120, 0.8]] }; },
		scene: picture, items: function () { return pays; }, tags: tags, moved: moved, rail: function () { return pays.map(function () { return { w: 1, low: 'var(--c)' }; }); },
		card: function (sel) { if (sel < 0) return { title: 'Every payment', line: 'It was paid in ' + N + ' payments, and none of it was interest.', pairs: [['Borrowed', R.borrowed.say], ['Paid', st.paid.say], ['Ended', st.ended.say], ['Freed each month', st.frees.say]] }; var p = pays[sel]; return { title: D.sayMonth(p.m), big: [money(p.left), 'left after it'], line: line(p), pairs: [['Payment', p.nth + ' of ' + N], ['Paid by then', money(past[0].left - p.left)]] }; },
		say: function (sel) { if (sel < 0) return 'All folded flat again. ' + R.value.say + ' ' + R.valueNote + '.'; var p = pays[sel]; return 'Payment ' + p.nth + ' of ' + N + ', ' + on(p.m) + '. ' + money(p.left) + ' left after it.'; },
		face: function (sel) { if (sel < 0) return { nm: 'Car finance', fg: R.value.say, nt: R.valueNote, sb: 'Paid off ' + st.ended.say }; var p = pays[sel]; return { nm: D.sayMonth(p.m), fg: money(p.left), nt: 'left after it', sb: 'payment ' + p.nth + ' of ' + N }; },
		light: function (sel) { return sel < 0 ? '' : sel === 0 ? 'start borrowed' : sel === N - 1 ? 'end ended' : sel === N - 2 ? 'p23' : 'paid'; }, press: function () { C.go(N - 1); }, events: function () { D.events(R, 3, { text: 'Show all ' + R.events.aside, go: list }); },
		draw: function (phone) { c.angle(phone ? -0.74 : -0.42, phone ? 0.4 : 0.33); c.show(rows(), D.hidden ? 1.9 : past[0].left, [C.pad(), 3.6, phone ? 6.4 : 5.2]); },
		pad: function (phone) { return phone ? { bottom: 62 } : { bottom: 52 }; },
		arrive: function (ms) { c.set('fold', 0); run.on = 0; return Promise.all([c.move('fold', 0, 1, ms * 0.86, Paper.plain, ms * 0.06), c.stage.move('run', 0, 1, ms * 0.6, function (v) { run.on = v; }, Paper.out, ms * 0.4)]); },
		leave: function (ms) { c.move('fold', 1, 0, ms, Paper.plain); }
	});
})();
