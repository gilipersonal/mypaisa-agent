/** Appearance (MA-353's Settings row): the system's light or dark, or one forced. DS v1's tokens and Tailwind's `dark:`
 * read `.t-light` and `.t-dark` on the root, so forcing a theme is one class; the choice is kept in this browser. */
import type { KeyValue } from '#lib/chat/outbox.ts';
import type { Appearance } from './palette.ts';

const KEY = 'mp.appearance';

export function readAppearance(store: KeyValue | undefined): Appearance {
	try {
		const v = store?.getItem(KEY);
		return v === 'light' || v === 'dark' ? v : 'system';
	} catch {
		return 'system';
	}
}

export function saveAppearance(store: KeyValue | undefined, a: Appearance): void {
	try {
		if (a === 'system') store?.removeItem(KEY);
		else store?.setItem(KEY, a);
	} catch {
		// blocked storage: the choice lasts for this page only
	}
}

/** Puts the theme on the root. System resolves here to the system's light or dark (MA-390 2a), so every change, the
 * system's own included, is one class change that the change between themes can animate; `data-appearance` keeps the
 * choice. Without the system's answer (`dark` undefined), System leaves both classes off and the tokens follow the
 * system by themselves. */
export function applyAppearance(
	root: Pick<HTMLElement, 'classList'> & { dataset?: DOMStringMap },
	a: Appearance,
	dark?: boolean
): void {
	const t = a === 'system' ? (dark === undefined ? 'system' : dark ? 'dark' : 'light') : a;
	root.classList.toggle('t-light', t === 'light');
	root.classList.toggle('t-dark', t === 'dark');
	if (root.dataset) root.dataset.appearance = a;
}

/** Whether the system is in dark mode now; undefined where it cannot be asked. */
export function systemDark(): boolean | undefined {
	try {
		return window.matchMedia('(prefers-color-scheme: dark)').matches;
	} catch {
		return undefined;
	}
}
