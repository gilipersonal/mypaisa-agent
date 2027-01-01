/* MA-503: the new pictures where they are small: the five islands of the picker, and the mark before a record's name in the card, the full list and every sheet that lists records.
   It is loaded after 3a.js and before 3a/assets.js, and changes neither. U.isle is replaced whole: the same ground, and on it the one thing that says the kind soonest. A row's mark is made inside
   assets.js, so the row itself is caught as it is made (U.el, a row with a record's id) and the drawing in its tile is changed for the record's own type's, from Flat.draw.
   A flat drawing has its colours in it, by day or by night: each one drawn here is remembered, and drawn again when the page changes its light. */
(function () {
	'use strict';
	var U = window.U, Flat = window.Flat, sv = U.sv, was = U.el, root = document.documentElement, drawn = new WeakMap();
	function night() { return root.classList.contains('t-dark'); }
	/* keep: a node and how to draw what is in it */
	function keep(n, draw) { n.setAttribute('data-pic', ''); drawn.set(n, draw); draw(n); return n; }
	new MutationObserver(function () { Array.prototype.forEach.call(document.querySelectorAll('[data-pic]'), function (n) { var d = drawn.get(n); if (d) d(n); }); }).observe(root, { attributes: true, attributeFilter: ['class'] });

	/* ---- the picker's islands. The ground is 3a.js's own, to the letter ---- */
	var GROUND = [['r1', 'M-50 0 -44 13 -30 20 -21 35 -7 33 3 47 13 36 25 33 33 19 45 12 50 0 0 10z'], ['r0', 'M3 47 13 36 25 33 33 19 45 12 50 0 22 8 14 22z'], ['r2', 'M-50 0 -44 13 -30 20 -21 35 -14 21 -22 8z'], ['r3', 'M-14 21 -21 35 -7 33 3 47 14 22 4 28z'], ['g0', 'M-50 0 -46 6 -30 11 -8 14 20 12 42 7 50 0 0 4z'], ['g1', 'M-50 0 -43 -7 -24 -12 4 -14 30 -11 46 -5 50 0 40 5 18 9 -10 10 -36 7z']];
	/* the kind's most telling thing, and where it stands: across, up, and how large */
	var SIGN = new Map([['property', ['house', -1, 4, 0.72]], ['pensions', ['workplace_pension', -1, 4, 0.72]], ['investments', ['etf', 0, 4, 0.7]], ['deposits', ['fixed_deposit', 0, 4, 0.66]], ['cash', ['savings_account', 0, 4, 0.66]]]);
	U.isle = function (id, w, tone) {
		var q = SIGN.get(id) || SIGN.get('property'), cls = tone || U.tone(id), top = sv('g', { transform: 'translate(' + q[1] + ' ' + q[2] + ') scale(' + q[3] + ')' });
		var s = sv('svg', { 'class': 'u-isle i-k ' + cls, viewBox: '-51 -74 102 122', width: w * 1.02, height: w * 1.22, 'aria-hidden': 'true' }, GROUND.map(function (p) { return sv('path', { 'class': p[0], d: p[1] }); }).concat(top));
		keep(top, function (n) { U.empty(n); window.Things.of(q[0]).flat(Flat.pen(n, cls === 'k-stone' ? 'stone' : window.Things.tone(q[0]), night(), true), { small: true }); });
		return s;
	};

	/* ---- a record's mark ---- */
	function mark(tile, id) {
		var f = U.find(id); if (!f) return;
		keep(tile, function (n) { var P = window.Pictures, rec = U.rec(f.r), p = P.of(rec, f.g.id); U.empty(n); n.appendChild(Flat.draw(p.type, Object.assign(P.facts(rec, f.g.id, U.hidden), { size: 40, small: true, night: night() }))); });
	}
	U.el = function (tag, cls, kids, at) {
		var n = was(tag, cls, kids, at), t;
		if (cls === 'r-row pic' && at && at['data-row']) { t = n.firstElementChild; if (t && t.classList.contains('tile')) mark(t, at['data-row']); }
		return n;
	};
})();
