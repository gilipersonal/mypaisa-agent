// MA-435 (1c and 2a): app.html runs this in its head, before the first paint. It marks the first paint, from which the
// hard refresh's 4 s cap counts (curtain.ts), and on Google's way back (/auth/google) it asks app.html's curtain to paint
// the hand-off (the mark, the dotted line, Google's G and the coral dot on its way home) instead of the mark drawing
// itself. A file of this origin, so the CSP's script-src 'self' lets it run; it reads and keeps nothing else.
(function () {
	try {
		performance.mark('mp-paint');
	} catch {
		// no User Timing: the cap counts from the page's start, a few milliseconds sooner
	}
	if (location.pathname === '/auth/google') document.documentElement.classList.add('mp-g');
})();
