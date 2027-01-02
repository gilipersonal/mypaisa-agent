/** Whether the page is dark now (MA-503): the class the app puts on its root, else the system's own. A flat picture has its
 * colours in it, so one that is on the page when the light changes is drawn again. */
import { createSubscriber } from 'svelte/reactivity';

const DARK = '(prefers-color-scheme: dark)';

const changes = createSubscriber((update) => {
	const root = new MutationObserver(update);
	root.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
	const system = window.matchMedia(DARK);
	system.addEventListener('change', update);
	return () => {
		root.disconnect();
		system.removeEventListener('change', update);
	};
});

/** Read inside an effect or markup, it is read again when the light changes. */
export function isNight(): boolean {
	if (typeof document === 'undefined') return false;
	changes();
	const { classList } = document.documentElement;
	return classList.contains('t-dark') || (!classList.contains('t-light') && window.matchMedia(DARK).matches);
}
