/* MA-496 (from MA-489): Play runs what the page moved, then the canvas stands at its moment again. Nothing runs under Reduce Motion. */
(function () {
	'use strict';
	function all(at, what) { return Array.prototype.slice.call(at.querySelectorAll(what)); }
	document.addEventListener('click', function (e) {
		var on = e.target, play = on.closest && on.closest('[data-fmplay]');
		if (on.closest && on.closest('.fv a, .dev a')) e.preventDefault();
		if (!play || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
		all(play.closest('.dv-col'), '[data-fx]').forEach(function (n) {
			n.getAnimations().forEach(function (a) { a.cancel(); });
			JSON.parse(n.getAttribute('data-fx')).forEach(function (x) { n.animate(x[0], x[1]); });
		});
	});
})();
