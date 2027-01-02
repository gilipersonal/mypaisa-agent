/* MA-505, option d3: a loan of which one balance is on record. One block, not cut: its height is that balance, and nothing else is known of it. Three pencil lines show where it would be cut, and each is the way
   to add what is missing. Under the finger the block opens where it is pressed, and the paper inside is blank. No line here stands for a figure. */
(function () {
	'use strict';
	var C = Cake, R = C.R, el = D.el, sv = D.sv, scene = D.host('scene'), c = null, N = 12, HI = 100, ps = { payment: 0, rate: 0, ends: 0 }, rest = { on: 0, lay: 1 }, lead = null, LIE = [4.35, 0.12, 1.5];
	var ASK = [
		{ id: 'payment', name: 'Its payment', add: 'Add its payment', say: 'With what it costs a month, the block is cut into its payments.', text: 'Personal loan, Banyan Bank: the monthly payment is ' },
		{ id: 'rate', name: 'Its rate', add: 'Add its rate', say: 'With its rate, the lender\u2019s interest shows as a layer of its own.', text: 'Personal loan, Banyan Bank: the interest rate is ' },
		{ id: 'ends', name: 'Its end', add: 'Add its end', say: 'With the day it ends, its way down is drawn to that day.', text: 'Personal loan, Banyan Bank: it ends in ' }];
	function rows() { var a = [], i; for (i = 0; i < N; i++) a.push({ id: 'p' + i, x0: i, x1: i + 1, top: [HI, HI], off: [0, 0], cost: [0, 0], pines: { 1: [[0.4, -0.4, 0.75]], 4: [[0.7, -0.2, 0.6]], 7: [[0.2, -0.6, 0.85], [0.9, 0.1, 0.5]], 10: [[0.5, -0.35, 0.7]] }[i] }); return a; }
	function picture(host, env) {
		c = Slices({ host: host, tone: 'c3', night: env.night, calm: env.calm, flat: env.flat, high: 3.9, each: 0.6, gap: 0, inside: true, wide: 1.3, plot: 3.1, thing: function (end, yaw) { return { type: 'personal_loan', facts: { country: 'IN' }, k: 1.35, turn: -0.3 - yaw, box: [1.7, 2, 0.9], wide: 2.3, at: [end + 1.65, 0, 0.1] }; }, land: { x0: -1, step: 1.3 }, extra: whittle, pose: hand }); c.lift = 0.16;
		/* a mouse passes over: it opens a crack there */
		c.peek = function (at) { var s = c.stage, q = c.pose; if (at == null) { s.move('crack', c.get('crack'), 0, 240, function (v) { c.set('crack', v); }); return; } q.at = at; if (c.get('crack') < 0.4) s.move('crack', c.get('crack'), 0.4, 160, function (v) { c.set('crack', v); }); s.ask(); };
		return c;
	}

	/* ---------- the pencil itself: it draws the three lines, draws again what is pressed, goes along with the finger, and lies on the grass when nothing is asked ---------- */
	function whittle(q) {
		var S = q.S, p = (lead = q.s.add(Paper.Part('pencil', { order: 140, pick: true, sort: true }))), red = S.c('c1'), r = 0.105; p.cone(0, 0.1, 0, 0.035, 0.3, 6, S.c('sand', 'lit'), S.c('sand'), r); p.cone(0, 0, 0, 0.001, 0.1, 6, S.c('ink'), null, 0.035); p.cone(0, 0.4, 0, r, 1.45, 6, red, S.c('c1', 'lit'), r); p.cone(0, 1.85, 0, r * 1.06, 0.14, 6, S.c('gold'), S.c('gold', 'pale'), r * 1.06); p.cone(0, 1.99, 0, r, 0.2, 6, S.c('c1', 'pale'), null, r * 0.92); p.face([0, 1, 2, 3, 4, 5].map(function (i) { var a = 0.4 + i / 6 * Math.PI * 2; return [Math.sin(a) * r * 0.92, 2.19, Math.cos(a) * r * 0.92]; }), S.c('c1', 'pale'));
	}
	/* where its point is on the block, from 0 to 1 along what it is drawing */
	function tipAt() {
		var t = rest.on, i = C.sel(), k, f; if (finger != null) return [finger, 1]; if (C.arriving() || t < 1) { if (t < 0.32) return [CUT, 1 - t / 0.32]; if (t < 0.66) return [N * (t - 0.32) / 0.34, LID]; f = Math.min(1, (t - 0.66) / 0.34); return [CUT + (N - CUT) * f, LID * (1 - f)]; }
		if (i < 0) return [CUT, 0.5]; k = ps[ASK[i].id]; return i === 0 ? [1 + (N - 1) * k, 0.5 + 0.5 * Math.cos(k * 22)] : i === 1 ? [N * k, LID + 0.07] : [CUT + (N - CUT) * k, LID * (1 - k)];
	}
	var finger = null;
	function hand() {
		if (!lead) return; var t = tipAt(), b = rest.lay, e = b * b * (3 - 2 * b), m = Paper.mix, x = t[0] * c.each, y = t[1] * c.high(), z = c.front + 0.06; lead.at = [m(x, LIE[0], e), m(y, LIE[1], e) + Math.sin(e * Math.PI) * 0.5, m(z, LIE[2], e)]; lead.rot = [m(0.42, 0.06, e), 0, m(-0.62, -Math.PI / 2, e)];
	}
	function lay(to, ms, wait) { return c.stage.move('lay', rest.lay, to, ms, function (v) { rest.lay = v; }, Paper.soft, wait || 0); }

	/* ---------- its lines ---------- */
	var pen = null, lines = {}; function P2(u, v, z) { var q = c.pose, k = c.get('crack'), i = Math.max(0, Math.min(N - 1, u - 0.5)), p = c.place(u * c.each + (k ? k * Math.tanh((i - q.at) * 2.4) * 0.24 : 0) + (c.get('part') - 1) * (i - N / 2) * 0.1, v * HI * c.high() / HI, z === undefined ? c.front + 0.01 : z); return [p.x, p.y]; }
	function poly(pts, f) { /* the first part of a line, as far as the pencil has come */ var n = (pts.length - 1) * f, k = Math.floor(n), d = 'M' + pts[0][0].toFixed(1) + ' ' + pts[0][1].toFixed(1), i; if (f <= 0) return ''; for (i = 1; i <= k; i++) d += ' L' + pts[i][0].toFixed(1) + ' ' + pts[i][1].toFixed(1); if (k < pts.length - 1) { var a = pts[k], b = pts[k + 1], m = n - k; d += ' L' + (a[0] + (b[0] - a[0]) * m).toFixed(1) + ' ' + (a[1] + (b[1] - a[1]) * m).toFixed(1); } return d; }
	function along(u0, v0, u1, v1) { var a = [], i; for (i = 0; i <= N; i++) a.push(P2(u0 + (u1 - u0) * i / N, v0 + (v1 - v0) * i / N)); return a; }
	var CUT = 2, LID = 0.86;
	function sketch() {
		if (!c) return; if (!pen) { pen = sv('svg', { 'class': 's-pen', 'aria-hidden': 'true' }); ['payment', 'rate', 'ends', 'cuts', 'hatch', 'way', 'flag'].forEach(function (k) { lines[k] = pen.appendChild(sv('path', { 'class': /cuts|hatch|way|flag/.test(k) ? 'solid' : '' })); }); lines.flag.classList.add('onland'); scene.insertBefore(pen, scene.querySelector('.o-notes')); }
		pen.setAttribute('width', scene.clientWidth); pen.setAttribute('height', scene.clientHeight); var s = C.sel(), t = rest.on, i, j, d; function part(a, b) { return Math.max(0, Math.min(1, (t - a) / (b - a))); }
		lines.payment.setAttribute('d', poly([P2(CUT, 1), P2(CUT, 0)], part(0, 0.32))); lines.rate.setAttribute('d', poly(along(0, LID, N, LID), part(0.32, 0.66))); lines.ends.setAttribute('d', poly(along(CUT, LID, N, 0), part(0.66, 1)));
		['payment', 'rate', 'ends'].forEach(function (k, n) { lines[k].setAttribute('class', s === n ? 'in' : s >= 0 ? 'out' : ''); });
		/* what each would add, sketched and not to scale */
		d = ''; for (i = 1; i < N; i++) if (i !== CUT) d += poly([P2(i, 1), P2(i, 0)], Math.max(0, Math.min(1, ps.payment * 2.2 - i / N * 1.2))); lines.cuts.setAttribute('d', d || 'M0 0');
		d = ''; for (i = 0; i < N * 3; i++) { var f = Math.max(0, Math.min(1, ps.rate * 2.2 - i / (N * 3) * 1.2)); if (f > 0) d += poly([P2((i + 0.1) / 3, LID + 0.012), P2((i + 0.9) / 3, 0.985)], f); } lines.hatch.setAttribute('d', d || 'M0 0');
		d = ''; if (ps.ends > 0) { var way = []; for (j = CUT; j < N; j++) { var v = LID * (1 - (j - CUT) / (N - CUT)), w = LID * (1 - (j + 1 - CUT) / (N - CUT)); way.push(P2(j, v), P2(j + 1, v), P2(j + 1, w)); } d = poly(way, ps.ends); } lines.way.setAttribute('d', d || 'M0 0');
		var a = P2(N + 0.25, 0), b = P2(N + 0.25, 0.3); lines.flag.setAttribute('d', ps.ends > 0.9 ? 'M' + a.join(' ') + ' L' + b.join(' ') + ' l18 7 l-18 7' : 'M0 0'); lines.flag.style.opacity = ps.ends > 0.9 ? 1 : 0;
	}
	var lay2 = 0; function out(i, ms) {
		clearTimeout(lay2); finger = null;
		var s = c.stage; c.pose.on = 0; if (i >= 0 && c.get('crack')) s.move('crack', c.get('crack'), 0, ms, function (v) { c.set('crack', v); });
		var all = ASK.map(function (q, n) { return s.move('sk' + n, ps[q.id], n === i ? 1 : 0, ms ? n === i ? 620 : 180 : 0, function (v) { ps[q.id] = v; }, n === i ? Paper.plain : Paper.out); });
		if (i >= 0) { lay(0, ms ? 90 : 0); lay2 = setTimeout(function () { if (C.sel() === i) lay(1, 260); }, ms ? 660 : 0); } else lay(1, ms ? 200 : 0);
		/* the payment parts the block where it would be cut; the other two are only drawn */
		all.push(s.move('part', c.get('part'), i === 0 ? 2.1 : 1, ms ? 480 : 0, function (v) { c.set('part', v); }, Paper.soft, i === 0 && ms ? 180 : 0)); return Promise.all(all);
	}

	function tags(sel, phone) {
		var w = C.arriving(), q = P2(0, 0), t = P2(0, 1), a = [], p = P2(CUT, 0), r = P2(N, LID), e = P2(N, 0); a.push({ id: 'left', nm: 'Left to pay', vl: R.value.say, sub: phone ? null : 'on 1 Aug', x: q[0], y: phone ? t[1] : (q[1] + t[1]) / 2, br: [t[1], q[1]], side: phone ? 'up' : 'left', gap: phone ? 18 : 16, dx: 26, paint: 'var(--c)', wait: w });
		function add(n, x, y, side, o) { a.push(Object.assign({ id: ASK[n].id, nm: ASK[n].add, ic: 'pencil', x: x, y: y, side: side, wait: w, skip: sel >= 0 && sel !== n, go: function () { if (C.sel() === n) C.ask(ASK[n].text, scene.querySelector('[data-tag="' + ASK[n].id + '"]')); else C.go(n); }, label: ASK[n].add + ', not on record' }, o)); }
		add(0, p[0], p[1], 'down', { gap: phone ? 34 : 44 }); add(1, r[0], r[1], 'right', { gap: phone ? 14 : 26, dy: phone ? -4 : -26 }); add(2, e[0], e[1], 'down', { gap: phone ? 28 : 52, dx: phone ? 34 : 40 }); return a;
	}
	function card(sel) {
		if (sel < 0) return { title: 'What is missing', line: R.asks, pairs: [['Balance from', R.balance_on ? 'Sat 1 Aug 2026' : ''], ['Of all we owe', R.context.of_all_owed]] };
		var q = ASK[sel]; return { title: q.name, line: q.say + ' The pencil is a sketch, not to scale.', more: el('button', 'r-btn o-add', [D.icon('pencil'), el('span', '', q.add)], { type: 'button', 'aria-haspopup': 'dialog', go: function (e) { C.ask(q.text, e.currentTarget); } }) };
	}
	C.page({
		pad: function (phone, w, h) { return phone ? h < 420 ? { bottom: 50, foot: 30 } : { bottom: 58 } : { left: 152, bottom: 40 }; },
		tone: 'c3', asks: 'Say it in your own words, or send a statement.', key: 'Height: the one balance on record', keyHidden: 'Height: the one balance on record', sun: function (d) { return d ? { x: 690, y: 170, clouds: [[690, 236, 0.7], [470, 150, 0.6]] } : { x: 590, y: 220, clouds: [[610, 296, 1], [250, 160, 0.8]] }; },
		scene: picture, items: function () { return ASK; }, tags: tags, moved: sketch, card: card, out: out,
		say: function (sel) { return sel < 0 ? R.value.say + ' ' + R.valueNote + '. ' + R.asks : ASK[sel].name + ' is not on record. ' + ASK[sel].say; }, light: function (sel) { return sel < 0 ? '' : ASK[sel].id; },
		face: function (sel) { return sel < 0 ? { nm: 'Personal loan', fg: R.value.say, sb: 'One balance on record', nt: 'left on 1 Aug' } : { nm: ASK[sel].name, fg: '', sb: 'not on record', nt: '' }; },
		drag: function (q) { var at = Math.max(0.4, Math.min(N - 1.4, c.along(q[0]))); if (finger == null) { clearTimeout(lay2); lay(0, 120); } finger = at + 0.5; c.pose.at = at; c.pose.wide = 1; if (c.pose.on < 1) c.stage.move('on', c.pose.on, 1, 140, function (v) { c.pose.on = v; }); if (c.get('crack') < 1) c.stage.move('crack', c.get('crack'), 1, 160, function (v) { c.set('crack', v); }); c.ask(); return null; },
		dropped: function () { lay(1, 320).then(function () { finger = null; }); c.stage.move('crack', c.get('crack'), 0, 360, function (v) { c.set('crack', v); }); c.stage.move('on', c.pose.on, 0, 360, function (v) { c.pose.on = v; }); D.say('Blank inside: nothing on record says how it goes down.'); },
		press: function () { if (C.sel() >= 0) C.go(-1); }, events: function () { D.events(R, 3); },
		draw: function (phone) { c.angle(phone ? -0.72 : -0.42, phone ? 0.4 : 0.33); c.show(rows(), HI, [C.pad(), 3.2, phone ? 6 : 4.2]); c.index = function (id) { return /^p\d+$/.test(id) ? -1 : -1; }; if (K.reduced()) { rest.on = 1; rest.lay = 1; } },
		/* it opens along its whole length, and it is blank; then the pencil comes up, draws the three lines one after the other, and lies down again */
		arrive: function (ms) { var s = c.stage, q = c.pose; rest.on = 0; rest.lay = 1; q.wide = 1; c.set('crack', 1); return Promise.all([s.move('at', -2, N + 1.5, ms * 0.56, function (v) { q.at = v; }, Paper.soft), s.move('on', 1, 0, ms * 0.2, function (v) { q.on = v; }, Paper.out, ms * 0.44), lay(0, ms * 0.14, ms * 0.3), s.move('pen', 0, 1, ms * 0.42, function (v) { rest.on = v; }, Paper.plain, ms * 0.42)]).then(function () { c.set('crack', 0); if (C.sel() < 0 && !C.held()) return lay(1, ms * 0.16); }); },
		leave: function (ms) { clearTimeout(lay2); lay(1, ms * 0.5); c.stage.move('pen', rest.on, 0, ms * 0.5, function (v) { rest.on = v; }); }
	});
})();
