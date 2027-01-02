/* The card, paid in full. It stands large on an island that is free, and a hand turns it over: on the front what is owed today, on the back the last statement. The rock is that statement: dark on the day
   it came, green since the day it was paid. A card has no end, so there is no chain and no gate. */
Held(function (P) {
	'use strict';
	var R = K.data, el = D.el, st = {}, ev = {}; R.stats.rows.forEach(function (r) { st[r.id] = r; }); R.events.rows.forEach(function (r) { ev[r.id] = r; });
	/* a day as the record says it, 'Sun 1 Nov'; the year is today's own. The real record sends dates */
	function last(t, n) { return t.split(' ').slice(-n).join(' '); } var now = K.all.debts.today, YEAR = last(now, 1); function days(t) { return Math.round(Date.parse(last(t, 2) + ' ' + YEAR + ' 00:00 UTC') / 864e5); }
	var came = st.statement.note, paid = last(st.paid.note, 3), min = last(st.minimum.note, 3), next = st.next.say, due = last(st.next.note, 3), D0 = days(came), TODAY = Math.round(Date.parse(last(now, 3) + ' 00:00 UTC') / 864e5) - D0, PAID = days(paid) - D0, DUE = days(due) - D0;
	/* the faces, drawn here, with the colours of the page */
	function ink(x) { var q = D.rec.appendChild(el('i', '', null, { css: 'color:' + x })), c = getComputedStyle(q).color; q.remove(); return c; }
	function shape(x, pts, fill) { x.fillStyle = fill; x.beginPath(); x.moveTo(pts[0][0], pts[0][1]); pts.slice(1).forEach(function (p) { x.lineTo(p[0], p[1]); }); x.closePath(); x.fill(); }
	/* the card pressed on Debts, as paper: ink blue, and along its foot three ranges of folded paper */
	function face(x, w, h, foot) {
		var a = ink('var(--mp-hero)'), up = ink('color-mix(in oklab, var(--mp-hero) 80%, var(--d2))'), blue = ink('color-mix(in oklab, var(--d2) 72%, var(--mp-hero))'), pale = ink('color-mix(in oklab, var(--d2) 64%, var(--mp-hero-ink))'), coral = ink('color-mix(in oklab, var(--d1) 82%, var(--mp-hero))'), lit = ink('color-mix(in oklab, var(--d1) 70%, var(--mp-hero-ink))'); x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.fillStyle = a; x.fillRect(0, 0, w, h);
		shape(x, [[w * 0.5, 0], [w, 0], [w, h * 0.42]], up); var y = h - foot; if (!foot) return;
		shape(x, [[0, h], [0, y + foot * 0.42], [w * 0.17, y + foot * 0.12], [w * 0.36, h]], blue); shape(x, [[w * 0.17, y + foot * 0.12], [w * 0.36, h], [w * 0.2, h]], pale);
		shape(x, [[w * 0.2, h], [w * 0.47, y + foot * 0.34], [w * 0.74, h]], coral); shape(x, [[w * 0.47, y + foot * 0.34], [w * 0.74, h], [w * 0.52, h]], lit);
		shape(x, [[w * 0.55, h], [w * 0.83, y], [w, y + foot * 0.36], [w, h]], blue); shape(x, [[w * 0.83, y], [w, y + foot * 0.36], [w, h], [w * 0.88, h]], pale);
	}
	function write(x, s, px, py, size, o) { o = o || {}; x.fillStyle = o.ink || ink('var(--mp-hero-ink)'); x.font = (o.w || 700) + ' ' + size + 'px ' + Hold.font(o.round ? '--mp-font-round' : '--mp-font'); x.textAlign = o.to || 'left'; x.textBaseline = 'alphabetic'; x.fillText(s, px, py, o.max); }
	function say(s) { return D.hidden ? '\u2022\u2022\u2022\u2022' : s; }
	function round(x, l, t, w, h, r) { x.beginPath(); x.roundRect(l, t, w, h, r); x.fill(); }
	function front(x, w, h) {
		face(x, w, h, 196); var gold = ink('var(--gold)'), dark = ink('var(--mp-hero)'), i; write(x, R.title, 66, 132, 84, { w: 700, max: 760 });
		/* its chip, and the sign for paying by touch */
		x.fillStyle = gold; round(x, w - 214, 66, 148, 112, 20); x.strokeStyle = dark; x.lineWidth = 5; x.beginPath(); [[-214, 122, -166, 122], [-114, 122, -66, 122], [-166, 66, -166, 178], [-114, 66, -114, 178]].forEach(function (q) { x.moveTo(w + q[0], q[1]); x.lineTo(w + q[2], q[3]); }); x.stroke();
		x.strokeStyle = ink('var(--mp-hero-ink)'); x.lineWidth = 9; x.lineCap = 'round'; for (i = 0; i < 3; i++) { x.beginPath(); x.arc(w - 322, 122, 22 + i * 20, -0.75, 0.75); x.stroke(); }
		write(x, 'Owed today', 72, 268, 62, { w: 600 }); write(x, say(R.value.say), 60, 496, 262, { w: 800, round: true });
		var cx = w - 190, cy = 392; x.fillStyle = ink('color-mix(in oklab, var(--d3) 62%, var(--mp-hero-ink))'); x.beginPath(); x.arc(cx, cy, 92, 0, 7); x.fill(); x.strokeStyle = dark; x.lineWidth = 21; x.lineCap = x.lineJoin = 'round'; x.beginPath(); x.moveTo(cx - 42, cy + 2); x.lineTo(cx - 12, cy + 34); x.lineTo(cx + 45, cy - 35); x.stroke();
	}
	function back(x, w, h) {
		face(x, w, h, 0); x.fillStyle = ink('color-mix(in oklab, var(--mp-hero) 40%, black)'); x.fillRect(0, 56, w, 120); var pale = ink('color-mix(in oklab, var(--mp-hero-ink) 92%, var(--d2))');
		write(x, 'Statement \u00b7 ' + came, 70, 292, 62, { w: 600 }); write(x, say(st.statement.say), 60, 510, 226, { w: 800, round: true });
		x.fillStyle = pale; x.globalAlpha = 0.4; x.fillRect(70, 562, w - 140, 4); x.globalAlpha = 1; write(x, 'Paid in full ' + paid, 70, 654, 64, { w: 700, ink: ink('color-mix(in oklab, var(--d3) 46%, var(--mp-hero-ink))'), max: w - 140 });
	}
	function side(p) { return ((Math.round(p) % 2) + 2) % 2; }
	/* where the knob stands while the card turns: today on the front, the day of the statement on the back */
	function day(q) { return TODAY * (q <= 1 ? 1 - q : q - 1); }
	return {
		tone: null, longest: '\u00a31,458', month: function (i) { return D.month('2026-12') - (i % 2 ? 1 : 0); }, hour: function () { return 0.4; }, headNote: 'owed today', beside: ['Last statement', st.statement.say], way: function (t, tall) { return tall ? [0.91, 0.47] : [0.035, 0.34]; }, fast: 99,
		norm: function (p) { return ((p % 2) + 2) % 2; }, slide: day,
		hold: { thing: 'card', whole: true, step: Math.PI, last: 1, now: 0, from: -1, rise: null, depth: 2.2, foot: 3.1, top: 5.2, courses: 5, hour: function () { return 0.16; }, left: function (p) { return 0.5 - 0.5 * Math.cos(p * Math.PI); }, front: front, back: back },
		range: { from: 0, now: TODAY, to: TODAY, fold: 9, steps: [0, PAID, PAID + 0.01, TODAY], left: function (p) { return p <= PAID ? 1 : 0; } },
		ruler: { at: day, set: { max: DUE, today: TODAY, label: 'The days of the last statement', say: function (i) { var b = i < PAID; return b ? 'Statement, ' + came + ', ' + st.statement.say : 'Today, ' + R.value.say + ' owed'; }, jump: 30, ticks: [{ at: 0, short: last(came, 2), sub: 'statement', w: 3 }, { at: PAID, short: last(paid, 2), sub: 'paid in full', w: 2 }, { at: 30, short: '', w: 1 }, { at: DUE, short: last(due, 2), sub: 'next due', w: 2 }] } },
		turned: function (p, cur) { var want = p < PAID ? 1 : 0, c = Math.round(cur); return side(c) === want ? c : c + 1; },
		stops: [],
		at: function (i, phone) {
			if (i % 2) return { name: 'On the last statement \u00b7 ' + came, step: 'the last statement', say: st.statement.say, line: phone ? 'The rock is the statement: dark when it came, green once paid.' : 'The rock is the statement: dark on the day it came, green since ' + paid + ', when it was paid in full.', pairs: [['Minimum then', st.minimum.say + ', due ' + min], ['Paid', st.paid.say + ' ' + st.paid.note, 'own']] };
			return { name: 'Owed today \u00b7 ' + last(now, 3), step: 'today', say: R.value.say, line: phone ? 'Paid in full, so nothing is owed. Turn the card over.' : 'Paid in full on ' + paid + ', so nothing is owed and no interest is charged. Turn the card over to read it.', pairs: [['Last statement', st.statement.say], ['Next statement', next]] };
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
