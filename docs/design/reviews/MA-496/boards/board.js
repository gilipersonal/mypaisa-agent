/* MA-496 (from MA-497): a link drawn on a canvas goes nowhere */
(function () {
	'use strict';
	document.addEventListener('click', function (e) {
		var on = e.target;
		if (on.closest && on.closest('.fv a, .dev a')) e.preventDefault();
	});
})();
