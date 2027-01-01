/* The personal loan with one balance, four months old, and nothing else. The loan paper stands on a rock nobody has measured; the one day it was read is cut in the stone, and three empty places in the
   ground, each shaped for what belongs in it, fill with light when they are touched. Nothing is drawn that the record does not say. */
Held(function (P) {
	'use strict';
	var R = K.data, el = D.el, M = D.month(R.balance_on), day = R.events.rows[0].title.split(' \u00b7 ')[1], short = day.slice(day.indexOf(' ') + 1);
	var ASK = {
		payment: { name: 'The payment', say: 'Not on record', line: 'How much goes out each month, and on which day. With it, the stone is cut into payments.', words: 'The payment on my Banyan Bank loan is ', go: 'Add its payment', ic: 'paid' },
		rate: { name: 'The rate', say: 'Not on record', line: 'What the bank charges a year. With it, each payment shows what was interest.', words: 'The rate on my Banyan Bank loan is ', go: 'Add its rate', ic: 'sum' },
		ends: { name: 'The end', say: 'Not on record', line: 'The month of the last payment. With it, there is a gate to walk to, and a day the chain lets go.', words: 'The last payment on my Banyan Bank loan is in ', go: 'Add its end', ic: 'flag' }
	}, IDS = ['payment', 'rate', 'ends'];
	function add(id) { return function (e) { P.chat(ASK[id].words, e.currentTarget, ASK[id].go, 'MyPaisa asks for what is missing, and its way down is drawn here.'); }; }
	function near(id) { var i = IDS.indexOf(id), q = ASK[id]; return function () { return { name: q.name, say: q.say, line: q.line, extra: [el('div', 'h-two', [P.button('update', q.go, add(id), 'main', { 'aria-haspopup': 'dialog', 'data-add': id }), P.button('right', ASK[IDS[(i + 1) % 3]].name, function () { P.near(IDS[(i + 1) % 3]); }, '', { 'aria-label': 'On to: ' + ASK[IDS[(i + 1) % 3]].name })])] }; }; }
	return {
		tone: 'c3', still: true, longest: '\u20b91,80,000', headNote: 'on ' + short.slice(0, short.lastIndexOf(' ')), month: function () { return M + 4; },
		norm: function () { return 0; },
		hold: { thing: 'letter', whole: true, step: Math.PI * 2, last: 0, now: 0, from: -0.32, rise: null, chained: true, rough: true, depth: 2.55, foot: 2.5, top: 4.5, yaw: -0.06, up: 0.27, date: short, dateAt: 0.24, hour: function () { return 0.1; }, sockets: [{ id: 'payment', a: -1.14, shape: 'square' }, { id: 'rate', a: -0.46, shape: 'round' }, { id: 'ends', a: 0.66, shape: 'gate' }] },
		hour: function () { return 0.4; }, way: function (t, tall) { return tall ? [0.89, 0.44] : [0.145, 0.25]; },
		range: null,
		ruler: { at: function () { return 0; }, set: { max: 1, from: -1.4, to: 5.4, today: 4.05, blank: true, label: 'The days on record', ticks: [{ at: 0, short: short, sub: 'the one balance on record', w: 3 }] } },
		stops: [],
		at: function (i, phone) { return { name: 'Left to pay on ' + day, say: R.value.say, line: phone ? 'Touch an empty place in the ground to fill it.' : 'One balance, ' + R.chips[1].text + ', so the rock is not measured. Touch an empty place in the ground to fill it in.', pairs: [['In pounds', R.alt.say], ['Of all that is owed', R.context.of_all_owed]] }; },
		plates: function (i, phone) { return [{ part: 'payment', text: 'Payment?', side: 'left', short: true }, { part: 'rate', text: 'Rate?', side: 'left', only: true, dy: phone ? 34 : 30 }, { part: 'ends', text: 'End?', side: 'right', short: true }].map(function (p) { p.label = ASK[p.part].name + ', not on record. Go nearer'; p.r = phone ? 12 : 18; return p; }); },
		near: { payment: near('payment'), rate: near('rate'), ends: near('ends'), date: function () { return { name: 'The one day it was read', say: short, line: R.value.say + ' was left to pay then, ' + R.events.rows[0].note + '. What was paid since is not on record.', pairs: [] }; }, thing: function () { return { name: 'The loan paper', say: R.details_on_record[0].say, line: 'Held with them; nothing else about it is on record yet. A statement sent in the chat fills most of it in.', pairs: [] }; } },
		press: function (id) { if (id === 'owed' || id === 'chain') { P.near('date'); return true; } if (id === 'own') { P.away(); return true; } },
		ring: function (i, near) { return near || 'balance'; },
		acts: function () { return [P.button('update', 'Add in chat', function (e) { P.chat('My Banyan Bank loan: ', e.currentTarget, 'Add what is missing', R.asks); }, 'main', { 'aria-haspopup': 'dialog', 'data-chat': '1' }), P.update(), P.ask()]; },
		strip: function () { var n = P.strip('The loan\u2019s figures'); IDS.forEach(function (id) { var c = K.$('[data-stat="' + id + '"]', n); if (c) c.classList.add('gap'); }); return n; },
		cols: function () { return [[P.events(R.events.rows.map(function (r) { return Object.assign({ at: 'date' }, r); }), function () { P.near('date'); }, null, R.events.aside)], [P.details()]]; }
	};
});
