/* MA-501, option 1c: a savings account. One balance, so one layer: a strongroom with the one amount in it, under the bank that keeps it, and in the card the same account beside the rest of the cash the household can use. */
(function () {
	'use strict';
	var R = K.data, C = R.context, all = O.num(C.value), rest = O.num(C.rest);
	/* all the cash to use now: this account beside the rest of it, each as long as its amount */
	function part(cls, n, name, say, note) { return D.el('div', 's-part ' + cls, [D.el('span', 'nm', name), D.el('b', '', say), D.el('span', 'pc', note)], { css: 'flex:' + n + ' 1 0' }); }
	function cash() {
		if (D.hidden) return null; return D.el('section', 's-cash', [D.el('h3', '', 'All the cash to use now'), D.el('div', 's-row', [part('mine', O.all, 'This one', R.value, C.this_pct), part('', rest, 'The other three', C.rest, O.share(rest, all).split('.0%').join('%'))], { 'data-drawn': '1' }), D.el('p', 'p-lab', C.value + ' in ' + C.accounts + ' accounts, each as long as its amount.')]);
	}
	O.page({
		modes: ['parts'], key: 'Its height is its amount', day: 'on ' + R.as_of.replace(/^\w+ /, ''), sub: R.as_of_age,
		name: function () { return 'The balance'; }, when: function () { return R.as_of_age; },
		light: function () { return 'age'; }, press: function () { return O.layers()[0].id; }, find: function () { return O.layers()[0]; },
		line: function () { return 'The balance on ' + R.as_of + ', ' + R.as_of_age + '. What it is today is not on record.'; },
		rest: function () { return { line: 'The balance on ' + R.as_of + ', ' + R.as_of_age + '. What it is today is not on record.' }; },
		aside: cash,
		rows: function (U) { return [[[U.events, U.notes, U.files], U.details]]; }
	});
})();
