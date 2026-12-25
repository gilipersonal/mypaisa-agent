/* MA-484: Play runs what the press moved, then the canvas stands at its moment again. Nothing runs under Reduce Motion. */
(function () {
	'use strict';
	function all(at, what) { return Array.prototype.slice.call(at.querySelectorAll(what)); }
	document.addEventListener('click', function (e) {
		var on = e.target, play = on.closest && on.closest('[data-fmplay]');
		if (on.closest && on.closest('.fv a, .dev a')) e.preventDefault();
		if (!play || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
		var half = play.getAttribute('data-fmplay') === 'half', going = [];
		all(play.closest('.dv-col'), '[data-fx]').forEach(function (n) {
			n.getAnimations().forEach(function (a) { a.cancel(); });
			JSON.parse(n.getAttribute('data-fx')).forEach(function (x) { going.push(n.animate(x[0], Object.assign({}, x[1], half ? { fill: 'both' } : {}))); });
		});
		if (half) setTimeout(function () { going.forEach(function (a) { a.cancel(); }); }, 1700);
	});
})();
