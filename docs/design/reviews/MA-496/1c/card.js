/* MA-496, 1c: the credit card. The sea engraved on it is what is owed: high on the day of the statement, out once it is paid. It turns over in the hand. */
(function () {
	'use strict';
	var h = TK.h, s = TK.s, P = TK.P, R = TK.R, G = TK.G, f1 = TK.f1, D = K.data, C = K.all.debts.card, rec = document.getElementById('rec'), host = {}, st = {}, ev = {};
	K.$$('[data-host]', rec).forEach(function (n) { host[n.dataset.host] = n; }); D.stats.rows.forEach(function (r) { st[r.id] = r; }); D.events.rows.forEach(function (e) { ev[e.id] = e; });
	var OWED = Number(st.statement.say.replace(/[^\d.]/g, '')), WHO = D.over.split(' · ').pop().replace(/’s$/, ''), WHERE = D.over.split(' · ')[1], seed = OWED * 3, now = true, deg = 0, L = {}, scene = null, slip = null, seg = null, tb = null;

	/* the front, engraved at the size it is given: a sun in its rosette, a boat, and the sea that stands as high as what is owed */
	function front(n, art) {
		var w = n.clientWidth, y = n.clientHeight, k = w / 226, g = s('svg', { width: w, height: y, viewBox: '0 0 ' + w + ' ' + y }), sx = w * 0.74, sy = y * 0.34, i; TK.empty(art); art.appendChild(g); R(g, 0, 0, w, y, 't1');
		P(g, TK.relief(0, w, -4, y, 4.2, function (q, yy) { var dx = q - sx, dy = yy - sy, r = y * 0.17; return Math.sin(q / 46 + yy * 0.05) * 4 + (dy < 0 ? -1 : 1) * r * 0.7 * Math.exp(-(dx * dx + dy * dy) / (4 * r * r)); }), null, 't2', 0.8);
		/* two rosettes, one over the other: as the card turns they cross, as a banknote's do */
		var a = G(g, { transform: 'translate(' + f1(sx) + ' ' + f1(sy) + ')' }), r1 = G(a); L.r2 = G(a); TK.rosette(r1, 0, 0, y * 0.52, seed, 't3', 0.7); TK.rosette(L.r2, 0, 0, y * 0.37, seed + 57, 't4', 0.7); P(a, TK.ring(0, 0, y * 0.145), 'var(--mp-coral)');
		var d = ''; for (i = 0; i < 7; i++) { var yy = y * 0.145 * (0.12 + i * 0.13), c = Math.sqrt(Math.max(0, y * y * 0.145 * 0.145 - yy * yy)) - 1; d += 'M' + f1(-c) + ' ' + f1(yy) + 'H' + f1(c); } P(a, d, null, 't1', 1);
		/* the gauge: a line for each £500, and the statement's own mark */
		L.lift = y * 0.3; var low = y * 0.7, gx = w - 11 * k; d = 'M' + f1(gx) + ' ' + f1(low - L.lift - 5) + 'V' + f1(y); for (i = 0; i <= OWED; i += 500) d += 'M' + f1(gx) + ' ' + f1(low - L.lift * i / OWED) + 'h' + f1(5 * k); if (!TK.hidden) { P(g, d, null, 'on', 1.6); P(g, 'M' + f1(gx - 2 * k) + ' ' + f1(low - L.lift) + 'h' + f1(8 * k), null, 'lit', 3); }
		L.sea = G(g); var b = G(L.sea, { transform: 'translate(' + f1(w * 0.53) + ' ' + f1(low - 1) + ') scale(' + f1(k * 1.06) + ')' }); L.boat = G(b);
		P(L.boat, 'M-20 -7h42l-8 10h-26z', 'on'); P(L.boat, 'M2 -9v-36c12 9 17 22 18 36z', 'on'); P(L.boat, 'M-1.500 -9v-29c-8 8 -14 18 -15 29z', 't4'); P(L.boat, 'M5 -13h12M5 -19h10.500M4.500 -25h8M4 -31h5M-4 -13h-9.500M-4 -19h-6M-17 -3.500h34', null, 't1', 0.8); P(L.boat, 'M.500 -47v38', null, 'on', 1.2); P(L.boat, 'M.500 -47h7l-2 2.200l2 2.200h-7z', 'lit');
		for (i = 0; i < 9; i++) TK.clouds(L.sea, low + 3 + i * y * 0.075, -6, w + 6, y * (0.05 + i * 0.009), 40 + i, { fill: i % 2 ? 't2' : 't1', line: i % 2 ? 't4' : 't3', to: y * 1.4, w: 0.8 });
		/* the chip, and the mark for paying by a touch */
		var q = G(g, { transform: 'translate(' + f1(w * 0.062) + ' ' + f1(y * 0.3) + ') scale(' + f1(k) + ')' }); R(q, -3, -3, 66, 33, 't1', 6); R(q, 0, 0, 36, 27, 't4', 5); P(q, 'M0 9h11v9H0M36 9H25v9h11M11 0v27M25 0v27M11 13.500h14', null, 't0', 1); P(q, 'M45 8q5 5.500 0 11M50 5q8 8.500 0 17M55 2q11 11.500 0 23', null, 'on', 1.8, { 'stroke-linecap': 'round' });
		tide(false);
	}
	function back(n, art) {
		var w = n.clientWidth, y = n.clientHeight, g = s('svg', { width: w, height: y, viewBox: '0 0 ' + w + ' ' + y }), i; TK.empty(art); art.appendChild(g); R(g, 0, 0, w, y, 't1'); P(g, TK.relief(0, w, -4, y + 4, 4.2, function (q, yy) { return Math.sin(q / 46 - yy * 0.05) * 4; }), null, 't2', 0.8);
		TK.rosette(g, w * 0.82, y * 0.72, y * 0.42, seed, 't3', 0.7); P(g, TK.ring(w * 0.82, y * 0.72, y * 0.09), 'var(--mp-coral)'); R(g, 0, y * 0.11, w, y * 0.19, 't0'); TK.weave(g, -4, w, y * 0.205, y * 0.075, seed, 't2', 0.7);
		R(g, 18, y * 0.41 - 4, w * 0.52 + 8, 46, 't4', 4); TK.weave(g, 22, 18 + w * 0.52, y * 0.41 + 44, 3, seed, 't3', 0.7);
	}
	/* the sea on the card: up to its mark on the statement's day, out when it is paid */
	function tide(move) { var to = now || TK.hidden ? 0 : -L.lift, from = now ? -L.lift : 0; L.sea.style.transform = 'translateY(' + f1(to) + 'px)'; if (move && !TK.hidden) { K.play(L.sea, [{ transform: 'translateY(' + f1(from) + 'px)' }, { transform: 'translateY(' + f1(to) + 'px)' }], 760, { easing: K.ease.sheet }); K.play(L.boat, [{ transform: 'none' }, { transform: 'rotate(' + (now ? 7 : -7) + 'deg)', offset: 0.35 }, { transform: 'rotate(' + (now ? -3 : 3) + 'deg)', offset: 0.75 }, { transform: 'none' }], 860); } TK.empty(L.owed); TK.words(L.owed, (now ? D.value.say : st.statement.say) + ' owed'); }
	function day(y, move) {
		var same = now === y; now = y; K.$$('button', seg).forEach(function (b, i) { b.setAttribute('aria-pressed', (i === 1) === now); }); slip.classList.toggle('then', !now); tide(move && !same);
		if (move && !same && now) { TK.land(L.stamp, 'rotate(-4deg)', 220, 1.4); TK.give(slip, { delay: 220, rest: rec.clientWidth < 700 ? '' : 'rotate(3deg)' }); } if (move && !same) TK.empty(host.status).textContent = TK.plain(now ? 'Today: ' + D.value.say + ' owed, paid in full.' : st.statement.note + ': ' + st.statement.say + ' owed.');
	}
	/* the card in the hand: it follows the finger round, and rests on whichever side is nearer */
	function hold(a) { deg = a; L.turn.style.transform = 'rotateY(' + f1(a) + 'deg)'; if (L.r2) L.r2.setAttribute('transform', 'rotate(' + f1(a * 0.5) + ')'); }
	function side() { return Math.abs(Math.round(deg / 180)) % 2 === 1; }
	function settle(to, ms) { var from = deg; if (to === from) return faces(); TK.ride(function (p) { hold(p === 1 ? to : from + (to - from) * p); if (p === 1) faces(); }, ms); }
	function faces() { var b = side(); L.f.setAttribute('aria-hidden', b); L.b.setAttribute('aria-hidden', !b); TK.empty(tb); tb.appendChild(TK.icon('repeat-2')); tb.appendChild(document.createTextNode(b ? 'Front' : 'Back')); tb.setAttribute('aria-label', b ? 'Turn to the front of the card' : 'Turn the card over'); }
	function turn() { K.stop(); settle(Math.round(deg / 180) * 180 + (side() ? -180 : 180), 520); }

	function bg(b) {
		TK.empty(b); var w = scene.clientWidth, y = scene.clientHeight, small = rec.clientWidth < 700, g = s('svg', { width: w, height: y, viewBox: '0 0 ' + w + ' ' + y, 'aria-hidden': 'true' }), sx = small ? w * 0.8 : w * 0.63, sy = small ? 66 : y * 0.4, r = small ? 74 : y * 0.36, i; b.appendChild(g);
		P(g, TK.relief(0, w, -4, y, 5, function (q, yy) { var dx = q - sx, dy = yy - sy; return Math.sin(q / 60 + yy * 0.05) * 3 + (dy < 0 ? -1 : 1) * r * 0.5 * Math.exp(-(dx * dx + dy * dy) / (3 * r * r)); }), null, 'var(--cd-ln)', 1); TK.rosette(g, sx, sy, r * 1.62, seed, 'var(--cd-ln)', 1.1); P(g, TK.ring(sx, sy, r), 'var(--mp-coral)'); var d = ''; for (i = 1; i < 12; i++) { var c = Math.sqrt(1 - i * i / 144) * r - 1; d += 'M' + f1(sx - c) + ' ' + f1(sy + r * i / 12) + 'h' + f1(2 * c); } P(g, d, null, 'var(--cd-sky)', 1.2);
		for (i = 0; i < 5; i++) TK.clouds(g, y * (small ? 0.62 : 0.76) + i * (small ? 26 : 19), -8, w + 10, 15 + i * 2.5, 60 + i, { fill: 'var(--cd-sea)', line: 'var(--cd-sl)', to: y, w: 1 });
	}

	function top() {
		var n = TK.empty(host.top), nx = ev.next, clear = D.line.split('. ')[0] === 'Clear today'; n.appendChild(TK.head(Object.assign({}, D, { line: clear ? 'Clear today, so nothing is owed and no interest is charged.' : D.line })));
		var fa = h('span', 'pl-art', null, { 'aria-hidden': 'true' }), ba = h('span', 'pl-art', null, { 'aria-hidden': 'true' }); L.owed = h('b', 'pl-o', ''); L.f = h('div', 'pl cd-face', [fa, h('b', 'pl-n', D.title), h('span', 'pl-h', WHO), L.owed]); L.b = h('div', 'pl cd-face b', [ba, h('span', 'sig', WHO), h('b', 'no', [h('span', '', D.title + ' · ' + WHERE), 'Number not on record'])]);
		L.turn = h('div', 'cd-turn', [L.f, L.b]); var hand = h('div', 'cd-hold', L.turn), b = h('div', 'cd-bg'); L.stamp = h('b', 'cd-stamp', [ev.paid.title.split(' · ')[0], h('span', '', ev.paid.title.split(' · ')[1])]);
		slip = h('section', 'cd-slip', [h('h3', '', 'Statement · ' + st.statement.note), h('b', 'big', st.statement.say), h('dl', '', [h('dt', '', st.minimum.label), h('dd', '', st.minimum.say), h('dt', '', 'Due'), h('dd', '', st.minimum.note.replace(/^due /, ''))]), h('div', 'cd-well', ['To pay', L.stamp]), h('p', '', ev.paid.note)], { 'aria-label': 'The last statement' }); scene = h('div', 'cd-scene', [b, hand, slip]);
		seg = TK.seg('The card on', [['then', ev.statement.title.split(' · ')[1]], ['now', 'Today']], now ? 'now' : 'then', function (x) { K.stop(); day(x === 'now', true); }); tb = h('button', 'cd-tb', '', { type: 'button', go: turn });
		n.appendChild(h('div', 'rc-pic cd-pic', [scene, h('div', 'cd-bar', [h('p', 'mp-foot', TK.hidden ? 'Amounts are hidden, so the sea on the card stays still.' : 'The sea on the card is what is owed.'), tb, seg])]));
		var due = nx.note.split('; '), stub = TK.stub(seed, [nx.title.split(' · ')[0], nx.title.split(' · ')[1], nx.say, (due[0] + '. ' + due[1])]); stub.insertBefore(h('div', 'cd-blank', ['Balance', h('i'), 'Minimum', h('i')], { 'aria-hidden': 'true' }), stub.lastChild); n.appendChild(stub); stub.draw();
		front(L.f, fa); back(L.b, ba); bg(b); hold(side() ? 180 : 0); faces(); day(now, false);
		var from = 0, held = false; TK.drag(hand, function (x, y, dx) { if (!held) { K.stop(); held = true; from = deg; } hold(from + dx / hand.clientWidth * 180); }, function (moved, x, y, dx) { held = false; if (!moved) { turn(); return; } var to = Math.round((deg + (Math.abs(dx) > 40 ? Math.sign(dx) * 40 : 0)) / 180) * 180; settle(to, 340); });
	}
	function facts() { var ends = { label: 'Ends', say: 'No end date', note: C.foot.replace(/^A card has no end date: its/, 'Its').replace(/\.$/, '') + ', sent in the chat.' }; TK.small(host.facts, [[ends.label, 'no end date', null, function () { TK.sheet(ends.say, null, h('p', 'mp-sub', ends.note)); }]].concat(TK.smallprint(D))); }
	function all() { top(); facts(); }
	TK.onDraw(all); TK.onWidth(rec, all);
	/* the arrival: the statement's day, the sea at its mark; the stamp comes down, the sea goes out, and the figure goes with it */
	function arrive() {
		hold(0); faces(); day(true, false); if (K.reduced() || TK.hidden) return; TK.count(K.$('.rc-val b', host.top), OWED, D.value.n, K.pounds, 760); now = false; day(true, true);
		K.play(L.turn, [{ transform: 'translateY(16px) rotateY(-16deg)' }, { transform: 'rotateY(0deg)' }], 620); 
	}
	K.onPlay(arrive); arrive();
	/* what the switch between the looks carries to the other one */
	if (window.LOOK) LOOK.page({ get: function () { return now ? '' : '1'; }, set: function (m) { if (m === '1') day(false, false); }, parts: function () { return { sum: [K.$('.rc-val b', host.top)], card: [L.turn] }; } });
})();
