/* MA-501, option 1c: a home, cut open. The mortgage lies at the bottom and is owed; above it is what is owned: the part of the price that is not owed, and what it has risen by since. */
(function () {
	'use strict';
	var R = K.data, V = R.values, last = V[V.length - 1], owed = O.num(R.loan.left);
	function is(k) { return O.layers().filter(function (l) { return k === 'owed' ? l.owed : k === 'grew' ? !l.owed && l.tone === 'up' : !l.owed && l.tone !== 'up'; }); }
	/* the valuation a layer was added by, and the one before it */
	function by(l) { for (var i = 1; i < V.length; i++) if (l.m === D.month(V[i].iso)) return i; return 0; }
	function whole(l) { return is('grew').length === 1; }
	O.page({
		key: 'A layer\u2019s height is its amount', day: 'valued ' + last.day.replace(/^\w+ /, ''), sub: 'worth now', whatNote: 'What if, not a forecast',
		name: function (l, v, phone) { if (l.owed) return phone ? 'Owed on it' : 'Owed on the mortgage'; if (l.tone === 'up') return v < 0 ? 'Less than was paid' : whole(l) ? 'Risen since' : 'Rise to ' + D.sayMonth(l.m); return l.from ? phone || v < l.v ? 'Yours' : 'Yours, of the price' : 'Price paid'; },
		when: function (l) { return l.owed ? 'today' : l.tone === 'up' ? whole(l) ? 'to ' + D.sayMonth(D.month(last.iso)) : '' : D.sayMonth(D.month(V[0].iso)); },
		light: function (l) { return l.owed ? 'owed' : l.tone === 'up' ? 'rose' : l.from ? 'own paid' : 'paid'; },
		press: function (k) { var q = is({ owed: 'owed', own: 'in', paid: 'in', rose: 'grew' }[k] || ''); return q.length ? q[q.length - 1].id : null; },
		find: function (q) { return q.id === 'bought' ? is('in')[0] : is('grew').filter(function (l) { return l.m === q.m; })[0] || is('grew')[0]; },
		line: function (l) {
			if (l.owed) return 'Owed to ' + R.loan.whose + '. Everything above it is owned.';
			if (l.tone === 'up') { if (whole(l)) return 'From ' + V[0].value + ' on ' + V[0].day + ' to ' + last.value + ' on ' + last.day + '.'; var i = by(l); return i ? 'From ' + V[i - 1].value + ' on ' + V[i - 1].day + ' to ' + V[i].value + ' on ' + V[i].day + '.' : ''; }
			return l.from ? 'Bought for ' + V[0].value + ' on ' + V[0].day + ', less what is still owed.' : 'Bought on ' + V[0].day + '.';
		},
		pairs: function (l) { return [['Share of the value', O.share(l.v, O.all)], [R.each_word, O.money(l.v / 2)]]; },
		rest: function () { return { name: 'All of it', line: O.mode() === 'years' ? 'From the ground up: what it was bought for, and what each valuation added.' : 'From the ground up: what is owed, your part of the price, and what it has risen by.' }; }
	});
})();
