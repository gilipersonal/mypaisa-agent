/* The card, paid in full. It stands large on an island that is free, and a hand turns it over: on the front what is owed today, on the back the last statement. The rock is that statement: dark on the day
   it came, green since the day it was paid. A card has no end, so there is no chain and no gate. */
Held(function (P) {
	'use strict';
	var R = K.data, el = D.el, st = {}, ev = {}, TODAY = 31, PAID = 19; R.stats.rows.forEach(function (r) { st[r.id] = r; }); R.events.rows.forEach(function (r) { ev[r.id] = r; });
	var came = st.statement.note, paid = st.paid.note.replace('in full, ', ''), min = st.minimum.note.replace('due ', ''), next = st.next.say, due = st.next.note;
	/* the faces, drawn here, with the colours of the page */
	function ink(x) { var q = D.rec.appendChild(el('i', '', null, { css: 'color:' + x })), c = getComputedStyle(q).color; q.remove(); return c; }
	function face(x, w, h, night) {
		var a = ink('var(--mp-hero)'), b = ink('color-mix(in oklab, var(--mp-hero) 74%, var(--d2))'), c = ink('color-mix(in oklab, var(--mp-hero) 84%, var(--d2))'); x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = a; x.fillRect(0, 0, w, h);
		/* folded paper: three broad planes, as everything in this world has */
		[[c, [[0, 0], [w * 0.62, 0], [w * 0.2, h], [0, h]]], [b, [[w * 0.62, 0], [w, 0], [w, h * 0.3], [w * 0.42, h * 0.48]]]].forEach(function (q) { x.fillStyle = q[0]; x.beginPath(); q[1].forEach(function (p, i) { x[i ? 'lineTo' : 'moveTo'](p[0], p[1]); }); x.fill(); }); return x;
	}
	function write(x, s, px, py, size, o) { o = o || {}; x.fillStyle = o.ink || ink('var(--mp-hero-ink)'); x.font = (o.w || 700) + ' ' + size + 'px ' + Hold.font(o.round ? '--mp-font-round' : '--mp-font'); x.textAlign = o.to || 'left'; x.textBaseline = 'alphabetic'; x.fillText(s, px, py, o.max); }
	function say(s) { return D.hidden ? '\u2022\u2022\u2022\u2022' : s; }
	function round(x, l, t, w, h, r) { x.beginPath(); x.roundRect(l, t, w, h, r); x.fill(); }
	function front(x, w, h, night) {
		face(x, w, h, night); var gold = ink('var(--gold)'), dark = ink('var(--mp-hero)'); write(x, R.title, 70, 128, 76, { w: 700 }); write(x, R.over.split(' \u00b7 ').slice(0, 2).join(' \u00b7 '), 72, 184, 38, { w: 500 });
		x.fillStyle = gold; round(x, w - 226, 72, 150, 112, 22); x.strokeStyle = dark; x.lineWidth = 5; x.beginPath(); [[-226, 128, -176, 128], [-126, 128, -76, 128], [-176, 72, -176, 184], [-126, 72, -126, 184]].forEach(function (q) { x.moveTo(w + q[0], q[1]); x.lineTo(w + q[2], q[3]); }); x.stroke();
		write(x, 'Owed today', 72, 410, 44, { w: 600 }); write(x, say(R.value.say), 64, 640, 236, { w: 800, round: true });
		x.fillStyle = ink('var(--d3)'); x.fillStyle = ink('color-mix(in oklab, var(--d3) 70%, var(--mp-hero-ink))'); x.beginPath(); x.arc(w - 150, h - 150, 74, 0, 7); x.fill(); x.strokeStyle = dark; x.lineWidth = 17; x.lineCap = x.lineJoin = 'round'; x.beginPath(); x.moveTo(w - 184, h - 148); x.lineTo(w - 160, h - 122); x.lineTo(w - 114, h - 178); x.stroke();
	}
	function back(x, w, h, night) {
		face(x, w, h, night); x.fillStyle = ink('color-mix(in oklab, var(--mp-hero) 40%, black)'); x.fillRect(0, 52, w, 104); var pale = ink('color-mix(in oklab, var(--mp-hero-ink) 92%, var(--d2))');
		write(x, 'Statement \u00b7 ' + came, 72, 250, 44, { w: 600 }); write(x, say(st.statement.say), 64, 430, 190, { w: 800, round: true });
		[['Minimum', say(st.minimum.say) + ', by ' + min], ['Paid', 'in full, ' + paid], ['Next', next + ', ' + due]].forEach(function (q, i) { var y = 520 + i * 68; x.fillStyle = pale; x.globalAlpha = 0.3; x.fillRect(72, y - 48, w - 144, 3); x.globalAlpha = 1; write(x, q[0], 72, y, 41, { w: 500, ink: pale }); write(x, q[1], w - 72, y, 41, { w: 700, to: 'right', max: w - 340 }); });
	}
	function side(p) { return ((Math.round(p) % 2) + 2) % 2; }
	/* where the knob stands while the card turns: today on the front, the day of the statement on the back */
	function day(q) { return TODAY * (q <= 1 ? 1 - q : q - 1); }
	return {
		tone: null, longest: '\u00a31,458', month: function (i) { return D.month('2026-12') - (i % 2 ? 1 : 0); }, hour: function () { return 0.4; }, headNote: R.valueNote, fast: 99,
		norm: function (p) { return ((p % 2) + 2) % 2; }, slide: day,
		hold: { thing: 'card', whole: true, step: Math.PI, last: 1, now: 0, from: -1, rise: null, depth: 2.5, foot: 3.0, top: 5.25, courses: 5, hour: function () { return 0.16; }, left: function (p) { return 0.5 - 0.5 * Math.cos(p * Math.PI); }, face: { front: front, back: back } },
		range: { from: 0, now: TODAY, to: TODAY, fold: 9, steps: [0, 6, 13, PAID, PAID + 0.01, TODAY], left: function (p) { return p <= PAID ? 1 : 0; } },
		ruler: { at: day, set: { max: 49, today: TODAY, label: 'The days of the last statement', say: function (i) { var b = i < PAID; return b ? 'Statement, ' + came + ', ' + st.statement.say : 'Today, ' + R.value.say + ' owed'; }, jump: 30, ticks: [{ at: 0, short: came.replace(/^\w+ /, ''), sub: 'statement', w: 3 }, { at: PAID, short: paid.replace(/^\w+ /, ''), sub: 'paid in full', w: 2 }, { at: 30, short: '', w: 1 }, { at: 49, short: due.replace(/^due \w+ /, ''), sub: 'next due', w: 2 }] } },
		turned: function (p, cur) { var want = p < PAID ? 1 : 0, c = Math.round(cur); return side(c) === want ? c : c + 1; },
		stops: [],
		at: function (i, phone) {
			if (i % 2) return { name: 'The last statement \u00b7 ' + came, say: st.statement.say, unit: 'owed then', line: phone ? 'The rock is the statement: dark when it came, green once paid.' : 'The rock is the statement: dark on the day it came, green since ' + paid + ', when it was paid in full.', pairs: [['Minimum then', st.minimum.say + ', due ' + min], ['Paid', st.paid.say + ' ' + st.paid.note, 'own']] };
			return { name: 'Today', say: R.value.say, unit: R.valueNote, line: phone ? 'Paid in full, so nothing is owed. Turn the card over.' : 'Paid in full on ' + paid + ', so nothing is owed and no interest is charged. Turn the card over to read it.', pairs: [['Last statement', st.statement.say], ['Next statement', next]] };
		},
		plates: function (i, phone) { return [{ part: 'turn', text: 'Turn it over', side: 'left', room: 136, dy: phone ? 22 : 0, go: function () { var g = P.page(); P.go(Math.round(g.to) + 1, 620); }, label: i % 2 ? 'Turn the card over, to what is owed today' : 'Turn the card over, to the last statement' }, i % 2 ? { part: 'owed', text: 'Owed then', sub: st.statement.say, side: 'right', go: function () { P.near('owed'); } } : { part: 'own', text: 'Paid in full', sub: paid, side: 'right', short: true }]; },
		near: {
			own: function (i) { return i % 2 ? null : { name: 'Paid in full \u00b7 ' + paid, say: st.paid.say, line: 'The whole rock turned green that day: ' + ev.paid.note + '.', pairs: [['The minimum was', st.minimum.say]] }; },
			owed: function (i) { return i % 2 ? { name: 'The last statement \u00b7 ' + came, say: st.statement.say, line: 'The whole rock was dark that day. The least to pay was ' + st.minimum.say + ', by ' + min + '.' } : null; }
		},
		press: function (id) { if (id === 'thing') { P.go(Math.round(P.page().to) + 1, 620); return true; } },
		ring: function (i, near) { return i % 2 ? 'statement minimum' : 'paid'; },
		acts: function () { return [P.button('turn', 'Turn it over', function () { P.go(Math.round(P.page().to) + 1, 620); }, 'main', { 'data-over': '1' }), P.update(), P.ask()]; },
		strip: function () { return P.strip('The last statement'); },
		cols: function () { var at = { next: 0, paid: 0, statement: 1 }, rows = R.events.rows.map(function (r) { return Object.assign({ at: at[r.id] }, r); }); return [[P.events(rows, function (i) { var g = P.page(), c = Math.round(g.to); P.go(side(c) === i ? c : c + 1, 620); }, null, R.events.aside)], [P.details(R.stats.note)]]; }
	};
});
