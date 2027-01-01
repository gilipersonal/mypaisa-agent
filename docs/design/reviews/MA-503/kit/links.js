/* MA-503: in this round's live pages, a link opens this round's own page: Debts with its new pictures, and a loan's or the card's new page (MA-505). Loaded straight after MA-496's 1d.js, which makes the links. */
(function () {
	'use strict';
	var D = window.D, was = D.href, own = document.documentElement.dataset.option || '';
	D.href = function (page, more) {
		var at = was(page, more), rest = at.slice(at.lastIndexOf('-', at.indexOf('.html')));
		if (page === 'debts') return own.charAt(0) === '2' ? own + '-debts' + rest : '../../MA-503/views/p-debts' + rest;
		return '../../MA-505/views/d2-' + (page === 'card' ? 'card' : 'mortgage') + rest;
	};
})();
