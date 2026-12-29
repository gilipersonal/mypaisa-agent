/* MA-501, option 1c: a savings account. One balance, so one calm layer: nothing to cut finely. Under it, the same water beside the rest of the cash the household can use, each as long as its amount. */
(function () {
	'use strict';
	var R = K.data, C = R.context, all = O.num(C.value), rest = O.num(C.rest), sv = D.sv;
	function boat() { return sv('svg', { viewBox: '0 0 60 56', width: 60, height: 56, 'class': 's-boat', 'aria-hidden': 'true' }, [sv('path', { d: 'M28 4 V42 H8 C16 30 24 18 28 4 Z', 'class': 'sail' }), sv('path', { d: 'M32 10 V42 H52 C48 28 42 18 32 10 Z', 'class': 'sail b' }), sv('path', { d: 'M5 45 H55 L47 55 H13 Z', 'class': 'hull' })]); }
	function wave() { return sv('svg', { viewBox: '0 0 240 10', preserveAspectRatio: 'none', 'class': 's-wave', 'aria-hidden': 'true' }, [sv('path', { d: 'M0 10 V5 C10 0 20 0 30 5 S50 10 60 5 S80 0 90 5 S110 10 120 5 S140 0 150 5 S170 10 180 5 S200 0 210 5 S230 10 240 5 V10 Z' })]); }
	function part(cls, n, name, say, note, kid) { return D.el('div', 's-part ' + cls, [kid || null, wave(), D.el('div', 's-in', [D.el('span', 'nm', name), D.el('b', '', say), note ? D.el('span', 'pc', note) : null])], { css: 'flex:' + (D.hidden ? 1 : n) + ' 1 0' }); }
	O.page({
		modes: ['parts'], key: 'Its height is its amount', day: 'on ' + R.as_of.replace(/^\w+ /, ''), sub: R.as_of_age,
		name: function () { return 'The balance'; }, when: function () { return R.as_of_age; },
		light: function () { return 'age'; }, press: function () { return O.layers()[0].id; }, find: function () { return O.layers()[0]; },
		line: function () { return 'The balance on ' + R.as_of + ', ' + R.as_of_age + '. What it is today is not on record.'; },
		rest: function () { return { line: 'The balance on ' + R.as_of + ', ' + R.as_of_age + '. What it is today is not on record.' }; },
		rows: function (U, el) {
			var cash = el('div', 'fx s-cash', [el('header', 'fx-hd', [el('h3', '', 'All the cash to use now'), el('span', 'as', C.value + ' in ' + C.accounts + ' accounts')]), el('div', 's-sea', [part('mine', O.all, 'This account', R.value, C.this_pct, boat()), part('', rest, 'The other three', C.rest, D.hidden ? '' : O.share(rest, all).replace('.0%', '%'))], { 'data-drawn': '1' }), el('p', 'p-lab', D.hidden ? 'Drawn alike while amounts are hidden.' : 'Each is as long as its amount.')], { role: 'group', 'aria-label': 'All the cash to use now' });
			return [[[cash, U.events], [U.notes, U.details, U.files]]];
		}
	});
})();
