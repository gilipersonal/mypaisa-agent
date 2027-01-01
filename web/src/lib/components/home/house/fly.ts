/** The money of a calendar leaf going up to the figure it is added to (MA-504, h1): one note, once, over the page. */
const FLY_MS = 520;

export function flyTo(from: Element, to: Element | undefined): void {
	if (!to || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
	const [a, z] = [from.getBoundingClientRect(), to.getBoundingClientRect()];
	const note = document.createElement('i');
	note.className = 'hh-note';
	note.setAttribute('aria-hidden', 'true');
	document.body.append(note);
	const [x, y] = [a.left + a.width / 2, a.top + a.height / 2];
	const [dx, dy] = [z.left + z.width * 0.6 - x, z.top + z.height / 2 - y];
	const at = (px: number, py: number, rest: string): string =>
		`translate(${(x - 17 + px).toFixed(1)}px, ${(y - 10 + py).toFixed(1)}px) ${rest}`;
	const flight = note.animate(
		[
			{ opacity: 0, transform: at(0, 0, 'scale(0.6)') },
			{ opacity: 1, transform: at(dx * 0.25, dy * 0.25 - 26, 'rotate(-8deg)'), offset: 0.35 },
			{ opacity: 1, transform: at(dx, dy, 'scale(0.7) rotate(4deg)'), offset: 0.9 },
			{ opacity: 0, transform: at(dx, dy, 'scale(0.5)') }
		],
		{ duration: FLY_MS, easing: 'cubic-bezier(0.45, 0, 0.55, 1)', fill: 'both' }
	);
	flight.onfinish = flight.oncancel = () => {
		note.remove();
	};
}
